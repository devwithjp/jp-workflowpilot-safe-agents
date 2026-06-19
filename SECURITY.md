# Security & privacy — WorkflowPilot Safe Agents

## The product IS the security model
This app exists to demonstrate safe agent automation. The safety scaffolding is the feature:

- **Human approval gate:** no tool runs until a human approves it. Steps start `proposed`.
- **Permissions:** an allowed-tools list is enforced at execution; a step using a disallowed tool is **blocked** and counted as a policy violation. Never auto-executed.
- **Dry-run by default:** execution simulates with no side effects unless explicitly turned off.
- **Append-only audit trail:** every proposed / approved / rejected / executed / blocked / failed / rolled-back transition is logged.
- **No auto-retry on failure:** failures surface with a rollback suggestion for a human to decide.
- **Mock tools only:** `send_email_mock`, `create_ticket_mock`, `summarise_doc_mock`, `update_crm_mock`. No real Gmail/Slack/Jira/CRM is connected in any mode.

## Secrets
- No secrets in source. `ANTHROPIC_API_KEY` (live planner) is read only server-side.
- `.env.example` blank; `.env.local` git-ignored; production secrets in Vercel env vars.

## Input validation
- `POST /api/plan` requires a goal (capped 500 chars).
- `POST /api/execute` validates the plan shape and defaults to a safe policy (all tools allowed, dry-run on, no simulated failure) when settings are omitted.
- `POST /api/feedback` validates a 1–5 rating.

## Threat model
- **Prompt injection into the planner:** the planner only proposes; nothing executes without human approval, so an injected "send email to attacker" step is visible and blockable.
- **Over-permissioned agent:** mitigated by the allowed-tools policy and dry-run default; the guardrail metric (unauthorized attempts) targets zero.
- **Irreversible actions:** mock tools have no real effect; rollback suggestions model the real recovery path.
- **Leaked keys / token spend:** server-only key access, mock-first default, capped tokens.

## Before connecting real tools
Real integrations are intentionally absent. Adding one requires: scoped credentials, per-tool rate limits, an irreversibility review, and keeping the approval gate + audit trail in the path.
