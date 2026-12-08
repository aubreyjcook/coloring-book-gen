/* Dev smoke test: runs every design at every complexity level through
   the generator with a mocked 2D context. Any call to an unexpected
   canvas method throws, which catches typos in the engine.

   Run with:  node dev/smoke.js
*/
'use strict';

var path = require('path');
var fs = require('fs');
var vm = require('vm');

global.window = global;

var src = fs.readFileSync(path.join(__dirname, '..', 'js', 'generators.js'), 'utf8');
var sandbox = {
  window: global,
  globalThis: global,
  Math: Math
};
vm.createContext(sandbox);
vm.runInContext(src, sandbox);

/* The engine's IIFE attaches to `window`, which the sandbox maps to
   the Node `global` object. */
var Painter = global.CBG_Painter;
var makeRng = global.CBG_makeRng;
var DESIGNS = global.CBG_DESIGNS;

if (!Painter || !DESIGNS) {
  console.error('Engine exports missing — generators.js failed to load properly.');
  process.exit(1);
}

var ALLOWED = new Set([
  'beginPath', 'moveTo', 'lineTo', 'closePath', 'stroke', 'fill',
  'arc', 'ellipse', 'quadraticCurveTo', 'bezierCurveTo',
  'save', 'restore', 'translate', 'rotate', 'scale',
  'rect', 'clearRect', 'fillRect'
]);

function mockCtx() {
  return new Proxy({}, {
    get: function (target, prop) {
      if (prop === 'canvas') return {};
      if (ALLOWED.has(prop)) return function () {};
      throw new Error('Unexpected canvas method called: ' + String(prop));
    },
    set: function () { return true; }
  });
}

var failures = 0;
var runs = 0;

Object.keys(DESIGNS).forEach(function (key) {
  var d = DESIGNS[key];
  [1, 2, 3].forEach(function (level) {
    [1, 42, 1234567].forEach(function (seed) {
      runs++;
      try {
        var P = new Painter(mockCtx(), 1000, 0.004, makeRng(seed));
        d.draw(P, level);
      } catch (e) {
        failures++;
        console.error('FAIL ' + key + ' L' + level + ' seed=' + seed + ': ' + e.message);
      }
    });
  });
});

console.log('Designs: ' + Object.keys(DESIGNS).length);
console.log('Runs: ' + runs + ' | Failures: ' + failures);
process.exit(failures ? 1 : 0);
