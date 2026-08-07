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

1. 项目工作具有基础 Work Item 和显式交付状态。仓库路径必须标准化、限制在仓库内，并在状态晋级前按 `allowedPaths` 和 `forbiddenPaths` 检查。
2. APC 不执行破坏性 Git 清理、自动 merge 或 push。用户命令不得拼接为 Shell 字符串；可执行文件与参数必须分开传递。
3. 控制面写入使用校验后的临时输出和原子替换。写入失败不能破坏最近有效状态，也不得为了简化重试或报告而覆盖历史。
4. 治理记录不持久化密钥、凭据、环境变量值或无关用户数据。
5. 只要收集了机器事实，机器事实就优先于人或 Agent 声明。冲突和失败事实必须保留，不得改写或隐藏。

强制登记 Execution、独立 branch/worktree、requiredTests、完整 Evidence、Controller Decision，以及重试时创建新 Execution，**不属于**全局底线。它们属于 Standard 要求。Minimal 只有在满足下文适用条件和升级规则时才可以省略。

要求低于该底线的配置无效。实现必须安全失败并指出冲突维度，不得静默降低底线。

## 配置档由策略维度组成

配置档处理必须集中在一个 policy resolver 中。CLI、存储、Git 或 Evidence 模块只消费一份解析后的策略对象，不得在代码各处散落 `if (profile === "minimal")` 之类判断。

初始策略维度如下：

| 维度 | 含义 | `minimal` | `standard` |
| --- | --- | --- | --- |
| `planning` | 必需的规划制品和呈现 | 只要求 Work Item；roadmap/workstream 视图可选 | 当前 v0.1.1 控制面视图 |
| `context` | 默认上下文加载范围 | 仅明确列出的 Work Item `contextRefs` | 当前 v0.1.1 行为 |
| `workItemAuthoring` | 用户输入形式 | 将精简草稿物化为规范 Work Item | 规范 Work Item 字段 |
| `executionCheckpoints` | 用户可见的编排检查点 | 基础 Work Item 开始/完成；默认无 Execution | 现有显式 Execution 命令序列 |
| `isolation` | 写入隔离 | 可在当前分支工作，但显式暴露 dirty baseline | 独立分支 + worktree + base commit |
| `evidence` | 状态/可信等级所需证据 | 可选；仍必须展示 baseline 和 changed files | 当前 v0.1.1 Evidence 合同 |
| `decision` | 验收记录 | 显式 Work Item 状态事件；默认无 Controller Decision | 当前 v0.1.1 Controller Decision |
| `reporting` | takeover 和交接细节 | Work Item、状态、profile、baseline、changed files、阻断 | 当前 v0.1.1 takeover 与交接 |
| `concurrency` | 写入策略 | 严格一个 Agent 和一个 writer | 项目配置的 v0.1.1 上限及冲突检查 |

所有维度不必形成同一条全局等级链。每个维度必须定义自己的排序或合并规则，才能确定地应用项目最低要求。安全底线独立于这些排序执行。

## Standard 兼容合同

`standard` 必须与 v0.1.1 发布的治理行为完全一致。显式或隐式解析为 `standard` 时，不得改变：

- v0.1.1 已接受的 Config、Work Item、Execution、Evidence 或 Decision 文档；
- CLI 命令名、参数、退出行为和显式生命周期检查点；
- `.agent-control/` 结构、Registry 权限、文件锁、原子写入和备份；
- 写隔离、路径校验、测试白名单、Inspector 阻断规则和 Git 事实收集；
- takeover 和标准交接语义。

因此，Standard 要求完整 v0.1.1 闭环：Agent 工作前登记并启动 Execution；区分 read-only/write；写任务使用独立 branch/worktree 和 base commit；运行每一项登记的 required test；收集完整机器事实与 Agent 报告；inspect；记录 Controller Decision；校验生命周期转换；重试创建新的 Execution 且不覆盖历史。

没有配置档字段的项目解析为 `standard`。没有 policy snapshot 的历史 Execution 按 `standard@0.1.1` 解释，不改写历史。因此，引入配置档需要未来的 Schema 迁移；v0.1.1 Schema 会拒绝未知属性，在迁移实现前不得给 v0.1.1 文档添加配置档字段。

## Minimal 流程

`minimal` 有意减少 ceremony。它只适用于单仓库中由一个 Agent、一个 writer 完成的低风险、边界明确工作。

### 命令

未来实现可以提供概念上的两个检查点：

1. **Begin**：创建/校验基础 Work Item，解析并持久化 profile/version，记录当前分支、HEAD、dirty baseline 和起始状态。
2. **Finish**：展示最终 changed files 和 dirty 状态，执行 allowed/forbidden 路径检查，记录可选检查，并显式更新 Work Item 状态和可信等级。

Minimal 默认不要求 Execution 记录、Registry 状态转换、独立 branch/worktree、requiredTests、完整 Evidence、Inspector、Controller Decision，也不要求重试时创建新 Execution ID。它允许在当前分支工作。这些省略才是真实的流程精简，而不是暗中重建全部 Standard 检查点的别名。

实现仍必须展示起始工作区是否 dirty 以及实际 changed files。如果 baseline 使任务归因不可靠，就不得声称这些变更归属于该任务。APC 仍不启动 Coding Agent。上述检查点名仅为概念设计；本 RFC 不声称新 CLI 语法已经实现。

### 数据

Minimal 输入要求基础 Work Item 身份/标题、目标、受限 `contextRefs`、`allowedPaths`、`forbiddenPaths` 和显式状态。应当提供验收标准与回退说明；只有在没有升级触发器时，依赖和 required tests 才是可选项。

未来 Schema 若要求其余规范字段，profile resolver/materializer 应提供明确默认值。Minimal 不创建只存在于聊天中的未跟踪任务。即使不创建 Execution，也要持久化 resolved profile/version 和状态历史。日常 Minimal 流可以没有 roadmap、workstream、quality gate、Execution、Evidence 和 Decision 记录。

### Evidence

默认 Minimal 事实流为：

```text
基础 Work Item + resolved profile/version + 显式起始状态
  -> 展示 branch/HEAD 和 dirty baseline
  -> 单 Agent 在当前分支修改
  -> 展示 changed files 和最终 dirty 状态
  -> allowed/forbidden 路径判断
  -> 显式 Work Item 状态/可信等级事件
```

完整 Evidence 可选。如果没有运行验证证据，无论交付状态或 Agent 描述如何，assurance 都必须保持 `unverified`。`static_checked`、`unit_tested`、`integration_tested` 及更高等级必须有对应的已记录证据。只要收集了机器事实，它就优先于冲突声明，失败结果也必须保持可见。

### 自动升级或停止触发器

Minimal 适用性必须持续检查。出现以下任一已知条件时，resolver 必须在项目修改前把 Work Item 升级到 Standard：

- 超过一个 Agent 或 writer、已有活动 writer，或计划进行任何并行写入；
- 路径 Ownership 重叠、不确定或存在冲突；
- 受保护或高风险区域，包括身份认证/授权、凭据/密码学、数据库 Schema 或迁移、CI、release/publishing、deployment 或 infrastructure 控制；
- 需要 Execution 级协调的依赖链或跨任务顺序；
- 项目 minimum 或 Work Item 要求 Standard 隔离、测试、Evidence、Decision 或 assurance；
- dirty 或持续变化的 baseline 使本任务 changed files 无法可靠归因。

如果工作开始后才发现触发器，APC 必须在状态晋级前停止。它保留当前文件和历史、说明触发原因，然后从可信 base 新登记 Standard Execution，或在无法安全处理时请求授权。如果不执行破坏性清理就无法建立可信 base，则必须停止，绝不 reset 用户工作。未知风险或模糊 Ownership 必须安全失败，不得继续保持 Minimal。

## 解析顺序

未来支持配置档的 Schema 可以加入 project `default`、project `minimum` 和 Work Item override。解析顺序固定如下：

1. 以项目 default 为起点；缺失时使用 `standard`。
2. 若 Work Item 存在 override，用它作为请求策略。
3. 按维度将请求策略提升到项目 minimum；minimum 缺失时使用 `minimal` 加不可关闭的安全底线。
4. 应用不可关闭的安全底线，并校验跨维度约束。
5. 按最终流程对应的存储规则持久化解析结果。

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

## 解析策略的持久化

只要创建 Execution，策略就在登记时解析，并且该 Execution 必须携带不可变 `policySnapshot`，至少包含：

- policy schema/version 与 resolver version；
- 本次使用的项目 default 和 minimum；
- Work Item override（如有）；
- 全部已解析维度值；
- 安全底线版本；
- 项目配置和 Work Item 的哈希或不可变 revision；
- 解析时间。

collect、test、inspect、decide、close、doctor 和 takeover 都使用该 snapshot。Standard 重试取得新 Execution ID 和新解析 snapshot；旧 snapshot 继续作为历史证据。takeover 应展示已解析策略，并在活动 Execution 低于当前项目 minimum 时告警。

没有 Execution 的 Minimal 工作不得只为保存策略而虚构 Execution。它应在 Work Item 或 append-only 状态事件中至少保存 resolved profile（`minimal`）、profile version、resolver version、本次使用的项目 default/minimum 和 Work Item override、相关配置/Work Item revision，以及解析时间。之后的 profile 变化追加新事件，不能替换旧解析。若工作升级并创建 Execution，新登记 Execution 取得自己的 `policySnapshot`。

没有 snapshot 的旧 Execution 按 `standard@0.1.1` 处理。迁移不得虚构历史 Work Item override，也不得改写旧 Decision。

## 升级与降级规则

- **工作开始前：** 项目 default、minimum 和 Work Item override 可在校验后正常修改。
- **无 Execution 的 Minimal：** 普通 profile 变化追加新的 Work Item/状态策略事件，绝不改写之前的 resolved profile 或 baseline。
- **自动升级：** 上述任何触发器都会把解析要求改为 Standard。工作前按 Standard 正常登记；工作中则停止并保留文件，建立可信 base 后创建 Standard Execution，无法安全建立时请求授权。
- **已登记 Execution：** 普通策略变更只影响新 Execution；活动 Execution 的 snapshot 不可变。
- **手动升级：** Work Item 可随时请求 Standard。已有可选 Minimal 事实可以引用，但 Standard 决定接受前必须重新收集哪些内容。
- **降级：** Work Item 不得低于项目 minimum 或安全底线。触发器存在时不得从 Standard 降级。即使后续工作解析为 Minimal，已有 Execution 及其 Evidence/Decision 仍是 Standard 历史。
- **提高 minimum：** 旧 snapshot 保留为历史，doctor/takeover 发出告警。要按新 minimum 接受，必须创建合规的新 Execution；除非另有版本化的不可关闭安全规则需要立即生效。
- **降低 minimum：** 活动 Execution 不减少要求；只有未来 Execution 或未来无 Execution 的 Work Item 事件可以解析为更低策略，且必须不存在升级触发器。
- **安全底线修订：** 新发现的关键安全要求可以立即使活动 Execution 失效或停止。此类变更必须版本化、明确并报告；snapshot 不可变不代表可以违反当前安全底线。

配置档变化永远不得修改历史 Evidence 或 Controller Decision。

## Enterprise 延后设计

本 RFC 不支持也不设计 `enterprise`。APC 尚无经过验证的企业权限模型、分布式锁、托管审计服务、组织策略分发、审批流或多仓库控制面。

Enterprise 需求必须等真实团队运行 APC 并提供反馈后再设计，同时记录具体问题、威胁模型、部署约束和审计要求。候选主题可以作为研究问题记录，但不是承诺或受支持能力。在设计实现且获得独立证据前，文档和发布说明不得声称支持 Enterprise。

## 未来实现验收标准

本 RFC 的未来实现只有在以下条件全部满足时才可接受：

- 所有模块消费同一个 resolver 输出的策略；
- Standard 兼容 Fixture 证明 v0.1.1 行为未变化；
- Minimal 场景证明真实的“无 Execution/当前分支”流程、单 writer、dirty baseline 和 changed files 可见性、assurance 限制，以及每个安全底线或升级阻断；
- resolution、snapshot、retry、upgrade、downgrade 和 migration 均有 Schema 与集成测试；
- 英文和简体中文文档持续保持实质等价；
- 测试通过前不对外声称支持配置档或 Enterprise。
