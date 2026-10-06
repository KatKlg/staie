#!/usr/bin/env python3
"""Generate staie's Android icons.

Outputs into android/app/src/main/res:
  - mipmap-*/ic_launcher{,_round}.png      app icon (dark purple bg + white wordmark)
  - mipmap-*/ic_launcher_foreground.png    adaptive foreground (wordmark on transparent)
  - drawable-*/ic_notification_large.png   coloured notification large icon
                                           (filled other's-bubble + white 's')
  - drawable-*/ic_notification.png         status-bar small icon (alpha silhouette,
                                           bubble outline + 's'; Android tints it)

Background color comes from res/values/ic_launcher_background.xml (adaptive icons).
Re-run any time the artwork changes: python3 scripts/generate-icons.py
"""
from PIL import Image, ImageDraw, ImageFont
import os

RES = 'android/app/src/main/res'
WHITE = (255, 255, 255, 255)
BG = (21, 16, 41, 255)  # #151029 — staie dark purple
EDGE = (255, 255, 255, 26)  # ~10% white, the in-app bubble border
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


def draw_s(d, box, size_ratio=0.52, fill=WHITE):
    """Centered 's' inside box."""
    x0, y0, x1, y1 = box
    bw, bh = x1 - x0, y1 - y0
    font = ImageFont.truetype(FONT, int(bh * size_ratio))
    bb = d.textbbox((0, 0), 's', font=font)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    cx = x0 + (bw - tw) / 2 - bb[0]
    cy = y0 + (bh - th) / 2 - bb[1]
    d.text((cx, cy), 's', font=font, fill=fill)


def draw_glyph(size, pad_ratio, stroke_ratio):
    """Bubble outline + 's', white on transparent. Alpha-only asset — the OS
    tints it (black or white) from the alpha channel."""
    S = size * SS
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    stroke = max(1, round(S * stroke_ratio))
    pad = S * pad_ratio
    bw = S - 2 * pad
    bh = bw * 0.80
    y0 = pad + (S - 2 * pad - bh) / 2
    box = (pad, y0, pad + bw, y0 + bh)
    rounded_bubble(d, box, outline=WHITE, width=stroke)
    draw_s(d, box)
    return im.resize((size, size), Image.LANCZOS)


def make_notification_icon(size):
    return draw_glyph(size, pad_ratio=0.06, stroke_ratio=0.085)


def make_notification_large(size):
    """Coloured large icon for the lockscreen/shade: filled dark-purple
    other's-bubble with a white 's', transparent outside the bubble."""
    S = size * SS
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    pad = S * 0.04
    bw = S - 2 * pad
    bh = bw * 0.80
    y0 = pad + (S - 2 * pad - bh) / 2
    box = (pad, y0, pad + bw, y0 + bh)
    stroke = max(1, round(S * 0.012))
    rounded_bubble(d, box, fill=BG, outline=EDGE, width=stroke)
    draw_s(d, box)
    return im.resize((size, size), Image.LANCZOS)


def draw_wordmark(size, width_ratio):
    """White wordmark centered on a transparent canvas."""
    S = size * SS
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    mark = Image.open(WORDMARK).convert('RGBA')
    w = round(S * width_ratio)
    h = round(w * mark.size[1] / mark.size[0])
    mark = mark.resize((w, h), Image.LANCZOS)
    im.alpha_composite(mark, ((S - w) // 2, (S - h) // 2))
    return im.resize((size, size), Image.LANCZOS)


def make_foreground(size):
    """Adaptive foreground: wordmark inside the 66% safe zone."""
    return draw_wordmark(size, width_ratio=0.52)


def make_legacy(size, rounded):
    im = Image.new('RGBA', (size, size), BG)
    im.alpha_composite(draw_wordmark(size, width_ratio=0.66))
    if rounded:
        mask = Image.new('L', (size, size), 0)
        ImageDraw.Draw(mask).ellipse((0, 0, size, size), fill=255)
        im.putalpha(mask)
    return im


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
        print('ic_launcher_foreground', name, px)

    for name, px in LAUNCHER_DENSITIES.items():
        out = os.path.join(RES, f'mipmap-{name}')
        make_legacy(px, rounded=False).save(os.path.join(out, 'ic_launcher.png'))
        make_legacy(px, rounded=True).save(os.path.join(out, 'ic_launcher_round.png'))
        print('ic_launcher', name, px)


if __name__ == '__main__':
    main()
