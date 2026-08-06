# Work Item contract

A Work Item is the smallest deliverable contract. Require a unique ID, objective, explicit non-goals, dependency IDs, minimal `contextRefs`, allowed and forbidden path patterns, acceptance criteria, registered tests, rollback strategy, delivery status, and separate assurance level.

- Refuse implementation without a valid Work Item.
- Do not use the repository root as default context or path scope.
- Validate repository-relative paths and reject escape attempts.
- Require every dependency to exist and reject dependency cycles.
- Do not start locked, planned, dependency-blocked, or path-conflicting write work.
- Treat scope expansion as a contract change requiring Controller and, when material, user authorization.
- Keep delivery status separate from evidence-backed assurance.
- Update either field explicitly with `agent-control work-item set-status`; never infer Work Item completion from an Execution decision.
- Move delivery forward only through legal transitions. Treat `closed` and `cancelled` as terminal, and never downgrade assurance.
