from Utils.models import JudgeResult,ExtractedEntities
from Services.llm import low_tier,mid_tier,top_tier
from Utils.dashboard import update_dashboard
import traceback,time

def llm_for_nodes(node,model):
    if node=="Guardrail":
        return model.with_structured_output(JudgeResult,include_raw=True)
    elif node == "EntityExtraction":
        return model.with_structured_output(ExtractedEntities,include_raw=True)
        
def calculate_token_cost(model_name,input_tokens,output_tokens):
    
    MODEL_PRICING = {
    "azure/genailab-maas-gpt-4.1-nano": {
        "input": 0.10,
        "output": 0.40
    },
    "azure/genailab-maas-gpt-4.1-mini": {
        "input": 0.40,
        "output": 1.60
    },
    "azure/genailab-maas-gpt-4.1": {
        "input": 2.00,
        "output": 8.00
    }}
    
    pricing = MODEL_PRICING[model_name]
    input_cost = (input_tokens / 1_000_000) * pricing["input"]
    output_cost = (output_tokens / 1_000_000) * pricing["output"]

    return input_cost + output_cost


def invoke_llm_with_retry(messages,node=None,llm=None,retries=3,delay=1):

    models = [low_tier, mid_tier, top_tier]

    total_input_tokens = 0
    total_output_tokens = 0
    total_tokens = 0
    total_cost = 0.0

    for attempt in range(retries):

        try:

            if not llm:
                current_llm = models[attempt]

                response = llm_for_nodes(node, current_llm).invoke(messages)

                if (isinstance(response, dict) and "raw" in response):
                    if response.get("parsing_error") is not None:
                        raise ValueError(
                            f"Structured output parsing failed: "
                            f"{response['parsing_error']}"
                        )

            else:
                current_llm = llm
                response = current_llm.invoke(messages)

            # --------------------------------------------
            # TOKEN USAGE
            # --------------------------------------------

            if isinstance(response,dict):
                usage = response["raw"].usage_metadata
                response = response["parsed"]
            else:
                usage = response.usage_metadata
            input_tokens = usage.get("input_tokens", 0)
            output_tokens = usage.get("output_tokens", 0)   
            total = usage.get( "total_tokens", input_tokens + output_tokens)
            
            # --------------------------------------------
            # COST
            # --------------------------------------------

            model_name = current_llm.model_name
            cost = calculate_token_cost(model_name,input_tokens,output_tokens)

            # --------------------------------------------
            # ACCUMULATE
            # --------------------------------------------

            total_input_tokens += input_tokens
            total_output_tokens += output_tokens
            total_tokens += total
            total_cost += cost

            print(
                f"Attempt {attempt + 1} | "
                f"Model: {model_name} | "
                f"Input: {input_tokens} | "
                f"Output: {output_tokens} | "
                f"Cost: ${cost:.8f}"
            )

            return response, {
                "input_tokens": total_input_tokens,
                "output_tokens": total_output_tokens,
                "total_tokens": total_tokens,
                "cost": total_cost
            }

        except Exception:

            update_dashboard("llm", "retry_count")

            print("\n" + "=" * 100)
            print(
                f"LLM Invocation Failed "
                f"(Attempt {attempt + 1}/{retries})"
            )
            traceback.print_exc()
            print("=" * 100 + "\n")

            if attempt < retries - 1:
                time.sleep(delay)

    return None, {
        "input_tokens": total_input_tokens,
        "output_tokens": total_output_tokens,
        "total_tokens": total_tokens,
        "cost": total_cost
    }