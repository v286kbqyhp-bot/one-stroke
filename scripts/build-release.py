from pathlib import Path
import shutil
root=Path(__file__).resolve().parent.parent
source=root/'public';target=root/'dist'
if target.exists():shutil.rmtree(target)
target.mkdir()
for name in ['index.html','style.css','wallpaper.svg','app.js','game.mjs','burn-wave.mjs','missing-eye-edges.mjs','dungeon-art.mjs','iris-transition.mjs','shadow-link-motion.mjs','game-icons.mjs','drag-intent.mjs','eye-peek.mjs','elastic-geometry.mjs','settlement.mjs','crt.mjs','audio.mjs','route-judge.mjs','levels.json','editor/engine.mjs','editor/swipe.mjs','previews/shadow-geometry.mjs']:
    dst=target/name;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(source/name,dst)
shutil.copytree(source/'assets',target/'assets')
(target/'assets/fonts/rubik-spray-paint.ttf').unlink(missing_ok=True)
print('Release files:',sum(p.is_file() for p in target.rglob('*')))
