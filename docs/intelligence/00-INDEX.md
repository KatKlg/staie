# Staie Intelligence Redesign — Master Index

Updated 2026-12-30. Documents 01–12 and recorded owner decisions govern implementation. The [implementation checklist](IMPLEMENTATION-CHECKLIST.md) is the sole progress tracker. The [instruction pack](../../functions/intelligence/instructions/manifest.json) is the canonical model-facing source governed by 12.

| File | Status |
|---|---|
| 00-INDEX.md | Authoritative index |
| [01-CONSTITUTION.md](01-CONSTITUTION.md) | Approved v1.0 |
| [02-SYSTEM-ARCHITECTURE.md](02-SYSTEM-ARCHITECTURE.md) | Approved v1.0 |
| [03-KNOWLEDGE-MODEL.md](03-KNOWLEDGE-MODEL.md) | Approved v1.0 |
| [04-AGENT-REGISTRY.md](04-AGENT-REGISTRY.md) | Approved v1.0 |
| [05-ORCHESTRATION.md](05-ORCHESTRATION.md) | Approved v1.0 |
| [06-PROACTIVE-INTELLIGENCE.md](06-PROACTIVE-INTELLIGENCE.md) | Approved v1.0 |
| [07-EXPERIENCE-ARCHITECTURE.md](07-EXPERIENCE-ARCHITECTURE.md) | Approved with ADR-021–024 clarifications · [M7.1 review](M7-PERSPECTIVE-REVIEW.md) approved |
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

The owner approved [M0](M0-AUDIT.md), its [foundational decisions](M0-DECISIONS.md) and M1 development on `dev/intelligence-redesign`. The [M1 evidence](IMPLEMENTATION-CHECKLIST.md#m1-verification-record) was accepted within its synthetic scope. [ADR-013 through ADR-015](11-DECISION-LOG.md#adr-013--m0-accepted-and-m1-authorized) record the scope, runtime baseline and implemented bindings. The [M0 results](M0-VALIDATION.md) at `5209116` remain historical evidence.

The owner authorized [M2](11-DECISION-LOG.md#adr-016--m1-accepted-and-m2-authorized) on the same branch with synthetic verification only. The [M2 implementation and evidence](IMPLEMENTATION-CHECKLIST.md#m2-verification-record) were accepted within the synthetic scope subject to an arbitration correction. [ADR-017](11-DECISION-LOG.md#adr-017--m2-synthetic-acceptance-with-arbitration-correction-and-m3-authorization) records the correction and M3 authorization. The [M3 knowledge foundation and synthetic evidence](IMPLEMENTATION-CHECKLIST.md#m3-verification-record) and M2 correction were accepted within synthetic scope. [ADR-018](11-DECISION-LOG.md#adr-018--m2-correction-and-m3-accepted-for-synthetic-scope-m4-authorized) records M4 authorization. The [M4 everyday implementation and synthetic results](IMPLEMENTATION-CHECKLIST.md#m4-verification-record) were accepted in synthetic scope. RI05–RI08, provider performance and model-dependent RI10 remain open. [ADR-019](11-DECISION-LOG.md#adr-019--m4-accepted-and-m5-authorized-with-exchange-clarification) authorizes M5 and reconciles EX17 and EX18. The owner accepted [M5](IMPLEMENTATION-CHECKLIST.md#m5-verification-record), its integration corrections and [M6](IMPLEMENTATION-CHECKLIST.md#m6-verification-record) within synthetic scope. [ADR-021](11-DECISION-LOG.md#adr-021--evidence-opportunity-eligibility-and-existing-games) records the [refinements](IMPLEMENTATION-CHECKLIST.md#m6-refinements).

**Current review** · The owner accepted M6 refinements in synthetic scope and approved [M7.1 Perspective designs and legacy preservation](M7-PERSPECTIVE-REVIEW.md) with the adjustments in [ADR-024](11-DECISION-LOG.md#adr-024--perspective-implementation). Review the [M7.2–M7.3 implementation and synthetic results](IMPLEMENTATION-CHECKLIST.md#m7-verification-record) before proceeding to M7X.1. ADR-022 resolves motion behavior. [ADR-023](11-DECISION-LOG.md#adr-023--reusable-experiences-and-constellation) adds [reusable experiences and Constellation](07-EXPERIENCE-ARCHITECTURE.md#61-reusable-interactive-experiences) after M7 and before M8, with a mandatory separate design review before implementation. The [master checklist](IMPLEMENTATION-CHECKLIST.md) remains the sole workflow. The informed onboarding decision stays open. Permission defaults are unchanged. Real model evaluation, production data, spending and deployment remain outside this approval. Use the same checklist for RI01–RI10 and independent D01–D07 outcomes.
