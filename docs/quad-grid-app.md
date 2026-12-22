# The app so far

Hyperbolic Quads draws the all-quadrilateral grid of the hyperbolic plane (the
`{6,6}` subdivision in [quad-subdivision.md](quad-subdivision.md)) in the
Poincaré disk, with a moving hyperbolic camera and a two-colouring of the
quads.

## What is built

### The grid

`hyperbolic_quads/quads.py` builds the grid per face. One face carries 24
quads: six Type A kites at the face centre, six at each tiling vertex, and
twelve Type B three-right-angle quads along the edges. For a face with
vertices `V_i` and edge midpoints `M_i`:

- `P3_i` = midpoint of `C V_i`, `P1_i` = foot of the perpendicular from `P3_i`
  to `C M_i`, `P4_i` = foot from `P3_i` to the edge.
- Type A at the centre: `C, P1_i, P3_i, P1_(i-1)` (60° at `C`).
- Type A at the vertex: `V_i, P4_i, P3_i, P4_(i-1)` (60° at `V_i`).
- Type B: two per edge, `P1_i, M_i, P4, P3_i`, mirrored about the apothem.

Checked: every quad has the angles and sides of its type to 1e-9, and the 24
quads of one face sum to area `2π`, the area of a `{6,6}` hexagon, so they tile
the face without gaps or overlaps.

The patch served to the page is 4 rings of faces: 871 faces, 20,904 quads,
1.7 MB of JSON (320 KB gzipped). Measured coverage: the hyperbolic ball of
radius 4.06 around the origin is fully covered.

### The colouring

`two_colours` is a breadth-first 2-colouring of the graph of quads sharing an
edge. It exists because every point of the subdivided grid has an even number
of quads around it: 6 at a face centre or a tiling vertex, 4 at a midpoint, a
foot, or a `P3`. On the 4-ring patch: 34,956 shared edges, 0 clashes, every
edge shared by exactly 2 quads.

Colours: Type B light and dark red (`#e8a79c`, `#8f2a22`), Type A light and dark
blue (`#a6c8e0`, `#2c5f86`).

### The view

The camera is a point `a` of the disk plus a zoom factor:

```
m      = (p - a) / (1 - conj(a) p)
screen = centre + zoom * R * (m.x, -m.y)
```

`a` is a real hyperbolic position rather than a window offset, so panning
slides the grid through the view and the picture compresses towards the rim the
way the disk should.

- W/A/S/D slide the grid (the view travels the other way), Q/E zoom out and in,
  Shift faster.
- Drag slides the grid with the pointer, the scroll wheel zooms.
- A camera step is a Möbius translation `a' = (a + δ) / (1 + conj(a) δ)`.
  Pan rate 0.9 of the disk radius a second, zoom 1.8 e-folds a second, zoom
  clamped to 0.4 .. 25.

### Drawing

Per frame: transform each quad's four corners, then

- cull faces by hyperbolic distance from the camera and by projected size
  (below 2px);
- draw each edge as the arc of its geodesic circle (`c·a = (1 + |a|²) / 2` for
  both ends), or a plain line when the chord is under 9px or the circle is
  nearly flat;
- one `Path2D` per colour, four fills, one seam stroke on quads above 6px, then
  a paper-coloured radial fade from 0.76 to 0.93 of the disk radius.

61 fps idle at 1000x760, no console errors. `/favicon.ico` serves the icon.

## What is not built yet

The patch of faces is finite, so panning walks off its edge. For now the
camera is clamped to 0.7 hyperbolic units of travel from the middle of the
patch and the grid fades to paper before the edge, which hides the ragged rim
but makes panning short.

The fix is to grow the grid as you go: generate faces in the browser from a
frontier of boundary faces, adding a ring whenever the camera nears the edge.
The colouring needs no search for that. The flag reflection in `CV` fixes the
Type A quad at `C` setwise, while the reflections in `CM` and `MV` each swap a
quad with a neighbour, so a quad's colour is the ring parity of its face
combined with its place in the 24-quad pattern — a rule, so faces can be added
anywhere, in any order.

Order of work:

1. Port `face_quads` to the browser.
2. Colour by the parity rule and check it against the Python colouring on the
   current patch: 0 clashes, or the same colours up to a global swap.
3. Grow a ring when the camera nears the patch edge; drop the travel clamp and
   the recentring.
4. Check: hold D for a long time, zoom in at the rim, watch the frame rate.

## Running

```bash
hyperbolic-quads     # serves on $HYPERBOLIC_QUADS_PORT, default 8086
```

Routes: `/` the page, `/api/quads` (also `/quads.json`) the patch as JSON, `/favicon.ico`.
