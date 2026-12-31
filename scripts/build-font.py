#!/usr/bin/env python3
"""Rebuild garden/intro/assets/garden.woff2 from PretendardVariable.woff2 covering 100% of public copy."""
import os
import re
import sys
from pathlib import Path
from fontTools.subset import main as subset_main
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
HOME = Path.home()
SRC_CANDIDATES = [
    os.environ.get("PRETENDARD_SRC", ""),
    str(HOME / "projects" / "classroom-hub" / "kpop-2013" / "assets" / "PretendardVariable.woff2"),
    str(HOME / "projects" / "classroom-hub" / "western-music-history" / "fonts" / "PretendardVariable.woff2"),
]
SRC = next((Path(p) for p in SRC_CANDIDATES if p and Path(p).is_file()), None)
if not SRC:
    sys.exit("PretendardVariable.woff2 not found. Set PRETENDARD_SRC.")

OUT_FONT = ROOT / "garden" / "intro" / "assets" / "garden.woff2"
OUT_CHARS = ROOT / "garden" / "intro" / "assets" / "chars.txt"

TEXT_SOURCES = [
    ROOT / "garden" / "intro" / "index.html",
    ROOT / "garden" / "intro" / "main.js",
    ROOT / "garden" / "intro" / "engine.js",
    ROOT / "garden" / "info.html",
    ROOT / "garden" / "404.html",
    ROOT / "garden" / "site.json",
]

chars = set(chr(c) for c in range(0x20, 0x7F))
chars.update("←↑→↓↗·•—–…‘’“”′″♯♭°×±")

for path in TEXT_SOURCES:
    text = path.read_text(encoding="utf-8")
    for ch in text:
        if ord(ch) >= 0x20 and ch != "\u00a0":
            chars.add(ch)

# Strip unicode escape sequences won't hurt; ensure all Korean Hangul syllables present in sources are included.
sorted_chars = "".join(sorted(chars))
OUT_CHARS.write_text(sorted_chars + "\n", encoding="utf-8")

subset_main([
    str(SRC),
    f"--text-file={OUT_CHARS}",
    "--flavor=woff2",
    "--layout-features=*",
    "--no-hinting",
    f"--output-file={OUT_FONT}",
])

# Verify coverage
font = TTFont(str(OUT_FONT))
cmap = font.getBestCmap()
missing = [ch for ch in sorted_chars if ord(ch) not in cmap and ch not in ("\r", "\n", "\t")]
print(f"Subset built: {OUT_FONT.name} ({OUT_FONT.stat().st_size:,} bytes) | chars={len(sorted_chars)} | missing={len(missing)}")
if missing:
    print("Missing glyphs (likely absent from source font):", "".join(missing))
