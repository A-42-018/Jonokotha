// The assistant in LangGraph.js: an explicit graph of two nodes, "model" and "tools", looping until the model stops asking.
import { ChatAnthropic } from "@langchain/anthropic";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { tool } from "@langchain/core/tools";
import { END, MessagesAnnotation, START, StateGraph } from "@langchain/langgraph";
import { ToolNode, toolsCondition } from "@langchain/langgraph/prebuilt";
import { SYSTEM, TOOLS, type Office } from "./office.ts";
import type { Settings } from "./settings.ts";

export async function ask(question: string, office: Office, s: Settings): Promise<string> {
  const tools = TOOLS.map((t) => tool(async (args: unknown) => office.run(t.name, args), { name: t.name, description: t.description, schema: t.schema }));
  const model = new ChatAnthropic({ model: s.model, apiKey: s.apiKey, anthropicApiUrl: s.baseUrl, maxTokens: s.maxTokens, maxRetries: 1 }).bindTools(tools);
  const graph = new StateGraph(MessagesAnnotation)
    .addNode("model", async (state) => ({ messages: [await model.invoke([new SystemMessage(SYSTEM), ...state.messages])] }))
    .addNode("tools", new ToolNode(tools))
    .addEdge(START, "model")
    .addConditionalEdges("model", toolsCondition, ["tools", END])
    .addEdge("tools", "model")
    .compile();
  const result = await graph.invoke({ messages: [new HumanMessage(question)] }, { recursionLimit: s.maxSteps * 2 + 1 });
  return result.messages.at(-1)!.text;
}
