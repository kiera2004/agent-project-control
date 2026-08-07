# 治理配置 0.2 评估

英文原文：[English](../../evaluations/governance-profiles-0.2.md)

## 范围与环境

本评估使用确定性 Fixture 和本地命令，覆盖仓库内 Minimal 与 Standard 治理行为。测试于 2026-08-07 在当前可用的 Windows 开发环境运行。未访问网络、Live 服务、凭据或生产环境；本文不声称支持 Enterprise，也不声称已经验证未实际运行的平台。

## 场景结果

| 范围 | 结果 | 证据 |
| --- | --- | --- |
| 配置选择 | 通过 | Schema 0.2 可选择 Minimal；没有配置时解析为 Standard。 |
| Minimal 交付 | 通过 | 单 Agent、低风险、干净基线的变更无需 Execution 即可完成 begin/finish，可信等级保持 `unverified`。 |
| 最低配置 | 通过 | 项目 minimum 会把较弱的 Work Item override 收紧为 Standard。 |
| Standard 快照 | 通过 | `schemaVersion: "0.2"` Execution 持久化不可变、带版本的策略快照。 |
| Minimal 升级 | 通过 | 活动写执行、依赖、路径冲突和高风险路径要求升级；脏基线和 detached HEAD 要求停止。 |
| Standard 安全 | 通过 | 路径越界、测试失败、无效 Commit、错误 base、虚假完成声明和策略漂移都会阻止接受。 |
| 重试 | 通过 | 旧历史保持不变，新重试获得独立快照。 |
| Enterprise | 按预期拒绝 | `enterprise` 显式失败，未实现。 |

## 示例命令

| 命令 | 实际结果 |
| --- | --- |
| `npm test --prefix examples/node-project` | 通过：1 个测试，0 个失败。 |
| `python -c "import sys,unittest; sys.path.insert(0, 'examples/python-project'); suite=unittest.defaultTestLoader.discover('examples/python-project/tests'); result=unittest.TextTestRunner().run(suite); raise SystemExit(not result.wasSuccessful())"` | 从仓库根运行通过：1 个测试，0 个失败。 |
| `python -m unittest discover -s tests` | 从 `examples/python-project` 工作目录独立运行通过：1 个测试，0 个失败。 |

Root-safe 命令使用明确的 Python 参数字符串，不调用 Shell；同时还从文档指定的示例项目工作目录验证了 README 风格命令。

## 真实 Codex 受控闭环

Controller 为当前 APC 实施闭环提供了以下脱敏生命周期事实：

| Execution | 记录时结果 | 相关事实 |
| --- | --- | --- |
| `EXE-20260807-014` | `retry_required` | 第一次尝试被保留，没有覆盖历史。 |
| `EXE-20260807-015` | `accepted` | 最终核心修复已由 Controller 独立接受。 |
| `EXE-20260807-016` | 当前评估，Decision 待定 | 该 `schemaVersion: "0.2"` Execution 携带不可变策略快照。 |

报告只记录 ID、生命周期结果和快照版本，不包含绝对路径、Agent 标识、环境变量值、密钥、执行者长文本或无关项目历史。在 Controller Decision 产生前，不把当前 Execution 描述为 accepted。

## 结论

确定性治理场景和两个示例项目均通过，受控闭环证明了重试历史保留和版本化策略快照。最终接受仍需要 Controller 完成当前评估 Execution 的独立检查与决策。
