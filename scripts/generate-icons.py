#!/usr/bin/env python3
"""Generate staie's Android icons.

Outputs into android/app/src/main/res:
  - mipmap-*/ic_launcher{,_round}.png      legacy app icon (gradient dark bg +
                                           glass other's-bubble + wordmark)
  - mipmap-*/ic_launcher_background.png    adaptive background (same gradient)
  - mipmap-*/ic_launcher_foreground.png    adaptive foreground (glass bubble +
                                           wordmark on transparent)
  - drawable-*/ic_notification_large.png   coloured notification large icon
                                           (glass other's-bubble + 's')
  - drawable-*/ic_notification.png         status-bar small icon (alpha silhouette,
                                           bubble outline + 's'; Android tints it)

Re-run any time the artwork changes: python3 scripts/generate-icons.py
"""
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont
import os

RES = 'android/app/src/main/res'
WHITE = (255, 255, 255, 255)
GLASS_FILL = (238, 233, 255, 30)  # frosted white card glass, light shines through
SOLID_TOP = (44, 47, 82)        # notification bubble fill, lit at the top
SOLID_BOTTOM = (24, 26, 46)     # ...dark at the bottom
BG_TOP = (39, 32, 82)       # light source at the top
BG_BOTTOM = (16, 12, 36)    # dark base at the bottom
GLOW = (178, 158, 255)      # violet tint of the light source
FONT = '/System/Library/Fonts/SF-Pro-Rounded-Bold.otf'
WORDMARK = 'public/staie-wordmark.png'
SS = 4  # supersample for anti-aliasing

NOTIF_DENSITIES = {'mdpi': 24, 'hdpi': 36, 'xhdpi': 48, 'xxhdpi': 72, 'xxxhdpi': 96}
LARGE_DENSITIES = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
FG_DENSITIES = {'mdpi': 108, 'hdpi': 162, 'xhdpi': 216, 'xxhdpi': 324, 'xxxhdpi': 432}
LAUNCHER_DENSITIES = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}


def rounded_bubble(d, box, **kwargs):
    """staie's incoming-message bubble shape: moderate radius with a tight
    bottom-left corner. No tail."""
    x0, y0, x1, y1 = box
    d.rounded_rectangle(
        box, radius=(x1 - x0) * 0.20,
        corners=(True, True, True, False),
        **kwargs,
    )


def bubble_box(S, width_ratio):
    bw = S * width_ratio
    bh = bw * 0.80
    return ((S - bw) / 2, (S - bh) / 2, (S + bw) / 2, (S + bh) / 2)


def bubble_mask(S, box):
    m = Image.new('L', (S, S), 0)
    rounded_bubble(ImageDraw.Draw(m), box, fill=255)
    tighten_corner(m, box)
    return m


def tighten_corner(mask, box):
    """The bottom-left corner is only slightly rounded (8px vs 20px in the
    app) — cut a quarter-circle out of the square corner the
    rounded_rectangle left behind. Integer-local canvas: no raster seams."""
    x0, y0, x1, y1 = box
    rs = max(2, round((x1 - x0) * 0.08))
    square = Image.new('L', (rs + 1, rs + 1), 255)
    ImageDraw.Draw(square).pieslice((0, -rs, 2 * rs, rs), 90, 180, fill=0)
    mask.paste(Image.new('L', square.size, 0), (round(x0), round(y1) - rs), square)


def edge_mask(mask, stroke):
    """Inner stroke of a shape mask: the mask minus its erosion."""
    eroded = mask.filter(ImageFilter.MinFilter(max(3, stroke * 2 + 1)))
    return ImageChops.subtract(mask, eroded)


def ramp_column(h, stops):
    """1×h L image interpolating [(pos 0..1, value 0..255), ...] vertically."""
    px = []
    for i in range(h):
        t = i / max(1, h - 1)
        for (t0, v0), (t1, v1) in zip(stops, stops[1:]):
            if t0 <= t <= t1:
                f = 0 if t1 == t0 else (t - t0) / (t1 - t0)
                px.append(round(v0 + (v1 - v0) * f))
                break
        else:
            px.append(stops[-1][1])
    col = Image.new('L', (1, h))
    col.putdata(px)
    return col


def color_column(h, top, bottom):
    """1×h RGB image interpolating two colors vertically."""
    col = Image.new('RGB', (1, h))
    col.putdata([
        tuple(round(a + (b - a) * (i / max(1, h - 1))) for a, b in zip(top, bottom))
        for i in range(h)
    ])
    return col


def composite_masked(im, src, mask):
    layer = Image.new('RGBA', im.size, (0, 0, 0, 0))
    layer.paste(src, (0, 0), mask)
    im.alpha_composite(layer)


def draw_glass_bubble(im, box, style='solid', fill=None, shadow=True):
    """The bubble with soft drop shadow, light from the top fading by
    mid-height, faint full-height sheen, 1px edge.

    style='solid' — opaque fill with a subtle vertical gradient.
    style='glass' — translucent frosted glass (fill overridable); whatever
    is behind the bubble shines through."""
    S = im.size[0]
    x0, y0, x1, y1 = box
    bw, bh = x1 - x0, y1 - y0
    mask = bubble_mask(S, box)
    white = Image.new('RGBA', (S, S), WHITE)

    if shadow:
        blurred = mask.filter(ImageFilter.GaussianBlur(S * 0.018))
        sh = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        sh.paste(Image.new('RGBA', (S, S), (0, 0, 0, 100 if style == 'solid' else 60)),
                 (0, round(bw * 0.04)), blurred)
        im.alpha_composite(sh)

    if style == 'solid':
        grad = color_column(round(bh), SOLID_TOP, SOLID_BOTTOM)
        fill = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        fill.paste(grad.resize((round(bw), round(bh)), Image.BILINEAR), (round(x0), round(y0)))
    else:
        fill = Image.new('RGBA', (S, S), fill or GLASS_FILL)
    composite_masked(im, fill, mask)

    # light from the top (the app's radial highlight) + faint vertical sheen,
    # both built at bubble size then clipped to the bubble shape
    peak = 52 if style == 'solid' else 64
    for stops in ([(0.0, peak), (0.55, 0), (1.0, 0)], [(0.0, 8), (1.0, 3)]):
        ramp = ramp_column(round(bh), stops).resize((round(bw), round(bh)), Image.BILINEAR)
        light = Image.new('L', (S, S), 0)
        light.paste(ramp, (round(x0), round(y0)))
        layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        layer.paste(white, (0, 0), ImageChops.multiply(light, mask))
        im.alpha_composite(layer)

    stroke = max(1, round(S * 0.0035))
    edge = (255, 255, 255, 24 if style == 'solid' else 52)
    composite_masked(im, Image.new('RGBA', (S, S), edge), edge_mask(mask, stroke))


def draw_wordmark_in(im, box, width_ratio=0.72):
    x0, y0, x1, y1 = box
    bw, bh = x1 - x0, y1 - y0
    mark = Image.open(WORDMARK).convert('RGBA')
    w = round(bw * width_ratio)
    h = round(w * mark.size[1] / mark.size[0])
    mark = mark.resize((w, h), Image.LANCZOS)
    im.alpha_composite(mark, (round(x0 + (bw - w) / 2), round(y0 + (bh - h) / 2)))


def draw_s(im, box, size_ratio=0.52):
    x0, y0, x1, y1 = box
    bw, bh = x1 - x0, y1 - y0
    d = ImageDraw.Draw(im)
    font = ImageFont.truetype(FONT, int(bh * size_ratio))
    bb = d.textbbox((0, 0), 's', font=font)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    d.text((x0 + (bw - tw) / 2 - bb[0], y0 + (bh - th) / 2 - bb[1]), 's', font=font, fill=WHITE)


def make_background(S):
    """Dark vertical gradient with a soft violet light source at the top."""
    col = Image.new('RGB', (1, 256))
    col.putdata([
        tuple(round(a + (b - a) * (i / 255)) for a, b in zip(BG_TOP, BG_BOTTOM))
        for i in range(256)
    ])
    im = col.resize((S, S), Image.BILINEAR).convert('RGBA')

    glow_mask = Image.new('L', (S, S), 0)
    r = S * 0.52
    ImageDraw.Draw(glow_mask).ellipse((S / 2 - r, S * 0.44 - r, S / 2 + r, S * 0.44 + r), fill=42)
    glow_mask = glow_mask.filter(ImageFilter.GaussianBlur(S * 0.12))
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    glow.paste(Image.new('RGBA', (S, S), GLOW + (255,)), (0, 0), glow_mask)
    im.alpha_composite(glow)
    return im


def downsample(im, size):
    return im.resize((size, size), Image.LANCZOS)


def make_launcher(size, rounded):
    S = size * SS
    im = make_background(S)
    box = bubble_box(S, 0.66)
    draw_glass_bubble(im, box, style='glass')
    draw_wordmark_in(im, box)
    im = downsample(im, size)
    if rounded:
        mask = Image.new('L', (size, size), 0)
        ImageDraw.Draw(mask).ellipse((0, 0, size, size), fill=255)
        im.putalpha(mask)
    return im


def make_background_asset(size):
    return downsample(make_background(size * SS), size)


def make_foreground(size):
    """Adaptive foreground: every painted pixel sits inside Android's
    guaranteed-visible circle (33dp radius of the 108dp canvas), tight
    corner included."""
    S = size * SS
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    box = bubble_box(S, 0.50)
    draw_glass_bubble(im, box, style='glass')
    draw_wordmark_in(im, box)
    return downsample(im, size)


def make_notification_large(size):
    """Coloured large icon for the lockscreen/shade: the same frosted glass
    as the app icon with a whisper of dark purple, white 's', transparent
    outside the bubble."""
    S = size * SS
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    box = bubble_box(S, 0.94)
    draw_glass_bubble(im, box, style='glass', fill=(158, 146, 214, 60))
    draw_s(im, box, size_ratio=0.72)
    return downsample(im, size)


def make_notification_icon(size):
    """Alpha silhouette for the status bar: bubble outline + 's', white on
    transparent. The OS tints it (black or white) from the alpha channel."""
    S = size * SS
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    stroke = max(1, round(S * 0.085))
    box = bubble_box(S, 0.88)
    mask = bubble_mask(S, box)
    composite_masked(im, Image.new('RGBA', (S, S), WHITE), edge_mask(mask, stroke))
    draw_s(im, box, size_ratio=0.56)
    return downsample(im, size)


def main():
    for name, px in NOTIF_DENSITIES.items():
        out = os.path.join(RES, f'drawable-{name}')
        os.makedirs(out, exist_ok=True)
        make_notification_icon(px).save(os.path.join(out, 'ic_notification.png'))
        print('ic_notification', name, px)

    for name, px in LARGE_DENSITIES.items():
        out = os.path.join(RES, f'drawable-{name}')
        os.makedirs(out, exist_ok=True)
        make_notification_large(px).save(os.path.join(out, 'ic_notification_large.png'))
        print('ic_notification_large', name, px)

    for name, px in FG_DENSITIES.items():
        out = os.path.join(RES, f'mipmap-{name}')
        os.makedirs(out, exist_ok=True)
        make_foreground(px).save(os.path.join(out, 'ic_launcher_foreground.png'))
        make_background_asset(px).save(os.path.join(out, 'ic_launcher_background.png'))
        print('ic_launcher_foreground/background', name, px)

    for name, px in LAUNCHER_DENSITIES.items():
        out = os.path.join(RES, f'mipmap-{name}')
        make_launcher(px, rounded=False).save(os.path.join(out, 'ic_launcher.png'))
        make_launcher(px, rounded=True).save(os.path.join(out, 'ic_launcher_round.png'))
        print('ic_launcher', name, px)


if __name__ == '__main__':
    main()
