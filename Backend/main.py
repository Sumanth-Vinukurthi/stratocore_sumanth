import warnings
warnings.filterwarnings(
    "ignore",
    message=".*allowed_objects.*"
)
import json,time,threading,traceback,re
from datetime import datetime 
from fastapi import FastAPI,File,UploadFile,Depends,HTTPException
from pydantic import BaseModel
from uuid_utils import uuid4
from Graph.builder import graph
from langchain_core.messages import HumanMessage,AIMessage
from fastapi.middleware.cors import CORSMiddleware
from Services.llm import client,PROJECT_ROOT
from Services.audio_service import text_to_speech
from Rag.rag_ingestion import rag_ingestion,ingest_graph_rag
from Services.report_generation import save_text_as_pdf
from phoenix.otel import register
from openinference.instrumentation.langchain import LangChainInstrumentor
from openinference.instrumentation.openai import OpenAIInstrumentor
from typing import Optional
from langgraph.types import Command
from fastapi.responses import JSONResponse
from Database.db import get_db,ChatSession,UserTokenUsage,User,update_tokens
from fastapi.staticfiles import StaticFiles
from Utils.dashboard import update_dashboard
from contextlib import asynccontextmanager
from Tools.mcp_client import initialize_mcp
from Auth.routes import router as auth_router
from Auth.dependencies import get_current_user
import truststore
truststore.inject_into_ssl()


# =============== PHOENIX / OPENINFERENCE ====================

# tracer_provider = register()

# LangChainInstrumentor().instrument(
#     tracer_provider=tracer_provider
# )
# OpenAIInstrumentor().instrument(
#     tracer_provider=tracer_provider
# )

#================= MCP INITIALIZATION ==========================

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("=" * 70)
    print("Initializing MCP tools...")
    print("=" * 70)
    start_time = time.perf_counter()
    try:
        await initialize_mcp()
        print(
            f"MCP tool discovery took "
            f"{time.perf_counter() - start_time:.3f} seconds"
        )
    except Exception:
        print("=" * 70)
        print("MCP initialization failed.")
        traceback.print_exc()
        print("=" * 70)
    yield
    print("=" * 70)
    print("Application shutting down...")
    print("=" * 70)

# ======================== FASTAPI APPLICATION =====================

app = FastAPI(lifespan=lifespan)

# ======================== AUTHENTICATION ROUTES ===================

app.include_router(auth_router)

# =========================== STATIC FILES =========================

app.mount(
    "/audio",
    StaticFiles(directory=str(PROJECT_ROOT/"Audio")),
    name="audio"
)

app.mount(
    "/reports",
    StaticFiles(
        directory=str(PROJECT_ROOT/"Reports")
    ),
    name="reports"
)

FEEDBACK_FILE = PROJECT_ROOT/"Utils"/"feedback.json"

#======================= REQUEST MODELS =============================

class ChatApiModel(BaseModel):
    query: Optional[str] = None
    interrupt: Optional[bool] = None
    answer : Optional[bool] = None

class AudioRequest(BaseModel):
    file_path: str

class FeedbackModel(BaseModel):
    session_id: str
    feedback: str
    comment: Optional[str] = None

# ============================ CORS ==========================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:4200",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ========================= NEW SESSION ========================

@app.get("/new-session")
def new_session( current_user: User = Depends(get_current_user) ):
    try:
        update_dashboard( "backend", "total_requests" )
        update_dashboard( "backend", "active_sessions" )
        session_id = str(uuid4())

        with get_db() as db:
            db.add( ChatSession( session_id=session_id, user_id=current_user.id,title="New Conversation", messages=[] ) )
        update_dashboard( "backend", "successful_requests" )
        return JSONResponse( status_code=200, content={ "response": session_id,"title":"New Conversation"} )

    except Exception:
        update_dashboard( "backend", "failed_requests" )
        print( "Error occurred while creating new session:" )
        traceback.print_exc()
        return JSONResponse( status_code=500, content={ "response": "An error occurred while creating a new session." } )

# ========================= LOAD SESSION ========================

@app.get("/loadsessions")
def get_sessions( current_user: User = Depends(get_current_user) ):
    update_dashboard( "backend", "total_requests" )
    with get_db() as db:
        sessions = ( db.query(ChatSession).filter( ChatSession.user_id == current_user.id ).order_by( ChatSession.updated_at.desc() ).all() )
        update_dashboard( "backend", "successful_requests" )
        return [ { "session_id": session.session_id, "updated_at": session.updated_at,"title": session.title } for session in sessions ]

# ========================= GET SESSION ========================

load_sessions = set()
@app.get("/session/{session_id}")
def get_session( session_id: str, current_user: User = Depends(get_current_user) ):
    update_dashboard( "backend","total_requests" )
    with get_db() as db:
        session = ( db.query(ChatSession).filter( ChatSession.session_id == session_id, ChatSession.user_id == current_user.id ).first() )
        if session is None:
            raise HTTPException( status_code=404, detail="Session not found" )
        be_history = []
        if session_id not in load_sessions:
            for msg in session.messages:
                if msg["role"] == "user":
                    be_history.append( HumanMessage( content=msg["content"] ) )
                elif msg["role"] == "assistant":
                    be_history.append( AIMessage( content=msg["content"] ) )
            config = { "configurable": { "thread_id": session_id } }
            graph.update_state( config, { "messages": be_history } )
            load_sessions.add( session_id )
        update_dashboard( "backend", "successful_requests" )
        return { "session_id": session.session_id,"title": session.title, "messages": session.messages, "be_messages": be_history }

# ========================= DELETE SESSION ========================

@app.delete("/deletesession/{session_id}")
def delete_session( session_id: str, current_user: User = Depends(get_current_user) ):
    update_dashboard( "backend", "total_requests" )
    with get_db() as db:
        session = (db.query( ChatSession ).filter( ChatSession.session_id == session_id, ChatSession.user_id == current_user.id ).first() )
        if session is None:
            raise HTTPException( status_code=404, detail="Session not found" )
        db.delete(session)
    load_sessions.discard(session_id)
    update_dashboard( "backend", "successful_requests" )
    return { "deleted": True }

# ========================= AUDIO TRANSCRIPTION ========================

@app.post("/transcribe")
async def process_audio(file: UploadFile = File(...)):

    try:
        update_dashboard("backend", "total_requests")
        audio_path = PROJECT_ROOT/"Audio"/file.filename

        audio_path.parent.mkdir(parents=True, exist_ok=True)

        with open(audio_path, "wb") as f:
            f.write(await file.read())

        if audio_path.exists():

            with open(audio_path, "rb") as audio:
                transcript = client.audio.transcriptions.create(
                    model="azure/genailab-maas-whisper",
                    file=audio
                )
            update_dashboard("voice", "voice_queries")
            update_dashboard("backend", "successful_requests")
            return JSONResponse(
                        status_code=200,
                        content={
                            "transcript": transcript.text
                        }
                    )
        else:
            update_dashboard("backend", "successful_requests")
            return JSONResponse(
                status_code=404,
                content={
                    "transcript": "Audio file not found."
                }
            )
        
    except Exception as e:
        update_dashboard("backend", "failed_requests")
        print("Error occurred while processing audio:")
        traceback.print_exc()
        return JSONResponse(
            status_code=500,
            content={
                "transcript": "An error occurred while processing the audio."
            }
        )
        
# ============================================================
# SESSION TITLE GENERATION
# ============================================================

def generate_session_title(query: str) -> str | None:
    if not query:
        return None
    text = query.strip()
    if not text:
        return None

    # --------------------------------------------------------
    # Ignore greetings / conversational fillers
    # --------------------------------------------------------
    greetings = {"hi", "hello", "hey", "hii", "hiii", "helo", "good morning", "good afternoon", "good evening", "good night", "thanks", "thank you", "okay", "ok", "bye" }
    normalized = re.sub(r"[^a-zA-Z0-9\s]", "", text.lower()).strip()
    if normalized in greetings:
        return None

    # --------------------------------------------------------
    # Remove common question starters
    # --------------------------------------------------------
    title_text = re.sub(
        r"^(can you|could you|would you|please|"
        r"tell me|show me|what is|what are|"
        r"what's|how is|how are|how do|how does|"
        r"why is|why are|why did|why|"
        r"analyze|analyse|explain|describe)\s+",
        "",
        text,
        flags=re.IGNORECASE
    )

    # --------------------------------------------------------
    # Remove question mark / unnecessary punctuation
    # --------------------------------------------------------
    title_text = re.sub(r"[?!.,:;]+$", "", title_text).strip()

    # --------------------------------------------------------
    # If cleanup removed everything, use original query
    # --------------------------------------------------------
    if not title_text:
        title_text = text

    # --------------------------------------------------------
    # Keep title compact
    # --------------------------------------------------------
    words = title_text.split()
    if len(words) > 7:
        title_text = " ".join(words[:7])

    # --------------------------------------------------------
    # Title case
    # --------------------------------------------------------
    title = title_text.strip().title()

    # Preserve machine IDs such as R101 / R102
    title = re.sub(r"\bR(\d{3})\b", lambda match: f"R{match.group(1)}", title, flags=re.IGNORECASE)
    return title
    
# ========================= CHAT / MAIN API ========================

@app.post("/chat/{session_id}")
async def main_api(session_id:str,request:ChatApiModel,current_user: User = Depends(get_current_user) ):

    try:
        update_dashboard("backend", "total_requests")
        # ------------------------------------------------------
        # Verify session belongs to logged-in user
        # ------------------------------------------------------
        with get_db() as db:
            session = ( db.query(ChatSession).filter( ChatSession.session_id == session_id, ChatSession.user_id == current_user.id ).first() )
            if session is None:
                raise HTTPException( status_code=404, detail="Session not found" )
            
        config = {
            "configurable": {
            "thread_id": session_id
            }}

        if request.interrupt:
            response = await graph.ainvoke(Command(resume=request.answer),config=config)
            update_dashboard("chat", "interrupts_triggered")
        else:
            start_time = time.perf_counter()
            response = await graph.ainvoke(
                {"messages": [HumanMessage(content=request.query)],
                 "token_usage":None,"final_docs":None,"rewritten":None,"maintenance_logs":None,"graph_flow":[],"source":None,
                 "sensor_and_eq_data":None,"graph_data":None,"rewritten":None,"report":None,"machine_id":None,"intent":None},
                config=config
            )
            print(f"Graph took {time.perf_counter() - start_time:.3f} seconds")
            update_dashboard("chat", "text_queries")

        snapshot = graph.get_state(config)
        if request.query:
            with get_db() as db:
                session = ( db.query(ChatSession).filter( ChatSession.session_id == session_id, ChatSession.user_id == current_user.id ).first() )
                if session is not None:
                    current_title = (session.title or "").strip().lower()
                    if current_title in {"", "new conversation"}:
                        generated_title = generate_session_title(request.query)
                        if generated_title:
                            session.title = generated_title
        
        if snapshot.interrupts:
            update_dashboard("backend", "successful_requests")
            return JSONResponse(
                status_code=200,
                content={
                    "interrupt": True,
                    "question": snapshot.interrupts[0].value,
                    "options":["YES","NO"]
                }
            )
            
        token_usage = response.get("token_usage")
        if token_usage:
            with get_db() as db:
                update_tokens(token_usage,db,current_user)

        audio_time = time.perf_counter()
        # audio_path = await text_to_speech(response["messages"][-1].content)
        print(f"audio took {time.perf_counter() - audio_time:.3f} seconds")
        pdf_path = None
        retrieved_chunks = None
        sources = None
        # token_usage = None
        if response.get("report"):
            pdf_path = str(PROJECT_ROOT/"Reports"/"report.pdf")
            save_text_as_pdf(
                response["messages"][-1].content,
                pdf_path
            )

        if response.get("maintenance_logs"):
            retrieved_chunks = [chunk.page_content for chunk in response["maintenance_logs"]]

        if response.get("source"):
            sources = response["source"]

        # if response.get("token_usage"):
        #     token_usage = response["token_usage"]

        with get_db() as db:
            session = ( db.query(ChatSession).filter( ChatSession.session_id == session_id, ChatSession.user_id == current_user.id ).first() )
            if session is None:
                raise HTTPException( status_code=404, detail="Session not found" )
            # --------------------------------------------------
            # Normal query
            # --------------------------------------------------
            if request.query:
                session.messages = ( session.messages + [ { "role": "user", "content": request.query }, { "role": "assistant", "content": response["messages"][-1].content }])
            # --------------------------------------------------
            # Interrupt / resumed request
            # --------------------------------------------------
            elif request.interrupt:
                session.messages = ( session.messages + [{ "role": "user", "content": response["messages"][-2].content }, { "role": "assistant", "content": response["messages"][-1].content }])
        update_dashboard("backend", "successful_requests")
        update_dashboard("chat", "total_queries")
        return JSONResponse(
                        status_code=200,
                        content={
                            "interrupt": False,
                            "response": response["messages"][-1].content,
                            # "audio_path": audio_path,
                            "pdf_path": pdf_path,
                            "retrieved_chunks": retrieved_chunks,
                            "sources": sources,
                            "token_usage":token_usage,
                            "graph_flow" : response.get("graph_flow")
                        })
    
    except Exception as e:
        update_dashboard("backend", "failed_requests")
        print("Error occurred while processing chat request:")
        traceback.print_exc()
        return JSONResponse(
            status_code=500,
            content={
                "response": "An error occurred while processing the chat request."
            }
        )

# ========================= RAG UPLOAD DOCUMENT========================

@app.post("/upload-document")
def upload_document(file: UploadFile = File(...)):

    try:
        update_dashboard("backend", "total_requests")
        file_path = PROJECT_ROOT/"Rag"/"Rag_Documents"/file.filename

        with open(file_path, "wb") as f:
            f.write(file.file.read())

        extension = "." + file.filename.rsplit(".", 1)[-1].lower()

        if extension==".csv":
            if ingest_graph_rag(file_path)=="success":
                update_dashboard("backend", "successful_requests")
                update_dashboard("documents", "documents_uploaded")
                return JSONResponse(
                    status_code=200,
                    content={
                        "response": f"Document {file.filename} uploaded successfully."
                    }
                )
            else:
                update_dashboard("backend", "failed_requests")
                return JSONResponse(
                    status_code=400,
                    content={
                        "response": f"Document {file.filename} upload failed."
                    }
                )
            
        elif extension==".pdf":
            if rag_ingestion(file_path)=="success":
                update_dashboard("backend", "successful_requests")
                update_dashboard("documents", "documents_uploaded")
                return JSONResponse(
                    status_code=200,
                    content={
                        "response": f"Document {file.filename} uploaded successfully."
                    }
                )
            
            else:
                update_dashboard("backend", "failed_requests")
                return JSONResponse(
                    status_code=400,
                    content={
                        "response": f"Document {file.filename} upload failed."
                    }
                )
        
        return JSONResponse(
            status_code=400,
            content={
                "response": f"Document {file.filename} upload failed."
            }
        )
    
    except Exception as e:

        update_dashboard("backend", "failed_requests")
        print("Error occurred while uploading document:")
        traceback.print_exc()
        return JSONResponse(
            status_code=500,
            content={
                "response": "An error occurred while uploading the document."
            }
        )

# ========================= FEEDBACK SUBMISSION ========================

@app.post("/feedback")
async def submit_feedback(request: FeedbackModel):

    update_dashboard("backend","total_requests")

    feedback_entry = {
        "session_id": request.session_id,
        "feedback": request.feedback,
        "comment": request.comment,
        "timestamp": datetime.now().isoformat()
    }

    try:

        # ==========================================================
        # SAVE FEEDBACK TO FEEDBACK FILE
        # ==========================================================

        if (FEEDBACK_FILE.exists() and FEEDBACK_FILE.stat().st_size > 0):

            with open(FEEDBACK_FILE,"r",encoding="utf-8") as f:
                feedbacks = json.load(f)
        else:
            feedbacks = []
        feedbacks.append(feedback_entry)

        with open(FEEDBACK_FILE,"w",encoding="utf-8") as f:

            json.dump(
                feedbacks,
                f,
                indent=4,
                ensure_ascii=False
            )


        # ==========================================================
        # UPDATE ANALYTICS FEEDBACK TELEMETRY
        # ==========================================================

        feedback_value = (
            str(request.feedback)
            .strip()
            .lower()
        )

        feedback_mapping = {

            "helpful":
                "helpful",

            "incorrect answer":
                "incorrect_answer",

            "incorrect_answer":
                "incorrect_answer",

            "hallucination":
                "hallucination",

            "missing information":
                "missing_information",

            "missing_information":
                "missing_information",

            "poor explanation":
                "poor_explanation",

            "poor_explanation":
                "poor_explanation",

            "other":
                "other",

            "others":
                "other"
        }


        dashboard_feedback_key = feedback_mapping.get(feedback_value)
        if dashboard_feedback_key:
            update_dashboard("feedback",dashboard_feedback_key)
        else:
            # Unknown feedback category.
            # Count it under "other" rather than losing telemetry.
            update_dashboard("feedback","other")
            print(
                f"Unknown feedback category: "
                f"{request.feedback}"
            )

        # ==========================================================
        # BACKEND SUCCESS
        # ==========================================================

        update_dashboard("backend","successful_requests")
        return JSONResponse(
            status_code=200,
            content={
                "success": True,
                "message":
                    "Feedback submitted successfully."
            }
        )


    except Exception:
        update_dashboard("backend","failed_requests")

        traceback.print_exc()
        return JSONResponse(
            status_code=500,
            content={
                "success": False,
                "message":
                    "An error occurred while submitting feedback."
            }
        )

# ========================= APP ANALYTICS API ========================

@app.get("/dashboard")
def get_dashboard():
    try:

        update_dashboard("backend", "total_requests")
        DASHBOARD_FILE = PROJECT_ROOT/"Utils"/"dashboard_data.json"

        with open(DASHBOARD_FILE, "r") as f:
            dashboard_data = json.load(f)
        update_dashboard("backend", "successful_requests")
        return JSONResponse(
            status_code=200,
            content={"dashboard_data": dashboard_data}
        )
    
    except Exception as e:
        update_dashboard("backend", "failed_requests")
        print("Error occurred while fetching dashboard data:")
        traceback.print_exc()
        return JSONResponse(
            status_code=500,
            content={
                "success": False,
                "message": "An error occurred while fetching dashboard data."
            }
        )

@app.get("/health")
def health_check():
    update_dashboard("backend", "total_requests")
    return JSONResponse(
        status_code=200,
        content={
            "status": True
        }
    )


ALERTS_FILE = PROJECT_ROOT/"ML_prediction"/"alerts.json"

alert_lock = threading.Lock()

# ========================= ALERT FETCHING API ========================

@app.get("/fetch-alerts")
def fetch_alerts():

    try:
        update_dashboard("backend", "total_requests")
        with alert_lock:

            with open(ALERTS_FILE, "r") as f:
                alerts = json.load(f)

            unassigned_alerts = [
                alert
                for alert in alerts

                if alert.get("assigned", False) is False
            ]

        return JSONResponse(
            status_code=200,
            content=unassigned_alerts
        )

    except FileNotFoundError:
        return JSONResponse(
            status_code=200,
            content=[]
        )

    except json.JSONDecodeError:
        return JSONResponse(
            status_code=200,
            content=[]
        )

    except Exception as e:
        return JSONResponse(
            status_code=500,
            content={"message": str(e)}
        )

# ========================= ALERT ASSIGN API ========================

@app.post("/assign-alert/{machine_id}")
def assign_alert(machine_id: str):

    try:
        update_dashboard("backend", "total_requests")
        with alert_lock:
            with open(ALERTS_FILE, "r") as f:
                alerts = json.load(f)
            updated = False
            for alert in alerts:
                if (
                    alert.get("machine_id") == machine_id
                    and alert.get("assigned", False) is False
                ):
                    alert["assigned"] = True
                    updated = True
                    break
            with open(ALERTS_FILE, "w") as f:
                json.dump(alerts, f, indent=4)
        if not updated:
            return JSONResponse(
                status_code=404,
                content={
                    "message": "No unassigned alerts found for the given machine."
                }
            )

        return JSONResponse(
            status_code=200,
            content={
                "message": "Alert assigned successfully."
            }
        )

    except Exception as e:

        return JSONResponse(
            status_code=500,
            content={"message": str(e)}
        )

# ========================= TOKEN USAGE FETCH API ========================

@app.get("/token-usage")
async def get_token_usage(current_user: User = Depends(get_current_user)):
    try:
        update_dashboard("backend", "total_requests")
        with get_db() as db:

            usage = (
                db.query(UserTokenUsage)
                .filter(UserTokenUsage.user_id == current_user.id)
                .order_by(UserTokenUsage.usage_date.asc())
                .all())

            return JSONResponse(
                status_code=200,
                content={
                    "token_usage": [
                        {
                            "date": item.usage_date.isoformat(),
                            "input_tokens": item.input_tokens,
                            "output_tokens": item.output_tokens,
                            "total_tokens": item.total_tokens,
                            "cost": item.cost
                        }
                        for item in usage]})

    except Exception:

        traceback.print_exc()

        return JSONResponse(
            status_code=500,
            content={
                "response": "Unable to fetch token usage."
            }
        )