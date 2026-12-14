"""Erzeugt das App-Symbol (Sprechblase als Sticker) in public/: icon.svg (gerundet) und icon-maskable.svg (randlos, mit Sicherheitszone)."""
from pathlib import Path

Y, D, W = "#ffc629", "#2b2108", "#ffffff"
BLASE = "M96 120 H416 A40 40 0 0 1 456 160 V320 A40 40 0 0 1 416 360 H250 L170 430 L184 360 H96 A40 40 0 0 1 56 320 V160 A40 40 0 0 1 96 120 Z"
# Buchstaben als runde Linien statt Schrift, damit das Symbol überall gleich aussieht
BUCHSTABEN = (
    '<g fill="none" stroke="%s" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" transform="translate(-6 0)">'
    '<path d="M184 196 H132 V284 H184 M132 240 H174"/>'
    '<ellipse cx="258" cy="240" rx="42" ry="44"/><path d="M270 262 L302 294"/>'
    '<path d="M326 196 H398 M362 196 V284"/>'
    '</g>' % Y
)
STICKER = (
    '<g transform="rotate(-7 256 270)">'
    f'<path d="{BLASE}" fill="{D}" opacity=".22" transform="translate(10 14)"/>'
    f'<path d="{BLASE}" fill="{D}" stroke="{W}" stroke-width="26" stroke-linejoin="round"/>'
    f'{BUCHSTABEN}</g>'
)

def datei(rund: bool, skala: float = 1.0) -> str:
    grund = f'<rect width="512" height="512" rx="112" fill="{Y}"/>' if rund else f'<rect width="512" height="512" fill="{Y}"/>'
    inhalt = STICKER if skala == 1 else f'<g transform="translate(256 256) scale({skala}) translate(-256 -256)">{STICKER}</g>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">{grund}{inhalt}</svg>\n'

if __name__ == "__main__":
    pub = Path(__file__).resolve().parent.parent / "public"
    (pub / "icon.svg").write_text(datei(True))
    (pub / "icon-maskable.svg").write_text(datei(False, 0.78))
    (pub / "icon-voll.svg").write_text(datei(False, 0.9))  # Vorlage für PNGs (iOS rundet selbst)
    print("public/icon.svg, icon-maskable.svg, icon-voll.svg")
