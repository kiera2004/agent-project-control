---
schemaVersion: "0.1"
id: APC-GOV-RELEASE-020-01
title: Release risk-adaptive governance as 0.2.0
deliveryStatus: implemented
assuranceLevel: e2e_tested
workstreamId: experience
locked: false
objective: Prepare a truthful 0.2.0 npm and GitHub release containing the
  evaluated Minimal and Standard governance profiles, bilingual documentation,
  Skill workflow, and immutable policy snapshots.
nonGoals:
  - Implement Enterprise
  - Change runtime behavior during release closeout
  - Claim production commercial or unobserved platform validation
  - Store npm or GitHub credentials
dependencies:
  - APC-GOV-DOCS-SKILL-01
contextRefs:
  - package.json
  - package-lock.json
  - README.md
  - docs/zh-CN/README.md
  - .github/workflows/publish.yml
  - tests/scenarios/publish-closeout.test.mjs
  - tests/scenarios/release.test.mjs
allowedPaths:
  - package.json
  - package-lock.json
  - README.md
  - docs/zh-CN/README.md
  - tests/scenarios/publish-closeout.test.mjs
  - tests/scenarios/release.test.mjs
  - tests/scenarios/localization.test.mjs
forbiddenPaths:
  - src/**
  - schemas/**
  - skill/**
  - templates/**
  - .github/**
acceptanceCriteria:
  - package and lockfile versions are exactly 0.2.0
  - CLI version reports 0.2.0
  - English and Chinese README release commands reference v0.2.0 and no longer
    describe npm as awaiting a first release
  - README release claims match the evaluated Minimal and Standard scope and
    keep Enterprise unsupported
  - npm pack contains only the documented public allowlist and includes all
    runtime Skill templates examples and Chinese mirrors required by the package
  - Packed artifact installs offline and initializes a temporary Git repository
  - Full checks pass before any tag push GitHub Release or npm publication
  - No credential token or environment value is added
requiredTests:
  - npm test -- tests/scenarios/publish-closeout.test.mjs
    tests/scenarios/release.test.mjs tests/scenarios/localization.test.mjs
  - npm run check
  - npm pack --dry-run --ignore-scripts
rollback:
  strategy: revert_commit
---
