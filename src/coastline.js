/* Pure 2D boundary tracing, corner smoothing, and outward offsetting for flexible cell islands. */

export function signedArea(pts) {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return sum * 0.5;
}

function vKey(x, y) {
  return `${x.toFixed(1)},${y.toFixed(1)}`;
}

function parseCell(c) {
  if (typeof c === 'string') {
    const [x, y] = c.split(',').map(Number);
    return { x, y };
  }
  return { x: c.x, y: c.y };
}

function simplifyCollinear(pts) {
  if (pts.length <= 3) return pts;
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n];
    const b = pts[i];
    const c = pts[(i + 1) % n];
    const cross = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(cross) > 1e-6) out.push(b);
  }
  return out;
}

/**
 * Trace orthogonal unit-square land cells into closed boundary loops.
 * Outer coastline loops have positive signed area; carved lagoon holes have negative area.
 */
export function traceIslandLoops(cells) {
  const occupied = new Set();
  const parsed = [];
  for (const raw of cells || []) {
    const c = parseCell(raw);
    if (!Number.isInteger(c.x) || !Number.isInteger(c.y)) continue;
    const k = `${c.x},${c.y}`;
    if (occupied.has(k)) continue;
    occupied.add(k);
    parsed.push(c);
  }
  if (!parsed.length) return { outer: [], holes: [] };

  const edges = [];
  const outgoing = new Map();
  const addEdge = (ax, ay, bx, by) => {
    const idx = edges.length;
    edges.push({ ax, ay, bx, by, used: false });
    const k = vKey(ax, ay);
    let list = outgoing.get(k);
    if (!list) {
      list = [];
      outgoing.set(k, list);
    }
    list.push(idx);
  };

  for (const { x, y } of parsed) {
    if (!occupied.has(`${x},${y - 1}`)) addEdge(x - 0.5, y - 0.5, x + 0.5, y - 0.5);
    if (!occupied.has(`${x + 1},${y}`)) addEdge(x + 0.5, y - 0.5, x + 0.5, y + 0.5);
    if (!occupied.has(`${x},${y + 1}`)) addEdge(x + 0.5, y + 0.5, x - 0.5, y + 0.5);
    if (!occupied.has(`${x - 1},${y}`)) addEdge(x - 0.5, y + 0.5, x - 0.5, y - 0.5);
  }

  const outer = [];
  const holes = [];

  for (let startIdx = 0; startIdx < edges.length; startIdx++) {
    if (edges[startIdx].used) continue;
    const pts = [];
    let cur = edges[startIdx];
    const startKey = vKey(cur.ax, cur.ay);
    let guard = 0;

    while (cur && !cur.used && guard++ <= edges.length) {
      cur.used = true;
      pts.push([cur.ax, cur.ay]);
      const nextKey = vKey(cur.bx, cur.by);
      if (nextKey === startKey) break;

      const candidates = (outgoing.get(nextKey) || []).filter((i) => !edges[i].used);
      if (!candidates.length) break;

      if (candidates.length === 1) {
        cur = edges[candidates[0]];
      } else {
        // Sharpest right-hand turn separates diagonally touching tiles without figure-8 crossings.
        const ix = cur.bx - cur.ax;
        const iy = cur.by - cur.ay;
        let bestIdx = candidates[0];
        let bestAngle = -Infinity;
        for (const ci of candidates) {
          const e = edges[ci];
          const ox = e.bx - e.ax;
          const oy = e.by - e.ay;
          const cross = ix * oy - iy * ox;
          const dot = ix * ox + iy * oy;
          const angle = Math.atan2(cross, dot);
          if (angle > bestAngle) {
            bestAngle = angle;
            bestIdx = ci;
          }
        }
        cur = edges[bestIdx];
      }
    }

    const simple = simplifyCollinear(pts);
    if (simple.length < 3) continue;
    const area = signedArea(simple);
    if (area > 1e-6) outer.push(simple);
    else if (area < -1e-6) holes.push(simple);
  }

  return { outer, holes };
}

/**
 * Chaikin-smooth a closed loop and offset it along its land-to-water normal.
 * Positive offset expands outer coastlines outward and shrinks lagoon holes inward.
 */
export function smoothAndOffsetLoop(pts, { offset = 0, passes = 2, wobbleAmp = 0.03, seed = 1 } = {}) {
  if (!pts || pts.length < 3) return [];
  let cur = pts.map((p) => [p[0], p[1]]);
  for (let p = 0; p < passes; p++) {
    const next = [];
    const n = cur.length;
    for (let i = 0; i < n; i++) {
      const a = cur[i];
      const b = cur[(i + 1) % n];
      next.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]]);
      next.push([0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
    }
    cur = next;
  }

  const n = cur.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const prev = cur[(i - 1 + n) % n];
    const p = cur[i];
    const next = cur[(i + 1) % n];

    const dx1 = p[0] - prev[0];
    const dy1 = p[1] - prev[1];
    const l1 = Math.hypot(dx1, dy1) || 1;
    const n1x = dy1 / l1;
    const n1y = -dx1 / l1;

    const dx2 = next[0] - p[0];
    const dy2 = next[1] - p[1];
    const l2 = Math.hypot(dx2, dy2) || 1;
    const n2x = dy2 / l2;
    const n2y = -dx2 / l2;

    let nx = n1x + n2x;
    let ny = n1y + n2y;
    const nl = Math.hypot(nx, ny);
    if (nl < 1e-5) {
      nx = n1x;
      ny = n1y;
    } else {
      nx /= nl;
      ny /= nl;
    }

    const dot = n1x * n2x + n1y * n2y;
    const miter = Math.min(1.8, 1 / Math.max(0.55, (1 + dot) * 0.5));
    const wobble = wobbleAmp > 0
      ? Math.sin(i * 1.7 + seed) * wobbleAmp * 0.6 + Math.cos(i * 3.1 - seed * 1.3) * wobbleAmp * 0.4
      : 0;
    const dist = offset * miter + wobble;
    out.push([p[0] + nx * dist, p[1] + ny * dist]);
  }

  if (out.length < 3 || Math.abs(signedArea(out)) <= 0.05) return [];
  return out;
}

export function pointInLoop(pt, loop) {
  const [px, py] = pt;
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [xi, yi] = loop[i];
    const [xj, yj] = loop[j];
    const hit = ((yi > py) !== (yj > py)) && (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-9) + xi);
    if (hit) inside = !inside;
  }
  return inside;
}
