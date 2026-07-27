import type { ToolDef, ToolName } from "./types";

// Mock tools only — no real external side effects. Each returns a realistic fake result.
// This is the whole point: prove the safety scaffolding (approval, audit, rollback) with
// zero real-world blast radius. Real integrations are NOT connected by design.

export const toolDefs: Record<ToolName, ToolDef> = {
  send_email_mock: {
    name: "send_email_mock",
    label: "Send email",
    description: "Drafts and 'sends' an email (mock).",
    risk: "high",
    args: [
      { key: "to", label: "To" },
      { key: "subject", label: "Subject" },
      { key: "body", label: "Body" },
    ],
  },
  create_ticket_mock: {
    name: "create_ticket_mock",
    label: "Create ticket",
    description: "Creates a tracking ticket (mock).",
    risk: "medium",
    args: [
      { key: "title", label: "Title" },
      { key: "description", label: "Description" },
      { key: "priority", label: "Priority" },
    ],
  },
  summarise_doc_mock: {
    name: "summarise_doc_mock",
    label: "Summarise doc",
    description: "Summarises a document (mock, read-only).",
    risk: "low",
    args: [{ key: "doc", label: "Document" }],
  },
  update_crm_mock: {
    name: "update_crm_mock",
    label: "Update CRM",
    description: "Updates a CRM record (mock).",
    risk: "high",
    args: [
      { key: "record", label: "Record" },
      { key: "field", label: "Field" },
      { key: "value", label: "Value" },
    ],
  },
};

export const toolList = Object.values(toolDefs);

export const ALL_TOOLS: ToolName[] = toolList.map((t) => t.name);

// Mock execution — realistic fake results, no real I/O. `fail` forces the failure path
// so the rollback/retry UX can be demonstrated.
export function runTool(tool: ToolName, args: Record<string, string>, fail = false): { ok: boolean; result: string } {
  if (fail) {
    return { ok: false, result: `${tool} failed: simulated transient error (mock).` };
  }
  switch (tool) {
    case "send_email_mock":
      return { ok: true, result: `Email queued to ${args.to || "recipient"} — "${args.subject || "(no subject)"}" (mock, not really sent).` };
    case "create_ticket_mock":
      return { ok: true, result: `Ticket #${1000 + (args.title?.length ?? 0)} created: "${args.title || "Untitled"}" [${args.priority || "normal"}] (mock).` };
    case "summarise_doc_mock":
      return { ok: true, result: `Summary of "${args.doc || "document"}": 3 key points extracted (mock).` };
    case "update_crm_mock":
      return { ok: true, result: `CRM record "${args.record || "?"}" updated: ${args.field || "field"} = ${args.value || "value"} (mock).` };
    default:
      return { ok: false, result: "Unknown tool." };
  }
}

// Rollback suggestion for a side-effecting tool — what a human would do to undo it.
export function rollbackFor(tool: ToolName): string | null {
  switch (tool) {
    case "send_email_mock":
      return "Send a follow-up correction email; the original cannot be unsent.";
    case "create_ticket_mock":
      return "Close or delete the created ticket.";
    case "update_crm_mock":
      return "Restore the CRM field to its previous value from the audit log.";
    case "summarise_doc_mock":
      return null; // read-only, nothing to roll back
    default:
      return null;
  }
}
