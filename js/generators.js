/* ============================================================
   Coloring Page Studio — procedural line-art engine
   All coordinates are normalized (0..1); the Painter scales
   them to the canvas size. Every design is deterministic for
   a given seed, so pages can be regenerated exactly.
   ============================================================ */
(function (global) {
  'use strict';

  var TAU = Math.PI * 2;

  /* ---------- Seeded PRNG (mulberry32) ---------- */

  function makeRng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- Painter: drawing helpers in normalized space ---------- */

  function Painter(ctx, size, lineWidth, rng) {
    this.ctx = ctx;
    this.s = size;
    this.rng = rng;
    ctx.lineWidth = Math.max(0.5, lineWidth * size);
  }

  Painter.prototype = {
    path: function (pts, closed) {
      var c = this.ctx, s = this.s;
      c.beginPath();
      for (var i = 0; i < pts.length; i++) {
        var x = pts[i][0] * s, y = pts[i][1] * s;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      if (closed) c.closePath();
      c.stroke();
    },
    poly: function (pts) { this.path(pts, true); },
    polyline: function (pts) { this.path(pts, false); },
    circle: function (cx, cy, r) {
      var c = this.ctx, s = this.s;
      c.beginPath();
      c.arc(cx * s, cy * s, Math.max(0.0005, r) * s, 0, TAU);
      c.stroke();
    },
    dot: function (cx, cy, r) { this.circle(cx, cy, r); },
    ellipse: function (cx, cy, rx, ry, rot) {
      var c = this.ctx, s = this.s;
      c.beginPath();
      c.ellipse(cx * s, cy * s, rx * s, ry * s, rot || 0, 0, TAU);
      c.stroke();
    },
    arc: function (cx, cy, r, a0, a1) {
      var c = this.ctx, s = this.s;
      c.beginPath();
      c.arc(cx * s, cy * s, r * s, a0, a1);
      c.stroke();
    },
    /* Teardrop petal from radius r0 to radius r1, pointing along rot */
    petal: function (cx, cy, r0, r1, rot, w) {
      w = w || 0.35;
      var c = this.ctx, s = this.s;
      var px = Math.cos(rot), py = Math.sin(rot);
      var nx = -py, ny = px;
      var bx = cx + px * r0, by = cy + py * r0;
      var tx = cx + px * r1, ty = cy + py * r1;
      var bw = (r1 - r0) * w;
      var b1x = bx + nx * bw, b1y = by + ny * bw;
      var b2x = bx - nx * bw, b2y = by - ny * bw;
      var m1x = bx + (tx - bx) * 0.45 + nx * bw * 0.5, m1y = by + (ty - by) * 0.45 + ny * bw * 0.5;
      var m2x = bx + (tx - bx) * 0.45 - nx * bw * 0.5, m2y = by + (ty - by) * 0.45 - ny * bw * 0.5;
      c.beginPath();
      c.moveTo(b1x * s, b1y * s);
      c.quadraticCurveTo(m1x * s, m1y * s, tx * s, ty * s);
      c.quadraticCurveTo(m2x * s, m2y * s, b2x * s, b2y * s);
      c.closePath();
      c.stroke();
    },
    /* Pointed leaf from radius r0 to r1 */
    leaf: function (cx, cy, r0, r1, rot, w) {
      w = w || 0.4;
      var c = this.ctx, s = this.s;
      var px = Math.cos(rot), py = Math.sin(rot);
      var nx = -py, ny = px;
      var bx = cx + px * r0, by = cy + py * r0;
      var tx = cx + px * r1, ty = cy + py * r1;
      var bw = (r1 - r0) * w;
      var b1x = bx + nx * bw, b1y = by + ny * bw;
      var b2x = bx - nx * bw, b2y = by - ny * bw;
      var m1x = bx + (tx - bx) * 0.6 + nx * bw * 0.3, m1y = by + (ty - by) * 0.6 + ny * bw * 0.3;
      var m2x = bx + (tx - bx) * 0.6 - nx * bw * 0.3, m2y = by + (ty - by) * 0.6 - ny * bw * 0.3;
      c.beginPath();
      c.moveTo(b1x * s, b1y * s);
      c.quadraticCurveTo(m1x * s, m1y * s, tx * s, ty * s);
      c.quadraticCurveTo(m2x * s, m2y * s, b2x * s, b2y * s);
      c.closePath();
      c.stroke();
    },
    /* Scalloped circle: n bumps bulging outward from radius r */
    scallopRing: function (cx, cy, r, bump, n) {
      var c = this.ctx, s = this.s;
      c.beginPath();
      for (var i = 0; i < n; i++) {
        var a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, am = (a0 + a1) / 2;
        var x0 = cx + Math.cos(a0) * r, y0 = cy + Math.sin(a0) * r;
        var x1 = cx + Math.cos(a1) * r, y1 = cy + Math.sin(a1) * r;
        var xm = cx + Math.cos(am) * (r + bump), ym = cy + Math.sin(am) * (r + bump);
        if (i === 0) c.moveTo(x0 * s, y0 * s);
        c.quadraticCurveTo(xm * s, ym * s, x1 * s, y1 * s);
      }
      c.closePath();
      c.stroke();
    },
    /* Saw-tooth ring alternating between r1 and r2 */
    zigzagRing: function (cx, cy, r1, r2, n) {
      var pts = [];
      for (var i = 0; i < n * 2; i++) {
        var a = (i / (n * 2)) * TAU;
        var r = (i % 2 === 0) ? r1 : r2;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      this.poly(pts);
    },
    hexagon: function (cx, cy, r) {
      var pts = [];
      for (var i = 0; i < 6; i++) {
        var a = (i / 6) * TAU + Math.PI / 6;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      this.poly(pts);
    },
    /* 6-point star */
    star6: function (cx, cy, r) {
      var pts = [];
      for (var i = 0; i < 12; i++) {
        var a = (i / 12) * TAU;
        var rr = (i % 2 === 0) ? r : r * 0.42;
        pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
      }
      this.poly(pts);
    },
    /* 4-point sparkle star */
    star4: function (cx, cy, r) {
      this.poly([
        [cx, cy - r], [cx + r * 0.28, cy - r * 0.28],
        [cx + r, cy], [cx + r * 0.28, cy + r * 0.28],
        [cx, cy + r], [cx - r * 0.28, cy + r * 0.28],
        [cx - r, cy], [cx - r * 0.28, cy - r * 0.28]
      ]);
    },
    /* Simple flower: ellipse petals around a center */
    flower: function (cx, cy, r, petals, rot0) {
      rot0 = rot0 || 0;
      for (var i = 0; i < petals; i++) {
        var a = rot0 + (i / petals) * TAU;
        this.ellipse(cx + Math.cos(a) * r * 0.42, cy + Math.sin(a) * r * 0.42, r * 0.30, r * 0.15, a);
      }
      this.circle(cx, cy, r * 0.10);
    },
    cloud: function (cx, cy, r) {
      var c = this.ctx, s = this.s;
      c.beginPath();
      c.moveTo((cx - 1.5 * r) * s, cy * s);
      c.arc((cx - 0.75 * r) * s, cy * s, 0.75 * r * s, Math.PI, 0, false);
      c.arc(cx * s, cy * s, 0.8 * r * s, Math.PI, 0, false);
      c.arc((cx + 0.75 * r) * s, cy * s, 0.75 * r * s, Math.PI, 0, false);
      c.closePath();
      c.stroke();
    },
    rrect: function (x, y, w, h, r) {
      var c = this.ctx, s = this.s;
      var rr = Math.min(r, w / 2, h / 2);
      c.beginPath();
      c.moveTo((x + rr) * s, y * s);
      c.lineTo((x + w - rr) * s, y * s);
      c.arc((x + w - rr) * s, (y + rr) * s, rr * s, -Math.PI / 2, 0);
      c.lineTo((x + w) * s, (y + h - rr) * s);
      c.arc((x + w - rr) * s, (y + h - rr) * s, rr * s, 0, Math.PI / 2);
      c.lineTo((x + rr) * s, (y + h) * s);
      c.arc((x + rr) * s, (y + h - rr) * s, rr * s, Math.PI / 2, Math.PI);
      c.lineTo(x * s, (y + rr) * s);
      c.arc((x + rr) * s, (y + rr) * s, rr * s, Math.PI, Math.PI * 1.5);
      c.closePath();
      c.stroke();
    },
    frame: function (level) {
      this.rrect(0.016, 0.016, 0.968, 0.968, 0.028);
      if (level >= 3) {
        this.dot(0.05, 0.05, 0.009);
        this.dot(0.95, 0.05, 0.009);
        this.dot(0.05, 0.95, 0.009);
        this.dot(0.95, 0.95, 0.009);
      }
    },
    /* Run fn n times, each time rotated by TAU/n (+phase) around (0.5, 0.5) */
    radial: function (n, fn, phase) {
      var c = this.ctx, s = this.s;
      phase = phase || 0;
      for (var i = 0; i < n; i++) {
        c.save();
        c.translate(0.5 * s, 0.5 * s);
        c.rotate(phase + (i / n) * TAU);
        c.translate(-0.5 * s, -0.5 * s);
        fn(i);
        c.restore();
      }
    },
    /* Draw fn twice: once as-is, once mirrored across the vertical
       axis x = cx. fn uses absolute design coordinates. */
    mirror: function (cx, fn) {
      var c = this.ctx, s = this.s;
      c.save();
      fn();
      c.translate(2 * cx * s, 0);
      c.scale(-1, 1);
      fn();
      c.restore();
    }
  };

  /* ============================================================
     Designs
     ============================================================ */

  var DESIGNS = {

    /* ---------- Mandalas & patterns ---------- */

    mandala: {
      name: 'Mandala', emoji: '🌀', category: 'mandalas',
      draw: function (P, level) {
        var n = level === 1 ? 8 : 12;
        var rng = P.rng;
        P.circle(0.5, 0.5, 0.030);
        P.circle(0.5, 0.5, 0.014);
        P.radial(n, function () { P.petal(0.5, 0.5, 0.045, 0.115, 0, 0.42); }, rng() * 0.4);
        if (level >= 2) P.zigzagRing(0.5, 0.5, 0.135, 0.165, n * 2);
        P.radial(n, function () { P.petal(0.5, 0.5, 0.20, 0.29, 0, 0.38); }, rng() * 0.4);
        if (level >= 2) P.scallopRing(0.5, 0.5, 0.315, 0.022, n);
        P.circle(0.5, 0.5, 0.365);
        if (level >= 3) {
          P.circle(0.5, 0.5, 0.35);
          P.radial(n * 2, function () { P.dot(0.5 + 0.382, 0.5, 0.007); }, rng() * 0.3);
        }
        P.radial(n * 2, function () { P.petal(0.5, 0.5, 0.40, 0.475, 0, 0.34); }, rng() * 0.3);
        P.circle(0.5, 0.5, 0.482);
        P.circle(0.5, 0.5, 0.494);
      }
    },

    kaleidoscope: {
      name: 'Kaleidoscope', emoji: '❄️', category: 'mandalas',
      draw: function (P, level) {
        var n = 8, seg = TAU / n, rng = P.rng;
        P.circle(0.5, 0.5, 0.02);
        P.radial(n, function () {
          var strokes = 2 + level;
          for (var k = 0; k < strokes; k++) {
            var r0 = 0.03 + rng() * 0.10;
            var r1 = 0.30 + rng() * 0.14;
            var a0 = 0.02 + rng() * seg * 0.8;
            var a1 = 0.02 + rng() * seg * 0.8;
            var pts = [];
            for (var t = 0; t <= 6; t++) {
              var u = t / 6;
              var r = r0 + (r1 - r0) * u + (rng() - 0.5) * 0.02;
              var a = a0 + (a1 - a0) * u + (rng() - 0.5) * 0.03 * seg;
              pts.push([0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r]);
            }
            P.polyline(pts);
          }
          if (level >= 3) P.petal(0.5, 0.5, 0.18, 0.32, seg / 2, 0.30);
          var dots = 1 + level;
          for (var d = 0; d < dots; d++) {
            var r = 0.12 + rng() * 0.30;
            var a = 0.05 + rng() * seg * 0.8;
            P.dot(0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r, 0.008 + rng() * 0.018);
          }
        });
        P.circle(0.5, 0.5, 0.455);
        P.circle(0.5, 0.5, 0.475);
      }
    },

    tessellation: {
      name: 'Tile Pattern', emoji: '🔷', category: 'mandalas',
      draw: function (P, level) {
        /* Full span of the offset-row hex grid: cols*1.5R + 0.75R + 2R = 11.75R.
           Centering that span makes x0 = 0.5 - 4.875R. */
        var R = 0.078, dx = R * 1.5, dy = Math.sqrt(3) * R / 2, rng = P.rng;
        var cols = 7, rows = 11;
        var x0 = 0.5 - 4.875 * R, y0 = 0.5 - 5 * dy;
        for (var r = 0; r < rows; r++) {
          for (var c = 0; c < cols; c++) {
            var x = x0 + c * dx + (r % 2 ? dx / 2 : 0);
            var y = y0 + r * dy;
            if (x < 0.04 || x > 0.96) continue;
            P.hexagon(x, y, R);
            var m = rng();
            if (m < 0.35) {
              P.flower(x, y, R * 0.72, 6);
            } else if (m < 0.6) {
              P.star6(x, y, R * 0.62);
            } else if (m < 0.8) {
              P.circle(x, y, R * 0.5);
              P.circle(x, y, R * 0.28);
              P.circle(x, y, R * 0.10);
            } else {
              P.circle(x, y, R * 0.42);
              P.dot(x, y, R * 0.07);
              for (var d = 0; d < 6; d++) {
                var a = (d / 6) * TAU;
                P.dot(x + Math.cos(a) * R * 0.62, y + Math.sin(a) * R * 0.62, R * 0.05);
              }
            }
            if (level >= 3) {
              for (var v = 0; v < 6; v++) {
                var va = (v / 6) * TAU + Math.PI / 6;
                P.dot(x + Math.cos(va) * R, y + Math.sin(va) * R, 0.0045);
              }
            }
          }
        }
        P.rrect(0.012, 0.012, 0.976, 0.976, 0.03);
      }
    },

    /* ---------- Nature ---------- */

    wreath: {
      name: 'Flower Wreath', emoji: '🌸', category: 'nature',
      draw: function (P, level) {
        var N = 6 + level * 2; /* 8 / 10 / 12 flowers */
        var rng = P.rng;
        P.circle(0.5, 0.5, 0.46);
        P.circle(0.5, 0.5, 0.24);
        if (level >= 2) P.circle(0.5, 0.5, 0.27);
        if (level >= 3) {
          P.circle(0.5, 0.5, 0.43);
          P.scallopRing(0.5, 0.5, 0.30, 0.014, N * 2);
        }
        P.radial(N, function () {
          P.flower(0.5 + 0.35, 0.5, 0.062, level === 1 ? 6 : 8, rng() * 0.5);
        }, 0);
        P.radial(N, function () {
          P.leaf(0.5, 0.5, 0.36, 0.44, 0, 0.5);
        }, Math.PI / N);
        if (level >= 2) {
          P.radial(N * 2, function () { P.dot(0.5 + 0.33, 0.5, 0.008); }, rng() * 0.3);
        }
      }
    },

    butterfly: {
      name: 'Butterfly', emoji: '🦋', category: 'nature',
      draw: function (P, level) {
        P.ellipse(0.5, 0.50, 0.026, 0.19);
        P.circle(0.5, 0.28, 0.033);
        P.mirror(0.5, function () {
          var c = P.ctx, s = P.s;
          /* antenna */
          c.beginPath();
          c.moveTo(0.5 * s, 0.27 * s);
          c.quadraticCurveTo(0.58 * s, 0.20 * s, 0.63 * s, 0.14 * s);
          c.stroke();
          P.dot(0.63, 0.14, 0.010);
          /* top wing */
          c.beginPath();
          c.moveTo(0.5 * s, 0.33 * s);
          c.quadraticCurveTo(0.74 * s, 0.18 * s, 0.80 * s, 0.30 * s);
          c.quadraticCurveTo(0.86 * s, 0.41 * s, 0.75 * s, 0.48 * s);
          c.quadraticCurveTo(0.64 * s, 0.55 * s, 0.5 * s, 0.50 * s);
          c.closePath();
          c.stroke();
          if (level >= 2) {
            c.beginPath();
            c.moveTo(0.55 * s, 0.35 * s);
            c.quadraticCurveTo(0.71 * s, 0.25 * s, 0.75 * s, 0.32 * s);
            c.quadraticCurveTo(0.79 * s, 0.39 * s, 0.72 * s, 0.43 * s);
            c.quadraticCurveTo(0.63 * s, 0.48 * s, 0.55 * s, 0.45 * s);
            c.closePath();
            c.stroke();
          }
          P.circle(0.63, 0.32, 0.032);
          if (level >= 2) P.circle(0.73, 0.40, 0.022);
          if (level >= 3) {
            P.circle(0.58, 0.41, 0.015);
            P.dot(0.68, 0.30, 0.012);
            P.dot(0.79, 0.47, 0.010);
          }
          /* bottom wing */
          c.beginPath();
          c.moveTo(0.5 * s, 0.52 * s);
          c.quadraticCurveTo(0.62 * s, 0.54 * s, 0.65 * s, 0.59 * s);
          c.quadraticCurveTo(0.68 * s, 0.68 * s, 0.62 * s, 0.73 * s);
          c.quadraticCurveTo(0.55 * s, 0.77 * s, 0.5 * s, 0.70 * s);
          c.closePath();
          c.stroke();
          if (level >= 2) {
            c.beginPath();
            c.moveTo(0.53 * s, 0.55 * s);
            c.quadraticCurveTo(0.60 * s, 0.56 * s, 0.62 * s, 0.59 * s);
            c.quadraticCurveTo(0.64 * s, 0.64 * s, 0.60 * s, 0.67 * s);
            c.quadraticCurveTo(0.56 * s, 0.70 * s, 0.53 * s, 0.66 * s);
            c.closePath();
            c.stroke();
          }
          P.circle(0.57, 0.62, 0.020);
          if (level >= 3) P.dot(0.62, 0.68, 0.012);
        });
        P.frame(level);
      }
    },

    house: {
      name: 'Garden House', emoji: '🏡', category: 'nature',
      draw: function (P, level) {
        P.polyline([[0.05, 0.85], [0.30, 0.83], [0.60, 0.85], [0.95, 0.83]]);
        /* house body */
        P.poly([[0.30, 0.45], [0.70, 0.45], [0.70, 0.83], [0.30, 0.83]]);
        /* roof */
        P.poly([[0.26, 0.46], [0.50, 0.22], [0.74, 0.46]]);
        if (level >= 2) {
          P.polyline([[0.32, 0.415], [0.68, 0.415]]);
          P.polyline([[0.385, 0.36], [0.615, 0.36]]);
          if (level >= 3) P.polyline([[0.445, 0.31], [0.555, 0.31]]);
        }
        /* chimney & smoke */
        P.poly([[0.60, 0.32], [0.65, 0.32], [0.65, 0.18], [0.60, 0.18]]);
        P.circle(0.62, 0.13, 0.024);
        P.circle(0.655, 0.085, 0.030);
        if (level >= 2) P.circle(0.705, 0.05, 0.020);
        /* door */
        P.poly([[0.46, 0.83], [0.46, 0.63], [0.54, 0.63], [0.54, 0.83]]);
        P.dot(0.52, 0.74, 0.008);
        /* windows */
        P.poly([[0.335, 0.53], [0.415, 0.53], [0.415, 0.60], [0.335, 0.60]]);
        P.polyline([[0.335, 0.565], [0.415, 0.565]]);
        P.polyline([[0.375, 0.53], [0.375, 0.60]]);
        P.poly([[0.585, 0.53], [0.665, 0.53], [0.665, 0.60], [0.585, 0.60]]);
        P.polyline([[0.585, 0.565], [0.665, 0.565]]);
        P.polyline([[0.625, 0.53], [0.625, 0.60]]);
        /* sun */
        P.circle(0.86, 0.15, 0.055);
        var rays = level === 1 ? 8 : 12;
        for (var i = 0; i < rays; i++) {
          var a = (i / rays) * TAU;
          P.polyline([
            [0.86 + Math.cos(a) * 0.075, 0.15 + Math.sin(a) * 0.075],
            [0.86 + Math.cos(a) * 0.10, 0.15 + Math.sin(a) * 0.10]
          ]);
        }
        /* clouds */
        P.cloud(0.14, 0.12, 0.05);
        if (level >= 2) P.cloud(0.32, 0.07, 0.04);
        /* tree */
        P.polyline([[0.13, 0.83], [0.15, 0.62], [0.135, 0.50]]);
        P.circle(0.12, 0.46, 0.085);
        P.circle(0.20, 0.52, 0.055);
        if (level >= 3) P.circle(0.07, 0.52, 0.045);
        /* fence */
        for (var x = 0.72; x <= 0.94; x += 0.05) {
          P.poly([[x, 0.83], [x, 0.68], [x + 0.03, 0.68], [x + 0.03, 0.83]]);
        }
        P.polyline([[0.70, 0.72], [0.97, 0.72]]);
        P.polyline([[0.70, 0.79], [0.97, 0.79]]);
        /* flowers */
        if (level >= 2) {
          P.polyline([[0.40, 0.83], [0.40, 0.785]]);
          P.flower(0.40, 0.77, 0.035, 6);
          P.polyline([[0.62, 0.84], [0.62, 0.795]]);
          P.flower(0.62, 0.78, 0.035, 6);
          if (level >= 3) {
            P.polyline([[0.68, 0.835], [0.68, 0.79]]);
            P.flower(0.68, 0.775, 0.03, 5);
          }
        }
        /* birds */
        if (level >= 3) {
          P.polyline([[0.20, 0.26], [0.225, 0.235], [0.25, 0.26]]);
          P.polyline([[0.28, 0.22], [0.30, 0.20], [0.32, 0.22]]);
        }
        P.frame(level);
      }
    },

    /* ---------- Animals ---------- */

    cat: {
      name: 'Cute Cat', emoji: '🐱', category: 'animals',
      draw: function (P, level) {
        P.circle(0.5, 0.5, 0.34);
        /* ears */
        P.poly([[0.26, 0.34], [0.335, 0.10], [0.45, 0.27]]);
        P.poly([[0.74, 0.34], [0.665, 0.10], [0.55, 0.27]]);
        P.poly([[0.305, 0.31], [0.34, 0.17], [0.395, 0.27]]);
        P.poly([[0.695, 0.31], [0.66, 0.17], [0.605, 0.27]]);
        /* eyes */
        P.ellipse(0.38, 0.46, 0.042, 0.058);
        P.ellipse(0.62, 0.46, 0.042, 0.058);
        P.circle(0.38, 0.47, 0.018);
        P.circle(0.62, 0.47, 0.018);
        if (level >= 2) {
          P.arc(0.38, 0.425, 0.055, Math.PI * 1.1, Math.PI * 1.9);
          P.arc(0.62, 0.425, 0.055, Math.PI * 1.1, Math.PI * 1.9);
        }
        /* nose & mouth */
        P.poly([[0.478, 0.565], [0.522, 0.565], [0.5, 0.592]]);
        P.polyline([[0.5, 0.592], [0.482, 0.615], [0.465, 0.605]]);
        P.polyline([[0.5, 0.592], [0.518, 0.615], [0.535, 0.605]]);
        /* whiskers */
        P.polyline([[0.55, 0.56], [0.76, 0.53]]);
        P.polyline([[0.55, 0.575], [0.78, 0.575]]);
        P.polyline([[0.55, 0.59], [0.76, 0.62]]);
        P.polyline([[0.45, 0.56], [0.24, 0.53]]);
        P.polyline([[0.45, 0.575], [0.22, 0.575]]);
        P.polyline([[0.45, 0.59], [0.24, 0.62]]);
        /* forehead stripes */
        P.polyline([[0.46, 0.26], [0.5, 0.20], [0.5, 0.28]]);
        P.polyline([[0.54, 0.26], [0.5, 0.20], [0.5, 0.28]]);
        if (level >= 3) {
          P.polyline([[0.43, 0.30], [0.5, 0.235], [0.5, 0.31]]);
          P.polyline([[0.57, 0.30], [0.5, 0.235], [0.5, 0.31]]);
        }
        /* cheeks */
        if (level >= 2) {
          P.dot(0.32, 0.60, 0.012);
          P.dot(0.295, 0.63, 0.009);
          P.dot(0.68, 0.60, 0.012);
          P.dot(0.705, 0.63, 0.009);
        }
        /* collar & tag */
        if (level >= 2) {
          P.arc(0.5, 0.835, 0.105, 0, Math.PI);
          P.polyline([[0.5, 0.83], [0.5, 0.885]]);
          P.circle(0.5, 0.905, 0.02);
        }
        P.frame(level);
      }
    },

    owl: {
      name: 'Wise Owl', emoji: '🦉', category: 'animals',
      draw: function (P, level) {
        P.ellipse(0.5, 0.55, 0.30, 0.32);
        /* ear tufts */
        P.poly([[0.335, 0.30], [0.375, 0.13], [0.44, 0.27]]);
        P.poly([[0.665, 0.30], [0.625, 0.13], [0.56, 0.27]]);
        /* face discs */
        P.circle(0.365, 0.50, 0.095);
        P.circle(0.635, 0.50, 0.095);
        P.circle(0.365, 0.50, 0.042);
        P.circle(0.635, 0.50, 0.042);
        if (level >= 2) {
          P.circle(0.365, 0.50, 0.068);
          P.circle(0.635, 0.50, 0.068);
        }
        if (level >= 3) {
          P.dot(0.365, 0.455, 0.010);
          P.dot(0.635, 0.455, 0.010);
        }
        /* beak */
        P.poly([[0.47, 0.575], [0.53, 0.575], [0.5, 0.615]]);
        /* brows */
        if (level >= 2) {
          P.polyline([[0.29, 0.415], [0.34, 0.39], [0.40, 0.405]]);
          P.polyline([[0.71, 0.415], [0.66, 0.39], [0.60, 0.405]]);
        }
        /* belly feathers */
        var rows = level === 1 ? 2 : (level === 2 ? 3 : 4);
        for (var r = 0; r < rows; r++) {
          var y = 0.655 + r * 0.052;
          var span = 0.15 - r * 0.02;
          var na = 5 + level;
          for (var k = 0; k < na; k++) {
            var x = 0.5 - span + (k / (na - 1)) * 2 * span;
            P.arc(x, y, 0.018, Math.PI, TAU);
          }
        }
        /* wings */
        P.polyline([[0.235, 0.44], [0.205, 0.60], [0.24, 0.76]]);
        P.polyline([[0.765, 0.44], [0.795, 0.60], [0.76, 0.76]]);
        if (level >= 2) {
          P.arc(0.235, 0.52, 0.035, -Math.PI / 2, Math.PI / 2);
          P.arc(0.765, 0.52, 0.035, Math.PI / 2, Math.PI * 1.5);
        }
        /* feet & branch */
        P.polyline([[0.45, 0.86], [0.43, 0.92], [0.455, 0.86], [0.46, 0.92]]);
        P.polyline([[0.55, 0.86], [0.53, 0.92], [0.545, 0.86], [0.54, 0.92]]);
        P.polyline([[0.30, 0.945], [0.70, 0.945]]);
        P.polyline([[0.28, 0.965], [0.72, 0.965]]);
        if (level >= 2) {
          P.polyline([[0.70, 0.955], [0.80, 0.965]]);
          P.leaf(0.755, 0.96, 0, 0.045, -Math.PI * 0.55, 0.4);
        }
        P.frame(level);
      }
    },

    fish: {
      name: 'Happy Fish', emoji: '🐠', category: 'animals',
      draw: function (P, level) {
        P.ellipse(0.52, 0.46, 0.30, 0.17);
        /* tail */
        P.poly([[0.245, 0.46], [0.09, 0.32], [0.09, 0.60]]);
        P.polyline([[0.23, 0.46], [0.10, 0.46]]);
        /* fins */
        P.poly([[0.40, 0.30], [0.50, 0.14], [0.60, 0.30]]);
        if (level >= 2) P.polyline([[0.45, 0.28], [0.50, 0.185], [0.55, 0.28]]);
        P.poly([[0.44, 0.60], [0.49, 0.70], [0.56, 0.62]]);
        P.polyline([[0.56, 0.50], [0.65, 0.56], [0.60, 0.63]]);
        /* face */
        P.circle(0.70, 0.40, 0.026);
        P.circle(0.70, 0.40, 0.011);
        P.polyline([[0.825, 0.47], [0.845, 0.50], [0.825, 0.53]]);
        P.polyline([[0.745, 0.335], [0.775, 0.46], [0.745, 0.585]]);
        /* scales */
        var rows = 2 + level;
        for (var r = 0; r < rows; r++) {
          var y = 0.36 + r * 0.048;
          var cnt = 4 + level;
          for (var k = 0; k < cnt; k++) {
            var x = 0.30 + (k / (cnt - 1)) * 0.42;
            P.arc(x, y, 0.024, Math.PI, TAU);
          }
        }
        /* bubbles */
        if (level >= 2) {
          P.circle(0.78, 0.16, 0.028);
          P.circle(0.83, 0.10, 0.016);
        }
        if (level >= 3) P.circle(0.86, 0.20, 0.022);
        /* seabed */
        P.polyline([[0.08, 0.86], [0.30, 0.84], [0.52, 0.86], [0.74, 0.84], [0.94, 0.86]]);
        if (level >= 2) {
          P.polyline([[0.13, 0.85], [0.15, 0.73], [0.11, 0.63]]);
          P.polyline([[0.20, 0.85], [0.22, 0.76], [0.19, 0.68]]);
        }
        if (level >= 3) P.polyline([[0.86, 0.85], [0.84, 0.77], [0.87, 0.70]]);
        P.frame(level);
      }
    },

    /* ---------- Adventure ---------- */

    dino: {
      name: 'Dinosaur', emoji: '🦕', category: 'adventure',
      draw: function (P, level) {
        var rng = P.rng;
        P.polyline([[0.05, 0.79], [0.40, 0.77], [0.80, 0.79], [0.97, 0.77]]);
        /* tail */
        P.polyline([[0.16, 0.50], [0.09, 0.46], [0.045, 0.41]]);
        P.polyline([[0.17, 0.63], [0.10, 0.61], [0.05, 0.53]]);
        /* body */
        P.ellipse(0.43, 0.565, 0.25, 0.155);
        /* neck & head */
        P.polyline([[0.565, 0.455], [0.66, 0.345], [0.72, 0.365]]);
        P.polyline([[0.60, 0.60], [0.685, 0.50], [0.735, 0.465]]);
        P.ellipse(0.775, 0.385, 0.075, 0.065);
        P.circle(0.80, 0.36, 0.013);
        P.polyline([[0.845, 0.405], [0.85, 0.415], [0.835, 0.425]]);
        P.dot(0.845, 0.35, 0.008);
        /* legs */
        P.poly([[0.28, 0.695], [0.28, 0.775], [0.335, 0.775], [0.335, 0.695]]);
        P.poly([[0.35, 0.70], [0.35, 0.775], [0.405, 0.775], [0.405, 0.70]]);
        P.poly([[0.47, 0.70], [0.47, 0.775], [0.525, 0.775], [0.525, 0.70]]);
        P.poly([[0.545, 0.695], [0.545, 0.775], [0.60, 0.775], [0.60, 0.695]]);
        /* belly */
        P.polyline([[0.27, 0.655], [0.43, 0.71], [0.59, 0.655]]);
        /* back plates */
        var scutes = [
          [0.62, 0.375], [0.565, 0.385], [0.51, 0.40], [0.455, 0.41], [0.40, 0.415],
          [0.345, 0.425], [0.29, 0.44], [0.24, 0.455], [0.19, 0.47], [0.145, 0.485]
        ];
        var n = level === 1 ? 6 : (level === 2 ? 8 : 10);
        for (var i = 0; i < n; i++) {
          var sc = scutes[i];
          var yy = sc[1] - (rng() - 0.5) * 0.008;
          P.poly([[sc[0] - 0.02, yy], [sc[0], yy - 0.04], [sc[0] + 0.02, yy]]);
        }
        /* spots */
        var spots = level === 1 ? 3 : 5 + level * 2;
        for (var j = 0; j < spots; j++) {
          P.circle(0.30 + rng() * 0.30, 0.50 + rng() * 0.14, 0.010 + rng() * 0.016);
        }
        /* grass */
        if (level >= 2) {
          P.polyline([[0.70, 0.775], [0.715, 0.72], [0.73, 0.775]]);
          P.polyline([[0.76, 0.78], [0.77, 0.735], [0.785, 0.78]]);
          P.polyline([[0.16, 0.775], [0.175, 0.73], [0.19, 0.775]]);
        }
        P.frame(level);
      }
    },

    rocket: {
      name: 'Rocket Ship', emoji: '🚀', category: 'adventure',
      draw: function (P, level) {
        var rng = P.rng;
        /* stars */
        var spots = [[0.16, 0.10], [0.82, 0.08], [0.10, 0.30], [0.88, 0.40], [0.16, 0.60], [0.86, 0.62], [0.30, 0.85], [0.72, 0.90]];
        var starCount = level === 1 ? 4 : (level === 2 ? 6 : 8);
        for (var i = 0; i < starCount; i++) {
          var sp = spots[i];
          P.star4(sp[0] + (rng() - 0.5) * 0.02, sp[1] + (rng() - 0.5) * 0.02, 0.016 + rng() * 0.014);
        }
        /* body */
        P.poly([[0.42, 0.70], [0.42, 0.26], [0.46, 0.19], [0.50, 0.12], [0.54, 0.19], [0.58, 0.26], [0.58, 0.70]]);
        /* window */
        P.circle(0.5, 0.34, 0.045);
        P.circle(0.5, 0.34, 0.02);
        if (level >= 3) P.circle(0.5, 0.34, 0.033);
        /* fins */
        P.poly([[0.42, 0.56], [0.30, 0.72], [0.44, 0.68]]);
        P.poly([[0.58, 0.56], [0.70, 0.72], [0.56, 0.68]]);
        /* flame */
        P.poly([[0.45, 0.70], [0.42, 0.84], [0.50, 0.78], [0.58, 0.84], [0.55, 0.70]]);
        if (level >= 2) P.polyline([[0.47, 0.70], [0.46, 0.82], [0.50, 0.76], [0.54, 0.82], [0.53, 0.70]]);
        /* stripes */
        P.polyline([[0.42, 0.50], [0.58, 0.50]]);
        P.polyline([[0.42, 0.58], [0.58, 0.58]]);
        /* rivets */
        if (level >= 2) {
          P.dot(0.44, 0.30, 0.007);
          P.dot(0.56, 0.30, 0.007);
          P.dot(0.44, 0.46, 0.007);
          P.dot(0.56, 0.46, 0.007);
        }
        /* planet */
        if (level >= 2) {
          P.circle(0.18, 0.26, 0.055);
          P.ellipse(0.18, 0.26, 0.10, 0.026, -0.45);
          if (level >= 3) {
            P.circle(0.165, 0.245, 0.012);
            P.circle(0.195, 0.275, 0.009);
          }
        }
        /* moon */
        if (level >= 2) {
          P.circle(0.84, 0.22, 0.045);
          P.circle(0.858, 0.208, 0.038);
        }
        /* comet */
        if (level >= 3) {
          P.circle(0.14, 0.76, 0.018);
          P.polyline([[0.125, 0.775], [0.09, 0.80], [0.06, 0.815]]);
        }
        P.frame(level);
      }
    },

    train: {
      name: 'Steam Train', emoji: '🚂', category: 'adventure',
      draw: function (P, level) {
        /* track */
        P.polyline([[0.04, 0.84], [0.96, 0.84]]);
        P.polyline([[0.04, 0.90], [0.96, 0.90]]);
        var ties = level === 1 ? 8 : 12;
        for (var i = 0; i <= ties; i++) {
          var tx = 0.06 + i * (0.88 / ties);
          P.polyline([[tx, 0.84], [tx, 0.90]]);
        }
        /* body */
        P.poly([[0.22, 0.46], [0.76, 0.46], [0.76, 0.64], [0.22, 0.64]]);
        /* cab */
        P.poly([[0.60, 0.46], [0.60, 0.30], [0.80, 0.30], [0.80, 0.64]]);
        /* cowcatcher */
        P.poly([[0.80, 0.52], [0.90, 0.66], [0.80, 0.66]]);
        /* chimney & smoke */
        P.poly([[0.30, 0.46], [0.30, 0.34], [0.36, 0.34], [0.36, 0.46]]);
        P.circle(0.33, 0.27, 0.032);
        P.circle(0.375, 0.20, 0.042);
        if (level >= 2) P.circle(0.44, 0.125, 0.05);
        if (level >= 3) P.circle(0.53, 0.075, 0.055);
        /* steam dome */
        P.arc(0.44, 0.46, 0.04, Math.PI, TAU);
        /* boiler bands */
        if (level >= 2) {
          P.polyline([[0.34, 0.46], [0.34, 0.64]]);
          P.polyline([[0.50, 0.46], [0.50, 0.64]]);
          P.polyline([[0.58, 0.46], [0.58, 0.64]]);
        }
        /* cab window */
        P.poly([[0.64, 0.36], [0.76, 0.36], [0.76, 0.50], [0.64, 0.50]]);
        P.polyline([[0.70, 0.36], [0.70, 0.50]]);
        /* headlight */
        P.circle(0.77, 0.40, 0.022);
        /* wheels */
        var wheels = [[0.34, 0.765, 0.075], [0.52, 0.765, 0.075], [0.68, 0.785, 0.055]];
        for (var w = 0; w < wheels.length; w++) {
          var wx = wheels[w][0], wy = wheels[w][1], wr = wheels[w][2];
          P.circle(wx, wy, wr);
          P.circle(wx, wy, wr * 0.35);
          if (level >= 2) {
            P.polyline([[wx, wy - wr], [wx, wy + wr]]);
            P.polyline([[wx - wr, wy], [wx + wr, wy]]);
          }
        }
        /* connecting rod */
        if (level >= 3) P.polyline([[0.34, 0.78], [0.68, 0.78]]);
        P.frame(level);
      }
    }
  };

  /* ---------- Exports ---------- */

  global.CBG_makeRng = makeRng;
  global.CBG_Painter = Painter;
  global.CBG_DESIGNS = DESIGNS;
  global.CBG_TAU = TAU;
})(typeof window !== 'undefined' ? window : globalThis);
