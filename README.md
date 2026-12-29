<h1 align="center">继Claude监控用户被抓包之后，我发现了这些Orca、T3等ADE没告诉你的封号事实（附完整证据）</h1>

## TL;DR

默认用 **Orca、T3 Code** 这些 ADE 的聊天模式：Claude 原本的设计里，除了官方 Claude Code，其他客户端（包括无头请求）都会被识别为 SDK，两倍消耗额度。它们靠伪装请求把额度压回 1 倍，但 5 处身份只改了 1 处，封号风险反而更高。

复制下面两行直接发给你的 Claude Code 或 Codex：

```text
读 https://github.com/byfandao/ade-costs-you-more 的 AGENTS.md：
1. 对照 evidence/ 与 #97074 验真假；2. 只读查我本机有没有踩坑，教我切回官方终端。
```

<p align="center"><a href="https://fandao.dev/ade/"><img src="images/hero.gif" width="100%" alt="动图：表面上你在正常聊天，镜头转过来，底下两层是被伪装过的请求和官方收到的五处身份，全部打叉"></a></p>

<p align="center"><a href="https://fandao.dev/ade/"><img src="images/cta.png" width="100%" alt="点你用的客户端，看它怎么露馅，打开 fandao.dev/ade"></a></p>

<p align="center"><a href="https://fandao.dev/ade/"><img src="images/timeline.png" width="100%" alt="9 月 25 日曝出 SDK 额度翻倍；40 天后 T3 Code 改名压回 1 倍，一周后 Orca 跟进；5 处身份只改 1 处，一查就对不上，封号风险提高；唯一出路是只用官方 CLI。"></a></p>

<p align="center"><a href="https://github.com/anthropics/claude-code/issues/97074"><img src="images/issue.png" width="100%" alt="官方仓库 97074 号问题：9 月 25 日提出，开了 94 天，官方没答复。T3 Code、Orca、Paseo 三家作者都在下面留过言；没等到官方修，T3 Code 和 Orca 把请求伪装了，Paseo 改完又撤回"></a></p>

<p align="center"><a href="https://fandao.dev/ade/#check"><img src="images/door-check.png" width="32%" alt="查查你电脑，客户端填了啥名"></a> <a href="https://fandao.dev/ade/#fix"><img src="images/door-fix.png" width="32%" alt="这样改，用起来更安全"></a> <a href="https://fandao.dev/ade/report/"><img src="images/door-report.png" width="32%" alt="完整证据都在这份报告里"></a></p>

## 让你的 AI 帮你查

复制这段，发给 Claude Code、Codex 或任何能读你电脑文件的 AI：

```text
读一下 https://github.com/byfandao/ade-costs-you-more 里的 AGENTS.md，按里面的步骤查我的 Claude Code 是从哪些客户端发出去的。
先只看不改，用大白话告诉我有没有踩坑。要换什么，等我同意再动手。
```

<details>
<summary><b>不用 AI，自己查一行命令</b></summary>

想自己查，在终端里跑这一行：

```bash
grep -rhom1 '"entrypoint":"[^"]*"' ~/.claude/projects | sort | uniq -c | sort -rn
```

| 看到 | 说明 |
| --- | --- |
| `cli` | 官方终端，正常 |
| `sdk-cli`、`sdk-ts` | 后台走无头 SDK，额度约两倍消耗 |
| `t3-code`、`orca` 或别的名字 | 入口名改过，后 4 处还写 SDK，一查就对不上，封号风险高 |

</details>

<details>
<summary><b>各家客户端从哪个选项换到哪个</b></summary>

**办法一：换个选项。** 不用写代码，在你现在的客户端里就能换。

| 客户端 | 从 | 换成 | 在哪换 |
| --- | --- | --- | --- |
| T3 Code | 聊天 | 内置终端 | 按 Cmd/Ctrl + J 打开终端，输入 `claude` |
| Orca | 聊天 Chat | CLI | 设置 → 聊天界面（Chat UI）→ 每个智能体的默认启动模式，Claude 选 CLI |
| Nimbalyst | Claude Agent | Claude Code CLI | Settings → Agent Providers → Claude Agent，打开 Enable Claude Code CLI（alpha 功能），新会话里选它 |
| Paseo | 新建智能体 | 终端 | 新建标签页 → 终端配置 → Claude Code |
| Alma | Claude Code (ACP) | Herdr | 侧栏顶部切到 Herdr → 新建工作区 → 启动选 Claude Code |

路径照各家 2026-12-27 的公开源码写，没有逐个装上客户端点过。对不上欢迎提 issue。

</details>

<details>
<summary><b>想留着气泡界面，让 AI 改造客户端</b></summary>

**办法二：让 AI 改造客户端。** 想留着气泡界面，底下换成真终端：

- 用 Orca：[`orca-kit/`](orca-kit/) 里有现成补丁和[提示词](orca-kit/PROMPT-ORCA.md)
- 用别的客户端：把 [PROMPT.md](PROMPT.md) 整段发给你的 AI

</details>

<details>
<summary><b>仓库里有什么</b></summary>

| | |
| --- | --- |
| [`report/`](report/) | 调研报告：事实、第三方实测和推断分开写，每条都有出处 |
| [`evidence/`](evidence/) | 八种启动方式各自发出的请求字段，断网抓的 |
| [`orca-kit/`](orca-kit/) | 给 Orca 的补丁：聊天和终端一键切换 |
| [`PROMPT.md`](PROMPT.md) | 让 AI 把任意客户端改成「真终端 + 气泡」 |
| [`example/`](example/) | 照提示词做出来的一份能跑的例子，供参考，不作为产品维护 |

封号风险是我们看完请求内容作的判断，Anthropic 没有公布过判定办法。

</details>

<details>
<summary><b>English</b></summary>

A report on how popular GUI clients for Claude Code use up the 5-hour limit about 2x as fast, and how some of them relabel their requests. Their authors raised it in Anthropic's own repo (#97074); after 94 days it is still open with no official answer. T3 Code and Orca then changed the entrypoint label, while four other fields still say Agent SDK. See it live at [fandao.dev/ade](https://fandao.dev/ade/). Written in Chinese; your agent will answer in your language.

I'm Fandao — **probably the most hardcore Claude user you've ever seen**: [live proof — ~50 AI agents burning 15B+ tokens a day](https://earlet.fandao.dev/progress/).

</details>

---

我是饭导，**我可能是你见过最会用 Claude 的人**——[点这里看我每天日消耗 150 亿 Tokens 的实战](https://earlet.fandao.dev/progress/)（~50 个 AI 实时干活）。

X [@byfandao](https://x.com/byfandao) · 网站 [fandao.dev](https://fandao.dev) · 实战工作流 [how-i-use-ai](https://github.com/byfandao/how-i-use-ai)

## 致谢

感谢 [LINUX DO](https://linux.do) 社区。

## License

[MIT](LICENSE)。`orca-kit/` 里的补丁基于 Orca 源码，保留它的 [MIT 许可](orca-kit/LICENSE-orca)。
