"""Рисует логотип: гора-буква A с тропой и флажок-единица. Делает icon.svg и значки PWA. Запуск: python tools/make_icons.py"""
import math
import re
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "icons"
SS = 4  # суперсэмплинг
# сторона значка = 100
HILL = "M12.9 77 L35.2 25.5 Q39.5 16.5 43.8 25.5 L66.1 77 Q68 82 62.8 82 L16.2 82 Q11 82 12.9 77 Z"
FLAG = "M58.5 32.5 C64 28 69 27.5 78 20 L78 42 C71 41.5 65 37 58.5 32.5 Z"
POLE = (75.5, 18, 87, 82, 5)      # x0, y0, x1, y1, скругление
BACK, CREAM = ("#33775C", "#17392C"), ("#FFF8EC", "#FFDDB4")
ORANGE, TRAIL = "#FF8A4C", "#1F5140"


def trail(cx=39.5, y0=82.2, y1=40, wide=26, amp=7, turns=1.15, phase=.25, n=60):
    """Тропа: ось вьётся всё мельче, ширина к вершине сходит на нет."""
    left, right = [], []
    for i in range(n + 1):
        t = i / n
        y = y0 + (y1 - y0) * (1 - (1 - t) ** 1.25)
        x = cx + amp * (1 - t) ** .9 * math.sin(phase + turns * 2 * math.pi * t ** .8)
        w = wide * (1 - t) ** 1.15 / 2
        left.append((x - w, y))
        right.append((x + w, y))
    return left + right[::-1]


def flat(path, n=24):
    """Контур SVG (M L Q C Z) в точки."""
    pts = []
    for cmd, args in re.findall(r"([MLQCZ])([^MLQCZ]*)", path):
        a = [float(v) for v in args.split()]
        if cmd in "ML":
            pts.append((a[0], a[1]))
        elif cmd in "QC":
            ctl = [pts[-1]] + [(a[i], a[i + 1]) for i in range(0, len(a), 2)]
            for s in range(1, n + 1):
                q, t = ctl, s / n
                while len(q) > 1:
                    q = [(p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t) for p, r in zip(q, q[1:])]
                pts.append(q[0])
    return pts


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def shade(n, top, bottom, y0, y1):
    """Полотно с переходом цвета сверху вниз между y0 и y1."""
    a, b, im = rgb(top), rgb(bottom), Image.new("RGB", (1, n))
    for y in range(n):
        t = min(1, max(0, (y - y0) / (y1 - y0)))
        im.putpixel((0, y), tuple(round(p + (q - p) * t) for p, q in zip(a, b)))
    return im.resize((n, n))


def draw(size, scale, corner):
    n = size * SS
    k = n / 100
    to = lambda pts: [((50 + (x - 50) * scale) * k, (50 + (y - 50) * scale) * k) for x, y in pts]
    im = shade(n, *BACK, 0, n)
    mask = Image.new("L", (n, n), 0)
    d = ImageDraw.Draw(mask)
    (px0, py0), (px1, py1) = to([POLE[:2], POLE[2:4]])
    d.polygon(to(flat(HILL)), fill=255)
    d.rounded_rectangle([px0, py0, px1, py1], POLE[4] * scale * k, fill=255)
    (_, top), (_, low) = to([(0, 18), (0, 82)])
    flag = to(flat(FLAG))
    e = ImageDraw.Draw(im)
    e.polygon(flag, fill=ORANGE)
    r = 1.5 * scale * k                      # мягкие уголки флажка
    for a, b in zip(flag, flag[1:] + flag[:1]):
        e.line([a, b], fill=ORANGE, width=round(2 * r))
        e.ellipse([a[0] - r, a[1] - r, a[0] + r, a[1] + r], fill=ORANGE)
    im.paste(shade(n, *CREAM, top, low), (0, 0), mask)
    e.polygon(to(trail()), fill=TRAIL)
    if corner:
        m = Image.new("L", (n, n), 0)
        ImageDraw.Draw(m).rounded_rectangle([0, 0, n - 1, n - 1], corner * n, fill=255)
        im.putalpha(m)
    return im.resize((size, size), Image.LANCZOS)


def svg(rx=24):
    grad = lambda i, c: f'<linearGradient id="{i}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="{c[0]}"/><stop offset="1" stop-color="{c[1]}"/></linearGradient>'
    x0, y0, x1, y1, r = POLE
    way = "M" + "L".join(f"{x:.1f} {y:.1f}" for x, y in trail(n=36)) + "Z"
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>{grad("b", BACK)}{grad("c", CREAM)}</defs><rect width="100" height="100" rx="{rx}" fill="url(#b)"/>'
            f'<path d="{FLAG}" fill="{ORANGE}" stroke="{ORANGE}" stroke-width="3" stroke-linejoin="round"/><path d="{HILL}" fill="url(#c)"/><path d="{way}" fill="{TRAIL}"/>'
            f'<rect x="{x0}" y="{y0}" width="{x1 - x0:g}" height="{y1 - y0}" rx="{r}" fill="url(#c)"/></svg>\n')


draw(192, 1, .24).save(OUT / "a1-192.png", optimize=True)
draw(512, 1, .24).save(OUT / "a1-512.png", optimize=True)
draw(512, .78, 0).save(OUT / "a1-mask-512.png", optimize=True)    # Android обрежет края кругом: рисунок в безопасной середине
draw(180, .92, 0).save(OUT / "a1-apple-180.png", optimize=True)
(ROOT / "icon.svg").write_text(svg(), encoding="utf8")
