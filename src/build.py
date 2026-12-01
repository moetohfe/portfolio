"""Builds ../index.html from index.template.html, embedding the images in images/ as base64.

usage: python3 src/build.py
"""
import base64, pathlib
HERE = pathlib.Path(__file__).resolve().parent
src = (HERE / "index.template.html").read_text()
def img(name, alt):
    for ext, mime in (("jpg","jpeg"),("jpeg","jpeg"),("png","png"),("webp","webp")):
        p = HERE / "images" / f"{name}.{ext}"
        if p.exists():
            return f'<img src="data:image/{mime};base64,{base64.b64encode(p.read_bytes()).decode()}" alt="{alt}">'
    return None
photo = img("photo", "Portrait of Mohammad Tohfe") or '<div class="ph"><b>MT</b><span>Photo coming soon</span></div>'
robot = img("robot", "The AI computer vision robot Mohammad built on a Raspberry Pi") or '<span>Robot photo coming soon</span>'
nfl = (HERE / "nfl.txt").read_text().strip() if (HERE / "nfl.txt").exists() else \
      "Currently finishing my NFL Hackathon submission. The full write-up goes here when it ships."
pot = [img(f"pothole{i}", alt) or "" for i, alt in ((1, "Pothole Vision model output: a severe pothole outlined in red"),
                                                    (2, "Pothole Vision model output on a wet suburban street"),
                                                    (3, "Pothole Vision model output on a rural road"))]
cir = [img(f"circuit{i}", alt) or "" for i, alt in ((1, "Circuit Academy lab: a lesson step verified as the LED lights"),
                                                    (2, "Exploded 3D view of a circuit with callout labels"),
                                                    (3, "Circuit Academy course page listing the lessons"))]
pt = [img(f"pt{i}", alt) or "" for i, alt in ((1, "Princess Tower at night in Dubai Marina"),
                                              (2, "The ribbed dome and spire at the crown of Princess Tower"),
                                              (3, "Princess Tower seen from Dubai Marina"))]
ptm = img("pt-model", "The live 3D viewer showing the illustrative reconstruction of Princess Tower at golden hour") or ""
si = [img(f"si{i}", alt) or "" for i, alt in ((1, "SmartInvoice AI dashboard showing the one-click control center and invoice totals"), (2, "SmartInvoice AI Executive Analytics with invoiced value over time and a payment status donut chart"), (3, "SmartInvoice AI Live AI Agent chat with quick prompts"))]
src = src.replace("SI_1", si[0]).replace("SI_2", si[1]).replace("SI_3", si[2])
src = src.replace("PTM", ptm).replace("PT_1", pt[0]).replace("PT_2", pt[1]).replace("PT_3", pt[2])
src = src.replace("CIRCUIT_1", cir[0]).replace("CIRCUIT_2", cir[1]).replace("CIRCUIT_3", cir[2])
src = src.replace("POTHOLE_1", pot[0]).replace("POTHOLE_2", pot[1]).replace("POTHOLE_3", pot[2])
out = src.replace("PHOTO_TAG", photo).replace("ROBOT_TAG", robot).replace("NFL_TEXT", nfl)
(HERE.parent / "index.html").write_text(out)
print("built", len(out))
