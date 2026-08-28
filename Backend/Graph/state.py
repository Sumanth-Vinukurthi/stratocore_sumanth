from typing import Annotated
from typing_extensions import TypedDict
from langchain_core.documents import Document
from langchain_core.messages import BaseMessage
from langgraph.graph.message import add_messages

def update_graph_flow(left: list, right: list) -> list:
    if right is None:return left or []
    if right == []: return []
    return (left or []) + right


class AgentState(TypedDict):
    messages: Annotated[list[BaseMessage], add_messages]
    intent: str
    machine_id : str
    graph_data : list
    maintenance_logs : list[Document]
    sensor_and_eq_data : dict
    final_docs : list
    source : list[str]
    report : bool
    rewritten: dict
    token_usage : dict
    graph_flow: Annotated[list, update_graph_flow]