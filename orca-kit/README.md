# Orca 起步包

给用开源 [Orca](https://github.com/stablyai/orca) 的人：Claude 跑在真终端里，右上角多一个「聊天 / 终端」切换。两边是同一个进程、同一场会话。

懒得看就把 [PROMPT-ORCA.md](PROMPT-ORCA.md) 整段复制给你的 AI。

## 适用版本

Orca `v1.4.324`（提交 `d785a30f15`）。其他版本多半要手工移植，见下文。

## Orca 自带的，和这里补的

Orca 的终端标签页本来就能看成聊天：右键「Continue in Chat」，或按快捷键。读转录、画气泡、把话送进终端，都是它自己的代码。补丁只补三处：

1. **看得见的切换**：Claude 在终端里跑起来后，右上角出现「聊天 / 终端」。原来进聊天只能靠右键或快捷键。
2. **有确认框时不送字**：原版把确认卡折起来再发一句话，那个回车会替你按下「Yes」，命令直接执行。现在会拦下，字留在输入框里，并提示去终端选。
3. **`/model` 这类选单也拦**：Orca 的 hook 不报这种选单，所以另外读 Claude Code 自己写的 `sessions/<进程号>.json`，`status` 是 `waiting` 就不送。

不改 `CLAUDE_CODE_ENTRYPOINT`，不走 Agent SDK，不加依赖，界面文字用 Orca 已有的多语言词条。

## 文件

| 文件 | 用途 |
| --- | --- |
| `orca-v1.4.324-chat-terminal-switch.patch` | 补丁：17 个文件，+340 / -32，含 7 条测试 |
| `PROMPT-ORCA.md` | 给 AI 的提示词 |
| `LICENSE-orca` | Orca 的 MIT 许可证。补丁基于 Orca 源码，再分发时保留 |

## 应用

```sh
git clone --branch v1.4.324 --depth 1 https://github.com/stablyai/orca.git
cd orca
git apply --check /path/to/orca-v1.4.324-chat-terminal-switch.patch
git apply /path/to/orca-v1.4.324-chat-terminal-switch.patch
pnpm install
pnpm tc
pnpm test src/shared/native-chat/input/native-chat-terminal-prompt-hold.test.ts src/main/native-chat/claude-terminal-choice.test.ts
pnpm dev
```

然后到 Settings → Chat UI，把 Claude 的打开方式选成「CLI」。**这一步不能省**：选「Chat」时，Orca 新建的聊天走的是 Agent SDK，底下没有终端，也不会有这个切换。

## 验收

- 终端里说一句，切到聊天说一句，两边都看得到这两句。
- 在聊天里让 Claude 运行 `echo "$CLAUDE_CODE_ENTRYPOINT"`，结果是 `cli`。
- 让 Claude 跑一条要批准的命令，把确认卡折起来再发一句话：发不出去，命令没有执行，字还在。
- 终端里打开 `/model`，切到聊天发一句话：发不出去，模型没变。
- 来回切换，`~/.claude/sessions/` 里这场会话的进程号和 `sessionId` 不变。

## 版本不同，补丁打不上时

先试 `git apply --3way`。还不行就照补丁内容手工移植，按这个顺序：

1. `terminal-pane/titles/PaneChatTerminalSwitch.tsx` 是新文件，直接放进去。在 `TerminalPaneHeaderOverlay.tsx` 里用它换掉「Show terminal」图标。能不能切用现成的 `canToggleChatForLeaf`，切换用现成的 `handleToggleNativeChat`。
2. `src/main/native-chat/claude-terminal-choice.ts` 是新文件。加一条 IPC `nativeChat:claudeTerminalChoiceOpen`：频道清单、主进程处理、preload 桥和类型，共四处。
3. `use-claude-terminal-choice-open.ts` 和 `native-chat-terminal-prompt-hold.ts` 是新文件。在 `NativeChatResolvedView.tsx` 里算出 `terminalPromptOpen`，传给输入框。
4. `NativeChatComposerPane.tsx`：`terminalPromptOpen` 为真时，发消息和发命令拿不到目标终端，Esc 也不送。只拦这一处，别去改底层的写入函数。

如果那个版本里找不到 `canToggleNativeChat`，说明它还没有终端聊天视图，这个包不适用，改用仓库根目录的 `PROMPT.md`。

## 已知没做的

- 聊天视图靠 Orca 的 Agent status hooks 认会话。在设置里关掉它，聊天页就认不出会话。
- 远程主机，以及 Windows 上跑在 WSL 里的 Claude，读不到会话文件，退回 hook 判断：确认框照样拦，`/model` 这类选单拦不住。
- 拦截只对 Claude 生效，其他 Agent 保持 Orca 原样。
- 会话状态每半秒读一次，选单弹出后的半秒内有可能漏拦。
- 能切换的窗格上，标题栏不再放「Resume in New Chat」。那个按钮会另开一场走 SDK 的聊天，标签页菜单里还有。
- 只在 Linux 上用真应用走过，macOS 和 Windows 没试过。
