# AI Engineering Case Study — WorkflowPilot Safe Agents

**Problem.** Agents are powerful but risky. Before teams trust automation they need approval gates, observability, permissions, and clear failure recovery.

**Safe-agent architecture.** goal → planner → tool-call plan → human approval → execute → audit → recover.
- **Planner** (`planner.ts`): mock mode is keyword-driven and deterministic; live mode uses `claude-opus-4-8` real tool-use. Crucially, the live planner uses a **manual loop** — proposed `tool_use` blocks are intercepted as plan steps and **never executed**; they go to the approval queue.
- **Executor** (`executor.ts`): runs only `approved` steps; a step whose tool isn't in `allowedTools` is **blocked** (policy violation, audited, no execution); dry-run simulates; failures are logged with rollback suggestions and **never auto-retried**.
- **Tools** (`tools.ts`): four mocks with no real I/O — the whole point is proving the safety scaffolding with zero blast radius.

**Verification.** End-to-end: a 3-step plan dry-ran cleanly (0 violations); disallowing two tools blocked exactly those two steps (violations = 2, audited); simulate-failure produced one failure + a rollback suggestion and stopped the run.

**Trade-offs.**
- Manual tool-calling loop (not an auto tool-runner) so every call is interceptable for approval.
- Mock tools only — autonomy is the risk, so real integrations are intentionally absent.

**What I'd improve next.** Per-step argument editing before approval; signed/immutable audit log; granular per-action (not just per-tool) permissions; a real integration behind a reviewed adapter with the approval gate preserved.

**Interview talking points.** Why a manual agentic loop; how the audit log + permissions establish trust; what it takes to safely connect a real tool.
