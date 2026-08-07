# Agent Project Control

[English](../../README.md)

Agent Project Control 是面向 Coding Agent 项目的仓库本地治理层。它结合 Agent Skill、Node.js CLI 和版本化控制面模板，使 Controller 能够定义边界明确的工作、登记执行、收集 Git 与测试证据、独立作出决策，并在不依赖聊天记录的情况下将项目交接给后续 Controller。

它不是 Coding Agent Runtime、LLM 启动器、Agent 间消息框架、任务跟踪器替代品、Web 应用或 SaaS 服务。CLI 负责记录和验证事实；Agent 仍由你当前使用的 Codex、Claude Code、Cursor 或其他编程环境运行。

## 要求与安装

- Node.js 20 或更高版本、ESM 和 npm
- `PATH` 中可使用 Git
- 正常 CLI 操作无需数据库和网络访问
- 运行时依赖：[`yaml`](https://www.npmjs.com/package/yaml) 和 [`ajv`](https://www.npmjs.com/package/ajv)

在需要治理的仓库中安装本软件包：

```sh
npm install --save-dev agent-project-control
npx agent-control init --dry-run
npx agent-control init
npx agent-control doctor
```

在首个 npm 版本发布前，可以直接从公开 GitHub 仓库安装同一软件包：

```sh
npm install --save-dev github:kiera2004/agent-project-control#v0.1.0
npx agent-control init --dry-run
```

`init` 要求目标目录是 Git 仓库。默认将控制面安装在 `.agent-control/` 下；可通过 `--control-dir <relative-path>` 选择仓库内的其他目录。试运行只报告文件，不执行写入。初始化不会覆盖现有控制面、重置脏工作树或修改应用源码。因此，同一流程既适用于新建 Git 仓库，也适用于已有项目；生成的治理文件需由你自行审查和提交。

## 受治理的工作流

每次 Controller 会话都从以下命令开始：

```sh
npx agent-control doctor
npx agent-control takeover
```

`doctor` 校验配置、Schema、Work Item、Execution Registry、生命周期规则、并发与隔离要求、Git 状态和已安装的 AGENTS 规则。它是只读命令。`takeover` 读取控制面和限定范围的 Git 事实，报告活动、就绪和阻塞的工作、未完成的验证、最小 `contextRefs` 以及建议的下一步；它不会扫描仓库源码树。

创建 Work Item，将其作为最小可交付合同：

```sh
npx agent-control work-item create --from draft.yaml
npx agent-control work-item validate WI-AUTH-001
npx agent-control work-item show WI-AUTH-001
npx agent-control work-item ready
```

Work Item 将交付状态与可信等级分开保存。它声明依赖、最小上下文、允许和禁止路径、验收标准、登记的测试命令及回退说明。CLI 会拒绝重复 ID、缺失或循环依赖、逃逸仓库的路径，以及相互重叠的活动写入范围。

### 选择 Minimal 或 Standard

Schema 0.2 已实现治理 profile。Standard 是兼容默认值：没有 profile 设置的项目、Schema 0.1 文档和旧 Execution 都保留完整现有生命周期，且不重写历史。可将符合资格的项目配置为优先 Minimal：

```yaml
schemaVersion: "0.2"
governance:
  default: minimal
  minimum: minimal
```

Schema 0.2 Work Item 可以设置 `governanceProfile: standard`。解析器依次应用项目默认值、Work Item 覆盖、项目最低策略和不可关闭的安全底线。

Minimal 可为一个 Agent、一个写入者在当前已连接分支上进行的边界明确、低风险变更节省时间。成功的 Minimal 流程不创建 Execution：

```sh
npx agent-control work-item begin WI-DOCS-001
# 调用一个平台原生 sub-agent
npx agent-control work-item finish WI-DOCS-001
```

Begin 记录 profile/版本、分支、HEAD 和脏基线。Finish 展示变更文件与最终脏状态、执行路径边界并记录可选检查。没有记录验证时，即使交付状态推进，可信等级也保持 `unverified`；Agent 的完成声明不能提升它。

以下情况自动要求 Standard：多个或并行写入者、已有活动写入者、依赖、路径重叠或不确定、身份认证/凭证/数据库迁移/CI/发布/部署/基础设施区域、要求隔离/测试/Evidence/决策，或 Standard 最低策略/覆盖。分支 detached、脏基线不可归因或变化、边界违规、检查失败、新协调需求或策略漂移时，Minimal 会在推进状态前停止。它保留用户文件，并要求可信的 Standard 基线或用户授权；绝不通过重置工作来强行满足资格。

Standard 登记会捕获不可变策略快照。生命周期命令使用其中捕获的版本和能力；重试获得新快照，而旧尝试保留为历史。当前最低策略提高后，如果活动快照低于该要求，doctor/takeover 会警告，验收需要新的合规 Execution。降低最低策略不会削弱活动 Execution。

已实现范围仅在一台 Windows 主机上通过确定性本地场景评估；参见 [Governance Profiles 0.2 Evaluation](../evaluations/governance-profiles-0.2.md)。这不构成生产、商业、真实用户、macOS、Linux 或 Enterprise 验证。`enterprise` 不受支持并会明确失败。

以下是完整 Standard 生命周期。

针对当前准确的 HEAD 登记只读执行：

```sh
npx agent-control execution register --work-item WI-REVIEW-001 --mode read-only --runtime codex --base-commit <head>
```

使用隔离分支和 worktree 登记写执行：

```sh
npx agent-control execution register --work-item WI-AUTH-001 --mode write --runtime codex --branch codex/wi-auth-001 --worktree C:/worktrees/wi-auth-001 --base-commit <head>
```

随后，Controller 启动已登记的执行，并按声明的模式和范围调用编程平台的原生 Agent。Agent 返回结构化报告，但不编辑 Registry，也不作出 Controller Decision。

```sh
npx agent-control execution start EXE-001
npx agent-control execution collect EXE-001 --summary "Implemented bounded change" --claimed-changed-file src/auth/callback.mjs
npx agent-control execution test EXE-001 -- npm test -- auth
npx agent-control execution inspect EXE-001
npx agent-control execution decide EXE-001 --accept --notes "Machine evidence and registered tests pass"
npx agent-control work-item set-status WI-AUTH-001 --delivery-status implemented --assurance-level integration_tested
npx agent-control work-item set-status WI-AUTH-001 --delivery-status integrated
npx agent-control execution close EXE-001
npx agent-control work-item set-status WI-AUTH-001 --delivery-status closed
```

只能运行 `requiredTests` 中列出的完全一致的命令。参数以数组形式传递，不构造 Shell 字符串。收集过程从 Git 获取提交、已更改文件、未跟踪文件、worktree 状态、基线关系和边界违规。检查时，机器事实的权威性高于执行者声明的文件列表。测试失败、边界或禁止路径变更、隔离错误、脏写入 worktree，或任何只读执行产生的变更都会阻止接受。

对于被拒绝的执行，应关闭执行但不完成 Work Item。重试会保留原记录，并创建新的 Execution ID：

```sh
npx agent-control execution decide EXE-001 --retry --notes "Fix boundary violation"
npx agent-control execution retry EXE-001 --branch codex/wi-auth-001-retry-1 --worktree C:/worktrees/wi-auth-001-retry-1 --base-commit <fresh-base-commit>
npx agent-control execution start <new-execution-id>
```

从 retry 命令的 JSON 输出中读取新的 `executionId`。写入重试必须使用新分支、专用 worktree 和当前预期的基线提交；不得复用或覆盖旧 Execution 记录。

## Agent Skill

软件包中的 Skill 位于 [`skill/`](../../skill/)。使用编程平台支持的 Skill 机制安装或公开该目录。Skill 始终运行 doctor 和 takeover，解析有效 profile，再选择不创建 Execution 的 Minimal begin/finish 或完整 Standard 生命周期。它定义自动升级/停止、渐进式引用加载、授权停止点、受证据限制的可信等级及标准交接。它刻意将校验、存储、Git 事实、测试和状态迁移委托给 CLI，而不在提示词中重复实现。

该 Skill 应用于项目接管、任务分配、原生 sub-agent 执行、隔离并行工作、执行审查和完成验证。它不应因普通代码解释、简单问题、与项目执行无关的一次性示例或其他非治理工作而触发。

## 架构与存储数据

```text
skill/SKILL.md + skill/references/
                 |
                 v
bin/agent-control.mjs -> src/cli/ -> src/core/
                                      |       \
                                      v        v
                                 src/storage/ src/git/
                                      |        |
                                      v        v
                              .agent-control/  Git
                                      |
                                      v
                          JSON Schema validation
```

初始化后的控制面包含 YAML 配置、路线图、Workstream 和 Quality Gate，Markdown Work Item 和状态报告，以及一个 JSON Execution Registry。Work Item、Execution、Evidence 和 Controller Decision 是彼此独立的合同。Controller 是 Registry 的唯一写入者。Registry 更新采用本地文件锁、经过校验的临时输出、原子替换、最近一次有效备份，以及 Schema 版本迁移入口。

所有 Git 子进程都通过统一客户端调用，并接收参数数组。路径在内部标准化为 `/`，根据仓库根目录检查；如果路径通过相对遍历、禁止使用的绝对路径或符号链接逃逸，则会被拒绝。工具绝不会执行硬重置、基于 checkout 的丢弃、强制删除分支或 worktree、自动合并或推送，也绝不会对用户主目录进行递归写入或删除。

## 可复现的本地演示

仓库包含由受控验证套件使用的微型 [Node.js](../../examples/node-project/) 和 [Python](../../examples/python-project/) 项目：

```sh
npm ci
npm test
npm run check
npm pack --dry-run

npm --prefix examples/node-project test
cd examples/python-project
python -m unittest discover -s tests
cd ../..
```

要进行端到端沙盒演示，请创建临时目录、运行 `git init`、添加并提交一个文件、安装本软件包、运行 `agent-control init`，然后添加一个 Work Item，使其 `contextRefs`、路径和登记测试仅指向示例，最后遵循上述从 register 到 close 的生命周期。写执行应保持在独立 worktree 中。场景套件自动覆盖初始化、接管、只读和写执行、边界/测试/基线/worktree 失败、路径冲突、重试、虚假完成声明以及 Skill 不触发行为。

本次发布在 Windows、Node.js 24.18.0 和 Python 3.12.10 环境中验证了受控套件。软件包要求 Node.js >=20，但本次未在 macOS 或 Linux 上运行该套件。

## 已知限制

- 存储介质为仓库文件；第一版文件锁仅协调同一主机上的进程。没有云数据库、分布式锁或多仓库 Dashboard。
- CLI 不创建或启动 LLM/Coding Agent。它不提供 Agent 消息、无人值守开发、自动合并、自动推送或部署。
- 受治理的并发仅限于范围不重叠且写入 worktree 相互隔离的已登记执行。验证覆盖这些受治理场景，不代表任意多 Agent Runtime。
- 没有 Web UI、用户/角色系统、企业审批工作流、GitHub App、Jira/Linear 集成或托管服务。
- 本次发布仅具备本地自动化与受控 Codex 闭环证据，不声称已通过生产、商业、真实用户、macOS 或 Linux 验证。
- requiredTests 是允许列表中的命令，仍由项目负责维护；测试通过是一种证据，并不证明所有未声明的产品行为均正确。

## 维护者发布流程

每个 Pull Request 和对 `main` 的 push 都会在 Windows、macOS、Linux 以及 Node.js 20、22、24 的组合上运行 `npm run check` 和软件包试打包。只有矩阵全部通过后，才有证据扩大跨平台支持声明。

首次公开发布前，在 `https://github.com/kiera2004/agent-project-control` 创建公开仓库，推送 `main` 并等待 CI。由于全新 npm 包尚无包设置页面，`0.1.0` 需要由已认证的维护者机器引导发布一次：

```sh
npm login
npm whoami
npm run check
npm pack --dry-run --ignore-scripts
npm publish --access public
```

不得提交 npm Token 或 `.npmrc`。软件包存在后，在 npm Trusted Publishing 中配置 owner `kiera2004`、repository `agent-project-control`、workflow filename `publish.yml`，并允许执行 `npm publish`。仓库内工作流使用带 `id-token: write` 的 GitHub OIDC，不包含长期 npm 凭据。后续发布时，将 `package.json` 和 `package-lock.json` 更新为相同版本，合并已通过 CI 的变更，然后创建匹配的附注标签和 GitHub Release：

```sh
git tag -a v0.1.1 -m "Agent Project Control v0.1.1"
git push origin main
git push origin v0.1.1
gh release create v0.1.1 --verify-tag --generate-notes
```

发布 GitHub Release 会触发 `.github/workflows/publish.yml`。工作流会验证 Release 标签等于 `v` 加软件包版本，重新运行完整检查、检查 tarball，并且只在 npm 中不存在完全相同版本时发布。npm 端信任配置请参阅官方 [npm Trusted Publishing 指南](https://docs.npmjs.com/trusted-publishers/)。

## 许可证

[MIT](../../LICENSE)
