"""Рисует иконки PWA и icon.svg: хребты голоса и солнце. Запуск: python tools/make_icons.py"""
import math
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "icons"
SS = 4  # суперсэмплинг
SKY, SUN = "#FDE6C6", "#F98B55"
# цвет, основание, пики: центр, ширина, высота (в долях стороны × 100)
RIDGES = [("#BCD0A0", 62, [(24, 9, 16), (47, 8, 9), (74, 11, 22)]),
          ("#5E9A74", 74, [(12, 8, 12), (38, 9, 26), (62, 8, 13), (88, 9, 17)]),
          ("#1C4A3B", 88, [(20, 9, 16), (52, 10, 23), (80, 10, 15)])]


def crest(base, bumps):
    return [(x / 2, base - sum(h * math.exp(-((x / 2 - c) ** 2) / (2 * (w * .62) ** 2)) for c, w, h in bumps)) for x in range(201)]


def draw(size, scale, corner):
    n = size * SS
    k = n / 100
    p = lambda v: 50 + (v - 50) * scale
    im = Image.new("RGB", (n, n), SKY)
    d = ImageDraw.Draw(im)
    r = 17 * scale
    d.ellipse([(p(56) - r) * k, (p(33) - r) * k, (p(56) + r) * k, (p(33) + r) * k], fill=SUN)
    for color, base, bumps in RIDGES:
        d.polygon([(x * k, p(y) * k) for x, y in crest(base, bumps)] + [(n, n), (0, n)], fill=color)
    if corner:
        mask = Image.new("L", (n, n), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, n - 1, n - 1], corner * n, fill=255)
        im.putalpha(mask)
    return im.resize((size, size), Image.LANCZOS)


draw(192, 1, .24).save(OUT / "icon-192.png", optimize=True)
draw(512, 1, .24).save(OUT / "icon-512.png", optimize=True)
draw(512, .82, 0).save(OUT / "maskable-512.png", optimize=True)
draw(180, .95, 0).save(OUT / "apple-touch-180.png", optimize=True)
paths = "".join(f'<path d="M{" ".join(f"{x:g} {y:.1f}" for x, y in crest(b, u)[::4])}V100H0z" fill="{c}"/>' for c, b, u in RIDGES)
(ROOT / "icon.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><clipPath id="a"><rect width="100" height="100" rx="24"/></clipPath><g clip-path="url(#a)"><path d="M0 0h100v100H0z" fill="{SKY}"/><circle cx="56" cy="33" r="17" fill="{SUN}"/>{paths}</g></svg>\n', encoding="utf8")
