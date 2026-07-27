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
// plan; every step starts as "proposed" — nothing is pre-approved. Parameters are
// written the way a competent agent would fill them in (real-looking subjects, ticket
// descriptions, CRM values) rather than echoing the raw goal back.
export function mockPlan(goal: string): Plan {
  const g = goal.toLowerCase();
  const steps: Omit<PlanStep, "id" | "status">[] = [];

  // Scenario detection — deterministic, keyword-driven.
  const incident = /incident|outage|sev\b|postmortem|status update/.test(g);
  const feedback = /feedback|nps|survey|churn/.test(g);
  const loginBug = /login|sign-?in|auth/.test(g);
  const urgent = /urgent|asap|critical|sev1|p0/.test(g);

  if (/summar|notes|doc|read|review/.test(g)) {
    const doc = incident
      ? "Incident report INC-2047 — checkout latency spike (incident-2047.md)"
      : feedback
        ? "Customer feedback notes — July onboarding interviews (feedback-jul.md)"
        : `Working doc for: ${truncate(goal, 60)}`;
    steps.push({
      tool: "summarise_doc_mock",
      args: { doc },
      reasoning: "Read and summarise the source material before acting.",
    });
  }

  if (/ticket|bug|issue|track|task/.test(g)) {
    steps.push({
      tool: "create_ticket_mock",
      args: loginBug
        ? {
            title: "Login returns 500 after password reset",
            description:
              "Users who reset their password hit a 500 on their next sign-in attempt. Started after the v2.31 deploy; affects ~4% of daily logins. Repro steps, request IDs and error logs linked in the thread.",
            priority: urgent ? "high" : "normal",
          }
        : {
            title: truncate(sentence(goal), 60),
            description: `Tracking ticket for: ${sentence(goal)}. Owner, scope and acceptance criteria to be confirmed at triage.`,
            priority: urgent ? "high" : "normal",
          },
      reasoning: "Create a ticket so the work is tracked with an owner and priority.",
    });
  }

  if (/\bcrm\b|customer record|account record|pipeline/.test(g)) {
    steps.push({
      tool: "update_crm_mock",
      args: loginBug
        ? {
            record: "ACME Corp",
            field: "open_issue",
            value: "Login 500s after password reset — fix in progress (v2.31.1), ETA today",
          }
        : { record: "ACME Corp", field: "status", value: "Follow-up scheduled — awaiting customer reply" },
      reasoning: "Update the CRM so the account team has current context.",
    });
  }

  if (/email|reach out|follow up|notify|send|reply|contact/.test(g)) {
    steps.push({
      tool: "send_email_mock",
      args: incident
        ? {
            to: "dana.whitfield@example.com",
            subject: "Incident INC-2047: status update",
            body: [
              "Hi Dana,",
              "",
              "Status on INC-2047 (checkout latency spike):",
              "- Root cause: misconfigured cache TTL introduced in Tuesday's deploy.",
              "- Fix rolled out 14:10 UTC; error rate back under 0.1% and holding.",
              "- Impact: ~3% of checkouts slowed for 40 minutes; no data affected.",
              "",
              "Next steps: post-incident review Thursday; monitoring stays elevated for 48h.",
              "",
              "Thanks,",
              "JP",
            ].join("\n"),
          }
        : feedback
          ? {
              to: "alex.morgan@example.com",
              subject: "Following up on your onboarding feedback",
              body: [
                "Hi Alex,",
                "",
                "Thanks for the detailed notes on onboarding — they were genuinely useful.",
                "- The slow dashboard load you flagged is fixed in this week's release.",
                "- CSV export of reports is now scheduled for next quarter.",
                "",
                "Happy to walk you through the changes on a quick call if that helps.",
                "",
                "Best,",
                "JP",
              ].join("\n"),
            }
          : {
              to: "team@example.com",
              subject: `Update: ${truncate(sentence(goal), 45)}`,
              body: [
                "Hi team,",
                "",
                `Quick update on "${sentence(goal)}":`,
                "- Plan drafted and steps queued for approval.",
                "- I'll confirm once each approved step has run.",
                "",
                "Thanks,",
                "JP",
              ].join("\n"),
            },
      reasoning: "Notify the stakeholder of the outcome with a concrete summary.",
    });
  }

  if (steps.length === 0) {
    // Sensible default plan.
    steps.push(
      {
        tool: "summarise_doc_mock",
        args: { doc: `Project brief for: ${truncate(goal, 60)}` },
        reasoning: "Summarise the brief to ground the work.",
      },
      {
        tool: "send_email_mock",
        args: {
          to: "team@example.com",
          subject: `Proposed plan: ${truncate(sentence(goal), 45)}`,
          body: [
            "Hi team,",
            "",
            `Sharing the proposed plan for "${sentence(goal)}":`,
            "- Summarise the brief, then run the approved follow-up steps.",
            "- Every step goes through the approval queue before it executes.",
            "",
            "Thanks,",
            "JP",
          ].join("\n"),
        },
        reasoning: "Share the plan with the team.",
      }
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
// Sentence-case a goal fragment: capitalise the first letter, strip a trailing period.
function sentence(s: string): string {
  const t = s.trim().replace(/\.+$/, "");
  return t.charAt(0).toUpperCase() + t.slice(1);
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
