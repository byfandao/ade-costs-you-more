把下面整段复制给你的 AI，在 Orca 源码目录里运行。还没有源码也行，它会自己取。

```text
把我的 Orca 改成：Claude Code 跑在真终端里，右上角能在「聊天」和「终端」之间切换，两边是同一个进程、同一场会话。

## 准备
1. 确认当前目录是 Orca 源码（package.json 的 name 是 orca，或 git 远端是 stablyai/orca），记下版本号。没有源码就取：git clone --branch v1.4.324 --depth 1 https://github.com/stablyai/orca.git
2. 工作区有未提交的改动时先停下来告诉我，不要覆盖，不要 stash。改动放在新分支上。
3. 取起步包，放在 Orca 目录外面：下载 https://fandao.dev/ade/ade-costs-you-more.zip 解压。只用里面的 orca-kit/，先读完 orca-kit/README.md。

## 应用
4. 先跑 git apply --check <起步包>/orca-kit/orca-v1.4.324-chat-terminal-switch.patch，通过了再 git apply。
5. 打不上就试 git apply --3way。仍有冲突，按 README「版本不同，补丁打不上时」一节手工移植。动手前先搜 canToggleNativeChat、handleToggleNativeChat、NativeChatComposerPane，用当前版本已有的代码接上，不要另写一套气泡。搜不到 canToggleNativeChat 就停下来告诉我。
6. 不要改 CLAUDE_CODE_ENTRYPOINT，不要改 withOrcaClaudeChatEntrypoint，不要把终端会话换成 Agent SDK、claude -p 或 stream-json，不要新增依赖。

## 检查
7. pnpm install，然后 pnpm tc，类型检查要 0 错误。
8. pnpm test src/shared/native-chat/input/native-chat-terminal-prompt-hold.test.ts src/main/native-chat/claude-terminal-choice.test.ts，要全部通过。
9. 失败就找原因修代码，不要删测试，不要放宽断言。

## 验收
10. pnpm dev 启动。在 Settings → Chat UI 把 Claude 的打开方式选成 CLI，新开一个 Claude 标签页。
11. 逐条核对。你操作不了界面的，列出步骤让我来点，不要写成通过：
    - 终端里说一句，切到聊天再说一句，两边都能看到这两句。
    - 在聊天里让 Claude 运行 echo "$CLAUDE_CODE_ENTRYPOINT"，结果是 cli。
    - 让 Claude 运行一条需要批准的命令，折起确认卡后发一句话：发不出去，命令没有执行，字还在输入框里。
    - 在终端打开 /model，切到聊天发一句话：发不出去，模型没变。
    - 来回切换几次，~/.claude/sessions/ 里这场会话的进程号和 sessionId 不变。

## 汇报
12. 告诉我：Orca 版本，补丁是直接打上的还是手工移植的，改了哪些文件，类型检查和测试的结果，验收每一条是通过、失败还是没验。
```
