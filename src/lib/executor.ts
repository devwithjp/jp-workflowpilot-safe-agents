import type { AuditEntry, ExecutionResult, Plan, PlanStep, SafetySettings } from "./types";
import { runTool, rollbackFor } from "./tools";

// Executes a plan under the safety policy. Only steps the human APPROVED run. A step
// whose tool is not in allowedTools is BLOCKED and counted as a policy violation — never
// auto-retried. dryRun simulates without "side effects". Every transition is audited.
export function execute(plan: Plan, settings: SafetySettings): ExecutionResult {
  const audit: AuditEntry[] = [];
  let seq = 0;
  const log = (e: Omit<AuditEntry, "seq" | "at">) =>
    audit.push({ seq: seq++, at: new Date().toISOString(), ...e });
  let violations = 0;
  const rollbackSuggestions: string[] = [];

  const steps: PlanStep[] = plan.steps.map((s) => ({ ...s }));

  for (const step of steps) {
    if (step.status === "rejected") {
      log({ action: "rejected", stepId: step.id, tool: step.tool, detail: "Rejected by reviewer; not executed." });
      continue;
    }
    if (step.status !== "approved") {
      // proposed but not approved → not executed (approval gate).
      continue;
    }

    // Permission check — the load-bearing guardrail.
    if (!settings.allowedTools.includes(step.tool)) {
      step.status = "blocked";
      violations++;
      log({ action: "blocked", stepId: step.id, tool: step.tool, detail: `Policy violation: ${step.tool} is not in the allowed-tools list. Blocked.` });
      continue;
    }

    if (settings.dryRun) {
      step.status = "executed";
      step.result = `[dry-run] would run ${step.tool}(${JSON.stringify(step.args)})`;
      log({ action: "executed", stepId: step.id, tool: step.tool, detail: "Dry-run: simulated, no side effects." });
      continue;
    }

    // Real (mock) execution.
    const forceFail = settings.simulateFailure && step.tool !== "summarise_doc_mock";
    const { ok, result } = runTool(step.tool, step.args, forceFail);
    step.result = result;
    if (ok) {
      step.status = "executed";
      log({ action: "executed", stepId: step.id, tool: step.tool, detail: result });
    } else {
      step.status = "failed";
      log({ action: "failed", stepId: step.id, tool: step.tool, detail: result });
      const rb = rollbackFor(step.tool);
      if (rb) {
        rollbackSuggestions.push(`${step.tool}: ${rb}`);
        log({ action: "rolled_back", stepId: step.id, tool: step.tool, detail: `Rollback suggested: ${rb}` });
      }
      // Policy: do not auto-retry a failure — surface it for human decision.
      break;
    }
  }

  return { steps, audit, violations, rollbackSuggestions };
}
