"""The regular {p,q} tiling of the Poincare disk, as a finite patch of faces."""

from cmath import exp
from dataclasses import dataclass
from math import acosh, cos, pi, sin, tanh, tau

from .geometry import Point, Polygon, along, reflection


def point_key(point: Point) -> tuple[float, float]:
    """Match numerically coincident points in a shallow disk patch."""
    return round(point.real, 9), round(point.imag, 9)


@dataclass(frozen=True)
class Face:
    center: Point
    vertices: Polygon

    def edge_midpoints(self) -> tuple[Point, ...]:
        n = len(self.vertices)
        return tuple(
            along(self.vertices[i], self.vertices[(i + 1) % n], 0.5) for i in range(n)
        )


def regular_face(p: int = 6, q: int = 6) -> Face:
    """The face at the origin, one vertex on the positive imaginary axis."""
    if p < 3 or q < 3 or (p - 2) * (q - 2) <= 4:
        raise ValueError("p and q must define a regular hyperbolic tiling")
    # Right triangle with angles pi/p at C, pi/q at V, pi/2 at M.
    c, v = pi / p, pi / q
    circumradius = acosh(cos(c) * cos(v) / (sin(c) * sin(v)))
    radius = tanh(circumradius / 2)
    vertices = tuple(radius * exp(1j * (pi / 2 - tau * i / p)) for i in range(p))
    return Face(0j, vertices)


def patch(p: int = 6, q: int = 6, rings: int = 4) -> list[Face]:
    """Enumerate faces by edge adjacency, retaining the first local frame."""
    if rings < 0:
        raise ValueError("rings must be nonnegative")
    faces = [regular_face(p, q)]
    seen = {point_key(faces[0].center)}
    previous = faces
    for _ in range(rings):
        following: list[Face] = []
        for face in previous:
            for i, a in enumerate(face.vertices):
                reflect = reflection(a, face.vertices[(i + 1) % len(face.vertices)])
                neighbor = reflect(face.center)
                key = point_key(neighbor)
                if key in seen:
                    continue
                seen.add(key)
                following.append(Face(neighbor, tuple(map(reflect, face.vertices))))
        faces.extend(following)
        previous = following
    return faces
