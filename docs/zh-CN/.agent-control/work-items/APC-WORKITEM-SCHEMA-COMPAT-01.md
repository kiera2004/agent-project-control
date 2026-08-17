---
schemaVersion: "0.1"
id: APC-WORKITEM-SCHEMA-COMPAT-01
title: 修复 Work Item 0.2 读取兼容性
deliveryStatus: in_progress
assuranceLevel: unverified
workstreamId: domain
locked: false
objective: 让已发布的读取器能够读取自身生成的 0.2 Work Item，同时兼容读取 0.1 历史任务且不改写历史文件。
dependencies: []
contextRefs:
  - src/storage/work-item-store.mjs
  - src/storage/migrations.mjs
  - schemas/work-item.schema.json
  - templates/control-plane/work-items/TEMPLATE.md
  - tests/integration/work-items.test.mjs
  - tests/integration/storage.test.mjs
allowedPaths:
  - src/storage/work-item-store.mjs
  - src/storage/migrations.mjs
  - tests/unit/**
  - tests/integration/**
  - tests/scenarios/**
forbiddenPaths:
  - .agent-control/**
  - package.json
  - package-lock.json
  - skill/**
  - docs/**
---

