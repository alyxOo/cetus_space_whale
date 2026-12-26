"""Joins the pictures of test/plays/trailer.mjs into docs/trailer.avif, the moving picture at the top of the README. Needs Pillow 11.3 (pip install pillow).
python3 tools/trailer.py [width] [quality] [pictures a second]"""

import sys
from pathlib import Path

from PIL import Image

root = Path(__file__).resolve().parent.parent
width, quality, rate = [int(x) for x in (sys.argv[1:] + ["1280", "45", "30"][len(sys.argv) - 1 :])]
files = sorted((root / "shots").glob("trailer-*.jpg"))
if not files:
    sys.exit("There are no pictures yet, see test/plays/trailer.mjs")


def picture(file):
    whole = Image.open(file).convert("RGB")
    return whole if whole.width == width else whole.resize((width, round(width * whole.height / whole.width)), Image.LANCZOS)


target = root / "docs" / "trailer.avif"
others = (picture(file) for file in files[1:])  # one after the other, together they would fill the memory
picture(files[0]).save(target, save_all=True, append_images=others, duration=round(1000 / rate), quality=quality, speed=6)
print(f"{target}: {len(files)} pictures, {target.stat().st_size / 1e6:.1f} MB")
