# Staie Intelligence Redesign — Master Index

Last updated: 2026-12-28. No repository changes have been made. Documents in this folder are local planning artifacts, not implementation authorization.

| File | Status |
|---|---|
| 00-INDEX.md | Active tracker |
| [01-CONSTITUTION.md](01-CONSTITUTION.md) | Approved v1.0 |
| [02-SYSTEM-ARCHITECTURE.md](02-SYSTEM-ARCHITECTURE.md) | Approved v1.0 |
| [03-KNOWLEDGE-MODEL.md](03-KNOWLEDGE-MODEL.md) | Approved v1.0 |
| [04-AGENT-REGISTRY.md](04-AGENT-REGISTRY.md) | Approved v1.0 |
| [05-ORCHESTRATION.md](05-ORCHESTRATION.md) | Approved v1.0 |
| [06-PROACTIVE-INTELLIGENCE.md](06-PROACTIVE-INTELLIGENCE.md) | Approved v1.0 |
| [07-EXPERIENCE-ARCHITECTURE.md](07-EXPERIENCE-ARCHITECTURE.md) | Approved v1.0; dedicated Perspective clarified |
| [08-PRIVACY-AND-BOUNDARIES.md](08-PRIVACY-AND-BOUNDARIES.md) | Approved v1.0 |
| [09-BEHAVIORAL-TESTS.md](09-BEHAVIORAL-TESTS.md) | Approved v1.0 |
| [10-MIGRATION-ROADMAP.md](10-MIGRATION-ROADMAP.md) | Approved v1.0 |
| [11-DECISION-LOG.md](11-DECISION-LOG.md) | Active; initial entries |

## Approval workflow

1. Review one proposed design phase at a time.
2. Record product-owner approval and any changes in the decision log.
3. Trace designs to the constitution and eventual behavioral tests.
4. Reconcile cross-document conflicts before implementation. No Codex code changes until a migration plan is approved.

## Current gate

All design phases are approved. Next: Codex M0 audit, documentation/checklist publication to GitHub, and review before any application implementation. The roadmap includes the first standalone Codex prompt. Technical baseline is updated main at `5209116ac61d2402294abfe8514cb52d328bea62` (orb implementation verified in source, reported deployed by product owner). Independent deployed runtime verification remains for migration.
