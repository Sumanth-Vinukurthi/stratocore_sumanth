import re,httpx,os
import traceback
from langchain_openai import ChatOpenAI,OpenAIEmbeddings
from paddleocr import PaddleOCR
from openai import OpenAI
from langchain_chroma import Chroma
from langchain_experimental.graph_transformers import LLMGraphTransformer
from langchain_neo4j import Neo4jGraph
from langchain_community.document_compressors import JinaRerank
from sentence_transformers import SentenceTransformer
from pathlib import Path
from langchain_core.embeddings import Embeddings
from dotenv import load_dotenv
import truststore
truststore.inject_into_ssl()
PROJECT_ROOT = Path(__file__).resolve().parent.parent

try:
    
    load_dotenv()
    API_KEY = os.getenv("API_KEY_FOR_STRATO")

    low_tier = ChatOpenAI(
        model = "azure/genailab-maas-gpt-4.1-nano",
        api_key = API_KEY,
        base_url = "https://genailab.tcs.in",
        http_client=httpx.Client(verify=False,timeout=60.0),
        temperature=0
    )

    mid_tier = ChatOpenAI(
        model = "azure/genailab-maas-gpt-4.1-mini",
        api_key = API_KEY,
        base_url = "https://genailab.tcs.in",
        http_client=httpx.Client(verify=False,timeout=60.0),
        temperature=0
    )

    top_tier = ChatOpenAI(
        model = "azure/genailab-maas-gpt-4.1",
        api_key = API_KEY,
        base_url = "https://genailab.tcs.in",
        http_client=httpx.Client(verify=False,timeout=60.0),
        temperature=0
    )

    client = OpenAI(
        api_key= API_KEY,
        base_url="https://genailab.tcs.in",
        http_client=httpx.Client(verify=False, timeout=60.0),
        timeout=60.0
    )

    embedding_model = OpenAIEmbeddings(
        api_key= API_KEY,
        base_url="https://genailab.tcs.in",
        model = "azure/genailab-maas-text-embedding-3-large",
        http_client=httpx.Client(verify=False, timeout=60.0),
        timeout=60.0
    )

    class MiniLMEmbeddings(Embeddings):

        def __init__(self, model):
            self.model = model

        def embed_documents(self, texts):
            return self.model.encode(texts).tolist()

        def embed_query(self, text):
            return self.model.encode([text])[0].tolist()


    MiniLM_model = SentenceTransformer("all-MiniLM-L6-v2")

    embedding_function = MiniLMEmbeddings(MiniLM_model)

    cache_store = Chroma(
                collection_name="semantic_cache",
                embedding_function=embedding_function,
                persist_directory="Semantic_Caching/chroma_cache"
            )

    ocr = PaddleOCR(
    lang="en",
    use_doc_orientation_classify=False,
    use_doc_unwarping=False,
    use_textline_orientation=False,
    )

    vector_store = Chroma(
            collection_name="knowledge_base",
            embedding_function=embedding_model,
            persist_directory="chroma_db"
        )

    kgraph = Neo4jGraph(url="bolt://127.0.0.1:7687", username="neo4j", password="Hanuman@123", database="graph-db",)
    transformer = LLMGraphTransformer(llm=low_tier, ignore_tool_usage=True)
    print("Neo4j and transformer initialized")

    reranker = JinaRerank(
        jina_api_key="jina_a18fb067975f48a19b746bcde97c88d80MTjgfOAQyWC7BaSMFK3shq-dYKH",
        model="jina-reranker-v2-base-multilingual",
        top_n=3)
    
    
except Exception as e:

    print("Error occurred while initializing LLM objects:", repr(e))
    traceback.print_exc()



