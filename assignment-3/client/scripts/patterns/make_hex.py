# Herati (the edgy version: serrated leaves round a lozenge) and the hexagon grid from the masthead, together.
# Writes herati-edge.svg (a seamless tile), hex-herati-dark.svg (sign-in panel) and hex-herati.svg (404 page).
import math, os, re, random
g = {}
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "gen.py")).read(), g)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/patterns")
INK, MAD = "#2b2327", "#9E2B25"

def unit():
    leaf, path, circle, rosette = g['leaf'], g['path'], g['circle'], g['rosette']
    q = leaf((44, -6), (6, -34), (40, -40), 7, 0.35, 8, 1) + path("M34,0 L0,-22", INK, 1.1) + circle(34, 0, 3, MAD, 1) + circle(0, -22, 3, MAD, 1)
    u = "".join(f'<g transform="scale({sx},{sy})">{q}</g>' for sx, sy in [(1, 1), (-1, 1), (1, -1), (-1, -1)])
    return u + rosette(0, 0, 12, 8, INK)

TW, TH = 120, 116          # one repeat of the lattice
def tile_body():
    u = unit(); out = ""
    for j in range(-1, 4):
        for i in range(-1, 3):
            x, y = i * TW + (TW / 2 if j % 2 else 0), j * TH / 2
            if -70 < x < TW + 70 and -60 < y < TH + 60:
                out += f'<g transform="translate({x},{y})">{u}</g>'
    return out

def rdp(pts, eps):
    if len(pts) < 3: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True; st = [(0, len(pts) - 1)]
    while st:
        a, b = st.pop(); ax, ay = pts[a]; bx, by = pts[b]; dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy)
        best, bi = 0, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            d = abs(dy * (px - ax) - dx * (py - ay)) / L if L > 1e-6 else math.hypot(px - ax, py - ay)
            if d > best: best, bi = d, i
        if best > eps: keep[bi] = True; st += [(a, bi), (bi, b)]
    return [q for q, k in zip(pts, keep) if k]
def simp(m):
    d = m.group(1)
    if re.search(r'[QCAqca]', d): return m.group(0)
    nums = re.findall(r'-?\d+\.?\d*', d); pts = [(float(nums[i]), float(nums[i + 1])) for i in range(0, len(nums) - 1, 2)]
    out = "M" + " ".join(f"{x:.1f},{y:.1f}" for x, y in rdp(pts, 0.15)) + (" Z" if d.rstrip().endswith("Z") else "")
    return f'd="{out}"'
def tidy(s):
    s = re.sub(r'(?<=\s)d="([^"]*)"', simp, s)
    return re.sub(r'(\d+\.\d)\d+', r'\1', s)
def recolor(s, ink, mad): return s.replace(INK, ink).replace(MAD, mad)
def save(name, svg):
    open(f"{OUT}/{name}.svg", "w").write(tidy(svg)); print(name, len(svg) // 1024, "KB")

body = tile_body()
save("herati-edge", f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {TW} {TH}">{body}</svg>')

R = 34; W = R * math.sqrt(3)   # pointy-top hexagons, same size as the masthead banner
def hexpts(cx, cy, r=R):
    return " ".join(f"{cx + r*math.cos(math.radians(60*k - 90)):.1f},{cy + r*math.sin(math.radians(60*k - 90)):.1f}" for k in range(6))
OFF = [0, 0]
def centre(col, row): return (OFF[0] + col * W + (W / 2 if row % 2 else 0), OFF[1] + row * 1.5 * R)

def hex_art(width, height, cells, filled, line, pattern_ink, pattern_mad, accents, grid_opacity, fade=None, scale=0.62, empty=(), off=(0, 0)):
    OFF[0], OFF[1] = off
    pat = recolor(body, pattern_ink, pattern_mad)
    defs = f'<pattern id="h" width="{TW}" height="{TH}" patternUnits="userSpaceOnUse" patternTransform="scale({scale})">{pat}</pattern>'
    grid = ""
    for row in range(-1, int(height / (1.5 * R)) + 2):
        for col in range(-1, int(width / W) + 2):
            cx, cy = centre(col, row); grid += f'<polygon points="{hexpts(cx, cy)}"/>'
    inside = ""
    for (col, row) in cells:
        cx, cy = centre(col, row)
        inside += f'<polygon points="{hexpts(cx, cy, R - 1)}" fill="url(#h)"/>'
    for (col, row), colour in zip(filled, accents):
        cx, cy = centre(col, row)
        inside += f'<polygon points="{hexpts(cx, cy, R - 1)}" fill="{colour}"/>'
    outline = "".join(f'<polygon points="{hexpts(*centre(c, r))}"/>' for c, r in list(cells) + list(filled) + list(empty))
    mask = ""
    if not grid_opacity: grid = ""
    if fade:
        defs += f'<linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="{fade[0]}" stop-color="#000"/><stop offset="{fade[1]}" stop-color="#fff"/></linearGradient><mask id="m"><rect width="{width}" height="{height}" fill="url(#f)"/></mask>'
        mask = ' mask="url(#m)"'
    top = ""
    if fade:   # fade the whole band in from the top edge too, so it has no hard line
        defs += f'<linearGradient id="v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset=".45" stop-color="#fff"/></linearGradient><mask id="t"><rect width="{width}" height="{height}" fill="url(#v)"/></mask>'
        top = ' mask="url(#t)"'
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" preserveAspectRatio="xMaxYMax slice"><defs>{defs}</defs><g{top}>'
            f'<g fill="none" stroke="{line}" stroke-opacity="{grid_opacity}" stroke-width="1">{grid}</g>'
            f'<g{mask}>{inside}<g fill="none" stroke="{line}" stroke-opacity="{min(1, grid_opacity * 3) or 0.55}" stroke-width="1.2">{outline}</g></g></g></svg>')

# Sign-in panel: a band along the bottom, dark. Herati fills a cluster of cells that thins out towards
# the top left, and three cells are solid colour like the masthead banner
rnd = random.Random(7)
Wd, Hd = 640, 300
cells, solid = [], [(8, 4), (5, 3), (9, 2)]
for row in range(0, 7):
    for col in range(0, 12):
        cx, cy = centre(col, row)
        d = math.hypot((Wd - cx) / Wd, (Hd - cy) / Hd * 0.6)
        if (col, row) not in solid and rnd.random() < 1.05 - d * 1.15:
            cells.append((col, row))
save("hex-herati-dark", hex_art(Wd, Hd, cells, solid, "#d8cfcc", "#e9e1dd", "#ff8a4c", ["#ff5a00", "#b73409", "#1e5468"], 0.14, fade=(0.05, 0.55), scale=0.8))

# 404: a small cluster on paper. Five cells of Herati, one orange, one left empty
herati_cells = [(2, 0), (0, 1), (1, 1), (2, 1), (1, 2)]
save("hex-herati", hex_art(int(W * 3.5 + 4), int(R * 5 + 4), herati_cells, [(2, 2)], INK, INK, MAD, ["#ff5a00"], 0.0,
                           scale=0.8, empty=[(1, 0)], off=(W / 2 + 2, R + 2)))
