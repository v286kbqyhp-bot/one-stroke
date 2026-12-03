#!/bin/zsh
cd -- "${0:A:h}" || exit 1
if ! command -v python3 >/dev/null 2>&1; then
  print '未找到 Python 3。请安装 Python 3 后再次双击。'
  read -r '?按回车关闭…'
  exit 1
fi
python3 scripts/launch_editor.py "$@"
result=$?
if (( result != 0 )); then
  read -r '?按回车关闭…'
fi
exit $result
