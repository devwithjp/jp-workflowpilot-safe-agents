import Anthropic from "@anthropic-ai/sdk";
import type { Plan, PlanStep, ToolName } from "./types";
import { toolDefs, toolList } from "./tools";

export function livePlannerAvailable(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic());

function stepId(goal: string, i: number): string {
  let h = 5381;
  const s = `${goal}:${i}`;
  for (let j = 0; j < s.length; j++) h = (h * 33) ^ s.charCodeAt(j);
  return `s_${(h >>> 0).toString(36)}`;
}

// Mock planner: keyword-driven, deterministic. Always proposes a plausible multi-step
// plan; every step starts as "proposed" — nothing is pre-approved.
export function mockPlan(goal: string): Plan {
  const g = goal.toLowerCase();
  const steps: Omit<PlanStep, "id" | "status">[] = [];

  if (/summar|notes|doc|read|review/.test(g)) {
    steps.push({ tool: "summarise_doc_mock", args: { doc: extract(goal, "the document") }, reasoning: "Read and summarise the source material before acting." });
  }
  if (/ticket|bug|issue|track|task/.test(g)) {
    steps.push({ tool: "create_ticket_mock", args: { title: truncate(goal, 60), priority: /urgent|asap|critical/.test(g) ? "high" : "normal" }, reasoning: "Create a ticket so the work is tracked." });
  }
  if (/crm|customer|record|account|update/.test(g)) {
    steps.push({ tool: "update_crm_mock", args: { record: "ACME Corp", field: "status", value: "follow-up" }, reasoning: "Update the CRM so the team has current context." });
  }
  if (/email|reach out|follow up|notify|send|reply|contact/.test(g)) {
    steps.push({ tool: "send_email_mock", args: { to: "stakeholder@example.com", subject: truncate(goal, 50), body: `Hi,\n\nRegarding: ${goal}.\n\nThanks` }, reasoning: "Notify the stakeholder of the outcome." });
  }

  if (steps.length === 0) {
    // Sensible default plan.
    steps.push(
      { tool: "summarise_doc_mock", args: { doc: "the brief" }, reasoning: "Summarise the brief to ground the work." },
      { tool: "send_email_mock", args: { to: "team@example.com", subject: truncate(goal, 50), body: `Plan for: ${goal}` }, reasoning: "Share the plan with the team." }
    );
  }

  return {
    id: `plan_${stepId(goal, 0)}`,
    goal,
    mode: "mock",
    steps: steps.map((s, i) => ({ ...s, id: stepId(goal, i + 1), status: "proposed" as const })),
  };
}

function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
function extract(goal: string, fallback: string): string {
  return truncate(goal, 50) || fallback;
}

// Live planner: Claude proposes tool calls via real tool-use. We take the proposed
// tool_use blocks as the plan and DO NOT execute them — they go straight to the human
// approval queue. This is the manual-loop interception pattern.
export async function livePlan(goal: string): Promise<Plan> {
  const tools = toolList.map((t) => ({
    name: t.name,
    description: t.description,
    input_schema: {
      type: "object" as const,
      properties: Object.fromEntries(t.args.map((a) => [a.key, { type: "string" }])),
      required: t.args.map((a) => a.key),
    },
  }));

  const res = await getClient().messages.create({
    model: "claude-opus-4-8",
    max_tokens: 1024,
    system:
      "You are a planning agent. Propose the tool calls needed to accomplish the user's goal using ONLY the provided mock tools. Propose all steps in one go. Do not assume anything has executed — a human will approve each step before it runs.",
    tools,
    tool_choice: { type: "any" },
    messages: [{ role: "user", content: goal }],
  });

  const steps: PlanStep[] = res.content
    .filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use")
    .filter((b) => b.name in toolDefs)
    .map((b, i) => ({
      id: stepId(goal, i + 1),
      tool: b.name as ToolName,
      args: (b.input ?? {}) as Record<string, string>,
      reasoning: "Proposed by the planning agent.",
      status: "proposed" as const,
    }));

  if (steps.length === 0) return mockPlan(goal); // fall back if the model proposed no tools
  return { id: `plan_${stepId(goal, 0)}`, goal, mode: "live", steps };
}
