# Original die-cut stickers (transparent PNG, white border) for the face decals.
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
out = sys.argv[1]
font = lambda s: ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Black.ttf', s)
def die_cut(art, border=18):
    a = art.split()[3].filter(ImageFilter.MaxFilter(border * 2 + 1))
    base = Image.new('RGBA', art.size, (255, 255, 255, 0)); base.putalpha(a)
    shadow = Image.new('RGBA', art.size, (0, 0, 0, 0)); shadow.putalpha(a.point(lambda v: v * 0.25))
    c = Image.new('RGBA', art.size); c.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(4)), (0, 0))
    white = Image.new('RGBA', art.size, (255, 255, 255, 255)); white.putalpha(a)
    c.alpha_composite(white); c.alpha_composite(art); return c
def text(word, fg, bg, w=520, h=240, r=60):
    im = Image.new('RGBA', (w + 80, h + 80)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((40, 40, 40 + w, 40 + h), r, fill=bg)
    f = font(int(h * 0.48)); b = d.textbbox((0, 0), word, font=f)
    d.text((40 + (w - b[2]) / 2, 40 + (h - b[3]) / 2 - b[1] / 2), word, font=f, fill=fg)
    return die_cut(im)
def star(fill):
    import math
    im = Image.new('RGBA', (400, 400)); d = ImageDraw.Draw(im)
    pts = [(200 + (150 if k % 2 == 0 else 65) * math.cos(math.pi / 2 + k * math.pi / 5), 200 - (150 if k % 2 == 0 else 65) * math.sin(math.pi / 2 + k * math.pi / 5)) for k in range(10)]
    d.polygon(pts, fill=fill); return die_cut(im)
def heart(fill):
    im = Image.new('RGBA', (400, 400)); d = ImageDraw.Draw(im)
    d.ellipse((70, 90, 210, 230), fill=fill); d.ellipse((190, 90, 330, 230), fill=fill)
    d.polygon([(78, 190), (322, 190), (200, 330)], fill=fill); return die_cut(im)
def smile():
    im = Image.new('RGBA', (400, 400)); d = ImageDraw.Draw(im)
    d.ellipse((60, 60, 340, 340), fill='#ffd23f', outline='#222', width=10)
    d.ellipse((140, 140, 175, 195), fill='#222'); d.ellipse((225, 140, 260, 195), fill='#222')
    d.arc((120, 160, 280, 290), 20, 160, fill='#222', width=14); return die_cut(im)
for name, im in {'code': text('</>', '#ffffff', '#3a6df0'), 'hello': text('HELLO', '#1b1b1b', '#9be15d'),
                 '3d': text('3D', '#ffffff', '#ff5a36', 300, 240), 'star': star('#ffb703'),
                 'heart': heart('#ff4d6d'), 'smile': smile()}.items():
    im.save(f'{out}/{name}.png'); assert im.mode == 'RGBA'
print('ok')

# --- résumé v2 stickers: drawn originals (no brand logos copied: Apple / Swift / NTUST appear as text or a plain fruit)
def apple():
    im = Image.new('RGBA', (400, 400)); d = ImageDraw.Draw(im)
    d.ellipse((70, 110, 215, 330), fill='#e63946'); d.ellipse((185, 110, 330, 330), fill='#e63946')
    d.rectangle((192, 60, 208, 130), fill='#6b3e1f'); d.ellipse((205, 55, 300, 110), fill='#52b64a')
    d.ellipse((115, 150, 155, 210), fill='#ff8a8f'); return die_cut(im)
def swift():
    return text('SWIFT ×2', '#ffffff', '#f05138', 620, 220)
def guitar():
    im = Image.new('RGBA', (400, 500)); d = ImageDraw.Draw(im)
    d.rectangle((188, 20, 212, 260), fill='#5a3a22'); d.rectangle((176, 10, 224, 60), fill='#3b2616')
    d.ellipse((110, 230, 290, 380), fill='#e9a23b'); d.ellipse((90, 320, 310, 480), fill='#e9a23b')
    d.ellipse((172, 320, 228, 376), fill='#3b2616'); d.rectangle((160, 420, 240, 436), fill='#3b2616')
    for x in (192, 198, 204, 210): d.line((x, 20, x, 428), fill='#f4f1ea', width=2)
    return die_cut(im)
def camera():
    im = Image.new('RGBA', (440, 340)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((40, 90, 400, 300), 40, fill='#2b2d42'); d.rounded_rectangle((150, 50, 290, 110), 20, fill='#2b2d42')
    d.ellipse((140, 115, 300, 275), fill='#edf2f4'); d.ellipse((165, 140, 275, 250), fill='#3a86ff'); d.ellipse((190, 160, 225, 195), fill='#cfe1ff')
    d.ellipse((330, 110, 370, 150), fill='#ffbe0b'); return die_cut(im)
def food():
    im = Image.new('RGBA', (440, 380)); d = ImageDraw.Draw(im)
    for x in (150, 200, 250, 300): d.arc((x - 40, 40, x + 40, 200), 200, 340, fill='#f6d365', width=14)
    d.line((300, 30, 200, 190), fill='#8d5524', width=12); d.line((340, 40, 230, 190), fill='#8d5524', width=12)
    d.pieslice((40, 60, 400, 360), 0, 180, fill='#ef476f'); d.rectangle((40, 200, 400, 214), fill='#ffd166')
    d.ellipse((150, 160, 220, 215), fill='#fff3e0'); d.ellipse((172, 175, 198, 200), fill='#ffb703'); return die_cut(im)
def cat():
    im = Image.new('RGBA', (420, 400)); d = ImageDraw.Draw(im)
    d.polygon([(70, 40), (170, 120), (80, 170)], fill='#f4a259'); d.polygon([(350, 40), (250, 120), (340, 170)], fill='#f4a259')
    d.ellipse((60, 90, 360, 370), fill='#f4a259')
    d.ellipse((130, 180, 175, 240), fill='#222'); d.ellipse((245, 180, 290, 240), fill='#222')
    d.polygon([(195, 255), (225, 255), (210, 275)], fill='#e5596b')
    for dy in (-12, 8): d.line((90, 270 + dy, 170, 268), fill='#222', width=5); d.line((330, 270 + dy, 250, 268), fill='#222', width=5)
    return die_cut(im)
for name, im in {'swift': swift(), 'apple': apple(), 'guitar': guitar(), 'camera': camera(), 'food': food(),
                 'cat': cat(), 'ntust': text('NTUST', '#ffffff', '#1d3557', 560, 220)}.items():
    im.save(f'{out}/{name}.png'); assert im.mode == 'RGBA'
print('v2 ok')
