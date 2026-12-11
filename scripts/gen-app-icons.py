"""The launcher icon, splash mark and notification icon from the Barkley mark (assets/brand/app-icon.svg).

The design is decided in FRONTEND-PLAN.md (Collar Blue, black shield, white face). This only renders it into
the PNG sizes Android wants, with headless Chrome (an SVG drawn on a canvas, nothing to install):
- icon.png 1024 and favicon.png 48: the app icon as designed.
- android-icon-background.png: Collar Blue. android-icon-foreground.png: the mark inside the adaptive safe zone.
- android-icon-monochrome.png and notification-icon.png: one-colour silhouettes (Android only reads the alpha):
  the shield with the face cut out, eyes and nose kept.
- splash-icon.png: the mark alone, shown on Collar Blue.
"""
import base64
import json
import os
import re
import subprocess
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BRAND = os.path.join(ROOT, 'assets', 'brand', 'app-icon.svg')
OUT = os.path.join(ROOT, 'assets', 'images')
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
BLUE = '#6E9BFF'
# An adaptive icon is 108 dp, the launcher shows the middle 72: the mark keeps the share of the visible
# square it has in app-icon.svg (600 of 1024).
ADAPTIVE_MARK = 600 / 1024 * 72 / 108


def parts():
    svg = open(BRAND, encoding='utf-8').read()
    inner = re.search(r'<g transform="[^"]*">(.*)</g>', svg, re.S).group(1)
    paths = re.findall(r'<path d="([^"]+)"', inner)
    eyes = re.findall(r'<circle [^>]*/>', inner)
    return svg, inner, paths, eyes


def mark_svg(inner, box):
    """The coloured mark (viewBox 100) centred in a transparent square of `box` (0..1 of the side)."""
    pad = (1 - box) / 2 * 100
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
            f'<g transform="translate({pad} {pad}) scale({box})">{inner}</g></svg>')


def silhouette_svg(paths, eyes, box):
    shield, face, nose = paths[0], paths[1], paths[4]
    white_eyes = ''.join(re.sub(r'fill="[^"]+"', 'fill="#FFFFFF"', eye) for eye in eyes)
    pad = (1 - box) / 2 * 100
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><mask id="m">'
            f'<rect width="100" height="100" fill="#FFFFFF"/><path d="{face}" fill="#000000"/></mask></defs>'
            f'<g transform="translate({pad} {pad}) scale({box})"><path d="{shield}" fill="#FFFFFF" mask="url(#m)"/>'
            f'<path d="{nose}" fill="#FFFFFF"/>{white_eyes}</g></svg>')


def render(jobs):
    """{file: (svg or colour, size)} → PNG bytes, all in one Chrome run."""
    page = f'''<!doctype html><body><script>
const jobs = {json.dumps(jobs)}, out = {{}}
const load = (svg) => new Promise((ok) => {{ const im = new Image(); im.onload = () => ok(im)
  im.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg))) }})
;(async () => {{
  for (const [file, [what, px]] of Object.entries(jobs)) {{
    const c = document.createElement('canvas'); c.width = c.height = px
    const g = c.getContext('2d')
    if (what.startsWith('#')) {{ g.fillStyle = what; g.fillRect(0, 0, px, px) }}
    else g.drawImage(await load(what), 0, 0, px, px)
    out[file] = c.toDataURL('image/png')
  }}
  document.body.textContent = JSON.stringify(out)
}})()
</script></body>'''
    with tempfile.TemporaryDirectory() as tmp:
        html = os.path.join(tmp, 'icons.html')
        open(html, 'w', encoding='utf-8').write(page)
        dom = subprocess.run([CHROME, '--headless=new', '--virtual-time-budget=5000', '--dump-dom', html],
                             capture_output=True, text=True, check=True).stdout
    return json.loads(re.search(r'<body>(.*)</body>', dom, re.S).group(1).replace('&quot;', '"'))


def main():
    svg, inner, paths, eyes = parts()
    jobs = {
        'icon.png': (svg, 1024),
        'favicon.png': (svg, 48),
        'android-icon-background.png': (BLUE, 512),
        'android-icon-foreground.png': (mark_svg(inner, ADAPTIVE_MARK), 512),
        'android-icon-monochrome.png': (silhouette_svg(paths, eyes, ADAPTIVE_MARK), 512),
        'notification-icon.png': (silhouette_svg(paths, eyes, 0.9), 96),
        'splash-icon.png': (mark_svg(inner, 1), 400),
    }
    for file, url in render(jobs).items():
        open(os.path.join(OUT, file), 'wb').write(base64.b64decode(url.split(',', 1)[1]))
    print(f'{len(jobs)} images in {OUT}')


if __name__ == '__main__':
    main()
