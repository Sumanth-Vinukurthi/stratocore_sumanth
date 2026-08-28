import warnings
warnings.filterwarnings(
    "ignore",
    message=".*allowed_objects.*"
)
warnings.filterwarnings(
    "ignore",
    message=".*PydanticSerializationUnexpectedValue.*"
)
import json,time, traceback
import uuid,requests
from Graph.state import AgentState
from Services.guardrail import guard
from Services.llm import vector_store,kgraph,low_tier,reranker
from Services.llm_retry import invoke_llm_with_retry
from Utils.dashboard import update_dashboard
from Utils.prompts import System_prompt_for_query_rewrite,System_prompt_for_Guardrails_2,System_prompt_for_insights
from Utils.prompts import System_prompt_for_rag_system,System_prompt_for_Entity_Extraction_2
from langchain_core.messages import AIMessage, HumanMessage,SystemMessage
from langgraph.constants import Send
from langgraph.graph import END
from langchain_core.documents import Document
from langgraph.prebuilt import ToolNode
from langgraph.types import interrupt
from ML_prediction.detectanomaly import predict_anomaly
from ML_classifier.classify_query import classify_query
from Semantic_Caching.caching import get_cached_response,add_to_cache
from Tools import mcp_client
from langchain_core.messages import RemoveMessage

start_time = None

def guardrail_node(state: AgentState):

    try:
        global start_time 
        print("Guardrail Node Invoked")
        query = state["messages"][-1].content
        validation = guard.validate_text(query)
        update_dashboard("llm", "guardrail_calls")
        if not validation["allowed"]:
            if validation["reason"] == "PROFANITY":
                update_dashboard("guardrails", "profanity_detected")
                return {"messages": AIMessage(content="Message not allowed due to profanity"),
                        "graph_flow": [{"node": "guardrail", "operation": "Safety check: Profanity detected; query blocked."}]}
            if validation["reason"] == "TOXICITY":
                update_dashboard("guardrails", "toxicity_detected")
                return {"messages": AIMessage(content="Message not allowed due to toxicity"),
                        "graph_flow": [{"node": "guardrail", "operation": "Safety check: Toxicity detected; query blocked."}]}
            return {"messages": AIMessage(content="Message not allowed"),
                    "graph_flow": [{"node": "guardrail", "operation": "Safety check failed; query blocked."}]}
        else:
            # ML_response = classify_query(query)
            # print("ML Response :",ML_response["prediction"])
            # if ML_response["prediction"]=="GREETING":
            #     cached_response = get_cached_response(query)
            #     update_dashboard("type_of_requests", "greeting")
            #     if cached_response:
            #         return {"messages":AIMessage(content=cached_response.get("response"))}
            # elif ML_response["prediction"]=="OUT_OF_DOMAIN":
            #     update_dashboard("type_of_requests", "out_of_scope")
            #     return {"messages": AIMessage(content=f"Please ask questions related to Manufacturing Machine issues.")}
            cached_response = get_cached_response(query)
            if cached_response:
                update_dashboard("type_of_requests", "greeting")
                return {"messages":AIMessage(content=cached_response.get("response")),
                        "graph_flow": [{"node": "guardrail", "operation": "Greeting query; returned cached response."}]}
            print("LLM invoked in Guardrail Node")
            start_time = time.perf_counter()
            llm_response,token_usage = invoke_llm_with_retry(
                                [SystemMessage(content=System_prompt_for_Guardrails_2)]
                                + state["messages"][:-1]
                                + [HumanMessage(content=validation["anonymized_text"])],node="Guardrail")
            print(f"Guardrail llm took {time.perf_counter() - start_time:.3f} seconds")
            if llm_response is None:
                return {"messages": AIMessage(content="An error occurred please try again later !"),
                        "graph_flow": [{"node": "guardrail", "operation": "Guardrail validation: LLM invocation failed."}]}
            response = llm_response.model_dump()
            print("Model in guardrail :",response)
        if response["violation"] == "OUT_OF_SCOPE":
            update_dashboard("type_of_requests", "out_of_scope")
            return {"messages": AIMessage(content=f"Please ask questions related to Manufacturing Machine issues."),
                    "token_usage":token_usage,
                    "graph_flow": [{"node": "guardrail", "operation": "Guardrail check: Query classified as OUT_OF_SCOPE."}]}
        if response["violation"] != "NONE":
            update_dashboard("guardrails", "prompt_injection_or_jailbreak")
            return {"messages": AIMessage(content=f"Message not allowed since the query comes under {response['violation']}"),
                    "token_usage":token_usage,
                    "graph_flow": [{"node": "guardrail", "operation": f"Guardrail check: Policy violation - {response['violation']}."}]}
        if response["route"] == "GREETING":
            add_to_cache(query,str(response["response"]))
            return {"messages": AIMessage(content=str(response["response"])),
                    "token_usage":token_usage,
                    "graph_flow": [{"node": "guardrail", "operation": "Greeting query; processed and cached."}]}
        elif response["route"] == "IN_DOMAIN":
            update_dashboard("type_of_requests", "in_domain")
            return {"intent": "IN_DOMAIN",
                    "token_usage":token_usage,
                    "graph_flow": [{"node": "guardrail", "operation": "Query validated and routed to domain handlers."}]}
        elif response["route"] == "IN_MEMORY":
            update_dashboard("type_of_requests", "in_memory")
            return {"intent": "IN_MEMORY",
                    "token_usage":token_usage,
                    "graph_flow": [{"node": "guardrail", "operation": "Query validated and routed to memory handling."}]}
        else:
            return {"messages": AIMessage(content="An error occurred please try again later !"),
                    "graph_flow": [{"node": "guardrail", "operation": "Guardrail check: Invalid routing state."}]}
    except Exception as e:
        print("\n" + "=" * 100)
        print("Error in Tool Node")
        traceback.print_exc()
        print("=" * 100 + "\n")
        return {"messages": AIMessage(content="An error occurred please try again later !"),
                "graph_flow": [{"node": "guardrail", "operation": f"Guardrail node failed with exception: {str(e)}."}]}

def intent_router(state:AgentState):
    try:
        print("Intent Router Invoked")
        if isinstance(state["messages"][-1],AIMessage):
            return END
        else:
            return "ENTITY_EXTRACTION_NODE"

    except Exception as e:
        print("\n" + "=" * 100)
        print("Error occurred in Intent Router node : ")
        traceback.print_exc()
        print("=" * 100 + "\n")
        return END

def entity_extraction_node(state: AgentState):
    try:
        print("Entity Extraction Node Invoked")
        # query = state["messages"][-1].content
        update_dashboard("llm", "entity_extraction_calls")
        print("LLM invoked in Entity Extraction Node")
        start_time = time.perf_counter()
        llm_response,token_usage = invoke_llm_with_retry([
                                                SystemMessage(content=System_prompt_for_Entity_Extraction_2)
                                            ]+ state["messages"],node="EntityExtraction")
        print(f"Entity extraction took {time.perf_counter() - start_time:.3f} seconds")
        if llm_response is None:
            return {"messages": AIMessage(content="An error occurred please try again later !"),
                    "graph_flow": [{"node": "entity_extraction_node", "operation": "Entity extraction: LLM invocation failed."}]}
        response = llm_response.model_dump()
        machine =  None
        if response["response"] is not None:
            return {"messages": AIMessage(content=response["response"]),
                    "token_usage":{"input_tokens":state["token_usage"]["input_tokens"]+token_usage["input_tokens"],
                                   "output_tokens":state["token_usage"]["output_tokens"]+token_usage["output_tokens"],
                                   "total_tokens":state["token_usage"]["total_tokens"]+token_usage["total_tokens"],
                                   "cost":state["token_usage"]["cost"]+token_usage["cost"]},
                    "graph_flow": [{"node": "entity_extraction_node", "operation": "Entity extraction: Clarification required from user."}]}
        if response["machine_id"] is not None:
            machine = response["machine_id"]
        args = {"m_id": machine}
        tool_calls = [{
                "name": "get_sensor_data",
                "args": args,
                "id": str(uuid.uuid4())
            }]
        old_message_id = state["messages"][-1].id
        new_messages = [
            RemoveMessage(id=old_message_id),
            HumanMessage(content=response["rewritten_query"]),
            AIMessage(
                content="",
                tool_calls=tool_calls
            )
        ]
        return {
            "messages": new_messages,
            "machine_id": machine,
            "token_usage": {
                "input_tokens": state["token_usage"]["input_tokens"] + token_usage["input_tokens"],
                "output_tokens": state["token_usage"]["output_tokens"] + token_usage["output_tokens"],
                "total_tokens": state["token_usage"]["total_tokens"] + token_usage["total_tokens"],
                "cost": state["token_usage"]["cost"] + token_usage["cost"]
            },
            "graph_flow": [{"node": "entity_extraction_node", "operation": f"Entity extraction: Extracted machine_id '{machine}'."}]
        }
    except Exception as e:
        print("\n" + "=" * 100)
        print("Error occurred in Entity Extraction node :")
        traceback.print_exc()
        print("=" * 100 + "\n")
        return {"messages": AIMessage(content="An error occurred please try again later !"),
                "graph_flow": [{"node": "entity_extraction_node", "operation": f"Entity extraction node failed with exception: {str(e)}."}]}
                

def parallel_nodes_router(state: AgentState):
    try:
        print("Parallel Nodes Router Invoked")
        print("messages after memory check :",state["messages"])
        if isinstance(state["messages"][-1],AIMessage):
            if len(state["messages"][-1].tool_calls)>0:
                return [
                        Send("tool_node", state),
                        Send("rag_retrieval_node", state),
                        Send("graph_rag_retrieval", state),
                        ]
            else:
                return END
    except Exception as e:
        print("\n" + "=" * 100)
        print("Error in Parallel Nodes Router node :")
        traceback.print_exc()
        print("=" * 100 + "\n")
        return END


def rag_retrieval_node(state: AgentState):

    try:
        print("RAG Retrieval Node Invoked")
        if state.get("rewritten"):
            query = state["rewritten"]["query"]
            print("RAG Retrieval Node Invoked Second time")
        else:
            query = state["messages"][-2].content
        filter={"machine_id": state["machine_id"]}
        retriever = vector_store.as_retriever(
            search_type="mmr",
            search_kwargs={
                "k": 10,
                "fetch_k": 20,
                "lambda_mult": 0.5,
                "filter":filter
            }
        )
        start_time = time.perf_counter()
        documents = retriever.invoke(query)
        print(f"Retreival took {time.perf_counter() - start_time:.3f} seconds")
        # print("\n Rag Documents retrived",documents,len(documents),"\n\n")
        update_dashboard("retrieval", "vector_searches")
        return {"maintenance_logs": documents,
                "graph_flow": [{"node": "rag_retrieval_node", "operation": f"Vector RAG: Retrieved {len(documents)} manual segments."}]}
                
    except Exception as e:
        print("\n" + "=" * 100)
        print("Error occurred in RAG Retrieval node : ")
        traceback.print_exc()
        print("=" * 100 + "\n")
        return {"messages": AIMessage(content="An error occurred please try again later !"),
                "graph_flow": [{"node": "rag_retrieval_node", "operation": f"Vector RAG node failed: {str(e)}."}]}


def graph_rag_retrieval(state: AgentState):

    try:
        print("Graph node invoked")
        robot_id = state["machine_id"]
        ROOT_CAUSE_CHAIN_QUERY = """
        MATCH (r:Robot {robot_id: $robot_id})-[:EXPERIENCED]->(fe:FailureEvent)
            -[:CLASSIFIED_AS]->(fm:FailureMode), (fe)-[:CAUSED_BY]->(rc:RootCause)
        RETURN fe.event_id AS event_id, fe.severity AS severity, fe.onset_ts AS onset,
            fm.name AS failure_mode, rc.name AS root_cause, fe.source_file AS source
        ORDER BY fe.onset_ts DESC LIMIT 10
        """
        kgraph.refresh_schema()
        def get_root_cause_chain(robot_id: str) -> str:
            """Get the failure/root-cause history for a robot_id (e.g. 'R103').
            Use when asked WHY a specific robot keeps failing."""
            rows = kgraph.query(ROOT_CAUSE_CHAIN_QUERY, {"robot_id": robot_id})
            return [Document(
                    page_content=f"Event {r['event_id']} on {robot_id}: {r['failure_mode']} "
                                f"caused by {r['root_cause']} (severity: {r['severity']}, onset: {r['onset']})",
                    metadata={"source": r["source"], "event_id": r["event_id"], "robot_id": robot_id},)
                    for r in rows]
        update_dashboard("retrieval", "graph_searches")
        return {"graph_data": get_root_cause_chain(robot_id),
                "graph_flow": [{"node": "graph_rag_retrieval", "operation": f"Graph RAG: Retrieved root-cause chain events for robot '{robot_id}'."}]}
    except Exception as e:
        print("\n" + "=" * 100)
        print("Error in Graph RAG Retrieval node : ")
        traceback.print_exc()
        print("=" * 100 + "\n")
        return {"messages": AIMessage(content="An error occurred please try again later !")}


async def tool_node(state: AgentState):

    try:
        print("Tool Node Invoked")
        node = ToolNode(mcp_client.mcp_tools)
        start_time = time.perf_counter()
        result = await node.ainvoke(state)
        print(f"Tools invoke took {time.perf_counter() - start_time:.3f} seconds")
        msg = result["messages"][-1]
        if msg.status == "error":
            raise RuntimeError("Tool execution failed")
        text = msg.content if isinstance(msg.content, str) else msg.content[0]["text"]
        update_dashboard("retrieval", "tool_calls")
        return {"sensor_and_eq_data": json.loads(text),
                "graph_flow": [{"node": "tool_node", "operation": "Tool node: Retrieved real-time sensor metrics."}]}
    except Exception as e:
        print("\n" + "=" * 100)
        print("Error occurred in Tool node : ")
        traceback.print_exc()
        print("=" * 100 + "\n")
        return {"messages": AIMessage(content="An error occurred please try again later !"),
                "graph_flow": [{"node": "graph_rag_retrieval", "operation": f"Graph RAG node failed: {str(e)}."}]}


def reranking_node(state: AgentState):

    try:
        print("Rerank Node Invoked")
        start_time = time.perf_counter()
        results = reranker.compress_documents(documents=state["maintenance_logs"] , query=state["messages"][-2].content)
        print(f"Reranker took {time.perf_counter() - start_time:.3f} seconds")
        # --------Corrective RAG--------------
        count = None
        if state.get("rewritten"):
            count = state["rewritten"]["count"]
        if not any(doc.metadata["relevance_score"] >= 0.1 for doc in results) and (count is None):
            # -----------------query rewriting------------
            rewrite_query = HumanMessage(content=f"""
                                Machine ID: {state["machine_id"]}

                                Original User Query:
                                {state["messages"][-2].content}

                                Rewrite this query so it is more specific and relevant for retrieving information from the machine's technical manual.
                                """
                                )
            response,token_usage = invoke_llm_with_retry([
                                            SystemMessage(content=System_prompt_for_query_rewrite),
                                            rewrite_query
                                            ],llm=low_tier)
            return {"rewritten":{"query":response.content,
                                "count":state["rewritten"]["count"]+1 if state.get("rewritten") else 1},
                    "token_usage":{"input_tokens":state["token_usage"]["input_tokens"]+token_usage["input_tokens"],
                            "output_tokens":state["token_usage"]["output_tokens"]+token_usage["output_tokens"],
                            "total_tokens":state["token_usage"]["total_tokens"]+token_usage["total_tokens"],
                            "cost":state["token_usage"]["cost"]+token_usage["cost"]},
                    "graph_flow": [{"node": "reranking_node", "operation": "Reranking: No relevant documents found (threshold < 0.1); triggering query rewrite."}]}
        sources = []
        for result in results:
            if result.metadata["source"] not in sources:
                sources.append(result.metadata["source"])
        update_dashboard("retrieval", "citations_generated")
        graph_data = state.get("graph_data", [])
        if state.get("rewritten"):
            if state["rewritten"].get("query"):
                query = state["rewritten"]["query"]
        else:
            query = state["messages"][-2].content
        old_message_id = state["messages"][-1].id
        return {
            "messages":[RemoveMessage(id=old_message_id)],
            "rewritten":{"query":query,"count":0},
            "maintenance_logs":results,
            "final_docs": (
                [result.page_content for result in results]
                + [doc.page_content for doc in graph_data]
                + [state["sensor_and_eq_data"]]
            ),
            "source": (
                sources
                + ([graph_data[0].metadata["source"]] if graph_data else [])
                + ["sensor_and_eq_data"]
                + ["operational_logs"]
            ),
            "graph_flow": [{"node": "reranking_node", "operation": f"Reranking: Relevance check passed; selected {len(results)} relevant documents."}]}
    
    except Exception as e:
        print("\n" + "=" * 100)
        print("Error in Rerank node : ")
        traceback.print_exc()
        print("=" * 100 + "\n")
        return {"messages": AIMessage(content="An error occurred please try again later !"),
                "graph_flow": [{"node": "reranking_node", "operation": f"Reranking node failed: {str(e)}."}]}


def rewrite_router(state:AgentState):

    if state.get("rewritten"):
        if state["rewritten"]["count"]==1:
            return "RAG_NODE"
    return "LLM_NODE_FOR_RAG"

def llm_node_for_rag(state: AgentState):

    answer = interrupt("Do you want me to generate a Report?")
    try:
        print("LLM Node for RAG Invoked")
        sensors = None
        machine = None
        prediction = None
        if state.get("machine_id"):
            machine = state["machine_id"]
            response = requests.get(
                f"http://localhost:5000/machine-sensors/{machine}",
                timeout=10
            )
            sensors = response.json()["sensors"]
        if sensors is not None and machine is not None:
            response = predict_anomaly(machine,sensors)
            if response == -1:
                prediction = f"Anomaly detected for sensors of Machine id {machine}"
            else:
                prediction = f"No Anomaly detected for sensors of Machine id {machine}"
        ############# Anonymizing data before reaching LLM ##############
        docs,final_docs = state["final_docs"],[]
        for chunk in docs:
            if type(chunk)==str:
                mask_data = guard.mask_pii(chunk)
                final_docs.append(mask_data)
            else:
                final_docs.append(chunk)
        if state.get("rewritten"):
            question=state["rewritten"]["query"]
        query = HumanMessage(content=f"""Please answer the below questions using the below chunk please be grounded never answer from your knowledge
                    Question : {question}
                    Chunks Retrieved : {final_docs}
                    Anomaly detection by ML model for sensors : {prediction} 
                    """)
        print("LLM invoked in RAG Description Node")
        if answer:
            prompt = System_prompt_for_rag_system
        else:
            prompt = System_prompt_for_insights
        start_time_llm = time.perf_counter()
        response,token_usage = invoke_llm_with_retry([
                                            SystemMessage(content=prompt),
                                            query
                                         ],llm=low_tier)
        print(f"RAG LLM took {time.perf_counter() - start_time_llm:.3f} seconds")
        update_dashboard("llm", "final_answer_generation_calls")
        if response is None:
            return {"messages": AIMessage(content="An error occurred please try again later !"),
                    "graph_flow": [{"node": "llm_node_for_rag", "operation": "RAG LLM: Generation failed."}]}
        # start_time_llm = time.perf_counter()
        # doc = reranker.compress_documents(documents=[Document(page_content=response.content)],query=question)
        # print(f"Answer relevancy took {time.perf_counter() - start_time_llm:.3f} seconds")
        # answer_relevancy = doc[0].metadata["relevance_score"] * 100
        # print("answer_relevancy :",answer_relevancy)
        validation = guard.validate_text(response.content)
        if not validation["allowed"]:
            return {"messages":AIMessage(content="Please try after some time"),
                    "token_usage":{"input_tokens":state["token_usage"]["input_tokens"]+token_usage["input_tokens"],
                                    "output_tokens":state["token_usage"]["output_tokens"]+token_usage["output_tokens"],
                                    "total_tokens":state["token_usage"]["total_tokens"]+token_usage["total_tokens"],
                                    "cost":state["token_usage"]["cost"]+token_usage["cost"]},
                    "graph_flow": [{"node": "llm_node_for_rag", "operation": "RAG LLM: Output safety check failed."}]}
        return {"messages": AIMessage(content=validation["anonymized_text"]),
                "report":answer,
                "token_usage":{"input_tokens":state["token_usage"]["input_tokens"]+token_usage["input_tokens"],
                                "output_tokens":state["token_usage"]["output_tokens"]+token_usage["output_tokens"],
                                "total_tokens":state["token_usage"]["total_tokens"]+token_usage["total_tokens"],
                                "cost":state["token_usage"]["cost"]+token_usage["cost"]},
                "graph_flow": [{"node": "llm_node_for_rag", "operation": f"RAG LLM: Generated final response (Report requested: {answer}) with ML anomaly check result: '{prediction}'."}]}  
    
    except Exception as e:
        print("\n" + "=" * 100)
        print("Error occurred in LLM node for RAG : ")
        traceback.print_exc()
        print("=" * 100 + "\n")
        return {"messages": AIMessage(content="An error occurred please try again later !"),
                "graph_flow": [{"node": "llm_node_for_rag", "operation": f"RAG LLM node failed: {str(e)}."}]}



    




### entity extraction pop
### 