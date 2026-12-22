"""Write the page as a static site: no server needed."""

import json
import shutil
import sys
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape

from .webapp import WEB, payload

ASSETS = ("app.css", "app.js", "icon.svg")


def build(out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    env = Environment(
        loader=FileSystemLoader(str(WEB / "templates")),
        autoescape=select_autoescape(["html"]),
    )
    html = env.get_template("index.html").render(prefix="")
    (out / "index.html").write_text(html, encoding="utf-8")
    for name in ASSETS:
        shutil.copyfile(WEB / "static" / name, out / name)
    (out / "quads.json").write_text(
        json.dumps(payload(), separators=(",", ":")), encoding="utf-8"
    )
    (out / ".nojekyll").write_text("", encoding="utf-8")


def main() -> None:
    out = Path(sys.argv[1] if len(sys.argv) > 1 else ".")
    build(out)


if __name__ == "__main__":
    main()
