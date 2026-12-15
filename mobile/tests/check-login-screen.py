"""Visual check for a release APK on the workflow's 1080 x 2400 Android 35 AVD.

WebView often exposes only a container to UI Automator on the first dump.
Match the three button labels using foreground masks from the manually reviewed
1.3.2 screen, never a player's avatar, device data or the town behind the sheet.
"""
import base64
import json
from pathlib import Path
import sys
import zlib

from PIL import Image, ImageChops

image = Image.open(sys.argv[1]).convert("L")
if image.size != (1080, 2400):
    raise SystemExit("Unexpected emulator viewport")
reference = json.loads(Path(__file__).with_name("login-labels.json").read_text())
for label in ("使用 Google 登录", "邮箱登录", "注册账号"):
    region, encoded = reference[label]
    mask = image.crop(region).point(lambda pixel: 255 if pixel < 133 else 0, mode="1")
    if not mask.getbbox():
        raise SystemExit("Empty label region: " + label)
    mask = mask.crop(mask.getbbox())
    expected = Image.frombytes("1", (150, 21), zlib.decompress(base64.b64decode(encoded)))
    actual = mask.resize(expected.size, Image.Resampling.NEAREST)
    changed = ImageChops.difference(actual.convert("L"), expected.convert("L")).histogram()[255]
    if changed > 0.065 * (expected.width * expected.height):
        raise SystemExit("Unexpected login label: " + label)
    print("Matched", label, "changed pixels:", changed)
