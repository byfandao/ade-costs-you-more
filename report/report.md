# 关于 ADE 封号可能性以及暴露风险的调研报告

**——基于主流开源 ADE 源码、公开 issue 与 Claude Code 2.1.357 断网抓包**

2026-12-28 修订 · 饭导（[@byfandao](https://x.com/byfandao)）

> 本报告讨论市面上主流 ADE 普遍存在的两个问题：多耗费 Claude 额度，以及身份标识混乱可能提高账号风险。文中把事实、第三方实测和我们的推断分开写。

---

## 摘要

ADE 指套在 Claude Code 外面的图形客户端。本报告核查了 6 个主流 ADE（T3 Code、Orca、Paseo、Magpie、Alma、Nimbalyst）的公开源码和相关 issue，并在断网环境里抓取了 Claude Code 2.1.357 在不同启动方式下发出的请求。主要发现：

1. **额度多耗费。** 客户端通过 Agent SDK 或 `claude -p` 运行 Claude Code 时，同样的工作量，5 小时额度消耗约为官方终端的 1.5～2.9 倍，多数对照实验在 2 倍上下。
2. **作者都知道，官方没有答复。** 该问题 2026-09-25 提交到 Claude Code 官方仓库（[#97074](https://github.com/anthropics/claude-code/issues/97074)）。T3 Code、Orca、Paseo 三家的作者都在下面留过言。截至 2026-12-28 已过去 94 天，issue 仍未关闭，评论中没有带 Anthropic 成员标记的回复。
3. **有的客户端改了标识。** T3 Code 和 Orca 随后把请求里的入口标识改成自己的名字，额度消耗回到约 1 倍。Paseo 改过，两天后撤回为可选插件。
4. **标识因此前后不一。** 改过之后，同一次请求里入口写的是产品名，另外四处仍写着 Agent SDK。
5. **风险未定。** 我们没有找到官方允许或禁止改标识的书面说明，也没有找到因此被封号的确证案例。我们判断它会提高账号风险，这是推断，理由见第 5 节。

**给用户的建议**：在客户端里改用官方终端模式。额度按正常计算，标识也前后一致。各家怎么换见第 6 节。

**关键词**：Claude Code；ADE；Agent SDK；`CLAUDE_CODE_ENTRYPOINT`；额度计量；账号风险

---

## 1. 研究问题与方法

本报告回答四个问题：

1. 用 ADE 和用官方终端，额度消耗差多少？
2. 各家 ADE 知不知道这件事，做了什么？
3. 改标识之后，请求里留下了什么？
4. 这对用户的账号意味着什么？

**证据分三级**，正文里照此标注：

| 级别 | 含义 | 来源 |
| --- | --- | --- |
| 事实 | 任何人都能复查 | 公开源码、issue 和 PR 原文、官方文档、我们的断网抓包 |
| 实测 | 第三方公开的测量，我们没有复现 | #97074 等 issue 里的对照实验 |
| 推断 | 我们的判断，没有直接证据 | 写明理由，读者可以不同意 |

**源码**取自各项目截至 2026-12-27 的最新发布版。**抓包**在断网环境进行：Claude Code 2.1.357，官方 Agent SDK 0.3.358，请求发往本机模拟的 `api.anthropic.com`。各家的启动方式照公开源码复现，没有逐个安装它们的客户端。

## 2. 额度多耗费多少

### 2.1 5 小时额度是什么

Claude 订阅按 5 小时滚动窗口统计用量限额。官方帮助文档写明：用订阅登录时，Agent SDK、`claude -p` 和第三方应用都从订阅额度里扣（[Use the Claude Agent SDK with your Claude plan](https://support.claude.com/en/articles/15036540)，2026-10-30 版）。文档没有提到不同启动方式的消耗速度不同。

### 2.2 公开的对照实验（实测）

下面都是「同样的工作量，两种启动方式各跑一遍」的公开测量，除注明外出自 [#97074](https://github.com/anthropics/claude-code/issues/97074)：

| 日期 | 测量者 | 环境 | SDK 或 `-p` 相对官方终端 |
| --- | --- | --- | --- |
| 09-25 | qvarker | Max，Opus 5 | 约 1.8 倍 |
| 10-17 | kler | Team，Opus 5.5 | 约 2.9 倍（对照为官方 VS Code 插件） |
| 10-21 | elmariodev | Max 5x，Opus 5.5 | 约 2.4 倍 |
| 10-25 | t3dotgg（T3 Code 作者） | Max | 1.6～1.7 倍 |
| 10-27 | erikmackinnon | Opus 5.5 | 1.86 倍（90% 区间 1.51～2.31） |
| 10-29 | achapla | — | 约 2.1 倍 |
| 10-30 | harry924 | Max 20x | 约 2.5 倍 |
| 12-14 | masfahru | — | 约 1.5 倍 |

各人的套餐、模型和算法不同，额度读数又只精确到 1%，所以倍数有出入，但方向一致：没有一组测出 SDK 更省。

每周额度是否受影响有分歧：T3 Code 作者测得没有差别，另有几位测得 1.1～1.75 倍。本报告不对每周额度下结论。

### 2.3 差别跟着标识走（实测）

Orca 在 [#40057](https://github.com/stablyai/orca/pull/40057) 里做了只换标识的对照：同样 45 次调用，标识为 `sdk-ts` 时用掉 6% 的 5 小时额度，换成 `orca` 后用掉 3%；第二组分别为 5～6% 和 3%。#97074 里也有多人得到同样结果。

官方没有解释原因。T3 Code 作者的猜测是：官方提高 5 小时额度时漏了 SDK 流量。

## 3. 作者们的反馈与各家的应对

### 3.1 官方 issue 下的留言（事实）

[#97074](https://github.com/anthropics/claude-code/issues/97074) 由用户 qvarker 于 2026-09-25 提交。三家 ADE 的作者先后留言：

| 日期 | 留言者 | 原话 | 大意 |
| --- | --- | --- | --- |
| 10-25 | [t3dotgg](https://github.com/anthropics/claude-code/issues/97074#issuecomment-6392296206)（Theo，T3 Code 作者） | It's real. It's on Anthropic's side. […] Please fix it. Or if it's intentional, say so and document it. | 问题属实，在 Anthropic 那边。请修复；如果是有意为之，请说明并写进文档。 |
| 10-27 | [AmethystLiang](https://github.com/anthropics/claude-code/issues/97074#issuecomment-6435707011)（Orca 维护者） | Although Orca users can still use our TUI, many are using our new Chat UI. Please get this resolved | 用户仍可用终端，但很多人在用新的聊天界面，请解决。 |
| 10-27 | [boudra](https://github.com/anthropics/claude-code/issues/97074#issuecomment-6443421008)（Paseo 作者） | This is fixed in the latest Paseo beta […] Keeping in beta until Anthropic confirms an official fix | 最新测试版已用改标识的办法处理，等官方确认前只放在测试版。 |

T3 Code 作者的留言注明由 AI 代为起草。

也有用户当场提醒风险。[elmariodev](https://github.com/anthropics/claude-code/issues/97074#issuecomment-6476865349) 10-28（北京时间 10-29）写道：换名字不是修复，只是让人看不出请求来自 `claude -p`；如果加重计量是有意的，改标识可能被视为绕过用量限制，真正的风险是账号被封。

### 3.2 时间线（事实）

| 日期 | 事件 |
| --- | --- |
| 2026-08-17 | T3 Code 用户首次反馈用量异常（[#7338](https://github.com/pingdotgg/t3code/issues/7338)） |
| 2026-09-09 | Orca v1.4.199 起，聊天页改走 Agent SDK（[#18560](https://github.com/stablyai/orca/pull/18560)） |
| 2026-09-25 | 官方仓库 [#97074](https://github.com/anthropics/claude-code/issues/97074) 提交 |
| 2026-10-25 | T3 Code 作者公开承认多耗约 1.6～1.7 倍（[#24649](https://github.com/pingdotgg/t3code/issues/24649)） |
| 2026-10-27 | Orca 维护者建议用户先改用终端（[#34297](https://github.com/stablyai/orca/issues/34297)）；Paseo 合入改标识（[#7976](https://github.com/getpaseo/paseo/pull/7976)） |
| 2026-10-29 | Paseo 撤回默认改标识，改为可选插件，并说明 Anthropic 未确认原因、未认可该办法（[#8164](https://github.com/getpaseo/paseo/pull/8164)） |
| 2026-11-02 | T3 Code 作者合入改标识（[#28410](https://github.com/pingdotgg/t3code/pull/28410)），并关闭自己开的 [#24649](https://github.com/pingdotgg/t3code/issues/24649) |
| 2026-11-04 | T3 Code v0.1.7 起，标识改为 `t3-code`（[#28410](https://github.com/pingdotgg/t3code/pull/28410)） |
| 2026-11-10（北京时间 11-11） | Orca v1.4.256 起，聊天页标识改为 `orca`（[#40057](https://github.com/stablyai/orca/pull/40057)） |
| 2026-12-28 | #97074 开放 94 天，82 条评论，未关闭 |

从首次用户反馈到改标识，T3 Code 用了 79 天；从聊天页改走 SDK 到改标识，Orca 用了 62 天。

### 3.3 改标识这件事，各家怎么告诉用户（事实）

| 项目 | 公开写了什么 | 写到额度翻倍了吗 | 写到账号风险了吗 |
| --- | --- | --- | --- |
| **T3 Code** 合并请求与更新日志 | 标题均为 “update the claude entrypoint identifier for accuracy”（[#28410](https://github.com/pingdotgg/t3code/pull/28410)）。在 [v0.1.7 更新日志](https://github.com/pingdotgg/t3code/releases/tag/v0.1.7) 里位于默认折叠的完整列表，第 332 条 | 没有 | 没有 |
| **T3 Code** 作者在 #24649 | 11-02 回复一个 [🤐](https://github.com/pingdotgg/t3code/issues/24649#issuecomment-6571707005) 后关闭 | 该 issue 的标题就是额度掉得快约 1.7 倍 | 没有 |
| **T3 Code** 作者的[推文](https://x.com/theo/status/2117213819491762322) | 11-02：“This may or may not be fixed for T3 Code. 🤐” | 引用了他 10-25 证实问题的推文 | 没有 |
| **T3 Code** [FAQ](https://github.com/pingdotgg/t3code/blob/main/docs/user/faq.md) | “Will I get banned for using my subscription? No. T3 Code stays within the TOS of Claude Code […]” | 没有 | 写的是不会 |
| **Orca** [v1.4.256 更新日志](https://github.com/stablyai/orca/releases/tag/v1.4.256) | “name Orca as the client of its Claude chats”（[#40057](https://github.com/stablyai/orca/pull/40057)）。合并请求正文写明了额度差别和副作用 | 更新日志没有，合并请求有 | 没有 |
| **Paseo** [#8164](https://github.com/getpaseo/paseo/pull/8164) | 撤回默认改标识，改成可选插件；写明 Anthropic 未确认原因、未认可该办法，也不承诺省额度 | 有 | 写明未获认可 |

T3 Code 作者也在视频里谈过这件事，见 5.1。以上为 2026-12-28 核对结果；我们没有逐一检查各软件界面里的提示。

### 3.4 各家现状（事实）

| 项目 | 最新版本（日期） | 底层启动方式 | 是否注入自定义 entrypoint | 证据 |
| --- | --- | --- | --- | --- |
| **T3 Code** | v0.1.18（2026-12-26） | 仍用 `@anthropic-ai/claude-agent-sdk`（无头） | **是**：`CLAUDE_CODE_ENTRYPOINT: "t3-code"` | `apps/server/src/provider/Drivers/ClaudeHome.ts` L81；PR [#28410](https://github.com/pingdotgg/t3code/pull/28410)（2026-11-02 合） |
| **Orca** | v1.4.323（2026-12-25） | 聊天标签页走 `stream-json` + Claude Agent SDK | **是**：`ORCA_CLAUDE_CHAT_ENTRYPOINT = 'orca'`，`withOrcaClaudeChatEntrypoint()` | `src/shared/agent-launch/startup/claude-chat-entrypoint.ts`；PR [#40057](https://github.com/stablyai/orca/pull/40057) / [#40548](https://github.com/stablyai/orca/pull/40548) |
| **Paseo** | v0.22.4（2026-12-23） | Agent SDK | **否（改过又撤回）**：PR [#7976](https://github.com/getpaseo/paseo/pull/7976) 强设 `Paseo`，48 小时后 [#8164](https://github.com/getpaseo/paseo/pull/8164) 改为默认关闭的可选插件，并声明 Anthropic 未确认计量原因、未认可该绕过 | PR [#7976](https://github.com/getpaseo/paseo/pull/7976) / [#8164](https://github.com/getpaseo/paseo/pull/8164)（2026-10-29） |
| **Magpie**（与 Alma 同一作者 @yetone） | v0.1.7836（2026-12-27） | 真 PTY（200×50）驱动原生交互式 TUI | **否**：`internal/claudetui/tui.go` 主动清除 `CLAUDE_CODE_ENTRYPOINT` 等变量；文档写明「interactive Claude Code: nothing sets `CLAUDE_CODE_ENTRYPOINT`」 | commit `68fbccc2`（2026-12-14）、`docs/subsystems/claude-subscription-bridge.md` |
| **Alma**（与 Magpie 同一作者 @yetone） | v0.4.3128（2026-12-27） | 两条轨：Herdr 真终端接管（PTY）；ACP 轨由 `claude-agent-acp` 驱动（SDK/ACP） | **否**：`electron/tools/agentSpawnEnv.ts` 删除继承的 `CLAUDE_CODE_ENTRYPOINT`；`electron/acp-launch.ts` 将 `CLAUDECODE` / `CLAUDE_CODE_ENTRYPOINT` / `CLAUDE_CODE_SSE_PORT` 置空 | 仓库源码检索（`yetone/alma`） |
| **Nimbalyst** | v0.87.2（2026-12-22） | 两种模式：Claude Agent 模式走 Agent SDK；Claude Code CLI 模式走真终端 | **填了 `cli`**：Claude Agent 模式把入口默认设为 `cli`（2026-05-06 起）。实测 Claude Code 2.1.318～2.1.357 会把它改回 `sdk-cli` | `sdkOptionsBuilder.ts` L569、`ClaudeCodeCliProvider.ts`；commit `9ca396f1` |

T3 Code 的内置终端、Orca 的终端标签页不改标识，跑的是官方终端。

## 4. 改标识后，请求里写了什么

### 4.1 入口标识从哪来（事实）

Claude Code 每次请求模型时，系统提示词第一段会带一行计费信息：

```
x-anthropic-billing-header: cc_version=2.1.357; cc_entrypoint=cli; cch=…; cc_turn_origin=human;
```

其中 `cc_entrypoint` 取自环境变量 `CLAUDE_CODE_ENTRYPOINT`。官方终端为 `cli`，`claude -p` 为 `sdk-cli`，Agent SDK 默认为 `sdk-ts`。官方 SDK 的 `sdk.mjs` 内有一张约 27 项的入口名单，其中没有 `t3-code` 和 `orca`。

### 4.2 五处标识对照（事实，断网抓包）

| 位置 | 官方终端 | Agent SDK，标识改为 `t3-code` |
| --- | --- | --- |
| 入口标识 | `cc_entrypoint=cli` | `cc_entrypoint=t3-code` |
| 发起方 | `cc_turn_origin=human` | `cc_turn_origin=sdk` |
| 请求头 `User-Agent` | `claude-cli/2.1.357 (external, cli)` | `claude-cli/2.1.357 (external, t3-code, agent-sdk/0.3.358)` |
| 系统提示词第二段 | You are Claude Code, Anthropic's official CLI for Claude. | You are a Claude agent, built on Anthropic's Claude Agent SDK. |
| 遥测（单独上报） | `is_interactive: true` | `is_interactive: false`，`agent_sdk_version: 0.3.358` |

标识改为 `orca` 时，除名字外完全相同。也就是说，改的只有入口标识，其余四处仍然表明请求来自 Agent SDK。

Nimbalyst 的 Claude Agent 模式把入口填为 `cli`。我们测试的 Claude Code 2.1.318～2.1.357 都会在发送前把它改回 `sdk-cli`。

### 4.3 官方程序里的相关线索（事实，含义未知）

- 2.1.357 程序里有一段入口名校验文案，要求名称由小写字母、数字、下划线和连字符组成，且不能以 `sdk` 开头；另有遥测事件名 `entrypoint_not_listed`。
- 服务端会按入口名区别对待：[#29393](https://github.com/pingdotgg/t3code/issues/29393)（11-02 提交，至今开放）里，多名用户用同一把 API key 只改入口名做对照，`sdk-ts`、`sdk-cli`、`cli` 可用，`t3-code` 或任意名字报 “Credit balance is too low”，而账户里仍有随订阅赠送的 API 额度。
- 官方没有说明它们的用途。它们说明官方程序会区分名单内外的入口，不能证明官方会据此处罚。

## 5. 账号风险分析

### 5.1 官方规则怎么写（事实）

[消费者服务条款](https://www.anthropic.com/legal/consumer-terms) 中与此相关的内容：

- 除通过 API Key 或另获明确许可外，不得以机器人、脚本等自动化或非人工方式访问服务；
- 不得绕过其系统或保护措施（bypassing any of our systems or protective measures）；
- 如认为用户违反条款，可随时暂停或终止访问，无须事先通知。

官方帮助文档又写明，用订阅登录时 Agent SDK、`claude -p` 和第三方应用的使用计入订阅额度。据此，**通过 SDK 使用订阅本身是官方认可的用法**。

关于改标识：[#107106](https://github.com/anthropics/claude-code/issues/107106) 2026-11-04 直接询问是否允许，至今开放，没有官方答复。提问者转述，T3 Code 作者说过 Anthropic 曾非正式允许 T3 Code 这样做；[另一处引用](https://github.com/get-bb/bb/issues/6951)给出的出处是他的[视频 14:37](https://www.youtube.com/watch?v=y5TEATUDDfc&t=877s)，原话为 “semi-solid permission”。我们没有核对视频原声，也没有找到书面确认，也不清楚这是否适用于其他客户端。

### 5.2 我们的推断

1. 改标识的效果是让额度少扣约一半，而少扣的原因官方没有确认。如果加重计量是有意的，改标识就可能被看作绕过计量；如果是缺陷，则不构成问题。目前无法判断是哪一种。
2. 五处标识互相矛盾，使这类请求容易被识别。官方若调整规则，历史请求也能被追溯。
3. 后果由订阅账号承担，也就是用户，而不是客户端作者。

### 5.3 风险评级（推断）

| 使用方式 | 标识是否一致 | 5 小时额度 | 我们的评级 |
| --- | --- | --- | --- |
| 官方终端，或在客户端里运行官方终端 | 一致 | 1 倍 | 低 |
| Agent SDK，标识未改（Paseo、Alma 的 ACP 模式） | 一致 | 约 2 倍 | 低，但费额度 |
| Agent SDK，标识填成 `cli` 被改回（Nimbalyst 的 Claude Agent 模式） | 一致 | 约 2 倍 | 中 |
| Agent SDK，标识改成产品名（T3 Code、Orca 聊天页） | 不一致 | 约 1 倍 | 高 |

评级只反映标识是否一致，以及是否改动了与计量有关的字段，不代表封号概率。Magpie 用官方终端运行，标识一致，但它把订阅提供给其他工具使用，不适用上表。

## 6. 给用户的建议

**在现有客户端里换成官方终端。** 路径照 2026-12-27 公开源码里的界面文字写，没有逐个安装客户端点过：

| 客户端 | 从 | 换成 | 在哪换 |
| --- | --- | --- | --- |
| T3 Code | 聊天 | 内置终端 | 按 Cmd/Ctrl + J 打开终端，输入 `claude` |
| Orca | 聊天 Chat | CLI | 设置 → 聊天界面（Chat UI）→ 每个智能体的默认启动模式，Claude 选 CLI |
| Nimbalyst | Claude Agent | Claude Code CLI | Settings → Agent Providers → Claude Agent，打开 Enable Claude Code CLI（alpha 功能），新会话里选它 |
| Paseo | 新建智能体 | 终端 | 新建标签页 → 终端配置 → Claude Code |
| Alma | Claude Code (ACP) | Herdr | 侧栏顶部切到 Herdr → 新建工作区 → 启动选 Claude Code |


换完新开一个会话，再检查一次。在终端里运行下面这行，可以看到本机所有会话的入口：

```bash
grep -rhom1 '"entrypoint":"[^"]*"' ~/.claude/projects | sort | uniq -c | sort -rn
```

- `cli`：官方终端；
- `sdk-cli`、`sdk-ts`：Agent SDK 或 `claude -p`，额度消耗约 2 倍；
- `t3-code`、`orca` 等产品名：标识被客户端改过。

`claude-vscode`、`claude-desktop` 是官方自己的入口。

## 7. 给 ADE 作者的建议

1. **不要默认替用户改标识。** Paseo 的做法可以参考：默认不改，做成可选项，并写明官方未认可。
2. **在界面上写明当前模式的额度消耗**，让用户自己选。
3. **把官方终端作为订阅用户的默认模式**，在外层读取会话记录画成聊天界面。Magpie、Alma 的 Herdr 模式和 Orca 的终端标签页已经在用官方终端。
4. **发送消息走 Claude Code 的插件接口**，比模拟粘贴加回车可靠。Alma 的源码 `server-go/internal/herdr/submit.go` 写明后一种办法会丢回车。

我们把第 3、4 条整理成了一段提示词和一份参考代码，放在[仓库](https://github.com/byfandao/ade-costs-you-more)里。通过插件接口发送的消息，发起方会记为 `cc_turn_origin=system`，与键盘输入的 `human` 不同，我们没有改动它。

## 8. 局限

- 我们看不到 Anthropic 的服务端，不知道它如何计量、是否据此判断账号。
- 我们没有找到因改标识被封号的确证案例，「提高风险」是推断。
- 额度倍数来自第三方实测，不是我们测的，也不是官方费率。
- 「没有官方回复」指评论中没有带 Anthropic 成员标记的账号；不排除员工以个人账号发言，或在别处回应过。
- 各项目更新很快，本文只反映 2026-12-27 的版本。
- 作者自己也在做同类客户端，存在利益相关。文中结论都附了出处，欢迎复查。

## 9. 参考资料

- [anthropics/claude-code#97074](https://github.com/anthropics/claude-code/issues/97074)：SDK 与 `claude -p` 消耗 5 小时额度更快
- [anthropics/claude-code#107106](https://github.com/anthropics/claude-code/issues/107106)：询问是否允许设置入口标识
- [Use the Claude Agent SDK with your Claude plan](https://support.claude.com/en/articles/15036540)：官方帮助文档
- [Consumer Terms](https://www.anthropic.com/legal/consumer-terms)：官方消费者条款
- T3 Code：[#7338](https://github.com/pingdotgg/t3code/issues/7338)、[#24649](https://github.com/pingdotgg/t3code/issues/24649)、[#28410](https://github.com/pingdotgg/t3code/pull/28410)
- Orca：[#18560](https://github.com/stablyai/orca/pull/18560)、[#34297](https://github.com/stablyai/orca/issues/34297)、[#38224](https://github.com/stablyai/orca/issues/38224)、[#40057](https://github.com/stablyai/orca/pull/40057)
- Paseo：[#7974](https://github.com/getpaseo/paseo/issues/7974)、[#7976](https://github.com/getpaseo/paseo/pull/7976)、[#8164](https://github.com/getpaseo/paseo/pull/8164)
- Magpie：[#606](https://github.com/yetone/magpie/issues/606)、[#4022](https://github.com/yetone/magpie/issues/4022)
- Nimbalyst：提交 `9ca396f1`
- 抓包字段：[仓库 evidence 目录](https://github.com/byfandao/ade-costs-you-more/tree/main/evidence)

*作者：饭导（[@byfandao](https://x.com/byfandao)），[fandao.dev](https://fandao.dev)。发现错误请到仓库提 issue，我们会更正并注明。*
