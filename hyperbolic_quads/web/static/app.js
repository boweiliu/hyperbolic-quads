// Draw the all-quadrilateral grid in the Poincare disk, with a hyperbolic camera.
//
// The camera is a point `a` of the disk: a world point `p` lands at
// `m = (p - a) / (1 - conj(a) p)`, which puts `a` at the middle of the screen and
// keeps the boundary a circle. Panning moves `a`, so the grid flows through the
// view instead of sliding off a fixed picture; zoom scales the disk.

const canvas = document.getElementById("disk");
const ctx = canvas.getContext("2d");

const PAPER = "#f4f1e8";
const BOUNDARY = "rgba(22, 46, 54, 0.45)";
// Type A (the corner kite) is the irregular one: blue / green.
// Type B (the three-right-angle quad) is the more rectangular one: red / yellow.
const FILL = [
  ["#5d87ad", "#85a97c"],
  ["#cd5c4f", "#e5c15e"],
];

const MIN_ZOOM = 0.4;
const MAX_ZOOM = 25;
const PAN_RATE = 0.9; // fraction of the disk radius a second
const ZOOM_RATE = 1.8; // e-folds a second
const STRAIGHT_UNDER = 9; // px: shorter chords are drawn as plain lines

const view = { x: 0, y: 0, zoom: 1 };
const size = { w: 0, h: 0, dpr: 1 };
const keys = new Set();

let grid = null;
let needsRedraw = true;

function resize() {
  size.dpr = Math.min(window.devicePixelRatio || 1, 2);
  size.w = canvas.clientWidth;
  size.h = canvas.clientHeight;
  canvas.width = Math.round(size.w * size.dpr);
  canvas.height = Math.round(size.h * size.dpr);
  needsRedraw = true;
}

// --- the camera -------------------------------------------------------------

function applyKeys(dt) {
  let right = 0; // how far the grid should slide across the screen, in px
  let down = 0;
  let zoomStep = 0;
  if (keys.has("a")) right += 1;
  if (keys.has("d")) right -= 1;
  if (keys.has("w")) down += 1;
  if (keys.has("s")) down -= 1;
  if (keys.has("q")) zoomStep -= 1;
  if (keys.has("e")) zoomStep += 1;
  if (!right && !down && !zoomStep) return false;

  const fast = keys.has("shift") ? 2.4 : 1;
  const radius = (Math.min(size.w, size.h) / 2) * 0.94;
  const scale = view.zoom * radius;

  if (zoomStep) {
    view.zoom = Math.min(
      MAX_ZOOM,
      Math.max(MIN_ZOOM, view.zoom * Math.exp(zoomStep * ZOOM_RATE * dt * fast)),
    );
  }
  if (right || down) {
    const travel = (PAN_RATE * radius * dt * fast) / scale;
    const dx = right * travel;
    const dy = -down * travel;
    // Move the camera centre to move_from_origin(delta, a).
    const nx = view.x + dx;
    const ny = view.y + dy;
    const re = 1 + view.x * dx + view.y * dy;
    const im = view.x * dy - view.y * dx;
    const den = re * re + im * im;
    view.x = (nx * re + ny * im) / den;
    view.y = (ny * re - nx * im) / den;
    const radiusNow = Math.hypot(view.x, view.y);
    if (radiusNow > 0.985) {
      view.x *= 0.985 / radiusNow;
      view.y *= 0.985 / radiusNow;
    }
  }
  return true;
}

// --- drawing ----------------------------------------------------------------

function edge(path, m0x, m0y, m1x, m1y, s0x, s0y, s1x, s1y, scale, cx, cy) {
  if (Math.hypot(s1x - s0x, s1y - s0y) < STRAIGHT_UNDER) {
    path.lineTo(s1x, s1y);
    return;
  }
  const cross = m0x * m1y - m0y * m1x;
  if (Math.abs(cross) < 1e-9) {
    path.lineTo(s1x, s1y);
    return;
  }
  // The geodesic through two disk points lies on the circle orthogonal to the
  // boundary: centre c with c.a = (1 + |a|^2) / 2 and the same for b.
  const da = (1 + m0x * m0x + m0y * m0y) / 2;
  const db = (1 + m1x * m1x + m1y * m1y) / 2;
  const ux = m0x * db - m1x * da;
  const uy = m0y * db - m1y * da;
  const ccx = -uy / cross;
  const ccy = ux / cross;
  const rr = Math.sqrt(ccx * ccx + ccy * ccy - 1);
  const sr = scale * rr;
  if (!Number.isFinite(sr) || sr <= 0) {
    path.lineTo(s1x, s1y);
    return;
  }
  const scx = cx + scale * ccx;
  const scy = cy - scale * ccy;
  const t0 = Math.atan2(s0y - scy, s0x - scx);
  const t1 = Math.atan2(s1y - scy, s1x - scx);
  let sweep = t1 - t0;
  while (sweep <= -Math.PI) sweep += 2 * Math.PI;
  while (sweep > Math.PI) sweep -= 2 * Math.PI;
  // Of the two arcs, keep the one inside the disk: test the short arc's middle.
  const mid = t0 + sweep / 2;
  const mx = (scx + sr * Math.cos(mid) - cx) / scale;
  const my = (cy - (scy + sr * Math.sin(mid))) / scale;
  const other = sweep > 0 ? sweep - 2 * Math.PI : sweep + 2 * Math.PI;
  const used = mx * mx + my * my < 1 ? sweep : other;
  path.arc(scx, scy, sr, t0, t0 + used, used < 0);
}

function outline(path, xs, ys, mxs, mys, scale, cx, cy) {
  path.moveTo(xs[0], ys[0]);
  for (let k = 1; k <= 4; k += 1) {
    const j = k & 3;
    const i = j === 0 ? 3 : j - 1;
    edge(path, mxs[i], mys[i], mxs[j], mys[j], xs[i], ys[i], xs[j], ys[j], scale, cx, cy);
  }
  path.closePath();
}

function render() {
  const { w: width, h: height, dpr } = size;
  if (!grid || width === 0 || height === 0) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, width, height);

  const cx = width / 2;
  const cy = height / 2;
  const radius = (Math.min(width, height) / 2) * 0.94;
  const scale = view.zoom * radius;
  const ax = view.x;
  const ay = view.y;

  const fills = [new Path2D(), new Path2D(), new Path2D(), new Path2D()];
  const seams = new Path2D();
  const xs = new Float64Array(4);
  const ys = new Float64Array(4);
  const mxs = new Float64Array(4);
  const mys = new Float64Array(4);

  const covered = Math.min(
    1,
    Math.hypot(width, height) / 2 / scale,
  );
  const viewDepth = covered < 1 ? 2 * Math.atanh(covered) : Infinity;
  const faceHalf = grid.circumradius;
  const faceRadius = Math.tanh(faceHalf / 2) * 2;

  const quads = grid.quads;
  const faces = grid.faces;
  for (let f = 0; f < faces.length; f += 1) {
    const span = faces[f];
    const fx = span[2];
    const fy = span[3];
    const sx = ax * fx + ay * fy;
    const sy = ax * fy - ay * fx;
    const dr = 1 - sx;
    const di = sy;
    const den = dr * dr + di * di;
    const nx = fx - ax;
    const ny = fy - ay;
    const mx = (nx * dr - ny * di) / den;
    const my = (nx * di + ny * dr) / den;
    const mr = Math.hypot(mx, my);
    // Cull by hyperbolic distance, then by projected size.
    if (mr < 1 && 2 * Math.atanh(mr) - faceHalf > viewDepth) continue;
    const shrink = 1 - mr * mr;
    if (faceRadius * shrink * 0.5 * scale < 2) continue;

    for (let q = span[0]; q < span[0] + span[1]; q += 1) {
      const quad = quads[q];
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (let k = 0; k < 4; k += 1) {
        const wx = quad[2 + k * 2];
        const wy = quad[3 + k * 2];
        const qx = wx - ax;
        const qy = wy - ay;
        const r0 = 1 - (ax * wx + ay * wy);
        const r1 = ax * wy - ay * wx;
        const d = r0 * r0 + r1 * r1;
        mxs[k] = (qx * r0 - qy * r1) / d;
        mys[k] = (qx * r1 + qy * r0) / d;
        xs[k] = cx + scale * mxs[k];
        ys[k] = cy - scale * mys[k];
        if (xs[k] < minX) minX = xs[k];
        if (xs[k] > maxX) maxX = xs[k];
        if (ys[k] < minY) minY = ys[k];
        if (ys[k] > maxY) maxY = ys[k];
      }
      const path = fills[quad[0] * 2 + quad[1]];
      outline(path, xs, ys, mxs, mys, scale, cx, cy);
      if (maxX - minX > 3 || maxY - minY > 3) {
        outline(seams, xs, ys, mxs, mys, scale, cx, cy);
      }
    }
  }

  for (let k = 0; k < 4; k += 1) {
    ctx.fillStyle = FILL[k >> 1][k & 1];
    ctx.fill(fills[k]);
  }

  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 1;
  ctx.stroke(seams);

  const edgeOfDisk = scale;
  ctx.strokeStyle = BOUNDARY;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, edgeOfDisk, 0, Math.PI * 2);
  ctx.stroke();
}

let last = performance.now();

function step(now) {
  const dt = Math.min(0.06, (now - last) / 1000);
  last = now;
  if (applyKeys(dt)) needsRedraw = true;
  if (needsRedraw) {
    needsRedraw = false;
    render();
  }
  requestAnimationFrame(step);
}

// --- input ------------------------------------------------------------------

const PAN = { w: 1, a: 1, s: 1, d: 1 };
const ZOOM = { q: 1, e: 1 };

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (PAN[key] || ZOOM[key] || key === "shift") {
    keys.add(key);
    needsRedraw = true;
    event.preventDefault();
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

window.addEventListener("blur", () => keys.clear());

let dragging = false;
let lastPointer = { x: 0, y: 0 };

canvas.addEventListener("pointerdown", (event) => {
  dragging = true;
  lastPointer = { x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", (event) => {
  if (!dragging) return;
  const radius = (Math.min(size.w, size.h) / 2) * 0.94;
  const scale = view.zoom * radius;
  const dx = (event.clientX - lastPointer.x) / scale;
  const dy = -(event.clientY - lastPointer.y) / scale;
  lastPointer = { x: event.clientX, y: event.clientY };
  const nx = view.x + dx;
  const ny = view.y + dy;
  const re = 1 + view.x * dx + view.y * dy;
  const im = view.x * dy - view.y * dx;
  const den = re * re + im * im;
  view.x = (nx * re + ny * im) / den;
  view.y = (ny * re - nx * im) / den;
  const far = Math.hypot(view.x, view.y);
  if (far > 0.985) {
    view.x *= 0.985 / far;
    view.y *= 0.985 / far;
  }
  needsRedraw = true;
});

canvas.addEventListener("pointerup", () => {
  dragging = false;
});

canvas.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault();
    view.zoom = Math.min(
      MAX_ZOOM,
      Math.max(MIN_ZOOM, view.zoom * Math.exp(-event.deltaY * 0.0016)),
    );
    needsRedraw = true;
  },
  { passive: false },
);

// --- start ------------------------------------------------------------------

async function start() {
  const response = await fetch("/api/quads");
  grid = await response.json();
  resize();
  new ResizeObserver(resize).observe(canvas);
  requestAnimationFrame((now) => {
    last = now;
    step(now);
  });
}

start();
