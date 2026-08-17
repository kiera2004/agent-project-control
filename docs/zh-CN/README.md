# Agent Project Control

[English](../../README.md)

Agent Project Control（APC）是安装在代码仓库中的 Coding Agent 项目治理层。它由 Agent Skill、Node.js CLI 和版本化控制面模板组成。Controller 可以用它定义边界清晰的 Work Item、登记 Agent Execution、收集 Git 与测试 Evidence、独立作出验收决策，并在不依赖聊天记录的情况下把项目交接给下一位 Controller。

APC 不是 Agent Runtime、模型调用网关、Agent 消息框架、任务管理器、Web 应用、SaaS，也不会自动合并或推送代码；它不会创建或启动 LLM/Coding Agent。Codex、Claude Code、Cursor 等平台仍负责运行 Agent；APC 负责记录和验证项目事实。

## 治理级别

根据变更风险选择最小的治理级别：

| 级别 | 适用场景 | 控制内容 |
| --- | --- | --- |
| Minimal | Demo、PoC、一次性文档或低风险单写入者修改 | Work Item 合同、分支/HEAD 基线、路径边界、可选检查；不创建 Execution |
| Standard | 一般产品开发以及需要可追溯验证的变更 | 完整 Work Item + Execution 生命周期、隔离写 worktree、Git Evidence、登记测试、检查和 Controller 决策 |
| Enterprise | 大型、长期或受监管项目 | 本版本尚未实现；会明确失败，不会静默降低控制强度 |

已有 0.1 项目和未配置级别的项目默认使用 Standard；Standard is the compatibility default。0.2 项目可以选择 Minimal：

```yaml
schemaVersion: "0.2"
governance:
  default: minimal
  minimum: minimal
```

解析顺序是项目默认值、Work Item 覆盖值、项目最低级别和不可关闭的安全底线。多写入者、需要隔离的路径、认证、数据库、CI/发布/部署、依赖、测试/Evidence，或显式的 Standard 最低级别，会自动要求 Standard。

## 安装与初始化

要求 Node.js >= 20、npm，以及可在 `PATH` 中使用的 Git。正常运行只使用仓库文件，不需要数据库或网络。

```sh
npm install --save-dev agent-project-control
npx agent-control init --dry-run
npx agent-control init
npx agent-control doctor
```

`init` 要求目标目录是 Git 仓库，并默认安装 `.agent-control/`；它不会覆盖已有文件、重置脏工作区或修改业务代码。可以用 `--control-dir <relative-path>` 指定仓库内的其他控制目录。生成的控制面文件应由项目维护者审查后提交。

## Controller 工作流

每次接管项目先运行：

```sh
npx agent-control doctor
npx agent-control takeover
```

`doctor` 是只读命令，会检查配置、Schema、Work Item、Execution Registry、生命周期、隔离与并发、Git 状态以及 AGENTS 规则。`takeover` 会在不扫描源码树的前提下报告活动/就绪/阻塞任务、未完成验收、最小 `contextRefs` 和建议的下一步。

创建并校验 Work Item：

```sh
npx agent-control work-item create --from draft.yaml
npx agent-control work-item validate WI-AUTH-001
npx agent-control work-item show WI-AUTH-001
npx agent-control work-item ready
```

Work Item 将交付状态与可信等级分开，并声明依赖、上下文、允许/禁止路径、验收标准、必需测试和回退方案。重复 ID、缺失或循环依赖、路径逃逸和活动写入范围重叠都会被拒绝。

对于边界明确的 Minimal 变更：

```sh
npx agent-control work-item begin WI-DOCS-001
# 调用平台原生 sub-agent
npx agent-control work-item finish WI-DOCS-001
```

Minimal 节省一个 Agent 和一个写入者的时间。它记录基线和最终 Git 事实，但不创建 Execution；没有登记验证时，可信等级保持 `unverified`。出现边界违规、检查失败、无法归因或变化的基线、分离 HEAD，或新增协作需求时，会停止推进并要求切换 Standard 或取得明确授权。

对于 Standard，登记 Execution。只读执行需要准确的 base commit；写执行还必须使用隔离分支和 worktree：

```sh
npx agent-control execution register --work-item WI-AUTH-001 --mode write --runtime codex \
  --branch codex/wi-auth-001 --worktree C:/worktrees/wi-auth-001 --base-commit <head>
npx agent-control execution start EXE-001
npx agent-control execution collect EXE-001 --summary "Implemented bounded change" --claimed-changed-file src/auth/callback.mjs
npx agent-control execution test EXE-001 -- npm test -- auth
npx agent-control execution inspect EXE-001
npx agent-control execution decide EXE-001 --accept --notes "Evidence and tests pass"
npx agent-control execution close EXE-001
```

只能运行 `requiredTests` 中登记的命令。Git 事实由机器采集，优先于 Agent 自报的文件列表。测试失败、边界/禁止路径修改、base 或隔离错误、写 worktree 不干净，以及只读执行产生修改，都会阻止接受。`execution retry`（Execution 重试）会创建新的 Execution ID，并保留旧记录。

Standard 登记会保存不可变的策略快照（immutable policy snapshot）；重试获得新快照，旧尝试仍保留在历史中。`enterprise` 不受支持，会明确失败。

```sh
execution retry EXE-001 --branch codex/wi-auth-001-retry-1 --worktree C:/worktrees/wi-auth-001-retry-1 --base-commit <fresh-base-commit>
execution start <new-execution-id>
```

重试必须使用 fresh branch、dedicated worktree 和 current intended base commit，且不会覆盖旧 Execution。

## 保持控制面高效

APC 将活动数据与不可变历史分开。移动终态记录前先查看计划：

```sh
npx agent-control execution archive --dry-run
npx agent-control execution archive --apply --keep 5
npx agent-control work-item archive --dry-run
npx agent-control work-item archive --apply
npx agent-control work-item history
npx agent-control review --json
```

归档必须显式执行，并使用文件锁、原子写入和 Schema 校验；不会删除历史、分支、worktree 或用户文件。`review` 是只读检查，会提示重试热点、路径变更、过期集成、脏控制面和批次完成情况，并给出 `continue`、`integrate`、`reprioritize`、`freeze_local_fix` 或 `request_user_decision` 建议。

## Skill 与架构

打包的 Skill 位于 [`skill/`](../../skill/)。它运行 `doctor` 和 `takeover`，解析治理级别，选择 Minimal 或 Standard，调用平台原生 sub-agent，并将存储、Git 事实、测试、Evidence 和状态转换交给 CLI。

```text
skill/SKILL.md -> bin/agent-control.mjs -> src/cli/ -> src/core/
                                                   -> src/storage/ + src/git/
                                                   -> .agent-control/ + Git
```

Controller 是 Registry 的唯一写入者。写入采用本地锁、校验后的临时文件、原子替换和最近一次有效备份。Git 命令统一通过参数数组调用；路径会标准化为 `/` 并限制在仓库根目录内。APC 不会执行硬重置、丢弃式 checkout、强制删除分支/worktree、自动合并或自动推送。

## 验证与限制

```sh
npm ci
npm test
npm run check
npm pack --dry-run
```

仓库包含 Node.js 和 Python 示例项目，以及初始化、接管、Minimal/Standard 执行、边界/测试/base/worktree 失败、冲突、重试、虚假完成声明、归档和 Skill 非触发行为场景。当前版本已在一台 Windows 主机上使用 Node.js 24.18.0 和 Python 3.12.10 验证；未在 macOS 或 Linux 上运行完整套件。

当前版本不声称支持生产、商业、真实用户、macOS、Linux、Enterprise、Web UI、云数据库、用户账户、GitHub App、Jira/Linear 集成、无人值守开发、自动部署或任意 Agent Runtime。

这不是生产、商业、真实用户、macOS、Linux 或 Enterprise 验证。

## GitHub 与 npm

源码仓库：[github.com/kiera2004/agent-project-control](https://github.com/kiera2004/agent-project-control)。发布版本可通过 npm 安装；也可以安装 GitHub 标签源码：

```sh
npm install --save-dev github:kiera2004/agent-project-control#v0.2.2
```

发布使用 GitHub Actions Trusted Publishing。不要提交 token、`.npmrc` 或其他发布凭据；只有在 CI 通过后才推送审核过的提交和标签。

发布工作流是 `.github/workflows/publish.yml`，使用 GitHub OIDC 的 `id-token: write`，不内置 npm Token。发布 0.2.2 时，先保持 `package.json` 和 `package-lock.json` 版本一致，再推送经过审查的标签和 Release：

```sh
git tag -a v0.2.2 -m "Agent Project Control v0.2.2"
git push origin main
git push origin v0.2.2
gh release create v0.2.2 --verify-tag --generate-notes
```

示例 Python 项目的测试命令：

```sh
cd examples/python-project
python -m unittest discover -s tests
cd ../..
```

## 许可证

[MIT](../../LICENSE)
