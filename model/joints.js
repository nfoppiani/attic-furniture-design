/*
 * How the furniture is put together: a close-up of every kind of joint and a
 * catalogue of every distinct part. Everything is taken from the real model, so
 * the pictures always match the parts that will be cut.
 *
 * joints(model) returns close-ups. Each one has
 *   pieces: [{ id, name, kind, origin, u, v, thickness, shapes, cuts, steps, turn, shift }]
 *     shapes: [{ outline, holes }] cropped around the joint; cuts: lines where the crop runs
 *     steps: [{ at: [from, to], by: [x, y, z] }] how the part moves while taking it apart (0 to 1)
 *   hardware: screws, plugs and blocks of wall, with the same kind of steps
 * Texts are in Italian.
 */
var AlcoveJoints = (function () {
  "use strict";

  /* ---------- cropping flat parts ---------- */

  function area(poly) {
    for (var a = 0, i = 0; i < poly.length; i++) { var p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
    return a / 2;
  }
  function inside(pt, poly) {
    for (var c = false, i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if (a[1] > pt[1] !== b[1] > pt[1] && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }

  /** Keep the side of a line: rings are counter-clockwise outlines and clockwise holes. */
  function cutHalf(rings, axis, value, sign) {
    function side(p) { return sign * (p[axis] - value); }
    var out = [], chains = [], marks = [];
    rings.forEach(function (ring) {
      var n = ring.length, start = -1, i;
      for (i = 0; i < n; i++) if (side(ring[i]) < 0 && side(ring[(i + 1) % n]) >= 0) { start = i; break; }
      if (start < 0) { if (side(ring[0]) >= 0) out.push(ring); return; }
      function cross(a, b) {
        var f = (value - a[axis]) / (b[axis] - a[axis]), p = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        p[axis] = value; return p;
      }
      var chain = null;
      for (i = 0; i < n; i++) {
        var a = ring[(start + i) % n], b = ring[(start + i + 1) % n], sa = side(a) >= 0, sb = side(b) >= 0;
        if (!sa && sb) { chain = [cross(a, b), b]; chains.push(chain); marks.push({ s: chain[0][1 - axis], chain: chain, entry: true }); }
        else if (sa && sb) chain.push(b);
        else if (sa && !sb) { var q = cross(a, b); chain.push(q); marks.push({ s: q[1 - axis], chain: chain, entry: false }); }
      }
    });
    // Along the line, the wood lies between the 1st and 2nd crossing, the 3rd and 4th, and so on.
    marks.sort(function (a, b) { return a.s - b.s; });
    marks.forEach(function (m, i) { m.mate = marks[i ^ 1]; });
    var used = [];
    chains.forEach(function (first) {
      if (used.indexOf(first) >= 0) return;
      var ring = [], chain = first;
      do {
        used.push(chain); ring = ring.concat(chain);
        chain = marks.filter(function (m) { return m.chain === chain && !m.entry; })[0].mate.chain;
      } while (used.indexOf(chain) < 0);
      out.push(ring);
    });
    return out;
  }

  /** Crop to [[a0, a1], [b0, b1]] in the coordinates of the part. */
  function crop(part, range) {
    var ccw = function (poly, want) { return area(poly) * want < 0 ? poly.slice().reverse() : poly.slice(); };
    var rings = [ccw(part.outline, 1)].concat(part.holes.map(function (h) { return ccw(h, -1); }), part.circles.map(function (c) {
      var ring = [];
      for (var k = 0; k < 24; k++) ring.push([c.x + c.r * Math.cos((k + 0.37) * Math.PI / 12), c.y + c.r * Math.sin((k + 0.37) * Math.PI / 12)]);
      return ccw(ring, -1);
    }));
    var cuts = [];
    [0, 1].forEach(function (axis) {
      var v = part.outline.map(function (q) { return q[axis]; }), lo = Math.min.apply(0, v), hi = Math.max.apply(0, v);
      // A hair off round numbers, so that the line never runs through a corner.
      if (range[axis][0] > lo + 0.5) { var a = range[axis][0] + 0.0137; rings = cutHalf(rings, axis, a, 1); cuts.push([axis, a]); }
      if (range[axis][1] < hi - 0.5) { var b = range[axis][1] + 0.0137; rings = cutHalf(rings, axis, b, -1); cuts.push([axis, b]); }
    });
    var shapes = rings.filter(function (r) { return area(r) > 0.01; }).map(function (r) { return { outline: r, holes: [] }; });
    rings.filter(function (r) { return area(r) < -0.01; }).forEach(function (r) {
      (shapes.filter(function (s) { return inside(r[0], s.outline); })[0] || shapes[0]).holes.push(r);
    });
    return { shapes: shapes, cuts: cuts };
  }

  var WIDE = [-1e5, 1e5];
  /** Crop to a box in the room: [[x0, x1], [y0, y1], [z0, z1]]. */
  function cropTo(part, box) {
    return crop(part, [part.u, part.v].map(function (dir) {
      var k = Math.abs(dir[0]) > 0.5 ? 0 : Math.abs(dir[1]) > 0.5 ? 1 : 2, r = [0, 1].map(function (i) { return (box[k][i] - part.origin[k]) * dir[k]; });
      return r[0] < r[1] ? r : [r[1], r[0]];
    }));
  }

  function boundsOf(part) {
    var b = [[1e9, -1e9], [1e9, -1e9], [1e9, -1e9]], u = part.u, v = part.v;
    var n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    part.outline.forEach(function (q) {
      [0, part.thickness].forEach(function (w) {
        for (var k = 0; k < 3; k++) { var c = part.origin[k] + u[k] * q[0] + v[k] * q[1] + n[k] * w; b[k][0] = Math.min(b[k][0], c); b[k][1] = Math.max(b[k][1], c); }
      });
    });
    return b;
  }

  /* ---------- joints ---------- */

  function baseName(name) { return name.replace(/, pezzo \d+$/, "").replace(/ \(dietro\)$/, ""); }
  function cm(v) { return (Math.round(v) / 10).toFixed(1).replace(".", ",").replace(",0", ""); }
  function mm(v) { return (Math.round(v * 10) / 10).toFixed(1).replace(".", ",").replace(",0", ""); }

  function joints(model) {
    var p = model.params, t = model.stats.thickness, out = [], parts = {};
    model.parts.forEach(function (q) { parts[q.id] = q; });
    function has(id) { return !!parts[id]; }
    function start(prefix) { return model.parts.filter(function (q) { return q.id.indexOf(prefix) === 0; }); }
    function count(name) { return model.parts.filter(function (q) { return baseName(q.name) === name; }).length; }
    function piece(q, box, steps, more) {
      var c = cropTo(q, box || [WIDE, WIDE, WIDE]), o = { id: q.id, name: baseName(q.name), kind: q.kind, origin: q.origin, u: q.u, v: q.v, thickness: q.thickness, shapes: c.shapes, cuts: c.cuts, steps: steps || [] };
      for (var k in more || {}) o[k] = more[k];
      return o;
    }
    function step(from, to, by) { return { at: [from, to], by: by }; }
    function add(j) { j.pieces = j.pieces.filter(function (q) { return q.shapes.length; }); j.hardware = j.hardware || []; out.push(j); }
    /** The piece of a side panel at a given height. Long panels are made of several pieces. */
    function sideAt(prefix, z) { return start(prefix).filter(function (q) { var b = boundsOf(q)[2]; return b[0] <= z && b[1] >= z; })[0]; }
    function level(q) { return q.origin[2]; }

    var lib = has("lib-shelf-top"), m = lib ? "lib" : "war1", mirrored = m === "lib" ? 1 : -1;
    var wallX = lib ? 0 : model.room.endX, away = mirrored;
    /** A box of the given reach from the side wall, whichever side that is on. */
    function fromWall(reach) { return away > 0 ? [wallX - 5, wallX + reach] : [wallX - reach, wallX + 5]; }
    var top = parts[m + "-shelf-top"], zTop = level(top), topBeams = start(m + "-shelf-top-beam-");
    var beams = topBeams.length > 0;

    add({ key: "ripiano-fisso", title: "Ripiano fisso nel fianco", view: [0.9 * away, -1, 0.55],
      pieces: [piece(sideAt(m + "-side-wall-", zTop), [fromWall(160), WIDE, [zTop - 125, zTop + 60]])]
        .concat(piece(top, [fromWall(170), WIDE, WIDE], [step(0, 0.55, [90 * away, 0, 0])]),
          topBeams.map(function (q) { return piece(q, [fromWall(170), WIDE, WIDE], [step(0, 0.55, [90 * away, 0, 0]), step(0.55, 1, [0, 0, -75])]); })),
      what: "I ripiani fissi e i due fianchi formano lo scheletro del mobile. Il ripiano ha linguette che attraversano il fianco e restano a filo all'esterno.",
      how: [beams ? "I travetti si incastrano da sotto nel ripiano." : "Il ripiano non ha travetti.", "Il ripiano si spinge nel fianco, appoggiato a terra, con la mano o con un mazzuolo di gomma.", "Il secondo fianco chiude il mobile dall'altra parte."],
      why: "Nessuna vite e nessuna colla. Il travetto posteriore è più alto e ha due linguette, una sopra l'altra: è quello che impedisce al mobile di inclinarsi di lato, al posto di uno schienale.",
      other: "Colla negli incastri: più rigido, ma non si smonta più. Uno schienale: molto più legno, e dietro la libreria non serve a nulla.",
      open: "Quanto deve essere stretto l'incastro si decide con la prova sul legno vero." });

    if (beams) {
      var bt = boundsOf(top)[0], mid = (bt[0] + bt[1]) / 2, span = [mid - 170, mid + 170];
      add({ key: "travetto", title: "Travetto sotto il ripiano", view: [0.55, -1, 0.6],
        pieces: [piece(top, [span, WIDE, WIDE], [step(0, 1, [0, 0, 70])])].concat(topBeams.map(function (q) { return piece(q, [span, WIDE, WIDE]); })),
        what: "Due listelli in piedi sotto ogni ripiano, uno davanti e uno dietro. Impediscono al ripiano di piegarsi sotto il peso dei libri.",
        how: ["Le linguette del travetto entrano nelle feritoie del ripiano, da sotto.", "Le punte si vedono sopra il ripiano, a filo: sono l'unico segno visibile."],
        why: "Un listello messo di taglio è molto più rigido di una tavola messa in piano. Così bastano " + mm(t) + " mm di legno invece di 15 o 18.",
        other: "Ripiani spessi senza travetti: aspetto più pulito, ma più peso, più costo e meno laser capaci di tagliarli. Si confronta in «Scelte»." });
    }

    var mov = parts[m + "-shelf-movable-1"];
    if (mov) {
      var zm = level(mov), ms = m + "-shelf-movable-1", nearClip = ms + "-clip-L";
      add({ key: "ripiano-mobile", title: "Ripiano mobile sui supporti", view: [0.95 * away, -1, 0.5],
        pieces: [piece(sideAt(m + "-side-wall-", zm), [fromWall(160), WIDE, [zm - 130, zm + 100]])]
          .concat(piece(mov, [fromWall(175), WIDE, WIDE], [step(0, 0.5, [0, 0, 85])]),
            start(ms + "-beam-").map(function (q) { return piece(q, [fromWall(175), WIDE, WIDE], [step(0, 0.5, [0, 0, 85])]); }),
            start(nearClip).map(function (q) { return piece(q, null, [step(0.5, 1, [60 * away, 0, 0])]); })),
        what: "Il ripiano è appoggiato su quattro supporti di legno, due per lato. Si sposta senza attrezzi.",
        how: ["Il supporto si infila nella feritoia del fianco, alla stessa altezza dai due lati.", "Il ripiano si cala dall'alto: i dentini dei supporti entrano nelle sue feritoie.", "Per spostarlo: si vuota, si alza, si spostano i quattro supporti."],
        why: "Il ripiano blocca i supporti e i supporti bloccano il ripiano: nessuno dei due può sfilarsi da solo. Le feritoie sono già tagliate a tutte le altezze, quindi spostare un ripiano non cambia nessun pezzo. Il passo è " + cm(lib ? p.pitch : p.wardrobe_pitch) + " cm.",
        other: "Reggipiano di metallo comprati, in fori da 5 mm: quasi invisibili, ma in " + mm(t) + " mm di legno il foro tiene poco. Ripiani tutti fissi: mobile più semplice e rigido, ma non si regola più." });
    }

    var endShelves = start(m === "lib" ? "lib-end-shelf-" : "war2-end-shelf-");
    if (endShelves.length) {
      var e = endShelves[Math.min(2, endShelves.length - 1)], em = e.module, ze = level(e), eb = boundsOf(e)[0], ex = em === "lib" ? 1 : -1, zr = [ze - 95, ze + 95];
      var held = Math.round(25 - p.back_gap);
      add({ key: "ripiano-aperto", title: "Ripiano aperto verso la porta", view: [0.9 * ex, -1, 0.6],
        pieces: [piece(sideAt(em + "-side-end-", ze), [WIDE, WIDE, zr]), piece(e, null, [step(0, 0.5, [95 * ex, 0, 0])]),
          piece(start(em + "-post-").filter(function (q) { var b = boundsOf(q)[2]; return b[0] <= ze && b[1] >= ze; })[0], [WIDE, WIDE, zr], [step(0, 0.5, [95 * ex, 0, 0]), step(0.5, 1, [0, 75, 0])])], 
        what: "I ripiani arrotondati (o a triangolo) accanto al passaggio. Ognuno è retto da due linguette nel fianco e da un montante, dietro.",
        how: ["Il ripiano si spinge nel fianco con le due linguette.", "Il montante si infila da dietro. Ripiani e montante sono intagliati a metà e si incrociano: il ripiano appoggia nell'intaglio, e non può scendere né salire.", "Si accosta il mobile al muro: da quel momento il montante non può più uscire."],
        why: "Per sfilarsi il montante dovrebbe arretrare di 2,5 cm, ma dietro ha solo " + cm(p.back_gap) + " cm prima del muro: lo blocca la parete, senza viti né colla. Scende fino a terra, con lo stesso intaglio per lo zoccoletto dei fianchi, e da davanti si vede solo lo spessore del legno.",
        other: "Un fianco pieno: più posto per i libri e più semplice, ma più pesante da vedere accanto alla porta. Si confronta in «Scelte».",
        open: "Questi ripiani sono fissi: la loro altezza si decide prima di tagliare." });
    }

    var a = parts["lib-side-wall-1"], b = parts["lib-side-wall-2"];
    if (a && b) {
      var zs = boundsOf(b)[2][0], zc = [zs - 130, zs + 150];
      add({ key: "coda", title: "Giunta a coda di rondine", view: [1, -0.75, 0.3],
        pieces: [piece(a, [WIDE, WIDE, zc]), piece(b, [WIDE, WIDE, zc], [step(0, 1, [110, 0, 0])])],
        what: "Unisce i due pezzi di un fianco, che è troppo lungo per il piano del laser.",
        how: ["I due pezzi si accostano in piano e si premono uno nell'altro di lato, come un puzzle.", "Il fianco verso il muro ha una vite sopra e una sotto la giunta."],
        why: "La forma a coda di rondine non si può aprire tirando: una volta montata, il peso la tiene chiusa.",
        other: "Un servizio con un piano di almeno 2,3 m: fianchi in un pezzo solo e nessuna giunta visibile, ma più difficili da trasportare su per le scale." });
    }

    var far = sideAt(m + "-side-end-", 10), foot = parts[m + "-foot-1"], bottom = parts[m + "-shelf-bottom"], plinths = start(m + "-plinth-");
    if (foot) {
      var r = model.room, zt = p.zoccoletto_thickness, zh = p.zoccoletto_height, wallDepth = lib ? r.leftDepth : r.rightDepth, endX = boundsOf(far)[0][away > 0 ? 1 : 0] + 60 * away;
      var lowBox = [WIDE, WIDE, [-5, 300]], near = sideAt(m + "-side-wall-", 200), post = start((lib ? "lib" : "war2") + "-post-1")[0], out1 = [step(0, 1, [0, -230, 0])];
      /** A block of the room between two distances from the side wall. */
      function room(name, color, from, to, y0, y1, z0, z1) {
        var x = [from, to].sort(function (q, w) { return q - w; });
        return { type: "block", name: name, color: color, min: [x[0], y0, z0], size: [x[1] - x[0], y1 - y0, z1 - z0], steps: [] };
      }
      var around = [room("Pavimento", "#d4c2b0", wallX - 30 * away, endX, -wallDepth - 260, 30, -12, 0), room("Parete di fondo", "#f4f2ec", wallX - 30 * away, endX, 0, 30, 0, 300),
        room("Muro laterale", "#eceae3", wallX - 30 * away, wallX, -wallDepth, 0, 0, 300)];
      if (zt && zh) around.push(room("Zoccoletto", "#c4a793", wallX, endX, -zt, 0, 0, zh), room("Zoccoletto", "#c4a793", wallX, wallX + zt * away, -wallDepth, -zt, 0, zh));
      add({ key: "zoccoletto", title: "Fianchi e zoccoletto", view: [0.95 * away, -0.8, 0.42], slider: "Allontana dal muro",
        pieces: [piece(near, lowBox, out1), piece(far, lowBox, out1), piece(foot, null, out1), piece(bottom, null, out1)].concat(plinths.map(function (q) { return piece(q, null, out1); })), hardware: around,
        what: "Lo zoccoletto sporge " + cm(zt) + " cm dal muro, su due lati. I fianchi lo seguono, così il mobile arriva quasi a filo del muro.",
        how: ["Il fianco lontano dal muro laterale scende fino a terra. In basso, dietro, ha un intaglio a forma di zoccoletto.", "Il fianco contro il muro laterale si ferma sopra lo zoccoletto, che lì corre lungo tutta la sua profondità. Il peso passa a un piede, subito accanto."],
        why: "Senza intaglio tutto il mobile dovrebbe stare staccato dal muro di " + cm(zt + p.zoccoletto_gap) + " cm. L'intaglio lascia " + mm(p.zoccoletto_gap) + " mm di gioco intorno allo zoccoletto, per gli errori di misura.",
        other: "Togliere lo zoccoletto dietro i mobili: i fianchi sarebbero tutti dritti, ma si rovina il muro e non si torna indietro.",
        open: "Misurare lo zoccoletto in più punti: l'altezza cambia se il pavimento non è in piano." });
      add({ key: "base", title: "Piede e zoccolo del mobile", view: [0.7 * away, -1, 0.5],
        pieces: [piece(foot), piece(far, [WIDE, WIDE, [-5, 200]], [step(0, 0.4, [100 * away, 0, 0])]), piece(bottom, null, [step(0.35, 0.7, [0, 0, 90]), step(0.65, 1, [0, 0, 80])])].concat(plinths.map(function (q) { return piece(q, null, [step(0.65, 1, [0, 0, 80])]); })),
        what: "Due listelli collegano i fianchi in basso e chiudono il vuoto sotto il mobile.",
        how: ["Vicino al muro i listelli si incrociano con il piede: ognuno ha un taglio a metà altezza.", "Il ripiano inferiore si cala sopra: le linguette del piede lo attraversano.", "Dall'altra parte listelli e ripiano entrano insieme nel fianco."],
        why: "Piede e fianchi toccano terra solo alle estremità, quindi una piccola gobba del pavimento non fa dondolare il mobile. Le pendenze si correggono con zeppe.",
        other: "Piedini regolabili comprati: più comodi da livellare, ma richiedono viti in un legno sottile." });
    }

    /* Screws. `along` points out of the wall, back towards the furniture. */
    function screwJoint(key, title, f, wood, text) {
      var d = f.dir, k = d[0] ? 0 : d[1] ? 1 : 2, along = d.map(function (v) { return -v; }), cutAxis = k === 1 ? 0 : 1, box = [WIDE, WIDE, WIDE];
      // Everything is cut in half through the screw, and the half nearer the viewer is taken away.
      [0, 1, 2].forEach(function (i) { if (i !== k) box[i] = [f.head[i] - 58, f.head[i] + 58]; });
      box[cutAxis] = cutAxis === 1 ? [f.head[1], f.head[1] + 58] : [f.head[0], f.head[0] + 58];
      if (k === 1) box[1] = [f.head[1] - 75, 1e5];
      function by(n) { return along.map(function (v) { return v * n || 0; }); }
      var spacers = wood.filter(function (q) { return /spacer/.test(q.id); }), far = 45 + 16 * (spacers.length + 1);
      // Spacers nearest the wall come off last, so they move least.
      spacers.sort(function (x, y) { return d[k] * (y.origin[k] - x.origin[k]); });
      var pieces = wood.map(function (q) { var i = spacers.indexOf(q); return piece(q, box, [step(0.35, 0.75, by(i < 0 ? far : 45 + 16 * i))]); });
      var wall = f.head.map(function (v, i) { return v + d[i] * f.through; });
      add({ key: key, title: title, view: text.view, pieces: pieces, what: text.what, how: text.how, why: text.why, other: text.other, open: text.open,
        hardware: [
          { type: "wall", name: text.wall, at: wall, dir: d, drill: f.drill, hole: 3, half: 58, cut: cutAxis, steps: [] },
          { type: "plug", name: "Tassello 6 × " + p.plug_length, at: wall, dir: d, length: p.plug_length, steps: [step(0.7, 1, by(38))] },
          { type: "screw", name: "Vite " + mm(p.screw_diameter) + " × " + f.length, at: f.head, dir: d, length: f.length, diameter: p.screw_diameter, steps: [step(0, 0.45, by(f.length + 25 + far))] }] });
    }
    function screwsOf(where) { return model.screws.filter(function (f) { return f.where.indexOf(where) === 0; }); }
    var sideScrews = screwsOf("Muro laterale"), s1 = sideScrews.filter(function (f) { return f.module === m; })[1] || sideScrews[0];
    if (s1) screwJoint("vite-muro", "Vite nel muro laterale", s1, [sideAt(s1.module + "-side-wall-", s1.head[2])], { view: [0.55 * away, -1, 0.35], wall: "Muro",
      what: "Fissa il fianco al muro. Il fianco è appoggiato al muro, quindi la vite lo stringe e basta: il peso lo portano i piedi.",
      how: ["I fori nel fianco sono da " + mm(p.screw_diameter + 2) + " mm: la punta da 6 mm ci passa, e si segna il muro con il mobile in posizione.", "Si sposta il mobile e si fora, profondo " + mm(s1.drill) + " mm.", "Il tassello si infila fino a essere a filo.", "Si rimette il mobile al suo posto. La vite, con una rondella larga, passa nel fianco ed entra nel tassello."],
      why: "In tutto " + sideScrews.length + " viti nei muri laterali. Nessun foro supera " + p.max_drill_depth + " mm.",
      other: "La testa resta visibile all'interno del mobile. Si può nascondere con un tappino.",
      open: "Le viti stanno al centro della profondità del muro, lontane dallo spigolo: troppo vicine, il cemento si romperebbe. Prima di forare il muro di sinistra va cercato il passaggio dei tubi del climatizzatore." });
    var ceil = screwsOf("Soffitto")[0];
    if (ceil) screwJoint("vite-soffitto", "Vite nel soffitto", ceil, [parts["lib-shelf-top"]].concat(start("lib-spacer-1-")), { view: [0.5, -1, 0.1], wall: "Soffitto",
      what: "Tiene fermo il lato della libreria verso la porta, che non tocca nessun muro. Dietro c'è la porta scorrevole, quindi lì non si può forare.",
      how: ["La libreria si raddrizza: sopra restano alcuni centimetri, che servono a farla ruotare.", "Gli spessori si impilano tra ripiano e soffitto, fino a riempire il vuoto.", "La vite sale dal ripiano superiore, passa negli spessori ed entra nel tassello."],
      why: "Gli spessori fanno da distanziale: la vite può stringere senza piegare il ripiano. Se il soffitto è più alto o più basso, se ne aggiunge o toglie qualcuno.",
      other: "Un listello contro il soffitto, a tutta larghezza: più elegante, ma segue male un soffitto irregolare.",
      open: "Sono poche viti che lavorano in trazione: verificare che il soffitto sia davvero cemento pieno in quei punti." });
    var back = screwsOf("Parete di fondo")[0];
    if (back) screwJoint("vite-fondo", "Vite nella parete di fondo", back, [parts[back.module + "-shelf-top-beam-1"], parts[back.module + "-shelf-top"]].concat(start(back.module + "-back-spacer-1-")), { view: [-1, -0.75, 0.35], wall: "Parete di fondo",
      what: "Solo per il guardaroba: la parete dietro è di cemento. La vite attraversa il travetto posteriore del ripiano superiore e impedisce al mobile di ribaltarsi.",
      how: ["Dietro il travetto si infilano gli spessori.", "Lo spazio che resta, circa " + mm(p.back_gap) + " mm, si riempie con zeppe o spessori più sottili.", "La vite passa nel travetto e negli spessori, ed entra nel tassello. Serve una punta lunga circa 30 cm, perché davanti c'è l'altro travetto."],
      why: "Il mobile sta scostato dal muro, che non è mai dritto. Senza spessori la vite, stringendo, piegherebbe il travetto.",
      other: "Una staffa a L di metallo: più regolabile, ma visibile sopra il mobile." });

    /* Doors. */
    var leafs = model.parts.filter(function (q) { return q.motion; }), turning = leafs.filter(function (q) { return q.motion.pivot; })[0], sliding = leafs.filter(function (q) { return !q.motion.pivot; });
    if (turning) {
      var px = turning.motion.pivot[0], db = boundsOf(turning), dir = Math.abs(db[0][0] - px) < Math.abs(db[0][1] - px) ? 1 : -1;
      var near = [Math.min(px - 32 * dir, px + 190 * dir), Math.max(px - 32 * dir, px + 190 * dir)], sill = db[2][0], head = db[2][1], front = [db[1][0] - 60, db[1][1] + 110];
      var low = parts[turning.module + "-shelf-bottom"], high = parts[turning.module + "-shelf-top"], drop = [0, 0, -(head - sill - 270)];
      var spin = { at: [0, 0.5], pivot: turning.motion.pivot, angle: turning.motion.turn }, lift = [step(0.6, 1, [0, 0, t + 3])];
      add({ key: "anta-cerniera", title: "Anta a cerniera, con perni di legno", view: [0.5 * dir, -1, 0.4], slider: "Apri e solleva",
        pieces: [piece(low, [near, front, WIDE]), piece(high, [near, front, WIDE], [], { shift: drop }),
          piece(turning, [near, WIDE, [sill - 50, sill + 115]], lift, { turn: spin }), piece(turning, [near, WIDE, [head - 115, head + 50]], lift, { turn: spin, shift: drop })],
        what: "L'anta gira su due linguette che sporgono sopra e sotto, infilate in fori rotondi dei ripiani. Non serve nessuna cerniera.",
        how: ["La linguetta di sopra è lunga il doppio: si infila per prima, spingendo l'anta tutta in alto.", "L'anta si raddrizza e si lascia scendere: la linguetta di sotto entra nel suo foro, attraverso una rondella di plastica da 1 mm.", "Per toglierla si fa il contrario."],
        why: "Nessuna ferramenta da avvitare in un legno sottile, e l'anta si monta per ultima. Nel disegno la parte centrale dell'anta è tolta, per vedere i due perni da vicino.",
        other: "Cerniere di metallo: più regolabili e silenziose, ma le viti tengono poco in " + mm(t) + " mm. Ante scorrevoli: niente ingombro davanti, ma si apre solo metà armadio.",
        open: "È il punto più delicato del progetto. Il perno di legno può consumarsi, soprattutto nelle ante alte: va provato nel modellino. Per spostare un ripiano dietro le ante bisogna prima sfilarne una, perché aperte stringono il passaggio." });
      var stop = parts[turning.module + "-stop-low"];
      if (stop) {
        var cs = boundsOf(stop), middle = (cs[0][0] + cs[0][1]) / 2, mate = leafs.filter(function (q) { return q.module === turning.module && q !== turning; })[0];
        var mids = [middle - 140, middle + 140], ys = [cs[1][0] - 70, cs[1][1] + 130];
        add({ key: "battuta", title: "Battuta e calamite delle ante", view: [0.35, -1, 0.75], slider: "Apri e smonta",
          pieces: [piece(low, [mids, ys, WIDE]), piece(stop, null, [step(0.55, 1, [0, 0, 60])])].concat([turning, mate].map(function (q) { return piece(q, [mids, WIDE, [sill - 50, sill + 75]], [step(0, 0.5, [0, -110, 0])]); })),
          what: "Una piastrina dietro il punto in cui le ante si incontrano, in basso e in alto. Le ferma in chiusura e porta le calamite.",
          how: ["Due linguette la incastrano nel ripiano.", "In ogni foro da 1 cm si incolla una calamita a disco. Di fronte, sull'anta, una piccola placca di metallo adesiva."],
          why: "Senza battuta le ante girerebbero verso l'interno fino a toccare ripiani e camicie.",
          other: "Un listello a tutta larghezza: ferma meglio le ante e chiude la fessura alla polvere, ma usa più legno.",
          open: "La forza delle calamite si prova nel modellino. Basta metterle in alto; in basso solo se l'anta si incurva." });
      }
    }
    if (sliding.length === 2 || sliding.length > 2) {
      var s0 = sliding[0], s2 = sliding[1], sb = boundsOf(s0), se = boundsOf(s2), cx = (Math.max(sb[0][0], se[0][0]) + Math.min(sb[0][1], se[0][1])) / 2;
      var sx = [cx - 170, cx + 170], lo = sb[2][0], hi = sb[2][1], dy = [sb[1][0] - 70, sb[1][1] + 110], fall = [0, 0, -(hi - lo - 270)], up = step(0.5, 1, [0, 0, t + 3]), slide = step(0, 0.5, [70 * (s0.motion.shift < 0 ? -1 : 1), 0, 0]);
      add({ key: "anta-scorrevole", title: "Ante scorrevoli", view: [0.5, -1, 0.5], slider: "Scorri e solleva",
        pieces: [piece(parts[s0.module + "-shelf-bottom"], [sx, dy, WIDE]), piece(parts[s0.module + "-shelf-top"], [sx, dy, WIDE], [], { shift: fall })].concat([s0, s2].reduce(function (all, q, i) {
          var steps = i ? [] : [slide, up];
          return all.concat(piece(q, [sx, WIDE, [lo - 50, lo + 115]], steps), piece(q, [sx, WIDE, [hi - 115, hi + 50]], steps, { shift: fall }));
        }, [])),
        what: "Le ante hanno linguette che scorrono in due binari tagliati nei ripiani, uno davanti all'altro.",
        how: ["L'anta si infila prima nel binario di sopra, spingendola in alto.", "Poi si raddrizza e scende nel binario di sotto."],
        why: "Le ante non occupano spazio davanti al mobile quando si aprono.",
        other: "Ante a cerniera: tolgono meno profondità e scoprono tutto il ripiano.",
        open: "Il legno che scorre sul legno fa attrito: serve cera o una striscia di plastica liscia." });
    }

    /* Tall cabinet. */
    var strips = start("war3-strip-");
    if (strips.length) {
      var wb = boundsOf(parts["war2-side-wall-1"])[0], seam = boundsOf(parts["war1-side-end-1"])[0], sxm = (Math.min(wb[0], seam[0]) + Math.max(wb[1], seam[1])) / 2, zw = p.wardrobe_height, around = [[sxm - 180, sxm + 180], WIDE, [zw - 125, zw + 200]];
      add({ key: "due-mobili", title: "Armadio alto sul mobile basso", view: [0.5, -1, 0.45],
        pieces: ["war1-side-end-1", "war2-side-wall-1", "war1-shelf-top", "war2-shelf-top"].map(function (id) { return piece(parts[id], around); }).concat(
          strips.map(function (q) { return piece(q, around, [step(0.5, 1, [0, 0, 75])]); }), piece(parts["war3-shelf-bottom"], around, [step(0, 0.5, [0, 0, 85]), step(0.5, 1, [0, 0, 75])])),
        what: "L'armadio delle camicie è un corpo separato, appoggiato sul mobile basso. Due listelli portano il peso e nascondono la fessura.",
        how: ["I listelli si incastrano da sotto nel ripiano inferiore dell'armadio.", "L'armadio si appoggia: un intaglio nei listelli scavalca i due fianchi del mobile basso."],
        why: "Pezzi più piccoli da trasportare e montare. Si può costruire prima il mobile basso e aggiungere l'armadio dopo, purché la profondità sia già quella giusta.",
        other: "Un solo armadio a tutta altezza: una linea orizzontale in meno, ma fianchi da 2,2 m con la giunta e tutto da montare insieme." });
    }
    var fascia = parts["war3-fascia"];
    if (fascia) {
      var flank = parts["war3-fascia-side"], fb = boundsOf(fascia)[0], fx = flank ? [boundsOf(flank)[0][0] - 60, boundsOf(flank)[0][0] + 290] : [fb[0] - 5, fb[0] + 320];
      add({ key: "fascia", title: "Fascia fino al soffitto", view: [-0.7, -1, 0.55],
        pieces: [piece(parts["war3-shelf-top"], [fx, WIDE, WIDE]), piece(fascia, [fx, WIDE, WIDE], [step(0, 0.6, [0, 0, 80])])].concat(flank ? piece(flank, null, [step(0.4, 1, [0, 0, 80])]) : []),
        what: "Chiude lo spazio tra l'armadio e il soffitto, e segue la parte inclinata. Le ante sotto restano rettangolari.",
        how: ["Si montano prima le ante.", "La fascia si cala nelle feritoie del ripiano superiore: nessuna vite."],
        why: "Resta poco più di 1 cm dal soffitto: serve per infilarla, e assorbe le irregolarità.",
        other: "Ante fino al soffitto, tagliate in obliquo: strisciano contro la parte inclinata quando si aprono.",
        open: "La sagoma va ricalcata sul soffitto vero con un cartone prima di tagliare il legno." });
    }
    // Which distinct parts meet in each joint.
    out.forEach(function (j) { j.names = j.pieces.map(function (q) { return q.name; }).filter(function (n, i, all) { return all.indexOf(n) === i; }); });
    return out;
  }

  /* ---------- catalogue ---------- */

  var ROLE = {
    "Fianco lato muro": "Parete laterale avvitata al muro. Si ferma sopra lo zoccoletto. È alleggerita con finestre e ha le feritoie per tutte le altezze dei ripiani mobili.",
    "Fianco lato porta": "Parete laterale verso la porta. Scende a terra, con un intaglio per lo zoccoletto. Regge i ripiani interni da una parte e quelli aperti dall'altra.",
    "Fianco centrale": "Parete laterale dove si toccano i due moduli del guardaroba.",
    "Ripiano inferiore": "Chiude il mobile in basso.",
    "Ripiano superiore": "Chiude il mobile in alto.",
    "Ripiano fisso": "Ripiano intermedio incastrato nei fianchi. Tiene dritti i fianchi a metà altezza.",
    "Ripiano mobile": "Si sposta in altezza. È solo appoggiato sui supporti.",
    "Ripiano aperto": "Ripiano sagomato accanto al passaggio.",
    "Montante posteriore": "Porta a terra il peso dei ripiani aperti. È intagliato a metà a ogni ripiano, e in basso intorno allo zoccoletto.",
    "Travetto ripiano fisso": "Irrigidisce un ripiano fisso. Quello dietro è più alto e tiene il mobile in squadra.",
    "Travetto ripiano mobile": "Irrigidisce un ripiano mobile. È più corto, per lasciare posto ai supporti.",
    "Supporto ripiano": "Porta un angolo di un ripiano mobile. Il dentino in alto lo blocca al ripiano.",
    "Piede": "Porta a terra il peso dal lato del muro, dove il fianco non può scendere.",
    "Battuta delle ante": "Ferma le ante in chiusura e porta le calamite.",
    "Zoccolo del mobile": "Listello che collega i fianchi in basso e chiude il vuoto sotto il mobile.",
    "Spessore per soffitto": "Quadratino forato che riempie il vuoto tra libreria e soffitto.",
    "Spessore per parete": "Quadratino forato che riempie il vuoto tra guardaroba e parete di fondo.",
    "Anta a cerniera": "Anta con due linguette che fanno da perno. Il foro tondo è la maniglia.",
    "Anta scorrevole": "Anta con linguette che scorrono nei ripiani. Il foro tondo è la maniglia.",
    "Listello tra i due mobili": "Porta l'armadio alto sul mobile basso e nasconde la fessura.",
    "Fascia sotto il soffitto": "Chiude lo spazio sopra le ante e segue il soffitto inclinato.",
    "Fascia laterale": "Chiude lo stesso spazio dal lato della porta."
  };
  var UNIT = { lib: "Libreria", war1: "Guardaroba, modulo a destra", war2: "Guardaroba, modulo a sinistra", war3: "Armadio alto" };

  /** Every distinct part, with its sizes, and the things to buy. */
  function catalogue(model) {
    var groups = {}, order = [], p = model.params;
    model.parts.forEach(function (q) {
      var name = baseName(q.name), g = groups[name], box = boundsOf(q);
      var dims = box.map(function (b) { return Math.round(b[1] - b[0]); }), key = q.module + dims.join();   // mirrored parts count as one
      if (!g) { g = groups[name] = { name: name, kind: q.kind, count: 0, role: ROLE[name] || "", sizes: [], index: {} }; order.push(g); }
      g.count++;
      var s = g.index[key];
      if (!s) {
        var xs = q.outline.map(function (a) { return a[0]; }), ys = q.outline.map(function (a) { return a[1]; });
        var w = Math.max.apply(0, xs) - Math.min.apply(0, xs), h = Math.max.apply(0, ys) - Math.min.apply(0, ys);
        s = g.index[key] = { id: q.id, where: UNIT[q.module], length: Math.max(w, h), width: Math.min(w, h), count: 0 };
        g.sizes.push(s);
      }
      s.count++;
    });
    order.forEach(function (g) { delete g.index; });
    var lengths = {}, buy = [], n = model.screws.length;
    model.screws.forEach(function (f) { lengths[f.length] = (lengths[f.length] || 0) + 1; });
    if (n) {
      buy.push({ name: "Vite", type: "screw", count: n, diameter: p.screw_diameter, length: +Object.keys(lengths)[0], role: "Vite da " + mm(p.screw_diameter) + " mm per legno, a testa larga e piatta, con rondella da 15 mm. Lunghezze: " + Object.keys(lengths).map(function (l) { return lengths[l] + " da " + l + " mm"; }).join(", ") + ". Si usano solo verso muri e soffitto: tra un pezzo di legno e l'altro non ce n'è nessuna." });
      buy.push({ name: "Tassello", type: "plug", count: n, length: p.plug_length, role: "Tassello di nylon 6 × " + p.plug_length + " mm, tipo fischer SX, uno per vite. Quando la vite entra, si allarga e stringe il cemento. Foro da 6 mm; diametri e profondità vanno controllati sulla confezione." });
    }
    var doors = model.parts.filter(function (q) { return q.motion && q.motion.pivot; }).length;
    if (doors) buy.push({ name: "Calamita", type: "magnet", count: doors, role: "Calamita a disco da 10 mm, incollata nella battuta in alto, una per anta. Di fronte, sull'anta, una placca di metallo adesiva." },
      { name: "Rondella di plastica", type: "washer", count: doors, role: "Rondella da 1 mm con foro da almeno 11 mm, intorno al perno di sotto: l'anta gira sulla plastica invece di strisciare sul ripiano." });
    return { parts: order, buy: buy };
  }

  return { joints: joints, catalogue: catalogue, crop: crop, boundsOf: boundsOf, baseName: baseName };
})();
