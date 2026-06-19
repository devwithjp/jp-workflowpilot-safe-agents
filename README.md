# WorkflowPilot Safe Agents

**Agents you can trust to act — because they ask first.** Turn a goal into a proposed tool-call plan, approve each step, run only **mock tools**, and record every action in an **audit trail**.

Part of [JP's AI portfolio](../jp-ai-portfolio). Built mock-first: the demo runs with **zero API keys**, and **no real integrations are connected in any mode** — by design.

> One-line pitch: *Human-in-the-loop agent workflow builder.*

## Live demo

- _(deploying to Vercel — URL added at launch)_

## What it does

- Enter a **goal** (or pick a sample).
- The planner **proposes** an ordered tool-call plan (tool, args, reasoning).
- **Approve / reject** each step — nothing runs until you approve it.
- **Execute** approved steps against mock tools (dry-run by default).
- See a full **audit trail**, **policy violations** (blocked unauthorized tools), and **failure + rollback** suggestions.
- **Safety settings:** allowed-tools permissions, dry-run toggle, simulate-failure toggle.

## How it works

```
goal → plan → human approval → execute (approved + allowed only) → audit → recover
```

- **Approval gate** is the load-bearing safety mechanism: every step starts `proposed`.
- **Permissions:** a step whose tool isn't allowed is **blocked** and logged as a policy violation — never executed, never auto-retried.
- **Live planner:** `claude-opus-4-8` proposes tool calls via real tool-use; they're intercepted and routed to approval, never auto-executed (manual-loop pattern).
- **Mock tools only:** `send_email_mock`, `create_ticket_mock`, `summarise_doc_mock`, `update_crm_mock`.

## Tech stack

Next.js 16 (App Router) · TypeScript · Tailwind v4 · Claude tool-use (`claude-opus-4-8`) · Vercel.

## Architecture

- `src/lib` — `types`, `tools` (mock tools + rollback), `planner` (mock keyword + live tool-use), `executor` (policy-enforcing run + audit), `analytics`.
- `src/app/api` — `POST /api/plan`, `POST /api/execute`, `POST /api/feedback`.
- `src/components/builder.tsx` — goal → approval queue → safety settings → execution → audit trail.

## Run locally

```bash
npm install
npm run dev      # http://localhost:3000 — mock mode, no key
npm run lint && npx tsc --noEmit && npm run build
```

## Environment variables

See `.env.example` — all optional. `ANTHROPIC_API_KEY` enables the live planner. No secrets committed; `.env.local` git-ignored.

## Deployment

Import into Vercel (Next.js preset). Optionally add `ANTHROPIC_API_KEY` for the live planner. Mock mode needs no config. **Do not** connect real tools without an explicit, reviewed integration.

## AI engineering skills demonstrated

Tool-calling agent with a manual loop, human-in-the-loop approval gate, permissions/policy enforcement, append-only audit log, failure handling + rollback, mock-tool sandbox.

## AI PM skills demonstrated

Trust-by-design product framing, a zero-tolerance guardrail metric (unauthorized actions), safety settings as the buyer-evaluated surface. See `AI_PM_CASE_STUDY.md`.
