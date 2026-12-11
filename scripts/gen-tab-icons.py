"""The native tab bar draws Android images, not SVG: this renders the dock's icons into PNGs.

Reads the Phosphor paths from src/features/ui/generated/icons.ts (made by gen-ui-assets.py), draws them with
headless Chrome (Path2D on a canvas, nothing to install) and writes assets/images/tabs/tab-<name>[@Nx].png.
Black on transparent: Android tints them with the tab colours. Run again only when an icon changes.
"""
import base64
import json
import os
import re
import subprocess
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICONS = os.path.join(ROOT, 'src', 'features', 'ui', 'generated', 'icons.ts')
OUT = os.path.join(ROOT, 'assets', 'images', 'tabs')
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
NAMES = ['search', 'searchFill', 'wallet', 'walletFill', 'bell']
BASE = 24  # dp, Material's tab icon size
SCALES = {'': 1, '@2x': 2, '@3x': 3, '@4x': 4}


def paths(name, source):
    match = re.search(rf"^  {name}:\s*'(.*?)',$", source, re.M | re.S)
    if not match:
        raise SystemExit(f'icon {name} not found in icons.ts')
    return re.findall(r'd="([^"]+)"', match.group(1))


def main():
    source = open(ICONS, encoding='utf-8').read()
    shapes = {name: paths(name, source) for name in NAMES}
    page = f'''<!doctype html><body><script>
const shapes = {json.dumps(shapes)}, scales = {json.dumps(SCALES)}, out = {{}}
for (const [name, ds] of Object.entries(shapes)) for (const [suffix, k] of Object.entries(scales)) {{
  const px = {BASE} * k, c = document.createElement('canvas')
  c.width = c.height = px
  const g = c.getContext('2d')
  g.scale(px / 256, px / 256)
  for (const d of ds) g.fill(new Path2D(d))
  out[name + suffix] = c.toDataURL('image/png')
}}
document.body.textContent = JSON.stringify(out)
</script></body>'''
    with tempfile.TemporaryDirectory() as tmp:
        html = os.path.join(tmp, 'icons.html')
        open(html, 'w', encoding='utf-8').write(page)
        dom = subprocess.run([CHROME, '--headless=new', '--dump-dom', html], capture_output=True, text=True, check=True).stdout
    images = json.loads(re.search(r'<body>(.*)</body>', dom, re.S).group(1).replace('&quot;', '"'))
    os.makedirs(OUT, exist_ok=True)
    for key, url in images.items():
        name, suffix = re.match(r'([A-Za-z]+)(@\dx)?$', key).groups()
        file = 'tab-' + re.sub(r'([A-Z])', lambda m: '-' + m.group(1).lower(), name) + (suffix or '') + '.png'
        open(os.path.join(OUT, file), 'wb').write(base64.b64decode(url.split(',', 1)[1]))
    print(f'{len(images)} files in {OUT}')


if __name__ == '__main__':
    main()
