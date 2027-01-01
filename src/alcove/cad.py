"""Turn the flat parts of the model into CAD solids."""

from build123d import Compound, Face, Plane, Polyline, Pos, Circle, Solid, Wire, export_step, extrude


def solid(part: dict) -> Solid:
    """Extrude one part and move it to its place in the assembly."""
    outer = Wire(Polyline(*part["outline"], close=True).edges())
    inner = [Wire(Polyline(*hole, close=True).edges()) for hole in part["holes"]]
    inner += [(Pos(c["x"], c["y"]) * Circle(c["r"])).wire() for c in part["circles"]]
    u, v = part["u"], part["v"]
    normal = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
    flat = extrude(Face(outer, inner), amount=part["thickness"], dir=(0, 0, 1))
    placed = Plane(origin=part["origin"], x_dir=u, z_dir=normal) * flat.solids()[0]
    placed.label = part["id"]
    return placed


def write_step(model: dict, path) -> None:
    assembly = Compound(label="alcove-library", children=[solid(p) for p in model["parts"]])
    if not export_step(assembly, str(path)):
        raise RuntimeError(f"Could not write {path}")
