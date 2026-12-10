"""Regenerate the app icon PNGs from the LogoMark geometry.

    uv run --with pillow python apps/mobile/scripts/make_icons.py
"""

import math
from pathlib import Path

from PIL import Image, ImageDraw

INK, PAPER, JADE = "#14171A", "#F5F5F3", "#3FBF93"  # light-theme tokens
def finger(start, end, weight):
    """Same formula as finger() in LogoMark.tsx: thick at the hinge, tapering to a tip that curls in."""
    outer, inner = [], []
    for i in range(61):
        f = i / 60
        deg = start + (end - start) * f
        rc = 13.5 - 6 * max(0, (f - 0.7) / 0.3) ** 2
        t = weight * (11 * (1 - f) ** 0.8 + 0.6)
        c, s = math.cos(math.radians(deg)), math.sin(math.radians(deg))
        outer.append((34 + (rc + t / 2) * c, 32 + (rc + t / 2) * s))
        inner.insert(0, (34 + (rc - t / 2) * c, 32 + (rc - t / 2) * s))
    return outer + inner


FINGERS = [finger(170, 335, 1), finger(190, 40, 0.8)]
DOT = (33, 32, 4)
OUT = Path(__file__).resolve().parent.parent / "assets" / "images"
SS = 4  # supersample for smooth edges


def draw(size, *, tile=True, scale=1.0, mono=False, bg=None):
    big = size * SS
    img = Image.new("RGBA", (big, big), bg or (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    u = big / 64 * scale
    off = (big - 64 * u) / 2
    if tile:
        d.rounded_rectangle([off, off, off + 64 * u, off + 64 * u], radius=15 * u, fill=INK)
    color = "white" if mono else PAPER
    for pts in FINGERS:
        d.polygon([(off + x * u, off + y * u) for x, y in pts], fill=color)
    jx, jy, jr = off + 20.5 * u, off + 32 * u, 6.4 * u  # hinge joint hides the seam between fingers
    d.ellipse([jx - jr, jy - jr, jx + jr, jy + jr], fill=color)
    dx, dy, dr = DOT
    x, y, rr = off + dx * u, off + dy * u, dr * u
    d.ellipse([x - rr, y - rr, x + rr, y + rr], fill="white" if mono else JADE)
    return img.resize((size, size), Image.LANCZOS)


if __name__ == "__main__":
    draw(1024, tile=False, bg=INK).save(OUT / "icon.png")  # iOS masks the corners itself
    draw(1024, scale=0.5).save(OUT / "splash-icon.png")
    draw(48).save(OUT / "favicon.png")
    draw(512, tile=False, scale=0.6).save(OUT / "android-icon-foreground.png")  # adaptive safe zone
    Image.new("RGBA", (512, 512), INK).save(OUT / "android-icon-background.png")
    draw(432, tile=False, scale=0.6, mono=True).save(OUT / "android-icon-monochrome.png")
    web = Path(__file__).resolve().parents[2] / "web" / "src" / "app" / "favicon.ico"
    draw(256).save(web, sizes=[(16, 16), (32, 32), (48, 48)])
    print("icons written")
