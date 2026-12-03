# 本地编辑器数据备份

备份日期：2026-12-03（Asia/Shanghai）。

恢复时，将此目录的 `levels.sqlite3` 复制到项目根目录的 `.local-editor/levels.sqlite3`；`storage-qa.sqlite3` 是测试数据库。数据库均通过 SQLite backup API 复制并通过 integrity_check。

`vector-tools-requirements.txt` 记录原本地 Python 工具环境的包版本。账号缓存、服务日志、进程 PID、Python 缓存和可重建虚拟环境不进入 Git。
