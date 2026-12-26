#!/usr/bin/env python3
"""Paints the background of the "Rouge Encre" face: paper, a red sun, mountains in ink wash and a seal.

    python3 scripts/paint-rouge-encre.py     writes assets/faces/rouge-encre/fond.png

The colours are those of the Rouge Encre theme. Needs numpy, scipy and Pillow. The same seed gives the same picture.
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d

SIZE, OVER = 640, 2
N = SIZE * OVER
PAPER, SHADOW, INK, RED, DEEP = ([int(c[i:i + 2], 16) for i in (0, 2, 4)] for c in ('EDE7D8', 'CBC4B5', '171519', 'BD2C32', '6D191F'))
rng = np.random.default_rng(12)
y, x = np.mgrid[-1:1:N * 1j, -1:1:N * 1j]


def noise(*scales):
    """Soft spots of several sizes, from 0 to 1."""
    total = np.zeros((N, N))
    for scale in scales:
        spots = gaussian_filter(rng.standard_normal((N, N)), scale, mode='wrap')
        total += spots / spots.std()
    total -= total.min()
    return total / total.max()


def lay(picture, colour, amount):
    amount = np.clip(amount, 0, 1)[..., None]
    return picture * (1 - amount) + np.array(colour, float) * amount


def ridge(height, relief, seed):
    """The line of a mountain range, as a height for each column."""
    steps = np.random.default_rng(seed).standard_normal(N)
    line = sum(gaussian_filter1d(steps, width, mode='reflect') / gaussian_filter1d(steps, width, mode='reflect').std() * part
               for width, part in ((150, 0.75), (45, 0.22), (10, 0.05)))
    return height - relief * line


picture = np.ones((N, N, 3)) * np.array(PAPER, float)
fibres = gaussian_filter(rng.standard_normal((N, N)), (0.8, 7)) + gaussian_filter(rng.standard_normal((N, N)), (7, 0.8))
picture += (fibres / fibres.std())[..., None] * 1.6
picture = lay(picture, SHADOW, 0.55 * noise(120, 50) ** 2 + 0.35 * np.clip(np.hypot(x, y) - 0.62, 0, 1))

# The sun: its edge drinks into the paper, and the brush leaves it lighter in places.
grain, spots = noise(3, 9), noise(40, 14)
distance = np.hypot(x - 0.36, y + 0.36) + (noise(22, 7) - 0.5) * 0.03
sun = np.clip((0.225 - distance) / 0.012, 0, 1)
picture = lay(picture, RED, sun * (0.72 + 0.28 * grain))
picture = lay(picture, DEEP, sun * np.clip(spots - 0.55, 0, 1) * 1.1)

# Two veils of cloud, then the mountains, from the palest to the darkest. Each fades into the mist at its foot.
veil = noise(70, 26)
for middle, thick, strength in ((-0.18, 0.09, 0.5), (0.12, 0.07, 0.42)):
    band = np.exp(-((y - middle - 0.05 * np.sin(x * 4 + middle * 9)) / thick) ** 2)
    picture = lay(picture, [134, 130, 120], band * np.clip(veil - 0.42, 0, 1) * strength * 2)
wash = noise(34, 12)
for height, relief, strength, depth, seed in ((0.34, 0.055, 0.30, 0.34, 4), (0.52, 0.06, 0.55, 0.36, 21), (0.76, 0.05, 0.6, 0.5, 8)):
    below = y - ridge(height, relief, seed)[None, :] + (grain - 0.5) * 0.012
    body = np.clip(below / 0.008, 0, 1) * np.exp(-np.clip(below, 0, None) / depth * 1.7)
    picture = lay(picture, INK, body * strength * (0.62 + 0.55 * wash))

# The seal, cut like a stamp: a red square with the character of the moon, worn in places.
u, v = (x - 0.43) / 0.075, (y - 0.44) / 0.075
edge = (noise(6, 3) - 0.5) * 0.25
stamp = np.clip((1 + edge - np.maximum(abs(u), abs(v))) / 0.12, 0, 1)
cut = np.zeros((N, N), bool)
for left, right, top, bottom in ((-0.5, -0.32, -0.66, 0.6), (0.34, 0.52, -0.66, 0.68), (-0.5, 0.52, -0.66, -0.5), (-0.4, 0.4, -0.24, -0.1), (-0.4, 0.4, 0.14, 0.28)):
    cut |= (u > left) & (u < right) & (v > top) & (v < bottom)
stamp *= 1 - gaussian_filter(cut.astype(float), 1.2)
picture = lay(picture, RED, stamp * (0.86 + 0.14 * grain))

Image.fromarray(np.clip(picture, 0, 255).astype(np.uint8)).resize((SIZE, SIZE), Image.LANCZOS).save(
    Path(__file__).resolve().parent.parent / 'assets/faces/rouge-encre/fond.png', optimize=True)
