#!/usr/bin/env python3
"""Generate staie's Android icons.

Outputs into android/app/src/main/res:
  - drawable-*/ic_notification.png   status-bar/lockscreen silhouette (white-on-transparent,
                                     bubble outline + 's'; Android tints by alpha)
  - mipmap-*/ic_launcher_foreground.png  adaptive-icon foreground (bubble + wordmark)
  - mipmap-*/ic_launcher{,_round}.png    legacy pre-API26 icons (purple bg + bubble + wordmark)

Background color comes from res/values/ic_launcher_background.xml (adaptive icons).
Re-run any time the glyph changes: python3 scripts/generate-icons.py
"""
from PIL import Image, ImageDraw, ImageFont
import os

RES = 'android/app/src/main/res'
WHITE = (255, 255, 255, 255)
BG = (21, 16, 41, 255)  # #151029 — staie dark purple
FONT = '/System/Library/Fonts/SF-Pro-Rounded-Bold.otf'
WORDMARK = 'public/staie-wordmark.png'
SS = 4  # supersample for anti-aliasing

NOTIF_DENSITIES = {'mdpi': 24, 'hdpi': 36, 'xhdpi': 48, 'xxhdpi': 72, 'xxxhdpi': 96}
FG_DENSITIES = {'mdpi': 108, 'hdpi': 162, 'xhdpi': 216, 'xxhdpi': 324, 'xxxhdpi': 432}
LAUNCHER_DENSITIES = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}


def draw_bubble(d, box, stroke):
    """Square-ish chat bubble outline with a small bottom-right tail."""
    x0, y0, x1, y1 = box
    bw, bh = x1 - x0, y1 - y0
    d.rounded_rectangle(box, radius=bw * 0.22, outline=WHITE, width=stroke)
    tx = x1 - bw * 0.30
    d.line(
        [(tx, y1 - stroke * 0.4), (tx + bw * 0.12, y1 + bh * 0.18)],
        fill=WHITE, width=stroke,
    )


def load_wordmark():
    wm = Image.open(WORDMARK).convert('RGBA')
    return wm.crop(wm.getbbox())


def make_notification_icon(size):
    S = size * SS
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    stroke = max(1, round(S * 0.088))
    pad = S * 0.055
    bw = S - 2 * pad
    bh = bw * 0.78
    box = (pad, pad, pad + bw, pad + bh)
    draw_bubble(d, box, stroke)

    font = ImageFont.truetype(FONT, int(bh * 0.52))
    bb = d.textbbox((0, 0), 's', font=font)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    cx = pad + (bw - tw) / 2 - bb[0]
    cy = pad + (bh - th) / 2 - bb[1]
    d.text((cx, cy), 's', font=font, fill=WHITE)
    return im.resize((size, size), Image.LANCZOS)


def make_foreground(size):
    """Adaptive foreground: white bubble + wordmark, centered in the safe zone."""
    S = size * SS
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    stroke = max(1, round(S * 0.042))
    bw = S * 0.60
    bh = bw * 0.62
    x0 = (S - bw) / 2
    y0 = (S - bh) / 2 - S * 0.02
    box = (x0, y0, x0 + bw, y0 + bh)
    draw_bubble(d, box, stroke)

    wm = load_wordmark()
    scale = (bw * 0.64) / wm.width
    wm = wm.resize((round(wm.width * scale), round(wm.height * scale)), Image.LANCZOS)
    im.paste(wm, (round(x0 + (bw - wm.width) / 2), round(y0 + (bh - wm.height) / 2)), wm)
    return im.resize((size, size), Image.LANCZOS)


def make_legacy(size, rounded):
    im = Image.new('RGBA', (size, size), BG)
    fg = make_foreground(size)
    # shrink content slightly vs adaptive (no system mask to worry about)
    fg_small = fg.crop((round(size * 0.08), round(size * 0.08), round(size * 0.92), round(size * 0.92)))
    fg_small = fg_small.resize((size, size), Image.LANCZOS)
    im.alpha_composite(fg_small)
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
