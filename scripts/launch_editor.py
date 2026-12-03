#!/usr/bin/env python3
"""Start a detached editor server once, wait until ready, then open the editor."""
import json
import os
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
URL = 'http://127.0.0.1:4173'
HTTP = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def ready():
    try:
        with HTTP.open(URL + '/api/editor/health', timeout=1) as response:
            data = json.load(response)
            return data.get('service') == 'one-line-editor' and data.get('protocol') == 1
    except (OSError, ValueError, urllib.error.URLError):
        return False


def main():
    if not ready():
        with socket.socket() as sock:
            if sock.connect_ex(('127.0.0.1', 4173)) == 0:
                raise RuntimeError('4173 端口正被旧服务或其他程序占用。请关闭该服务后再双击启动。')
        data_dir = ROOT / '.local-editor'
        data_dir.mkdir(exist_ok=True)
        with (data_dir / 'server.log').open('ab') as log:
            process = subprocess.Popen([sys.executable, str(ROOT / 'scripts/editor_server.py')], cwd=ROOT, stdin=subprocess.DEVNULL, stdout=log, stderr=log, start_new_session=True, close_fds=True)
        (data_dir / 'server.pid').write_text(str(process.pid))
        for _ in range(80):
            if ready():
                break
            if process.poll() is not None:
                raise RuntimeError('服务启动失败，请查看 .local-editor/server.log。')
            time.sleep(0.1)
        else:
            raise RuntimeError('启动超时，请查看 .local-editor/server.log。')
    if '--no-open' not in sys.argv:
        subprocess.run(['/usr/bin/open', URL + '/editor/'], check=True)
    print('关卡编辑器已就绪：' + URL + '/editor/')
    print('关卡数据库：' + str(ROOT / '.local-editor/levels.sqlite3'))
    print('现在可以关闭这个终端窗口，下次双击同一个启动文件即可。')


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print('启动失败：' + str(error), file=sys.stderr)
        sys.exit(1)
