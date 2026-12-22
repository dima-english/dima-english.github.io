"""Рисует PNG-иконки PWA (как icon.svg: два поля, волна, точка). Запуск: python tools/make_icons.py"""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "icons"
SS = 4  # суперсэмплинг


def draw(size, scale, corner):
    n = size * SS
    im = Image.new("RGB", (n, n), "#E4F5EB")
    d = ImageDraw.Draw(im)
    # та же кривая, что q25-26 50 0 t50 0 в icon.svg
    y = lambda t: -52 * t * (1 - t)
    top = [(n * (i / 200), n * .5 + n / 100 * scale * (y(i / 100) if i <= 100 else -y(i / 100 - 1))) for i in range(201)]
    d.polygon(top + [(n, n), (0, n)], fill="#A8DEC8")
    r = 17 * n / 100 * scale
    d.ellipse([n / 2 - r, n / 2 - r, n / 2 + r, n / 2 + r], fill="#17252C")
    if corner:
        mask = Image.new("L", (n, n), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, n - 1, n - 1], corner * n, fill=255)
        im.putalpha(mask)
    return im.resize((size, size), Image.LANCZOS)


draw(192, 1, .24).save(OUT / "icon-192.png", optimize=True)
draw(512, 1, .24).save(OUT / "icon-512.png", optimize=True)
draw(512, .85, 0).save(OUT / "maskable-512.png", optimize=True)
draw(180, .95, 0).save(OUT / "apple-touch-180.png", optimize=True)
