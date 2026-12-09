"""Draws every raster asset for The Last Strawberry with PIL.

Run: python tools/gen_assets.py
Outputs are deterministic (fixed seeds), mobile-sized and compressed.
"""
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import math, random, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEX = os.path.join(ROOT, "assets", "tex")
ICONS = os.path.join(ROOT, "icons")
os.makedirs(TEX, exist_ok=True)
os.makedirs(ICONS, exist_ok=True)

INK = (47, 59, 53, 255)
CREAM = (255, 248, 231, 255)
CREAM_D = (238, 224, 190, 255)
LEAF = (95, 175, 74, 255)
LEAF_D = (47, 107, 70, 255)
LEAF_L = (140, 205, 96, 255)
BERRY = (240, 84, 106, 255)
BERRY_D = (194, 50, 74, 255)
BERRY_L = (255, 122, 128, 255)
SUN = (255, 206, 85, 255)
FROST = (154, 140, 224, 255)
SOIL = (167, 112, 78, 255)
SOIL_D = (132, 84, 60, 255)
SOIL_L = (196, 145, 104, 255)
TEAL = (205, 239, 240, 255)


def jit(color, amount=0, rng=None):
    rng = rng or random
    c = list(color[:3])
    n = rng.randint(-amount, amount) if amount else 0
    return (max(0, min(255, c[0] + n)), max(0, min(255, c[1] + n)), max(0, min(255, c[2] + n)), 255)


def lowpoly_tile(size=512, cells=9, colors=None, seed=1, extras=None, bg=None):
    """Seamless low-poly stone/grass tile. Vertex + cell values wrap at the edges."""
    rng = random.Random(seed)
    img = Image.new("RGBA", (size, size), bg or colors[0])
    d = ImageDraw.Draw(img)
    step = size / cells
    jitter = 0.28

    # periodic vertex positions
    pts = {}
    for gy in range(cells):
        for gx in range(cells):
            pts[(gx, gy)] = (
                gx * step + step * 0.5 + rng.uniform(-jitter, jitter) * step,
                gy * step + step * 0.5 + rng.uniform(-jitter, jitter) * step,
            )
    # quad corners computed from neighbouring cell centres (wrapping)
    def corner(gx, gy):
        p1 = pts[((gx - 1) % cells, (gy - 1) % cells)]
        p2 = pts[(gx % cells, (gy - 1) % cells)]
        p3 = pts[((gx - 1) % cells, gy % cells)]
        p4 = pts[(gx % cells, gy % cells)]
        return ((p1[0] + p2[0] + p3[0] + p4[0]) / 4, (p1[1] + p2[1] + p3[1] + p4[1]) / 4)

    for gy in range(cells):
        for gx in range(cells):
            c = corner(gx, gy)
            c_right = corner(gx + 1, gy)
            c_down = corner(gx, gy + 1)
            c_rd = corner(gx + 1, gy + 1)
            # wrap the drawings so the tile edges stay continuous
            shifts = [(0, 0)]
            if gx == 0: shifts.append((size, 0))
            if gx == cells - 1: shifts.append((-size, 0))
            if gy == 0: shifts.append((0, size))
            if gy == cells - 1: shifts.append((0, -size))
            for sx, sy in shifts:
                quad = [(c[0] + sx, c[1] + sy), (c_right[0] + sx, c_right[1] + sy),
                        (c_rd[0] + sx, c_rd[1] + sy), (c_down[0] + sx, c_down[1] + sy)]
                # split into two facets with slightly different tones
                base = colors[(gx * 3 + gy * 5 + rng.randint(0, 2)) % len(colors)]
                d.polygon([quad[0], quad[1], quad[2]], fill=jit(base, 8, rng))
                base2 = colors[(gx * 5 + gy * 7 + rng.randint(0, 3)) % len(colors)]
                d.polygon([quad[0], quad[2], quad[3]], fill=jit(base2, 8, rng))

    if extras:
        extras(d, size, rng)
    return img


def wrap_draw(d, size, x, y, r, fn):
    for dx in (-size, 0, size):
        for dy in (-size, 0, size):
            if -r < x + dx < size + r and -r < y + dy < size + r:
                fn(x + dx, y + dy)


def grass_extras(d, size, rng):
    # little clover clusters and pale flowers
    for _ in range(46):
        x, y = rng.uniform(0, size), rng.uniform(0, size)
        r = rng.uniform(2.5, 5)
        c = rng.choice([(88, 159, 69, 255), (110, 182, 77, 255), (78, 145, 61, 255)])
        wrap_draw(d, size, x, y, 12, lambda px, py: (d.ellipse([px - r, py - r * .7, px + r, py + r * .7], fill=c),
                                                     d.ellipse([px - r * .6, py + r * .6, px + r * .6, py + r * 1.4], fill=c)))
    for _ in range(9):
        x, y = rng.uniform(0, size), rng.uniform(0, size)
        c = rng.choice([(255, 248, 231, 230), (255, 226, 128, 230), (245, 240, 255, 220)])
        wrap_draw(d, size, x, y, 6, lambda px, py: [d.ellipse([px - 4.5, py - 2.5, px - .5, py + 2.5], fill=c),
                                                   d.ellipse([px + .5, py - 2.5, px + 4.5, py + 2.5], fill=c),
                                                   d.ellipse([px - 2.5, py - 4.5, px + 2.5, py - .5], fill=c),
                                                   d.ellipse([px - 2.5, py + .5, px + 2.5, py + 4.5], fill=c),
                                                   d.ellipse([px - 1.6, py - 1.6, px + 1.6, py + 1.6], fill=SUN[:3] + (255,))])


def path_extras(d, size, rng):
    for _ in range(80):
        x, y = rng.uniform(0, size), rng.uniform(0, size)
        r = rng.uniform(1.5, 5.5)
        c = rng.choice([(226, 205, 164, 255), (148, 112, 78, 255), (206, 173, 126, 255), (238, 220, 182, 255)])
        wrap_draw(d, size, x, y, 8, lambda px, py: d.ellipse([px - r, py - r * .75, px + r, py + r * .75], fill=c))
    for _ in range(22):
        x, y = rng.uniform(0, size), rng.uniform(0, size)
        r = rng.uniform(2, 4)
        c = (106, 160, 80, 210)
        wrap_draw(d, size, x, y, 10, lambda px, py: [d.line([px, py, px - r, py - r * 1.5], fill=c, width=2),
                                                    d.line([px, py, px + r, py - r * 1.3], fill=c, width=2)])


def make_plot(size=128):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pad = 12
    d.rounded_rectangle([pad, pad, size - pad, size - pad], radius=24, fill=(255, 248, 231, 46),
                        outline=(255, 248, 231, 150), width=4)
    # stitched corner ticks instead of a plain border
    for x, y, sx, sy in [(pad, pad, 1, 1), (size - pad, pad, -1, 1), (pad, size - pad, 1, -1), (size - pad, size - pad, -1, -1)]:
        d.rounded_rectangle([x - 8 if sx > 0 else x, y - 8 if sy > 0 else y,
                             x + 8 if sx > 0 else x, y + 8 if sy > 0 else y], radius=4,
                            fill=(255, 248, 231, 190))
    # tiny leaf sprout in the centre
    d.ellipse([size / 2 - 5, size / 2 - 2, size / 2 + 5, size / 2 + 8], fill=(95, 175, 74, 120))
    d.ellipse([size / 2 - 13, size / 2 - 6, size / 2 - 1, size / 2 + 5], fill=(140, 205, 96, 120))
    d.ellipse([size / 2 + 1, size / 2 - 8, size / 2 + 13, size / 2 + 3], fill=(140, 205, 96, 120))
    return img


def make_star(size=128):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx = cy = size / 2
    # soft glow
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([8, 8, size - 8, size - 8], fill=(255, 255, 255, 55))
    glow = glow.filter(ImageFilter.GaussianBlur(12))
    img.alpha_composite(glow)
    # four point sparkle
    pts = []
    for i in range(8):
        ang = -math.pi / 2 + i * math.pi / 4
        r = size * 0.48 if i % 2 == 0 else size * 0.13
        pts.append((cx + math.cos(ang) * r, cy + math.sin(ang) * r))
    d.polygon(pts, fill=(255, 255, 255, 245))
    d.ellipse([cx - 9, cy - 9, cx + 9, cy + 9], fill=(255, 255, 255, 255))
    return img


def make_dot(size=128):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse([size * .22, size * .22, size * .78, size * .78], fill=(255, 255, 255, 255))
    img = img.filter(ImageFilter.GaussianBlur(7))
    return img


# ---------------------------------------------------------------- app icon
def poly(d, pts, fill, outline=INK, width=3):
    d.polygon(pts, fill=fill)
    if outline:
        d.line(pts + [pts[0]], fill=outline, width=width, joint="curve")


def draw_cloud(d, x, y, s, alpha=255):
    c = (255, 248, 231, alpha)
    d.ellipse([x - 70 * s, y - 28 * s, x + 50 * s, y + 22 * s], fill=c)
    d.ellipse([x - 20 * s, y - 48 * s, x + 58 * s, y + 20 * s], fill=c)
    d.ellipse([x + 16 * s, y - 22 * s, x + 92 * s, y + 22 * s], fill=c)
    d.rounded_rectangle([x - 72 * s, y - 6 * s, x + 92 * s, y + 22 * s], radius=14 * s, fill=c)


def draw_strawberry(d, cx, cy, s, outline=True):
    w = 190 * s
    # faceted heart/berry body
    top = cy - 130 * s
    left = cx - w
    right = cx + w
    bot = cy + 205 * s
    dark = (169, 38, 62, 255)
    o = INK if outline else None
    ow = max(2, int(5 * s)) if outline else 0
    poly(d, [(cx, top), (cx - w * .72, cy - 60 * s), (left, cy + 30 * s), (cx - w * .63, cy + 140 * s),
             (cx, bot), (cx + w * .63, cy + 140 * s), (right, cy + 30 * s), (cx + w * .72, cy - 60 * s)], BERRY_D, o, ow)
    poly(d, [(cx, top), (cx - w * .72, cy - 60 * s), (left, cy + 30 * s), (cx - w * .38, cy + 55 * s),
             (cx - w * .28, cy + 185 * s), (cx, bot), (cx, top)], dark, o, ow)
    poly(d, [(cx, top), (cx + w * .72, cy - 60 * s), (cx - w * .18, cy - 22 * s), (cx - w * .5, cy + 120 * s),
             (cx, bot)], BERRY, o, ow)
    poly(d, [(cx + w * .72, cy - 60 * s), (right, cy + 30 * s), (cx + w * .63, cy + 140 * s), (cx, bot),
             (cx + w * .32, cy + 95 * s), (cx + w * .5, cy + 30 * s)], BERRY_L, o, ow)
    # seeds
    for i, (sx, sy, r) in enumerate([(-.48, -.2, 9), (.06, -.34, 8), (.5, -.08, 9), (-.3, .28, 9),
                                    (.18, .12, 8), (.48, .5, 8), (-.06, .62, 9), (-.4, .75, 7), (.26, .86, 7)]):
        x, y = cx + sx * w, cy + sy * w * .9
        d.ellipse([x - r * s, y - r * s * 1.5, x + r * s, y + r * s * 1.5], fill=(255, 238, 170, 255),
                  outline=(173, 50, 66, 255), width=max(1, int(2 * s)))
    # leafy crown
    leaf_pts = [
        [(cx, cy - 120 * s), (cx - 55 * s, cy - 225 * s), (cx - 10 * s, cy - 150 * s)],
        [(cx - 30 * s, cy - 135 * s), (cx - 165 * s, cy - 185 * s), (cx - 60 * s, cy - 95 * s)],
        [(cx + 30 * s, cy - 135 * s), (cx + 165 * s, cy - 185 * s), (cx + 60 * s, cy - 95 * s)],
        [(cx - 10 * s, cy - 125 * s), (cx - 125 * s, cy - 70 * s), (cx - 38 * s, cy - 75 * s)],
        [(cx + 8 * s, cy - 125 * s), (cx + 125 * s, cy - 70 * s), (cx + 38 * s, cy - 75 * s)],
    ]
    for i, p in enumerate(leaf_pts):
        poly(d, p, LEAF_L if i % 2 == 0 else LEAF, INK, max(2, int(5 * s)))
    # stem
    d.line([cx, cy - 145 * s, cx + 8 * s, cy - 215 * s], fill=(63, 120, 62, 255), width=max(4, int(14 * s)))
    # soft highlight
    d.ellipse([cx - w * .55, cy - 80 * s, cx - w * .1, cy - 30 * s], fill=(255, 255, 255, 34))


def make_icon(scale=1.0, safe=False, rounded=True):
    size = int(1024 * scale)
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if rounded:
        # rounded square background
        d.rounded_rectangle([0, 0, size, size], radius=int(size * .22), fill=TEAL)
    else:
        d.rectangle([0, 0, size, size], fill=TEAL)
    # sky bands
    for i in range(14):
        c = (196 + i, 234 + i // 3, 238 + i // 3, 255)
        y0 = size * i / 14
        d.rectangle([0, y0, size, size * (i + 1) / 14 + 1], fill=c)
    if rounded:
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, size, size], radius=int(size * .22), fill=255)
        bg = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        bg.paste(img, (0, 0), mask)
        img = bg
        d = ImageDraw.Draw(img)

    # sun
    for r, a in [(190, 24), (150, 30), (120, 255)]:
        d.ellipse([size * .78 - r, size * .18 - r, size * .78 + r, size * .18 + r], fill=(255, 214, 104, a))
    draw_cloud(d, size * .18, size * .25, 1.15, 190)
    draw_cloud(d, size * .64, size * .34, .75, 170)

    # content scale / safe area
    s = (0.70 if safe else 0.9) * scale
    cx = size / 2
    base = size * (0.80 if not safe else 0.78)

    # floating island
    isl_w = 330 * s
    top_y = base - 70 * s
    # rock underside (three facets)
    poly(d, [(cx - isl_w, top_y), (cx - isl_w * .72, top_y + 150 * s), (cx - isl_w * .22, top_y + 300 * s),
             (cx + isl_w * .25, top_y + 330 * s), (cx + isl_w * .78, top_y + 150 * s), (cx + isl_w, top_y)],
         (143, 94, 65, 255), (72, 48, 40, 255), max(2, int(6 * s)))
    poly(d, [(cx - isl_w, top_y), (cx - isl_w * .1, top_y + 50 * s), (cx + isl_w * .35, top_y + 330 * s),
             (cx - isl_w * .22, top_y + 300 * s)], (116, 74, 54, 255), None)
    poly(d, [(cx + isl_w, top_y), (cx + isl_w * .1, top_y + 45 * s), (cx + isl_w * .35, top_y + 250 * s),
             (cx + isl_w * .78, top_y + 150 * s)], (181, 128, 87, 255), None)
    # grass cap
    d.ellipse([cx - isl_w, top_y - 95 * s, cx + isl_w, top_y + 80 * s], fill=(70, 126, 63, 255),
              outline=(44, 83, 51, 255), width=max(2, int(6 * s)))
    d.ellipse([cx - isl_w * .94, top_y - 100 * s, cx + isl_w * .94, top_y + 40 * s], fill=LEAF_L,
              outline=(44, 83, 51, 255), width=max(2, int(6 * s)))
    # grass blades around rim
    for i in range(14):
        a = math.pi * (i / 13)
        x = cx - isl_w * .9 + i * (isl_w * 1.8 / 13)
        yy = top_y - 20 * s + math.sin(a) * 8 * s
        d.polygon([(x - 7 * s, yy), (x + 2 * s, yy - 34 * s), (x + 9 * s, yy + 4 * s)], fill=(88, 158, 68, 255))

    # little tower on the right
    tx, ty = cx + 205 * s, top_y - 30 * s
    d.rounded_rectangle([tx - 42 * s, ty - 130 * s, tx + 42 * s, ty + 5 * s], radius=10 * s, fill=(170, 118, 79, 255),
                        outline=(77, 51, 35, 255), width=max(2, int(5 * s)))
    d.rectangle([tx - 30 * s, ty - 108 * s, tx + 30 * s, ty - 74 * s], fill=(255, 248, 231, 255))
    d.polygon([(tx - 70 * s, ty - 130 * s), (tx, ty - 215 * s), (tx + 70 * s, ty - 130 * s)], fill=LEAF,
              outline=(40, 80, 48, 255), width=max(2, int(5 * s)))
    d.ellipse([tx - 14 * s, ty - 108 * s, tx + 14 * s, ty - 80 * s], fill=SUN, outline=INK, width=max(1, int(3 * s)))
    d.line([tx, ty - 215 * s, tx, ty - 245 * s], fill=(66, 57, 40, 255), width=max(2, int(6 * s)))
    d.ellipse([tx - 10 * s, ty - 262 * s, tx + 14 * s, ty - 238 * s], fill=SUN, outline=INK, width=max(1, int(3 * s)))

    draw_strawberry(d, cx - 30 * s, top_y - 235 * s, s, True)
    # shadow under berry
    sh = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse([cx - 260 * s, top_y - 55 * s, cx + 80 * s, top_y + 10 * s], fill=(33, 67, 49, 90))
    sh = sh.filter(ImageFilter.GaussianBlur(int(18 * s)))
    img.alpha_composite(sh)
    # redraw berry above shadow
    draw_strawberry(d, cx - 30 * s, top_y - 235 * s, s, True)

    # tiny hearts / sparkles
    for (hx, hy, hs) in [(size * .2, base - 230 * s, 1), (size * .84, base - 380 * s, .8), (size * .78, base - 150 * s, .6)]:
        d.ellipse([hx - 12 * hs * s, hy - 12 * hs * s, hx, hy + 2 * hs * s], fill=(255, 248, 231, 210))
        d.ellipse([hx, hy - 12 * hs * s, hx + 12 * hs * s, hy + 2 * hs * s], fill=(255, 248, 231, 210))
        d.polygon([(hx - 11 * hs * s, hy - 2 * hs * s), (hx + 11 * hs * s, hy - 2 * hs * s), (hx, hy + 16 * hs * s)],
                  fill=(255, 248, 231, 210))
    return img


def make_grain(size=220):
    rng = random.Random(5)
    img = Image.new("L", (size, size), 128)
    px = img.load()
    for y in range(size):
        for x in range(size):
            px[x, y] = max(0, min(255, 128 + rng.randint(-15, 15)))
    img = img.filter(ImageFilter.GaussianBlur(0.4))
    out = Image.new("RGBA", (size, size))
    out.putalpha(255)
    # multiply-friendly grey grain
    out = Image.merge("RGBA", (img, img, img, Image.new("L", (size, size), 255)))
    return out


def save(img, path, quality=90):
    if path.endswith(".webp"):
        img.save(path, "WEBP", quality=quality, method=6)
    elif path.endswith(".jpg"):
        img = img.convert("RGB")
        img.save(path, "JPEG", quality=quality, optimize=True, progressive=True)
    else:
        img.save(path, "PNG", optimize=True)


def main():
    grass = lowpoly_tile(512, 8, [(116, 192, 90, 255), (104, 178, 80, 255), (127, 202, 99, 255),
                                 (94, 167, 72, 255), (139, 210, 108, 255), (110, 186, 86, 255)],
                         seed=7, extras=grass_extras)
    save(grass, os.path.join(TEX, "grass.png"))
    save(grass.resize((256, 256), Image.LANCZOS), os.path.join(TEX, "grass@256.png"))

    path = lowpoly_tile(512, 8, [(202, 164, 112, 255), (189, 150, 100, 255), (214, 177, 124, 255),
                                (177, 138, 92, 255), (225, 192, 141, 255), (196, 157, 107, 255)],
                        seed=19, extras=path_extras)
    save(path, os.path.join(TEX, "path.png"))

    save(make_plot(), os.path.join(TEX, "plot.png"))
    save(make_star(), os.path.join(TEX, "spark.png"))
    save(make_dot(), os.path.join(TEX, "dot.png"))
    save(make_grain(), os.path.join(TEX, "grain.png"))

    icon = make_icon(1.0)
    icon.convert("RGB").save(os.path.join(ROOT, "assets", "icon-source.png"), optimize=True)
    icon.resize((512, 512), Image.LANCZOS).convert("RGB").save(os.path.join(ICONS, "icon-512.png"), optimize=True)
    icon.resize((192, 192), Image.LANCZOS).convert("RGB").save(os.path.join(ICONS, "icon-192.png"), optimize=True)
    apple = icon.resize((180, 180), Image.LANCZOS).convert("RGB")
    apple.save(os.path.join(ICONS, "apple-touch-icon.png"), optimize=True)
    mask = make_icon(1.0, safe=True, rounded=False)
    mask.resize((512, 512), Image.LANCZOS).convert("RGB").save(os.path.join(ICONS, "icon-maskable-512.png"), optimize=True)

    fav = icon.resize((64, 64), Image.LANCZOS)
    fav.save(os.path.join(ROOT, "assets", "favicon.png"), optimize=True)

    # small preview strip for the README
    print("assets written")


if __name__ == "__main__":
    main()
