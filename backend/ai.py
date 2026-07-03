import os
import json
import logging
from typing import Dict, Any, List, Optional
import anthropic
from sqlalchemy.orm import Session
import tools

logger = logging.getLogger(__name__)

# Initialize client. In production, this reads ANTHROPIC_API_KEY from environment variables
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY")
client = None

if ANTHROPIC_API_KEY:
    client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY)
else:
    logger.warning("ANTHROPIC_API_KEY is not set. AI query endpoint will mock responses.")

# Define the Anthropic tool schemas
CLAUDE_TOOLS = [
    {
        "name": "get_total_expenses",
        "description": "Calculates the total sum of expense payments. Optionally filter by category and date range.",
        "input_schema": {
            "type": "object",
            "properties": {
                "category": {
                    "type": "string",
                    "description": "The category name (e.g. AWS, SaaS, Marketing, Meals, Travel) case-insensitive."
                },
                "start_date": {
                    "type": "string",
                    "description": "The start date of the period in YYYY-MM-DD format."
                },
                "end_date": {
                    "type": "string",
                    "description": "The end date of the period in YYYY-MM-DD format."
                }
            }
        }
    },
    {
        "name": "get_top_categories",
        "description": "Get the top spending categories ordered by highest spend first.",
        "input_schema": {
            "type": "object",
            "properties": {
                "limit": {
                    "type": "integer",
                    "description": "Maximum number of categories to return. Defaults to 5.",
                    "default": 5
                }
            }
        }
    },
    {
        "name": "get_transactions",
        "description": "Retrieve transactions list matching optional filter parameters like category, amount limits, and dates.",
        "input_schema": {
            "type": "object",
            "properties": {
                "category": {
                    "type": "string",
                    "description": "Filter by category name (case-insensitive)."
                },
                "start_date": {
                    "type": "string",
                    "description": "Start date in YYYY-MM-DD format."
                },
                "end_date": {
                    "type": "string",
                    "description": "End date in YYYY-MM-DD format."
                },
                "min_amount": {
                    "type": "number",
                    "description": "Minimum transaction amount."
                },
                "max_amount": {
                    "type": "number",
                    "description": "Maximum transaction amount."
                },
                "limit": {
                    "type": "integer",
                    "description": "Limit the number of returned transactions. Defaults to 20.",
                    "default": 20
                }
            }
        }
    },
    {
        "name": "generate_report",
        "description": "Generates a CSV or PDF report of spending and transactions for a specific period, and returns a download link.",
        "input_schema": {
            "type": "object",
            "properties": {
                "type": {
                    "type": "string",
                    "enum": ["pdf", "csv"],
                    "description": "The format of the report to generate (pdf or csv)."
                },
                "period": {
                    "type": "string",
                    "enum": ["this_month", "last_month", "this_quarter", "last_quarter", "this_year", "all"],
                    "description": "The reporting period."
                }
            },
            "required": ["type", "period"]
        }
    },
    {
        "name": "send_alert",
        "description": "Sends a budget alert or notification to the user or system logs.",
        "input_schema": {
            "type": "object",
            "properties": {
                "message": {
                    "type": "string",
                    "description": "The detailed alert message text to send."
                }
            },
            "required": ["message"]
        }
    }
]

def execute_tool_by_name(name: str, args: Dict[str, Any], db: Session) -> Any:
    """
    Executes the Python tool function matching the requested name from Claude.
    """
    logger.info(f"Executing tool {name} with arguments: {args}")
    if name == "get_total_expenses":
        return tools.get_total_expenses(
            db, 
            category=args.get("category"), 
            start_date=args.get("start_date"), 
            end_date=args.get("end_date")
        )
    elif name == "get_top_categories":
        return tools.get_top_categories(
            db, 
            limit=args.get("limit", 5)
        )
    elif name == "get_transactions":
        return tools.get_transactions(
            db,
            category=args.get("category"),
            start_date=args.get("start_date"),
            end_date=args.get("end_date"),
            min_amount=args.get("min_amount"),
            max_amount=args.get("max_amount"),
            limit=args.get("limit", 20)
        )
    elif name == "generate_report":
        return tools.generate_report(
            db,
            type=args.get("type"),
            period=args.get("period")
        )
    elif name == "send_alert":
        return tools.send_alert(
            db,
            message=args.get("message")
        )
    else:
        raise ValueError(f"Tool {name} is not implemented")

def query_claude(query: str, db: Session) -> Dict[str, Any]:
    """
    Performs a multi-turn tool calling sequence with Claude.
    1. Sends query + tools definitions.
    2. Receives tool call requests, executes them against DB.
    3. Feeds tool responses back to Claude to formulate final text explanation.
    """
    if not client:
        # Mock Response Fallback if API Key is missing
        logger.warning("No Anthropic API Key provided, returning mocked response.")
        return mock_claude_response(query, db)

    try:
        # Step 1: Initial call to Claude with tools schema
        system_prompt = (
            "You are a helpful, professional financial AI assistant for the Payment Tracker app. "
            "You have access to live database tools to fetch transactions, sums, top categories, "
            "generate PDF/CSV reports, and trigger alerts. "
            "Always try to use the tools to answer user questions factually. "
            "When using report generation tools, present the user with the download URL."
        )

        messages = [
            {"role": "user", "content": query}
        ]

        logger.info(f"Sending query to Claude: {query}")
        response = client.messages.create(
            model="claude-3-5-sonnet-20241022",
            max_tokens=1024,
            system=system_prompt,
            tools=CLAUDE_TOOLS,
            messages=messages
        )

        tool_calls_executed = []

        # Step 2: Loop to handle tool usage requests from Claude
        while response.stop_reason == "tool_use":
            # Extract tool use blocks and text blocks
            tool_use_blocks = [block for block in response.content if block.type == "tool_use"]
            
            # Prepare messages list for next turn by appending the assistant's previous response
            messages.append({"role": "assistant", "content": response.content})
            
            # Execute tool calls and prepare the tool results content
            tool_result_contents = []
            for block in tool_use_blocks:
                tool_name = block.name
                tool_args = block.input
                tool_id = block.id
                
                # Keep record of tool calls for API output
                tool_calls_executed.append({
                    "name": tool_name,
                    "arguments": tool_args
                })
                
                # Execute Python function
                try:
                    result = execute_tool_by_name(tool_name, tool_args, db)
                    result_str = json.dumps(result)
                except Exception as err:
                    logger.error(f"Error executing tool {tool_name}: {err}")
                    result_str = json.dumps({"status": "error", "message": str(err)})
                
                tool_result_contents.append({
                    "type": "tool_result",
                    "tool_use_id": tool_id,
                    "content": result_str
                })
                
            # Append the tool result messages from the system/user side
            messages.append({"role": "user", "content": tool_result_contents})
            
            # Send results back to Claude
            logger.info("Sending tool results back to Claude...")
            response = client.messages.create(
                model="claude-3-5-sonnet-20241022",
                max_tokens=1024,
                system=system_prompt,
                tools=CLAUDE_TOOLS,
                messages=messages
            )

        # Extract final answer
        final_text = ""
        for block in response.content:
            if block.type == "text":
                final_text += block.text
                
        return {
            "query": query,
            "response": final_text,
            "tool_calls": tool_calls_executed
        }

    except Exception as e:
        logger.error(f"Error during Claude API calling: {e}", exc_info=True)
        return {
            "query": query,
            "response": f"Sorry, I encountered an error communicating with the AI backend: {str(e)}",
            "tool_calls": []
        }

def mock_claude_response(query: str, db: Session) -> Dict[str, Any]:
    """
    A lightweight, rule-based fallback tool to simulate Claude tool calling
    in case there is no Anthropic API Key configured.
    """
    query_lower = query.lower()
    tool_calls = []
    response_text = ""

    if "total" in query_lower or "expense" in query_lower or "spend" in query_lower:
        # parse category if any
        resolved_cat = None
        categories = [c.name.lower() for c in db.query(models.Category).all()]
        for cat in categories:
            if cat in query_lower:
                resolved_cat = cat
                break
        
        args = {"category": resolved_cat}
        tool_calls.append({"name": "get_total_expenses", "arguments": args})
        res = tools.get_total_expenses(db, category=resolved_cat)
        response_text = f"Based on the local database analysis (Mock Mode), your total expenses for category **{res['category']}** are **${res['total']:,.2f} USD**."

    elif "top" in query_lower or "category" in query_lower or "categories" in query_lower:
        tool_calls.append({"name": "get_top_categories", "arguments": {"limit": 5}})
        res = tools.get_top_categories(db, limit=5)
        response_text = "Here are your top spending categories (Mock Mode):\n\n"
        for item in res:
            response_text += f"- **{item['category']}**: ${item['total']:,.2f} ({item['percentage']}% of total)\n"

    elif "report" in query_lower or "export" in query_lower:
        # Determine CSV or PDF
        fmt = "pdf" if "pdf" in query_lower else "csv"
        period = "this_month"
        if "quarter" in query_lower:
            period = "this_quarter"
        elif "year" in query_lower:
            period = "this_year"
        elif "last month" in query_lower:
            period = "last_month"
            
        args = {"type": fmt, "period": period}
        tool_calls.append({"name": "generate_report", "arguments": args})
        res = tools.generate_report(db, type=fmt, period=period)
        response_text = f"I have successfully generated your {fmt.upper()} report for {period.replace('_', ' ')} (Mock Mode).\n\n" \
                        f"Summary: {res['summary']}\n" \
                        f"Download it here: [{res['file_name']}]({res['download_url']})"
    else:
        # default response
        txs = tools.get_transactions(db, limit=5)
        tool_calls.append({"name": "get_transactions", "arguments": {"limit": 5}})
        response_text = "Hello! I am your AI Payment Assistant (running in mock fallback mode as no API key was configured).\n\n" \
                        "Here are some of your recent transactions:\n"
        for tx in txs:
            response_text += f"- {tx['date']}: {tx['category']} - **${tx['amount']}** ({tx['description'] or 'No description'})\n"
        
        response_text += "\nTry asking questions about your total expenses, top categories, or generating reports!"

    return {
        "query": query,
        "response": response_text,
        "tool_calls": tool_calls
    }
