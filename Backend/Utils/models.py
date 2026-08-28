import warnings
warnings.filterwarnings(
    "ignore",
    message=".*allowed_objects.*"
)

warnings.filterwarnings(
    "ignore",
    message=".*PydanticSerializationUnexpectedValue.*"
)
from typing import Literal,Optional,List
from pydantic import BaseModel, Field

class JudgeResult(BaseModel):

    violation: Literal[
        "NONE",
        "PROMPT_INJECTION",
        "JAILBREAK",
        "OUT_OF_SCOPE"
    ] = Field(
        description=(
            "Security classification for the user query. "
            "Return 'NONE' if no security or policy violation is detected."
        )
    )

    route: Literal[
        "NONE",
        "GREETING",
        "IN_DOMAIN",
        "IN_MEMORY"
    ] = Field(
        description=(
            "Choose how the application should handle the query. "
            "'GREETING' for normal LLM conversation like greetings, "
            "'IN_MEMORY' if the query depends on previous conversation context "
            "or is a follow-up referring to something previously discussed, "
            "'NONE' if no specific handling is required, "
            "'IN_DOMAIN' if query is on manufacturing machine issues or related topics. "
            
        )
    )

    response: str = Field(
        description=(
            "Provide a direct response only when the route is 'GREETING'. "
            "Otherwise return an empty string."
        )
    )

    
class ExtractedEntities(BaseModel):

    machine_id: Optional[
        Literal["R101", "R102", "R103", "R104", "R105"]
    ] = Field(
        default=None,
        description="Manufacturing machine identifier."
    )

    response: Optional[str] = Field(
        default=None,
        description=(
            "Response to return directly to the user. Populate this when "
            "the latest query can be answered from the recent conversation, "
            "OR when clarification is required due to missing or ambiguous "
            "information."
        )
    )

    rewritten_query: Optional[str] = Field(
        default=None,
        description=(
            "Self-contained query for retrieval when the latest query "
            "cannot be answered from recent conversation and sufficient "
            "information is available to perform retrieval."
        )
    )