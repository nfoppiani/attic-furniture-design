"""Command line: `alcove build params/wood.json` writes everything needed to view and cut."""

import argparse
import csv
import json
import sys
import zipfile
from pathlib import Path

from .engine import ROOT, build, call, drawings


def viewer_html(params: dict, workshop: bool = False) -> str:
    """Bundle the viewer, the model and three.js into one offline page, with or without the technical parts."""
    html = (ROOT / "viewer" / "template.html").read_text()
    for marker, path in {
        "/*{{THREE}}*/": "viewer/vendor/three.min.js",
        "/*{{ORBIT}}*/": "viewer/vendor/OrbitControls.js",
        "/*{{MODEL}}*/": "model/model.js",
        "/*{{DRAWINGS}}*/": "model/drawings.js",
        "/*{{JOINTS}}*/": "model/joints.js",
    }.items():
        html = html.replace(marker, (ROOT / path).read_text())
    presets = {p.stem: json.loads(p.read_text()) for p in sorted((ROOT / "params").glob("*.json"))}
    data = json.dumps({"initial": params, "presets": presets, "workshop": workshop}).replace("<", "\\u003c")
    return html.replace("/*{{DATA}}*/", f"var DATA = {data};")


def write_sheets(sheets: list, out: Path, stem: str) -> None:
    for i, sheet in enumerate(sheets, 1):
        (out / f"{stem}-{i:02}.dxf").write_text(call("sheetDXF", sheet))
        (out / f"{stem}-{i:02}.svg").write_text(call("sheetSVG", sheet))


def main() -> int:
    parser = argparse.ArgumentParser(prog="alcove", description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    cmd = commands.add_parser("build", help="write the viewer, STEP, DXF, SVG and parts list")
    cmd.add_argument("params", type=Path, help="JSON file with the parameters to override")
    cmd.add_argument("-o", "--out", type=Path, help="output folder (default: out/<params name>)")
    cmd.add_argument("--no-step", action="store_true", help="skip the slower CAD export")
    args = parser.parse_args()

    params = json.loads(args.params.read_text())
    model = build(params)
    out = args.out or ROOT / "out" / args.params.stem
    out.mkdir(parents=True, exist_ok=True)
    for old in [*out.glob("sheet-*"), *out.glob("fit-test-*")]:
        old.unlink()

    # One page covers every variant and scale, so scale models only get cutting files.
    if model["params"]["scale"] == 1:
        (out / "index.html").write_text(viewer_html(params))
        (out / "officina.html").write_text(viewer_html(params, workshop=True))
    write_sheets(model["sheets"], out, "sheet")
    write_sheets(call("coupon", params)["sheets"], out, "fit-test")
    for name, flat in (("preventivo", False), ("preventivo-un-livello", True)):
        request = call("quote", model, flat)
        with zipfile.ZipFile(out / f"{name}.zip", "w", zipfile.ZIP_DEFLATED) as archive:
            for file in [{"name": "richiesta.txt", "text": request["text"]}, *request["files"]]:
                archive.writestr(file["name"], file["text"])
    (out / "disegni.html").write_text(drawings(params)["page"])
    with (out / "parts.csv").open("w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["part", "count", "length_mm", "width_mm", "thickness_mm"])
        for row in model["bom"]:
            size = [round(row[k] * model["params"]["scale"], 1) for k in ("length", "width")]
            writer.writerow([row["name"], row["count"], *size, model["params"]["material_thickness"]])
    if not args.no_step:
        from .cad import write_step

        write_step(model, out / "library.step")

    stats = model["stats"]
    print(f"{stats['part_count']} parts on {stats['sheet_count']} sheets, written to {out}")
    for item in model["checks"]:
        print(f"  [{item['level']}] {item['text']}")
    return int(any(c["level"] == "fail" for c in model["checks"]))


if __name__ == "__main__":
    sys.exit(main())
