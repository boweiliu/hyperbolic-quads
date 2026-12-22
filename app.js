// Draw the all-quadrilateral grid in the Poincare disk, with a hyperbolic camera.
//
// The camera is a point `a` of the disk: a world point `p` lands at
// `m = (p - a) / (1 - conj(a) p)`, which puts `a` at the middle of the screen and
// keeps the boundary a circle. Panning moves `a`, so the grid flows through the
// view instead of sliding off a fixed picture; zoom scales the disk.

const canvas = document.getElementById("disk");
const ctx = canvas.getContext("2d");

const PAPER = "#f4f1e8";
// Type A (the corner kite) is the irregular one: light blue / dark blue.
// Type B (the three-right-angle quad) is the more rectangular one: light red / dark red.
const FILL = [
  ["#a6c8e0", "#2c5f86"],
  ["#e8a79c", "#8f2a22"],
];

const MIN_ZOOM = 0.4;
const MAX_ZOOM = 25;
const PAN_RATE = 0.9; // fraction of the disk radius a second
const ZOOM_RATE = 1.8; // e-folds a second
const STRAIGHT_UNDER = 9; // px: shorter chords are drawn as plain lines
// The patch of faces reaches a hyperbolic radius of 4.06 in every direction, so
// the drawing fades out before that: past FADE_END the paper is opaque, which
// keeps the ragged edge of the patch out of sight.
const FADE_START = 0.76;
const FADE_END = 0.93;
const CAMERA_LIMIT = 0.3; // recentre the grid once the camera strays this far
const TRAVEL_LIMIT = 0.7; // hyperbolic distance from the middle of the patch
const SEAM_ABOVE = 6; // px: smaller quads get no seam line

const view = { x: 0, y: 0, zoom: 1 };
const patch = { x: 0, y: 0 }; // where the patch of faces is centred, in the same frame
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
    const travel = PAN_RATE * radius * dt * fast;
    slideCamera(right * travel, down * travel);
  }
  return true;
}

// Slide the grid across the screen by (dx, dy) pixels (y down) by moving the
// camera the other way: the view travels, the grid flows through it.
function slideCamera(dx, dy) {
  const radius = (Math.min(size.w, size.h) / 2) * 0.94;
  const scale = view.zoom * radius;
  const sx = -dx / scale;
  const sy = dy / scale;
  // The camera centre moves to move_from_origin((sx, sy), a).
  const nx = view.x + sx;
  const ny = view.y + sy;
  const re = 1 + view.x * sx + view.y * sy;
  const im = view.x * sy - view.y * sx;
  const den = re * re + im * im;
  const cx = (nx * re + ny * im) / den;
  const cy = (ny * re - nx * im) / den;
  // The patch of faces only reaches so far: stop travelling once the far end
  // of the view would run off its edge.
  const dxc = patch.x - cx;
  const dyc = patch.y - cy;
  const r0 = 1 - (cx * patch.x + cy * patch.y);
  const r1 = cx * patch.y - cy * patch.x;
  const reach = Math.hypot(dxc * r0 - dyc * r1, dxc * r1 + dyc * r0) / (r0 * r0 + r1 * r1);
  if (2 * Math.atanh(Math.min(1, reach)) > TRAVEL_LIMIT || reach >= 1) return;
  view.x = cx;
  view.y = cy;
  if (Math.hypot(view.x, view.y) > CAMERA_LIMIT) recentre();
}

// Bringing the camera back to the middle of the disk would change the view, so
// move the grid the other way: the same isometry on every corner leaves the
// picture identical and keeps the patch of faces centred on what you see.
function recentre() {
  recentrePoints(grid.quads, 2);
  recentrePoints(grid.faces, 2);
  const px = patch.x;
  const py = patch.y;
  const r0 = 1 - (view.x * px + view.y * py);
  const r1 = view.x * py - view.y * px;
  const d = r0 * r0 + r1 * r1;
  patch.x = ((px - view.x) * r0 - (py - view.y) * r1) / d;
  patch.y = ((py - view.y) * r0 + (px - view.x) * r1) / d;
  view.x = 0;
  view.y = 0;
}

function recentrePoints(rows, at) {
  const ax = view.x;
  const ay = view.y;
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    const last = row.length === 0 ? 0 : row.length;
    for (let j = at; j < last; j += 2) {
      if (row[j + 1] === undefined) break;
      const px = row[j];
      const py = row[j + 1];
      const qx = px - ax;
      const qy = py - ay;
      const r0 = 1 - (ax * px + ay * py);
      const r1 = ax * py - ay * px;
      const d = r0 * r0 + r1 * r1;
      row[j] = (qx * r0 - qy * r1) / d;
      row[j + 1] = (qx * r1 + qy * r0) / d;
    }
  }
}

// --- drawing ----------------------------------------------------------------

// The middle of the geodesic between two disk points, in disk coordinates.
function geodesicMid(ax0, ay0, bx0, by0) {
  const dx = bx0 - ax0;
  const dy = by0 - ay0;
  const r0 = 1 - (ax0 * bx0 + ay0 * by0);
  const r1 = ax0 * by0 - ay0 * bx0;
  const d = r0 * r0 + r1 * r1;
  const tx = (dx * r0 - dy * r1) / d;
  const ty = (dx * r1 + dy * r0) / d;
  const len = Math.hypot(tx, ty);
  if (len === 0) return [ax0, ay0];
  const step = Math.tanh(0.5 * Math.atanh(len)) / len;
  const nx = tx * step;
  const ny = ty * step;
  // Back out of the move-to-origin frame.
  const u0 = 1 + (ax0 * nx + ay0 * ny);
  const u1 = ax0 * ny - ay0 * nx;
  const u = u0 * u0 + u1 * u1;
  return [(ax0 + nx) * u0 + (ay0 + ny) * u1, (ay0 + ny) * u0 - (ax0 + nx) * u1].map(
    (value) => value / u,
  );
}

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
  if (rr > 40) {
    // Nearly straight: the sagitta over the chord is well under a pixel.
    path.lineTo(s1x, s1y);
    return;
  }
  const scx = cx + scale * ccx;
  const scy = cy - scale * ccy;
  const t0 = Math.atan2(s0y - scy, s0x - scx);
  const t1 = Math.atan2(s1y - scy, s1x - scx);
  let spread = t1 - t0;
  while (spread <= -Math.PI) spread += 2 * Math.PI;
  while (spread > Math.PI) spread -= 2 * Math.PI;
  // Of the two arcs between the ends, the geodesic is the one holding the
  // middle of the geodesic itself.
  const [mx, my] = geodesicMid(m0x, m0y, m1x, m1y);
  let toward = Math.atan2(cy - scale * my - scy, cx + scale * mx - scx) - t0;
  while (toward <= -Math.PI) toward += 2 * Math.PI;
  while (toward > Math.PI) toward -= 2 * Math.PI;
  const inside =
    spread > 0 ? toward > 0 && toward < spread : toward < 0 && toward > spread;
  const used = inside ? spread : spread > 0 ? spread - 2 * Math.PI : spread + 2 * Math.PI;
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

  const viewDepth = 2 * Math.atanh(FADE_END);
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
      if (maxX - minX > SEAM_ABOVE || maxY - minY > SEAM_ABOVE) {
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

  // Distance fades the grid into the paper, so nothing ends at a hard edge.
  const fog = ctx.createRadialGradient(
    cx,
    cy,
    scale * FADE_START,
    cx,
    cy,
    scale * FADE_END,
  );
  fog.addColorStop(0, "rgba(244, 241, 232, 0)");
  fog.addColorStop(1, "rgba(244, 241, 232, 1)");
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, width, height);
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
  slideCamera(event.clientX - lastPointer.x, event.clientY - lastPointer.y);
  lastPointer = { x: event.clientX, y: event.clientY };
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
  const response = await fetch("quads.json");
  grid = await response.json();
  resize();
  new ResizeObserver(resize).observe(canvas);
  requestAnimationFrame((now) => {
    last = now;
    step(now);
  });
}

start();
