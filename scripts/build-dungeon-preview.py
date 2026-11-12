from pathlib import Path
import random
random.seed(38)
p=Path('public/previews');p.mkdir(exist_ok=True)
s=['''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 840" role="img" aria-labelledby="title"><title id="title">地牢：方砖与落地高蜡烛台</title><defs>
<radialGradient id="light" cx="50%" cy="12%" r="85%"><stop stop-color="#fcb84c" stop-opacity=".5"/><stop offset=".32" stop-color="#c18435" stop-opacity=".15"/><stop offset="1" stop-color="#111c26" stop-opacity="0"/></radialGradient>
<linearGradient id="metal"><stop stop-color="#302c24"/><stop offset=".35" stop-color="#8e7950"/><stop offset=".52" stop-color="#b7a06b"/><stop offset=".68" stop-color="#66583b"/><stop offset="1" stop-color="#242820"/></linearGradient>
<linearGradient id="wax"><stop stop-color="#9a7541"/><stop offset=".45" stop-color="#e2bc76"/><stop offset="1" stop-color="#b58c4c"/></linearGradient>
<radialGradient id="flameGlow"><stop stop-color="#ffcf70" stop-opacity=".4"/><stop offset="1" stop-color="#ffa52b" stop-opacity="0"/></radialGradient>
<linearGradient id="vignette" x2="0" y2="1"><stop stop-color="#02060a" stop-opacity="0"/><stop offset="1" stop-color="#02060a" stop-opacity=".35"/></linearGradient>
</defs><path d="M0 0H420V840H0Z" fill="#060d12"/>''']
# All stone surfaces use real vector fragments rather than embedded bitmap textures.
def stone(x,y,w,h,wall=False):
 base=random.choice(['#34414a','#37434b','#303d46','#39454c']) if not wall else random.choice(['#4b5354','#424d50','#535956'])
 s.append(f'<g transform="translate({x} {y})"><rect width="{w}" height="{h}" rx="2" fill="{base}"/><path d="M2 {h-2}V2H{w-2}" fill="none" stroke="#77807a" stroke-opacity=".16" stroke-width=".7"/><path d="M2 {h-1}H{w-1}V3" fill="none" stroke="#0c171e" stroke-width="1"/>')
 # Broad, quiet mineral planes with occasional edge wear, not scattered dots.
 for i in range(4 if not wall else 3):
  xx=random.uniform(4,w*.45);yy=random.uniform(4,h*.55)
  a=min(random.uniform(w*.25,w*.55),w-xx-3);b=min(random.uniform(h*.13,h*.3),h-yy-3)
  s.append(f'<path d="M{xx:.1f} {yy:.1f}l{a*.4:.1f} -2 {a*.6:.1f} 3 -2 {b*.65:.1f} -{a*.4:.1f} {b*.35:.1f} -{a*.6:.1f} -2Z" fill="{random.choice(["#8c8e82","#101f2a","#62717a"])}" opacity="{random.uniform(.035,.09):.3f}"/>')
 if not wall and random.random()<.24:
  xx=random.uniform(10,w-12)
  s.append(f'<path d="M{xx:.1f} 1l-2 5 3 4 -1 4" fill="none" stroke="#182630" stroke-width=".65" opacity=".65"/>')
 if random.random()<.35:
  xx=random.uniform(5,w-9)
  s.append(f'<path d="M{xx:.1f} 0l4 1-2 2-4-1Z" fill="#889087" opacity=".25"/>')
 s.append('</g>')
for row in range(14):
 for col in range(7):stone(24+col*54,38+row*54,47,47)
# wall internal faces and coursed top surfaces
s.append('<path d="M18 26H402L396 38H24Z" fill="#202b31"/><path d="M18 26L24 38V794L16 808Z" fill="#1a262e"/><path d="M402 26L396 38V794L405 808Z" fill="#141e26"/>')
for row in range(15):
 stone(1,1+row*55,17,52,True);stone(403,1+row*55,16,52,True)
for col in range(7):stone(20+col*55,1,52,25,True);stone(20+col*55,807,52,31,True)
s.append('<path d="M18 794H403V807H18Z" fill="#1b252c"/><rect x="20" y="28" width="381" height="777" fill="url(#light)"/>')
s.append('''<rect x="18" y="28" width="385" height="775" fill="url(#vignette)"/>
<!-- Tall floor candlestick: base is on tile, shaft rises to cup and wax. -->

<ellipse cx="210" cy="174" rx="27" ry="11" fill="#050d12" opacity=".7"/>
<path d="M186 172Q210 155 234 172L230 180Q210 188 190 180Z" fill="url(#metal)" stroke="#242c29" stroke-width="1.5"/>
<ellipse cx="210" cy="171" rx="24" ry="8" fill="#6a6047"/><ellipse cx="210" cy="170" rx="17" ry="5" fill="#3d4034"/>
<path d="M197 169L205 154V112H215V154L223 169Q210 177 197 169Z" fill="url(#metal)"/>
<ellipse cx="210" cy="132" rx="8" ry="4" fill="#8b7950"/><path d="M205 133V111H215V133" fill="url(#metal)"/>
<path d="M188 102Q210 112 232 102L226 113Q210 120 194 113Z" fill="url(#metal)"/>
<ellipse cx="210" cy="102" rx="22" ry="6" fill="#a18a5b"/><ellipse cx="210" cy="101" rx="17" ry="4" fill="#66583c"/>
<path d="M203 101V75Q210 71 217 75V101Q210 105 203 101Z" fill="url(#wax)"/><ellipse cx="210" cy="75" rx="7" ry="3" fill="#f2d49a"/>
<path d="M204 78V87Q206 91 207 86V79M215 78V94" fill="none" stroke="#e6c78a" stroke-width="2" stroke-linecap="round"/>
<circle cx="210" cy="64" r="53" fill="url(#flameGlow)"/>
<path d="M210 75C199 67 208 59 212 47C209 59 224 67 210 75Z" fill="#ffb632"/><path d="M210 73C205 68 210 64 211 59Q218 69 210 73Z" fill="#fff3c4"/>
</svg>''')
(p/'dungeon-floor.svg').write_text(''.join(s))
(p/'dungeon-floor.html').write_text('''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>地牢 SVG 场景预览</title><style>*{box-sizing:border-box}body{margin:0;background:#060b0f;min-height:100dvh;display:grid;place-items:center}img{display:block;width:min(100vw,50dvh);height:auto;max-height:100dvh}</style><img src="dungeon-floor.svg" alt="方砖与宽砖缝构成的地牢，四周有墙，上方摆着带长杆底座的高蜡烛台"></html>''')
print('SVG scene written', (p/'dungeon-floor.svg').stat().st_size)
