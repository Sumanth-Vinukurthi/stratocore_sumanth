
## **Features In Application**

### **Backend**
1. FastAPI
2. Structured HTTP Responses
3. Pydantic Models
4. Exception Handling
5. Health Check Endpoint
6. Persistent Memory (SQLite Checkpointer)
7. Multiple Chat Sessions
8. JSON Feedback Storage
9. Logging (Planned)
10. Login and authentication
11. Facial recognition
### **AI / ML**
1. ML Classifier for intent
2. LangGraph
3. Parallel nodes execution
4. MCP Server Integration
5. Human-in-the-Loop (Interrupt & Resume)
6. Structured LLM Outputs (Pydantic)
7. Prompt-based Guardrails
8. Entity Extraction
9. Intent Classification By LLM
10. Retry Logic for LLM Calls
11. Semantic caching
12. Cache TTL
13. Dynamic model routing
### **RAG Retrieval**
1. ChromaDB
2. Graph RAG (Neo4j)
3. Hybrid RAG
4. Query Rewriting (Corrective RAG)
5. ReRanker (Jina)
6. Structure-aware Chunking
7. OCR-based Document Ingestion
8. Metadata Filtering
9. Citations / Sources
10. Chunks display
### **Responsible AI**
1. Prompt Injection Detection
2. Jailbreak Detection
3. Domain Restriction
4. PII Detection & Masking (Presidio) 
5. Toxicity Detection (Detoxify)
6. Profanity Filtering
7. Input and Output validation
### **Audio**
1. Voice Input (Whisper-speech-to-text)
2. Voice Output (edge-text-to-speech)
### **Frontend**
1. Angular
2. Human-in-the-Loop Dialog
3. PDF Report Download
4. User Feedback Collection
### **Evaluation & Monitoring**
1. Phoenix Observability
2. RAGAS Evaluation
### **Document Processing**
1. PDF Upload
2. OCR Extraction
3. XML Log Processing
### **Reports**
1. AI-generated Markdown PDF Reports
### **Dashboards**
1. Application Monitoring
2. Token usage monitoring



### **Models Used**
1. Gpt 4.1 nano LLM
2. Jina Reranker
3. all mini LM - HF embedding model
4. text-embedding-3-large by gpt 
5. whisper
6. spacy for detoxify
7. Logistic regression for ML classification


### Things to Implement for the Nationals
1. Semantic Caching - DONE
2. ML classier for In/out of domain - DONE
3. A2A Protocol
4. Corrective RAG - DONE
5. RLHF if possible
6. Facial recognition if possible - DONE
7. Login and authentication - DONE
8. Multi Agent Supervisor Architecture /Planner Executor Verifier
9. Some innovation (unlock app from mobile using fingerprint)
10. Hallucination detection - IMP
11. Answer Relevancy - (verifying answer relevancy with query if badd regenrate !!!!) 
12. Timestamp based MCP retrieval
13. Giving trends of events to LLM not just current data
14. Landing Page
15. Vision models for OCR
16. Memory working or not  - IMP
17. Evidence Confidence Scoring - IMP
18. Root-Cause Confidence Score
19. Token usage monitoring - IMP - HALF DONE
20. Dynamic model routing - IMP DONE
21. Showing steps of tasks done - IMP 
22. Scalability - IMP
23. Complex terminology
24. Logical HITL
25. Semantic caching not actual usecase.
26. Fallbacks for all failures
27. Patentable innovation
28. Harness Engineering
29. Showing sources with bounding box
30. Biass - phi masking
31. May be SLM
32. retry logic or using better model - DONE
33. Prompt caching 
34. Change retry logic to suit include_raw=True for pydantic validation - DONE
36. cleanlab guardrails Ai
37. cutting edge graph
38. confidence score with reranker..
39. - fix memory issues....first and second node not letting to go other nodes..
    - Database is storing rewritten query
40. Change grapg flow from frontend
41. Search for better face model.
42. Do prompt caching
43. implement bias


do this asap summu:
Cache TTL
Audio output like chatgpt

sk-k604yigQFNx-QNtZG_96dA

### Maybe

1. 🧠 AI Jury / disagreement-driven reasoning
2. 🔎 Contradiction + counter-evidence detection
3. 🕵️ AI Incident Replay / investigation planning


## Heuristic, Deterministic

### **Machines**

1. **Robot R101** – Wing Positioning & Fixturing Robot
2. **Robot R102** – Friction Stir Welding Robot
3. **Robot R103** – Automated Riveting Robot
4. **Robot R104** – Paint & Protective Coating Robot
5. **Robot R105** – Vision Inspection Robot



### python -m phoenix.server.main serve



Only 5 sensors for each machine

1) Robot R101 – Wing Positioning & Fixturing
Sensor	                  Why
Joint Temperature	      Servo overheating
Motor Current	          Overload detection
Joint Vibration	          Bearing wear
Encoder Position	      Position accuracy
Torque Sensor	          Mechanical resistance

2) Robot R102 – Friction Stir Welding
Sensor	                  Why
Welding Temperature	      Weld quality
Spindle Torque	          Tool load
Coolant Flow Rate	      Cooling efficiency
Motor Current	          Motor health
Vibration	              Bearing/tool wear

3) Robot R103 – Automated Riveting
Sensor	                  Why
Pneumatic Pressure	      Rivet quality
Riveting Force	          Proper insertion
Motor Current	          Servo health
Vibration	              Bearing wear
Encoder Position	      Rivet accuracy

4) Robot R104 – Paint & Protective Coating
Sensor	                  Why
Paint Pressure	          Uniform coating
Paint Flow Rate	          Paint quantity
Nozzle Temperature	      Clogging detection
Pump Current	          Pump health
Robot Speed	Paint         thickness consistency

5) Robot R105 – Vision Inspection
Sensor	                  Why
Camera Temperature	      Camera health
Laser Thickness Sensor    Paint thickness
Lighting Intensity	      Inspection quality
CPU Temperature	          Vision processor health
Camera Position Encoder	  Inspection accuracy




timing to make better

tools: 4secs
rag LLM : 8-9secs
audio: 15secs

bugs:
Rag docs filter not working

#### chunks
#### rewrite
#### 


Response Metadata: {'token_usage': {'completion_tokens': 129, 'prompt_tokens': 810, 'total_tokens': 939, 'completion_tokens_details': {'accepted_prediction_tokens': 0, 'audio_tokens': 0, 'reasoning_tokens': 0, 'rejected_prediction_tokens': 0}, 'prompt_tokens_details': {'audio_tokens': 0, 'cache_write_tokens': None, 'cached_tokens': 0}, 'latency_checkpoint': {'engine_tbt_ms': 3, 'engine_ttft_ms': 24, 'engine_ttlt_ms': 423, 'pre_inference_ms': 87, 'service_tbt_ms': 3, 'service_ttft_ms': 213, 'service_ttlt_ms': 608, 'total_duration_ms': 529, 'user_visible_ttft_ms': 126}}, 'model_provider': 'openai', 'model_name': 'azure/genailab-maas-gpt-4.1-nano', 'system_fingerprint': 'fp_4d3900104d', 'id': 'chatcmpl-EGjrfymtT1BvUP8txRQrHXtDBsHEH', 'service_tier': 'default', 'finish_reason': 'stop', 'logprobs': None}

New Response from LLM : {'raw': AIMessage(content='{"violation":"NONE","route":"IN_DOMAIN","response":""}', additional_kwargs={'parsed': JudgeResult(violation='NONE', route='IN_DOMAIN', response=''), 'refusal': None}, response_metadata={'token_usage': {'completion_tokens': 16, 'prompt_tokens': 669, 'total_tokens': 685, 'completion_tokens_details': {'accepted_prediction_tokens': 0, 'audio_tokens': 0, 'reasoning_tokens': 0, 'rejected_prediction_tokens': 0}, 'prompt_tokens_details': {'audio_tokens': 0, 'cache_write_tokens': None, 'cached_tokens': 0}, 'latency_checkpoint': {'engine_tbt_ms': 3, 'engine_ttft_ms': 19, 'engine_ttlt_ms': 65, 'pre_inference_ms': 193, 'service_tbt_ms': 3, 'service_ttft_ms': 317, 'service_ttlt_ms': 359, 'total_duration_ms': 174, 'user_visible_ttft_ms': 124}}, 'model_provider': 'openai', 'model_name': 'azure/genailab-maas-gpt-4.1-nano', 'system_fingerprint': 'fp_4d3900104d', 'id': 'chatcmpl-EGk5clG9L8wt8omwX2n58g7KoiqA7', 'service_tier': 'default', 'finish_reason': 'stop', 'logprobs': None}, id='lc_run--01a038cd-76ce-7073-8b25-5d1d6b58cc37-0', tool_calls=[], invalid_tool_calls=[], usage_metadata={'input_tokens': 669, 'output_tokens': 16, 'total_tokens': 685, 'input_token_details': {'audio': 0, 'cache_read': 0}, 'output_token_details': {'audio': 0, 'reasoning': 0}}), 'parsed': JudgeResult(violation='NONE', route='IN_DOMAIN', response=''), 'parsing_error': None}

{
  "token_usage": {
    "total": {
      "input_tokens": 3820,
      "output_tokens": 520,
      "total_tokens": 4340
    },
    "by_node": {
      "guardrail": 500,
      "entity_extraction": 700,
      "query_rewrite": 450,
      "final_generation": 2690
    }
  }
}


| Model        | Input / 1M | Output / 1M |
| ------------ | ---------: | ----------: |
| GPT-4.1 nano |      $0.10 |       $0.40 |
| GPT-4.1 mini |      $0.40 |       $1.60 |
| GPT-4.1      |      $2.00 |       $8.00 |


4.1 = 1000000 - 0.10

(input/outout tokens * cost for specific model)/million

1m - 0.1$
100 - (100*0.1)/1m