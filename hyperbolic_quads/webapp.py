"""Serve the interactive grid of quads."""

import os
from math import atanh
from pathlib import Path

from flask import Flask, Response, jsonify, render_template
from werkzeug.serving import run_simple

from .quads import grid
from .tiling import regular_face

WEB = Path(__file__).parent / "web"
DEFAULT_PORT = 8086
RINGS = 4

app = Flask(
    __name__, template_folder=str(WEB / "templates"), static_folder=str(WEB / "static")
)


@app.after_request
def secure(response: Response) -> Response:
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers.setdefault(
        "Content-Security-Policy",
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
        "object-src 'none'; base-uri 'none'; form-action 'self'",
    )
    return response


def face_radius() -> float:
    """The circumradius every {6,6} face has, in hyperbolic distance."""
    return max(abs(vertex) for vertex in regular_face().vertices)


def payload(rings: int = RINGS) -> dict:
    faces = grid(rings)
    quads: list[list[float | int]] = []
    spans: list[list[float | int]] = []
    for face in faces:
        start = len(quads)
        for quad, colour in zip(face.quads, face.colours, strict=True):
            row: list[float | int] = [quad.kind, colour]
            for corner in quad.corners:
                row.append(round(corner.real, 6))
                row.append(round(corner.imag, 6))
            quads.append(row)
        spans.append([start, len(face.quads), round(face.centre.real, 6),
                      round(face.centre.imag, 6)])
    return {
        "rings": rings,
        "circumradius": round(2 * atanh(face_radius()), 6),
        "faces": spans,
        "quads": quads,
    }


_cache: dict[int, dict] = {}


@app.get("/")
def index():
    return render_template("index.html", prefix="/static/")


@app.get("/favicon.ico")
def favicon():
    return app.send_static_file("icon.svg")


@app.get("/api/quads")
@app.get("/quads.json")
def quads():
    if RINGS not in _cache:
        _cache[RINGS] = payload(RINGS)
    return jsonify(_cache[RINGS])


def main() -> None:
    port = int(os.environ.get("HYPERBOLIC_QUADS_PORT", DEFAULT_PORT))
    run_simple("127.0.0.1", port, app, threaded=True)


if __name__ == "__main__":
    main()
