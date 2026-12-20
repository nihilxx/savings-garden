// QuietMoneyClub · 2027 Savings Bingo — illustrations.
// Custom motifs (sprout, seedling, bloom, seed jar, garden, watering can) drawn with the
// handdrawing-skill engine (handdrawn.js) in the same pressure-tapered ink style as its
// built-in marks. Leaves/petals get one flat wash via CSS classes, so themes recolour them.
// Also paints the same SVG paths onto a <canvas> for the share card (Path2D, no tainting).
(function () {
  'use strict';

  var P = Math.PI;
  // fills are markers swapped for CSS classes after rendering
  var LEAF = 'WASH_LEAF', BLOOM = 'WASH_BLOOM', SOFT = 'WASH_SOFT', INK = 'WASH_INK';

  function leaf(x0, y0, x1, y1, bend) {
    // lens-shaped leaf from (x0,y0) to (x1,y1), bend = how fat
    var mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    var dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
    var nx = -dy / l * bend, ny = dx / l * bend;
    return {
      pts: pts_qbez(V(x0, y0), V(mx + nx, my + ny), V(x1, y1), 10).concat(pts_qbez(V(x1, y1), V(mx - nx, my - ny), V(x0, y0), 10).slice(1)),
      closed: true, raw: true, fill: LEAF, w: 0.8,
    };
  }

  function petals(cx, cy, dist, r, n, rot) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var a = rot + i * P * 2 / n;
      out.push({ pts: pts_arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, r, a + 0.9, a + P * 2 - 0.9, 14), closed: true, fill: BLOOM, w: 0.8 });
    }
    return out;
  }

  var M = {};
  M.sprout = [
    { pts: pts_qbez(V(100, 111), V(96, 86), V(101, 58), 14) },
    leaf(99, 84, 71, 66, 11),
    leaf(101, 68, 131, 47, 12),
    { pts: pts_qbez(V(84, 112), V(100, 108), V(117, 112), 8), o: 0.55 },
  ];
  M.seedling = [
    { pts: pts_ell(100, 105, 8.5, 5.5, -0.25, 0, P * 2, 18), closed: true, fill: LEAF, w: 0.8 },
    { pts: pts_qbez(V(100, 99), V(97, 88), V(101, 76), 8) },
    leaf(100, 85, 117, 74, 6),
    leaf(99, 91, 86, 85, 4),
  ];
  M.bloom = [
    { pts: pts_qbez(V(100, 111), V(97, 90), V(100, 66), 14) },
    leaf(99, 94, 76, 82, 9),
  ].concat(petals(100, 50, 12, 9.5, 5, -P / 2), [
    { pts: pts_arc(100, 50, 5, 0, P * 2, 12), closed: true, fill: INK, w: 0.7 },
    { pts: pts_qbez(V(84, 112), V(100, 108), V(117, 112), 8), o: 0.55 },
  ]);
  // glass jar with coin-seeds, a sprout growing out of the top
  M.jar = [
    { pts: pts_ell(100, 44, 27, 5.5, 0, 0, P * 2, 26), closed: true, w: 0.9 },
    { pts: [].concat(pts_qbez(V(73, 45), V(68, 60), V(70, 80), 8), pts_qbez(V(70, 80), V(70, 108), V(86, 110), 8).slice(1), pts_line(86, 110, 114, 110, 6).slice(1), pts_qbez(V(114, 110), V(130, 108), V(130, 80), 8).slice(1), pts_qbez(V(130, 80), V(132, 60), V(127, 45), 8).slice(1)), w: 1 },
    { pts: pts_ell(88, 102, 9, 3.4, 0.05, 0, P * 2, 16), closed: true, fill: BLOOM, w: 0.7 },
    { pts: pts_ell(108, 103, 9, 3.4, -0.08, 0, P * 2, 16), closed: true, fill: BLOOM, w: 0.7 },
    { pts: pts_ell(98, 95, 9, 3.4, 0.1, 0, P * 2, 16), closed: true, fill: BLOOM, w: 0.7 },
    { pts: pts_ell(117, 95, 7, 2.8, -0.1, 0, P * 2, 14), closed: true, fill: BLOOM, w: 0.7 },
    { pts: pts_qbez(V(99, 92), V(95, 55), V(101, 20), 18) },
    leaf(99, 50, 76, 32, 10),
    leaf(100, 32, 124, 14, 10),
    { pts: pts_qbez(V(122, 60), V(124, 72), V(121, 84), 6), o: 0.35, w: 0.8 },
  ];
  // a little row of garden: three stems, two blooms, sun
  M.garden = [
    { pts: pts_qbez(V(30, 112), V(100, 106), V(172, 112), 20), o: 0.55 },
    { pts: pts_qbez(V(62, 110), V(58, 86), V(62, 62), 12) },
  ].concat(petals(62, 50, 10, 8, 5, -P / 2), [
    { pts: pts_arc(62, 50, 4, 0, P * 2, 10), closed: true, fill: INK, w: 0.7 },
    leaf(61, 90, 44, 80, 7),
    { pts: pts_qbez(V(100, 110), V(103, 90), V(99, 74), 10) },
    leaf(100, 92, 120, 80, 8),
    leaf(99, 80, 84, 66, 7),
    { pts: pts_qbez(V(138, 110), V(134, 80), V(140, 52), 12) },
  ], petals(140, 40, 10, 8, 5, -P / 2 + 0.3), [
    { pts: pts_arc(140, 40, 4, 0, P * 2, 10), closed: true, fill: INK, w: 0.7 },
    leaf(137, 84, 156, 72, 7),
    { pts: pts_arc(100, 30, 9, 0, P * 2, 16), closed: true, fill: BLOOM, w: 0.8, o: 0.8 },
  ], [0, 1, 2, 3, 4, 5].map(function (k) {
    var a = -P + k * P / 5 + 0.0;
    return { pts: pts_line(100 + Math.cos(a) * 14, 30 + Math.sin(a) * 14, 100 + Math.cos(a) * 20, 30 + Math.sin(a) * 20, 3), o: 0.7, w: 0.7 };
  }));
  // watering can (settings footer)
  M.can = [
    { pts: [].concat(pts_qbez(V(72, 62), V(70, 84), V(71, 105), 8), pts_line(71, 105, 121, 105, 6).slice(1), pts_qbez(V(121, 105), V(122, 84), V(119, 62), 8).slice(1), pts_qbez(V(119, 62), V(96, 57), V(72, 62), 8).slice(1)), closed: true, raw: true, fill: SOFT, w: 0.9 },
    { pts: pts_qbez(V(80, 60), V(96, 34), V(112, 59), 12) },
    { pts: pts_qbez(V(120, 96), V(138, 86), V(150, 64), 10) },
    { pts: pts_ell(153, 60, 6.5, 3.4, -0.8, 0, P * 2, 14), closed: true, w: 0.8 },
    { pts: pts_line(161, 66, 165, 74, 3), o: 0.5, w: 0.6 },
    { pts: pts_line(166, 60, 173, 65, 3), o: 0.5, w: 0.6 },
    { pts: pts_qbez(V(84, 112), V(118, 109), V(150, 112), 10), o: 0.4, w: 0.7 },
  ];

  var SEEDS = { sprout: 4111, seedling: 5233, bloom: 6421, jar: 7019, garden: 8087, can: 9151 };
  var BOX = { sprout: '64 40 74 76', seedling: '80 68 42 44', bloom: '62 24 76 92', jar: '56 6 92 110', garden: '24 12 156 104', can: '62 26 118 92' };

  function inner(id, seed, width) {
    var strokes = M[id];
    if (!strokes) return '';
    var prev = { rough: OPTS.rough, width: OPTS.width, pressure: OPTS.pressure };
    HanddrawnSVG.opts({ rough: 1.2, width: width || 3.2, pressure: 100 });
    var html = renderInner({ id: id, strokes: strokes }, seed);
    HanddrawnSVG.opts(prev);
    return html
      .replace(/fill="WASH_LEAF"/g, 'class="w-leaf"')
      .replace(/fill="WASH_BLOOM"/g, 'class="w-bloom"')
      .replace(/fill="WASH_SOFT"/g, 'class="w-soft"')
      .replace(/fill="WASH_INK"/g, 'class="w-ink"');
  }

  // id: motif name or a built-in doodle id from handdrawn.js
  function svg(id, opts) {
    opts = opts || {};
    var seed = (SEEDS[id] || 3000) + (opts.variant || 0) * 131;
    var body, vb;
    if (M[id]) { body = inner(id, seed, opts.width); vb = opts.vb || BOX[id]; }
    else {
      var d = DOODLES.find(function (x) { return x.id === id; });
      if (!d) return '';
      var prev = { rough: OPTS.rough, width: OPTS.width };
      HanddrawnSVG.opts({ rough: 1.2, width: opts.width || 3.2 });
      body = renderInner(d, d.seed + (opts.variant || 0) * 37);
      HanddrawnSVG.opts(prev);
      vb = opts.vb || '0 0 200 120';
    }
    return '<svg class="art art-' + id + (opts.cls ? ' ' + opts.cls : '') + '" viewBox="' + vb + '" aria-hidden="true" focusable="false" overflow="visible" xmlns="http://www.w3.org/2000/svg">' + body + '</svg>';
  }

  // Paint an svg() string onto a canvas box. colors: {ink, leaf, bloom, soft, inkDot}
  function paint(ctx, svgString, x, y, w, h, colors) {
    var doc = new DOMParser().parseFromString(svgString, 'image/svg+xml');
    var root = doc.documentElement;
    var vb = (root.getAttribute('viewBox') || '0 0 200 120').split(/[\s,]+/).map(Number);
    var s = Math.min(w / vb[2], h / vb[3]);
    var ox = x + (w - vb[2] * s) / 2 - vb[0] * s, oy = y + (h - vb[3] * s) / 2 - vb[1] * s;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(s, s);
    var paths = root.getElementsByTagName('path');
    for (var k = 0; k < paths.length; k++) {
      var el = paths[k];
      var d = el.getAttribute('d'); if (!d) continue;
      var p2 = new Path2D(d);
      ctx.globalAlpha = Number(el.getAttribute('opacity') || 1);
      var cls = el.getAttribute('class') || '';
      var fill = el.getAttribute('fill');
      var stroke = el.getAttribute('stroke');
      if (cls) {
        var c = cls.indexOf('w-leaf') >= 0 ? colors.leaf : cls.indexOf('w-bloom') >= 0 ? colors.bloom : cls.indexOf('w-ink') >= 0 ? colors.inkDot : colors.soft;
        ctx.globalAlpha = Number(el.getAttribute('opacity') || 1) * (cls.indexOf('w-leaf') >= 0 ? colors.leafAlpha || 1 : 1);
        ctx.fillStyle = c; ctx.fill(p2);
      } else if (fill && fill !== 'none') {
        ctx.fillStyle = fill === 'currentColor' ? colors.ink : fill; ctx.fill(p2);
      }
      if (stroke && stroke !== 'none') {
        ctx.strokeStyle = stroke === 'currentColor' ? colors.ink : stroke;
        ctx.lineWidth = Number(el.getAttribute('stroke-width') || 2);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.stroke(p2);
      }
    }
    ctx.restore();
  }

  // A gently wobbling hand-drawn line, deterministic per seed. Returns an SVG path "d".
  function wobblyLine(width, y, seed, amp) {
    var rng = mulberry32(seed || 7);
    var ph1 = rng() * 6.28, ph2 = rng() * 6.28, a = amp === undefined ? 1 : amp;
    var pts = [];
    var n = Math.max(6, Math.round(width / 14));
    for (var i = 0; i <= n; i++) {
      var x = 3 + (width - 6) * i / n;
      pts.push({ x: x, y: y + a * (1.1 * Math.sin(x / 41 + ph1) + 0.6 * Math.sin(x / 15 + ph2)) + (rng() - 0.5) * 0.4 * a });
    }
    return smoothD(pts);
  }

  window.QMCArt = { svg: svg, paint: paint, wobblyLine: wobblyLine, motifs: Object.keys(M) };
})();
