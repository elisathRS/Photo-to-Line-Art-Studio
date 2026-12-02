#!/usr/bin/env python3
"""Generates the two synthetic test photos locally (no network). CC0, see LICENSE.md.
Run: python3 tests/fixtures/make-samples.py   (needs Pillow and numpy). Deterministic (fixed seeds)."""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 1600, 1200

def noise(rng, shape, sigma): return rng.normal(0, sigma, shape)

def finish(arr, rng, grain, blur, path):
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur))
    a = np.asarray(img).astype(np.float32)
    a += noise(rng, a.shape, grain)            # sensor-like noise after blur
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(path, quality=88, subsampling=0)

def vignette(a, strength):
    y, x = np.mgrid[0:H, 0:W]
    d = np.hypot((x - W / 2) / (W / 2), (y - H / 2) / (H / 2))
    return a * (1 - strength * np.clip(d, 0, 1.4) ** 2)[..., None]

def pet():
    rng = np.random.default_rng(1)
    # noisy, blurry warm-grey background (sofa/wall) with soft light from the left
    base = np.zeros((H, W, 3), np.float32) + np.array([150, 135, 120], np.float32)
    base += noise(rng, (H // 8, W // 8, 1), 18).repeat(8, 0).repeat(8, 1)
    base *= (0.75 + 0.5 * np.linspace(1, 0, W))[None, :, None]
    bg = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(10))
    d = ImageDraw.Draw(bg)
    fur = (186, 128, 70)
    # body, head, ears, tail, legs
    d.ellipse([380, 640, 1220, 1130], fill=fur)
    d.ellipse([950, 300, 1380, 740], fill=fur)
    d.polygon([(990, 360), (1010, 170), (1130, 320)], fill=fur)
    d.polygon([(1230, 320), (1330, 170), (1370, 400)], fill=fur)
    d.polygon([(1010, 340), (1020, 220), (1100, 320)], fill=(225, 160, 150))
    d.polygon([(1250, 340), (1320, 230), (1345, 390)], fill=(225, 160, 150))
    d.line([(400, 900), (150, 760), (130, 560)], fill=fur, width=70, joint="curve")
    d.ellipse([480, 1020, 650, 1150], fill=(170, 115, 62)); d.ellipse([900, 1020, 1070, 1150], fill=(170, 115, 62))
    # chest / muzzle patches
    d.ellipse([1050, 540, 1290, 760], fill=(236, 220, 196)); d.ellipse([1060, 520, 1270, 700], fill=(240, 226, 204))
    # eyes, nose, mouth, whiskers
    for cx in (1090, 1250):
        d.ellipse([cx - 32, 450 - 24, cx + 32, 450 + 24], fill=(210, 190, 70))
        d.ellipse([cx - 9, 450 - 22, cx + 9, 450 + 22], fill=(20, 20, 20))
    d.polygon([(1150, 540), (1195, 540), (1172, 570)], fill=(200, 110, 110))
    d.line([(1172, 570), (1172, 600), (1140, 615)], fill=(60, 40, 30), width=4)
    d.line([(1172, 600), (1204, 615)], fill=(60, 40, 30), width=4)
    for dy in (-12, 8, 28):
        d.line([(1130, 585 + dy), (990, 570 + dy * 2)], fill=(240, 235, 225), width=3)
        d.line([(1215, 585 + dy), (1360, 570 + dy * 2)], fill=(240, 235, 225), width=3)
    pic = np.asarray(bg).astype(np.float32)
    # fur texture: strokes of varied tone, only where the fur colour is
    mask = (np.abs(pic[..., 0] - 186) < 40) & (pic[..., 2] < 110) & (pic[..., 0] > 150)
    tex = Image.fromarray(np.zeros((H, W), np.uint8)); td = ImageDraw.Draw(tex)
    for _ in range(14000):
        x, y = rng.integers(0, W), rng.integers(0, H); l = rng.integers(10, 30); ang = rng.normal(1.2, 0.35)
        td.line([(x, y), (x + l * np.cos(ang), y + l * np.sin(ang))], fill=int(rng.integers(60, 255)), width=1)
    t = (np.asarray(tex).astype(np.float32) - 128) / 128 * 34
    pic += (t * mask)[..., None]
    # soft shading on the body (light from the left)
    pic *= (0.85 + 0.25 * np.linspace(1, 0, W))[None, :, None]
    finish(vignette(pic, 0.35), rng, 5.0, 1.3, os.path.join(HERE, 'sample-pet.jpg'))

def landscape():
    rng = np.random.default_rng(2)
    y = np.linspace(0, 1, H)[:, None, None]
    sky = (np.array([70, 130, 215]) * (1 - y) + np.array([235, 220, 200]) * y) * np.ones((H, W, 3))
    img = Image.fromarray(sky.astype(np.uint8)); d = ImageDraw.Draw(img)
    for cx, cy in ((300, 220), (900, 140), (1350, 300)):          # clouds
        for _ in range(14):
            ox, oy, r = rng.integers(-110, 110), rng.integers(-25, 25), rng.integers(40, 90)
            d.ellipse([cx + ox - r, cy + oy - r * .6, cx + ox + r, cy + oy + r * .6], fill=(246, 246, 250))
    img = img.filter(ImageFilter.GaussianBlur(9)); d = ImageDraw.Draw(img)
    xs = np.arange(0, W + 20, 20)
    far = 620 + 70 * np.sin(xs / 210) + 40 * np.sin(xs / 83 + 1)
    d.polygon([(0, H)] + list(zip(xs, far)) + [(W, H)], fill=(96, 120, 150))
    near = 760 + 60 * np.sin(xs / 330 + 2) + 25 * np.sin(xs / 97)
    d.polygon([(0, H)] + list(zip(xs, near)) + [(W, H)], fill=(78, 130, 62))
    # house
    d.rectangle([260, 640, 560, 840], fill=(205, 175, 140)); d.polygon([(235, 645), (410, 520), (585, 645)], fill=(150, 60, 50))
    d.rectangle([380, 730, 440, 840], fill=(95, 60, 40))
    for wx in (290, 480): d.rectangle([wx, 680, wx + 55, 735], fill=(170, 210, 235)); d.line([(wx + 27, 680), (wx + 27, 735)], fill=(250, 250, 250), width=3)
    d.rectangle([490, 530, 525, 600], fill=(130, 90, 80))
    # tree
    d.rectangle([1090, 640, 1135, 920], fill=(90, 62, 40))
    for _ in range(9):
        ox, oy, r = rng.integers(-110, 110), rng.integers(-110, 90), rng.integers(70, 120)
        d.ellipse([1112 + ox - r, 560 + oy - r, 1112 + ox + r, 560 + oy + r], fill=(int(rng.integers(40, 70)), int(rng.integers(100, 140)), int(rng.integers(40, 60))))
    # path
    d.polygon([(380, 840), (440, 840), (800, H), (500, H)], fill=(190, 170, 130))
    pic = np.asarray(img).astype(np.float32)
    # textured grass: blades below the near-hill line
    gr = Image.fromarray(np.zeros((H, W), np.uint8)); gd = ImageDraw.Draw(gr)
    for _ in range(30000):
        x = int(rng.integers(0, W)); yy = int(rng.integers(780, H)); l = int(rng.integers(8, 26))
        gd.line([(x, yy), (x + rng.integers(-5, 6), yy - l)], fill=int(rng.integers(30, 255)), width=1)
    g = (np.asarray(gr).astype(np.float32) - 128) / 128 * 40
    green = (pic[..., 1] > pic[..., 0] + 25) & (pic[..., 1] > pic[..., 2] + 20)
    pic += (g * green)[..., None] * np.array([0.6, 1.0, 0.5])
    finish(vignette(pic, 0.25), rng, 4.0, 1.0, os.path.join(HERE, 'sample-landscape.jpg'))

if __name__ == '__main__':
    pet(); landscape(); print('wrote sample-pet.jpg, sample-landscape.jpg')
