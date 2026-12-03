from pathlib import Path
import re

project = Path('/Users/a488/Documents/ChatGPT/4h极限一笔画小游戏')
source = project / 'public/editor'
output = Path('/Users/a488/Documents/Codex/2026-11-10/w/outputs/一笔画关卡编辑器.html')
html = (source / 'index.html').read_text()
css = (source / 'editor.css').read_text()
engine = re.sub(r'^export ', '', (source / 'engine.mjs').read_text(), flags=re.M)
swipe = re.sub(r'^export ', '', (source / 'swipe.mjs').read_text(), flags=re.M)
storage = re.sub(r'^export ', '', (source / 'storage.mjs').read_text(), flags=re.M)
app = re.sub(r'^import .*?;\n', '', (source / 'editor.mjs').read_text(), flags=re.M)
html = re.sub(r'<link rel="stylesheet" href="editor\.css\?v=[^"]+">', lambda _: '<style>\n' + css + '\n</style>', html)
html = re.sub(r'<script type="module" src="editor\.mjs\?v=[^"]+"></script>', lambda _: '<script type="module">\n' + engine + '\n' + swipe + '\n' + storage + '\n' + app + '\n</script>', html)
assert '<script type="module" src=' not in html
assert 'href="editor.css' not in html
assert not re.search(r'^import ', engine + app, flags=re.M)
output.parent.mkdir(parents=True, exist_ok=True)
output.write_text(html)
print(output)
print(f'{output.stat().st_size:,} bytes; no external JavaScript, styles, fonts or assets')
