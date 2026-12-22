"""Finite hyperbolic constructions in the unit Poincaré disk."""

from collections.abc import Callable, Sequence
from math import atanh, sqrt, tanh

type Point = complex
type Polygon = tuple[Point, ...]


def to_klein(point: Point) -> Point:
    return 2 * point / (1 + abs(point) ** 2)


def to_radial(point: Point) -> Point:
    """Keep the bearing and use hyperbolic distance as the projected radius."""
    radius = abs(point)
    if radius == 0:
        return 0j
    return point * (2 * atanh(radius) / radius)


def from_klein(point: Point) -> Point:
    return point / (1 + sqrt(1 - abs(point) ** 2))


def move_to_origin(point: Point, origin: Point) -> Point:
    return (point - origin) / (1 - origin.conjugate() * point)


def move_from_origin(point: Point, origin: Point) -> Point:
    return (point + origin) / (1 + origin.conjugate() * point)


def distance(a: Point, b: Point) -> float:
    return 2 * atanh(abs(move_to_origin(b, a)))


def along(a: Point, b: Point, fraction: float) -> Point:
    """Place a point a fraction of the hyperbolic distance from a to b."""
    direction = move_to_origin(b, a)
    radius = abs(direction)
    if radius == 0:
        return a
    return move_from_origin(direction / radius * tanh(fraction * atanh(radius)), a)


def line_frame(a: Point, b: Point) -> Point:
    direction = move_to_origin(b, a)
    return direction / abs(direction)


def reflection(a: Point, b: Point) -> Callable[[Point], Point]:
    """Return reflection in the complete geodesic through a and b."""
    axis = line_frame(a, b)

    def reflect(point: Point) -> Point:
        local = move_to_origin(point, a) / axis
        return move_from_origin(axis * local.conjugate(), a)

    return reflect


def incenter(triangle: Polygon) -> Point:
    """Intersect the internal angle bisectors of a geodesic triangle."""
    # A vertex's unit hyperboloid vector has positive inner product with
    # its opposite unit mirror normal equal to sinh(altitude). Scale the
    # three vectors so their sum has equal inner product with all mirrors.
    weights = []
    for i, vertex in enumerate(triangle):
        a, b = triangle[i - 1], triangle[i - 2]
        local = move_to_origin(vertex, a) / line_frame(a, b)
        sinh_altitude = 2 * abs(local.imag) / (1 - abs(local) ** 2)
        weights.append(1 / sinh_altitude)
    return weighted_point(triangle, weights)


def weighted_point(points: Sequence[Point], weights: Sequence[float]) -> Point:
    """Blend unit hyperboloid vectors, preserving the blend under isometries."""
    weight_sum = 0.0
    affine_sum = 0j
    for point, weight in zip(points, weights, strict=True):
        radius_squared = abs(point) ** 2
        weight_sum += weight * (1 + radius_squared) / (1 - radius_squared)
        affine_sum += weight * 2 * point / (1 - radius_squared)
    return from_klein(affine_sum / weight_sum)
