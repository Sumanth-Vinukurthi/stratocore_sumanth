import asyncio
from langchain_mcp_adapters.client import MultiServerMCPClient
from Services.llm import PROJECT_ROOT

mcp_tools= None
async def mcp_func():
    client = MultiServerMCPClient(
        {
            "demo": {
                "transport": "stdio",
                "command": "python",
                "args": [str(PROJECT_ROOT/"Mcp_Server"/"mcp_server.py")]
            }
        }
    )

    tools = await client.get_tools()
    return tools


async def initialize_mcp():
    global mcp_tools
    mcp_tools = await mcp_func()



# asyncio.run(mcp_func())