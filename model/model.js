/*
 * Parametric press-fit furniture for the two niches beside a sliding door:
 * a library on the left and a low wardrobe with a clothes rail on the right.
 * This file is the single source of truth for geometry.
 *
 * Plain JavaScript without dependencies. The HTML viewer runs it directly and
 * Python runs it through an embedded engine (src/alcove/engine.py).
 * Texts shown to the user are in Italian.
 *
 * World axes, in mm, seen from the front: x = left to right, z = floor to ceiling,
 * y = into the wall (back wall at y = 0, front of the furniture at negative y).
 *
 * Every part is a flat outline with holes, extruded by the wood thickness, plus
 * a frame: world = origin + a*u + b*v + c*(u x v).
 *
 * The design is always modelled at full size. `scale` only applies to cut files,
 * so a 1:3 model in 3 mm cardboard behaves like a 9 mm design.
 */
var AlcoveModel = (function () {
  "use strict";

  var ALL = "Libreria e guardaroba", LIB = "Solo libreria", WAR = "Solo guardaroba";
  var ROUND = "Arrotondata", TRI = "A triangolo", SOLID = "Fianco pieno", OPEN = "Fianco con aperture";

  var HINGED = "Ante a cerniera", SLIDING = "Ante scorrevoli";
  var NO_DIVIDER = "Niente", STEPS = "Scaffali a gradoni", TABLE = "Comodino semplice", HANGING = "Ripiani sospesi a cavi";
  var SAME = "Simmetrici", OWN = "Indipendenti";
  var BED_SIDE = "Solo verso il letto", BOTH_SIDES = "Da tutti e due i lati";
  var OPEN_RAIL = "Aperta", CABINET = "Armadio chiuso fino in alto";

  function num(key, group, label, def, min, max, step, unit, measure) {
    return { key: key, group: group, label: label, def: def, min: min, max: max, step: step, unit: unit, measure: !!measure };
  }
  function pick(key, group, label, options) { return { key: key, group: group, label: label, def: options[0], options: options, unit: "" }; }

  // `measure` marks values that are still estimates.
  var G = { what: "Cosa costruire", room: "Stanza", left: "Nicchia sinistra", right: "Nicchia destra", rod: "Tubo appendiabiti", lib: "Libreria", war: "Guardaroba", div: "Separazione tra letto e salotto",
    ctxL: "Parete sinistra (contesto)", ctxR: "Parete destra (contesto)", ctxS: "Salotto (contesto)", ctxW: "Lato finestra (contesto)", joint: "Struttura", gaps: "Spazi e tolleranze", screws: "Viti", mat: "Materiale e laser" };
  // When each group matters: the concept first, then the main sizes, the details and the
  // cutting. Groups at level "measure" describe the room, so they are not design choices.
  var LEVELS = {};
  [["concept", [G.what]], ["main", [G.lib, G.war, G.div]], ["detail", [G.joint, G.gaps, G.screws]], ["make", [G.mat]],
    ["measure", [G.room, G.left, G.right, G.rod, G.ctxL, G.ctxR, G.ctxS, G.ctxW]]].forEach(function (l) { l[1].forEach(function (g) { LEVELS[g] = l[0]; }); });
  var SCHEMA = [
    pick("build_what", G.what, "Mobili", [ALL, LIB, WAR]),
    pick("end_style", G.what, "Estremità verso la porta", [ROUND, TRI, SOLID, OPEN]),
    pick("wardrobe_front", G.what, "Chiusura dei ripiani del guardaroba", ["Aperto", HINGED, SLIDING]),
    pick("hanging_front", G.what, "Zona camicie", [OPEN_RAIL, CABINET]),
    pick("divider", G.what, "Tra letto e salotto", [NO_DIVIDER, STEPS, HANGING, TABLE]),

    num("alcove_width", G.left, "Larghezza, dal filo dello zoccoletto", 780, 400, 1600, 1, "mm"),
    num("alcove_depth", G.left, "Profondità, dal filo dello zoccoletto", 200, 170, 600, 1, "mm"),
    num("front_recess", G.lib, "Libreria arretrata dal filo del muro (negativo = sporge)", 5, -200, 40, 1, "mm"),
    pick("end_match", G.lib, "Ripiani aperti ai due lati della porta", [SAME, OWN]),
    num("lib_short", G.lib, "Libreria più stretta della nicchia: spazio libero verso la porta", 0, 0, 300, 5, "mm"),
    num("end_length", G.lib, "Lunghezza dei ripiani aperti verso la porta", 180, 120, 350, 1, "mm"),
    num("fixed_shelves", G.joint, "Libreria: ripiani fissi intermedi", 1, 0, 3, 1, ""),
    num("fixed_shift", G.joint, "Libreria: sposta i ripiani fissi intermedi", 0, -300, 300, 1, "mm"),
    num("movable_shelves", G.lib, "Ripiani mobili", 4, 0, 10, 1, ""),

    num("right_width", G.right, "Larghezza, dal telaio allo zoccoletto", 1395, 700, 2400, 1, "mm"),
    num("right_depth", G.right, "Profondità, dal filo dello zoccoletto", 170, 100, 600, 1, "mm"),
    num("slope_run", G.right, "Soffitto inclinato: inizio dall'angolo", 180, 0, 1000, 5, "mm", true),
    num("slope_drop", G.right, "Soffitto inclinato: abbassamento all'angolo", 100, 0, 800, 5, "mm", true),
    num("wardrobe_height", G.war, "Altezza del mobile basso", 1000, 500, 1600, 5, "mm"),
    num("wardrobe_depth", G.war, "Profondità del mobile dal muro", 230, 185, 600, 5, "mm"),
    num("wardrobe_short", G.war, "Guardaroba più stretto della nicchia: spazio libero verso la porta", 0, 0, 500, 5, "mm"),
    num("wardrobe_end_length", G.war, "Lunghezza dei ripiani aperti verso la porta", 200, 120, 400, 5, "mm"),
    num("wardrobe_shelves", G.war, "Ripiani mobili per modulo", 2, 0, 6, 1, ""),
    num("divider_depth", G.div, "Profondità dei ripiani", 250, 200, 400, 10, "mm"),
    num("night_height", G.div, "Altezza del comodino", 520, 350, 800, 10, "mm"),
    num("stair_rows", G.div, "A gradoni: scomparti uno sull'altro accanto al muro", 4, 2, 5, 1, ""),
    num("stair_cube", G.div, "A gradoni: lato degli scomparti", 320, 250, 400, 10, "mm"),
    num("stair_away", G.div, "A gradoni: distanza dall'armadio", 150, 5, 300, 5, "mm"),
    num("stair_out", G.div, "A gradoni: distanza dal muro", 0, 0, 700, 10, "mm"),
    num("night_out", G.div, "Comodino: distanza dal muro", 0, 0, 1500, 10, "mm"),
    num("night_away", G.div, "Comodino: distanza dal letto", 20, 10, 300, 10, "mm"),
    num("night_length", G.div, "Comodino: lunghezza lungo il letto", 350, 250, 600, 10, "mm"),
    num("night_shelves", G.div, "Comodino: ripiani sotto il piano", 2, 1, 4, 1, ""),
    pick("night_open", G.div, "Comodino: da che parte è aperto", [BED_SIDE, BOTH_SIDES]),
    num("night_width", G.div, "Comodino: larghezza", 400, 250, 500, 10, "mm"),
    num("hang_shelves", G.div, "Sospesi: numero di ripiani", 4, 2, 6, 1, ""),
    num("hang_length", G.div, "Sospesi: lunghezza dei ripiani", 900, 500, 1400, 10, "mm"),
    num("hang_away", G.div, "Sospesi: distanza dall'armadio", 120, 30, 300, 10, "mm"),
    num("hang_out", G.div, "Sospesi: distanza dal muro", 100, 0, 700, 10, "mm"),
    num("sleep_shift", G.div, "Letto: quanto si sposta verso il fondo", 0, 0, 300, 10, "mm"),

    num("rod_height", G.rod, "Altezza del tubo", 2050, 1200, 2250, 5, "mm", true),
    num("rod_distance", G.rod, "Distanza del tubo dal muro", 150, 60, 350, 5, "mm", true),

    num("alcove_height", G.room, "Altezza del locale", 2310, 1000, 2800, 1, "mm"),
    num("zoccoletto_thickness", G.room, "Spessore zoccoletto", 15, 0, 40, 0.5, "mm"),
    num("zoccoletto_height", G.room, "Altezza zoccoletto", 80, 0, 200, 1, "mm"),
    num("door_width", G.room, "Larghezza porta con telaio", 950, 400, 2000, 1, "mm"),
    num("telaio_width", G.room, "Larghezza telaio", 80, 0, 200, 1, "mm"),
    num("telaio_height", G.room, "Altezza telaio", 2200, 500, 2800, 1, "mm"),
    num("telaio_thickness", G.room, "Spessore telaio", 10, 0, 40, 0.5, "mm", true),

    num("left_wall_width", G.ctxL, "Larghezza della parete", 1380, 300, 4000, 5, "mm"),
    num("ac_right", G.ctxL, "Climatizzatore: distanza dallo spigolo destro", 180, 0, 2000, 5, "mm"),
    num("ac_width", G.ctxL, "Climatizzatore: larghezza", 775, 300, 1500, 5, "mm"),
    num("ac_height", G.ctxL, "Climatizzatore: altezza", 300, 100, 600, 5, "mm"),
    num("ac_top", G.ctxL, "Climatizzatore: distanza dal soffitto", 115, 0, 1000, 5, "mm"),
    num("ac_depth", G.ctxL, "Climatizzatore: sporgenza", 200, 50, 400, 5, "mm", true),
    num("board_gap", G.ctxL, "Lavagna: distanza sotto il climatizzatore", 65, 0, 1000, 5, "mm"),
    num("board_right", G.ctxL, "Lavagna: distanza dallo spigolo destro", 85, 0, 2000, 5, "mm"),
    num("board_width", G.ctxL, "Lavagna: larghezza", 1200, 200, 3000, 5, "mm"),
    num("board_height", G.ctxL, "Lavagna: altezza", 900, 200, 2000, 5, "mm"),

    num("right_wall_width", G.ctxR, "Larghezza della parete", 2800, 300, 4000, 5, "mm", true),
    num("sleep_gap", G.ctxR, "Letto: distanza dallo spigolo", 250, 0, 2000, 5, "mm", true),
    num("sleep_width", G.ctxR, "Letto: larghezza", 1700, 700, 2200, 5, "mm", true),
    num("sleep_length", G.ctxR, "Letto: lunghezza", 2050, 1500, 2400, 5, "mm", true),
    num("headboard_height", G.ctxR, "Letto: altezza testiera", 850, 300, 1500, 5, "mm", true),

    num("slope_lowest", G.ctxR, "Soffitto sopra il letto: altezza minima", 1300, 300, 2300, 10, "mm", true),
    num("chest_depth", G.ctxR, "Armadietto in fondo: profondità", 450, 0, 800, 10, "mm", true),
    num("chest_height", G.ctxR, "Armadietto in fondo: altezza", 1100, 300, 1600, 10, "mm", true),
    num("chest_length", G.ctxR, "Armadietto in fondo: lunghezza", 2000, 300, 3000, 10, "mm", true),

    // Estimated from a photo. Distances are from the two walls behind the sofa.
    num("lounge_wall", G.ctxS, "Parete del divano: lunghezza", 3600, 500, 6000, 10, "mm", true),
    num("lounge_slope_start", G.ctxS, "Soffitto inclinato: inizio dalla parete della lavagna", 1745, 0, 6000, 5, "mm", true),
    num("lounge_slope_drop", G.ctxS, "Soffitto inclinato: abbassamento ogni metro", 550, 0, 1500, 10, "mm", true),
    num("sofa_gap", G.ctxS, "Divano: distanza dalla parete della lavagna", 485, 0, 2000, 5, "mm", true),
    num("sofa_length", G.ctxS, "Divano: lunghezza lungo la parete", 2300, 1200, 4000, 10, "mm", true),
    num("sofa_depth", G.ctxS, "Divano: profondità della seduta", 870, 600, 1300, 10, "mm", true),
    num("chaise_length", G.ctxS, "Divano: sporgenza della penisola dalla parete", 1450, 600, 2200, 10, "mm", true),
    num("chaise_width", G.ctxS, "Divano: larghezza della penisola", 730, 500, 1300, 10, "mm", true),
    num("sofa_height", G.ctxS, "Divano: altezza del bracciolo", 640, 300, 1100, 10, "mm", true),
    num("table_size", G.ctxS, "Tavolino: lato", 640, 200, 1500, 10, "mm", true),
    num("table_height", G.ctxS, "Tavolino: altezza", 400, 150, 800, 10, "mm", true),
    num("table_x", G.ctxS, "Tavolino: distanza dalla parete del divano", 1340, 0, 5000, 10, "mm", true),
    num("table_y", G.ctxS, "Tavolino: distanza dalla parete della lavagna", 1755, 0, 5000, 10, "mm", true),
    num("rug_length", G.ctxS, "Tappeto: lunghezza", 2400, 500, 5000, 10, "mm", true),
    num("rug_width", G.ctxS, "Tappeto: larghezza", 1460, 500, 4000, 10, "mm", true),
    num("rug_x", G.ctxS, "Tappeto: distanza dalla parete del divano", 760, 0, 5000, 10, "mm", true),
    num("rug_y", G.ctxS, "Tappeto: distanza dalla parete della lavagna", 1235, 0, 5000, 10, "mm", true),

    num("low_wall", G.ctxW, "Parete bassa ai piedi del letto: distanza dalla parete della porta", 2900, 2300, 4500, 10, "mm", true),
    num("corner_shift", G.ctxW, "Spigolo della parete bassa: distanza dallo spigolo dell'armadio", 100, -500, 1000, 10, "mm", true),
    num("ridge_height", G.ctxW, "Soffitto sopra il letto: altezza del colmo", 2050, 1300, 2800, 10, "mm", true),
    num("closet_width", G.ctxW, "Nicchia dei vestiti: larghezza", 1350, 300, 2500, 10, "mm", true),
    num("pillar_width", G.ctxW, "Pilastro con il quadro: larghezza", 550, 100, 1200, 10, "mm", true),
    num("pillar_depth", G.ctxW, "Pilastro con il quadro: sporgenza", 350, 20, 800, 10, "mm", true),

    num("pitch", G.joint, "Libreria: passo di regolazione dei ripiani, circa", 75, 40, 150, 1, "mm"),
    num("wardrobe_pitch", G.joint, "Guardaroba: passo di regolazione dei ripiani, circa", 55, 40, 150, 1, "mm"),
    num("beam_height", G.joint, "Altezza travetti sotto i ripiani (0 = nessuno)", 30, 0, 60, 1, "mm"),
    num("brace_height", G.joint, "Altezza travetto posteriore dei ripiani fissi", 80, 0, 150, 1, "mm"),
    num("load", G.joint, "Carico per metro di ripiano", 40, 0, 60, 1, "kg/m"),
    num("rail", G.joint, "Larghezza dei montanti", 45, 36, 90, 1, "mm"),
    num("max_window", G.joint, "Apertura massima nei fianchi (0 = pieni)", 350, 0, 800, 10, "mm"),

    num("wall_gap", G.gaps, "Spazio dai muri laterali (a filo)", 1, 0, 20, 0.5, "mm"),
    num("door_gap", G.gaps, "Spazio dal telaio (assorbe gli errori in larghezza)", 12, 2, 40, 1, "mm"),
    num("zoccoletto_gap", G.gaps, "Spazio dallo zoccoletto", 6, 1, 20, 1, "mm"),
    num("back_gap", G.gaps, "Spazio dalla parete di fondo", 8, 0, 40, 1, "mm"),
    num("ceiling_gap", G.gaps, "Spazio dal soffitto", 25, 0, 100, 1, "mm"),

    num("screw_diameter", G.screws, "Diametro viti", 5, 2, 10, 0.5, "mm"),
    num("plug_length", G.screws, "Lunghezza tasselli", 30, 20, 50, 5, "mm"),
    num("max_drill_depth", G.screws, "Profondità massima dei fori nel muro", 50, 25, 100, 5, "mm"),
    num("ceiling_screws", G.screws, "Viti nel soffitto (libreria)", 2, 0, 4, 1, ""),

    num("material_thickness", G.mat, "Spessore misurato del pannello", 9, 1, 20, 0.05, "mm", true),
    num("scale", G.mat, "Scala del modello (1 = reale)", 1, 0.1, 1, 0.0001, ""),
    num("press_fit", G.mat, "Interferenza degli incastri", 0.1, -0.5, 1, 0.01, "mm"),
    num("loose_fit", G.mat, "Gioco delle parti mobili", 0.3, 0, 1.5, 0.05, "mm"),
    num("kerf", G.mat, "Larghezza del taglio laser", 0.2, 0, 1, 0.01, "mm"),
    num("bed_length", G.mat, "Piano laser: lunghezza", 1250, 200, 3000, 10, "mm", true),
    num("bed_width", G.mat, "Piano laser: larghezza", 780, 200, 2000, 10, "mm", true)
  ];

  // Joint proportions at full size. These rarely need changing.
  var EDGE = 20;            // wood left beyond the top and bottom shelf slots
  var TAB = 25;             // shelf tab length
  var CLIP = { arm: 26, reach: 44, height: 40, tabTop: 6, tabBottom: 30, nibA: 10, nibB: 20 };
  var DOVE = { depth: 18, root: 8, tip: 13, spread: 26 };
  var POST = 50;            // depth of the post carrying the open end shelves; half of it grips the shelves
  var SCREW_PLAY = 2;       // holes are wider than the screws: a 6 mm drill passes, and small errors are absorbed
  var RELIEF = 5;           // feet touch the floor only at their ends, to cope with uneven floors
  var HEAD = 9;             // clearance around screw heads
  var HANGER = 440;
  var HANG_LOAD = 15;       // kg per metre on the shelves held by cables: light things only
  var E_PLY = 8000;         // MPa, conservative for birch plywood
  var SCREW_LENGTHS = [30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 120, 140, 160];
  var EDGES = ["laser", "sanded", "covered"];   // how the cut edges are finished, for the picture only
  var NEST_GAP = 4, BED_MARGIN = 5;

  function defaults() {
    // Shelf heights from the floor; an empty list spaces the shelves evenly.
    var p = { shelf_heights: [], wardrobe_heights: [], color: "#e6cfa3", edge: "sanded" };
    SCHEMA.forEach(function (s) { p[s.key] = s.def; });
    return p;
  }

  function resolve(overrides) {
    var p = defaults(), k;
    for (k in overrides || {}) {
      if (!(k in p)) throw new Error("Parametro sconosciuto: " + k);
      p[k] = overrides[k];
    }
    SCHEMA.forEach(function (s) {
      if (s.options) {
        if (s.options.indexOf(p[s.key]) < 0) throw new Error(s.key + ": valori possibili " + s.options.join(", "));
      } else if (typeof p[s.key] !== "number" || !isFinite(p[s.key])) throw new Error(s.key + " deve essere un numero");
    });
    if (!/^#[0-9a-f]{6}$/i.test(p.color)) throw new Error("color deve essere del tipo #rrggbb");
    if (EDGES.indexOf(p.edge) < 0) throw new Error("edge deve essere uno di: " + EDGES.join(", "));
    if (p.scale <= 0 || p.material_thickness <= 0) throw new Error("Scala e spessore devono essere positivi");
    if (Math.min(p.pitch, p.wardrobe_pitch) < 40) throw new Error("Il passo di regolazione minimo è 40 mm");
    return p;
  }

  /* ---------- 2D helpers ---------- */

  function rect(x0, y0, x1, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }

  function chamfered(x0, y0, x1, y1, c) {
    return [[x0 + c, y0], [x1 - c, y0], [x1, y0 + c], [x1, y1 - c], [x1 - c, y1], [x0 + c, y1], [x0, y1 - c], [x0, y0 + c]];
  }

  function area(poly) {
    var a = 0;
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i], q = poly[(i + 1) % poly.length];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return a / 2;
  }

  /** Move every edge of a simple polygon outwards by d (inwards when negative). */
  function offset(poly, d) {
    var pts = poly.filter(function (p, i) {
      var q = poly[(i + 1) % poly.length];
      return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) > 1e-9;
    });
    if (area(pts) < 0) pts.reverse();
    var n = pts.length;
    function normal(a, b) {
      var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy);
      return [dy / l, -dx / l];
    }
    return pts.map(function (p, i) {
      var a = normal(pts[(i + n - 1) % n], p), b = normal(p, pts[(i + 1) % n]);
      var k = d / (1 + a[0] * b[0] + a[1] * b[1]);
      return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k];
    });
  }

  function bounds(poly) {
    var b = [Infinity, Infinity, -Infinity, -Infinity];
    poly.forEach(function (p) {
      b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]);
      b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]);
    });
    return b;
  }

  function partArea(part) {
    var a = Math.abs(area(part.outline));
    part.holes.forEach(function (h) { a -= Math.abs(area(h)); });
    part.circles.forEach(function (c) { a -= Math.PI * c.r * c.r; });
    return a;
  }

  function it1(n) { return n.toFixed(1).replace(".", ","); }

  /** Where things are in the room. Niche sizes are measured from the zoccoletto face. */
  function roomOf(p) {
    var z = p.zoccoletto_thickness, doorX = p.alcove_width + z;
    return { doorX: doorX, rightX: doorX + p.door_width, endX: doorX + p.door_width + p.right_width + z,
      leftX: -p.left_wall_width, farX: doorX + p.door_width + p.right_width + z + p.right_wall_width,
      leftDepth: p.alcove_depth + z, rightDepth: p.right_depth + z, height: p.alcove_height };
  }

  /** Ceiling height at x: flat, then sloping down towards the bed. */
  function ceilingAt(p, room, x) {
    var start = room.endX - p.slope_run;
    return x <= start || !p.slope_run ? p.alcove_height : Math.max(Math.min(p.slope_lowest, p.alcove_height), p.alcove_height - (x - start) * p.slope_drop / p.slope_run);
  }

  /** Undersides of evenly spaced shelves from bottom to top, and which of them are the fixed ones. */
  function evenLevels(bottom, top, fixed, movable) {
    var n = fixed + movable + 1, step = (top - bottom) / n, all = [], still = [];
    for (var i = 0; i <= n; i++) all.push(bottom + step * i);
    for (i = 1; i <= fixed; i++) still.push(Math.round(i * n / (fixed + 1)));
    return { step: step, all: all, fixed: still };
  }

  /** Heights from the floor of the evenly spaced shelves of the library. */
  function libraryLevels(p) {
    var t = p.material_thickness / p.scale;
    return evenLevels(p.zoccoletto_height + p.zoccoletto_gap + EDGE, p.alcove_height - p.ceiling_gap - EDGE - t, p.fixed_shelves, p.movable_shelves).all;
  }

  /* ---------- press-fit carcass ---------- */

  /**
   * One shelving unit. It is described with its wall (or neighbour) at x = 0 and
   * its free end at x = c.width; `c.mirror` flips it for the right-hand niche.
   *
   * c: { key, name, x, mirror, width, height, ceiling, front, wall, end, endLength,
   *      fixed, shift, movable, heights, pitch, backScrews, tag, doors }
   * c.doors (HINGED or SLIDING) assumes there are no fixed middle shelves.
   * c.base puts the unit on top of a lower one of that height: no feet, no movable
   * shelves, c.seam is the distance from the wall where the units below meet.
   * c.endAt, if given, are the heights from the floor to follow with the open end shelves.
   * c.end is null for a plain unit whose free side touches the next unit.
   */
  function buildCarcass(p, c) {
    var s = p.scale, t = p.material_thickness / s, press = p.press_fit / s, loose = p.loose_fit / s;
    var parts = [], checks = [], fixings = [], i, k, HOLE = p.screw_diameter + SCREW_PLAY;
    function check(level, text) { checks.push({ level: level, text: c.name + ": " + text }); }

    var shelved = c.end === ROUND || c.end === TRI, E = shelved ? c.endLength : 0;
    // The unit sits against its wall. All the width tolerance is at the door end.
    var gapL = c.wall ? p.wall_gap : 0.5, gapR = c.end ? p.door_gap : 0.5;
    var x0 = gapL, x1 = c.width - E - (shelved ? 0 : gapR);
    var inner0 = x0 + t, inner = x1 - t - inner0;
    var y0 = p.back_gap, d = c.front - y0;
    var stacked = c.base > 0;
    var z0 = stacked ? c.base : p.zoccoletto_height + p.zoccoletto_gap;   // the sides are flat on the wall, so they start above the zoccoletto
    var h = (c.ceiling ? c.height - p.ceiling_gap : c.height) - z0;
    // Doors sit inside the carcass. The movable shelves stop behind them, at d - pocket.
    var hinged = c.doors === HINGED, sliding = c.doors === SLIDING, track = t + 1;
    var pinHole = Math.sqrt(t * t + 36) / 2 + 0.3, heel = Math.sqrt(36 + t * t / 4);   // a 6 mm wide tab turns in a round hole
    var pinX = Math.max(heel + 1.5, pinHole + 3.5), pinY = d - pinHole - 5;
    var pocket = hinged ? d - pinY + heel + 0.8 : sliding ? 2 * track + 16 : 0;
    var stopRoom = hinged ? Math.max(4, 1.5 * t + 4.7 - heel) : 4;   // the door stops stand between the doors and the front beam
    var rail = p.rail, cols = [rail / 2, pocket ? Math.min(d - rail / 2, d - pocket - stopRoom - loose - t / 2) : d - rail / 2];
    /* Side panels go down to the floor, cut out around the zoccoletto at the back. Only the panel
       against the side wall stops above it, because there the zoccoletto runs along its whole depth. */
    var notch = Math.max(p.zoccoletto_thickness + p.zoccoletto_gap, y0) - y0;
    function grounded(near) { return !stacked && !(near && c.wall); }
    function onFloor(width, back) {   // bottom edge from back to front: it touches only at its ends
      var out = back > 0.5 ? [[0, 0], [back, 0]] : [];
      return out.concat([[back, -z0], [back + 12, -z0], [back + 12 + RELIEF, RELIEF - z0], [width - 12 - RELIEF, RELIEF - z0], [width - 12, -z0], [width, -z0]]);
    }
    var beam = p.beam_height > 0 ? Math.max(p.beam_height, 28) : 0;
    var brace = p.brace_height > 0 ? Math.max(p.brace_height, beam, 60) : beam;
    if (inner < 200 || h < 300 || d < 2 * rail + 10 || cols[1] - cols[0] < rail + 20) throw new Error(c.name + ": spazio troppo piccolo per questi incastri");
    if (shelved && d < 160) throw new Error(c.name + ": servono almeno 16 cm di profondità per i ripiani aperti");

    // Local (x, distance from the wall, z) to world. Each mirrored axis reverses the
    // extrusion, so a part flipped once has to start from its opposite face.
    var fx = c.mirror ? -1 : 1;
    function point(q) { return [c.x + fx * q[0], -q[1], q[2]]; }
    function vector(q) { return [fx * q[0], -q[1], q[2]]; }
    function add(part) {
      part.holes = part.holes || []; part.circles = part.circles || [];
      part.thickness = t;
      var u = part.u, v = part.v, o = part.origin;
      if (!c.mirror) {
        var n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        o = [o[0] + n[0] * t, o[1] + n[1] * t, o[2] + n[2] * t];
      }
      part.origin = point(o); part.u = vector(u); part.v = vector(v);
      part.explode = vector(part.explode || [0, 0, 0]);
      part.id = c.key + "-" + part.id; part.module = c.key;
      parts.push(part);
    }

    /* Heights below are measured from the bottom of the side panels. */
    var bottom = EDGE, top = h - EDGE - t, even = evenLevels(bottom, top, c.fixed, c.movable);
    var fixed = even.fixed.map(function (j) { return even.all[j] + c.shift; });
    var allFixed = [{ v: bottom, beam: 0, deep: 0 }].concat(
      fixed.map(function (v) { return { v: v, beam: beam, deep: brace }; }), [{ v: top, beam: beam, deep: brace }]);

    /* Regular grid of possible undersides for movable shelves. Its step divides the distance
       between evenly spaced shelves, so that they can really be even. */
    var grid = [], parts1 = Math.max(1, Math.min(Math.round(even.step / c.pitch), Math.floor(even.step / 40))), step = even.step / parts1;
    if (!stacked) for (k = 1; k < parts1 * (even.all.length - 1); k++) grid.push(bottom + step * k);
    var usable = grid.filter(function (v) {
      return allFixed.every(function (f) { return v - CLIP.tabTop + 8 < f.v - f.deep || v - CLIP.tabBottom - 8 > f.v + t; });
    });
    var under = Math.max(CLIP.height, beam);
    var allowed = usable.filter(function (v) {
      return allFixed.every(function (f) { return v + t <= f.v - f.deep || v - under >= f.v + t; });
    });
    function snap(wanted) {
      var out = [];
      wanted.forEach(function (z) {
        var best = null;
        allowed.forEach(function (v) {
          if (out.some(function (o) { return Math.abs(o - v) < under + t; })) return;
          if (best === null || Math.abs(v + z0 - z) < Math.abs(best + z0 - z)) best = v;
        });
        if (best !== null) out.push(best);
      });
      return out;
    }
    var regular = snap(even.all.slice(1, -1).filter(function (v, j) { return even.fixed.indexOf(j + 1) < 0; }).map(function (v) { return v + z0; }));
    var placed = c.heights.length >= c.movable ? snap(c.heights.slice(0, c.movable)) : regular;
    if (placed.length < c.movable) check("fail", "troppi ripiani per questa altezza: oltre a quelli fissi ne entrano solo " + placed.length + ".");

    // The open end shelves are fixed. They line up with the evenly spaced layout,
    // so that moving the other shelves later never changes a cut part.
    var endLevels = shelved ? allFixed.map(function (f) { return f.v; }).concat(regular).sort(function (a, b) { return a - b; }) : [];
    // On a stacked unit the lowest open shelf is the top one of the unit below.
    if (stacked && shelved) endLevels = [1, 2, 3, 4].map(function (j) { return bottom + (top - bottom) * j / 4; });
    if (shelved && c.endAt) endLevels = (stacked ? [] : [bottom]).concat(c.endAt.map(function (z) { return z - z0; }).filter(function (v) { return v > bottom + 120 && v < top - 120; }), [top]);

    /* Splices, needed when a part is longer than the laser bed. */
    var bed = Math.max(p.bed_length, p.bed_width) - 2 * BED_MARGIN;
    function split(length, spots, below) {   // `below`: how far the first piece goes on under its zero
      for (var n = 1; n <= 12; n++) {
        var cuts = [];
        for (var a = 1; a < n; a++) {
          var want = (length + below) * a / n - below, best = null;
          spots.forEach(function (v) { if (best === null || Math.abs(v - want) < Math.abs(best - want)) best = v; });
          if (best !== null && cuts.indexOf(best) < 0) cuts.push(best);
        }
        var ends = [-below].concat(cuts, [length]);
        if (ends.slice(1).every(function (e, j) { return (e - ends[j] + (j < ends.length - 2 ? DOVE.depth : 0)) * s + p.kerf <= bed; })) return cuts;
      }
      check("fail", "un pezzo lungo non si può dividere in parti adatte al piano laser.");
      return [];
    }
    function spliceLine(v, width, centres, grow) {
      var line = [[0, v]];
      centres.forEach(function (q) {
        line.push([q - DOVE.root - grow, v], [q - DOVE.tip - grow, v + DOVE.depth], [q + DOVE.tip + grow, v + DOVE.depth], [q + DOVE.root + grow, v]);
      });
      line.push([width, v]);
      return line;
    }
    /** Cut a long upright into pieces; calls make(index, offset, outline, holes, circles). */
    function pieces(length, width, cuts, centres, holes, circles, make) {
      var ends = [0].concat(cuts, [length]);
      for (var a = 0; a < ends.length - 1; a++) (function (a, lo, hi) {
        function shift(q) { return [q[0], q[1] - lo]; }
        var low = a ? spliceLine(lo, width, centres, 0) : [[0, 0], [width, 0]];
        var high = a < ends.length - 2 ? spliceLine(hi, width, centres, press / 2) : [[0, length], [width, length]];
        make(a, lo, low.concat(high.slice().reverse()).map(shift),
          holes.filter(function (q) { return q[0][1] > lo && q[0][1] < hi; }).map(function (q) { return q.map(shift); }),
          circles.filter(function (q) { return q.y > lo && q.y < hi; }).map(function (q) { return { x: q.x, y: q.y - lo, r: q.r }; }));
      })(a, ends[a], ends[a + 1]);
    }
    var clipMid = (CLIP.tabTop + CLIP.tabBottom) / 2;
    var splices = split(h, grid.map(function (v) { return v - clipMid + c.pitch / 2; }).filter(function (v) {
      return allFixed.every(function (f) { return v + DOVE.depth + 45 < f.v - f.deep || v - 45 > f.v + t; }) &&
        endLevels.every(function (e) { return v + DOVE.depth + 6 < e || v - 6 > e + t; });
    }), stacked ? 0 : z0);

    /* End tabs of a beam, as heights below the shelf. Deep back braces get two, to resist swaying. */
    function beamEnds(height) {
      if (!height) return [];
      return height >= 60 ? [[-height + 10, -height + 28], [-28, -10]] : [[-28, -10]];
    }

    /* Slots in the side panels. */
    var slots = [], endTabs = [Math.max(d * 0.34, rail / 2 + TAB + 8), d * 0.66];
    allFixed.forEach(function (f) {
      cols.forEach(function (q) {
        slots.push(rect(q - TAB / 2, f.v + press / 2, q + TAB / 2, f.v + t - press / 2));
        beamEnds(q === cols[0] ? f.deep : f.beam).forEach(function (e) {
          slots.push(rect(q - t / 2 + press / 2, f.v + e[0], q + t / 2 - press / 2, f.v + e[1]));
        });
      });
    });
    usable.forEach(function (v) {
      cols.forEach(function (q) {
        slots.push(rect(q - t / 2 - loose / 2, v - CLIP.tabBottom - loose / 2, q + t / 2 + loose / 2, v - CLIP.tabTop + loose / 2));
      });
    });
    var endSlots = [];
    endLevels.forEach(function (v) {
      endTabs.forEach(function (q) { endSlots.push(rect(q - TAB / 2, v + press / 2, q + TAB / 2, v + t - press / 2)); });
    });

    /* Openings: everything that is not a rung is removed. */
    // Screw heads must not sit where the end of a movable shelf could go.
    function dodge(v) {
      var hit = grid.filter(function (q) { return v > q - HEAD && v < q + t + HEAD; })[0];
      if (hit === undefined) return v;
      return v - (hit - HEAD) < hit + t + HEAD - v ? hit - HEAD : hit + t + HEAD;
    }
    var screwY = Math.min(d / 2, ((c.wallDepth || 1e5) - y0) / 2);   // in the middle of the wall, far from its corner
    var screws = [dodge(bottom + t + 30), dodge(top - Math.max(brace, 30) - 25)];
    var solid = [[0, bottom + t + 54], [top - Math.max(brace, 30) - 50, h]];
    fixed.forEach(function (v) { solid.push([v - brace - 12, v + t + 12]); });
    splices.forEach(function (v) {
      solid.push([v - 44, v + DOVE.depth + 44]);
      screws.push(dodge(v - 20), dodge(v + DOVE.depth + 20));
    });
    solid.sort(function (a, b) { return a[0] - b[0]; });
    var windows = [];
    for (i = 0; i < solid.length - 1; i++) {
      var lo = solid[i][1], hi = solid[i + 1][0], gap = hi - lo, rung = 40;
      if (gap < 40) continue;
      var count = p.max_window ? Math.ceil((gap + rung) / (p.max_window + rung)) : 1;
      var size = (gap - (count - 1) * rung) / count, from = lo;
      for (k = 1; k <= count; k++) {
        var centre = k < count ? dodge(lo + k * (size + rung) - rung / 2) : hi + rung / 2;
        if (p.max_window && cols[1] - cols[0] - rail >= 40 && centre - rung / 2 - from >= 30) windows.push(chamfered(rail, from, cols[1] - rail / 2, centre - rung / 2, 8));
        if (k < count) screws.push(centre);
        from = centre + rung / 2;
      }
    }
    screws.sort(function (a, b) { return a - b; });

    /* Base: plinths tabbed into the side panels. At the side wall a foot carries them instead. */
    var footL = p.zoccoletto_thickness + p.zoccoletto_gap + 15, footBack = y0 + notch, footLen = c.front - 15 - footBack;
    if (footL < inner0 + 16) footL = inner0 + 16;
    var footTabs = [0.35, 0.65].map(function (f) { return footLen * f; }), plinthY = [15, footLen - 15 - t];

    var doves = d - 2 * rail >= 2 * (DOVE.spread + DOVE.tip) ? [d / 2 - DOVE.spread, d / 2 + DOVE.spread] : [d / 2];
    [true, false].forEach(function (near) {
      var open = near || !c.end || c.end === OPEN;
      var holes = slots.concat(near ? [] : endSlots, open ? windows : []);
      var plinthTabs = grounded(near) ? plinthY.map(function (y) { return rect(footBack - y0 + y + press / 2, 30 - z0, footBack - y0 + y + t - press / 2, 60 - z0); }) : [];
      var circles = near && c.wall ? screws.map(function (v) { return { x: screwY, y: v, r: HOLE / 2 }; }) : [];
      pieces(h, d, splices, doves, holes, circles, function (a, lift, outline, hs, cs) {
        if (!a && grounded(near)) { outline = onFloor(d, notch).concat(outline.slice(2)); hs = hs.concat(plinthTabs); }
        add({ id: "side-" + (near ? "wall" : "end") + "-" + (a + 1), name: "Fianco " + (near ? (c.wall ? "lato muro" : "centrale") : (c.end ? "lato porta" : "centrale")) + ", pezzo " + (a + 1), kind: "side",
          outline: outline, holes: hs, circles: cs, origin: [near ? x0 : x1 - t, y0, z0 + lift], u: [0, 1, 0], v: [0, 0, 1],
          explode: [near ? -0.5 : 0.5, 0, 0.15 * a] });
      });
    });

    /* Open shelves towards the door: two tabs in the side panel, and a post at the back that stands
       on the floor. Shelf and post are half-lapped: each is slotted for half the depth of the post.
       The post can only come off backwards, and the back wall is closer than the slot is deep. */
    if (shelved) {
      var L = E - gapR, lap = POST / 2, postX = L - 30;
      var shelf = [[0, 0], [postX - t / 2 + press / 2, 0], [postX - t / 2 + press / 2, lap], [postX + t / 2 - press / 2, lap], [postX + t / 2 - press / 2, 0], [L, 0]];
      if (c.end === ROUND) for (i = 1; i <= 28; i++) {
        var ang = Math.PI / 2 * i / 28;
        shelf.push([L * Math.cos(ang), d * Math.sin(ang)]);
      } else shelf.push([L, 60], [25, d], [0, d]);
      shelf[shelf.length - 1] = [0, d];
      endTabs.slice().reverse().forEach(function (q) { shelf.push([0, q + TAB / 2], [-t, q + TAB / 2], [-t, q - TAB / 2], [0, q - TAB / 2]); });
      endLevels.forEach(function (v, j) {
        add({ id: "end-shelf-" + (j + 1), name: "Ripiano aperto", kind: "fixed", outline: shelf,
          origin: [x1, y0, z0 + v], u: [1, 0, 0], v: [0, 1, 0], explode: [0.95, 0, 0] });
      });
      var postSpots = [];
      for (k = 30; k < h - 60; k += 5) if (endLevels.every(function (v) { return k + DOVE.depth + 20 < v || k - 20 > v + t; })) postSpots.push(k);
      pieces(h, POST, split(h, postSpots, stacked ? 0 : z0), [POST / 2], [], [], function (a, lift, outline) {
        var top = Math.max.apply(0, outline.map(function (q) { return q[1]; })), front = [], path = [];
        endLevels.forEach(function (v) { v -= lift; if (v > 0 && v < top) front.push([POST, v + press / 2], [lap, v + press / 2], [lap, v + t - press / 2], [POST, v + t - press / 2]); });
        outline.forEach(function (q, j) {
          var next = outline[(j + 1) % outline.length]; path.push(q);
          if (q[0] === POST && next[0] === POST) path = path.concat(front);
        });
        if (!a && !stacked) path = onFloor(POST, notch).concat(path.slice(2));
        add({ id: "post-" + (a + 1), name: "Montante posteriore, pezzo " + (a + 1), kind: "side", outline: path,
          origin: [x1 + postX - t / 2, y0, z0 + lift], u: [0, 1, 0], v: [0, 0, 1], explode: [0.95, -0.25, 0.15 * a] });
      });
    }

    /* Beams: straight strips on edge that keep the shelves from sagging. */
    var tabCount = Math.max(2, Math.round(inner / 250) + 1), tabs = [];
    for (i = 0; i < tabCount; i++) tabs.push(80 + (inner - 160) * i / (tabCount - 1));
    function beamHoles(shiftX) {
      var out = [];
      if (beam) cols.forEach(function (q) {
        tabs.forEach(function (x) { out.push(rect(x - 12.5 - shiftX, q - t / 2 + press / 2, x + 12.5 - shiftX, q + t / 2 - press / 2)); });
      });
      return out;
    }
    function topEdge() {   // right to left, along the top of a beam
      var out = [];
      tabs.slice().reverse().forEach(function (x) { out.push([x + 12.5, 0], [x + 12.5, t], [x - 12.5, t], [x - 12.5, 0]); });
      return out;
    }
    function addBeams(name, id, v, outlineFor, circles) {
      cols.forEach(function (q, j) {
        add({ id: id + "-beam-" + (j + 1), name: j ? name : name + " (dietro)", kind: "beam", outline: outlineFor(j), circles: j ? [] : circles,
          origin: [inner0, y0 + q + t / 2, z0 + v], u: [1, 0, 0], v: [0, 0, 1], explode: [0, 0, -0.18] });
      });
    }
    function spread(n, a, margin) { return n === 1 ? inner / 2 : margin + (inner - 2 * margin) * a / (n - 1); }

    /* Fixed shelves: press-fit tabs through the side panels. */
    var fixedOutline = [[0, 0], [inner, 0]];
    cols.forEach(function (q) { fixedOutline.push([inner, q - TAB / 2], [inner + t, q - TAB / 2], [inner + t, q + TAB / 2], [inner, q + TAB / 2]); });
    fixedOutline.push([inner, d], [0, d]);
    cols.slice().reverse().forEach(function (q) { fixedOutline.push([0, q + TAB / 2], [-t, q + TAB / 2], [-t, q - TAB / 2], [0, q - TAB / 2]); });
    var backHoles = [];
    for (i = 0; i < c.backScrews && brace; i++) backHoles.push({ x: spread(c.backScrews, i, 140), y: -brace / 2, r: HOLE / 2 });

    // Strips that stand in slots near the front edge of the top and bottom shelves.
    var stripY = d - 5 - t / 2, restY = 70;
    function stripHoles(y) { return tabs.map(function (x) { return rect(x - 12.5, y - t / 2 + press / 2, x + 12.5, y + t / 2 - press / 2); }); }
    // Door stops: small plates behind the meeting edge of the doors, top and bottom, which also hold the magnets.
    var stopY = pinY - t - 1, stopTab = stacked && tabs.length % 2 ? 50 : 28, stopHalf = stopTab + 17, stopH = 32;
    var returnX = inner - 12 - t, returnTabs = [d * 0.35, d * 0.65];

    allFixed.forEach(function (f, j) {
      var isBottom = j === 0, isTop = j === allFixed.length - 1, holes = [], circles = [];
      if (stacked && isBottom) holes = stripHoles(stripY).concat(stripHoles(restY));
      else if (isBottom) (c.wall ? [footL] : []).forEach(function (x) {
        footTabs.forEach(function (y) {
          var fy = footBack - y0 + y;
          holes.push(rect(x - inner0 + press / 2, fy - 15, x - inner0 + t - press / 2, fy + 15));
        });
      });
      else holes = beamHoles(0);
      if (stacked && isTop) {
        holes = holes.concat(stripHoles(stripY));
        if (c.end) returnTabs.forEach(function (y) { holes.push(rect(returnX + press / 2, y - 12.5, returnX + t - press / 2, y + 12.5)); });
      }
      if (isTop && c.ceiling) for (k = 0; k < p.ceiling_screws; k++) circles.push({ x: spread(p.ceiling_screws, k, 60), y: d / 2, r: HOLE / 2 });
      if (hinged && (isBottom || isTop)) [pinX, inner - pinX].forEach(function (x) {
        var ring = [];
        for (k = 0; k < 24; k++) ring.push([x + pinHole * Math.cos(k * Math.PI / 12), pinY + pinHole * Math.sin(k * Math.PI / 12)]);
        holes.push(ring);
      });
      if (sliding && (isBottom || isTop)) holes.push(rect(5, d - 8 - track, inner - 5, d - 8), rect(5, d - 13 - 2 * track, inner - 5, d - 13 - track));
      if (hinged && (isBottom || isTop)) [-stopTab, stopTab].forEach(function (x) { holes.push(rect(inner / 2 + x - 12.5, stopY - t / 2 + press / 2, inner / 2 + x + 12.5, stopY + t / 2 - press / 2)); });
      var id = isBottom ? "shelf-bottom" : isTop ? "shelf-top" : "shelf-fixed-" + j;
      add({ id: id, name: isBottom ? "Ripiano inferiore" : isTop ? "Ripiano superiore" : "Ripiano fisso", kind: "fixed",
        outline: fixedOutline, holes: holes, circles: circles, origin: [inner0, y0, z0 + f.v], u: [1, 0, 0], v: [0, 1, 0] });
      if (f.deep) addBeams("Travetto ripiano fisso", id, f.v, function (j) {
        var height = j ? f.beam : f.deep, right = [], left = [];
        beamEnds(height).forEach(function (e) {
          right.push([inner, e[0]], [inner + t, e[0]], [inner + t, e[1]], [inner, e[1]]);
          left.unshift([0, e[1]], [-t, e[1]], [-t, e[0]], [0, e[0]]);
        });
        return [[0, -height], [inner, -height]].concat(right, [[inner, 0]], topEdge(), [[0, 0]], left);
      }, isTop ? backHoles : []);
    });

    /* Movable shelves: rest on removable clips and lock onto their nibs. */
    var q0 = CLIP, clipOutline = [
      [-t, -q0.tabBottom], [0, -q0.tabBottom], [0, -q0.height], [8, -q0.height], [q0.reach, -26], [q0.reach, -14], [q0.arm, -14], [q0.arm, 0],
      [q0.nibB, 0], [q0.nibB, t], [q0.nibA, t], [q0.nibA, 0], [0, 0], [0, -q0.tabTop], [-t, -q0.tabTop]];
    var end = 1 + loose, movableHoles = beamHoles(end);
    cols.forEach(function (q) {
      [[q0.nibA, q0.nibB], [inner - q0.nibB, inner - q0.nibA]].forEach(function (r) {
        movableHoles.push(rect(r[0] - loose - end, q - t / 2 - loose, r[1] + loose - end, q + t / 2 + loose));
      });
    });
    var f0 = q0.arm + end, f1 = q0.reach + end;
    placed.forEach(function (v, j) {
      var id = "shelf-movable-" + (j + 1);
      add({ id: id, name: "Ripiano mobile", kind: "movable", outline: rect(0, 0, inner - 2 * end, d - pocket), holes: movableHoles,
        origin: [inner0 + end, y0, z0 + v], u: [1, 0, 0], v: [0, 1, 0], explode: [0, 1, 0] });
      if (beam) addBeams("Travetto ripiano mobile", id, v, function () {
        return [[f1, -beam], [inner - f1, -beam], [inner - f1, -14], [inner - f0, -14], [inner - f0, 0]]
          .concat(topEdge(), [[f0, 0], [f0, -14], [f1, -14]]);
      }, []);
      cols.forEach(function (q, m) {
        add({ id: id + "-clip-L" + (m + 1), name: "Supporto ripiano", kind: "clip", outline: clipOutline,
          origin: [inner0, y0 + q + t / 2, z0 + v], u: [1, 0, 0], v: [0, 0, 1], explode: [-0.25, 0, 0] });
        add({ id: id + "-clip-R" + (m + 1), name: "Supporto ripiano", kind: "clip", outline: clipOutline,
          origin: [inner0 + inner, y0 + q - t / 2, z0 + v], u: [-1, 0, 0], v: [0, 0, 1], explode: [0.25, 0, 0] });
      });
    });

    /* Doors. Their tabs turn or slide in the top and bottom shelves. The gap above
       a door is as tall as its lower tab, so it can be lifted in and dropped down. */
    if (c.doors === HINGED || c.doors === SLIDING) {
      var sill = z0 + bottom + t + 1, doorH = top - bottom - 2 * t - 2;
      var leafW = hinged ? (inner - 2 * (pinX - 6) - 3) / 2 : inner / 2 + 12;
      var tongues = hinged ? [[3, 9]] : [[10, 40], [leafW - 40, leafW - 10]];
      var leaf = [[0, 0]], pull = [];
      tongues.forEach(function (q) { leaf.push([q[0], 0], [q[0], -t], [q[1], -t], [q[1], 0]); });
      leaf.push([leafW, 0], [leafW, doorH]);
      tongues.slice().reverse().forEach(function (q) { leaf.push([q[1], doorH], [q[1], doorH + 2 * t], [q[0], doorH + 2 * t], [q[0], doorH]); });
      leaf.push([0, doorH]);
      var pullX = hinged ? leafW - 32 : 32, pullZ = doorH * (stacked ? 0.3 : 0.6);
      for (k = 0; k < 24; k++) pull.push([pullX + 13 * Math.cos(k * Math.PI / 12), pullZ + 13 * Math.sin(k * Math.PI / 12)]);
      [0, 1].forEach(function (right) {
        function flip(q) { return right ? [leafW - q[0], q[1]] : q; }
        var x = right ? inner0 + inner - (hinged ? pinX - 6 : 4) - leafW : inner0 + (hinged ? pinX - 6 : 4);
        var y = hinged ? pinY : right ? d - 8 - track / 2 : d - 13 - 1.5 * track;
        add({ id: "door-" + (right ? "b" : "a"), name: hinged ? "Anta a cerniera" : "Anta scorrevole", kind: "door", outline: leaf.map(flip), holes: [pull.map(flip)],
          origin: [x, y0 + y + t / 2, sill], u: [1, 0, 0], v: [0, 0, 1], explode: [0, 1.6, 0],
          // How it opens, for the viewer: a turn around a vertical axis or a shift along x.
          motion: hinged ? { pivot: point([right ? inner0 + inner - pinX : inner0 + pinX, y0 + pinY, 0]), turn: (right ? 1 : -1) * fx * Math.PI / 2 }
            : { shift: right ? 0 : fx * (inner - 8 - leafW) } });
      });
    }

    if (hinged) [0, 1].forEach(function (up) {
      var dirZ = up ? -1 : 1, plate = [[-stopHalf, 0]], discs = [-22, 22].map(function (x) {
        var ring = [];
        for (k = 0; k < 24; k++) ring.push([x + 5 * Math.cos(k * Math.PI / 12), dirZ * 17 + 5 * Math.sin(k * Math.PI / 12)]);
        return ring;
      });
      [-stopTab, stopTab].forEach(function (x) { plate.push([x - 12.5, 0], [x - 12.5, -t * dirZ], [x + 12.5, -t * dirZ], [x + 12.5, 0]); });
      plate.push([stopHalf, 0], [stopHalf, stopH * dirZ], [-stopHalf, stopH * dirZ]);
      add({ id: "stop-" + (up ? "high" : "low"), name: "Battuta delle ante", kind: "clip", outline: plate, holes: discs,
        origin: [inner0 + inner / 2, y0 + stopY + t / 2, z0 + (up ? top : bottom + t)], u: [1, 0, 0], v: [0, 0, 1], explode: [0, 0.5, 0] });
    });

    if (stacked) {
      /* Two strips carry the bottom shelf on the unit below and hide the gap between
         them. They are notched around the side panels where the lower units meet. */
      // The front one also leaves room above the pins of the lower doors, so that these can still be lifted out.
      var gapH = bottom + EDGE, seam = { a: c.seam - t - 2.5 - inner0, b: c.seam + t + 2.5 - inner0, h: EDGE + 2 };
      var above = (c.pins || []).map(function (x) { x = (x - c.x) * fx - inner0; return { a: x - pinHole - 4, b: x + pinHole + 4, h: t + 5 }; });
      [stripY, restY].forEach(function (y, j) {
        var gaps = [], rest = [];
        [seam].concat(j ? [] : above).sort(function (q, w) { return q.a - w.a; }).forEach(function (q) {
          var last = gaps[gaps.length - 1], g = { a: q.a < 10 ? 0 : q.a, b: q.b > inner - 10 ? inner : q.b, h: q.h };
          if (last && g.a - last.b < 10) { last.b = Math.max(last.b, g.b); last.h = Math.max(last.h, g.h); } else gaps.push(g);
        });
        if (!gaps[0].a) rest.push([0, gaps[0].h]); else rest.push([0, 0], [gaps[0].a, 0], [gaps[0].a, gaps[0].h]);
        gaps.forEach(function (g, n) {
          if (n) rest.push([g.a, 0], [g.a, g.h]);
          rest.push([g.b, g.h]);
          if (g.b < inner) rest.push([g.b, 0]);
        });
        if (gaps[gaps.length - 1].b < inner) rest.push([inner, 0]);
        rest = rest.concat([[inner, gapH]], topEdge().map(function (q) { return [q[0], q[1] + gapH]; }), [[0, gapH]]);
        add({ id: "strip-" + (j + 1), name: "Listello tra i due mobili", kind: "base", outline: rest,
          origin: [inner0, y0 + y + t / 2, z0 + bottom - gapH], u: [1, 0, 0], v: [0, 0, 1], explode: [0, 0, -0.12] });
      });
      /* The fascia closes the space above and follows the ceiling. It stops short of it,
         which leaves room to drop its tabs into the top shelf. */
      var zTop = z0 + top + t, air = t + 3, over = EDGE + 1;
      var roof = function (x) { return c.roof(c.x + fx * x) - air - zTop; };
      var xa = inner0 - t, xb = inner0 + inner + t, bends = c.bends.map(function (x) { return (x - c.x) * fx; }).filter(function (x) { return x > xa + 1 && x < xb - 1; });
      var fascia = [[0, 0]];
      tabs.forEach(function (x) { fascia.push([x - 12.5, 0], [x - 12.5, -t], [x + 12.5, -t], [x + 12.5, 0]); });
      fascia.push([inner, 0], [inner, over], [inner + t, over], [inner + t, roof(xb)]);
      bends.sort(function (a, b) { return b - a; }).forEach(function (x) { fascia.push([x - inner0, roof(x)]); });
      fascia.push([-t, roof(xa)], [-t, over], [0, over]);
      if (Math.min(roof(xa), roof(xb)) < over + 5) check("fail", "sopra il mobile non c'è spazio per la fascia.");
      add({ id: "fascia", name: "Fascia sotto il soffitto", kind: "door", outline: fascia, origin: [inner0, y0 + stripY + t / 2, zTop], u: [1, 0, 0], v: [0, 0, 1], explode: [0, 0.3, 0.3] });
      if (c.end) {
        var len = stripY - t / 2 - 1, tall = roof(inner0 + returnX), flank = [[0, 0]];
        returnTabs.forEach(function (y) { flank.push([y - 12.5, 0], [y - 12.5, -t], [y + 12.5, -t], [y + 12.5, 0]); });
        flank.push([len, 0], [len, tall], [0, tall]);
        add({ id: "fascia-side", name: "Fascia laterale", kind: "door", outline: flank, origin: [inner0 + returnX, y0, zTop], u: [0, 1, 0], v: [0, 0, 1], explode: [0.3, 0, 0.3] });
      }
    } else {
      /* The plinths are tabbed into the side panels. At the side wall they cross a foot with half-depth slots. */
      var footH = z0 + bottom, half = footH / 2;
      if (c.wall) {
        var foot = [[0, 0], [25, 0], [25 + RELIEF, RELIEF], [footLen - 25 - RELIEF, RELIEF], [footLen - 25, 0], [footLen, 0], [footLen, footH]];
        plinthY.map(function (y) { return { a: y + press / 2, b: y + t - press / 2, v: half }; })
          .concat(footTabs.map(function (y) { return { a: y - 15, b: y + 15, v: footH + t }; }))
          .sort(function (a, b) { return b.a - a.a; })
          .forEach(function (q) { foot.push([q.b, footH], [q.b, q.v], [q.a, q.v], [q.a, footH]); });
        foot.push([0, footH]);
        add({ id: "foot-1", name: "Piede", kind: "base", outline: foot, origin: [footL, footBack, 0], u: [0, 1, 0], v: [0, 0, 1], explode: [0, 0, -0.35] });
      }
      var pl0 = c.wall ? footL - 15 : inner0, pl = inner0 + inner - pl0;
      var plinth = c.wall ? [[0, RELIEF], [15 + press / 2, RELIEF], [15 + press / 2, half], [15 + t - press / 2, half], [15 + t - press / 2, RELIEF]] : [[0, RELIEF]];
      plinth.push([pl, RELIEF], [pl, 30], [pl + t, 30], [pl + t, 60], [pl, 60], [pl, footH], [0, footH]);
      if (!c.wall) plinth.push([0, 60], [-t, 60], [-t, 30], [0, 30]);
      plinthY.forEach(function (y, j) {
        add({ id: "plinth-" + (j + 1), name: "Zoccolo del mobile", kind: "base", outline: plinth,
          origin: [pl0, footBack + y + t, 0], u: [1, 0, 0], v: [0, 0, 1], explode: [0, 0, -0.2] });
      });
    }

    /* Screws: `head` is where the head sits, `dir` points into the wall. */
    function fix(where, id, at, dir, through, pos) {
      var need = through + p.plug_length + p.screw_diameter;
      var length = SCREW_LENGTHS.filter(function (l) { return l >= need; })[0] || Math.ceil(need / 10) * 10;
      fixings.push({ id: id, module: c.key, where: where, head: point(at), dir: vector(dir), length: length,
        through: through, embed: length - through, drill: length - through + 5, pos: pos });
    }
    var side = c.mirror ? "destro" : "sinistro", cFromWall = c.fromWall || 0;
    function cm(v) { return it1(v / 10); }
    if (c.wall) screws.forEach(function (v, j) {
      fix("Muro laterale " + side, c.tag + (j + 1), [inner0, y0 + screwY, z0 + v], [-1, 0, 0], t + p.wall_gap, [cm(z0 + v) + " da terra", cm(y0 + screwY) + " dal fondo"]);
    });
    if (c.ceiling) {
      /* Spacers between the top shelf and the ceiling, one stack per screw. */
      var headroom = p.ceiling_gap + h - top - t, stack = Math.floor(headroom / t + 1e-9);
      for (i = 0; i < p.ceiling_screws; i++) {
        var sx = inner0 + spread(p.ceiling_screws, i, 60);
        fix("Soffitto", "S" + (i + 1), [sx, y0 + d / 2, z0 + top], [0, 0, 1], t + headroom, [cm(sx) + " dal muro " + side, cm(y0 + d / 2) + " dal fondo"]);
        for (k = 0; k < stack; k++) add({ id: "spacer-" + (i + 1) + "-" + (k + 1), name: "Spessore per soffitto", kind: "clip", outline: rect(0, 0, 40, 40),
          circles: [{ x: 20, y: 20, r: HOLE / 2 }], origin: [sx - 20, y0 + d / 2 - 20, z0 + top + t * (k + 1)], u: [1, 0, 0], v: [0, 1, 0], explode: [0, 0, 0.1 * (k + 1)] });
      }
      if (p.ceiling_screws) check("ok", "spazio sotto il soffitto di " + headroom.toFixed(0) + " mm: " + stack + " spessori per vite, più " + it1(headroom - stack * t) + " mm da compensare.");
      else check("fail", "servono viti nel soffitto: sono l'unica cosa che tiene fermo il lato aperto.");
      var tilt = Math.sqrt(Math.pow(h + z0, 2) + d * d);
      check(tilt <= c.height ? "ok" : "warn", tilt <= c.height
        ? "si può montare a terra e poi raddrizzare (margine " + (c.height - tilt).toFixed(0) + " mm)."
        : "troppo alta di " + Math.ceil(tilt - c.height) + " mm per raddrizzarla: montarla in piedi o aumentare lo spazio dal soffitto.");
    }
    // The top back beam stands clear of the wall. Spacers fill the gap, so that tightening
    // the screw does not bend the beam. What is left over is taken up on site.
    var backGap = y0 + cols[0] - t / 2, backStack = Math.floor((backGap - y0) / t + 1e-9);
    backHoles.forEach(function (q, j) {
      var x = inner0 + q.x;
      for (k = 0; k < backStack; k++) add({ id: "back-spacer-" + (j + 1) + "-" + (k + 1), name: "Spessore per parete", kind: "clip", outline: rect(0, 0, 40, 40),
        circles: [{ x: 20, y: 20, r: HOLE / 2 }], origin: [x - 20, backGap - t * k, z0 + top - brace / 2 - 20], u: [1, 0, 0], v: [0, 0, 1], explode: [0, -0.1 * (k + 1), 0] });
      fix("Parete di fondo", "F" + (j + 1 + (c.backFrom || 0)), [x, y0 + cols[0] + t / 2, z0 + top - brace / 2], [0, -1, 0], y0 + cols[0] + t / 2,
        [cm(z0 + top - brace / 2) + " da terra", cm(x + cFromWall) + " dal muro " + side]);
    });

    /* Checks. */
    var span = inner - 2 * CLIP.nibB, I = (d - pocket) * t * t * t / 12 + (beam ? 2 * t * beam * beam * beam / 12 : 0);
    var sag = 5 * (p.load * 9.81 / 1000) * Math.pow(span, 4) / (384 * E_PLY * I);
    if (stacked) sag = 0;   // carried by the unit below
    else check(sag <= span / 300 ? "ok" : sag <= span / 200 ? "warn" : "fail",
      "flessione stimata dei ripiani " + it1(sag) + " mm con " + p.load + " kg/m (obiettivo sotto " + it1(span / 300) + " mm). Negli anni può raddoppiare.");
    if (splices.length) check("ok", "fianchi divisi in " + (splices.length + 1) + " pezzi per il piano laser.");
    if (c.ceiling && !p.brace_height) check("warn", "con un lato aperto è meglio tenere i travetti posteriori.");

    // With doors, a shallow unit leaves too little wood between the slots of neighbouring shelves.
    var crowded = parts.some(function (q) {
      var all = q.holes.map(bounds);
      return all.some(function (a, n) { return all.slice(n + 1).some(function (b) {
        return Math.hypot(Math.max(0, a[0] - b[2], b[0] - a[2]), Math.max(0, a[1] - b[3], b[1] - a[3])) <= 3;
      }); });
    });
    if (crowded) check("fail", "con queste ante il mobile è troppo poco profondo per gli incastri. Farlo sporgere un po' di più.");

    var levels = allFixed.map(function (f) { return { z: z0 + f.v, beam: f.deep, kind: "fisso" }; })
      .concat(placed.map(function (v) { return { z: z0 + v, beam: beam, kind: "mobile" }; }))
      .sort(function (a, b) { return a.z - b.z; });
    levels.forEach(function (l, j) { if (j) levels[j - 1].clear = l.z - l.beam - levels[j - 1].z - t; });
    var xs = [point([inner0, 0, 0])[0], point([inner0 + inner, 0, 0])[0]].sort(function (a, b) { return a - b; });
    return { parts: parts, screws: fixings, checks: checks,
      info: { key: c.key, name: c.name, levels: levels, sag: sag, inner: xs, front: c.front, useful: d - pocket, pins: hinged ? [pinX, inner - pinX].map(function (x) { return point([inner0 + x, 0, 0])[0]; }) : [], doors: c.doors || null, top: z0 + h, hanging: stacked,
        allowed: allowed.map(function (v) { return v + z0; }), placed: placed.map(function (v) { return v + z0; }) } };
  }

  /* ---------- furniture ---------- */

  function buildLibrary(p, room) {
    return [buildCarcass(p, { key: "lib", name: "Libreria", x: 0, mirror: false, width: room.doorX - p.lib_short, height: p.alcove_height, ceiling: true,
      front: room.leftDepth - p.front_recess, wall: true, end: p.end_style, endLength: p.end_length,
      fixed: p.fixed_shelves, shift: p.fixed_shift, movable: p.movable_shelves, heights: p.shelf_heights, pitch: p.pitch, backScrews: 0, tag: "L", wallDepth: room.leftDepth })];
  }

  /** Two units side by side, mirrored so that the open end faces the door, plus the rail. */
  function buildWardrobe(p, room) {
    var total = room.endX - room.rightX - p.wardrobe_short, shelved = p.end_style === ROUND || p.end_style === TRI;
    var same = shelved && p.end_match === SAME, endAt = same ? libraryLevels(p) : null, endLength = same ? p.end_length : p.wardrobe_end_length;
    // Nearly the height of a library shelf: make it exactly that, so that the two sides match.
    var over = EDGE + p.material_thickness / p.scale, height = p.wardrobe_height;
    if (same) endAt.forEach(function (z) { if (Math.abs(z + over - p.wardrobe_height) <= 15) height = z + over; });
    var bay = (total - (shelved ? endLength : 0)) / 2;
    function unit(key, from, width, wall, end, backFrom) {
      return buildCarcass(p, { key: key, name: "Guardaroba", x: room.endX - from, mirror: true, width: width, height: height, ceiling: false,
        front: p.wardrobe_depth, wall: wall, end: end, endAt: endAt, endLength: endLength, fixed: 0, shift: 0,
        movable: p.wardrobe_shelves, heights: p.wardrobe_heights, pitch: p.wardrobe_pitch, backScrews: 2, tag: "D", doors: p.wardrobe_front === "Aperto" ? null : p.wardrobe_front, fromWall: from, backFrom: backFrom, wallDepth: room.rightDepth });
    }
    var out = [unit("war1", 0, bay, true, null, 0), unit("war2", bay, total - bay, false, p.end_style, 2)];

    // Hangers hang at an angle, because a hanger is wider than twice the rail distance.
    var a = p.rod_distance, sin = Math.min(1, (a - 15) / (HANGER / 2)), cos = Math.sqrt(1 - sin * sin), closed = p.hanging_front === CABINET;
    var reach = a + HANGER / 2 * sin + 15, from = room.rightX + 30, to = room.endX, floor = height;
    if (closed) {
      // The top stays below the lowest point of the ceiling, so the doors can be plain rectangles.
      var high = Math.min(p.telaio_height, room.lowEnd - p.ceiling_gap);
      var upper = buildCarcass(p, { key: "war3", name: "Armadio alto", x: room.endX, mirror: true, width: total, height: high, ceiling: false, base: height, seam: bay,
        front: p.wardrobe_depth, wall: true, end: p.end_style, endAt: endAt, endLength: endLength, fixed: 0, shift: 0, movable: 0, heights: [], pitch: p.wardrobe_pitch,
        backScrews: 3, tag: "A", doors: HINGED, fromWall: 0, backFrom: 4, wallDepth: room.rightDepth, pins: out[0].info.pins.concat(out[1].info.pins), roof: function (x) { return ceilingAt(p, room, x); }, bends: p.slope_run ? [room.endX - p.slope_run] : [] });
      out.push(upper);
      from = upper.info.inner[0] + 3; to = upper.info.inner[1] - 3; floor = upper.info.levels[0].z + p.material_thickness / p.scale;
      var inside = p.back_gap + upper.info.useful, least = Math.ceil((p.wardrobe_depth + reach - inside) / 10) * 10;
      upper.checks.push({ level: inside >= reach ? "ok" : "fail", text: inside >= reach ? "Armadio alto: le grucce stanno dentro con " + it1((inside - reach) / 10) + " cm di margine dalle ante."
        : "Armadio alto: le grucce toccano le ante. La profondità del guardaroba deve essere almeno " + it1(least / 10) + " cm, cioè deve sporgere di almeno " + it1(Math.max(0, least - room.rightDepth) / 10) + " cm dal filo del muro." });
      upper.checks.push({ level: "warn", text: "Armadio alto: il tubo resta fissato al muro, ma va accorciato a " + it1((to - from) / 10) + " cm." });
      upper.checks.push({ level: "warn", text: "Armadio alto: le due ante sono grandi. In legno da " + it1(p.material_thickness / p.scale) + " mm possono incurvarsi un po': scegliere pannelli ben piani." });
    }
    var usable = to - from - HANGER * cos, n = Math.max(0, Math.floor(usable * sin / 40) + 1), clear = p.rod_height - floor;
    var slope = p.slope_run ? p.slope_drop : 0;
    out[0].checks.push({ level: "ok", text: "Tubo: grucce a circa " + (Math.asin(sin) * 180 / Math.PI).toFixed(0) + "° dal muro, posto per circa " + n + " camicie, che arrivano a " + it1(reach / 10) + " cm dal muro." });
    out[0].checks.push({ level: clear >= 980 ? "ok" : "warn", text: "Tubo: " + it1(clear / 10) + " cm liberi sotto (per camicie e giacche ne servono circa 100)." });
    if (p.rod_height > p.alcove_height - slope - 60) out[0].checks.push({ level: "warn", text: "Tubo: troppo vicino al soffitto inclinato nell'angolo destro." });
    out[0].checks.push({ level: "ok", text: "Guardaroba: profondità utile dei ripiani " + it1(out[0].info.useful / 10) + " cm." });
    if (closed || p.wardrobe_front === HINGED) out[0].checks.push({ level: "ok", text: "Ante: girano su perni di legno; due battute le fermano in chiusura e portano le calamite." });
    out[0].rod = { from: from, to: to, distance: a, height: p.rod_height, angle: Math.asin(sin), count: n, hanger: HANGER, closed: closed };
    return out;
  }

  /* ---------- between bed and sofa (study) ---------- */

  /**
   * What stands in the gap between the corner of the wardrobe and the bed. It is only a study of
   * size and position: plain boards without joints, kept apart from the parts to cut until the
   * idea is chosen. It starts at the wall and runs along y, and includes a bedside table.
   */
  function buildDivider(p, room) {
    if (p.divider === NO_DIVIDER) return null;
    var t = p.material_thickness / p.scale, kind = p.divider, stairs = kind === STEPS, table = kind === TABLE, D = table ? p.night_width : p.divider_depth, wallY = room.rightDepth + p.zoccoletto_thickness;
    var bed = room.endX + p.sleep_gap + p.sleep_shift, parts = [], checks = [], slots = [], cables = [], i, j, high, sag = 0, pull = 0;
    var L = stairs ? p.stair_rows * p.stair_cube + t : table ? p.night_length : p.hang_length;
    var x0 = table ? bed - p.night_away - D : room.endX + (stairs ? p.stair_away : p.hang_away), out = stairs ? p.stair_out : table ? p.night_out : p.hang_out, y0 = wallY + Math.max(5, out);   // never tight against an uneven wall
    function board(id, name, kind, x, y, z, w, d, h, explode) {   // the thin side gives the direction
      var o = { id: "div-" + id, name: name, kind: kind, module: "div", thickness: t, holes: [], circles: [], explode: explode };
      if (Math.abs(h - t) < 1e-9) { o.outline = rect(0, 0, w, d); o.origin = [x, -(y + d), z]; o.u = [1, 0, 0]; o.v = [0, 1, 0]; }
      else if (Math.abs(d - t) < 1e-9) { o.outline = rect(0, 0, w, h); o.origin = [x, -y, z]; o.u = [1, 0, 0]; o.v = [0, 0, 1]; }
      else { o.outline = rect(0, 0, d, h); o.origin = [x, -(y + d), z]; o.u = [0, 1, 0]; o.v = [0, 0, 1]; }
      parts.push(o);
    }
    function slot(y, z, d, h, back) { slots.push({ x: x0 + (back || 0), y: y, z: z, w: D - (back || 0), d: d, h: h }); }
    var nw = bed - 15 - (x0 + D), nz = p.night_height;
    if (stairs) {
      // Columns of square compartments, one fewer at each step down to the floor. No back: one can see through.
      var c = p.stair_cube, rows = p.stair_rows, foot0 = 20;
      high = foot0 + rows * c + t;
      for (i = 0; i <= rows; i++) board("side-" + i, "Gradoni: montante", "side", x0, y0 + c * i, 0, D, t, foot0 + c * (rows - Math.max(0, i - 1)), [0, 0, 0]);
      for (i = 0; i < rows; i++) {
        var y = y0 + c * i, n = rows - i;
        for (j = 0; j < n; j++) { board("shelf-" + i + "-" + j, "Gradoni: ripiano", "fixed", x0, y + t, foot0 + c * j, D, c - t, t, [0.4, 0, 0]); slot(y + t, foot0 + c * j + t, c - t, c - t); }
        board("top-" + i, "Gradoni: piano", "fixed", x0, i ? y + t : y, foot0 + c * n, D, i ? c : c + t, t, [0, 0, 0.3]);
      }
    } else if (table) {
      high = nz;
      // The two ends stand across the bed, so the shelves can be reached lying down.
      var wall = p.night_open === BED_SIDE ? t : 0, low = 60, gapZ = (nz - t - low) / p.night_shelves;
      [y0, y0 + L - t].forEach(function (y, k) { board("side-" + k, "Comodino: fianco", "side", x0, y, 0, D, t, nz - t, [0, k ? -0.2 : 0.2, 0]); });
      board("top", "Comodino: piano", "fixed", x0, y0, nz - t, D, L, t, [0, 0, 0.3]);
      if (wall) board("back", "Comodino: dietro", "side", x0, y0 + t, low, t, L - 2 * t, nz - t - low, [-0.3, 0, 0]);
      for (i = 0; i < p.night_shelves; i++) {
        board("shelf-" + i, "Comodino: ripiano", "fixed", x0 + wall, y0 + t, low + gapZ * i, D - wall, L - 2 * t, t, [0.3, 0, 0]);
        slot(y0 + t, low + gapZ * i + t, L - 2 * t, gapZ - t, wall);
      }
    } else {
      // Shelves of two glued layers, held only by four steel cables. The lowest one serves as bedside table.
      var roof = ceilingAt(p, room, x0 + D), topShelf = Math.min(roof - 330, nz - 2 * t + (p.hang_shelves - 1) * 400), rise = (topShelf - (nz - 2 * t)) / (p.hang_shelves - 1), inset = 25;
      for (j = 0; j < p.hang_shelves; j++) {
        var z = nz - 2 * t + rise * j;
        [0, 1].forEach(function (k) { board("shelf-" + j + "-" + k, "Ripiano sospeso (due strati)", "fixed", x0, y0, z + t * k, D, L, t, [0, 0, 0.1 * j]); });
        slot(y0, z + 2 * t, L, (j < p.hang_shelves - 1 ? rise : roof - topShelf) - 2 * t);
      }
      high = topShelf + 2 * t;
      [inset, D - inset].forEach(function (x) { [inset, L - inset].forEach(function (y) {
        cables.push({ x: x0 + x, y: y0 + y, from: nz - 2 * t - 12, to: ceilingAt(p, room, x0 + x) });
      }); });
      var h2 = 2 * t, spanY = L - 2 * inset;
      sag = 5 * (HANG_LOAD * 9.81 / 1000) * Math.pow(spanY, 4) / (384 * E_PLY * D * h2 * h2 * h2 / 12);
    }

    function check(level, text) { checks.push({ level: level, text: kind + ": " + text }); }
    function cm(v) { return it1(v / 10) + " cm"; }
    var gap = bed - room.endX, foot = room.rightDepth + p.zoccoletto_thickness + 5 + p.sleep_length, free = foot - (y0 + L);
    if (x0 < room.endX || nw < -0.01) check("fail", "non entra tra lo spigolo e il letto. Spostarlo, oppure ridurre la misura o la distanza dall'armadio.");
    else if (stairs) check("ok", "dista " + cm(p.stair_away) + " dall'armadio e " + cm(nw + 15) + " dal letto.");
    else if (!table) check(nw <= 250 ? "ok" : "warn", "il ripiano più basso fa da comodino, a " + cm(nz) + " da terra e a " + cm(nw + 15) + " dal letto.");
    check(free >= 700 && gap >= 500 ? "ok" : "warn", "oltre il mobile restano " + cm(Math.max(0, free)) + " di letto libero, con un passaggio di " + cm(gap) + (free >= 700 && gap >= 500 ? ": si scende anche da questo lato." : ": scendere da questo lato è scomodo."));
    if (p.sleep_width + p.sleep_gap + p.sleep_shift > p.right_wall_width - p.zoccoletto_thickness - p.chest_depth) check("fail", "il letto spostato urta l'armadietto in fondo.");
    var surface = parts.reduce(function (a, q) { return a + partArea(q); }, 0), weight = surface * t * 680e-9;
    if (table) {
      check("ok", "sta a terra e si può spostare.");
      if (p.night_open === BOTH_SIDES) check("warn", "senza schienale la rigidità dipende solo dagli incastri: da provare nel modellino in cartone.");
    }
    else if (stairs) {
      if (out <= 20) check("ok", "sta a terra, si avvita al muro accanto allo spigolo ed è aperto da entrambi i lati.");
      else check("warn", "a " + cm(out) + " dal muro non si può avvitare direttamente e, alto e stretto com'è, può ribaltarsi: serve un distanziale fissato al muro.");
      check("warn", "senza schienale la rigidità dipende solo dagli incastri. Se nel modellino in cartone oscilla, basta chiudere uno o due scomparti.");
      if (high > ceilingAt(p, room, x0 + D) - p.ceiling_gap) check("fail", "è più alto del soffitto.");
    } else {
      pull = (weight + HANG_LOAD * L / 1000 * p.hang_shelves) / 4;
      check(sag <= L / 300 ? "ok" : "warn", "con " + HANG_LOAD + " kg per metro i ripiani si flettono di circa " + it1(sag) + " mm" + (sag <= L / 300 ? "." : ": troppo, vanno accorciati."));
      check("warn", "con " + HANG_LOAD + " kg per metro ogni cavo porta circa " + Math.ceil(pull) + " kg. Va bene per cose leggere, non per file di libri, e prima bisogna sapere com'è fatto il soffitto.");
      check("warn", "appeso solo a quattro cavi dondola quando lo si tocca. Per fermarlo basta un distanziale nascosto verso il muro.");
    }
    return { kind: kind, parts: parts, checks: checks, slots: slots, box: [x0, x0 + D, y0, y0 + L], height: high, cables: cables, free: free,
      night: stairs ? null : [x0, y0, nz, D, L], area_m2: surface / 1e6, weight_kg: weight };
  }

  /* ---------- cutting ---------- */

  /** Scaled, kerf-compensated shape with its corner at the origin. */
  function cutShape(part, p) {
    var s = p.scale, k = p.kerf / 2;
    function sc(poly) { return poly.map(function (q) { return [q[0] * s, q[1] * s]; }); }
    var outline = offset(sc(part.outline), k), b = bounds(outline);
    function mv(poly) { return poly.map(function (q) { return [q[0] - b[0], q[1] - b[1]]; }); }
    return {
      id: part.id, name: part.name, kind: part.kind, w: b[2] - b[0], h: b[3] - b[1], outline: mv(outline),
      holes: part.holes.map(function (q) { return mv(offset(sc(q), -k)); }),
      circles: part.circles.map(function (c) { return { x: c.x * s - b[0], y: c.y * s - b[1], r: Math.max(0.1, c.r * s - k) }; })
    };
  }

  function rotate(shape) {
    function r(q) { return [shape.h - q[1], q[0]]; }
    return {
      id: shape.id, name: shape.name, kind: shape.kind, w: shape.h, h: shape.w,
      outline: shape.outline.map(r), holes: shape.holes.map(function (o) { return o.map(r); }),
      circles: shape.circles.map(function (c) { return { x: shape.h - c.y, y: c.x, r: c.r }; })
    };
  }

  /** Rectangle packing that also reuses the openings cut from the side panels. */
  function nest(shapes, p) {
    var sheets = [], tooBig = [], g = NEST_GAP;
    var L = Math.max(p.bed_length, p.bed_width), B = Math.min(p.bed_length, p.bed_width);
    function hits(a, b) { return a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.h - 1e-6 && b.y < a.y + a.h - 1e-6; }
    function place(sheet, shape, x, y, nested) {
      var used = { x: x, y: y, w: shape.w + g, h: shape.h + g }, next = [];
      sheet.free.forEach(function (f) {
        if (!hits(f, used)) { next.push(f); return; }
        if (used.x > f.x) next.push({ x: f.x, y: f.y, w: used.x - f.x, h: f.h, nested: f.nested });
        if (used.x + used.w < f.x + f.w) next.push({ x: used.x + used.w, y: f.y, w: f.x + f.w - used.x - used.w, h: f.h, nested: f.nested });
        if (used.y > f.y) next.push({ x: f.x, y: f.y, w: f.w, h: used.y - f.y, nested: f.nested });
        if (used.y + used.h < f.y + f.h) next.push({ x: f.x, y: used.y + used.h, w: f.w, h: f.y + f.h - used.y - used.h, nested: f.nested });
      });
      next = next.filter(function (a, i) {
        return !next.some(function (b, j) {
          var inside = a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;
          var same = a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
          return i !== j && inside && (!same || j < i);
        });
      });
      shape.holes.forEach(function (hole) {
        var b = bounds(hole), c = 8 * p.scale + g;   // stay clear of the chamfered corners
        if (b[2] - b[0] > 40 && b[3] - b[1] > 40) next.push({ x: x + b[0] + c, y: y + b[1] + c, w: b[2] - b[0] - 2 * c + g, h: b[3] - b[1] - 2 * c + g, nested: true });
      });
      sheet.free = next;
      sheet.items.push({ x: x, y: y, shape: shape, nested: !!nested });
    }
    shapes.slice().sort(function (a, b) { return Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h; }).forEach(function (shape) {
      var options = [shape, rotate(shape)];
      function tryAll() {
        var best = null;
        sheets.forEach(function (sheet, si) {
          sheet.free.forEach(function (f) {
            options.forEach(function (o) {
              if (o.w + g > f.w + 1e-6 || o.h + g > f.h + 1e-6) return;
              var score = si * 1e6 + Math.min(f.w - o.w, f.h - o.h) - (f.nested ? 1e9 : 0);   // openings on any sheet first: that wood is scrap
              if (!best || score < best.score) best = { score: score, sheet: sheet, o: o, x: f.x, y: f.y, nested: f.nested };
            });
          });
        });
        if (best) place(best.sheet, best.o, best.x, best.y, best.nested);
        return !!best;
      }
      if (tryAll()) return;
      sheets.push({ w: L, h: B, items: [], free: [{ x: BED_MARGIN, y: BED_MARGIN, w: L - 2 * BED_MARGIN + g, h: B - 2 * BED_MARGIN + g }] });
      if (!tryAll()) { sheets.pop(); tooBig.push(shape); }
    });
    sheets.forEach(function (sheet) { delete sheet.free; });
    return { sheets: sheets, tooBig: tooBig };
  }

  /**
   * Fit test: a plate with seven slots from looser to tighter, and a tab to try.
   * The number of dots above each slot identifies it (see `values`).
   */
  function coupon(overrides) {
    var p = resolve(overrides), t = p.material_thickness, len = 25, q = JSON.parse(JSON.stringify(p));
    q.scale = 1;
    var values = [-0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4], step = Math.max(t + 14, 24), holes = [], circles = [];
    values.forEach(function (v, i) {
      var x = step * (i + 0.5);
      holes.push(rect(x - (t - v) / 2, 10, x + (t - v) / 2, 10 + len));
      for (var k = 0; k <= i; k++) circles.push({ x: x - 4.5 + (k % 4) * 3, y: 41 + Math.floor(k / 4) * 3, r: 0.6 });
    });
    var plate = { id: "fit-plate", name: "Piastra di prova", kind: "side", outline: rect(0, 0, step * values.length, 52), holes: holes, circles: circles };
    var tab = { id: "fit-tab", name: "Linguetta di prova", kind: "clip", holes: [], circles: [],
      outline: [[0, 0], [45, 0], [45, 40], [35, 40], [35, 40 + t], [10, 40 + t], [10, 40], [0, 40]] };
    return { values: values, sheets: nest([cutShape(plate, q), cutShape(tab, q)], q).sheets };
  }

  /* ---------- file formats ---------- */

  function f3(n) { return (Math.round(n * 1000) / 1000).toString(); }

  // Cutting order. Parts nested in an opening must be cut before the opening
  // itself, otherwise the waste piece holding them drops out first.
  var LAYERS = [
    { name: "1_NESTED_HOLES", color: "#00a000", aci: 3 }, { name: "2_NESTED_PARTS", color: "#c000c0", aci: 6 },
    { name: "3_HOLES", color: "#0000ff", aci: 5 }, { name: "4_OUTLINES", color: "#ff0000", aci: 1 }
  ];

  /** Shapes of a sheet, grouped by layer and in sheet coordinates. */
  function sheetLayers(sheet) {
    return LAYERS.map(function (layer, li) {
      var polys = [], circles = [];
      sheet.items.forEach(function (it) {
        if (it.nested !== (li < 2)) return;
        function move(poly) { return poly.map(function (q) { return [q[0] + it.x, q[1] + it.y]; }); }
        if (li % 2) polys.push(move(it.shape.outline));
        else {
          it.shape.holes.forEach(function (h) { polys.push(move(h)); });
          it.shape.circles.forEach(function (c) { circles.push({ x: c.x + it.x, y: c.y + it.y, r: c.r }); });
        }
      });
      return { layer: layer, polys: polys, circles: circles };
    });
  }

  function sheetSVG(sheet) {
    var out = ['<svg xmlns="http://www.w3.org/2000/svg" width="' + f3(sheet.w) + 'mm" height="' + f3(sheet.h) + 'mm" viewBox="0 0 ' + f3(sheet.w) + " " + f3(sheet.h) + '">'];
    sheetLayers(sheet).forEach(function (l) {
      out.push('<g id="layer-' + l.layer.name + '" fill="none" stroke="' + l.layer.color + '" stroke-width="0.1">');
      l.circles.forEach(function (c) { out.push('<circle cx="' + f3(c.x) + '" cy="' + f3(sheet.h - c.y) + '" r="' + f3(c.r) + '"/>'); });
      l.polys.forEach(function (poly) {
        out.push('<path d="M' + poly.map(function (q) { return f3(q[0]) + " " + f3(sheet.h - q[1]); }).join("L") + 'Z"/>');
      });
      out.push("</g>");
    });
    return out.join("\n") + "\n</svg>\n";
  }

  /** AutoCAD R12 DXF, one layer per cutting step. Some online shops only accept a single layer: `flat`. */
  function sheetDXF(sheet, flat) {
    var layers = flat ? [{ name: "TAGLIO", aci: 1 }] : LAYERS;
    var o = ["0", "SECTION", "2", "HEADER", "9", "$ACADVER", "1", "AC1009", "9", "$INSUNITS", "70", "4", "0", "ENDSEC",
      "0", "SECTION", "2", "TABLES", "0", "TABLE", "2", "LAYER", "70", String(layers.length)];
    layers.forEach(function (l) { o.push("0", "LAYER", "2", l.name, "70", "0", "62", String(l.aci), "6", "CONTINUOUS"); });
    o.push("0", "ENDTAB", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES");
    sheetLayers(sheet).forEach(function (l) {
      var name = flat ? "TAGLIO" : l.layer.name;
      l.circles.forEach(function (c) { o.push("0", "CIRCLE", "8", name, "10", f3(c.x), "20", f3(c.y), "30", "0", "40", f3(c.r)); });
      l.polys.forEach(function (poly) {
        o.push("0", "POLYLINE", "8", name, "66", "1", "10", "0", "20", "0", "30", "0", "70", "1");
        poly.forEach(function (q) { o.push("0", "VERTEX", "8", name, "10", f3(q[0]), "20", f3(q[1]), "30", "0"); });
        o.push("0", "SEQEND", "8", name);
      });
    });
    o.push("0", "ENDSEC", "0", "EOF");
    return o.join("\n") + "\n";
  }

  /* ---------- asking for a quote ---------- */

  /** What a laser cutting service needs to give a price: the sheets, the test piece and the request. */
  function quote(model, flat) {
    var p = model.params, length = 0, shapes = 0;
    function say(v) { return String(Math.round(v * 100) / 100).replace(".", ","); }
    model.sheets.forEach(function (s) {
      sheetLayers(s).forEach(function (l) {
        l.circles.forEach(function (c) { length += 2 * Math.PI * c.r; shapes++; });
        l.polys.forEach(function (q) { shapes++; q.forEach(function (a, i) { var b = q[(i + 1) % q.length]; length += Math.hypot(b[0] - a[0], b[1] - a[1]); }); });
      });
    });
    var files = model.sheets.map(function (s, i) { return { name: "pannello-" + (i < 9 ? "0" : "") + (i + 1) + ".dxf", text: sheetDXF(s, flat) }; });
    files.push({ name: "prova-incastri.dxf", text: sheetDXF(coupon(p).sheets[0], flat) });
    var n = model.sheets.length, text = [
      "Oggetto: richiesta di preventivo, taglio laser di " + n + " pannelli di legno da " + say(p.material_thickness) + " mm",
      "",
      "Buongiorno,",
      "",
      "vorrei un preventivo per il taglio laser dei pezzi di una libreria e di un guardaroba a incastro, che monterò da me.",
      "",
      "- Materiale: [betulla / pioppo] multistrato, spessore " + say(p.material_thickness) + " mm, fornito da voi",
      "- Quantità: " + n + " pannelli da " + say(p.bed_length / 10) + " × " + say(p.bed_width / 10) + " cm, tutti diversi, una copia ciascuno",
      "- Taglio: circa " + Math.round(length / 1000) + " m in totale, " + shapes + " contorni chiusi, nessuna incisione",
      "- File: DXF R12 in millimetri, scala 1:1, in allegato",
      "- Consegna: [città], oppure ritiro",
      "",
      "Due indicazioni sui file:",
      "- I contorni compensano già una larghezza di taglio di " + say(p.kerf) + " mm. Se la vostra è diversa, ditemelo e li rigenero.",
      flat ? "- Tutti i contorni sono su un solo livello. Vanno tagliati dall'interno verso l'esterno, perché alcuni pezzi piccoli stanno dentro le aperture di quelli grandi."
        : "- I livelli vanno tagliati nell'ordine dei numeri, da 1 a 4, perché alcuni pezzi piccoli stanno dentro le aperture di quelli grandi.",
      "",
      "Vi chiedo di indicarmi:",
      "1. il prezzo di materiale, taglio e spedizione, con l'IVA;",
      "2. lo spessore reale del pannello e la sua tolleranza, perché gli incastri dipendono da quello;",
      "3. il prezzo della sola prova degli incastri (file prova-incastri.dxf), che vorrei tagliare per prima;",
      "4. i tempi di consegna;",
      "5. se conviene usare pannelli di un altro formato: in quel caso ridispongo i pezzi.",
      "",
      "Il progetto è quasi definitivo: prima dell'ordine potrei correggere qualche misura.",
      "",
      "Grazie, cordiali saluti",
      "[nome e telefono]", ""].join("\n");
    return { text: text, files: files, cut_m: length / 1000, shapes: shapes };
  }

  /* ---------- entry point ---------- */

  function build(overrides) {
    var p = resolve(overrides), room = roomOf(p), units = [];
    room.lowEnd = ceilingAt(p, room, room.endX); room.lowFar = ceilingAt(p, room, room.farX);
    if (p.build_what !== WAR) units = units.concat(buildLibrary(p, room));
    if (p.build_what !== LIB) units = units.concat(buildWardrobe(p, room));
    var out = { params: p, room: room, parts: [], screws: [], checks: [], modules: [], rod: null }, seen = {};
    units.forEach(function (r) {
      out.parts = out.parts.concat(r.parts);
      out.screws = out.screws.concat(r.screws);
      out.modules.push(r.info);
      if (r.rod) out.rod = r.rod;
      r.checks.forEach(function (c) { if (!seen[c.text]) { seen[c.text] = 1; out.checks.push(c); } });
    });
    // Not among the parts to cut: see buildDivider.
    out.study = buildDivider(p, room);
    if (out.study) out.checks = out.checks.concat(out.study.checks);
    var t = p.material_thickness / p.scale;
    if (t > 16 || t < 5) out.checks.push({ level: "warn", text: "Gli incastri sono proporzionati per legno da 5–16 mm; qui è " + it1(t) + " mm." });
    if (p.beam_height > 0 && p.beam_height < 28) out.checks.push({ level: "warn", text: "Travetti portati a 28 mm, il minimo per i loro incastri." });
    var deepest = out.screws.reduce(function (m, f) { return Math.max(m, f.drill); }, 0);
    if (deepest) out.checks.push({ level: deepest <= p.max_drill_depth ? "ok" : "fail", text: "Foro più profondo nei muri: " + deepest.toFixed(0) + " mm (limite " + p.max_drill_depth + " mm)." });

    var nested = nest(out.parts.map(function (q) { return cutShape(q, p); }), p);
    out.sheets = nested.sheets;
    if (nested.tooBig.length) out.checks.unshift({ level: "fail", text: "Troppo grandi per il piano laser: " + nested.tooBig.map(function (q) { return q.name; }).filter(function (n, i, all) { return all.indexOf(n) === i; }).join(", ") + ". Serve un piano di almeno " +
      [Math.max, Math.min].map(function (pick) { return Math.ceil((Math.max.apply(0, nested.tooBig.map(function (q) { return pick(q.w, q.h); })) + 2 * BED_MARGIN) / 10); }).join(" × ") + " cm." });

    var groups = {}, net = 0;
    out.parts.forEach(function (q) {
      var key = JSON.stringify([q.name, q.outline, q.holes, q.circles]), b = bounds(q.outline);
      groups[key] = groups[key] || { name: q.name, kind: q.kind, count: 0, length: Math.max(b[2] - b[0], b[3] - b[1]), width: Math.min(b[2] - b[0], b[3] - b[1]) };
      groups[key].count++;
      net += partArea(q);
    });
    out.bom = Object.keys(groups).map(function (k) { return groups[k]; });
    out.stats = {
      thickness: t, net_area_m2: net / 1e6, weight_kg: net * t * 680e-9, sheet_count: out.sheets.length, part_count: out.parts.length,
      sheet_use: out.sheets.length ? net * p.scale * p.scale / (out.sheets.length * p.bed_length * p.bed_width) : 0
    };
    // How far the real room may differ from the drawings before something no longer fits.
    var lib = out.modules.filter(function (m) { return m.key === "lib"; })[0];
    out.tolerances = [
      ["Larghezza delle due nicchie", "fino a " + (p.door_gap - 2) + " mm in meno; se è di più, cresce solo lo spazio accanto al telaio"],
      ["Gobbe della parete di fondo", "fino a " + p.back_gap + " mm"],
      ["Zoccoletto più spesso o più alto", "fino a " + p.zoccoletto_gap + " mm"],
      ["Pavimento irregolare", "gobbe fino a " + RELIEF + " mm tra gli appoggi a terra; le pendenze si correggono con zeppe"]
    ];
    if (lib) out.tolerances.splice(1, 0, ["Altezza del soffitto a sinistra", "fino a " + Math.floor(p.alcove_height - Math.sqrt(lib.top * lib.top + Math.pow(lib.front - p.back_gap, 2))) +
      " mm in meno montandola a terra, " + p.ceiling_gap + " mm montandola in piedi; se è di più, si aggiungono spessori"]);
    return out;
  }

  return { SCHEMA: SCHEMA, LEVELS: LEVELS, defaults: defaults, build: build, coupon: coupon, sheetSVG: sheetSVG, sheetDXF: sheetDXF, quote: quote };
})();
