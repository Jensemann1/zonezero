"""Echtes Gelände (DGM1 der LGB Brandenburg) in eine ZONE-ZERO-Karte backen.
Aufruf: python3 tools/terrain.py maps/karte.js gelaende.tif ['Namensnennung Gelände']
Fügt der Karte hinzu: hg (Höhenraster), bz (Fuß/Sockel je Gebäude), rz (Kollisionsquader),
verschiebt die begehbaren Häuser (ob) auf ihre Sockelhöhe und legt Bodenplatten darunter.
Höhendaten: © GeoBasis-DE/LGB (2026), dl-de/by-2-0, Daten geändert.
"""
import sys, json, math, base64, re
import numpy as np, rasterio
from pyproj import Transformer

MAP, DGM = sys.argv[1], sys.argv[2]
LAT0, LON0, SX, SZ = 52.78725, 14.0320, 50, -120          # wie tools/build.py
src = open(MAP, encoding='utf-8').read()
head, body = src[:src.index('{')], src[src.index('{'):src.rindex('}') + 1]
J = json.loads(body)
if 'geo' in J: LAT0, LON0, SX, SZ = J['geo']['lat0'], J['geo']['lon0'], J['geo']['sx'], J['geo']['sz']
assert 'hg' not in J, 'Karte hat schon Gelände – bitte von der OSM-Fassung ausgehen'

d = rasterio.open(DGM); Z = d.read(1).astype(np.float64); tr = d.transform
toUTM = Transformer.from_crs(4326, 25833, always_xy=True)
def dgm(e, n):
    c = (e - tr.c) / tr.a - 0.5; r = (n - tr.f) / tr.e - 0.5
    assert 0 <= c.min() and c.max() < Z.shape[1] - 1 and 0 <= r.min() and r.max() < Z.shape[0] - 1, 'ausserhalb DGM'
    c0 = np.floor(c).astype(int); r0 = np.floor(r).astype(int); fc = c - c0; fr = r - r0
    return (Z[r0, c0] * (1 - fc) * (1 - fr) + Z[r0, c0 + 1] * fc * (1 - fr) + Z[r0 + 1, c0] * (1 - fc) * fr + Z[r0 + 1, c0 + 1] * fc * fr)

S, M = 2.0, 100.0
X0, Z0 = -J['hw'] - M, -J['hd'] - M
NX, NZ = int((2 * (J['hw'] + M)) / S) + 1, int((2 * (J['hd'] + M)) / S) + 1
gx, gz = np.meshgrid(X0 + np.arange(NX) * S, Z0 + np.arange(NZ) * S)
lon = LON0 + (gx - SX) / (111320 * math.cos(math.radians(LAT0)))
lat = LAT0 - (gz - SZ) / 110574
e, n = toUTM.transform(lon, lat)
H = dgm(e, n)
BASE = math.floor(H.min())
Hd = np.round((H - BASE) * 10).astype('<i2')                # Dezimeter über BASE
G = Hd.astype(np.float64) / 10

def gh(x, z):
    fx = min(max((x - X0) / S, 0), NX - 1.001); fz = min(max((z - Z0) / S, 0), NZ - 1.001)
    i, j = int(fx), int(fz); u, v = fx - i, fz - j
    return (G[j, i] * (1 - u) + G[j, i + 1] * u) * (1 - v) + (G[j + 1, i] * (1 - u) + G[j + 1, i + 1] * u) * v

def inside(P, x, z):
    c = False
    for k in range(len(P)):
        (x0, z0), (x1, z1) = P[k], P[k - 1]
        if (z0 > z) != (z1 > z) and x < (x1 - x0) * (z - z0) / (z1 - z0) + x0: c = not c
    return c

def lohi(P):
    hs = [gh(x, z) for x, z in P]
    cx = sum(p[0] for p in P) / len(P); cz = sum(p[1] for p in P) / len(P); hs.append(gh(cx, cz))
    return round(min(hs) - 0.3, 2), round(max(hs) + 0.05, 2)

polys, BZ = [], []
for b in J['b']:
    f = b[3:]; P = [(f[i], f[i + 1]) for i in range(0, len(f) - 1, 2)]
    polys.append(P); BZ.append(lohi(P) if len(P) >= 3 else (0, 0))
J['bz'] = BZ
bbox = [(min(p[0] for p in P), min(p[1] for p in P), max(p[0] for p in P), max(p[1] for p in P)) for P in polys]
def owner(x, z, kinds=None):
    for i, P in enumerate(polys):
        if kinds and J['b'][i][2] not in kinds: continue
        x0, z0, x1, z1 = bbox[i]
        if x0 <= x <= x1 and z0 <= z <= z1 and inside(P, x, z): return i
    return None

# Kollisionsquader aus dem Raster
RZ = []
for q in J['rects']:
    i = owner((q[0] + q[2]) / 2, (q[1] + q[3]) / 2)
    lo, hi = BZ[i] if i is not None else lohi([(q[0], q[1]), (q[2], q[1]), (q[2], q[3]), (q[0], q[3])])
    RZ.append([lo, round(hi + q[4], 2)])
J['rz'] = RZ

# begehbare Häuser
groups, OB = {}, []
for q in J['ob']:
    cx, cz, hx, hz, ux, uz, y0, y1, m = q[:9]
    i = q[9] if len(q) > 9 else owner(cx, cz, (3,))
    if i is None:
        vx, vz = -uz, ux
        lo, hi = lohi([(cx + a * ux + b * vx, cz + a * uz + b * vz) for a, b in ((hx, hz), (hx, -hz), (-hx, -hz), (-hx, hz))])
    else:
        lo, hi = BZ[i]; groups.setdefault(i, []).append(q)
    OB.append([cx, cz, hx, hz, ux, uz, lo if y0 <= 0.01 else round(y0 + hi, 3), round(y1 + hi, 3), m])
for i, qs in groups.items():   # Bodenplatte vom Gelände bis zur Erdgeschoss-Höhe
    lo, hi = BZ[i]; ux, uz = qs[0][4], qs[0][5]; vx, vz = -uz, ux
    A, B = [], []
    for cx, cz, hx, hz, *_ in qs:
        for a, b in ((hx, hz), (hx, -hz), (-hx, -hz), (-hx, hz)):
            wx, wz = cx + a * ux + b * vx, cz + a * uz + b * vz
            A.append(wx * ux + wz * uz); B.append(wx * vx + wz * vz)
    a0, a1, b0, b1 = min(A), max(A), min(B), max(B); am, bm = (a0 + a1) / 2, (b0 + b1) / 2
    OB.append([round(am * ux + bm * vx, 3), round(am * uz + bm * vz, 3), round((a1 - a0) / 2 - 0.05, 3), round((b1 - b0) / 2 - 0.05, 3), ux, uz, lo, hi, 2])
J['ob'] = OB
for g in J.get('gl', []):   # Glasscheiben mit ihrem Haus anheben
    lo, hi = BZ[g[7]]; g[5] = round(g[5] + hi, 3); g[6] = round(g[6] + hi, 3)
J['hg'] = dict(x0=X0, z0=Z0, s=S, nx=NX, nz=NZ, base=BASE, d=base64.b64encode(Hd.tobytes()).decode())
J['attr'] = J['attr'] + ' · ' + (sys.argv[3] if len(sys.argv) > 3 else 'Gelände © GeoBasis-DE/LGB (2026), dl-de/by-2-0, Daten geändert')
open(MAP, 'w', encoding='utf-8').write(head + json.dumps(J, separators=(',', ':')) + ';\n')
print(f'Raster {NX}x{NZ}, Höhe {H.min():.1f}–{H.max():.1f} m NHN, Gebäude {len(BZ)}, Bodenplatten {len(groups)}')
sp = J['sp']; print('Spawn-Höhen', [round(gh(*p), 1) for p in (sp[0][0], sp[1][0])])
