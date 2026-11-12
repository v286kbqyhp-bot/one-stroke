from pathlib import Path
from collections import deque
from PIL import Image
import vtracer
root=Path(__file__).resolve().parent
for name in ['wave','laugh']:
 image=Image.open(root/'settlement-references'/f'{name}.webp').convert('RGBA')
 w,h=image.size;p=image.load();seen=set();q=deque()
 def background(x,y):
  r,g,b,a=p[x,y]
  return min(r,g,b)>145 and max(r,g,b)-min(r,g,b)<36
 for x in range(w):q.append((x,0));q.append((x,h-1))
 for y in range(h):q.append((0,y));q.append((w-1,y))
 while q:
  x,y=q.popleft()
  if x<0 or y<0 or x>=w or y>=h or (x,y) in seen:continue
  seen.add((x,y))
  if not background(x,y):continue
  r,g,b,a=p[x,y];p[x,y]=(r,g,b,0)
  q.extend(((x+1,y),(x-1,y),(x,y+1),(x,y-1)))
 # Crop only transparent border; character pixels and their coordinates remain unchanged.
 image=image.crop(image.getbbox());cut=root/'settlement-references'/f'{name}-cutout.png';image.save(cut)
 out=root.parent/'public/assets/settlement'/f'{name}-traced.svg'
 vtracer.convert_image_to_svg_py(str(cut),str(out),colormode='color',hierarchical='cutout',mode='spline',filter_speckle=0,color_precision=8,layer_difference=2,corner_threshold=60,length_threshold=3.5,max_iterations=10,splice_threshold=45,path_precision=2)
 import re
 svg=out.read_text()
 svg=re.sub(r'fill="(#[0-9A-Fa-f]+)"',r'fill="\1" stroke="\1" stroke-width="0.6" stroke-linejoin="round" paint-order="stroke fill"',svg)
 out.write_text(svg)
 print(name,image.size,out.stat().st_size)
