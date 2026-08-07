# 当前状态

Agent Project Control v0.1.1 已公开发布，是当前推荐的 MVP 版本。所有规划内的实现、评估、文档和发布 Work Item 均已关闭。

验证摘要：

- 公开仓库：`https://github.com/kiera2004/agent-project-control`。
- npm 包 `agent-project-control@0.1.1` 已公开，`latest` 标签解析为 `0.1.1`。
- GitHub Release `v0.1.1` 指向提交 `4b26b5c3886bed22905baf4bf826d8c04086057e`。
- GitHub CI 已在 Linux、macOS、Windows 的 Node.js 20、22、24 环境通过。Windows Node 20 的文件锁测试曾遇到一次 runner 级瞬态 `EPERM`，原提交未修改，单独重跑后成功。
- GitHub OIDC Trusted Publishing 已通过 `.github/workflows/publish.yml` 成功发布 `0.1.1`；仓库中没有保存 npm token。
- 全新的 npm 使用者仓库成功安装 `agent-project-control@latest`，报告版本 `0.1.1`，完成控制面初始化，并通过无错误、无警告的 `doctor`。
- 本地完整验证通过 146 项测试，打包预检通过。
- Execution `EXE-20260807-007` 已独立检查、接受并关闭，边界、提交、worktree 和测试证据均通过。
- Doctor 现在会保留被拒绝的只读机器证据作为审计历史，同时继续拒绝执行 Agent 声称修改文件。

已验证环境：GitHub 托管的 Linux、macOS、Windows runner，Node.js 20/22/24；本地 Windows，Node.js 24.18.0 和 Python 3.12.10。

发布历史：`0.1.0` 作为不可变版本继续保留；`0.1.1` 包含 doctor 审计历史修复并取代它成为推荐版本。
