"""Рисует PNG-иконки PWA по мотиву icon.svg. Запуск: python tools/make_icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "icons"
BG_FULL = (12, 14, 18)      # #0C0E12 — фон приложения (сплошная заливка)
TILE = (20, 24, 33)         # #141821 — плитка из icon.svg
ACCENT = (79, 142, 247)     # #4F8EF7
SS = 4                      # суперсэмплинг для сглаживания

def glyph(d, size, scale):
    """Рисунок «A» из icon.svg (viewBox 100) в центре квадрата size, масштаб scale от размера."""
    k = size * scale / 100
    o = size * (1 - scale) / 2
    p = lambda x, y: (o + x * k, o + y * k)
    w = 9 * k
    for a, b in [((30, 65), (50, 25)), ((50, 25), (70, 65)), ((38, 52), (62, 52))]:
        d.line([p(*a), p(*b)], fill=ACCENT, width=round(w))
    for pt in [(30, 65), (50, 25), (70, 65), (38, 52), (62, 52)]:
        x, y = p(*pt)
        d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=ACCENT)

def make(name, size, mode, scale):
    s = size * SS
    if mode == "any":       # скруглённая плитка на прозрачном фоне
        img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
        ImageDraw.Draw(img).rounded_rectangle([0, 0, s - 1, s - 1], radius=round(s * 0.28), fill=TILE)
    else:                   # сплошной RGB без прозрачности
        img = Image.new("RGB", (s, s), BG_FULL)
    glyph(ImageDraw.Draw(img), s, scale)
    img.resize((size, size), Image.LANCZOS).save(OUT / name, optimize=True)

make("icon-192.png", 192, "any", 1.0)
make("icon-512.png", 512, "any", 1.0)
make("maskable-512.png", 512, "full", 0.8)       # рисунок в центральных 80%
make("apple-touch-180.png", 180, "full", 1.1)
