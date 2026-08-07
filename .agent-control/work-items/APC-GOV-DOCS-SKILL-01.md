---
schemaVersion: "0.1"
id: APC-GOV-DOCS-SKILL-01
title: Document and teach risk-adaptive governance
deliveryStatus: implemented
assuranceLevel: integration_tested
workstreamId: experience
locked: false
objective: Update the public README, governance specification, installed
  Controller Skill, and progressive references so users and Agents can correctly
  select Minimal or Standard, escalate safely, and understand the
  evidence-backed limitations.
nonGoals:
  - Change CLI or schema behavior
  - Implement or advertise Enterprise
  - Change release version or publish artifacts
dependencies:
  - APC-GOV-PROFILES-EVAL-01
contextRefs:
  - docs/governance-profiles.md
  - docs/evaluations/governance-profiles-0.2.md
  - README.md
  - skill/SKILL.md
  - skill/references/controller-lifecycle.md
  - skill/references/execution-contract.md
  - skill/references/evidence-policy.md
allowedPaths:
  - README.md
  - docs/zh-CN/README.md
  - docs/governance-profiles.md
  - docs/zh-CN/docs/governance-profiles.md
  - skill/SKILL.md
  - skill/references/**
  - docs/zh-CN/skill/SKILL.md
  - docs/zh-CN/skill/references/**
  - templates/AGENTS.fragment.md
  - docs/zh-CN/templates/AGENTS.fragment.md
  - tests/scenarios/skill.test.mjs
  - tests/scenarios/localization.test.mjs
  - tests/scenarios/release.test.mjs
forbiddenPaths:
  - src/**
  - schemas/**
  - package.json
  - package-lock.json
  - .github/**
acceptanceCriteria:
  - README explains when Minimal saves time and when Standard is required with
    valid 0.2 configuration and CLI examples
  - Governance document status matches the implemented and evaluated 0.2
    behavior without rewriting v0.1.1 history
  - Skill runs doctor and takeover then resolves profile before choosing Minimal
    begin/finish or the full Standard Execution lifecycle
  - Skill automatically escalates or stops for risk coordination dirty detached
    boundary test and policy-drift conditions
  - Skill never invents an Execution for a successful Minimal flow and never
    lets Minimal increase assurance without evidence
  - Standard remains the compatibility default and Enterprise remains explicitly
    unsupported
  - English Markdown changes have synchronized Chinese mirrors
  - Documentation claims cite the local evaluation scope and do not claim
    unobserved platform or commercial validation
requiredTests:
  - npm test -- tests/scenarios/skill.test.mjs
    tests/scenarios/localization.test.mjs tests/scenarios/release.test.mjs
  - npm run check
rollback:
  strategy: revert_commit
---
