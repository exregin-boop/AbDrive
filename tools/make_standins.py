"""Builds stand-in art for files that are not in the repository.

Run:  uv run --with pillow --with numpy python tools/make_standins.py
Existing files are never overwritten, so real assets always win.
Asphalt and concrete are CC0 photos from polyhaven.com; the rest is drawn here.
"""
import io, json, math, pathlib, random, urllib.request
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
WORLD, CAR, TRAFFIC = ROOT/'assets/world', ROOT/'assets/mustang', ROOT/'assets/traffic'
PH = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/'
made = []

def want(path):
    if path.exists():
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    made.append(path)
    return True

def photo(name):
    req = urllib.request.Request(PH+name, headers={'User-Agent': 'AbDrive-standins'})
    return Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=60).read())).convert('RGB')

def level(img, mean, std):
    """Match the average brightness and contrast the road shaders expect."""
    a = np.asarray(img).astype(float)/255
    a = (a-a.mean((0, 1)))/max(a.std(), 1e-3)*std+mean
    return Image.fromarray((np.clip(a, 0, 1)*255).astype('uint8'))

def noise(n, octaves, seed):
    rng, out = np.random.default_rng(seed), np.zeros((n, n))
    for o in octaves:
        g = rng.random((o, o)); g = np.pad(g, (0, 1), mode='wrap')
        t = np.arange(n)*o/n; i = t.astype(int); f = t-i; f = f*f*(3-2*f)
        a = g[i][:, i]*(1-f)+g[i][:, i+1]*f; b = g[i+1][:, i]*(1-f)+g[i+1][:, i+1]*f
        out += (a*(1-f[:, None])+b*f[:, None])/o**.7
    return (out-out.min())/(out.max()-out.min())

def world():
    if want(WORLD/'asphalt.jpg'): level(photo('asphalt_02/asphalt_02_diff_1k.jpg'), .36, .085).save(WORLD/'asphalt.jpg', quality=88)
    if want(WORLD/'asphalt-n.png'): photo('asphalt_02/asphalt_02_nor_gl_1k.jpg').resize((512, 512)).save(WORLD/'asphalt-n.png', optimize=True)
    if want(WORLD/'concrete.jpg'): level(photo('concrete_wall_004/concrete_wall_004_diff_1k.jpg'), .54, .1).save(WORLD/'concrete.jpg', quality=88)
    h = noise(512, [4, 9, 21, 48], 7)
    if want(WORLD/'wet-puddles-roughness.jpg'):
        Image.fromarray((np.clip(h*1.25-.12, 0, 1)*255).astype('uint8')).convert('RGB').save(WORLD/'wet-puddles-roughness.jpg', quality=88)
    if want(WORLD/'wet-puddles-normal.jpg'):
        w = noise(512, [16, 37, 80], 11)
        dx, dy = np.roll(w, -1, 1)-np.roll(w, 1, 1), np.roll(w, -1, 0)-np.roll(w, 1, 0)
        rgb = np.dstack([.5-dx*2.2, .5+dy*2.2, np.ones_like(w)])
        Image.fromarray((np.clip(rgb, 0, 1)*255).astype('uint8')).save(WORLD/'wet-puddles-normal.jpg', quality=90)

def leaf(d, x, y, s, a, c):
    p = [(x+s*u*math.cos(a)-s*v*math.sin(a), y+s*u*math.sin(a)+s*v*math.cos(a)) for u, v in ((-1, 0), (-.2, -.46), (1, 0), (-.2, .46))]
    d.polygon(p, fill=c)

def crown(size, seed, narrow=1., hue=0, cone=False):
    r = random.Random(seed); n = size
    im = Image.new('RGBA', (n, n), (72, 86, 40, 0)); d = ImageDraw.Draw(im)
    cx = n/2; bark = (92, 74, 56, 255)
    d.polygon([(cx-n*.021, n), (cx-n*.013, n*.45), (cx+n*.013, n*.45), (cx+n*.021, n)], fill=bark)
    clumps = []
    for i in range(24):
        a, k = r.random()*math.tau, math.sqrt(r.random())
        if cone:
            t = r.random(); x, y = (r.random()*2-1)*.36*t, .08+t*.66; rad = .055+.06*t
        else:
            x, y = k*math.cos(a)*.35, .42+k*math.sin(a)*.29; rad = .085+.065*r.random()
        clumps.append((x*narrow, y, rad))
        if not cone and i % 2 == 0:
            d.line([(cx, n*.68), (cx+x*narrow*n*.85, y*n)], fill=bark, width=max(1, n//130))
    clumps.sort(key=lambda c: -c[1])
    for x, y, rad in clumps:
        for _ in range(230):
            a, k = r.random()*math.tau, math.sqrt(r.random())
            lx, ly = x+k*math.cos(a)*rad*1.12, y+k*math.sin(a)*rad
            if not (.012 < ly < .93 and abs(lx) < .485): continue
            lit = .62+.5*(1-(ly-y+rad)/(2*rad))*.8+.17*r.random()-.16*(y-.2)
            g = (int(70*lit)+hue, int(98*lit), int(41*lit), 255)
            leaf(d, cx+lx*n, ly*n, n*(.0125+.009*r.random()), r.random()*math.tau, tuple(max(0, min(255, c)) for c in g))
    return im

def foliage():
    if want(WORLD/'canopy.png'):
        im = Image.new('RGBA', (1024, 1024), (72, 86, 40, 0))
        for i in range(4): im.paste(crown(1024, 40+i, hue=[0, 9, 4, 16][i]).resize((512, 512), Image.LANCZOS), (i % 2*512, i//2*512))
        im.save(WORLD/'canopy.png', optimize=True)
    if want(WORLD/'tree-impostors.webp'):
        im = Image.new('RGBA', (9*224, 3*224), (62, 80, 40, 0))
        for i in range(27):
            t = crown(448, 90+i, narrow=[.8, .9, .72, .62][i//3 % 4], hue=[0, 10, 4, -8][i//3 % 4], cone=i//3 % 4 == 3)
            im.paste(t.resize((224, 224), Image.LANCZOS), (i % 9*224, i//9*224))
        im.save(WORLD/'tree-impostors.webp', quality=86)
    if want(WORLD/'grass.webp'):
        r = random.Random(5); n = 1024; im = Image.new('RGBA', (n, n), (80, 96, 44, 0)); d = ImageDraw.Draw(im)
        for i in range(420):
            x, h, bend, w = n*(.06+.88*r.random()), n*(.3+.62*r.random()), n*.13*(r.random()-.5), n*(.004+.005*r.random())
            k = .62+.5*r.random(); c = (int(84*k), int(106*k), int(44*k), 255)
            mid = (x+bend*.35, n-h*.55); d.polygon([(x-w, n), (mid[0]-w*.8, mid[1]), (x+bend, n-h), (mid[0]+w*.8, mid[1]), (x+w, n)], fill=c)
        im.resize((512, 512), Image.LANCZOS).save(WORLD/'grass.webp', quality=88)

def zhiguli():
    """Flat paint, with dark windows wherever the mesh has upright glass above the belt."""
    colours = {'gray.png': (150, 146, 140), 'blue.png': (58, 92, 142), 'green.png': (72, 104, 78), 'red.jpg': (150, 36, 30)}
    for name, colour in colours.items():
        p = TRAFFIC/('zhiguli-'+name)
        if not want(p): continue
        stem = 'zhiguli' if name.startswith('gray') else p.stem
        data = (TRAFFIC/(stem+'.bin')).read_bytes(); n = int.from_bytes(data[:4], 'little')
        v = np.frombuffer(data, np.dtype([('p', '<i2', 3), ('n', 'i1', 3), ('role', 'u1'), ('uv', '<i2', 2)]), n, 4)
        idx = np.frombuffer(data, '<u2', offset=4+n*14).reshape(-1, 3)
        im = Image.new('RGB', (512, 512), colour); d = ImageDraw.Draw(im)
        for t in idx:
            q = v[t]; pos, nor, uv = q['p']*.0001, q['n']/127, q['uv']*.0001
            y, ny = pos[:, 1], abs(nor[:, 1].mean())
            if (q['role'] == 12).all() and y.min() > .84 and y.max() < 1.36 and ny < .8 and abs(pos[:, 2]).max() < 1.75:
                c = uv.mean(0); d.polygon([tuple((c+(k-c)*1.04)*511) for k in uv], fill=(14, 19, 24))
        im.save(p, **({'quality': 92} if p.suffix == '.jpg' else {'optimize': True}))

# ---- Mustang stand-in: same file layout as the real export (see src/car.js) ----
class Mesh:
    def __init__(s): s.v, s.i = [], []
    def grid(s, rows, flip=False):
        """Smooth surface through rows of points."""
        p = np.array(rows, float); du = np.gradient(p, axis=1); dv = np.gradient(p, axis=0)
        n = np.cross(dv, du); n /= np.maximum(np.linalg.norm(n, axis=2, keepdims=True), 1e-9)
        if flip: n = -n
        b, (R, C) = len(s.v), p.shape[:2]
        s.v += [[*p[j, i], *n[j, i], i/(C-1), j/(R-1)] for j in range(R) for i in range(C)]
        for j in range(R-1):
            for i in range(C-1):
                a = b+j*C+i; s.i += [a, a+1, a+C, a+1, a+C+1, a+C]
    def quad(s, a, b, c, d):
        n = np.cross(np.subtract(b, a), np.subtract(d, a)); n = n/max(np.linalg.norm(n), 1e-9); k = len(s.v)
        s.v += [[*p, *n, u, v] for p, u, v in ((a, 0, 0), (b, 1, 0), (c, 1, 1), (d, 0, 1))]; s.i += [k, k+1, k+2, k, k+2, k+3]
    def box(s, x, y, z, w, h, l, slope=0):
        a, b, c, d, e, f = x-w/2, x+w/2, y-h/2, y+h/2, z-l/2, z+l/2; k = slope
        s.quad([a, c, f], [b, c, f], [b, d, f+k], [a, d, f+k]); s.quad([b, c, e], [a, c, e], [a, d, e+k], [b, d, e+k])
        s.quad([a, d, f+k], [b, d, f+k], [b, d, e+k], [a, d, e+k]); s.quad([a, c, e], [b, c, e], [b, c, f], [a, c, f])
        s.quad([b, c, f], [b, c, e], [b, d, e+k], [b, d, f+k]); s.quad([a, c, e], [a, c, f], [a, d, f+k], [a, d, e+k])

def curve(pts):
    x, y = zip(*pts)
    def f(z):
        t = np.interp(z, x, range(len(x))); i = min(int(t), len(x)-2); k = t-i; k = k*k*(3-2*k)
        return y[i]*(1-k)+y[i+1]*k
    return f

def mustang():
    if not want(CAR/'model.json'): return
    parts = {}
    def m(i, wheel=0): return parts.setdefault((i, wheel), Mesh())
    half = curve([(-2.36, .70), (-2.2, .88), (-1.75, .965), (-1.2, .955), (-.5, .925), (.4, .93), (1.0, .985), (1.6, .99), (2.1, .93), (2.36, .80)])
    top = curve([(-2.36, .66), (-2.2, .745), (-1.7, .845), (-1.0, .925), (-.4, .965), (.4, .955), (1.1, .99), (1.8, 1.005), (2.2, 1.0), (2.36, .95)])
    zs = np.linspace(-2.36, 2.36, 95)
    for side in (-1, 1):
        rows = []
        for z in zs:
            w, t, low = half(z), top(z), .2
            for zc, r in ((-1.43642, .372), (1.28396, .376)):
                if abs(z-zc) < r: low = max(low, .317+math.sqrt(r*r-(z-zc)**2))
            low = min(low, t-.09)
            ring = [(w*.955, low), (w*.985, low+(t-low)*.22), (w, low+(t-low)*.5), (w*.992, low+(t-low)*.74), (w*.955, t-.035), (w*.88, t+.006), (w*.62, t+.026), (w*.3, t+.034), (0, t+.036)]
            rows.append([(side*x, y, z) for x, y in ring])
        m(5).grid(rows, side < 0)
        # rocker, arches and the two end caps
        m(8).box(side*.93, .19, -.08, .07, .1, 1.95)
        for zc in (-1.43642, 1.28396): m(1).box(side*.6, .5, zc, .5, .46, .72)
    front, rear = -2.36, 2.36
    m(5).quad([.7, .28, front], [-.7, .28, front], [-.68, .69, front+.01], [.68, .69, front+.01])
    m(5).quad([-.8, .3, rear], [.8, .3, rear], [.78, .985, rear-.01], [-.78, .985, rear-.01])
    m(10).box(0, .565, front-.012, 1.26, .175, .05); m(10).box(0, .37, front-.012, 1.1, .14, .05)
    m(19).box(0, .57, front-.045, .13, .06, .012)
    m(8).box(0, .2, front+.05, 1.62, .045, .3); m(8).box(0, .31, rear-.02, 1.5, .24, .1)
    for side in (-1, 1):
        m(34).box(side*.63, .665, front+.03, .3, .055, .13); m(10).box(side*.66, .66, front+.05, .36, .09, .12)
        for k in range(3): m(27).box(side*(.46+k*.115), .8, rear+.012, .07, .2, .03)
        m(10).box(side*.575, .8, rear+.003, .38, .25, .02)
        m(19).box(side*.056, .442, rear+.0, .085, .085, .1); m(5).box(side*1.03, 1.02, -.52, .19, .11, .13)
        m(8).box(side*.72, 1.13, 2.13, .035, .2, .16)
        m(10).box(side*.17, 1.0-.075, -1.35, .1, .012, .5)
    m(5).box(0, 1.235, 2.14, 1.66, .035, .27, .02); m(33).box(0, .62, rear+.012, .42, .11, .02)
    # greenhouse
    roof = curve([(-.72, .955), (-.45, 1.1), (-.12, 1.265), (.18, 1.345), (.55, 1.355), (.95, 1.29), (1.4, 1.12), (1.72, .995)])
    gz = np.linspace(-.72, 1.72, 45)
    for side in (-1, 1):
        glass, shell = [], []
        for z in gz:
            t = roof(z); b = min(.955, t-.004); k = (t-b)/.4; edge = .845-.215*k
            glass.append([(side*(.845+(edge-.845)*f), b+(t-b)*f, z) for f in (0, .33, .66, .93)])
            shell.append([(side*edge*f, t+.012*(1-f*f)-(.028*k if f > .97 else 0), z) for f in (1, .93, .7, .35, 0)])
        m(14).grid(glass, side < 0)
        a = [i for i, z in enumerate(gz) if .02 < z < .98]
        m(5).grid(shell[a[0]:a[-1]+1], side < 0); m(14).grid(shell[:a[0]+1], side < 0); m(14).grid(shell[a[-1]:], side < 0)
        m(5).grid([[(side*x, y, z) for x, y in ((.85, .955), (.735, 1.14), (.632, 1.325))] for z in (.92, 1.02, 1.12)], side < 0)
    m(1).box(0, .78, .35, 1.4, .3, 1.7)
    for x in (-.36, .36): m(8).box(x, 1.0, .4, .46, .5, .13, .08)
    # wheels
    for i in range(4):
        fr, sg = i % 2 == 0, 1 if i < 2 else -1
        cx, cy, cz = sg*(.891 if fr else .919), .318 if fr else .317, -1.43642 if fr else 1.28396; R, W = .316, .13
        def ring(mesh, a, b, n=30):
            pts = [[(cx+sg*x, cy+r*math.cos(t), cz+r*math.sin(t)) for x, r in (a, b)] for t in np.linspace(0, math.tau, n+1)]
            mesh.grid(pts, sg > 0)
        t, r, dk = m(7 if 0 else 1, i+1), m(21, i+1), m(29, i+1)
        for a, b in (((-W, R*.93), (-W*.8, R)), ((-W*.8, R), (W*.8, R)), ((W*.8, R), (W, R*.93)), ((W, R*.93), (W*.96, R*.74))): ring(t, a, b)
        ring(r, (W*.97, R*.75), (W*.9, R*.68)); ring(r, (W*.9, R*.68), (W*.1, R*.66)); ring(dk, (W*.3, R*.6), (W*.3, R*.12)); ring(r, (W*.82, R*.17), (W*.86, .001), 14)
        for k in range(10):
            a = k*math.tau/10
            def q(rad, da, x): return [cx+sg*x, cy+R*rad*math.cos(a+da), cz+R*rad*math.sin(a+da)]
            r.quad(q(.13, -.2, W*.84), q(.7, -.062, W*.9), q(.7, .062, W*.9), q(.13, .2, W*.84))
    layout, blob = [], b''
    # glass last so it blends over the cabin
    for (i, wheel), me in sorted(parts.items(), key=lambda e: (e[0][0] == 14, e[0])):
        layout.append({'id': i, 'wheel': wheel, 'nv': len(me.v), 'ni': len(me.i)})
        blob += np.array(me.v, '<f4').tobytes()+np.array(me.i, '<u4').tobytes()
    (CAR/'model.bin').write_bytes(blob); made.append(CAR/'model.bin')
    (CAR/'model.json').write_text(json.dumps(layout, indent=1))

world(); foliage(); zhiguli(); mustang()
for p in made: print(p.relative_to(ROOT), p.stat().st_size)
