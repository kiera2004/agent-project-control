# RFC：治理 Profile

状态：Schema 0.2 已实现并完成本地评估。本文不重写 v0.1.1 兼容合同或历史记录。

英文原文：[English](../../../docs/governance-profiles.md)

实现证据仅限于 [Governance Profiles 0.2 Evaluation](../evaluations/governance-profiles-0.2.md) 记录的确定性本地场景与环境。它不构成生产、商业、真实用户、Enterprise 或未观察平台验证。

## 目的

Agent Project Control（APC）提供两个已实现的治理 profile。Minimal 为边界明确的低风险工作省去 Execution 仪式，同时保留安全底线。Standard 保留完整 v0.1.1 生命周期，并且是兼容默认值。Profile 是版本化策略包，不是替代 runtime、存储引擎或安全模式。

## 不可关闭的安全底线

两个 profile 都执行以下规则：

1. 工作必须有基本 Work Item 和显式交付状态。仓库路径会标准化、限制在仓库内，并根据 `allowedPaths` 和 `forbiddenPaths` 检查。
2. APC 从不执行破坏性 Git 清理、自动合并或自动推送。命令以可执行文件和参数数组运行，绝不构造 Shell 字符串。
3. 控制面写入经过校验且为原子操作；失败写入保留最后有效状态，历史不会被覆盖。
4. 治理记录排除密钥、凭证、环境变量值和无关用户数据。
5. 机器事实高于 Agent 声明。冲突与失败事实保持可见。

Execution 登记、隔离写 worktree、完整 Evidence、Controller Decision 和重试的新 Execution ID 是 Standard 要求。只有在所有资格条件持续成立时，Minimal 才可省略它们。

## 已实现 Profile

| 维度 | Minimal | Standard |
| --- | --- | --- |
| 规划/上下文 | 基本 Work Item 和显式 `contextRefs` | 现有控制面视图和规范 Work Item |
| 检查点 | Work Item begin/finish；无 Execution | 完整 register-to-close Execution 生命周期 |
| 隔离 | 当前已连接分支和可归因基线 | 写任务使用专用分支、worktree 和基线提交 |
| 证据/决策 | 基线、变更文件、边界事实、可选检查、显式状态事件 | 完整机器 Evidence、执行者报告、inspect、Controller Decision |
| 可信等级 | 受已记录且通过的检查限制；否则为 `unverified` | 受已收集和接受的证据限制 |
| 并发 | 恰好一个 Agent 和一个写入者 | 配置上限加路径冲突检查 |

策略解析集中进行。产品模块使用已解析策略能力，而不是分散判断 profile 名称。

## 解析与配置

解析顺序是确定的：

1. 使用项目默认值；缺少设置时解析为 Standard。
2. 应用 Work Item 覆盖。
3. 限制到项目最低策略。
4. 应用安全底线和跨维度约束。
5. 持久化 Minimal 状态策略事件或 Standard Execution 快照。

Schema 0.2 配置：

```yaml
schemaVersion: "0.2"
governance:
  default: minimal
  minimum: minimal
```

Work Item 可以要求更强治理：

```yaml
schemaVersion: "0.2"
governanceProfile: standard
```

未知 profile 会明确失败。`enterprise` 不受支持。Schema 0.1 文档继续有效并拒绝新的 profile 字段；没有 profile 设置的项目和旧 Execution 解析为 Standard，且不重写历史。

## Minimal 生命周期

Minimal 适用于一个 Agent 和一个写入者进行边界明确、低风险的仓库本地变更：

```sh
agent-control doctor
agent-control takeover
agent-control work-item begin WI-DOCS-001
# 调用一个平台原生 sub-agent
agent-control work-item finish WI-DOCS-001
```

Begin 校验资格并记录已解析 profile/版本、当前已连接分支、HEAD、脏基线和起始状态。Finish 展示实际变更文件和最终脏状态、执行边界检查、记录可选检查结果，并在有证据支持时显式推进 Work Item 状态与可信等级。

成功的 Minimal 流程不创建 Execution。不得仅为模仿 Standard 而虚构 Execution。没有记录验证时，无论交付状态或 Agent 文字如何，可信等级都保持 `unverified`。

## 自动升级与停止规则

变更前，APC 观察到以下情况时，Minimal 自动解析为 Standard：

- 多个 Agent 或写入者、已有活动写入者或计划并行写入；
- 依赖或跨任务协调；
- 路径归属重叠、冲突或不确定；
- 身份认证/授权、凭证/加密、数据库 Schema/迁移、CI、发布、部署或基础设施路径；
- 要求 Standard 隔离、测试、Evidence、决策或可信等级；
- 项目最低策略或 Work Item 覆盖要求 Standard。

Minimal 开始后，如果分支变为 detached、脏基线不可归因或意外变化、文件越出允许/禁止边界、已记录检查失败、出现协调需要或策略要求漂移，APC 会在推进状态前停止。它保留文件与事实。Controller 必须为新的 Standard Execution 建立可信基线，或请求授权；APC 绝不重置用户工作来制造资格。

## Standard 生命周期与快照

Standard 保持完整兼容路径：

```text
doctor -> takeover -> resolve -> register -> start -> Agent
  -> collect -> registered tests -> inspect -> decide -> explicit status -> close
```

写尝试需要隔离分支/worktree 和准确基线提交。只读尝试记录起始 HEAD 且不得产生变更。测试失败或缺失、边界违规、禁止路径、无效提交、基线/worktree 不匹配、脏写隔离、只读变更、虚假声明和策略漂移都会阻止接受。重试创建新的 Execution ID 并保留旧尝试。

每个 Schema 0.2 Execution 在登记时捕获不可变策略快照：选择/解析的 profile、版本、能力、安全底线、解析输入/时间，以及配置/Work Item 摘要。生命周期操作使用这些捕获语义，而不是根据名称重建当前策略定义。重试获得新快照。旧版 Schema 0.1 Execution 历史按 Standard 解释且绝不重写。

提高当前最低策略会让旧快照保留为历史；doctor/takeover 报告活动漂移，验收需要新的合规 Execution。降低最低策略不会削弱活动 Execution。新版本不可关闭安全规则仍可停止不安全工作。

## 可信等级限制

交付状态和可信等级相互独立。Minimal 和 Standard 只能把可信等级推进到已记录且通过的证据所证明的级别。静态检查不能支持单元测试可信等级；单元测试不能支持集成、端到端、Live 或生产声明。失败或缺失的检查不能被 Agent 报告隐藏。本地确定性场景不证明生产行为或跨平台支持。

## Enterprise 不受支持

APC 没有经过验证的企业权限模型、分布式锁、托管审计服务、组织策略分发、审批工作流或多仓库控制面。Enterprise 既未实现也不宣传。未来设计需要单独记录用户证据、威胁模型、部署约束、实现和独立评估。
