"""Barkley mark: a shield that is also Barkley's head. Ears form the shield's sides, the blaze runs down the middle."""
import sys

SHIELD = ('M50 12.5 C45 9.5 38 8 30 8 L17 8 C11.5 8 8 11.5 8 17 L8 53 C8 77 27 91.5 50 97.5 '
          'C73 91.5 92 77 92 53 L92 17 C92 11.5 88.5 8 83 8 L70 8 C62 8 55 9.5 50 12.5 Z')
FACE = 'M50 22 C60.5 22 68.5 30 68.5 42 L68.5 61 C68.5 75.5 60.5 85.5 50 88 C39.5 85.5 31.5 75.5 31.5 61 L31.5 42 C31.5 30 39.5 22 50 22 Z'
BLAZE = 'M47.2 23 C48.8 22.4 51.2 22.4 52.8 23 L57.5 58 L42.5 58 Z'
MUZZLE = 'M36.5 68 C36.5 60.5 42.5 57 50 57 C57.5 57 63.5 60.5 63.5 68 C63.5 77 57.5 84 50 85.5 C42.5 84 36.5 77 36.5 68 Z'
NOSE = 'M44 62.5 C44 59.6 56 59.6 56 62.5 C56 66 52.8 68.6 50 68.6 C47.2 68.6 44 66 44 62.5 Z'


def mark(ears, face, white, ink, size=None, eyes=True):
    attrs = f' width="{size}" height="{size}"' if size else ''
    e = (f'<circle cx="40.5" cy="46" r="3.4" fill="{ink}"/><circle cx="59.5" cy="46" r="3.4" fill="{ink}"/>' if eyes else '')
    face_path = f'<path d="{FACE}" fill="{face}"/>' if face else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"{attrs}>'
            f'<path d="{SHIELD}" fill="{ears}"/>{face_path}<path d="{BLAZE}" fill="{white}"/>'
            f'<path d="{MUZZLE}" fill="{white}"/><path d="{NOSE}" fill="{ink}"/>{e}</svg>')


VARIANTS = {
    'brand': dict(ears='#161512', face='#6E9BFF', white='#FFFFFF', ink='#161512'),
    'natural': dict(ears='#6B3F22', face='#D18B48', white='#FFF9F0', ink='#1E1915'),
    'mono': dict(ears='#161512', face='#3A3A36', white='#FFFFFF', ink='#161512'),
    'onblue': dict(ears='#161512', face=None, white='#FFFFFF', ink='#161512'),
}

if __name__ == '__main__':
    sp = sys.argv[1]
    font = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gabarito:wght@600;800&display=swap">'
    b = VARIANTS['brand']
    inv = dict(ears='#6E9BFF', face='#161512', white='#FFFFFF', ink='#161512')
    onblue = dict(ears='#161512', face='#FFFFFF', white='#6E9BFF', ink='#161512')
    sizes = ''.join(f'<div class="t">{mark(**b, size=z)}</div>' for z in (120, 48, 24, 16))
    lock = f'<div class="lock">{mark(**b, size=40)}<span>Barkley</span></div>'
    icons = (f'<div class="ic"><div class="icon" style="background:#161512">{mark(**inv, size=78)}</div><small>A: Schwarz, Schild blau</small></div>'
             f'<div class="ic"><div class="icon" style="background:#6E9BFF">{mark(**onblue, size=78)}</div><small>B: Collar Blue, Gesicht weiß</small></div>'
             f'<div class="ic"><div class="icon" style="background:#F4F3EF;box-shadow:inset 0 0 0 1px #E0DED7">{mark(**b, size=78)}</div><small>C: Papier, Marke</small></div>')
    home = ''.join(f'<div class="icon" style="background:{c}"></div>' for c in ('#AB9FF2', '#1C1C1C', '#FC7227', '#0E0E10'))
    html = (f'<!doctype html><html><head><meta charset="utf-8">{font}<style>body{{margin:0;background:#F4F3EF;font-family:Gabarito;padding:20px;color:#161512}}'
            '.r{display:flex;gap:16px;align-items:center;margin-bottom:18px}'
            '.t{width:140px;height:140px;border-radius:24px;display:grid;place-items:center;background:#ECEAE4}'
            '.lock{height:140px;padding:0 24px;border-radius:24px;display:flex;align-items:center;gap:10px;background:#ECEAE4}.lock span{font:800 34px Gabarito;letter-spacing:-.01em}'
            '.ic{display:grid;gap:6px;justify-items:center}.ic small{font:600 12px Gabarito;color:#77746C}'
            '.icon{width:96px;height:96px;border-radius:24px;display:grid;place-items:center}'
            '.phone{display:flex;gap:14px;padding:18px;background:#2A2A2E;border-radius:24px}</style></head><body>'
            f'<div class="r">{sizes}{lock}</div><div class="r">{icons}</div>'
            f'<div class="r"><div class="phone">{home}{mark(**inv, size=0).replace("<svg", "<div class=icon style=background:#161512><svg width=78 height=78", 1).replace("</svg>", "</svg></div>")}</div><small>Icon A zwischen anderen Krypto-Apps</small></div>'
            '</body></html>')
    open(sp + '/logo.html', 'w', encoding='utf-8').write(html)
    print('ok')
