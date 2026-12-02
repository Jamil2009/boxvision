"""
Renders the app icons (PNG) from the logo drawing, public/logo-glove.svg, so the home-screen
icon and the in-app mark are the same glove. Re-run after changing the logo:

    python scripts/make_icons.py

Needs Pillow. Understands the subset of SVG the logo uses (absolute M, L, C, Z; stroke-width;
fill), draws at 8x and downscales, so edges are antialiased.
"""
import re
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SVG = ROOT / 'public' / 'logo-glove.svg'
OUT = ROOT / 'public' / 'icons'
PAGE = (13, 13, 13)
TILE = (240, 239, 236)
INK = (20, 27, 45)
SS = 8  # supersampling factor


def parse_paths(svg: str):
    """Yields (subpaths, stroke_width, filled) for every <path>."""
    base = float(re.search(r'<svg[^>]*stroke-width="([\d.]+)"', svg).group(1))
    for attrs in re.findall(r'<path ([^>]*)/>', svg):
        d = re.search(r'\bd="([^"]+)"', attrs).group(1)
        sw = re.search(r'stroke-width="([\d.]+)"', attrs)
        fill = re.search(r'fill="([^"]+)"', attrs)
        yield flatten(d), float(sw.group(1)) if sw else base, bool(fill and fill.group(1) != 'none')


def flatten(d: str, steps: int = 48):
    tokens = re.findall(r'[MLCZ]|-?[\d.]+', d)
    subpaths, cur, pos, i = [], [], (0.0, 0.0), 0
    nums = lambda n: [float(t) for t in tokens[i:i + n]]
    while i < len(tokens):
        cmd = tokens[i]
        i += 1
        if cmd == 'M':
            if cur:
                subpaths.append(cur)
            x, y = nums(2)
            i += 2
            pos, cur = (x, y), [(x, y)]
        elif cmd == 'L':
            x, y = nums(2)
            i += 2
            pos = (x, y)
            cur.append(pos)
        elif cmd == 'C':
            # Repeated coordinate triples after one C are further curves.
            while i < len(tokens) and tokens[i] not in 'MLCZ':
                x1, y1, x2, y2, x, y = nums(6)
                i += 6
                p0 = pos
                for k in range(1, steps + 1):
                    t = k / steps
                    u = 1 - t
                    cur.append((
                        u**3 * p0[0] + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t**3 * x,
                        u**3 * p0[1] + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t**3 * y,
                    ))
                pos = (x, y)
        elif cmd == 'Z':
            if cur:
                cur.append(cur[0])
    if cur:
        subpaths.append(cur)
    return subpaths


def render(size: int, glyph_share: float, tile: bool, weight: float) -> Image.Image:
    """`glyph_share`: glove height as a share of the icon; `weight`: stroke multiplier."""
    big = size * SS
    img = Image.new('RGB', (big, big), PAGE)
    d = ImageDraw.Draw(img)
    if tile:
        m = big * 0.06
        d.rounded_rectangle([m, m, big - m, big - m], radius=big * 0.2, fill=TILE)
    vb_w, vb_h = 56, 74
    scale = big * glyph_share / vb_h
    ox = (big - vb_w * scale) / 2
    oy = (big - vb_h * scale) / 2
    colour = INK if tile else TILE
    for subpaths, sw, filled in parse_paths(SVG.read_text(encoding='utf8')):
        for pts in subpaths:
            xy = [(ox + x * scale, oy + y * scale) for x, y in pts]
            if filled:
                d.polygon(xy, fill=colour)
                continue
            r = sw * weight * scale / 2
            # Dense discs along the line: an even, round-capped stroke.
            for (x0, y0), (x1, y1) in zip(xy, xy[1:]):
                n = max(1, int(((x1 - x0) ** 2 + (y1 - y0) ** 2) ** 0.5 / (r * 0.3)))
                for k in range(n + 1):
                    x = x0 + (x1 - x0) * k / n
                    y = y0 + (y1 - y0) * k / n
                    d.ellipse([x - r, y - r, x + r, y + r], fill=colour)
    return img.resize((size, size), Image.LANCZOS)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, size, share, tile, weight in [
        ('icon-192.png', 192, 0.62, True, 1.15),
        ('icon-512.png', 512, 0.62, True, 1.0),
        # Maskable: the system crops to a circle or squircle, so the glove sits in the safe zone.
        ('icon-maskable-512.png', 512, 0.5, False, 1.0),
        ('apple-touch-icon.png', 180, 0.62, True, 1.15),
    ]:
        render(size, share, tile, weight).save(OUT / name, optimize=True)
        print('wrote', name)


if __name__ == '__main__':
    main()
