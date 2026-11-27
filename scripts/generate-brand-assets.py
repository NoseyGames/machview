"""Draw new Machview assets; no source-image pixels are used."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
import os

root=Path(__file__).resolve().parent.parent
dest=root/'brand'/'generated'
dest.mkdir(parents=True,exist_ok=True)
font_path=os.environ.get('MACHVIEW_BRAND_FONT',r'C:\Windows\Fonts\seguisb.ttf')
accent='#e5e1d8'
background='#101010'
ink='#f0efeb'
points=[(112,360),(112,152),(256,284),(400,152),(400,360),(348,360),(348,268),(256,350),(164,268),(164,360)]

def mark(draw,x,y,size):
    draw.polygon([(x+px*size/512,y+py*size/512) for px,py in points],fill=accent)

def font(size): return ImageFont.truetype(font_path,size)

def wordmark(size=4):
    image=Image.new('RGBA',(900*size,180*size),(0,0,0,0))
    draw=ImageDraw.Draw(image)
    mark(draw,0,0,180*size)
    draw.text((192*size,11*size),'machview',font=font(124*size),fill=ink,stroke_width=0)
    return image.resize((450,90),Image.Resampling.LANCZOS)

nav=wordmark()
nav.save(dest/'nav-logo.png')
for name,size in [('logo.png',512),('icon-192.png',192),('icon-512.png',512),('icon-maskable.png',512)]:
    image=Image.new('RGBA',(size*4,size*4),background)
    draw=ImageDraw.Draw(image)
    mark(draw,0,0,size*4)
    image.resize((size,size),Image.Resampling.LANCZOS).save(dest/name)
Image.open(dest/'logo.png').save(dest/'favicon.ico',sizes=[(16,16),(32,32),(48,48),(64,64)])
poster=Image.new('RGB',(420,630),background)
draw=ImageDraw.Draw(poster)
draw.rounded_rectangle((20,20,400,610),radius=14,outline='#30302d',width=2)
mark(draw,130,196,160)
draw.text((210,380),'machview',font=font(30),fill=ink,anchor='mm')
poster.save(dest/'placeholder-image.png')
share=Image.new('RGB',(1200,630),background)
draw=ImageDraw.Draw(share)
draw.rounded_rectangle((48,48,1152,582),radius=20,fill='#181817',outline='#353530',width=2)
mark(draw,74,101,196)
draw.text((285,124),'machview',font=font(95),fill=ink)
draw.text((112,372),'Movies, shows, your next watch.',font=font(42),fill=ink)
draw.text((114,449),'Settle in.',font=font(25),fill='#b5b3ad')
share.save(dest/'og-image.png')
path=' '.join(('M' if i==0 else 'L')+str(x)+' '+str(y) for i,(x,y) in enumerate(points))+' Z'
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><title>Machview</title><rect width="512" height="512" rx="80" fill="{background}"/><path d="{path}" fill="{accent}"/></svg>\n'
(dest/'favicon.svg').write_text(svg,encoding='utf-8',newline='\n')
# Outlined vector wordmark is independent of installed fonts at runtime.
tt=TTFont(font_path); glyphs=tt.getGlyphSet(); cmap=tt.getBestCmap(); units=tt['head'].unitsPerEm
pen=SVGPathPen(glyphs); offset=0
from fontTools.pens.transformPen import TransformPen
for character in 'machview':
    name=cmap[ord(character)];glyphs[name].draw(TransformPen(pen,(1,0,0,1,offset,0)));offset+=tt['hmtx'][name][0]
scale=112/units
vector=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 180"><title>Machview</title><path d="{path}" transform="scale(.3515625)" fill="{accent}"/><path d="{pen.getCommands()}" transform="translate(192 126) scale({scale} {-scale})" fill="{ink}"/></svg>\n'
(dest/'machview-wordmark.svg').write_text(vector,encoding='utf-8',newline='\n')
print('Generated 10 new Machview logo, icon, placeholder and sharing assets.')
