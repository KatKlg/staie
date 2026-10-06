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


GRAD_A = (169, 128, 245, 255)  # --bubble-own-a #a980f5
GRAD_B = (198, 157, 250, 255)  # --bubble-own-b #c69dfa


def rounded_bubble(d, box, **kwargs):
    """staie's own-message bubble shape: generous radius everywhere except a
    tight bottom-right corner. No tail."""
    x0, y0, x1, y1 = box
    d.rounded_rectangle(
        box, radius=(x1 - x0) * 0.24,
        corners=(True, True, False, True),
        **kwargs,
    )


def diagonal_gradient(size, color_a, color_b):
    """135deg gradient between two colors, matching the app's bubble fill."""
    w, h = size
    grad = Image.linear_gradient('L').resize((max(w, h), max(w, h))).rotate(-45)
    grad = grad.crop(((grad.width - w) // 2, (grad.height - h) // 2,
                      (grad.width - w) // 2 + w, (grad.height - h) // 2 + h))
    return Image.composite(Image.new('RGBA', (w, h), color_b),
                           Image.new('RGBA', (w, h), color_a), grad)


def load_wordmark():
    wm = Image.open(WORDMARK).convert('RGBA')
    return wm.crop(wm.getbbox())


def make_notification_icon(size):
    S = size * SS
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    stroke = max(1, round(S * 0.085))
    pad = S * 0.06
    bw = S - 2 * pad
    bh = bw * 0.80
    box = (pad, pad + (S - 2 * pad - bh) / 2, pad + bw, pad + (S - 2 * pad - bh) / 2 + bh)
    rounded_bubble(d, box, outline=WHITE, width=stroke)

    font = ImageFont.truetype(FONT, int(bh * 0.52))
    bb = d.textbbox((0, 0), 's', font=font)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    bw2, bh2 = box[2] - box[0], box[3] - box[1]
    cx = box[0] + (bw2 - tw) / 2 - bb[0]
    cy = box[1] + (bh2 - th) / 2 - bb[1]
    d.text((cx, cy), 's', font=font, fill=WHITE)
    return im.resize((size, size), Image.LANCZOS)


def make_foreground(size):
    """Adaptive foreground: the app's own-message bubble (lavender gradient,
    asymmetric corner) with the white wordmark inside."""
    S = size * SS
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))

    bw = S * 0.66
    bh = bw * 0.62
    x0 = (S - bw) / 2
    y0 = (S - bh) / 2
    box = (round(x0), round(y0), round(x0 + bw), round(y0 + bh))

    mask = Image.new('L', (S, S), 0)
    rounded_bubble(ImageDraw.Draw(mask), box, fill=255)
    im.paste(diagonal_gradient((S, S), GRAD_A, GRAD_B), (0, 0), mask)

    # top-light, like the app bubble's radial highlight
    hl = Image.new('L', (S, S), 0)
    hd = ImageDraw.Draw(hl)
    hd.ellipse((box[0], box[1] - bh * 0.55, box[2], box[1] + bh * 0.75), fill=70)
    hl = hl.filter(__import__('PIL.ImageFilter', fromlist=['GaussianBlur']).GaussianBlur(S * 0.03))
    white = Image.new('RGBA', (S, S), (255, 255, 255, 255))
    im.paste(white, (0, 0), Image.composite(hl, Image.new('L', (S, S), 0), mask))

    wm = load_wordmark()
    scale = (bw * 0.62) / wm.width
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
