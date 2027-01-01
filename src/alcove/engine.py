"""Run the JavaScript in model/ from Python, so the geometry is only defined once."""

import atexit
import json
from functools import cache
from pathlib import Path

from py_mini_racer import MiniRacer

ROOT = Path(__file__).resolve().parents[2]


@cache
def _context() -> MiniRacer:
    context = MiniRacer()
    atexit.register(context.close)   # left open, it sometimes hangs when Python exits
    for name in ("model.js", "drawings.js", "joints.js"):
        context.eval((ROOT / "model" / name).read_text())
    return context


def call(function: str, *args):
    """Call AlcoveModel.<function> with JSON-compatible arguments."""
    arguments = ",".join(json.dumps(a) for a in args)
    return json.loads(_context().eval(f"JSON.stringify(AlcoveModel.{function}({arguments}))"))


def build(params: dict | None = None, layout: list | None = None) -> dict:
    return call("build", params or {}, layout)


def drawings(params: dict | None = None) -> dict:
    """Return the print-ready page and the separate sheets."""
    context = _context()
    built = f"AlcoveModel.build({json.dumps(params or {})})"
    script = f"(function () {{ var m = {built}; return JSON.stringify({{page: AlcoveDrawings.page(m), sheets: AlcoveDrawings.sheets(m)}}); }})()"
    return json.loads(context.eval(script))


def joints(params: dict | None = None) -> dict:
    """Return the close-ups of the joints and the catalogue of distinct parts."""
    script = f"(function () {{ var m = AlcoveModel.build({json.dumps(params or {})}); return JSON.stringify({{joints: AlcoveJoints.joints(m), catalogue: AlcoveJoints.catalogue(m)}}); }})()"
    return json.loads(_context().eval(script))
