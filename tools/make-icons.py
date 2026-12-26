"""Draws the logo, every app icon and the README signs from one set of pixels, always scaled by whole numbers.
Usage: pip install pillow && python tools/make-icons.py"""
import os
from PIL import Image
OUT = os.path.join(os.path.dirname(__file__), '../public/icons'); os.makedirs(OUT, exist_ok=True)
GREEN, HI, LO, WHITE, GOLD, INK = '#0f7a50', '#1f9a68', '#0a5a3a', '#f3f6ec', '#ffc23d', '#140c2b'
SKY = ['#1a1240', '#21174c', '#2a1d5c', '#33246c', '#3a287a', '#422d84', '#533591', '#683f9b', '#8150a4']
NINE = '.#######. ######### ###...### ###...### ###...### ######### .######## ......### ......### ###...### ######### .#######.'.split()
SEVEN = '######### ######### ......### .....#### .....###. ....####. ....###.. ...####.. ...###... ..####... ..###.... ..###....'.split()
SMALL = {'E': '### #.. ##. #.. ###', 'X': '#.# #.# .#. #.# #.#', 'I': '### .#. .#. .#. ###', 'T': '### .#. .#. .#. .#.'}
ARROW = '..###### ...##### ....#### ...##### ..###.## .###...# ###..... ##......'.split()

class Art:
    def __init__(s, w, h, bg=(0, 0, 0, 0)): s.i = Image.new('RGBA', (w, h), bg)
    def box(s, c, x, y, w, h): s.i.paste(Image.new('RGBA', (w, h), c), (x, y))
    def stamp(s, rows, x, y, c, k=1):
        for j, r in enumerate(rows):
            for i, p in enumerate(r):
                if p == '#': s.box(c, x + i * k, y + j * k, k, k)
    def panel(s, x, y, w, h):
        s.box(INK, x, y, w, h); s.box(WHITE, x + 1, y + 1, w - 2, h - 2)
        s.box(GREEN, x + 2, y + 2, w - 4, h - 4); s.box(HI, x + 2, y + 2, w - 4, 1); s.box(LO, x + 2, y + h - 3, w - 4, 1)
    def exit(s, x, y, k=1):
        for n, ch in enumerate('EXIT'): s.stamp(SMALL[ch].split(), x + n * 4 * k, y, WHITE, k)
    def save(s, name, k=1, crop=0):
        i = s.i.resize((s.i.width * k, s.i.height * k), 0)
        if crop: i = i.crop((crop, crop, i.width - crop, i.height - crop))
        i.save(os.path.join(OUT, name), optimize=True)

def night(n):
    a = Art(n, n)
    for y in range(n): a.box(SKY[min(len(SKY) - 1, y * len(SKY) // n)], 0, y, n, 1)
    for x, y in ((2, 4), (6, 1), (28, 3), (25, 6), (1, 12), (30, 13)): a.box('#cfc4f0', x, y, 1, 1)
    return a
def road(a, y):
    n = a.i.width; a.box('#241a4a', 0, y, n, n - y); a.box('#8f7fc4', 0, y, n, 1)
    for x in range(1, n, 6): a.box(GOLD, x, y + 2, 3, 1)

a = night(32); road(a, 27)                                   # the icon
for x in (8, 22): a.box('#a9acc9', x, 25, 2, 4)
a.panel(12, 2, 19, 10); a.exit(14, 5); a.panel(2, 9, 28, 18)
a.stamp(NINE, 6, 12, WHITE); a.stamp(SEVEN, 17, 12, WHITE)
a.save('icon-192.png', 6); a.save('icon-512.png', 16); a.save('apple-touch-icon.png', 6, 6)

a = night(32); road(a, 26)                                   # same, inside Android's safe circle
for x in (9, 21): a.box('#a9acc9', x, 23, 2, 5)
a.panel(3, 7, 26, 18); a.stamp(NINE, 6, 10, WHITE); a.stamp(SEVEN, 17, 10, WHITE)
a.save('maskable-512.png', 16)

a = Art(16, 16); a.panel(0, 1, 16, 14)                       # favicon, on a grid of its own
a.stamp('#### #..# #### ...# ...# ####'.split(), 3, 5, WHITE); a.stamp('#### ...# ..#. ..#. .#.. .#..'.split(), 9, 5, WHITE)
a.save('favicon-32.png', 2); a.save('favicon-16.png')

a = Art(104, 66)                                             # the logo
a.panel(47, 0, 48, 19); a.exit(56, 5, 2); a.panel(0, 16, 104, 50)
a.stamp(NINE, 10, 23, LO, 3); a.stamp(SEVEN, 41, 23, LO, 3); a.stamp(ARROW, 75, 28, LO, 3)
a.stamp(NINE, 9, 22, WHITE, 3); a.stamp(SEVEN, 40, 22, WHITE, 3); a.stamp(ARROW, 74, 27, GOLD, 3)
a.save('logo.png')

OUT = os.path.join(os.path.dirname(__file__), '../docs/media/signs'); os.makedirs(OUT, exist_ok=True)
SIGNS = {                                                    # one road sign per README section, # is white and o is gold
    'game': '.######## ######### ##ooooo## ##ooooo## ##ooooo## ######### ######### #.#.#.#.# #.#.#.#.#',
    'features': '....o.... ....o.... ...ooo... ooooooooo .ooooooo. ..ooooo.. ..ooooo.. .ooo.ooo. .o.....o.',
    'video': '..#...#.. ...#.#... ######### #.....#.# #.ooo.### #.ooo.#.# #.....### ######### .#.....#.',
    'controls': '......... .#######. ######### ##.####o# #...##o## ##.####o# ######### ###...### .#.....#.',
    'run': '.oo...... .oooo.... .oooooo.. .oooooooo .oooooooo .oooooo.. .oooo.... .oo...... .........',
    'hood': '...###... .#.###.#. ..#####.. ###ooo### ###ooo### ###ooo### ..#####.. .#.###.#. ...###...',
    'limits': '....o.... ...ooo... ...o.o... ..oo.oo.. ..oo.oo.. .ooo.ooo. .ooooooo. oooo.oooo ooooooooo',
    'credits': '......... .oo...oo. oooo.oooo ooooooooo ooooooooo .ooooooo. ..ooooo.. ...ooo... ....o....',
    'license': '.######.. .#....##. .#.oo.### .#......# .#.oooo.# .#......# .#.oooo.# .#......# .########',
}
for name, rows in SIGNS.items():
    a = Art(16, 16); a.panel(0, 0, 16, 16)
    a.stamp([r.replace('o', '.') for r in rows.split()], 4, 4, WHITE)
    a.stamp([r.replace('#', '.').replace('o', '#') for r in rows.split()], 4, 4, GOLD)
    a.save(name + '.png', 4)
