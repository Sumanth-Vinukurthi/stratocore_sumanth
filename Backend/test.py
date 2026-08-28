# import truststore
# truststore.inject_into_ssl()

# # from huggingface_hub import hf_hub_download

# # print(
# #     hf_hub_download(
# #         repo_id="bert-base-uncased",
# #         filename="tokenizer_config.json",
# #     )
# # )




# # import requests

# # response = requests.post("http://localhost:5000/sensor-data", json={"machine_id": "MCH_4","timestamp": "2026-07-30 08:55:00"})
# # print(response.json())

# # response = requests.post(
# #         "http://localhost:8500/equipment-metadata",
# #         json={"machine_id": "MCH_4"},
# #         timeout=10
# #     )

# # print("Equipment Metadata:", response.json())

# from langchain_community.document_compressors import JinaRerank
# from langchain_core.documents import Document

# docs = [
#     Document(page_content="Python is a programming language.",metadata={"source": "doc1.txt"}),
#     Document(page_content="MongoDB stores documents.",metadata={"source": "doc2.txt"}), 
#     Document(page_content="LangGraph is an orchestration framework.",metadata={"source": "doc3.txt"}),
# ]

# def reranking(query:str, docs:list):
#     reranker = JinaRerank(jina_api_key="jina_a18fb067975f48a19b746bcde97c88d80MTjgfOAQyWC7BaSMFK3shq-dYKH", model="jina-reranker-v2-base-multilingual")
#     return reranker.compress_documents(documents=docs, query=query)

# print(reranking("which stores documents?",docs))


import requests
s = "R101"
response = requests.get(
            f"http://localhost:5000/live-sensors/{s}",
            timeout=10)

# print(response.json())
s = "R101"
response = requests.get(
                f"http://localhost:5000/operational-logs/{s}",
                timeout=10
            )

operational_logs = response.json()
print(operational_logs)