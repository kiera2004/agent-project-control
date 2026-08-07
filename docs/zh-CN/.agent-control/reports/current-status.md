# 当前状态

Agent Project Control v0.1.0 MVP 已关闭。所有计划内 Work Item 均已完成，包括 Controller Skill、CLI、仓库控制面模板、受控验证，以及与证据一致的发布文档。

验证摘要：

- 14 个默认治理场景无需只读规避方案即可通过。
- Node 和 Python 示例项目通过。
- 打包产物离线安装、CLI 帮助和仓库初始化通过。
- Release Execution `EXE-20260806-APC-RELEASE-01-A1` 已经独立检查、接受并关闭。
- 最终控制面重试 `EXE-20260806-002` 在保留失败的 A1 环境证据后被接受；doctor 无警告，takeover 没有可执行工作。
- 所有纯英文 Markdown 文档现已在 `docs/zh-CN/` 下拥有镜像简体中文版；本地化覆盖由自动化场景测试保证。
- GitHub/npm 发布元数据、跨平台 CI、OIDC 发布和双语发布说明已通过本地验证；公开仓库创建、托管 CI 证据及 npm 认证仍是外部发布步骤。

已验证环境：Windows、Node.js 24.18.0、Python 3.12.10。macOS 和 Linux 仍是未经验证的发布环境。
