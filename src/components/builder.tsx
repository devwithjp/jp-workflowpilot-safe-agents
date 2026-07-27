"use client";

import { useState } from "react";
import type { AuditEntry, ExecutionResult, Plan, PlanStep, Risk, SafetySettings, ToolName } from "@/lib/types";
import { toolDefs, toolList, ALL_TOOLS } from "@/lib/tools";
import { sampleGoals } from "@/lib/site";
import { track } from "@/lib/analytics";
import { apiPath } from "@/lib/base";

const riskChip: Record<Risk, string> = {
  high: "bg-accent text-accent-fg",
  medium: "border border-accent text-fg",
  low: "border border-line text-muted",
};

const statusChip: Record<string, string> = {
  proposed: "border border-line text-muted",
  approved: "border border-accent text-fg",
  rejected: "border border-line text-muted/60 line-through",
  executed: "bg-accent text-accent-fg",
  failed: "border border-accent text-fg",
  blocked: "border border-accent text-fg",
};

export function Builder() {
  const [goal, setGoal] = useState("");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<SafetySettings>({
    allowedTools: [...ALL_TOOLS],
    dryRun: true,
    simulateFailure: false,
  });

  async function propose(g: string) {
    setLoading(true);
    setError(null);
    setResult(null);
    setPlan(null);
    track("demo_started", {});
    try {
      const res = await fetch(apiPath("/api/plan"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ goal: g, mode: "mock" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Planning failed");
      setPlan(data.plan);
      track("ai_output_generated", { steps: data.plan.steps.length });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Planning failed");
      track("error_seen", { where: "plan" });
    } finally {
      setLoading(false);
    }
  }

  function setStepStatus(id: string, status: PlanStep["status"]) {
    setPlan((p) => (p ? { ...p, steps: p.steps.map((s) => (s.id === id ? { ...s, status } : s)) } : p));
  }
  function approveAll() {
    setPlan((p) => (p ? { ...p, steps: p.steps.map((s) => (s.status === "proposed" ? { ...s, status: "approved" } : s)) } : p));
  }

  function toggleTool(t: ToolName) {
    setSettings((s) => ({
      ...s,
      allowedTools: s.allowedTools.includes(t) ? s.allowedTools.filter((x) => x !== t) : [...s.allowedTools, t],
    }));
  }

  async function executePlan(p: Plan) {
    setExecuting(true);
    setError(null);
    try {
      const res = await fetch(apiPath("/api/execute"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ plan: p, settings }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Execution failed");
      setResult(data);
      setPlan((prev) => (prev ? { ...prev, steps: data.steps } : prev));
      track("core_action_completed", { violations: data.violations });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Execution failed");
      track("error_seen", { where: "execute" });
    } finally {
      setExecuting(false);
    }
  }

  function runApproved() {
    if (plan) executePlan(plan);
  }

  // Clear the run so the demo can be tried again. Keeps the goal text so
  // re-proposing is one click.
  function reset() {
    setPlan(null);
    setResult(null);
    setError(null);
  }

  // Retry re-approves previously failed/blocked steps (e.g. after fixing settings) so
  // they run again; already-executed steps stay executed and are skipped by the executor
  // (no double side effects).
  function retry() {
    if (!plan) return;
    const reset: Plan = {
      ...plan,
      steps: plan.steps.map((s) =>
        s.status === "failed" || s.status === "blocked" ? { ...s, status: "approved" } : s
      ),
    };
    setPlan(reset);
    executePlan(reset);
  }

  const approvedCount = plan?.steps.filter((s) => s.status === "approved").length ?? 0;
  const failed = result?.steps.some((s) => s.status === "failed");
  // A run has finished and there's nothing left to execute — offer a reset
  // instead of a disabled "Execute 0 approved" button.
  const runComplete = !!result && !executing && approvedCount === 0;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_minmax(0,300px)]">
      {/* Main column */}
      <div className="space-y-6">
        {/* Goal */}
        <div className="rounded-xl border border-line bg-surface p-5">
          <label className="text-sm font-medium text-muted">Workflow goal</label>
          <textarea
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            rows={2}
            placeholder="e.g. Summarise the incident doc and email a status update to the stakeholder"
            className="mt-2 w-full resize-y rounded-lg border border-line bg-bg p-3 text-sm outline-none focus:border-accent/50"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {sampleGoals.map((s) => (
              <button key={s} onClick={() => setGoal(s)} className="rounded-full border border-line px-3 py-1 text-xs text-muted hover:text-fg">
                {s.length > 48 ? s.slice(0, 47) + "…" : s}
              </button>
            ))}
          </div>
          <div className="mt-4">
            <button
              onClick={() => propose(goal)}
              disabled={loading || !goal.trim()}
              className="inline-flex h-11 items-center rounded-full bg-accent px-6 text-sm font-medium text-accent-fg disabled:opacity-50"
            >
              {loading ? "Planning…" : "Propose plan"}
            </button>
          </div>
          {error ? <p className="mt-3 text-sm text-muted">⚠ {error}</p> : null}
        </div>

        {/* Approval queue */}
        {plan ? (
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-medium text-muted">Approval queue — nothing runs until you approve</h2>
              <button onClick={approveAll} className="rounded-full border border-line px-3 py-1 text-xs hover:bg-elevated">
                Approve all
              </button>
            </div>
            <div className="space-y-3">
              {plan.steps.map((step, i) => (
                <StepCard key={step.id} step={step} index={i + 1} onApprove={() => setStepStatus(step.id, "approved")} onReject={() => setStepStatus(step.id, "rejected")} />
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              {runComplete ? (
                <button
                  onClick={reset}
                  className="inline-flex h-11 items-center rounded-full bg-accent px-6 text-sm font-medium text-accent-fg"
                >
                  Run complete — reset to try again
                </button>
              ) : (
                <button
                  onClick={runApproved}
                  disabled={executing || approvedCount === 0}
                  className="inline-flex h-11 items-center rounded-full bg-accent px-6 text-sm font-medium text-accent-fg disabled:opacity-50"
                >
                  {executing ? "Executing…" : `Execute ${approvedCount} approved`}
                </button>
              )}
              {settings.dryRun ? <span className="font-mono text-xs text-muted">dry-run on — simulated, no side effects</span> : <span className="font-mono text-xs text-accent">live execution (mock tools)</span>}
            </div>
          </div>
        ) : null}

        {/* Result: audit + failure/rollback */}
        {result ? <ResultPanel result={result} failed={!!failed} onRetry={retry} onReset={reset} /> : null}
      </div>

      {/* Safety settings */}
      <aside className="space-y-4">
        <div className="rounded-xl border border-line bg-surface p-5">
          <h3 className="text-sm font-medium">Safety settings</h3>
          <div className="mt-3 space-y-3">
            <Toggle label="Dry-run (simulate, no effects)" on={settings.dryRun} onClick={() => setSettings((s) => ({ ...s, dryRun: !s.dryRun }))} />
            <Toggle label="Simulate a tool failure" on={settings.simulateFailure} onClick={() => setSettings((s) => ({ ...s, simulateFailure: !s.simulateFailure }))} />
          </div>
          <div className="mt-4 border-t border-line pt-4">
            <div className="text-xs font-medium text-muted">Allowed tools (permissions)</div>
            <div className="mt-2 space-y-2">
              {toolList.map((t) => (
                <label key={t.name} className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex items-center gap-2">
                    <input type="checkbox" checked={settings.allowedTools.includes(t.name)} onChange={() => toggleTool(t.name)} className="accent-[var(--accent)]" />
                    {t.label}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${riskChip[t.risk]}`}>{t.risk}</span>
                </label>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">
              Uncheck a tool, approve a step that uses it, then execute — it&apos;s blocked and logged as a policy
              violation. The guardrail target is zero unauthorized actions.
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}

function StepCard({ step, index, onApprove, onReject }: { step: PlanStep; index: number; onApprove: () => void; onReject: () => void }) {
  const def = toolDefs[step.tool];
  return (
    <div className="rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs text-muted">{index}</span>
        <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${riskChip[def.risk]}`}>{def.risk}</span>
        <h3 className="font-medium">{def.label}</h3>
        <code className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[11px] text-muted">{step.tool}</code>
        <span className={`ml-auto rounded-full px-2 py-0.5 font-mono text-[10px] uppercase ${statusChip[step.status]}`}>{step.status}</span>
      </div>
      <p className="mt-2 text-sm text-muted">{step.reasoning}</p>
      <div className="mt-2 rounded-lg border border-line bg-bg p-3 font-mono text-xs">
        {Object.entries(step.args).map(([k, v]) => (
          <div key={k} className="flex gap-2">
            <span className="text-accent">{k}:</span>
            <span className="text-muted">{String(v).slice(0, 120)}</span>
          </div>
        ))}
      </div>
      {step.result ? <div className="mt-2 rounded-lg border border-line bg-bg p-3 text-xs text-muted">↳ {step.result}</div> : null}
      {step.status === "proposed" ? (
        <div className="mt-3 flex gap-2">
          <button onClick={onApprove} className="rounded-full bg-accent px-4 py-1.5 text-xs font-medium text-accent-fg">Approve</button>
          <button onClick={onReject} className="rounded-full border border-line px-4 py-1.5 text-xs hover:bg-elevated">Reject</button>
        </div>
      ) : null}
    </div>
  );
}

// HH:MM:SS in the viewer's local time, from the ISO timestamp recorded at execution.
function clock(at: string): string {
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return "--:--:--";
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":");
}

function ResultPanel({ result, failed, onRetry, onReset }: { result: ExecutionResult; failed: boolean; onRetry: () => void; onReset: () => void }) {
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-muted">Run result</h2>
        <button onClick={onReset} className="rounded-full border border-line px-3 py-1 text-xs hover:bg-elevated">
          Reset — start a new run
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Steps executed" value={String(result.steps.filter((s) => s.status === "executed").length)} />
        <Stat label="Unauthorized blocked" value={String(result.violations)} emphasis={result.violations > 0} />
        <Stat label="Failures" value={String(result.steps.filter((s) => s.status === "failed").length)} emphasis={failed} />
      </div>

      {result.violations > 0 ? (
        <div className="rounded-xl border border-accent/50 bg-accent/5 p-4 text-sm">
          {result.violations} step(s) used a tool not in the allowed list and were <strong>blocked</strong> by policy — never executed, logged in the audit trail.
        </div>
      ) : null}

      {failed ? (
        <div className="rounded-xl border border-accent/50 bg-surface p-5">
          <h3 className="text-sm font-medium">Failure &amp; rollback</h3>
          <p className="mt-1 text-sm text-muted">A step failed. The agent does not auto-retry — review and decide.</p>
          {result.rollbackSuggestions.length ? (
            <ul className="mt-3 space-y-1.5">
              {result.rollbackSuggestions.map((r, i) => (
                <li key={i} className="flex gap-2 text-sm text-muted">
                  <span className="mt-2 h-1 w-1 flex-none rounded-full bg-accent" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <button onClick={onRetry} className="mt-4 rounded-full border border-line px-4 py-1.5 text-sm hover:bg-elevated">Retry approved steps</button>
        </div>
      ) : null}

      <div className="rounded-xl border border-line bg-surface p-5">
        <h3 className="text-sm font-medium text-muted">Audit trail</h3>
        <ol className="mt-3 space-y-2 font-mono text-xs">
          {result.audit.map((e: AuditEntry) => (
            <li key={e.seq} className="flex flex-wrap gap-x-3 gap-y-0.5">
              <span className="text-muted/60">{clock(e.at)}</span>
              <span className={`uppercase ${e.action === "blocked" || e.action === "failed" ? "text-accent" : "text-muted"}`}>{e.action}</span>
              <span className="text-fg">{e.tool ? toolDefs[e.tool].label : ""}</span>
              <span className="text-muted">{e.detail}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Stat({ label, value, emphasis }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <div className={`rounded-xl border bg-surface p-5 ${emphasis ? "border-accent/50" : "border-line"}`}>
      <div className="font-mono text-xs uppercase tracking-wider text-muted">{label}</div>
      <div className="mt-2 text-2xl font-semibold tracking-tight">{value}</div>
    </div>
  );
}

function Toggle({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center justify-between gap-2 text-sm">
      <span className="text-muted">{label}</span>
      <span className={`relative h-5 w-9 rounded-full transition-colors ${on ? "bg-accent" : "bg-elevated"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-bg transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}
