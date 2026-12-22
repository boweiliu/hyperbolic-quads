# Quad subdivision of `{6,6}`

This note records the flag construction that produces an all-quadrilateral
tiling of `{6,6}`. The sketch is saved in
[`examples/quad-subdivision-sketch.json`](../examples/quad-subdivision-sketch.json)
and can be imported into the app's Sketch page.

## Flag

The fundamental flag has vertices `C` (face center), `M` (edge midpoint), and
`V` (original vertex). Its angles are `π/6` at `C`, `π/2` at `M`, and `π/6`
at `V`; the sides `CM` and `MV` have equal length.

The construction uses three cuts in every flag:

- `M–C`: the apothem from the face center to the edge midpoint.
- `P1–P3`: an altitude from `P3` to side `CM`.
- `P4–P3`: an altitude from `P3` to side `MV`.

## Constructing the points

Let `distance(a, b)` be hyperbolic distance and `reflect(axis; p)` reflection
in the complete geodesic through `a` and `b`.

1. **`P3`: midpoint of `CV`.**
   `P3 = along(C, V, 0.5)`. It lies on the radius side `CV`, at half the
   hyperbolic distance from `C` to `V`.
2. **`P1`: foot of the perpendicular from `P3` to `CM`.**
   Reflect `P3` in line `CM`; the foot is the midpoint of `P3` and its
   reflection: `P1 = along(P3, reflect(CM; P3), 0.5)`.
3. **`P4`: foot of the perpendicular from `P3` to `MV`.**
   `P4 = along(P3, reflect(MV; P3), 0.5)`.

Because the flag is symmetric under the reflection exchanging `C` and `V`
(and fixing `M`), `P3` is fixed by that symmetry and `P4` is the image of
`P1`. Hence the two altitudes have equal length and meet `CM`, `MV` at right
angles.

## Coordinates and measurements

In the Poincaré disk coordinates used by the app:

```text
C  = (0, 0)
M  = (0.2588190451, 0.4482877361)
V  = (0, 0.7071067812)

P1 = (0.1709993566, 0.2961795736)
P3 = (0, 0.4142135624)
P4 = (0.1336725339, 0.5402311141)
```

Exact quantities for the `{6,6}` flag:

- `CM = MV = 1.1462158348`
- `CV = 1.7627471740`
- `C` to `P3` = `V` to `P3` = `0.8813735870`
- `P1–P3 = P3–P4 = asinh(1/2) = 0.4812118251`
- `C–P1 = V–P4 = atanh(√(3/8)) = 0.7127084715`
- `P1–M = P4–M = 0.4335073632`
- `P1P3` is perpendicular to `CM`; `P4P3` is perpendicular to `MV`.
- At `P3`, the angle from `P3–P1` down to `P3–C` is
  `arccos(√(2/5)) = 50.7684795°`.

## The two quadrilateral types

Reflecting the cuts across all three flag sides produces a tiling by
quadrilaterals only. Up to isometry there are two types.

### Type A — corner kite

Vertices, in order, are a face center or original vertex (`C` or `V`), one
altitude foot (`P1` or `P4`), the midpoint `P3`, and the reflected foot on the
other adjacent flag side.

- Angles: `60°`, `90°`, `101.5369590° = arccos(−1/5)`,
  `90°`.
- Side lengths: two sides adjacent to the `60°` corner have length
  `atanh(√(3/8)) = 0.7127084715`; the two sides adjacent to `P3` have
  length `asinh(1/2) = 0.4812118251`.

There are six Type A quads around each original face center and six around
each original vertex. The same shape appears in both places because the
reflection exchanging `C` and `V` is a symmetry of `{6,6}`.

### Type B — three-right-angle quadrilateral

Vertices, in order, are `P1`, `M`, `P4`, and `P3`.

- Angles: `90°` at `P1`, `90°` at `M`, `90°` at `P4`, and
  `78.4630410° = arccos(1/5)` at `P3`.
- Side lengths: `P1–M = P4–M = 0.4335073632`; `P4–P3 = P3–P1 =
  0.4812118251`.

There is one Type B quad per flag. These fill the region between the edge
midpoint `M`, the two altitude feet, and `P3`.

## Why all tiles are quads

Inside one flag, the cuts divide the flag triangle into:

- triangle `C–P1–P3` (half of a Type A quad around `C`),
- triangle `V–P4–P3` (half of a Type A quad around `V`),
- quadrilateral `P1–M–P4–P3` (a Type B quad).

When reflected across the flag side `CV`, the two triangles pair with their
mirrors across `CV` to form complete Type A quads. The `M–C` cut supplies the
apothem edge `P1–M` that separates the center half from the Type B quad, so no
tile needs to cross the apothem.

In the full tiling, the quadrilateral incidences are:

- each face center `C`: six Type A quads at `60°`;
- each original vertex `V`: six Type A quads at `60°`;
- each edge midpoint `M`: four Type B quads at `90°`;
- each midpoint `P3` on a vertex radius: two Type A (`101.5369590°`) and two
  Type B (`78.4630410°`) quads, alternating around the point;
- each altitude foot `P1`/`P4`: four quads meet at right angles.

The angle at `P3` and the Type B angle are supplementary:
`101.5369590° + 78.4630410° = 180°`, and the four angles around each `P3`
sum to `360°`.

Average counts per original `{6,6}` hexagon are twelve Type A and twelve
Type B quads (twenty-four quads total, with one Type A and one Type B per
flag of area).
