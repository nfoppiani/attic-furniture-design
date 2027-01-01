/*
 * Dimensioned A3 drawings of the room and the furniture, as SVG.
 * They use the same model as everything else, so they can never disagree with it.
 * Paper units are mm; texts are in Italian because people on site read them.
 */
var AlcoveDrawings = (function () {
  "use strict";
  var W = 420, H = 297, INK = "#1b2422", EST = "#b45200", CALC = "#66736e", ZOCC = "#bcd3ec", WOOD = "#ead9b5", FRAME = "#c99a78";

  /** Height of the low part of the wardrobe: it can be adjusted a little to match the library. */
  function low(m) { return m.modules.filter(function (q) { return q.key === "war1"; })[0].top; }

  function cm(mm) { return (Math.round(mm * 10) / 100).toFixed(Math.abs(mm % 1) > 0.01 ? 2 : 1).replace(".", ","); }
  function f(n) { return (Math.round(n * 100) / 100).toString(); }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }

  function Pen(id) {
    var o = [], clips = 0, self = {};
    self.line = function (x1, y1, x2, y2, w, color, dash) {
      o.push('<line x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(x2) + '" y2="' + f(y2) + '" stroke="' + (color || INK) + '" stroke-width="' + (w || 0.18) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : "") + "/>");
    };
    self.poly = function (pts, fill, w, color, dash, holes) {
      var d = [pts].concat(holes || []).map(function (q) { return "M" + q.map(function (a) { return f(a[0]) + " " + f(a[1]); }).join("L") + "Z"; }).join("");
      o.push('<path d="' + d + '" fill="' + (fill || "none") + '" fill-rule="evenodd" stroke="' + (color || INK) + '" stroke-width="' + (w || 0.18) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : "") + "/>");
    };
    self.rect = function (x1, y1, x2, y2, fill, w, color, dash) { self.poly([[x1, y1], [x2, y1], [x2, y2], [x1, y2]], fill, w, color, dash); };
    self.text = function (x, y, s, size, opt) {
      opt = opt || {};
      o.push('<text x="' + f(x) + '" y="' + f(y) + '" font-size="' + (size || 3) + '" fill="' + (opt.color || INK) + '" text-anchor="' + (opt.anchor || "start") + '"' +
        (opt.bold ? ' font-weight="600"' : "") + (opt.turn ? ' transform="rotate(-90 ' + f(x) + " " + f(y) + ')"' : "") + ">" + esc(s) + "</text>");
    };
    self.clip = function (x1, y1, x2, y2, draw) {
      var c = id + "-c" + (++clips);
      o.push('<clipPath id="' + c + '"><rect x="' + f(x1) + '" y="' + f(y1) + '" width="' + f(x2 - x1) + '" height="' + f(y2 - y1) + '"/></clipPath><g clip-path="url(#' + c + ')">');
      draw(); o.push("</g>");
      self.rect(x1, y1, x2, y2, "none", 0.25, CALC);
    };
    // A label is {k: letter, v: mm, s: "ok" | "est" | "calc"}.
    function label(x, y, l, turn) {
      var color = l.s === "est" ? EST : l.s === "calc" ? CALC : INK, t = (l.s === "est" ? "≈ " : "") + cm(l.v), w = t.length * 1.75 + (l.k ? 6 : 0);
      o.push('<g transform="translate(' + f(x) + " " + f(y) + ")" + (turn ? " rotate(-90)" : "") + '">');
      o.push('<rect x="' + f(-w / 2 - 0.6) + '" y="-4.3" width="' + f(w + 1.2) + '" height="4.9" fill="#fff"/>');
      if (l.k) {
        o.push('<circle cx="' + f(-w / 2 + 2.4) + '" cy="-1.8" r="2.3" fill="none" stroke="' + color + '" stroke-width="0.3"/>');
        o.push('<text x="' + f(-w / 2 + 2.4) + '" y="-0.75" font-size="' + (l.k.length > 1 ? 2.5 : 3) + '" font-weight="600" text-anchor="middle" fill="' + color + '">' + l.k + "</text>");
      }
      o.push('<text x="' + f(w / 2) + '" y="-0.6" font-size="3.3" text-anchor="end" fill="' + color + '">' + t + "</text></g>");
      return w;
    }
    function tick(x, y, color) { self.line(x - 1, y + 1, x + 1, y - 1, 0.35, color); }
    /** Horizontal dimension at y, with extension lines from ya and yb. `out` pushes the text past the end (1) or start (-1). */
    self.dimH = function (xa, xb, y, l, ya, yb, out) {
      var c = l.s === "est" ? EST : l.s === "calc" ? CALC : INK, dir = function (from) { return from < y ? 1 : -1; };
      if (ya !== undefined) self.line(xa, ya + dir(ya), xa, y + dir(ya) * 1.5, 0.12, c);
      if (yb !== undefined) self.line(xb, yb + dir(yb), xb, y + dir(yb) * 1.5, 0.12, c);
      var x = (xa + xb) / 2, ends = [xa, xb];
      if (out) { x = (out > 0 ? xb : xa) + out * 10; ends = out > 0 ? [xa, xb + 3] : [xa - 3, xb]; }
      self.line(ends[0], y, ends[1], y, 0.18, c); tick(xa, y, c); tick(xb, y, c);
      label(x, out ? y + 1.8 : y - 0.4, l);
    };
    self.dimV = function (ya, yb, x, l, xa, xb, out) {
      var c = l.s === "est" ? EST : l.s === "calc" ? CALC : INK, dir = function (from) { return from < x ? 1 : -1; };
      if (xa !== undefined) self.line(xa + dir(xa), ya, x + dir(xa) * 1.5, ya, 0.12, c);
      if (xb !== undefined) self.line(xb + dir(xb), yb, x + dir(xb) * 1.5, yb, 0.12, c);
      self.line(x, ya, x, yb, 0.18, c); tick(x, ya, c); tick(x, yb, c);
      if (out) label(x + out * 10, (ya + yb) / 2 + 1.8, l); else label(x - 0.4, (ya + yb) / 2, l, true);
    };
    self.label = label;
    self.done = function (title, scale, n, total) {
      var y = H - 20;
      self.rect(8, 8, W - 8, H - 8, "none", 0.5); self.line(8, y, W - 8, y, 0.35);
      self.text(12, y + 7.6, title, 4.6, { bold: true });
      self.text(190, y + 5, "Quote in cm. Scala " + scale + " su A3, stampando al 100%.", 3);
      self.text(190, y + 9.5, "Nero: misurate da voi.  Arancione ≈: stime da misurare.  Grigio: calcolate.", 3);
      self.line(328, y + 7.5, 378, y + 7.5, 0.5); tick(328, y + 7.5); tick(378, y + 7.5);
      self.text(353, y + 5, "questa riga è lunga 5 cm", 2.8, { anchor: "middle" });
      self.text(W - 12, y + 7.6, n + "/" + total, 4.6, { anchor: "end", bold: true });
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 297" width="420mm" height="297mm" font-family="system-ui, Arial, sans-serif" style="background:#fff">' +
        '<defs><pattern id="' + id + '-h" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.4" height="2.4" fill="#f1f2f0"/><line x1="0" y1="0" x2="0" y2="2.4" stroke="#9aa5a0" stroke-width="0.25"/></pattern></defs>' +
        '<rect width="420" height="297" fill="#fff"/>' + o.join("") + "</svg>";
    };
    self.hatch = "url(#" + id + "-h)";
    return self;
  }

  /** Everything measured on site, with the letter used on the drawings. */
  function measures(m) {
    var p = m.params, est = {};
    AlcoveModel.SCHEMA.forEach(function (s) { est[s.key] = s.measure; });
    function q(k, key, what, how) { return { k: k, key: key, v: p[key], s: est[key] ? "est" : "ok", what: what, how: how }; }
    var list = [
      q("A", "alcove_width", "Nicchia sinistra: dallo zoccoletto laterale al telaio", "in basso, a metà, in alto *"),
      q("B", "alcove_depth", "Nicchia sinistra: dallo zoccoletto di fondo allo spigolo del muro", "in basso, a metà, in alto *"),
      q("C", "door_width", "Porta, compreso il telaio", "in basso, a metà, in alto"),
      q("D", "right_width", "Nicchia destra: dal telaio allo zoccoletto laterale", "in basso, a metà, in alto *"),
      q("E", "right_depth", "Nicchia destra: dallo zoccoletto di fondo allo spigolo del muro", "in basso, a metà, in alto *"),
      q("F", "telaio_width", "Telaio: larghezza", "sinistra, destra, sopra"),
      q("G", "telaio_thickness", "Telaio: sporgenza dal muro", "in basso, a metà, in alto"),
      q("H", "zoccoletto_thickness", "Zoccoletto: spessore", "sinistra, fondo, destra"),
      q("I", "zoccoletto_height", "Zoccoletto: altezza", "sinistra, fondo, destra"),
      q("L", "alcove_height", "Altezza del locale", "angolo sinistro, telaio, inizio pendenza"),
      q("M", "telaio_height", "Telaio: altezza da terra", "sinistra, destra"),
      q("N", "slope_run", "Soffitto inclinato: distanza dall'angolo destro", "al fondo, allo spigolo"),
      q("P", "slope_drop", "Soffitto inclinato: quanto scende all'angolo", "al fondo, allo spigolo"),
      q("Q", "rod_height", "Tubo: altezza del centro da terra", "sinistra, destra"),
      q("R", "rod_distance", "Tubo: distanza del centro dal muro", "sinistra, destra")], by = {};
    list.forEach(function (x) { by[x.k] = x; });
    return { list: list, by: by };
  }
  function calc(v) { return { v: v, s: "calc" }; }

  /* ---------- shared views ---------- */

  function plan(g, m, X, Y) {   // Y takes the distance from the back wall
    var p = m.params, r = m.room, z = p.zoccoletto_thickness, s = 220, b = -110, e = r.endX, dx = r.doorX, dw = p.door_width, tw = p.telaio_width, tt = p.telaio_thickness;
    function poly(pts, fill, w) { g.poly(pts.map(function (q) { return [X(q[0]), Y(q[1])]; }), fill, w); }
    poly([[-s, b], [e + s, b], [e + s, r.rightDepth], [e, r.rightDepth], [e, 0], [0, 0], [0, r.leftDepth], [-s, r.leftDepth]], g.hatch, 0.45);
    g.rect(X(dx + tw), Y(b), X(dx + dw - tw), Y(0), "#fff", 0.3);
    g.rect(X(dx + tw), Y(-72), X(dx + dw - tw), Y(-38), FRAME, 0.25);
    g.rect(X(dx + tw - (dw - 2 * tw)), Y(-80), X(dx + tw), Y(-30), "#fff", 0.2, INK, "1.5 1");
    [dx, dx + dw - tw].forEach(function (x) { g.rect(X(x), Y(0), X(x + tw), Y(tt), FRAME, 0.3); });
    [[0, 0, dx, z], [0, z, z, r.leftDepth], [-s, r.leftDepth, z, r.leftDepth + z], [dx + dw, 0, e, z], [e - z, z, e, r.rightDepth], [e - z, r.rightDepth, e + s, r.rightDepth + z]]
      .forEach(function (q) { g.rect(X(q[0]), Y(q[1]), X(q[2]), Y(q[3]), ZOCC, 0.25); });
  }

  function world(part, a, b, c) { return [0, 1, 2].map(function (i) { return part.origin[i] + a * part.u[i] + b * part.v[i] + c * cross(part)[i]; }); }
  function cross(q) { var u = q.u, v = q.v; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; }
  /** Silhouette of a part seen along one axis; i and j are the world axes kept. */
  function seen(part, axis, i, j) {
    var n = cross(part), flat = Math.abs(n[axis]) > 0.5;
    if (flat) {
      var at = function (q) { var w = world(part, q[0], q[1], 0); return [w[i], w[j]]; };
      return { pts: part.outline.map(at), holes: part.holes.map(at2(at)) };
    }
    var xs = [], ys = [];
    part.outline.forEach(function (q) { [0, part.thickness].forEach(function (c) { var w = world(part, q[0], q[1], c); xs.push(w[i]); ys.push(w[j]); }); });
    var x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys);
    return { pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], holes: [] };
  }
  function at2(at) { return function (h) { return h.map(at); }; }
  function range(part, axis) {
    var v = []; part.outline.forEach(function (q) { [0, part.thickness].forEach(function (c) { v.push(world(part, q[0], q[1], c)[axis]); }); });
    return [Math.min.apply(0, v), Math.max.apply(0, v)];
  }
  function drawParts(g, parts, axis, i, j, map, key) {
    parts.slice().sort(key).forEach(function (q) {
      var s = seen(q, axis, i, j); g.poly(s.pts.map(map), WOOD, 0.15, "#6b5636", null, s.holes.map(function (h) { return h.map(map); }));
    });
  }

  function elevation(g, m, X, Y, stub) {
    var p = m.params, r = m.room, e = r.endX, s = stub === undefined ? 200 : stub, h = r.height, low = h - p.slope_drop, dx = r.doorX, dw = p.door_width, tw = p.telaio_width, th = p.telaio_height, zh = p.zoccoletto_height;
    g.poly([[-s, 0], [-s, h], [e - p.slope_run, h], [e, low], [e + s, low], [e + s, 0]].map(function (q) { return [X(q[0]), Y(q[1])]; }), "#fff", 0.5);
    g.rect(X(-s), Y(h), X(0), Y(0), g.hatch, 0.3); g.rect(X(e), Y(low), X(e + s), Y(0), g.hatch, 0.3);
    [[-s, p.zoccoletto_thickness], [p.zoccoletto_thickness, dx], [dx + dw, e - p.zoccoletto_thickness], [e - p.zoccoletto_thickness, e + s]].forEach(function (q) { g.rect(X(q[0]), Y(zh), X(q[1]), Y(0), ZOCC, 0.25); });
    g.poly([[dx, 0], [dx, th], [dx + dw, th], [dx + dw, 0], [dx + dw - tw, 0], [dx + dw - tw, th - tw], [dx + tw, th - tw], [dx + tw, 0]].map(function (q) { return [X(q[0]), Y(q[1])]; }), FRAME, 0.3);
    g.rect(X(dx + tw), Y(th - tw), X(dx + dw - tw), Y(0), "#f3e6da", 0.25);
    g.rect(X(m.rod ? m.rod.from : dx + dw + 30), Y(p.rod_height + 12.5), X(e), Y(p.rod_height - 12.5), "#d5dadc", 0.25);
    g.line(X(-s), Y(0), X(e + s), Y(0), 0.6);
  }

  /* ---------- sheets ---------- */

  function sheets(m) {
    var p = m.params, r = m.room, M = measures(m).by, z = p.zoccoletto_thickness, dx = r.doorX, rx = r.rightX, e = r.endX, out = [], total = 6;
    function add(name, title, scale, draw) { var g = Pen("t" + (out.length + 1)); draw(g); out.push({ name: name, title: title, svg: g.done(title, scale, out.length + 1, total) }); }
    function scale(ox, oy, k, up) { return [function (x) { return ox + x / k; }, function (y) { return up ? oy - y / k : oy + y / k; }]; }

    add("pianta-rilievo", "Pianta della stanza, a 5 cm da terra", "1:10, dettagli 1:3", function (g) {
      var s = scale(52, 42, 10), X = s[0], Y = s[1]; plan(g, m, X, Y);
      g.text(X(dx / 2), Y(-130), "cassonetto della porta: non forare", 2.8, { anchor: "middle" });
      g.text(X(dx + p.door_width / 2), Y(-130), "porta scorrevole", 2.8, { anchor: "middle" });
      g.text(X(-110), Y(110), "cemento", 2.8, { anchor: "middle" }); g.text(X(e + 110), Y(90), "cemento", 2.8, { anchor: "middle" });
      var y1 = Y(300);
      g.dimH(X(z), X(dx), y1, M.A, Y(z), Y(p.telaio_thickness)); g.dimH(X(dx), X(rx), y1, M.C, Y(p.telaio_thickness), Y(p.telaio_thickness)); g.dimH(X(rx), X(e - z), y1, M.D, Y(p.telaio_thickness), Y(z));
      g.dimH(X(0), X(e), Y(390), calc(e), Y(r.leftDepth + z), Y(r.rightDepth + z));
      var tops = [[14, "Dettaglio 1: angolo sinistro"], [148, "Dettaglio 2: telaio, lato sinistro"], [282, "Dettaglio 3: angolo destro"]], t0 = 116, t1 = 262;
      tops.forEach(function (q) { g.text(q[0], t0 - 2.5, q[1], 3.6, { bold: true }); });
      var d1 = scale(54, t0 + 24, 3);
      g.clip(14, t0, 138, t1, function () { plan(g, m, d1[0], d1[1]); });
      g.dimV(d1[1](z), d1[1](r.leftDepth), d1[0](70), M.B, d1[0](z), d1[0](0)); g.dimV(d1[1](0), d1[1](r.leftDepth), d1[0](150), calc(r.leftDepth), d1[0](z), d1[0](0));
      g.dimH(d1[0](0), d1[0](z), d1[1](r.leftDepth + 75), M.H, d1[1](r.leftDepth + z), d1[1](r.leftDepth + z), 1);
      g.text(d1[0](95), d1[1](r.leftDepth) + 12, "B finisce qui, allo spigolo", 2.8); g.text(d1[0](95), d1[1](r.leftDepth) + 16, "del muro, non sullo zoccoletto", 2.8);
      g.line(d1[0](92), d1[1](r.leftDepth) + 11, d1[0](2), d1[1](r.leftDepth) + 0.5, 0.18, INK, "1 0.8");
      var d2 = scale(215 - dx / 3, t0 + 50, 3);
      g.clip(148, t0, 272, t1, function () { plan(g, m, d2[0], d2[1]); });
      g.dimH(d2[0](dx), d2[0](dx + p.telaio_width), d2[1](90), M.F, d2[1](p.telaio_thickness), d2[1](p.telaio_thickness), 1);
      g.dimV(d2[1](0), d2[1](p.telaio_thickness), d2[0](dx + 120), M.G, d2[0](dx + p.telaio_width), d2[0](dx + p.telaio_width), 1);
      g.dimV(d2[1](0), d2[1](z), d2[0](dx - 60), M.H, undefined, undefined, -1);
      g.text(210, t1 - 6, "A e D partono dal bordo esterno del telaio", 2.8, { anchor: "middle" });
      var d3 = scale(368 - e / 3, t0 + 24, 3);
      g.clip(282, t0, 406, t1, function () { plan(g, m, d3[0], d3[1]); });
      g.dimV(d3[1](z), d3[1](r.rightDepth), d3[0](e - 70), M.E, d3[0](e - z), d3[0](e)); g.dimV(d3[1](0), d3[1](r.rightDepth), d3[0](e - 150), calc(r.rightDepth), d3[0](e - z), d3[0](e));
      g.dimH(d3[0](e - z), d3[0](e), d3[1](r.rightDepth + 75), M.H, d3[1](r.rightDepth + z), d3[1](r.rightDepth + z), -1);
    });

    add("prospetto-rilievo", "Parete vista di fronte, senza mobili", "1:10", function (g) {
      var s = scale(52, 262, 10, true), X = s[0], Y = s[1]; elevation(g, m, X, Y);
      var xl = X(150); g.dimV(Y(r.height), Y(0), xl, M.L);
      g.dimV(Y(p.telaio_height), Y(0), X(dx + 560), M.M, X(dx + 10));
      g.dimH(X(dx), X(dx + p.telaio_width), Y(1500), M.F, undefined, undefined, 1);
      g.dimV(Y(p.zoccoletto_height), Y(0), X(dx - 180), M.I, undefined, undefined, -1);
      g.dimV(Y(p.rod_height), Y(0), X(rx + 500), M.Q);
      g.dimH(X(z), X(dx), Y(600), M.A); g.dimH(X(dx), X(rx), Y(600), M.C); g.dimH(X(rx), X(e - z), Y(600), M.D);
      if (p.slope_run) {
        g.dimH(X(e - p.slope_run), X(e), Y(r.height) - 6, M.N, Y(r.height), Y(r.height - p.slope_drop), -1);
        g.line(X(e - p.slope_run), Y(r.height), X(e + 130), Y(r.height), 0.12, EST, "1 0.8");
        g.dimV(Y(r.height), Y(r.height - p.slope_drop), X(e + 90), M.P, undefined, undefined, 1);
      }
      g.text(X(rx + 60), Y(p.rod_height + 40), "tubo esistente", 2.8);
      g.text(X(dx + p.door_width / 2), Y(1850), "porta scorrevole", 3, { anchor: "middle" });
    });

    add("pianta-mobili", "Pianta con i mobili, vista dall'alto", "1:10, dettagli 1:3", function (g) {
      var s = scale(52, 42, 10), X = s[0], Y = s[1];
      var tops = m.parts.filter(function (q) { return q.module !== "x" && !/door|spacer|clip|beam|foot|plinth|movable|fixed/.test(q.id); });
      function furniture(X, Y) {
        drawParts(g, tops, 2, 0, 1, function (q) { return [X(q[0]), Y(-q[1])]; }, function (a, b) {
          var k = function (q) { return /side|post/.test(q.id) ? 1e5 : range(q, 2)[1]; }; return k(a) - k(b);
        });
      }
      plan(g, m, X, Y); furniture(X, Y);
      var lib = m.modules.filter(function (q) { return q.key === "lib"; })[0], war = m.modules.filter(function (q) { return q.key !== "lib"; });
      if (m.rod) {
        g.line(X(m.rod.from), Y(m.rod.distance), X(m.rod.to), Y(m.rod.distance), 0.9, "#7d888d");
        g.text(X(rx + 720), Y(m.rod.distance) - 1.5, "tubo", 2.8, { color: CALC });
      }
      function ends(mods) { var a = Infinity, b = -Infinity; m.parts.forEach(function (q) { if (mods.indexOf(q.module) >= 0) { var v = range(q, 0); a = Math.min(a, v[0]); b = Math.max(b, v[1]); } }); return [a, b]; }
      var t0 = 116, t1 = 262;
      if (lib) { var a = ends(["lib"]); g.dimH(X(a[0]), X(a[1]), Y(330), calc(a[1] - a[0]), Y(lib.front), Y(60)); g.dimH(X(lib.inner[0]), X(lib.inner[1]), Y(270), calc(lib.inner[1] - lib.inner[0])); }
      if (war.length) { var b = ends(["war1", "war2"]); var deep = p.wardrobe_depth; g.dimH(X(b[0]), X(b[1]), Y(deep + 120), calc(b[1] - b[0]), Y(60), Y(deep)); war.forEach(function (q) { if (!q.hanging) g.dimH(X(q.inner[0]), X(q.inner[1]), Y(deep + 60), calc(q.inner[1] - q.inner[0])); }); }
      var box = [[14, "Dettaglio 1: libreria a filo del muro"], [148, "Dettaglio 2: spazio accanto al telaio"], [282, "Dettaglio 3: guardaroba a filo del muro"]];
      box.forEach(function (q) { g.text(q[0], t0 - 2.5, q[1], 3.6, { bold: true }); });
      function detail(x0, ox, draw) { var q = scale(ox, t0 + 24, 3); g.clip(x0, t0, x0 + 124, t1, function () { plan(g, m, q[0], q[1]); furniture(q[0], q[1]); }); draw(q[0], q[1]); }
      detail(14, 54, function (X, Y) { if (!lib) return; g.dimV(Y(p.back_gap), Y(lib.front), X(100), calc(lib.front - p.back_gap)); g.dimV(Y(0), Y(p.back_gap), X(170), calc(p.back_gap), undefined, undefined, 1);
        g.dimV(Y(lib.front), Y(r.leftDepth), X(60), calc(p.front_recess), X(0), X(0), 1); g.text(X(25), Y(r.leftDepth + 90), "arretrata dallo spigolo del muro", 2.8); });
      detail(148, 222 - dx / 3, function (X, Y) { if (!lib) return; g.dimH(X(ends(["lib"])[1]), X(dx), Y(90), calc(p.door_gap), Y(30), Y(p.telaio_thickness), 1);
        g.text(210, t1 - 10, "Qui si assorbono gli errori in larghezza:", 2.8, { anchor: "middle" }); g.text(210, t1 - 6, "lo stesso spazio c'è anche a destra della porta", 2.8, { anchor: "middle" }); });
      detail(282, 368 - e / 3, function (X, Y) { if (!war.length) return; g.dimV(Y(p.back_gap), Y(p.wardrobe_depth), X(e - 100), calc(p.wardrobe_depth - p.back_gap)); g.dimV(Y(r.rightDepth), Y(p.wardrobe_depth), X(e + 40), calc(p.wardrobe_depth - r.rightDepth), undefined, X(e), 1);
        g.text(290, t1 - 6, "sporge oltre lo spigolo del muro", 2.8); });
    });

    add("prospetto-mobili", "Mobili visti di fronte", "1:10", function (g) {
      var s = scale(52, 262, 10, true), X = s[0], Y = s[1]; elevation(g, m, X, Y);
      // Doors are only outlined, so that the shelves behind them stay readable.
      drawParts(g, m.parts.filter(function (q) { return q.kind !== "door"; }), 1, 0, 2, function (q) { return [X(q[0]), Y(q[1])]; }, function (a, b) { return range(b, 1)[0] - range(a, 1)[0]; });
      m.parts.forEach(function (q) { if (q.kind === "door") g.poly(seen(q, 1, 0, 2).pts.map(function (a) { return [X(a[0]), Y(a[1])]; }), "none", 0.25, CALC, "2 1.2"); });
      m.modules.forEach(function (q) {
        if (q.key === "war2") return;
        var x = q.key === "lib" ? X(q.inner[1]) + 12 : X(e) + 6, t = m.stats.thickness;
        q.levels.forEach(function (l, i) { if (l.clear !== undefined) g.dimV(Y(l.z + t + l.clear), Y(l.z + t), q.key === "lib" ? X((q.inner[0] + q.inner[1]) / 2) : X((q.inner[0] + q.inner[1]) / 2), calc(l.clear)); });
        g.dimV(Y(q.top), Y(0), X(q.key === "lib" ? -90 : q.hanging ? e + 160 : e + 90), calc(q.top));
      });
      m.screws.forEach(function (q) { var x = X(q.head[0]), y = Y(q.head[2]); g.line(x - 1.2, y, x + 1.2, y, 0.3, "#c8102e"); g.line(x, y - 1.2, x, y + 1.2, 0.3, "#c8102e");
        g.text(x + (q.dir[0] < 0 ? -2 : q.dir[0] > 0 ? 2 : 1.5), y - 1.4, q.id, 2.6, { color: "#c8102e", bold: true, anchor: q.dir[0] < 0 ? "end" : "start" }); });
      if (m.rod && !m.rod.closed) g.dimV(Y(p.rod_height), Y(low(m)), X(rx + 900), calc(p.rod_height - low(m)));
    });

    add("sezioni-e-misure", "Sezioni laterali e scheda delle misure", "1:10", function (g) {
      function side(ox, depth, mods, title, mirror) {
        var X = function (d) { return mirror ? ox + 45 - d / 10 : ox + d / 10; }, Y = function (v) { return 262 - v / 10; }, h = r.height, d = [0, 420];
        g.text(ox - 4, 18, title, 3.6, { bold: true });
        g.rect(X(-60), Y(h), X(0), Y(0), g.hatch, 0.3); g.line(X(-60), Y(h), X(d[1]), Y(h), 0.5); g.line(X(-60), Y(0), X(d[1]), Y(0), 0.5);
        g.line(X(depth), Y(h), X(depth), Y(0), 0.25, CALC, "3 1 0.6 1");
        g.rect(X(0), Y(p.zoccoletto_height), X(z), Y(0), ZOCC, 0.25);
        drawParts(g, m.parts.filter(function (q) { return mods.indexOf(q.module) >= 0; }), 0, 1, 2, function (q) { return [X(-q[0]), Y(q[1])]; }, function (a, b) { return mirror ? range(b, 0)[0] - range(a, 0)[0] : range(a, 0)[1] - range(b, 0)[1]; });
        return [X, Y];
      }
      var L = side(28, r.leftDepth, ["lib"], "Libreria, dal muro sinistro"), R = side(100, r.rightDepth, ["war1", "war3"], "Guardaroba, dal muro destro");
      g.dimV(L[1](r.height), L[1](0), L[0](360), M.L);
      if (m.rod) { var x = R[0](m.rod.distance), y = R[1](p.rod_height); g.poly([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(function (i) { return [x + 1.25 * Math.cos(i * Math.PI / 6), y + 1.25 * Math.sin(i * Math.PI / 6)]; }), "#d5dadc", 0.3);
        g.dimH(R[0](0), x, y - 5, M.R, undefined, y, 1); g.dimV(y, R[1](0), R[0](Math.max(340, p.wardrobe_depth + 50)), M.Q, x); }
      if (p.build_what !== "Solo libreria") { var tall = m.rod && m.rod.closed ? r.height + 60 : low(m) + 60; g.dimH(R[0](0), R[0](p.wardrobe_depth), R[1](tall), calc(p.wardrobe_depth), undefined, R[1](tall - 60)); }
      var x0 = 172, y0 = 18, rowH = 9.6, cols = [0, 9, 102, 124, 160, 196, 232];
      g.text(x0, y0, "Scheda delle misure", 4.2, { bold: true });
      g.text(x0, y0 + 5, "Misurare in tre punti e scrivere tutti i valori, in cm con i millimetri.", 3);
      g.line(x0, y0 + 14, x0 + cols[6], y0 + 14, 0.35);
      ["", "Cosa", "Ora è", "Misura 1", "Misura 2", "Misura 3", ""].forEach(function (q, i) { g.text(x0 + cols[i] + 1, y0 + 12, q, 3, { bold: true }); });
      measures(m).list.forEach(function (q, i) {
        var y = y0 + 14 + rowH * i, c = q.s === "est" ? EST : INK;
        g.text(x0 + 2, y + 6, q.k, 3.6, { bold: true, color: c }); g.text(x0 + cols[1], y + 4.2, q.what, 3); g.text(x0 + cols[1], y + 7.9, q.how, 2.6, { color: CALC });
        g.text(x0 + cols[2] + 1, y + 6, (q.s === "est" ? "≈ " : "") + cm(q.v), 3.4, { color: c });
        g.line(x0, y + rowH, x0 + cols[6], y + rowH, 0.12);
      });
      [3, 4, 5, 6].forEach(function (i) { g.line(x0 + cols[i], y0 + 7, x0 + cols[i], y0 + 14 + rowH * 15, 0.12); });
      var y = y0 + 14 + rowH * 15 + 5;
      g.text(x0, y, "* Sopra lo zoccoletto misurare dal muro nudo e annotarlo: lì il valore è più grande di circa " + cm(z) + " cm.", 2.8);
      g.text(x0, y + 6.5, "Altri controlli", 3.6, { bold: true });
      ["Muri laterali a piombo: fuori piombo in basso e in alto, con livella o filo a piombo.", "Pavimento in piano: dislivello tra sinistra e destra, e tra fondo e fronte.",
        "Parete di fondo: gobbe più alte, con una riga lunga appoggiata al muro.", "Angoli a squadra: 30 cm su un lato, 40 sull'altro; la diagonale deve essere 50.",
        "Muro sinistro: tubi o cavi del climatizzatore, prima di forare."].forEach(function (q, i) { g.rect(x0, y + 9.3 + i * 5.2, x0 + 3, y + 12.3 + i * 5.2, "#fff", 0.25); g.text(x0 + 5, y + 11.9 + i * 5.2, q, 2.9); });
      g.text(x0, y + 41, "Quanto errore assorbe il progetto", 3.6, { bold: true });
      m.tolerances.forEach(function (q, i) { g.text(x0, y + 46 + i * 4.6, q[0] + ": " + q[1] + ".", 2.7); });
    });

    add("insieme", "Insieme della parete, con climatizzatore, lavagna e letto", "1:20", function (g) {
      var left = r.leftX, far = r.farX, ox = 217 - (left + far) / 40, s = scale(ox, 196, 20, true), X = s[0], Y = s[1], h = r.height, zh = p.zoccoletto_height;
      function ok(v) { return { v: v, s: "ok" }; }
      function est(v) { return { v: v, s: "est" }; }
      elevation(g, m, X, Y, 0);
      drawParts(g, m.parts, 1, 0, 2, function (q) { return [X(q[0]), Y(q[1])]; }, function (a, b) { return range(b, 1)[0] - range(a, 1)[0]; });
      g.rect(X(left), Y(h), X(0), Y(0), "#fafaf8", 0.35); g.rect(X(left), Y(zh), X(z), Y(0), ZOCC, 0.2);
      g.poly([[e, 0], [e, r.lowEnd], [far, r.lowFar], [far, 0]].map(function (q) { return [X(q[0]), Y(q[1])]; }), "#fafaf8", 0.35); g.rect(X(e - z), Y(zh), X(far), Y(0), ZOCC, 0.2);
      var a1 = -p.ac_right, a0 = a1 - p.ac_width, at = h - p.ac_top, ab = at - p.ac_height, b1 = -p.board_right, b0 = b1 - p.board_width, bt = ab - p.board_gap, bb = bt - p.board_height;
      g.rect(X(a0), Y(at), X(a1), Y(ab), "#e9eceb", 0.3); g.line(X(a0 + 30), Y(ab + 50), X(a1 - 30), Y(ab + 50), 0.3);
      g.rect(X(b0), Y(bt), X(b1), Y(bb), "#fff", 0.5);
      g.text(X((a0 + a1) / 2), Y((at + ab) / 2), "climatizzatore", 2.8, { anchor: "middle" }); g.text(X((b0 + b1) / 2), Y((bt + bb) / 2) + 12, "lavagna", 2.8, { anchor: "middle" });
      g.dimH(X(a0), X(a1), Y(h) - 7, ok(p.ac_width), Y(at), Y(at)); g.dimH(X(a1), X(0), Y(h) - 7, ok(p.ac_right), undefined, Y(h)); g.dimH(X(left), X(a0), Y(h) - 7, calc(a0 - left), Y(h));
      g.dimH(X(b0), X(b1), Y(bt) + 12, ok(p.board_width)); g.dimV(Y(bt), Y(bb), X(b0 + 200), ok(p.board_height));
      g.dimH(X(left), X(b0), Y(bb) + 9, calc(b0 - left), undefined, Y(bb), 1); g.dimH(X(b1), X(0), Y(bb) + 9, ok(p.board_right), Y(bb), undefined, -1);
      g.dimV(Y(h), Y(at), X(left) - 6, ok(p.ac_top), undefined, undefined, -1); g.dimV(Y(at), Y(ab), X(left) - 6, ok(p.ac_height), undefined, undefined, -1); g.dimV(Y(ab), Y(bt), X(left) - 6, ok(p.board_gap), undefined, undefined, -1);
      g.dimV(Y(bb), Y(0), X(left) - 6, calc(bb), undefined, X(left));
      var x0 = e + (p.sleep_gap + p.sleep_shift), x1 = x0 + p.sleep_width;
      g.rect(X(x0), Y(p.headboard_height), X(x1), Y(0), "#d9d2c6", 0.35); g.rect(X(x0), Y(480), X(x1), Y(0), "#e9e4da", 0.3); g.text(X((x0 + x1) / 2), Y(250), "letto", 2.8, { anchor: "middle" });
      g.dimV(Y(p.headboard_height), Y(0), X(x1) + 7, est(p.headboard_height), X(x1), undefined);
      g.line(X(left), Y(0), X(far), Y(0), 0.6);
      var y1 = Y(0) + 9, y2 = Y(0) + 18;
      g.dimH(X(e), X(x0), y1, est((p.sleep_gap + p.sleep_shift)), Y(0), Y(0), -1); g.dimH(X(x0), X(x1), y1, est(p.sleep_width), Y(0), Y(0));
      g.dimH(X(left), X(0), y2, ok(p.left_wall_width), Y(0), Y(0)); g.dimH(X(0), X(e), y2, calc(e), Y(0), Y(0)); g.dimH(X(e), X(far), y2, est(p.right_wall_width), Y(0), Y(0));
      g.text(14, 245, "Questa tavola serve a vedere l'insieme: climatizzatore, lavagna e letto non influenzano i pezzi da tagliare.", 3);
      if (Math.abs(a0 - left - 210) > 5) g.text(14, 250, "Da ricontrollare: a sinistra del climatizzatore avevate misurato 21 cm, ma con la parete larga " + cm(p.left_wall_width) + " cm ne risultano " + cm(a0 - left) + ".", 3, { color: EST });
    });
    return out;
  }

  /** Print-ready page with all the sheets. */
  function page(m) {
    return '<!DOCTYPE html>\n<html lang="it"><head><meta charset="utf-8"><title>Tavole quotate</title><style>@page{size:A3 landscape;margin:0}body{margin:0;background:#ddd}' +
      "svg{display:block;margin:0 auto 8mm}@media print{body{background:#fff}svg{margin:0;break-after:page}svg:last-child{break-after:auto}}</style></head><body>" +
      sheets(m).map(function (s) { return s.svg; }).join("\n") + "</body></html>\n";
  }
  return { sheets: sheets, page: page };
})();
