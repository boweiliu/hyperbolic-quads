"""The all-quadrilateral subdivision of the {6,6} tiling.

Every flag of the {6,6} tiling is `(C, M, V)` -- face centre, edge midpoint,
tiling vertex. Placing `P3` at the midpoint of `CV` and dropping perpendiculars
from `P3` to the two flag sides `CM` and `MV` at `P1` and `P4` gives two
quadrilateral shapes per flag:

- Type A, the corner kite `C, P1, P3, P4'`: 60 degrees at `C`, right angles at
  the feet, and `arccos(-1/5)` at `P3`.
- Type B, the three-right-angle quad `P1, M, P4, P3`: right angles at `P1`,
  `M` and `P4`, `arccos(1/5)` at `P3`.

Both types lie inside a single face, so a patch of faces yields the whole
grid. See `docs/quad-subdivision.md`.
"""

from dataclasses import dataclass

from .geometry import Point, along, reflection
from .tiling import Face, patch, point_key

A, B = 0, 1


def foot(point: Point, a: Point, b: Point) -> Point:
    """The foot of the perpendicular from `point` to the geodesic `a`-`b`."""
    return along(point, reflection(a, b)(point), 0.5)


@dataclass(frozen=True)
class Quad:
    kind: int
    corners: tuple[Point, Point, Point, Point]

    def edges(self) -> tuple[tuple[Point, Point], ...]:
        n = len(self.corners)
        return tuple((self.corners[i], self.corners[(i + 1) % n]) for i in range(n))


def face_quads(face: Face) -> list[Quad]:
    """The quads that cover one face: n at the centre, n at the vertices, 2n down the sides."""
    centre, vertices, midpoints = face.center, face.vertices, face.edge_midpoints()
    n = len(vertices)
    # `radii[i]` sits on the radius to vertex i, between the edges i-1 and i.
    radii = [along(centre, vertex, 0.5) for vertex in vertices]
    # One foot per edge on the apothem `C-M`, shared by the two flags at that edge.
    on_apothem = [foot(radii[i], centre, midpoints[i]) for i in range(n)]
    # Two feet per edge, one on each half of the edge, from the flag at that end.
    on_edge_near = [foot(radii[i], midpoints[i], vertices[i]) for i in range(n)]
    on_edge_far = [
        foot(radii[(i + 1) % n], midpoints[i], vertices[(i + 1) % n]) for i in range(n)
    ]

    quads: list[Quad] = []
    for i in range(n):
        j = (i + 1) % n
        quads.append(Quad(B, (on_apothem[i], midpoints[i], on_edge_near[i], radii[i])))
        quads.append(Quad(B, (on_apothem[i], midpoints[i], on_edge_far[i], radii[j])))
    for i in range(n):
        quads.append(Quad(A, (centre, on_apothem[i], radii[i], on_apothem[i - 1])))
        quads.append(
            Quad(A, (vertices[i], on_edge_near[i], radii[i], on_edge_far[i - 1]))
        )
    return quads


def two_colours(quads: list[Quad]) -> list[int]:
    """Breadth-first 2-colouring of the quad grid, so touching quads differ."""
    edges: dict[tuple[tuple[float, float], tuple[float, float]], list[int]] = {}
    for index, quad in enumerate(quads):
        for a, b in quad.edges():
            ka, kb = point_key(a), point_key(b)
            key = (ka, kb) if ka <= kb else (kb, ka)
            edges.setdefault(key, []).append(index)

    neighbours: list[list[int]] = [[] for _ in quads]
    for sharing in edges.values():
        for index in sharing:
            neighbours[index].extend(other for other in sharing if other != index)

    colours = [-1] * len(quads)
    order = sorted(range(len(quads)), key=lambda index: -len(neighbours[index]))
    for start in order:
        if colours[start] >= 0:
            continue
        colours[start] = 0
        queue = [start]
        while queue:
            index = queue.pop()
            for other in neighbours[index]:
                if colours[other] < 0:
                    colours[other] = 1 - colours[index]
                    queue.append(other)
    return colours


@dataclass(frozen=True)
class FaceGrid:
    """One face's quads, with the colour each quad takes in the global grid."""

    centre: Point
    quads: tuple[Quad, ...]
    colours: tuple[int, ...]


def grid(rings: int = 4, p: int = 6, q: int = 6) -> list[FaceGrid]:
    faces = patch(p, q, rings)
    quads = [quad for face in faces for quad in face_quads(face)]
    colours = two_colours(quads)
    per_face = 4 * p
    step = 3 * per_face
    return [
        FaceGrid(
            face.center,
            tuple(quads[index * step : (index + 1) * step]),
            tuple(colours[index * step : (index + 1) * step]),
        )
        for index, face in enumerate(faces)
    ]
