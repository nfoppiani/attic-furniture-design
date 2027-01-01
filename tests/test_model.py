"""Checks on the geometry that will actually be cut."""

import io
import json
from itertools import combinations

import ezdxf
import pytest
from build123d import Align, Box, Location
from shapely.geometry import Point, Polygon

from alcove import engine
from alcove.cad import solid
from alcove.engine import ROOT, build, call, drawings, joints

LIB, WAR = {"build_what": "Solo libreria"}, {"build_what": "Solo guardaroba"}
CABINET = {"hanging_front": "Armadio chiuso fino in alto", "wardrobe_front": "Ante a cerniera", "wardrobe_depth": 330}
VARIANTS = {
    "library": LIB,
    "wardrobe": WAR,
    "cardboard": {**LIB, **json.loads((ROOT / "params" / "cardboard.json").read_text())},
    "library-triangle": {**LIB, "end_style": "A triangolo"},
    "wardrobe-triangle": {**WAR, "end_style": "A triangolo"},
    "library-solid": {**LIB, "end_style": "Fianco pieno"},
    "wardrobe-openings": {**WAR, "end_style": "Fianco con aperture"},
    "library-12mm": {**LIB, "material_thickness": 12},
    "wardrobe-12mm-deep": {**WAR, "material_thickness": 12, "wardrobe_depth": 400, "wardrobe_height": 1200},
    "default": json.loads((ROOT / "params" / "wood.json").read_text()),
    "cabinet-symmetric": {**WAR, **CABINET, "movable_shelves": 5, "wardrobe_height": 1055},
    "ends-independent": {**WAR, "end_match": "Indipendenti"},
    "small-bed": {**LIB, "bed_length": 700, "bed_width": 450},
    "no-beams": {**LIB, "beam_height": 0, "brace_height": 0, "load": 8},
    "wardrobe-hinged": {**WAR, "wardrobe_front": "Ante a cerniera"},
    "wardrobe-hinged-12mm": {**WAR, "wardrobe_front": "Ante a cerniera", "material_thickness": 12, "end_style": "Fianco pieno"},
    "wardrobe-sliding": {**WAR, "wardrobe_front": "Ante scorrevoli"},
    "cabinet": {**WAR, **CABINET},
    "cabinet-cardboard": {**json.loads((ROOT / "params" / "cardboard.json").read_text()), **WAR},
    "cabinet-open-shelves-solid-end": {**WAR, **CABINET, "wardrobe_front": "Aperto", "end_style": "Fianco pieno", "bed_length": 1500, "bed_width": 900},
    "cabinet-12mm-triangle": {**WAR, **CABINET, "material_thickness": 12, "end_style": "A triangolo", "wardrobe_depth": 340},
    "cabinet-steeper-ceiling": {**WAR, **CABINET, "slope_drop": 180, "slope_run": 320, "rod_height": 1950},
    "wardrobe-fine-pitch": {**WAR, "wardrobe_pitch": 40},
    "fine-pitch": {**LIB, "pitch": 40, "movable_shelves": 5},
    "sticking-out": {**LIB, "front_recess": -60},
    "library-narrow-deep": {**LIB, "front_recess": -200, "lib_short": 300},
    "wardrobe-narrow-flush": {**WAR, "wardrobe_front": "Ante a cerniera", "wardrobe_depth": 195, "wardrobe_short": 500},
    "cabinet-narrow": {**WAR, **CABINET, "wardrobe_short": 300},
    "two-fixed-low-room": {**LIB, "alcove_height": 2000, "fixed_shelves": 2, "movable_shelves": 3},
}


def polygon(shape: dict) -> Polygon:
    body = Polygon(shape["outline"], shape["holes"])
    for c in shape["circles"]:
        body = body.difference(Point(c["x"], c["y"]).buffer(c["r"]))
    return body


@pytest.mark.parametrize("name", VARIANTS)
def test_outlines_are_valid_and_holes_do_not_touch(name):
    for part in build(VARIANTS[name])["parts"]:
        outline = Polygon(part["outline"])
        assert outline.is_valid, part["id"]
        holes = [Polygon(h) for h in part["holes"]]
        holes += [Point(c["x"], c["y"]).buffer(c["r"]) for c in part["circles"]]
        for hole in holes:
            assert outline.contains(hole), part["id"]
            assert hole.distance(outline.exterior) > 3, part["id"]
        for a, b in combinations(holes, 2):
            assert a.distance(b) > 3, (part["id"], a.bounds, b.bounds)


@pytest.mark.parametrize("name", VARIANTS)
def test_solids_do_not_collide(name):
    # Without interference, mating parts touch but must not overlap.
    solids = [solid(p) for p in build({**VARIANTS[name], "press_fit": 0})["parts"]]
    boxes = [s.bounding_box() for s in solids]
    for (a, ba), (b, bb) in combinations(zip(solids, boxes), 2):
        if any(getattr(ba.max, k) <= getattr(bb.min, k) or getattr(bb.max, k) <= getattr(ba.min, k) for k in "XYZ"):
            continue
        common = a & b
        volume = sum(s.volume for s in common.solids()) if common else 0
        assert volume < 1, (a.label, b.label, volume)


@pytest.mark.parametrize("name", VARIANTS)
def test_stays_in_its_niche_and_clears_the_zoccoletto(name):
    model = build(VARIANTS[name])
    p, room = model["params"], model["room"]
    for part in model["parts"]:
        box = solid(part).bounding_box()
        front, back = -box.min.Y, -box.max.Y
        library = part["module"] == "lib"
        x0, x1 = (0, room["doorX"] - p["lib_short"]) if library else (room["rightX"] + p["wardrobe_short"], room["endX"])
        depth = room["leftDepth"] - p["front_recess"] if library else p["wardrobe_depth"]
        height = p["alcove_height"] if library or part["module"] == "war3" else p["wardrobe_height"] + 15
        assert x0 <= box.min.X and box.max.X <= x1, part["id"]
        assert p["back_gap"] - 1e-6 <= back and front <= depth + 1e-6, part["id"]
        assert -1e-6 <= box.min.Z and box.max.Z <= height + 1e-6, part["id"]
        if box.min.Z < p["zoccoletto_height"]:
            # Only what is lower than the zoccoletto has to stay clear of it.
            zoccoletto = Box(1e4, 1e3, p["zoccoletto_height"] + 2, align=(Align.CENTER, Align.MIN, Align.MIN)).move(Location((0, -p["zoccoletto_thickness"] - 2, 0)))
            overlap = solid(part) & zoccoletto
            assert not overlap or sum(s.volume for s in overlap.solids()) < 1, part["id"]
            wall = box.min.X if library else room["endX"] - box.max.X
            assert wall >= p["zoccoletto_thickness"], part["id"]


@pytest.mark.parametrize("name", ["wardrobe-hinged", "wardrobe-hinged-12mm", "wardrobe-sliding", "wardrobe-narrow-flush", "cabinet", "cabinet-narrow", "cabinet-12mm-triangle"])
def test_doors_open_without_hitting_anything(name):
    from shapely.affinity import rotate, translate
    from shapely.geometry import box as rectangle

    parts = build(VARIANTS[name])["parts"]

    def footprint(part):
        b = solid(part).bounding_box()
        return rectangle(b.min.X, b.min.Y, b.max.X, b.max.Y)

    doors = [p for p in parts if "motion" in p]
    assert len(doors) == (6 if "cabinet" in name else 4)
    for door in doors:
        # Everything at door height except the two shelves that hold the door.
        others = [footprint(p) for p in parts if p["module"] == door["module"] and p["kind"] in ("side", "movable", "beam", "clip") and not p["id"].endswith("post-1")]
        others += [footprint(p) for p in doors if p is not door and p["module"] == door["module"] and "shift" in p["motion"]]
        for step in range(0, 19):
            leaf = footprint(door)
            if "pivot" in door["motion"]:
                leaf = rotate(leaf, door["motion"]["turn"] * step / 18, origin=tuple(door["motion"]["pivot"][:2]), use_radians=True)
            else:
                leaf = translate(leaf, door["motion"]["shift"] * step / 18)
            assert all(leaf.intersection(o).area < 1 for o in others), (door["id"], step)


@pytest.mark.parametrize("name", ["cabinet", "cabinet-open-shelves-solid-end", "cabinet-narrow", "cabinet-12mm-triangle", "cabinet-steeper-ceiling"])
def test_cabinet_follows_the_ceiling_and_encloses_the_hangers(name):
    model = build(VARIANTS[name])
    p, room, rod = model["params"], model["room"], model["rod"]
    start = room["endX"] - p["slope_run"]
    for part in (q for q in model["parts"] if q["module"] == "war3"):
        for a, b in part["outline"]:
            x, _, z = (o + a * u + b * v for o, u, v in zip(part["origin"], part["u"], part["v"]))
            ceiling = p["alcove_height"] - max(0, x - start) * p["slope_drop"] / p["slope_run"]
            assert z <= ceiling - 10, part["id"]
    upper = next(m for m in model["modules"] if m["key"] == "war3")
    assert upper["inner"][0] < rod["from"] < rod["to"] < upper["inner"][1]
    assert upper["top"] - 100 > rod["height"]


def test_shallow_cabinet_is_refused():
    texts = [c["text"] for c in build({**CABINET, "wardrobe_depth": 250})["checks"] if c["level"] == "fail"]
    assert any("32,0 cm" in text for text in texts), texts


def test_parameter_names_are_unique():
    schema = json.loads(engine._context().eval("JSON.stringify(AlcoveModel.SCHEMA)"))
    keys = [s["key"] for s in schema]
    assert len(keys) == len(set(keys))


def test_measurements_start_at_the_zoccoletto_face():
    room = build()["room"]
    assert (room["doorX"], room["leftDepth"]) == (795, 215)
    assert room["endX"] - room["rightX"] == 1395 + 15


@pytest.mark.parametrize("style", ["Arrotondata", "Fianco pieno"])
def test_furniture_still_fits_when_the_room_is_smaller_than_measured(style):
    model = build({"end_style": style})
    room = model["room"]
    for part in model["parts"]:
        box = solid(part).bounding_box()
        if part["module"] == "lib":
            assert box.max.X <= room["doorX"] - 10, part["id"]
            if "spacer" not in part["id"]:
                assert box.max.Z <= room["height"] - 20, part["id"]
        else:
            assert box.min.X >= room["rightX"] + 10, part["id"]
        assert -box.max.Y >= 8 - 1e-6, part["id"]


def test_library_fits_large_textbooks_everywhere():
    levels = build()["modules"][0]["levels"]
    assert min(level["clear"] for level in levels[:-1]) >= 250


@pytest.mark.parametrize("name", VARIANTS)
def test_sheets_hold_every_part_without_overlap(name):
    model = build(VARIANTS[name])
    assert not [c for c in model["checks"] if c["level"] == "fail"]
    assert sum(len(s["items"]) for s in model["sheets"]) == len(model["parts"])
    for sheet in model["sheets"]:
        placed = [Polygon([(x + i["x"], y + i["y"]) for x, y in i["shape"]["outline"]],
                          [[(x + i["x"], y + i["y"]) for x, y in h] for h in i["shape"]["holes"]]) for i in sheet["items"]]
        for shape in placed:
            x0, y0, x1, y1 = shape.bounds
            assert x0 >= 0 and y0 >= 0 and x1 <= sheet["w"] and y1 <= sheet["h"]
        for a, b in combinations(placed, 2):
            assert a.distance(b) > 2


def test_moving_shelves_never_changes_a_cut_part():
    # Shelves can only be rearranged later if no other part depends on their height.
    def cut(**heights):
        return sorted(json.dumps([p["name"], p["outline"], p["holes"]]) for p in build(heights)["parts"])

    assert cut() == cut(shelf_heights=[450, 800, 1400, 2000], wardrobe_heights=[300, 700])


def test_kerf_compensation_gives_the_requested_press_fit():
    p = {"material_thickness": 9, "press_fit": 0.1, "kerf": 0.2}
    shelf = next(i["shape"] for s in build(p)["sheets"] for i in s["items"] if i["shape"]["id"] == "lib-shelf-bottom")
    widths = []
    for hole in shelf["holes"]:
        x0, y0, x1, y1 = Polygon(hole).bounds
        widths.append(min(x1 - x0, y1 - y0))
    # Drawn 0.2 mm smaller; the beam then widens the slot to 8.9 mm.
    assert widths == pytest.approx([8.7] * 2)


def test_nothing_is_screwed_to_the_wall_that_hides_the_door():
    screws = build()["screws"]
    assert {f["where"] for f in screws if f["module"] == "lib"} == {"Muro laterale sinistro", "Soffitto"}
    assert {f["where"] for f in screws if f["module"] != "lib"} == {"Muro laterale destro", "Parete di fondo"}


@pytest.mark.parametrize("name", VARIANTS)
def test_every_screw_runs_through_a_hole_and_is_short_enough(name):
    model = build(VARIANTS[name])
    p = model["params"]
    centres = []
    for part in (q for q in model["parts"] if "spacer" not in q["id"]):
        for c in part["circles"]:
            centres.append([o + c["x"] * u + c["y"] * v for o, u, v in zip(part["origin"], part["u"], part["v"])])
    assert len(centres) == len(model["screws"])
    for f in model["screws"]:
        axis = [i for i in range(3) if f["dir"][i]][0]
        others = [i for i in range(3) if i != axis]
        assert any(all(abs(c[i] - f["head"][i]) < 0.01 for i in others) and abs(c[axis] - f["head"][axis]) < 20 for c in centres), f["id"]
        assert p["plug_length"] <= f["embed"] < f["drill"] <= p["max_drill_depth"]


@pytest.mark.parametrize("name", VARIANTS)
def test_screw_heads_never_block_a_movable_shelf(name):
    model = build(VARIANTS[name])
    t = model["stats"]["thickness"]
    allowed = {m["key"]: m["allowed"] for m in model["modules"]}
    for f in (f for f in model["screws"] if "laterale" in f["where"]):
        for z in allowed[f["module"]]:
            assert not z - 8 < f["head"][2] < z + t + 8, (f["id"], z)


@pytest.mark.parametrize("name", ["library", "wardrobe", "wardrobe-triangle", "wardrobe-hinged", "wardrobe-sliding", "cabinet"])
def test_drawings_show_every_measurement(name):
    from xml.etree import ElementTree

    result = drawings(VARIANTS[name])
    assert len(result["sheets"]) == 6
    for sheet in result["sheets"]:
        ElementTree.fromstring(sheet["svg"])
        assert "NaN" not in sheet["svg"] and "undefined" not in sheet["svg"]
    survey = result["sheets"][0]["svg"] + result["sheets"][1]["svg"]
    for value in ("78,0", "20,0", "95,0", "139,5", "17,0", "231,0", "220,0"):
        assert value in survey


def test_dxf_is_readable():
    model = build()
    document = ezdxf.read(io.StringIO(call("sheetDXF", model["sheets"][0])))
    assert not document.audit().errors
    outer = [e for e in document.modelspace() if e.dxf.layer in ("2_NESTED_PARTS", "4_OUTLINES")]
    assert len(outer) == len(model["sheets"][0]["items"])


def test_parts_inside_openings_are_cut_before_the_openings():
    nested = 0
    for sheet in build()["sheets"]:
        outlines = [(i, Polygon([(x + i["x"], y + i["y"]) for x, y in i["shape"]["outline"]])) for i in sheet["items"]]
        for item, shape in outlines:
            inside = any(Polygon(o.exterior).contains(shape) for other, o in outlines if other is not item)
            assert item["nested"] == inside, item["shape"]["id"]
            nested += inside
    assert nested > 0


@pytest.mark.parametrize("bad", [{"nope": 1}, {"scale": 0}, {"end_style": "x"}, {"color": "red"}, {"edge": "x"}, {"alcove_width": None}])
def test_bad_parameters_are_rejected(bad):
    with pytest.raises(Exception):
        build(bad)


def test_every_parameter_has_a_level():
    levels = json.loads(engine._context().eval("JSON.stringify(AlcoveModel.SCHEMA.map(function (s) { return AlcoveModel.LEVELS[s.group] || null; }))"))
    assert set(levels) == {"concept", "main", "detail", "make", "measure"}


@pytest.mark.parametrize("name", VARIANTS)
def test_close_ups_show_the_real_parts(name):
    from shapely.geometry import box as rectangle

    parts = {p["id"]: p for p in build(VARIANTS[name])["parts"]}
    result = joints(VARIANTS[name])
    assert {g["name"] for g in result["catalogue"]["parts"]} >= {n for j in result["joints"] for n in j["names"]}
    assert sum(g["count"] for g in result["catalogue"]["parts"]) == len(parts)
    assert all(g["role"] for g in result["catalogue"]["parts"])
    for joint in result["joints"]:
        assert joint["pieces"] and "undefined" not in json.dumps(joint) and "NaN" not in json.dumps(joint)
        for piece in joint["pieces"]:
            whole = polygon(parts[piece["id"]])
            shown = [Polygon(s["outline"], s["holes"]) for s in piece["shapes"]]
            assert all(s.is_valid for s in shown), (joint["key"], piece["id"])
            x0, y0, x1, y1 = (min(s.bounds[0] for s in shown), min(s.bounds[1] for s in shown), max(s.bounds[2] for s in shown), max(s.bounds[3] for s in shown))
            expected = whole.intersection(rectangle(x0, y0, x1, y1)).area
            assert sum(s.area for s in shown) == pytest.approx(expected, rel=0.002, abs=2), (joint["key"], piece["id"])


def test_back_screws_are_backed_by_spacers():
    model = build(VARIANTS["cabinet"])
    for f in (f for f in model["screws"] if f["where"] == "Parete di fondo"):
        stack = [p for p in model["parts"] if "back-spacer" in p["id"] and p["module"] == f["module"] and abs(p["origin"][0] + p["u"][0] * 20 - f["head"][0]) < 0.01]
        gap = f["through"] - model["stats"]["thickness"]
        assert gap - sum(p["thickness"] for p in stack) < model["stats"]["thickness"]


def span(part: dict, axis: int) -> tuple[float, float]:
    b = solid(part).bounding_box()
    return (tuple(b.min)[axis], tuple(b.max)[axis])


@pytest.mark.parametrize("name", VARIANTS)
def test_everything_that_should_carry_weight_reaches_the_floor(name):
    for part in build(VARIANTS[name])["parts"]:
        low = part["id"].endswith("-1") and not part["id"].startswith("war3")
        if low and ("side-end" in part["id"] or "post" in part["id"] or "foot" in part["id"] or "war2-side-wall" in part["id"]):
            assert abs(span(part, 2)[0]) < 1e-6, part["id"]


@pytest.mark.parametrize("name", ["library", "wardrobe", "cabinet", "cabinet-12mm-triangle", "sticking-out"])
def test_the_post_cannot_come_off_once_the_furniture_is_in_place(name):
    model = build(VARIANTS[name])
    posts = [q for q in model["parts"] if "-post-" in q["id"]]
    assert posts
    for post in posts:
        back = -span(post, 1)[1]
        depths = {round(x, 3) for x, _ in post["outline"]}
        assert 50 / 2 in depths and back < 50 / 2 - 10, post["id"]


@pytest.mark.parametrize("name", VARIANTS)
def test_side_screws_stay_away_from_the_corner_of_the_wall(name):
    model = build(VARIANTS[name])
    for f in (f for f in model["screws"] if "laterale" in f["where"]):
        depth = model["room"]["leftDepth" if f["module"] == "lib" else "rightDepth"]
        assert -f["head"][1] >= 60 and depth + f["head"][1] >= 60, f["id"]


@pytest.mark.parametrize("name", ["wardrobe-hinged", "cabinet", "cabinet-12mm-triangle"])
def test_lower_doors_can_be_lifted_out_and_every_door_has_a_stop(name):
    model = build({**VARIANTS[name], "press_fit": 0})
    t = model["stats"]["thickness"]
    for door in (q for q in model["parts"] if "motion" in q):
        raised = solid(door).moved(Location((0, 0, t)))
        for part in model["parts"]:
            # The fascia is taken off first: it only drops into the top shelf.
            if part["id"] == door["id"] or "fascia" in part["id"]:
                continue
            common = raised & solid(part)
            assert not common or sum(s.volume for s in common.solids()) < 1, (door["id"], part["id"])
        stops = [q for q in model["parts"] if q["module"] == door["module"] and "-stop-" in q["id"]]
        assert len(stops) == 2
        for stop in stops:
            gap = span(door, 1)[1]   # the back face of the door
            assert 0 < span(stop, 1)[0] - gap < 2
            a, b = span(stop, 0), span(door, 0)
            assert min(a[1], b[1]) - max(a[0], b[0]) > 20


@pytest.mark.parametrize("position", ["Scaffali a gradoni", "Ripiani sospesi a cavi", "Comodino semplice"])
def test_divider_is_a_study_apart_from_the_cut_parts(position):
    plain, model = build({**CABINET}), build({**CABINET, "divider": position, "sleep_shift": 300})
    assert model["parts"] == plain["parts"] and model["sheets"] == plain["sheets"]
    study, p = model["study"], model["params"]
    x0, x1, y0, y1 = study["box"]
    boxes = []
    for part in study["parts"]:
        o, u, v, t = part["origin"], part["u"], part["v"], part["thickness"]
        w, h = part["outline"][2]
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
        far = [o[i] + u[i] * w + v[i] * h + n[i] * t for i in range(3)]
        boxes.append([sorted((o[i], far[i])) for i in range(3)])
    for (xa, xb), (ya, yb), (za, zb) in boxes:
        assert x0 - 0.01 <= xa and xb <= x1 + 0.01 and -y1 - 0.01 <= ya and yb <= -y0 + 0.01
        assert za >= 0 and zb <= study["height"] + 0.01
    for a, b in combinations(boxes, 2):
        assert any(min(a[i][1], b[i][1]) - max(a[i][0], b[i][0]) < 0.01 for i in range(3)), "boards overlap"


def test_divider_checks_report_conflicts():
    def levels(**more):
        return {c["text"]: c["level"] for c in build({**CABINET, "divider": "Scaffali a gradoni", **more})["study"]["checks"]}
    assert "fail" not in levels(sleep_shift=300).values()
    assert not any("scomodo" in k for k in levels(sleep_shift=300))
    assert any("non entra" in k and v == "fail" for k, v in levels(sleep_shift=0).items())
    assert any("scomodo" in k and v == "warn" for k, v in levels(sleep_shift=300, stair_rows=5).items())


@pytest.mark.parametrize("kind, key", [("Scaffali a gradoni", "stair_out"), ("Ripiani sospesi a cavi", "hang_out"), ("Comodino semplice", "night_out")])
def test_divider_moves_away_from_the_wall(kind, key):
    near, far = (build({**CABINET, "divider": kind, "sleep_shift": 300, key: v})["study"] for v in (100, 400))
    assert far["box"][:2] == near["box"][:2]
    assert [b - a for a, b in zip(near["box"][2:], far["box"][2:])] == pytest.approx([300, 300])
    for a, b in zip(near["parts"], far["parts"]):
        assert b["origin"][1] == pytest.approx(a["origin"][1] - 300)
    tips = [c for c in far["checks"] if "ribaltarsi" in c["text"]]
    assert bool(tips) == (key == "stair_out")


@pytest.mark.parametrize("side", ["Solo verso il letto", "Da tutti e due i lati"])
def test_bedside_table_is_open_towards_the_bed(side):
    study = build({"divider": "Comodino semplice", "sleep_shift": 300, "night_open": side, "night_shelves": 3, "night_away": 50})["study"]
    x0, x1, *_ = study["box"]
    across = [q["origin"][0] for q in study["parts"] if q["u"][0] == 0]   # boards standing along the bed
    assert across == ([x0] if side == "Solo verso il letto" else [])
    assert sum("ripiano" in q["name"] for q in study["parts"]) == len(study["slots"]) == 3
    assert all(s["x"] + s["w"] == pytest.approx(x1) for s in study["slots"])


@pytest.mark.parametrize("front, least", [("Aperto", 185), ("Ante a cerniera", 195), ("Ante scorrevoli", 225)])
def test_too_shallow_for_the_doors_is_reported(front, least):
    def crowded(depth):
        return any("poco profondo" in c["text"] for c in build({**WAR, "wardrobe_front": front, "wardrobe_depth": depth})["checks"])
    assert not crowded(least)
    assert least == 185 or crowded(least - 5)


@pytest.mark.parametrize("flat", [False, True])
def test_quote_request_matches_the_sheets(flat):
    model = build({})
    request = call("quote", model, flat)
    assert len(request["files"]) == model["stats"]["sheet_count"] + 1
    assert f"{model['stats']['sheet_count']} pannelli" in request["text"]
    total, shapes = 0, 0
    for file in request["files"][:-1]:
        document = ezdxf.read(io.StringIO(file["text"]))
        assert document.dxfversion == "AC1009"
        entities = list(document.modelspace())
        assert ({e.dxf.layer for e in entities} == {"TAGLIO"}) == flat
        shapes += len(entities)
        for e in entities:
            if e.dxftype() == "CIRCLE":
                total += 2 * 3.14159265 * e.dxf.radius
            else:
                assert e.is_closed
                total += Polygon([(v.dxf.location.x, v.dxf.location.y) for v in e.vertices]).exterior.length
    assert shapes == request["shapes"]
    assert total / 1000 == pytest.approx(request["cut_m"], rel=1e-4)


def world_levels(model, module, kind):
    """Undersides of the shelves. A part may be drawn from either face, so look at where its thickness goes."""
    parts = [q for q in model["parts"] if q["module"] == module and kind in q["id"] and "beam" not in q["id"] and "clip" not in q["id"]]
    return sorted(q["origin"][2] + min(0, q["u"][0] * q["v"][1] - q["u"][1] * q["v"][0]) * q["thickness"] for q in parts)


@pytest.mark.parametrize("fixed, movable", [(1, 4), (1, 5), (1, 6), (0, 3), (2, 5), (1, 9)])
def test_library_shelves_are_evenly_spaced(fixed, movable):
    levels = world_levels(build({**LIB, "fixed_shelves": fixed, "movable_shelves": movable}), "lib", "lib-shelf-")
    gaps = [b - a for a, b in zip(levels, levels[1:])]
    assert len(gaps) == fixed + movable + 1
    assert max(gaps) - min(gaps) < 0.01


def test_open_shelves_match_on_both_sides_of_the_door():
    wood = json.loads((ROOT / "params" / "wood.json").read_text())
    model = build(wood)
    left, right = world_levels(model, "lib", "end-shelf"), world_levels(model, "war2", "end-shelf")
    assert len(right) == 4 and right == pytest.approx(left[:4])
    shape = {m: next(q["outline"] for q in model["parts"] if q["module"] == m and "end-shelf" in q["id"]) for m in ("lib", "war2")}
    size = [[max(a[i] for a in s) - min(a[i] for a in s) for i in (0, 1)] for s in shape.values()]
    assert size[0] == pytest.approx(size[1], abs=0.01)
    inside = world_levels(model, "war1", "war1-shelf-")
    gaps = [b - a for a, b in zip(inside, inside[1:])]
    assert len(gaps) == 4 and max(gaps) - min(gaps) < 0.01
    assert all(c["level"] != "fail" for c in model["checks"])
