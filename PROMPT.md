把我的客户端改成「真终端 + 气泡」：Claude Code 原样跑在真终端里，界面把同一场会话画成气泡。先读现有代码，找出现在怎么启动 Claude Code、怎么显示对话，再动手改。

## 启动
1. 用 PTY 启动用户自己装好的 `claude`，参数原样传。Agent SDK、ACP、`claude -p`、`--input-format stream-json` 都换掉。
2. 启动前从子进程环境里删掉 `CLAUDE_CODE_ENTRYPOINT` 和 `CLAUDECODE`，让 Claude Code 自己填。请求头、账单头、遥测一律不碰。
3. 键盘输入、窗口大小、Ctrl+C、退出码原样透传。

## 认会话
4. Claude Code 启动后会登记自己：`$CLAUDE_CONFIG_DIR`（默认 `~/.claude`）下的 `sessions/<进程号>.json`，里面有 `sessionId`、`cwd`、`entrypoint`、`status`（busy、idle、waiting）。按自己启动的进程和它的子进程去找，别拿最新修改的文件猜。
5. `/clear` 之后会话号会变。持续读这个文件，变了就跟到新会话。

## 画气泡
6. 只读 `projects/*/<sessionId>.jsonl`。记住读到第几个字节，每次只读新增的；最后一行没写完就留到下次。
7. 显示用户的话、Claude 的回答（按 Markdown 排版）、工具调用（名称、对象、结果，点开看详情，改文件的显示增删行）。跳过 `isMeta`、`isSidechain` 的行和 `<system-reminder>` 这类系统插入的内容。
8. 会话内容先转义再显示，里面的 HTML 只当文字。

## 从气泡里说话
9. 用 Claude Code 自己的插件接口提交，不模拟打字。模拟粘贴再按回车的老办法，回车会丢，消息会卡在输入框里。做法：气泡把每句话写成一个文件（先写临时名，再改名）；插件每 50 毫秒看一次这个目录，取走文件，调用 `$.prompt.submit({ text, asUser: true })`。参考实现里的 `example/plugin/`。
10. 用环境变量 `CLAUDE_CODE_PLUGIN_DIRS` 加载插件，不改 `claude` 的启动参数。插件在 `session.start` 里写一个就绪标记；没看到标记就不让发，提示用户更新 Claude Code。
11. 这样送出的话，请求里会记成 `cc_turn_origin=system`。照实留着，不要想办法改成 `human`。
12. `status` 是 `waiting` 时，终端里开着选择框。这时不送字，提示用户先去终端选。

## 切换
13. 放一个「气泡 / 终端」切换。两边是同一个进程、同一场会话，切换时不重启，输入框里没发的字也留着。

## 改完这样验收
- 在客户端里让 Claude 运行 `echo "$CLAUDE_CODE_ENTRYPOINT"`，结果是 `cli`。
- 气泡里说一句，终端里说一句，两边都能看到这两句。
- 终端弹出确认框时，气泡里发不出字。
- 关掉气泡，终端里的会话照常继续。

参考实现：https://fandao.dev/ade/ade-costs-you-more.zip ，看里面的 `example/`
