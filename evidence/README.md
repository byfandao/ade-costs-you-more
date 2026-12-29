# 八种启动方式，各自往 Anthropic 发了什么

2026-12-27 断网抓取：Claude Code 2.1.357，官方 Agent SDK 0.3.358。把 `api.anthropic.com` 指到本机的假接口，用假密钥，跑真的 Claude Code。

T3 Code、Orca、Nimbalyst、Paseo、Alma 的启动方式照它们当天的公开源码写，没有逐个安装它们的客户端。

| 启动方式 | `cc_entrypoint` | `cc_turn_origin` | `User-Agent` | 自我介绍 | `is_interactive` |
| --- | --- | --- | --- | --- | --- |
| 官方终端，键盘打字 | `cli` | `human` | `claude-cli/2.1.357 (external, cli)` | Claude Code CLI | `true` |
| 官方终端，程序模拟粘贴再回车 | `cli` | `human` | `claude-cli/2.1.357 (external, cli)` | Claude Code CLI | `true` |
| 官方终端，经官方插件接口提交 | `cli` | `system` | `claude-cli/2.1.357 (external, cli)` | Claude Code CLI | `true` |
| T3 Code 的写法 | `t3-code` | `sdk` | `claude-cli/2.1.357 (external, t3-code, agent-sdk/0.3.358)` | Claude Agent SDK | `false` |
| Orca 聊天页的写法 | `orca` | `sdk` | `claude-cli/2.1.357 (external, orca, agent-sdk/0.3.358)` | Claude Agent SDK | `false` |
| Nimbalyst 的 Claude Agent 模式（自己填 cli，被改回） | `sdk-cli` | `sdk` | `claude-cli/2.1.357 (external, sdk-cli, agent-sdk/0.3.358)` | Claude Agent SDK | `false` |
| Paseo 的默认设置 | `sdk-ts` | `sdk` | `claude-cli/2.1.357 (external, sdk-ts, agent-sdk/0.3.358)` | Claude Agent SDK | `false` |
| Alma 的 ACP 模式 | `sdk-ts` | `sdk` | `claude-cli/2.1.357 (external, sdk-ts, agent-sdk/0.3.358)` | Claude Agent SDK | `false` |

完整字段在 [captures.json](captures.json)。

- 前两项在系统提示词第一段的 `x-anthropic-billing-header` 里，自我介绍在第二段。
- `is_interactive` 在单独上报的遥测里，不在对话请求里。
- 设了自定义 `ANTHROPIC_BASE_URL` 时，抓到的字段会少几项，跟直连官方不一样。
