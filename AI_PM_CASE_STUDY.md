# AI PM Case Study — WorkflowPilot Safe Agents

**Product problem.** Ops and AI PMs want the leverage of agents without the blast radius. The product's job is to make automation trustworthy: every action previewed, approved, logged, reversible.

**ICP & personas.** Small teams automating low-risk workflows (drafting emails, creating tickets, summarising notes). Jobs: get automation leverage; keep control and an audit trail.

**MVP scope.**
- In: goal → proposed plan → per-step approval → mock execution → audit trail → policy violations → failure/rollback → safety settings.
- Out (until explicitly approved): real external integrations, unattended/autonomous execution.

**Metrics.**
- **North star:** approved workflows completed without manual rework.
- **Activation:** first dry-run plan approved.
- **Retention:** repeat workflow-template use.
- **Quality:** steps completed with no policy violation.
- **Guardrail:** unauthorized tool/action attempts — **target zero**.

**Experiment plan.** Hypothesis: a visible approval queue + audit trail increases willingness to enable automation vs. an auto-run agent. Variant A: auto-run with a log. Variant B: approve-then-run with an audit trail. Success: higher activation (plans actually run) and higher trust rating.

**Roadmap.** MVP (this) → V1: per-step arg editing, templates, richer permissions → V2: one reviewed real integration behind the approval gate, team roles, immutable audit export.

**Trust by design.** Safety isn't a feature here — it's the product. The safety settings and audit trail are exactly what a buyer evaluates. Trade-off: mock tools + dry-run default trade "wow, it did it" for "I can see it would, and I stayed in control" — the right trade for an agent buyer.
