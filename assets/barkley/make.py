"""Barkley v4: illustrated beagle, head turned slightly to his right (he looks left, into the layout),
cel shading (base, shadow, highlight per material, light from top left), body language through the paws,
optional motion (SMIL) for the design page. In the app the same named parts are animated with Reanimated.

API: POSES, lean(name, animated=False, uid=''), portrait(name, animated=False, uid=''), head_crop(name).
lean: viewBox -30 -10 260 180, the surface edge is y = 150.
"""
import os
import sys

C = {
    'fur': '#D18B48', 'furSh': '#AF6A31', 'furHi': '#E6AA6A',
    'ear': '#7B4526', 'earSh': '#5C3119', 'earHi': '#955A32',
    'white': '#FFF9F0', 'whiteSh': '#EADDC8',
    'ink': '#1E1915', 'iris': '#4B2C17', 'line': '#3A281C', 'brow': '#9E5C29',
    'tongue': '#EE8590', 'tongueSh': '#D56873',
    'collar': '#6E9BFF', 'collarSh': '#527FE6', 'stitch': '#B5CBFF',
    'metal': '#E4DFD4', 'metalSh': '#BDB6A8',
}
EDGE = 150
FX = -8          # the face is shifted to the left: the head is turned
EYE_FAR = (70, 64, 7.9, 10.0)    # cx, cy, rx, ry (viewer's left, further away, narrower)
EYE_NEAR = (111, 64, 9.4, 10.9)  # viewer's right, closer


def anim_rotate(vals, cx, cy, dur, begin='0s'):
    v = ';'.join(f'{a} {cx} {cy}' for a in vals)
    return f'<animateTransform attributeName="transform" type="rotate" values="{v}" dur="{dur}" begin="{begin}" repeatCount="indefinite" calcMode="spline" keySplines="{";".join(["0.45 0 0.55 1"] * (len(vals) - 1))}"/>'


def anim_translate(vals, dur, begin='0s', additive=False):
    v = ';'.join(vals)
    add = ' additive="sum"' if additive else ''
    return f'<animateTransform attributeName="transform" type="translate" values="{v}" dur="{dur}" begin="{begin}" repeatCount="indefinite"{add} calcMode="spline" keySplines="{";".join(["0.45 0 0.55 1"] * (len(vals) - 1))}"/>'


# ---------------- body ----------------
def body():
    sh = 'M36 162 C38 142 52 128 70 125 L76 162 Z'
    out = f'<path d="{sh}" fill="{C["fur"]}"/><g transform="translate(200 0) scale(-1 1)"><path d="{sh}" fill="{C["furSh"]}"/></g>'
    out += f'<path d="M68 112 L132 112 L140 162 L60 162 Z" fill="{C["fur"]}"/>'
    out += f'<path d="M120 116 L132 112 L140 162 L126 162 Z" fill="{C["furSh"]}"/>'
    out += f'<path d="M82 162 C82 144 90 134 100 134 C110 134 118 144 118 162 Z" fill="{C["white"]}"/>'
    out += f'<path d="M108 136 C114 140 118 150 118 162 L110 162 C110 152 110 142 108 136 Z" fill="{C["whiteSh"]}"/>'
    out += f'<path d="M66 116 C80 130 120 130 134 116 L134 123 C120 137 80 137 66 123 Z" fill="{C["furSh"]}"/>'
    return out


def collar():
    band = 'M66 118 Q100 139 134 118 L135 131 Q100 154 65 131 Z'
    low = 'M65 127 Q100 150 135 127 L135 131 Q100 154 65 131 Z'
    return (f'<path d="{band}" fill="{C["collar"]}"/><path d="{low}" fill="{C["collarSh"]}"/>'
            f'<path d="M70 122.5 Q100 142 130 122.5" fill="none" stroke="{C["stitch"]}" stroke-width="1.5" stroke-dasharray="3 3" stroke-linecap="round"/>'
            f'<circle cx="100" cy="141.5" r="3.2" fill="none" stroke="{C["metalSh"]}" stroke-width="2"/>'
            f'<circle cx="100" cy="151" r="8.5" fill="{C["metal"]}"/>'
            f'<path d="M91.5 151 a8.5 8.5 0 0 0 17 0 Z" fill="{C["metalSh"]}" opacity=".45"/>'
            f'<g fill="{C["metalSh"]}"><ellipse cx="100" cy="153" rx="2.6" ry="2.1"/><circle cx="96.6" cy="149.6" r="1.1"/>'
            f'<circle cx="99" cy="148.2" r="1.1"/><circle cx="101.6" cy="148.2" r="1.1"/><circle cx="103.6" cy="149.8" r="1.1"/></g>')


def paw(cx, cy, rot=0, scale=1):
    return (f'<g transform="translate({cx} {cy}) rotate({rot}) scale({scale})">'
            f'<ellipse cx="0" cy="0" rx="19" ry="12.5" fill="{C["white"]}"/>'
            f'<path d="M-18.5 2.5 C-15 9.5 -7 13 0 13 C7 13 15 9.5 18.5 2.5 C16 8.5 8 11.5 0 11.5 C-8 11.5 -16 8.5 -18.5 2.5 Z" fill="{C["whiteSh"]}"/>'
            f'<path d="M-7.5 4.5 L-8 10 M0 5.5 L0 11.5 M7.5 4.5 L8 10" stroke="{C["whiteSh"]}" stroke-width="2.4" stroke-linecap="round"/></g>')


def raised_leg(x0, y0, x1, y1, rot, wave=False, animated=False):
    leg = (f'<path d="M{x0} {y0} C{x0 - 2} {(y0 + y1) / 2 + 8} {x1 + 4} {(y0 + y1) / 2} {x1} {y1 + 6}" '
           f'stroke="{C["fur"]}" stroke-width="19" stroke-linecap="round" fill="none"/>'
           f'<path d="M{x0 + 6} {y0} C{x0 + 4} {(y0 + y1) / 2 + 8} {x1 + 10} {(y0 + y1) / 2} {x1 + 7} {y1 + 6}" '
           f'stroke="{C["furSh"]}" stroke-width="5" stroke-linecap="round" fill="none" opacity=".7"/>')
    inner = leg + paw(x1, y1, rot, 0.82)
    if wave and animated:
        return f'<g>{inner}{anim_rotate([0, -12, 6, -10, 0, 0], x0, y0, "2.4s")}</g>'
    return f'<g>{inner}</g>'


def tail(animated=False):
    t = (f'<path d="M166 {EDGE} C170 134 180 122 179 102" stroke="{C["fur"]}" stroke-width="12" stroke-linecap="round" fill="none"/>'
         f'<path d="M172 {EDGE} C175 136 183 124 183 108" stroke="{C["furSh"]}" stroke-width="4" stroke-linecap="round" fill="none"/>'
         f'<circle cx="179" cy="100" r="8" fill="{C["white"]}"/>')
    lines = f'<path d="M191 92 C196 100 196 110 191 118 M199 86 C206 97 206 113 199 124" stroke="{C["ink"]}" stroke-width="3" stroke-linecap="round" fill="none" opacity=".3"/>'
    if animated:
        return f'<g>{t}{anim_rotate([-14, 12, -14], 168, EDGE, "0.42s")}</g>'
    return t + lines


# ---------------- head ----------------
def ear(near, angle, animated=False, sway=3, begin='0s'):
    base = 'M66 40 C44 36 27 58 25 88 C23 117 34 141 51 145 C63 148 71 137 72 118 C73 98 73 70 75 50 Z'
    sh = 'M71 52 C67 74 65 104 66 130 C61 112 59 80 65 58 Z'
    hi = 'M60 42 C45 45 35 61 32 84 C39 66 48 53 63 46 Z'
    tip = 'M33 128 C38 140 46 145 53 145 C46 141 40 134 37 124 Z'
    shape = (f'<path d="{base}" fill="{C["ear"]}"/><path d="{sh}" fill="{C["earSh"]}"/>'
             f'<path d="{hi}" fill="{C["earHi"]}"/><path d="{tip}" fill="{C["earSh"]}"/>')
    anim = anim_rotate([angle, angle + sway, angle], 69, 46, '3.4s', begin) if animated else ''
    rot = f'<g transform="rotate({angle} 69 46)">{anim}{shape}</g>' if not animated else f'<g transform="rotate({angle} 69 46)">{anim}{shape}</g>'
    if near:   # viewer's right: mirrored, a bit larger
        return f'<g transform="translate(206 0) scale(-1.04 1.04) translate(0 -2)">{rot}</g>'
    return f'<g transform="translate(14 2) scale(.86 .97)">{rot}</g>'  # far ear tucks toward the head


def skull(hackles=False):
    base = ('M96 22 C121 21 139 35 143 57 C146 71 152 87 149 104 C146 124 126 136 98 136 '
            'C71 136 51 124 49 104 C47 88 53 72 56 58 C60 36 74 23 96 22 Z')
    sh = 'M133 38 C143 54 147 72 149 96 C150 118 132 134 104 136 C126 128 140 114 142 96 C144 78 141 56 133 38 Z'
    hi = 'M73 31 C82 25 93 23 102 24 C89 27 79 33 70 45 C69 39 70 34 73 31 Z'
    tuft_l = 'M51 106 C47 108 43 110 41 113 C45 114 49 113 52 112 C49 115 47 118 46 122 C50 121 54 118 57 115 Z'
    tuft_r = 'M147 104 C152 106 156 109 158 112 C154 113 150 112 147 111 C150 114 152 118 153 122 C149 121 145 118 142 115 Z'
    cowlick = (f'<path d="M86 25 C83 15 89 9 94 11 C91 14 90 19 92 24 Z" fill="{C["fur"]}"/>'
               f'<path d="M92 24 C92 14 100 10 104 14 C100 15 98 19 98 24 Z" fill="{C["furHi"]}"/>')
    out = f'<path d="{tuft_l}" fill="{C["fur"]}"/><path d="{tuft_r}" fill="{C["furSh"]}"/>'
    if hackles:
        out += f'<path d="M64 36 L60 22 L70 31 L72 15 L80 28 L86 12 L90 26 Z" fill="{C["furSh"]}"/>'
    out += cowlick + f'<path d="{base}" fill="{C["fur"]}"/><path d="{sh}" fill="{C["furSh"]}"/><path d="{hi}" fill="{C["furHi"]}"/>'
    return out


def face_white():
    x = FX
    blaze = f'M{95 + x} 26 C{98 + x} 24.5 {102 + x} 24.5 {105 + x} 26 C{107 + x} 44 {110 + x} 60 {116 + x} 80 L{86 + x} 80 C{91 + x} 60 {93 + x} 44 {95 + x} 26 Z'
    blaze_sh = f'M{103 + x} 30 C{105 + x} 46 {108 + x} 62 {113 + x} 78 L{107 + x} 78 C{106 + x} 62 {104 + x} 46 {103 + x} 30 Z'
    m = -9
    muzzle = (f'M{66 + m} 100 C{66 + m} 84 {82 + m} 76 {101 + m} 76 C{120 + m} 76 {135 + m} 84 {135 + m} 100 '
              f'C{135 + m} 116 {127 + m} 128 {113 + m} 130 C{108 + m} 135 {94 + m} 135 {89 + m} 130 C{75 + m} 128 {66 + m} 116 {66 + m} 100 Z')
    muzzle_sh = (f'M{68 + m} 108 C{72 + m} 121 {84 + m} 128 {95 + m} 128 C{98 + m} 131 {102 + m} 131 {105 + m} 128 '
                 f'C{116 + m} 128 {129 + m} 121 {133 + m} 108 C{131 + m} 123 {121 + m} 131 {112 + m} 132 C{107 + m} 136 {95 + m} 136 {90 + m} 132 C{80 + m} 131 {70 + m} 123 {68 + m} 108 Z')
    muzzle_side = f'M{123 + m} 82 C{131 + m} 88 {135 + m} 94 {135 + m} 102 C{135 + m} 110 {132 + m} 117 {127 + m} 122 C{130 + m} 114 {131 + m} 106 {129 + m} 98 C{128 + m} 91 {126 + m} 86 {123 + m} 82 Z'
    return (f'<path d="{blaze}" fill="{C["white"]}"/><path d="{blaze_sh}" fill="{C["whiteSh"]}"/>'
            f'<path d="{muzzle}" fill="{C["white"]}"/><path d="{muzzle_sh}" fill="{C["whiteSh"]}"/><path d="{muzzle_side}" fill="{C["whiteSh"]}"/>')


def nose(lift=0, animated=False):
    n = (f'<path d="M74 87 C74 79.5 104 79.5 104 87 C104 95.5 95.5 101 89 101 C82.5 101 74 95.5 74 87 Z" fill="{C["ink"]}"/>'
         f'<path d="M79.5 84 C83 82 89 81.4 94 82.4 C89 83.6 84 85 80.5 87.2 C79.4 86.4 79 85 79.5 84 Z" fill="#fff" opacity=".55"/>'
         f'<ellipse cx="83.5" cy="92.5" rx="2.4" ry="1.6" fill="#000" opacity=".5"/><ellipse cx="94.5" cy="92.5" rx="2.6" ry="1.7" fill="#000" opacity=".5"/>')
    anim = anim_translate(['0 0', '0 -1.6', '0 0', '0 -1.2', '0 0'], '0.7s', additive=True) if animated else ''
    return f'<g transform="translate(0 {-lift})">{n}{anim}</g>' if not animated else f'<g transform="translate(0 {-lift})"><g>{anim}{n}</g></g>'


# ---------------- eyes ----------------
def one_eye(geom, kind, gaze=(0, 0), uid='', animated=False, side='l'):
    cx, cy, rx, ry = geom
    k = C['line']
    gx, gy = gaze
    if kind in ('happy', 'closed'):
        y = cy + (3 if kind == 'happy' else -1)
        d = f'M{cx - rx - 1} {y} Q{cx} {y - 12 if kind == "happy" else y + 8} {cx + rx + 1} {y}'
        return f'<path d="{d}" stroke="{k}" stroke-width="4.3" stroke-linecap="round" fill="none"/>'
    scale = {'wide': 1.13}.get(kind, 1)
    rx2, ry2 = rx * scale, ry * scale
    iris = (6.2 if kind == 'wide' else 7.0) * rx / 9.2
    pupil = (3.4 if kind == 'wide' else 4.3) * rx / 9.2
    icx, icy = cx + 1.2 + gx, cy + 2 + gy
    out = (f'<ellipse cx="{cx}" cy="{cy}" rx="{rx2:.1f}" ry="{ry2:.1f}" fill="#fff"/>'
           f'<circle cx="{icx:.1f}" cy="{icy:.1f}" r="{iris:.1f}" fill="{C["iris"]}"/>'
           f'<circle cx="{icx:.1f}" cy="{icy:.1f}" r="{pupil:.1f}" fill="{C["ink"]}"/>'
           f'<circle cx="{icx + 2.6:.1f}" cy="{icy - 3.4:.1f}" r="{2.6 * rx / 9.2:.1f}" fill="#fff"/>'
           f'<circle cx="{icx - 2.8:.1f}" cy="{icy + 3.2:.1f}" r="1.1" fill="#fff"/>'
           f'<path d="M{cx - rx - 0.5:.1f} {cy - 4} C{cx - rx + 2.5:.1f} {cy - ry - 2.5:.1f} {cx + rx - 2.5:.1f} {cy - ry - 2.5:.1f} {cx + rx + 0.5:.1f} {cy - 4} '
           f'C{cx + rx - 4:.1f} {cy - 7.5} {cx - rx + 4:.1f} {cy - 7.5} {cx - rx - 0.5:.1f} {cy - 4} Z" fill="{C["furSh"]}"/>')
    if kind == 'half':
        out += (f'<path d="M{cx - rx - 2:.1f} {cy - ry - 3:.1f} L{cx + rx + 2:.1f} {cy - ry - 3:.1f} L{cx + rx + 2:.1f} {cy - 1.5} '
                f'C{cx + rx - 4:.1f} {cy - 4} {cx - rx + 4:.1f} {cy - 4} {cx - rx - 2:.1f} {cy - 1.5} Z" fill="{C["fur"]}"/>'
                f'<path d="M{cx - rx + 0.5:.1f} {cy - 1.8} C{cx - rx + 5:.1f} {cy - 3.9} {cx + rx - 5:.1f} {cy - 3.9} {cx + rx - 0.5:.1f} {cy - 1.8}" stroke="{k}" stroke-width="2.4" stroke-linecap="round" fill="none"/>')
    if kind == 'angry':
        inner_x = cx + rx + 2 if side == 'l' else cx - rx - 2
        outer_x = cx - rx - 2 if side == 'l' else cx + rx + 2
        out += (f'<path d="M{outer_x:.1f} {cy - ry - 4:.1f} L{inner_x:.1f} {cy - ry - 4:.1f} L{inner_x:.1f} {cy + 1:.1f} L{outer_x:.1f} {cy - 7:.1f} Z" fill="{C["fur"]}"/>'
                f'<path d="M{outer_x + (1.5 if side == "l" else -1.5):.1f} {cy - 6.6:.1f} L{inner_x - (1.5 if side == "l" else -1.5):.1f} {cy + 0.6:.1f}" stroke="{k}" stroke-width="2.4" stroke-linecap="round"/>')
    if animated and kind in ('open', 'wide'):
        cid = f'eye{side}{uid}'
        out = (f'<clipPath id="{cid}"><ellipse cx="{cx}" cy="{cy}" rx="{rx2 + 0.6:.1f}" ry="{ry2 + 0.6:.1f}"/></clipPath>' + out +
               f'<rect x="{cx - rx2 - 1:.1f}" y="{cy - ry2 - 1:.1f}" width="{2 * rx2 + 2:.1f}" height="0" fill="{C["fur"]}" clip-path="url(#{cid})">'
               f'<animate attributeName="height" values="0;0;{2 * ry2 + 2:.1f};0" keyTimes="0;0.93;0.965;1" dur="4.6s" repeatCount="indefinite"/></rect>')
    return out


def eyes(kind, gaze, uid, animated):
    far_kind = 'half' if kind == 'skeptic' else kind
    near_kind = 'half' if kind == 'skeptic' else kind
    return (one_eye(EYE_FAR, far_kind, gaze, uid, animated, 'l') + one_eye(EYE_NEAR, near_kind, gaze, uid, animated, 'r'))


def brows(kind):
    b, k = C['brow'], C['line']
    fx, nx = EYE_FAR[0], EYE_NEAR[0]

    def s(color, d, w=5.4):
        return f'<path d="{d}" stroke="{color}" stroke-width="{w}" stroke-linecap="round" fill="none"/>'
    if kind == 'soft':
        return s(b, f'M{fx - 7} 46.5 Q{fx} 42.5 {fx + 7} 45') + s(b, f'M{nx - 8} 45 Q{nx} 42 {nx + 8} 46.5')
    if kind == 'raised':
        return s(b, f'M{fx - 8} 42 Q{fx} 35 {fx + 8} 41') + s(b, f'M{nx - 8} 41 Q{nx} 35 {nx + 9} 42')
    if kind == 'angry':
        return s(k, f'M{fx - 9} 42 L{fx + 9} 51') + s(k, f'M{nx + 10} 42 L{nx - 9} 51')
    if kind == 'worried':
        return s(b, f'M{fx - 8} 47 L{fx + 7} 40.5') + s(b, f'M{nx + 8} 47 L{nx - 7} 40.5')
    if kind == 'skeptic':
        return s(k, f'M{fx - 8} 40 Q{fx} 32.5 {fx + 8} 39', 5) + s(k, f'M{nx - 8} 50 L{nx + 9} 48.5', 5)
    return ''


def mouth(kind):
    k, t, ts = C['line'], C['tongue'], C['tongueSh']
    x = -11
    smile = f'M{100 + x} 101 L{100 + x} 108 M{86.5 + x} 108 C{90.5 + x} 115.5 {96.5 + x} 115 {100 + x} 108 C{103.5 + x} 115 {109.5 + x} 115.5 {113.5 + x} 108'
    st = f'stroke="{k}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none"'
    if kind == 'tongue':
        return (f'<path d="M{93.5 + x} 111.5 C{93.5 + x} 127 {106.5 + x} 127 {106.5 + x} 111.5 Z" fill="{t}"/>'
                f'<path d="M{100 + x} 113.5 L{100 + x} 121" stroke="{ts}" stroke-width="1.8" stroke-linecap="round"/>'
                f'<path d="{smile}" {st}/>')
    if kind == 'smile':
        return f'<path d="{smile}" {st}/>'
    if kind == 'flat':
        return f'<path d="M{100 + x} 101 L{100 + x} 108 M{88 + x} 113.5 C{94 + x} 112.8 {103 + x} 111.4 {111 + x} 109.2" {st}/>'
    if kind == 'o':
        return f'<path d="M{100 + x} 101 L{100 + x} 106" {st}/><ellipse cx="{100 + x}" cy="112.5" rx="4.8" ry="4.4" fill="{C["ink"]}"/>'
    if kind == 'growl':
        return (f'<path d="M{100 + x} 101 L{100 + x} 105" {st}/>'
                f'<path d="M{82 + x} 111.5 Q{100 + x} 102 {118 + x} 111.5 Q{100 + x} 125 {82 + x} 111.5 Z" fill="{C["ink"]}"/>'
                f'<path d="M{86.8 + x} 109.6 L{90 + x} 114.6 L{93.4 + x} 107.6 L{96.8 + x} 113.8 L{103.2 + x} 113.8 L{106.6 + x} 107.6 L{110 + x} 114.6 L{113.2 + x} 109.6 Z" fill="#fff"/>'
                f'<path d="M{90 + x} 80.5 Q{100 + x} 76.5 {110 + x} 80.5 M{92.5 + x} 75 Q{100 + x} 72 {107.5 + x} 75" stroke="{C["whiteSh"]}" stroke-width="2.6" stroke-linecap="round" fill="none"/>')
    if kind == 'bark':
        return (f'<path d="M{100 + x} 101 L{100 + x} 104" {st}/>'
                f'<path d="M{88 + x} 111 C{88 + x} 101 {112 + x} 101 {112 + x} 111 C{112 + x} 122 {106 + x} 128 {100 + x} 128 C{94 + x} 128 {88 + x} 122 {88 + x} 111 Z" fill="{C["ink"]}"/>'
                f'<path d="M{92.5 + x} 121.5 Q{100 + x} 114.5 {107.5 + x} 121.5 Q{100 + x} 128 {92.5 + x} 121.5 Z" fill="{t}"/>')
    if kind == 'sleep':
        return f'<path d="M{100 + x} 101 L{100 + x} 107 M{92.5 + x} 110 Q{100 + x} 114.5 {107.5 + x} 110" {st}/>'
    raise ValueError(kind)


def marks(kind, animated=False):
    k = C['ink']
    if kind == 'sniff':
        m = (f'<path d="M66 86 Q59.5 90 66 95 M57.5 82 Q49 90 57.5 98" stroke="{k}" stroke-width="2.8" stroke-linecap="round" fill="none" opacity=".38"/>'
             f'<path d="M112 86 Q118.5 90 112 95 M120.5 82 Q129 90 120.5 98" stroke="{k}" stroke-width="2.8" stroke-linecap="round" fill="none" opacity=".38"/>')
        if animated:
            return f'<g opacity="0">{m}<animate attributeName="opacity" values="0;1;0" dur="1.4s" repeatCount="indefinite"/></g>'
        return m
    if kind == 'bark':
        m = (f'<path d="M136 16 L144 2 M152 26 L166 16 M163 41 L179 37 M58 16 L50 2 M42 26 L28 16 M31 41 L15 37" '
             f'stroke="{k}" stroke-width="3.8" stroke-linecap="round"/>')
        if animated:
            return f'<g>{m}<animate attributeName="opacity" values="1;0.15;1" dur="0.9s" repeatCount="indefinite"/></g>'
        return m
    if kind == 'question':
        return (f'<path d="M160 6 C160 -5 177 -5 177 6 C177 14 168 15 168 23" stroke="{k}" stroke-width="5" stroke-linecap="round" fill="none"/>'
                f'<circle cx="168" cy="33" r="3.3" fill="{k}"/>')
    if kind == 'zz':
        m = (f'<path d="M148 26 L161 26 L148 39 L161 39 M167 6 L178 6 L167 17 L178 17" stroke="{k}" stroke-width="3.8" '
             f'stroke-linecap="round" stroke-linejoin="round" fill="none" opacity=".45"/>')
        if animated:
            return f'<g>{m}{anim_translate(["0 6", "0 -4"], "2.6s")}<animate attributeName="opacity" values="0;1;0" dur="2.6s" repeatCount="indefinite"/></g>'
        return m
    if kind == 'wave':
        return f'<path d="M20 70 C14 78 14 88 20 96 M12 64 C4 76 4 92 12 104" stroke="{k}" stroke-width="3" stroke-linecap="round" fill="none" opacity=".3"/>'
    return ''


# eyes, brows, mouth, far ear, near ear, tilt, nose lift, marks, tail, head dy, gaze, hackles, paws
POSES = {
    'hello':    ('open',   'soft',    'tongue', 3, 3, 0, 0, 'wave', False, 0, (-1.6, 0), False, 'wave'),
    'ready':    ('open',   'soft',    'tongue', 3, 3, 5, 0, '', False, 0, (-1.4, 1.4), False, 'edge'),
    'sniff':    ('closed', 'raised',  'o',      -2, -2, 4, 2, 'sniff', False, 10, (0, 0), False, 'edge'),
    'wag':      ('happy',  'soft',    'tongue', 9, 9, 6, 0, '', True, 0, (0, 0), False, 'edge'),
    'skeptic':  ('skeptic', 'skeptic', 'flat',  0, -6, -5, 0, '', False, -2, (-2.4, 0.6), False, 'chin'),
    'growl':    ('angry',  'angry',   'growl',  22, 22, 0, 0, '', False, 6, (-1, 1), True, 'grip'),
    'alarm':    ('wide',   'raised',  'bark',   32, 32, 0, 0, 'bark', False, -6, (-1, -1), False, 'edge'),
    'confused': ('open',   'worried', 'flat',   2, 26, -12, 0, 'question', False, 0, (0.5, -3.2), False, 'scratch'),
    'sleep':    ('closed', 'none',    'sleep',  16, 16, 4, 0, 'zz', False, 18, (0, 0), False, 'pillow'),
}


def _figure(name, animated, uid):
    e, b, m, el, er, tilt, lift, mk, has_tail, dy, gaze, hackles, pw = POSES[name]
    face = (skull(hackles) + face_white() + nose(lift, animated and name == 'sniff')
            + eyes(e, gaze, uid, animated) + brows(b) + mouth(m))
    ears = ear(False, el, animated, 3, '0s') + ear(True, er, animated, -3, '0.4s')
    head_inner = ears + face
    if animated:
        motion = {
            'alarm': anim_translate(['0 0', '0 -3', '0 0'], '0.45s', additive=True),
            'growl': anim_translate(['0 0', '0.9 0', '-0.9 0', '0 0'], '0.16s', additive=True),
            'sleep': anim_translate(['0 0', '0 1.6', '0 0'], '3.8s', additive=True),
        }.get(name, anim_translate(['0 0', '0 -1.2', '0 0'], '3.2s', additive=True))
        head = f'<g transform="translate(0 {dy - 8}) rotate({tilt} 100 118)"><g>{motion}{head_inner}</g></g>'
    else:
        head = f'<g transform="translate(0 {dy - 8}) rotate({tilt} 100 118)">{head_inner}</g>'
    back = tail(animated) if has_tail else ''
    front = ''
    edge_paws = paw(62, EDGE + 2.5) + paw(138, EDGE + 2.5)
    if pw == 'wave':
        front = raised_leg(58, 160, 30, 92, -28, wave=True, animated=animated)
        edge_paws = paw(138, EDGE + 2.5)
    elif pw == 'chin':
        front = raised_leg(132, 162, 98, 126, -12)
        edge_paws = paw(62, EDGE + 2.5)
    elif pw == 'scratch':
        front = raised_leg(64, 162, 44, 52, 32)
        edge_paws = paw(138, EDGE + 2.5)
    elif pw == 'grip':
        edge_paws = paw(58, EDGE + 3, 0, 1.06) + paw(142, EDGE + 3, 0, 1.06)
    elif pw == 'pillow':
        edge_paws = paw(80, EDGE + 2.5, 6) + paw(120, EDGE + 2.5, -6)
    return back, body() + collar(), head, front, edge_paws, marks(mk, animated)


def lean(name, animated=False, uid=''):
    back, body_, head, front, edge_paws, mk = _figure(name, animated, uid)
    cid = f'edge4-{name}{uid}'
    clip = f'<clipPath id="{cid}"><rect x="-40" y="-30" width="280" height="{EDGE + 30}"/></clipPath>'
    if name == 'sleep':   # head rests on the paws: paws behind the chin
        layers = f'<g clip-path="url(#{cid})">{back}{body_}</g>{edge_paws}<g clip-path="url(#{cid}-h)">{head}</g>'
        clip += f'<clipPath id="{cid}-h"><rect x="-40" y="-30" width="280" height="{EDGE + 44}"/></clipPath>'
    else:
        layers = f'<g clip-path="url(#{cid})">{back}{body_}{head}{front}</g>{edge_paws}'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-30 -10 260 180"><defs>{clip}</defs>{layers}{mk}</svg>'


def portrait(name, animated=False, uid=''):
    back, body_, head, front, edge_paws, mk = _figure(name, animated, uid)
    torso = (f'<path d="M34 200 C34 170 60 150 100 150 C140 150 166 170 166 200 Z" fill="{C["fur"]}"/>'
             f'<g transform="translate(200 0) scale(-1 1)"><path d="M34 200 C34 176 50 160 72 154 L74 200 Z" fill="{C["furSh"]}"/></g>'
             f'<path d="M80 200 C80 174 88 158 100 158 C112 158 120 174 120 200 Z" fill="{C["white"]}"/>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">{back}{torso}{body_}{head}'
            f'<g transform="translate(-18 24)">{mk if "wave" not in mk else ""}</g></svg>')


def head_crop(name):
    return portrait(name).replace('viewBox="0 0 200 200"', 'viewBox="22 6 148 148"', 1)


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for n in POSES:
        open(os.path.join(out, f'barkley-{n}.svg'), 'w', encoding='utf-8').write(lean(n))
        open(os.path.join(out, f'barkley-{n}-portrait.svg'), 'w', encoding='utf-8').write(portrait(n))
    print('ok')
