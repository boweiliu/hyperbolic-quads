# Hyperbolic Quads

Live at <https://boweiliu.github.io/hyperbolic-quads/>.

An interactive view of the all-quadrilateral grid of the hyperbolic plane: the
`{6,6}` tiling subdivided into its two quad types (see
`docs/quad-subdivision.md`), drawn in the Poincaré disk.

- **W A S D** pan the view (S moves the view down, A moves it left).
- **Q / E** zoom out and in (Shift for faster).
- Drag to pull the grid, scroll to zoom.

Type B quads, the three-right-angle rectangles, are light and dark red; type A
quads, the corner kites, are light and dark blue. Neighbouring quads always differ.

## Running

```bash
hyperbolic-quads          # serves on $HYPERBOLIC_QUADS_PORT, default 8086
```

## Static site

The files at the repo root (`index.html`, `app.css`, `app.js`, `icon.svg`,
`quads.json`) are the page built to run with no server, served by GitHub Pages.
Rebuild them after changing the app:

```bash
hyperbolic-quads-site .   # or: python -m hyperbolic_quads.build_site .
```

## Layout

- `hyperbolic_quads/geometry.py` — hyperbolic constructions in the Poincaré disk
  (Möbius moves, geodesic reflection, midpoint).
- `hyperbolic_quads/tiling.py` — the regular `{p,q}` tiling as a patch of faces.
- `hyperbolic_quads/quads.py` — the quad subdivision of one face and the
  two-colouring of the whole grid.
- `hyperbolic_quads/webapp.py` — the page and `/api/quads`.
- `hyperbolic_quads/web/` — the canvas view and its camera.

## Docs

- `docs/quad-grid-app.md` — the app as built: the grid, the colouring, the
  camera, the drawing, and what is still missing (the grid is a finite patch,
  so panning is clamped until it grows as you go).
- `docs/quad-subdivision.md` — the construction of the two quad types, copied
  from the earlier Hyperbolic Tilings app.
- `examples/quad-subdivision-sketch.json` — the sketch those points came from.
