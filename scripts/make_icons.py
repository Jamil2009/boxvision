"""
Renders the app icons (PNG) from the same geometry as public/favicon.svg, for the web app
manifest and the iOS home screen. Re-run after changing the logo:

    python scripts/make_icons.py

Needs Pillow. Drawn at 8x and downscaled, so edges are antialiased.
"""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / 'public' / 'icons'
PAGE = (13, 13, 13)
CARD = (240, 239, 236)
INK = (13, 13, 13)
LEAD = (57, 135, 229)
SS = 8  # supersampling factor


def bezier(p0, p1, p2, p3, steps=96):
    for i in range(steps + 1):
        t = i / steps
        u = 1 - t
        yield (
            u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
            u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1],
        )


def render(size: int, inset: float) -> Image.Image:
    """`inset`: share of the icon left as dark margin on each side (maskable icons need ~0.2)."""
    big = size * SS
    img = Image.new('RGB', (big, big), PAGE)
    d = ImageDraw.Draw(img)
    # The SVG is a 24-unit box whose card spans 1..23; map that card into the inset area.
    left = big * inset
    scale = (big - 2 * left) / 22

    def pt(x, y):
        return (left + (x - 1) * scale, left + (y - 1) * scale)

    d.rounded_rectangle([pt(1, 1), pt(23, 23)], radius=6 * scale, fill=CARD)
    # Path "M6 15.5 c2.2-4.6 6.4-7 11-7": a cubic from (6,15.5) to (17,8.5).
    # A dense chain of discs: an even, round-capped stroke (thick polylines in Pillow fray).
    r = scale  # stroke-width 2 → radius 1 unit
    for x, y in (pt(x, y) for x, y in bezier((6, 15.5), (8.2, 10.9), (12.4, 8.5), (17, 8.5), 1200)):
        d.ellipse([x - r, y - r, x + r, y + r], fill=INK)
    cx, cy = pt(17, 8.5)
    r = 2.6 * scale
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=LEAD)
    return img.resize((size, size), Image.LANCZOS)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, size, inset in [
        ('icon-192.png', 192, 0.08),
        ('icon-512.png', 512, 0.08),
        ('icon-maskable-512.png', 512, 0.2),
        ('apple-touch-icon.png', 180, 0.08),
    ]:
        render(size, inset).save(OUT / name, optimize=True)
        print('wrote', name)


if __name__ == '__main__':
    main()
