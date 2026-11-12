from pathlib import Path
import random,math,json
out=Path('public/assets/shadow-blocks')
items=[]
# Same irregular compact silhouette language as approved option C.
for i in range(18):
 r=random.Random(710+i*47);n=r.choice([17,19,21]);pts=[]
 wide=[1,.87,1.12][i%3];tall=[1.06,.88,1][i//3%3]
 for j in range(n):
  a=math.tau*j/n;radius=r.uniform(27,35)
  if j==(i*3)%n:radius-=8
  x=48+math.cos(a)*radius*wide;y=48+math.sin(a)*radius*tall
  pts.append((round(x,2),round(y,2)))
 path='M'+'L'.join(f'{x} {y}' for x,y in pts)+'Z'
 # Coarse dark-on-dark internal planes, bounded by the same silhouette.
 planes=[]
 for j in range(3):
  a=pts[(j*5+i)%n];b=pts[(j*5+i+3)%n]
  planes.append(f'<path d="M{a[0]} {a[1]}L{b[0]} {b[1]}L{r.uniform(34,61):.2f} {r.uniform(33,64):.2f}Z" fill="{["#14202a","#0c151e","#111b25"][j]}" opacity=".65"/>')
 name=f'shadow-block-{i+1:02d}.svg'
 svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" role="img" aria-label="暗影块 {i+1:02d}"><defs><clipPath id="shape"><path d="{path}"/></clipPath></defs><path d="{path}" fill="#080c12" stroke="#81939e" stroke-opacity=".75" stroke-width="1.2" stroke-linejoin="round"/><g clip-path="url(#shape)">{''.join(planes)}</g></svg>'''
 (out/name).write_text(svg)
 items.append({'id':f'shadow-block-{i+1:02d}','src':name,'viewBox':[0,0,96,96],'anchor':[48,48],'background':'transparent','role':'visual-only'})
(out/'manifest.json').write_text(json.dumps({'version':1,'source':'User-selected blocker C; authored SVG variants','items':items},ensure_ascii=False,indent=2))
cards=''.join(f'<figure><div class="sample"><span class="route"></span><img src="../assets/shadow-blocks/{x["src"]}" alt="暗影块 {i+1:02d}"></div><figcaption>{i+1:02d}</figcaption></figure>' for i,x in enumerate(items))
Path('public/previews/shadow-blocks.html').write_text('''<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>暗影块 SVG 贴图集</title><style>*{box-sizing:border-box}body{margin:0;background:#0b141b;color:#d6dedf;font:15px -apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif}main{max-width:1120px;padding:28px 22px;margin:auto}h1{font-size:22px;font-weight:500}p{color:#a7b5bb;line-height:1.7}.grid{display:grid;grid-template-columns:repeat(6,1fr);gap:18px}figure{margin:0}.sample{height:130px;background:#33434d;position:relative;display:grid;place-items:center;overflow:hidden}.sample:before{content:'';position:absolute;inset:0;border:1px solid #58656c;opacity:.4}.sample img{width:104px;height:104px;position:relative;z-index:1}.route{position:absolute;left:0;right:0;top:50%;height:3px;background:#879298;opacity:.6}figcaption{text-align:center;padding:9px;color:#aebdc3;font-variant-numeric:tabular-nums}@media(max-width:780px){.grid{grid-template-columns:repeat(3,1fr)}}@media(max-width:430px){main{padding:18px 12px}.grid{gap:10px}.sample{height:108px}.sample img{width:86px;height:86px}}</style><main><h1>暗影块 · 18 个 SVG 变体</h1><p>沿用 C 的暗色不规则轮廓。独立透明底，统一 96 × 96 坐标；这里的横线用于检查遮挡辨识度。</p><div class="grid">'''+cards+'''</div></main></html>''')
print('18 SVG assets and manifest generated')
