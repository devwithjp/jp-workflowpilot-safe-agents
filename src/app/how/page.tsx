import type { Metadata } from "next";
import { Section, SectionHeader, Eyebrow } from "@/components/ui";

export const metadata: Metadata = {
  title: "How it works",
  description: "The WorkflowPilot safe-agent loop: propose → approve → execute → audit, with rollback.",
};

const steps = [
  { n: "1", t: "Goal", d: "State a plain-language objective." },
  { n: "2", t: "Plan", d: "The planner proposes an ordered set of tool calls (tool, args, reasoning). In live mode, claude-opus-4-8 proposes them via real tool-use — and they are intercepted, never executed." },
  { n: "3", t: "Approve", d: "Every step starts as 'proposed'. Nothing runs until a human approves it — the load-bearing safety gate." },
  { n: "4", t: "Execute", d: "Only approved steps run, against mock tools. A step whose tool isn't in the allowed list is blocked and logged as a policy violation." },
  { n: "5", t: "Audit", d: "Every transition — proposed, approved, rejected, executed, blocked, failed, rolled-back — is recorded in an append-only trail." },
  { n: "6", t: "Recover", d: "A failure is never auto-retried; the agent surfaces it with a rollback suggestion for a human to decide." },
];

export default function HowPage() {
  return (
    <Section>
      <SectionHeader
        eyebrow="How it works"
        title="Trust by design"
        intro="Approval gates, audit trails, and rollback aren't friction on top of an agent — they're the product. Mock tools and a dry-run default let you prove the safety model with zero blast radius."
      />
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {steps.map((s) => (
          <div key={s.n} className="flex gap-4 rounded-xl border border-line bg-surface p-5">
            <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full border border-line bg-elevated font-mono text-sm text-accent">
              {s.n}
            </span>
            <div>
              <div className="font-medium">{s.t}</div>
              <p className="mt-1 text-sm leading-relaxed text-muted">{s.d}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-12 max-w-2xl">
        <Eyebrow>Why a manual tool-calling loop</Eyebrow>
        <p className="mt-3 leading-relaxed text-muted">
          Instead of an auto tool-runner, the planner uses a manual loop so every proposed tool call is intercepted
          before execution and routed to the human approval queue. That interception point is where trust lives.
        </p>
        <Eyebrow>Why mock tools only</Eyebrow>
        <p className="mt-3 leading-relaxed text-muted">
          Autonomy is the risk, so the demo proves the scaffolding — approval, permissions, audit, rollback — against
          mock tools (<span className="font-mono text-fg">send_email_mock</span>, <span className="font-mono text-fg">create_ticket_mock</span>, …).
          No real Gmail, Slack, Jira, or CRM is connected, by design.
        </p>
        <Eyebrow>The guardrail</Eyebrow>
        <p className="mt-3 leading-relaxed text-muted">
          Unauthorized tool attempts have a target of zero. Uncheck a tool in safety settings, approve a step that uses
          it, and watch it get blocked and logged — the policy holds.
        </p>
      </div>
    </Section>
  );
}
