# RFC：治理配置档（Governance Profiles）

状态：提案；v0.1.1 尚未实现配置档选择。

本文是英文权威文档的实质等价简体中文翻译。如两者存在冲突，以英文文档为准。

## 目的

Agent Project Control（APC）目前只有一种治理行为。本 RFC 定义未来版本如何提供更精简的 `minimal` 体验，同时把现有行为完整保留为 `standard`。配置档是具名策略集合，不是另一套 Runtime、存储引擎或“安全模式”。

目标是：

- 在不削弱安全性的前提下，减少小型仓库内变更的流程负担；
- 保证 v0.1.1 项目和命令在 `standard` 下完全兼容；
- 让每个 Execution 的策略解析都明确、可审计；
- 依据真实证据演进，而不是过早宣称存在 Enterprise 产品。

文中的“必须”“不得”“应当”“不应”和“可以”为规范性用语。

## 不可关闭的安全底线

所有配置档和覆盖项都必须执行以下底线。项目设置、Work Item、迁移或未来配置档均不得关闭这些规则。

1. 修改项目代码前必须存在合法 Work Item。所有仓库路径都要标准化、限制在仓库内，并按允许及禁止路径检查。
2. 只有 Controller 可以写入 Execution Registry、Controller Decision、交付状态和可信等级。执行 Agent 只能返回报告。
3. 每个写 Execution 都使用独立分支、独立 worktree 和登记的 base commit。read-only 与 write 模式继续严格分离。
4. Git 和测试机器事实优先于 Agent 声明。冲突必须保留并阻止接受，不得通过改写事实迎合报告。
5. 无效或缺失提交、base 不匹配、worktree 缺失或分支不符、写 worktree 不干净、路径越界、禁止路径、read-only 修改、虚假声明、缺失登记测试和测试失败都必须阻止接受。
6. requiredTests 必须登记在 Work Item 中，并以“可执行文件 + 参数数组”运行，不得拼接 Shell 字符串。Evidence 不持久化密钥和环境变量。
7. 必须校验 Execution 状态转换。重试创建新的 Execution ID，并保留旧尝试、Evidence 和 Decision。
8. Registry 写入继续遵守 Controller 唯一写入、文件锁、Schema 校验、临时文件、原子替换和最近有效备份。
9. APC 不执行破坏性 Git 清理、自动 merge/push，也不自动启动 LLM Agent。网络访问默认关闭。

要求低于该底线的配置无效。实现必须安全失败并指出冲突维度，不得静默降低底线。

## 配置档由策略维度组成

配置档处理必须集中在一个 policy resolver 中。CLI、存储、Git 或 Evidence 模块只消费一份解析后的策略对象，不得在代码各处散落 `if (profile === "minimal")` 之类判断。

初始策略维度如下：

| 维度 | 含义 | `minimal` | `standard` |
| --- | --- | --- | --- |
| `planning` | 必需的规划制品和呈现 | 只要求 Work Item；roadmap/workstream 视图可选 | 当前 v0.1.1 控制面视图 |
| `context` | 默认上下文加载范围 | 仅明确列出的 Work Item `contextRefs` | 当前 v0.1.1 行为 |
| `workItemAuthoring` | 用户输入形式 | 将精简草稿物化为规范 Work Item | 规范 Work Item 字段 |
| `executionCheckpoints` | 用户可见的编排检查点 | 可以提供打包后的准备和验证体验 | 现有显式命令序列 |
| `evidence` | 接受所需证据 | 核心 Git、隔离、边界、声明和登记测试事实 | 当前 v0.1.1 Evidence 合同 |
| `reporting` | takeover 和交接细节 | 当前任务/执行、阻断、决策和下一步 | 当前 v0.1.1 takeover 与交接 |
| `concurrency` | 默认并行写策略 | 默认一个写 Execution | 项目配置的 v0.1.1 上限 |

所有维度不必形成同一条全局等级链。每个维度必须定义自己的排序或合并规则，才能确定地应用项目最低要求。安全底线独立于这些排序执行。

## Standard 兼容合同

`standard` 必须与 v0.1.1 发布的治理行为完全一致。显式或隐式解析为 `standard` 时，不得改变：

- v0.1.1 已接受的 Config、Work Item、Execution、Evidence 或 Decision 文档；
- CLI 命令名、参数、退出行为和显式生命周期检查点；
- `.agent-control/` 结构、Registry 权限、文件锁、原子写入和备份；
- 写隔离、路径校验、测试白名单、Inspector 阻断规则和 Git 事实收集；
- takeover 和标准交接语义。

没有配置档字段的项目解析为 `standard`。没有 policy snapshot 的历史 Execution 按 `standard@0.1.1` 解释，不改写历史。因此，引入配置档需要未来的 Schema 迁移；v0.1.1 Schema 会拒绝未知属性，在迁移实现前不得给 v0.1.1 文档添加配置档字段。

## Minimal 流程

`minimal` 精简的是输入和用户可见检查点，不是验证。它面向单仓库中的边界明确变更。

### 命令

未来实现可以提供概念上的三个检查点：

1. **Prepare**：doctor + takeover + 精简 Work Item 物化 + 校验 + Execution 登记/启动。
2. **Verify**：收集 Git 事实 + 运行全部登记测试 + inspect。
3. **Decide**：接受/拒绝/重试 + 显式关闭 Execution + 显式推进 Work Item。

这些只能是编排包装。它们必须调用相同领域操作、持久化相同状态转换，并在相同授权边界停止；不得启动 Coding Agent。在包装命令真正实现前，`minimal` 策略仍使用 v0.1.1 的现有命令。本 RFC 不声称已有新的 CLI 语法。

### 数据

Minimal 输入可以只要求用户提供 ID/标题、目标、受限 `contextRefs`、`allowedPaths`、验收标准和登记测试。resolver/materializer 为其余规范字段提供明确安全默认值，例如空依赖、`general` workstream、`unverified` 可信等级和明确回退策略。

规范存储仍必须通过版本化 Work Item、Execution、Evidence 和 Decision 合同。Minimal 不创建第二套 Schema，也不保存非正式任务记录。日常流程可以不展示 roadmap、workstream 和 quality gate，但如果策略已经声明路径 Ownership、依赖或验收阻断，就不得因不展示而放宽。

### Evidence

Minimal Evidence 流为：

```text
已登记 Work Item + 起始 Git 事实
  -> 不可变 Execution 身份与隔离事实
  -> Agent 执行报告
  -> 机器获取的 commit 与 changed files
  -> allowed/forbidden 路径判断
  -> 每一项登记测试结果
  -> Inspector 阻断结果
  -> Controller Decision
```

Minimal 必须保留复现决策所需的全部机器事实。展示可以更短，但不得因事实不便或失败而不入库。可信等级继续与交付状态分离，且不得高于实际收集的 Evidence。

## 解析顺序

未来支持配置档的 Schema 可以加入 project `default`、project `minimum` 和 Work Item override。解析顺序固定如下：

1. 以项目 default 为起点；缺失时使用 `standard`。
2. 若 Work Item 存在 override，用它作为请求策略。
3. 按维度将请求策略提升到项目 minimum；minimum 缺失时使用 `minimal` 加不可关闭的安全底线。
4. 应用不可关闭的安全底线，并校验跨维度约束。
5. 登记 Execution 时物化并持久化解析后的 policy snapshot。

简写为：

```text
resolved = safetyFloor(
  clampByDimension(workItemOverride ?? projectDefault ?? standard, projectMinimum ?? minimal)
)
```

Override 可以增强任意维度；它只能把维度降低到项目 minimum，永远不能低于安全底线。未知配置档、未知维度或不可比较值必须报错，不能回退猜测。

下列语法仅用于说明；在 Schema 迁移实现前，对 v0.1.1 来说是无效配置：

```yaml
governance:
  default: minimal
  minimum: minimal
```

```yaml
governanceProfile: standard
```

## Execution policy snapshot

策略在登记 Execution 时解析，不能反复从可变文件推导。未来每条 Execution 必须携带不可变 `policySnapshot`，至少包含：

- policy schema/version 与 resolver version；
- 本次使用的项目 default 和 minimum；
- Work Item override（如有）；
- 全部已解析维度值；
- 安全底线版本；
- 项目配置和 Work Item 的哈希或不可变 revision；
- 解析时间。

collect、test、inspect、decide、close、doctor 和 takeover 都使用该 snapshot。重试取得新 Execution ID 和新解析 snapshot；旧 snapshot 继续作为历史证据。takeover 应展示已解析策略，并在活动 Execution 低于当前项目 minimum 时告警。

没有 snapshot 的旧 Execution 按 `standard@0.1.1` 处理。迁移不得虚构历史 Work Item override，也不得改写旧 Decision。

## 升级与降级规则

- **登记前：** 项目 default、minimum 和 Work Item override 可在校验后正常修改。
- **登记后：** 普通策略变更只影响新 Execution；活动 Execution 的 snapshot 不可变。
- **升级：** 若活动工作需要更强 Evidence 或检查点，应按状态取消或决策当前 Execution，再登记新 Execution。已有证据可以被引用，但必须按新策略判断哪些证据要重新收集。
- **降级：** Work Item 不得降到项目 minimum 或安全底线以下。开始收集 Evidence 后，降级需要新 Execution，且不得删除阻断或提高可信等级。
- **提高 minimum：** 旧 snapshot 保留为历史，doctor/takeover 发出告警。要按新 minimum 接受，必须创建合规的新 Execution；除非另有版本化的不可关闭安全规则需要立即生效。
- **降低 minimum：** 活动 Execution 不减少要求；只有之后登记的 Execution 可解析为更低策略。
- **安全底线修订：** 新发现的关键安全要求可以立即使活动 Execution 失效或停止。此类变更必须版本化、明确并报告；snapshot 不可变不代表可以违反当前安全底线。

配置档变化永远不得修改历史 Evidence 或 Controller Decision。

## Enterprise 延后设计

本 RFC 不支持也不设计 `enterprise`。APC 尚无经过验证的企业权限模型、分布式锁、托管审计服务、组织策略分发、审批流或多仓库控制面。

Enterprise 需求必须等真实团队运行 APC 并提供反馈后再设计，同时记录具体问题、威胁模型、部署约束和审计要求。候选主题可以作为研究问题记录，但不是承诺或受支持能力。在设计实现且获得独立证据前，文档和发布说明不得声称支持 Enterprise。

## 未来实现验收标准

本 RFC 的未来实现只有在以下条件全部满足时才可接受：

- 所有模块消费同一个 resolver 输出的策略；
- Standard 兼容 Fixture 证明 v0.1.1 行为未变化；
- Minimal 场景证明用户步骤减少，同时覆盖安全底线的每个阻断条件；
- resolution、snapshot、retry、upgrade、downgrade 和 migration 均有 Schema 与集成测试；
- 英文和简体中文文档持续保持实质等价；
- 测试通过前不对外声称支持配置档或 Enterprise。
