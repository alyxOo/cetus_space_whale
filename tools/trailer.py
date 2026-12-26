"""Joins the pictures of test/plays/trailer.mjs into docs/trailer.webp, the moving picture at the top of the README. Needs Pillow (pip install pillow).
python3 tools/trailer.py [width] [quality] [pictures a second]"""

import sys
from pathlib import Path

from PIL import Image

root = Path(__file__).resolve().parent.parent
width, quality, rate = [int(x) for x in (sys.argv[1:] + ["720", "60", "15"][len(sys.argv) - 1 :])]
files = sorted((root / "shots").glob("trailer-*.jpg"))
if not files:
    sys.exit("There are no pictures yet, see test/plays/trailer.mjs")
pictures = []
for file in files:
    picture = Image.open(file).convert("RGB")
    pictures.append(picture.resize((width, round(width * picture.height / picture.width)), Image.LANCZOS))
target = root / "docs" / "trailer.webp"
pictures[0].save(target, save_all=True, append_images=pictures[1:], duration=round(1000 / rate), loop=0, quality=quality, method=6)
print(f"{target}: {len(pictures)} pictures, {target.stat().st_size / 1e6:.1f} MB")
