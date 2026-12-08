/* Dev tool: record every path op, apply the canvas transform matrix,
   and compute the exact geometric bounding box of each stroke — to
   find shapes that escape the 0..1 canvas.

   Run with: node dev/trace.js [designKey]
*/
'use strict';

var path = require('path');
var fs = require('fs');
var vm = require('vm');

global.window = global;

var src = fs.readFileSync(path.join(__dirname, '..', 'js', 'generators.js'), 'utf8');
var sandbox = { window: global, globalThis: global, Math: Math };
vm.createContext(sandbox);
vm.runInContext(src, sandbox);

var Painter = global.CBG_Painter;
var makeRng = global.CBG_makeRng;
var DESIGNS = global.CBG_DESIGNS;

function MockCtx(ops) {
  var self = this;
  this.x = 0; this.y = 0;
  this.cx = 0; this.cy = 0;
  this.matrix = [1, 0, 0, 1, 0, 0]; /* m0 m1 m2 m3 m4 m5 */

  this.minX = Infinity; this.minY = Infinity; this.maxX = -Infinity; this.maxY = -Infinity;

  function tx(x, y) {
    var m = self.matrix;
    return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  }

  function pt(px, py) {
    if (px < self.minX) self.minX = px;
    if (px > self.maxX) self.maxX = px;
    if (py < self.minY) self.minY = py;
    if (py > self.maxY) self.maxY = py;
  }

  this.moveTo = function (x, y) { var p = tx(x, y); self.x = x; self.y = y; self.cx = x; self.cy = y; pt(p[0], p[1]); };
  this.lineTo = function (x, y) { var p = tx(x, y); pt(p[0], p[1]); self.x = x; self.y = y; };

  function quadExtrema(p0, p1, p2) {
    pt(p0[0], p0[1]);
    function axis(a, b, c) {
      var d = a - 2 * b + c;
      if (Math.abs(d) > 1e-9) {
        var t = (a - b) / d;
        if (t > 0 && t < 1) return (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;
      }
      return null;
    }
    var ex = axis(p0[0], p1[0], p2[0]), ey = axis(p0[1], p1[1], p2[1]);
    if (ex !== null) {
      var t = (p0[0] - p1[0]) / (p0[0] - 2 * p1[0] + p2[0]);
      pt(ex, (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]);
    }
    if (ey !== null) {
      var t2 = (p0[1] - p1[1]) / (p0[1] - 2 * p1[1] + p2[1]);
      pt((1 - t2) * (1 - t2) * p0[0] + 2 * (1 - t2) * t2 * p1[0] + t2 * t2 * p2[0], ey);
    }
    pt(p2[0], p2[1]);
    self.x = p2[0]; self.y = p2[1]; /* keep local coords consistent with canvas semantics */
  }

  this.quadraticCurveTo = function (x1, y1, x2, y2) {
    var p0 = tx(self.x, self.y), p1 = tx(x1, y1), p2 = tx(x2, y2);
    quadExtrema(p0, p1, p2);
    self.x = x2; self.y = y2;
  };

  this.arc = function (x, y, r, a0, a1) {
    var c = tx(x, y);
    var k = Math.sqrt(self.matrix[0] * self.matrix[0] + self.matrix[1] * self.matrix[1]);
    var rr = r * k;
    /* conservative: all 4 cardinal points + endpoints */
    pt(c[0] + rr, c[1]); pt(c[0] - rr, c[1]); pt(c[0], c[1] + rr); pt(c[0], c[1] - rr);
    var ea = a0 * k < 0 ? -a0 : a0; /* angles fine under rotation/reflection for endpoints */
    var e0 = tx(x + r * Math.cos(a0), y + r * Math.sin(a0));
    var e1 = tx(x + r * Math.cos(a1), y + r * Math.sin(a1));
    pt(e0[0], e0[1]); pt(e1[0], e1[1]);
    var s = tx(x + r * Math.cos(a0), y + r * Math.sin(a0));
    self.x = s[0]; self.y = s[1];
  };

  this.ellipse = function (x, y, rx, ry, rot) {
    var c = tx(x, y);
    var k = Math.sqrt(self.matrix[0] * self.matrix[0] + self.matrix[1] * self.matrix[1]);
    var rr = Math.max(rx, ry) * k;
    pt(c[0] + rr, c[1]); pt(c[0] - rr, c[1]); pt(c[0], c[1] + rr); pt(c[0], c[1] - rr);
  };

  this.translate = function (txv, tyv) {
    var m = self.matrix;
    self.matrix = [m[0], m[1], m[2], m[3], m[0] * txv + m[2] * tyv + m[4], m[1] * txv + m[3] * tyv + m[5]];
  };
  this.rotate = function (a) {
    var m = self.matrix, c = Math.cos(a), s = Math.sin(a);
    self.matrix = [m[0] * c + m[2] * s, m[1] * c + m[3] * s, -m[0] * s + m[2] * c, -m[1] * s + m[3] * c, m[4], m[5]];
  };
  this.scale = function (sx, sy) {
    var m = self.matrix;
    self.matrix = [m[0] * sx, m[1] * sx, m[2] * sy, m[3] * sy, m[4], m[5]];
  };

  this.save = function () {
    self.stateStack.push({ m: self.matrix.slice(), x: self.x, y: self.y });
  };
  this.restore = function () {
    var st = self.stateStack.pop();
    self.matrix = st.m.slice();
    self.x = st.x; self.y = st.y;
  };
  this.stateStack = [];

  this.beginPath = function () {};
  this.stroke = function () {
    if (self.minX < -0.5 || self.minY < -0.5 || self.maxX > 1000.5 || self.maxY > 1000.5) {
      ops.push('ESCAPES CANVAS: ' + self.minX.toFixed(2) + ',' + self.minY.toFixed(2) +
        ' .. ' + self.maxX.toFixed(2) + ',' + self.maxY.toFixed(2));
    }
    self.minX = Infinity; self.minY = Infinity; self.maxX = -Infinity; self.maxY = -Infinity;
  };
  this.closePath = function () { self.x = self.cx; self.y = self.cy; };
  this.fillRect = function () {};
  this.rect = function () {};
  this.bezierCurveTo = function () { throw new Error('bezierCurveTo not supported in trace'); };
  this.clearRect = function () {};
  this.fill = function () {};

  this.lineWidth = 1;
  this.strokeStyle = '';
  this.fillStyle = '';
  this.lineCap = '';
  this.lineJoin = '';
}

var key = process.argv[2];
var keys = key ? [key] : Object.keys(DESIGNS);

var problems = 0;
keys.forEach(function (k) {
  var d = DESIGNS[k];
  [1, 2, 3].forEach(function (level) {
    var ops = [];
    var ctx = new MockCtx(ops);
    try {
      var P = new Painter(ctx, 1000, 0.004, makeRng(20241208));
      d.draw(P, level);
    } catch (e) {
      ops.push('EXCEPTION: ' + e.message);
    }
    if (ops.length) {
      problems++;
      console.log('--- ' + k + ' L' + level + ' ---');
      ops.forEach(function (o) { console.log('   ' + o); });
    }
  });
});

console.log(problems === 0 ? 'No shapes escape the 0..1 canvas.' : problems + ' problem design/levels listed above.');
process.exit(problems ? 1 : 0);
