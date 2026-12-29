"""把一条命令放进真终端里跑：键盘、画面、窗口大小原样透传，另开一条通道接气泡窗的中断键。

fd 3 收 JSON 行：{"key": "esc"}；fd 4 报 JSON 行：{"pid": n}、{"exit": code}。
"""
import fcntl
import json
import os
import pty
import select
import signal
import sys
import termios
import tty

FROM_BUBBLE, TO_BUBBLE = 3, 4
KEYS = {"esc": b"\x1b"}


def report(**event):
    try:
        os.write(TO_BUBBLE, (json.dumps(event) + "\n").encode())
    except OSError:
        pass


def window_size():
    return fcntl.ioctl(0, termios.TIOCGWINSZ, b"\0" * 8)


def spawn(cmd):
    size = window_size()
    pid, master = pty.fork()
    if pid:
        os.set_blocking(master, False)
        return pid, master
    fcntl.ioctl(0, termios.TIOCSWINSZ, size)
    for fd in (FROM_BUBBLE, TO_BUBBLE):
        os.close(fd)
    try:
        os.execvp(cmd[0], cmd)
    except OSError as error:
        os.write(2, f"cc-bubble: 启动不了 {cmd[0]}：{error.strerror}\r\n".encode())
        os._exit(127)


def write_all(fd, data):
    while data:
        data = data[os.write(fd, data):]


def relay(master):
    pending, partial, sources = b"", b"", [master, 0, FROM_BUBBLE]
    while True:
        ready, writable, _ = select.select(sources, [master] if pending else [], [])
        if master in ready:
            try:
                output = os.read(master, 65536)
            except BlockingIOError:
                output = None
            except OSError:
                return
            if output == b"":
                return
            if output:
                write_all(1, output)
        for fd in (0, FROM_BUBBLE):
            if fd not in ready:
                continue
            data = os.read(fd, 65536)
            if not data:
                sources.remove(fd)
            elif fd == 0:
                pending += data
            else:
                *lines, partial = (partial + data).split(b"\n")
                pending += b"".join(KEYS[json.loads(line)["key"]] for line in lines)
        if writable:
            pending = pending[os.write(master, pending):]


def main():
    before = termios.tcgetattr(0)
    pid, master = spawn(sys.argv[1:])
    report(pid=pid)
    signal.signal(signal.SIGWINCH, lambda *_: fcntl.ioctl(master, termios.TIOCSWINSZ, window_size()))
    for name in (signal.SIGTERM, signal.SIGHUP):
        signal.signal(name, lambda *_: os.kill(pid, signal.SIGHUP))
    tty.setraw(0)
    try:
        relay(master)
    finally:
        termios.tcsetattr(0, termios.TCSADRAIN, before)
    code = os.waitstatus_to_exitcode(os.waitpid(pid, 0)[1])
    code = 128 - code if code < 0 else code
    report(exit=code)
    sys.exit(code)


main()
