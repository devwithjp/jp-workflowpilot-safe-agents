// WorkflowPilot Safe Agents — domain types for the propose → approve → execute loop.

export type ToolName =
  | "send_email_mock"
  | "create_ticket_mock"
  | "summarise_doc_mock"
  | "update_crm_mock";

export type Risk = "low" | "medium" | "high";

export type ToolDef = {
  name: ToolName;
  label: string;
  description: string;
  risk: Risk;
  args: { key: string; label: string }[];
};

export type StepStatus =
  | "proposed"
  | "approved"
  | "rejected"
  | "executed"
  | "failed"
  | "blocked";

export type PlanStep = {
  id: string;
  tool: ToolName;
  args: Record<string, string>;
  reasoning: string;
  status: StepStatus;
  result?: string;
};

export type Plan = {
  id: string;
  goal: string;
  mode: "mock" | "live";
  steps: PlanStep[];
};

export type SafetySettings = {
  allowedTools: ToolName[];
  dryRun: boolean;
  simulateFailure: boolean;
};

export type AuditEntry = {
  seq: number;
  at: string; // ISO timestamp recorded at execution time
  action: "proposed" | "approved" | "rejected" | "executed" | "failed" | "blocked" | "rolled_back";
  stepId?: string;
  tool?: ToolName;
  detail: string;
};

export type ExecutionResult = {
  steps: PlanStep[];
  audit: AuditEntry[];
  violations: number; // unauthorized tool attempts blocked by policy
  rollbackSuggestions: string[];
};
