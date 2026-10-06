#!/usr/bin/env python3
"""Generate staie's Android icons.

Outputs into android/app/src/main/res:
  - drawable-*/ic_notification.png   status-bar/lockscreen silhouette (white-on-transparent,
                                     bubble outline + 's'; Android tints by alpha)
  - mipmap-*/ic_launcher_foreground.png  adaptive-icon foreground (bubble outline + 's')
  - mipmap-*/ic_launcher{,_round}.png    legacy pre-API26 icons (same glyph, transparent bg)

Background color comes from res/values/ic_launcher_background.xml (adaptive icons).
Re-run any time the glyph changes: python3 scripts/generate-icons.py
"""
from PIL import Image, ImageDraw, ImageFont
import os

RES = 'android/app/src/main/res'
WHITE = (255, 255, 255, 255)
FONT = '/System/Library/Fonts/SF-Pro-Rounded-Bold.otf'
SS = 4  # supersample for anti-aliasing

NOTIF_DENSITIES = {'mdpi': 24, 'hdpi': 36, 'xhdpi': 48, 'xxhdpi': 72, 'xxxhdpi': 96}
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


def draw_glyph(size, pad_ratio, stroke_ratio):
    """Bubble outline + 's', white on transparent. Alpha-only asset — the OS
    can tint it black or white."""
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

    font = ImageFont.truetype(FONT, int(bh * 0.52))
    bb = d.textbbox((0, 0), 's', font=font)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    cx = box[0] + (bw - tw) / 2 - bb[0]
    cy = box[1] + (bh - th) / 2 - bb[1]
    d.text((cx, cy), 's', font=font, fill=WHITE)
    return im.resize((size, size), Image.LANCZOS)


def make_notification_icon(size):
    return draw_glyph(size, pad_ratio=0.06, stroke_ratio=0.085)


def make_foreground(size):
    """Adaptive foreground: same glyph, inset into the 66% safe zone."""
    return draw_glyph(size, pad_ratio=0.21, stroke_ratio=0.045)


def make_legacy(size, rounded):
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0))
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
