# Staie Intelligence Redesign — Master Index

Updated 2026-12-28. Documents 01–12 and recorded owner decisions govern implementation. The [implementation checklist](IMPLEMENTATION-CHECKLIST.md) is the sole progress tracker. The [instruction pack](../../functions/intelligence/instructions/manifest.json) is the canonical model-facing source governed by 12.

| File | Status |
|---|---|
| 00-INDEX.md | Authoritative index |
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
| [11-DECISION-LOG.md](11-DECISION-LOG.md) | Active decisions and approvals |
| [12-RUNTIME-INSTRUCTIONS.md](12-RUNTIME-INSTRUCTIONS.md) | Approved addendum v1.1, including product outcome parity |

## Approval workflow

1. Review one proposed design phase at a time.
2. Record product-owner approval and any changes in the decision log.
3. Trace designs to the constitution and eventual behavioral tests.
4. Reconcile cross-document conflicts before implementation. No Codex code changes until a migration plan is approved.

## Current gate

The owner approved [M0](M0-AUDIT.md), the [foundational decisions](M0-DECISIONS.md) and M1 development on `dev/intelligence-redesign` with synthetic verification only. The [baseline results](M0-VALIDATION.md) at `5209116` are historical evidence. See [ADR-013 and ADR-014](11-DECISION-LOG.md) for the runtime pack and milestone boundary. All seven dimensions require independent evidence throughout the roadmap. M2 needs a separate review. No live provider, production data, spending or deployment authorization.
