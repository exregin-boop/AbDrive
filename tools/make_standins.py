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
def mustang():
    # The original geometry is in the repository; only its label textures are missing.
    # One plain colour per material: carbon, trim, wheels, tyres, badge and plate.
    tones = {4: 26, 5: 26, 6: 30, 12: 26, 15: 34, 19: 52, 18: 60, 2: 120, 7: 44, 9: 170, 25: 150, 0: 235, 28: 205, 29: 150, 33: 26}
    for i, tone in tones.items():
        if want(CAR/f'{i}.png'):
            Image.new('RGB', (16, 16), (tone,)*3).save(CAR/f'{i}.png')

world(); foliage(); zhiguli(); mustang()
for p in made: print(p.relative_to(ROOT), p.stat().st_size)
