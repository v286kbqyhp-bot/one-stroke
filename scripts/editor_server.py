#!/usr/bin/env python3
"""Local editor + transactional SQLite storage; Python standard library only."""
import argparse
import json
import sqlite3
import uuid
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]


class Conflict(Exception):
    pass


def validate(snapshot):
    if not isinstance(snapshot, dict) or snapshot.get('version') != 2:
        raise ValueError('存档版本无效。')
    library = snapshot.get('library')
    if not isinstance(library, list) or len(library) > 1000:
        raise ValueError('关卡列表无效。')
    ids = set()
    for record in library:
        if not isinstance(record, dict) or not isinstance(record.get('id'), str) or not record['id'] or record['id'] in ids:
            raise ValueError('关卡 ID 无效或重复。')
        ids.add(record['id'])
        if not isinstance(record.get('level'), dict):
            raise ValueError('关卡内容无效。')
    if not isinstance(snapshot.get('draft'), dict) or not isinstance(snapshot['draft'].get('level'), dict):
        raise ValueError('草稿无效。')
    if not isinstance(snapshot.get('deleted', []), list):
        raise ValueError('删除恢复记录无效。')


class Database:
    def __init__(self, path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as db:
            db.execute('PRAGMA journal_mode=WAL')
            db.execute('CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, metadata TEXT NOT NULL)')
            db.execute('CREATE TABLE IF NOT EXISTS levels (id TEXT PRIMARY KEY, position INTEGER NOT NULL UNIQUE, definition TEXT NOT NULL)')
            db.execute('CREATE TABLE IF NOT EXISTS identity (id TEXT NOT NULL)')
            if not db.execute('SELECT id FROM identity').fetchone():
                db.execute('INSERT INTO identity VALUES (?)', (uuid.uuid4().hex,))

    @contextmanager
    def connect(self):
        db = sqlite3.connect(self.path, timeout=10)
        try:
            db.execute('PRAGMA synchronous=FULL')
            with db:
                yield db
        finally:
            db.close()

    def read(self, db=None):
        if db is None:
            with self.connect() as connection:
                connection.execute('BEGIN')
                return self.read(connection)
        identity = db.execute('SELECT id FROM identity').fetchone()[0]
        row = db.execute('SELECT revision, metadata FROM workspace WHERE id=1').fetchone()
        if row is None:
            return dict(databaseId=identity, revision=0, snapshot=None)
        snapshot = json.loads(row[1])
        snapshot['library'] = [dict(id=r[0], level=json.loads(r[1])) for r in db.execute('SELECT id, definition FROM levels ORDER BY position')]
        return dict(databaseId=identity, revision=row[0], snapshot=snapshot)

    def write(self, snapshot, revision=None, database_id=None, bootstrap=False):
        validate(snapshot)
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            current = self.read(db)
            if bootstrap and current['snapshot'] is not None:
                return current
            if not bootstrap and (revision != current['revision'] or database_id != current['databaseId']):
                raise Conflict('另一个编辑器窗口已经保存。请先导出当前草稿，再刷新读取最新关卡。')
            metadata = {k: v for k, v in snapshot.items() if k != 'library'}
            next_revision = current['revision'] + 1
            db.execute('DELETE FROM levels')
            db.executemany('INSERT INTO levels VALUES (?, ?, ?)', [(r['id'], i, json.dumps(r['level'], ensure_ascii=False)) for i, r in enumerate(snapshot['library'])])
            db.execute('INSERT OR REPLACE INTO workspace VALUES (1, ?, ?)', (next_revision, json.dumps(metadata, ensure_ascii=False)))
            return dict(databaseId=current['databaseId'], revision=next_revision, snapshot=snapshot)


def seed_snapshot():
    # Only used when BOTH the database and this browser have no editor state.
    candidates = []
    for path in (ROOT / 'work').glob('final-levels-1-*.json'):
        if path.stem.removeprefix('final-levels-1-').isdigit():
            candidates.append(path)
    for path in sorted(candidates, key=lambda p: (int(p.stem.rsplit('-', 1)[1]), p.stat().st_mtime), reverse=True):
        try:
            pack = json.loads(path.read_text())
            if len(pack['levelIds']) != len(pack['levels']):
                continue
            library = [dict(id=i, level=l) for i, l in zip(pack['levelIds'], pack['levels'])]
            draft = pack.get('draft') or dict(id=library[0]['id'], level=library[0]['level'])
            snapshot = dict(version=2, revisitDefaultsVersion=1, library=library, draft=dict(id=draft.get('id'), level=draft['level']), deleted=[])
            validate(snapshot)
            return snapshot
        except (ValueError, KeyError, IndexError, TypeError):
            continue
    return None


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        super().end_headers()

    def reply(self, code, payload):
        raw = json.dumps(payload, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        path = urlsplit(self.path).path
        try:
            if path == '/api/editor/health':
                return self.reply(200, dict(service='one-line-editor', protocol=1))
            if path == '/api/editor/state':
                return self.reply(200, self.server.database.read())
            if path == '/api/editor/seed':
                return self.reply(200, dict(snapshot=seed_snapshot()))
        except (sqlite3.Error, OSError):
            return self.reply(500, dict(error='无法读取本地数据库，请检查磁盘空间与目录权限。'))
        if path.startswith('/api/'):
            return self.reply(404, dict(error='接口不存在。'))
        return super().do_GET()

    def do_POST(self):
        origin = self.headers.get('Origin')
        allowed = {f'http://127.0.0.1:{self.server.server_port}', f'http://localhost:{self.server.server_port}'}
        if (origin and origin not in allowed) or self.headers.get('Host') not in {urlsplit(o).netloc for o in allowed}:
            return self.reply(403, dict(error='仅允许本地编辑器保存。'))
        if self.headers.get_content_type() != 'application/json':
            return self.reply(415, dict(error='需要 JSON 存档。'))
        path = urlsplit(self.path).path
        if path not in ('/api/editor/state', '/api/editor/bootstrap'):
            return self.reply(404, dict(error='接口不存在。'))
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= 8 * 1024 * 1024:
                raise ValueError('存档大小无效。')
            data = json.loads(self.rfile.read(length))
            result = self.server.database.write(data['snapshot'], data.get('revision'), data.get('databaseId'), bootstrap=path.endswith('/bootstrap'))
            return self.reply(200, result)
        except Conflict as error:
            return self.reply(409, dict(error=str(error)))
        except (ValueError, KeyError, TypeError) as error:
            return self.reply(400, dict(error=str(error)))
        except (sqlite3.Error, OSError):
            return self.reply(500, dict(error='数据库保存失败，当前页面内容仍保留，请重试或导出 JSON。'))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=4173)
    parser.add_argument('--database', type=Path, default=ROOT / '.local-editor' / 'levels.sqlite3')
    args = parser.parse_args()
    server = ThreadingHTTPServer(('127.0.0.1', args.port), partial(Handler, directory=str(ROOT / 'public')))
    server.daemon_threads = True
    server.database = Database(args.database)
    print(f'关卡编辑器：http://127.0.0.1:{server.server_port}/editor/\n数据库：{args.database}', flush=True)
    server.serve_forever()


if __name__ == '__main__':
    main()
