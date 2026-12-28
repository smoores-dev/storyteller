#!/usr/bin/env python3
"""Writes plain, standards-y EPUBs into Fixture/ and FixtureLong/ for the probe.

Nothing exotic on purpose: chapters are long runs of <p id="pN"> so that Readium
has to paginate them, which is what makes a progression (and a fragment deep in
the chapter) mean something. The long variant is where Readium's fixed 0.2s
"wait for the web view pagination to settle" sleep is most likely to be too
early, because there is far more to lay out.
"""

import pathlib

BASE = pathlib.Path(__file__).parent
CHAPTERS = 5
VARIANTS = [("Fixture", 260, False), ("FixtureLong", 3000, False),
            # Same long chapter, but typeset with a ~450 KB web font, which is
            # what the app does with its bundled faces (fontFamilyDeclarations
            # in EPUBView.initializeNavigator). Text re-lays out when it lands.
            ("FixtureLongFont", 3000, True)]
FONT = pathlib.Path("/Users/smoores/code/storyteller/applications/mobile/assets/fonts/Bookerly.ttf")

LOREM = (
    "The chapter had been going on for some time, and the sentences kept their "
    " patient rhythm while the light along the river changed very slowly."
)

HTML = """<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en">
<head><title>{title}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body><section><h1>{title}</h1>
{body}
</section></body></html>
"""


def main() -> None:
    for name, paragraphs, with_font in VARIANTS:
        write(name, paragraphs, with_font)


def write(name: str, paragraphs: int, with_font: bool) -> None:
    root = BASE / name
    (root / "META-INF").mkdir(parents=True, exist_ok=True)
    (root / "OEBPS").mkdir(parents=True, exist_ok=True)
    (root / "mimetype").write_text("application/epub+zip", encoding="utf-8")

    (root / "META-INF" / "container.xml").write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">\n'
        '  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>\n'
        "</container>\n",
        encoding="utf-8",
    )

    manifest = "\n".join(
        f'    <item id="ch{i}" href="chapter_{i:03d}.xhtml" media-type="application/xhtml+xml"/>'
        for i in range(1, CHAPTERS + 1)
    )
    spine = "\n".join(f'    <itemref idref="ch{i}"/>' for i in range(1, CHAPTERS + 1))
    (root / "OEBPS" / "content.opf").write_text(
        """<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bid" xml:lang="en">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bid">urn:uuid:7e3a1c52-9d51-4f3a-9f4b-probe0000001</dc:identifier>
    <dc:title>Readium Location Echo Probe</dc:title>
    <dc:language>en</dc:language>
    <meta property="dcterms:modified">2026-01-01T00:00:00Z</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="css" href="style.css" media-type="text/css"/>
__MANIFEST__
  </manifest>
  <spine>
__SPINE__
  </spine>
</package>
""".replace("__MANIFEST__", manifest)
        .replace("__SPINE__", spine),
        encoding="utf-8",
    )

    nav_items = "\n".join(
        f'      <li><a href="chapter_{i:03d}.xhtml">Chapter {i}</a></li>'
        for i in range(1, CHAPTERS + 1)
    )
    (root / "OEBPS" / "nav.xhtml").write_text(
        """<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en">
<head><title>Contents</title></head>
<body><nav epub:type="toc"><ol>
__ITEMS__
</ol></nav></body></html>
""".replace("__ITEMS__", nav_items),
        encoding="utf-8",
    )

    css = "body { margin: 0; }\np { margin: 0 0 0.9em; font-size: 1em; line-height: 1.5; }\n"
    if with_font:
        (root / "OEBPS" / "fonts").mkdir(exist_ok=True)
        (root / "OEBPS" / "fonts" / "probe.ttf").write_bytes(FONT.read_bytes())
        css = (
            "@font-face { font-family: 'ProbeFont'; src: url('fonts/probe.ttf') format('truetype');"
            " font-display: block; }\n" + css.replace("body { margin: 0; }", "body { margin: 0; font-family: 'ProbeFont', serif; }")
        )
    (root / "OEBPS" / "style.css").write_text(css, encoding="utf-8")

    for chapter in range(1, CHAPTERS + 1):
        body = "\n".join(
            f'<p id="p{n}">{LOREM} (chapter {chapter}, paragraph {n}.)</p>'
            for n in range(1, paragraphs + 1)
        )
        (root / "OEBPS" / f"chapter_{chapter:03d}.xhtml").write_text(
            HTML.format(title=f"Chapter {chapter}", body=body), encoding="utf-8"
        )

    print(f"wrote {root} ({paragraphs} paragraphs/chapter, font={with_font})")


if __name__ == "__main__":
    main()
