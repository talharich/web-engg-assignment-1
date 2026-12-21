import math
INK="#2b2327"; MAD="#9E2B25"; PET="#1e5468"
def P(pts, close=False):
    s="M"+" L".join(f"{x:.2f},{y:.2f}" for x,y in pts)
    return s+(" Z" if close else "")
def path(d, c=INK, w=1.3, fill="none"):
    return f'<path d="{d}" fill="{fill}" stroke="{c}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"/>'
def circle(x,y,r,c=INK,w=1.2,fill="none"):
    return f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r:.2f}" fill="{fill}" stroke="{c}" stroke-width="{w}"/>'
def rosette(x,y,R,n=8,c=INK,w=1.1):
    # n-petal flower: petals as polar rose r=R*|cos(n/2 t)|
    pts=[]
    for i in range(361):
        t=math.radians(i); r=R*(0.35+0.65*abs(math.cos(n/2*t)))
        pts.append((x+r*math.cos(t), y+r*math.sin(t)))
    return path(P(pts,True),c,w)+circle(x,y,R*0.22,c,w)

def leaf(A,B,C,W,serr=0,n=9,side=1):
    # lanceolate leaf on quadratic spine A->C->B, width W*sin(pi t), outer edge serrated
    def q(t):
        return ((1-t)**2*A[0]+2*(1-t)*t*C[0]+t*t*B[0], (1-t)**2*A[1]+2*(1-t)*t*C[1]+t*t*B[1])
    def d(t):
        return (2*(1-t)*(C[0]-A[0])+2*t*(B[0]-C[0]), 2*(1-t)*(C[1]-A[1])+2*t*(B[1]-C[1]))
    L=[];R=[]; N=120
    for i in range(N+1):
        t=i/N; x,y=q(t); dx,dy=d(t); m=math.hypot(dx,dy); nx,ny=-dy/m,dx/m
        w=W*math.sin(math.pi*t)**0.8
        saw=(t*n)%1
        wo=w*(1+serr*saw) if serr else w
        L.append((x+nx*wo*side,y+ny*wo*side)); R.append((x-nx*w*side,y-ny*w*side))
    spine=[q(i/40) for i in range(41)]
    return path(P(L+R[::-1],True))+path(P(spine),INK,0.7)

def panel(content, clip=True):
    return f'<g clip-path="url(#cp)">{content}</g>' if clip else content

panels=[]

# 1 Ardabil medallion D16
wedge=[]
wedge.append(path("M78,0 Q108,-15 140,0 Q108,15 78,0"))
wedge.append(path("M88,0 Q108,-8 128,0 Q108,8 88,0",MAD,1))
wedge.append(circle(147,0,4)+path("M151,0 L160,0"))
wedge.append(path("M60,0 L74,0",INK,0.9))
lob=[]
for i in range(721):
    t=math.radians(i/2); r=56+7*abs(math.cos(8*t)); lob.append((r*math.cos(t),r*math.sin(t)))
inner=[]
for i in range(721):
    t=math.radians(i/2); r=30+5*abs(math.cos(8*t+math.pi/2)); inner.append((r*math.cos(t),r*math.sin(t)))
outer=[]
for i in range(721):
    t=math.radians(i/2); r=158+6*abs(math.cos(8*t)); outer.append((r*math.cos(t),r*math.sin(t)))
uses="".join(f'<use href="#ardw" transform="rotate({k*22.5})"/>' for k in range(16))
a = f'<defs><g id="ardw">{"".join(wedge)}</g></defs><g transform="translate(180,180)">{path(P(outer,True),INK,0.9)}{uses}{path(P(lob,True))}{path(P(inner,True),MAD)}{rosette(0,0,18,16)}</g>'
panels.append(("Ardabil medallion","one 22.5° slice, rotated 16 times",a))

# 2 Shah Abbasi palmette (mirror)
def scallop_layer(R0, k, th0, th1, cx, cy, bulge):
    # scalloped fan: points on ellipse envelope, arcs bulging outward
    d=""; prev=None
    for i in range(k+1):
        t=th0+(th1-th0)*i/k
        x=cx+R0*math.sin(t); y=cy-R0*1.05*math.cos(t)
        if prev is None: d=f"M{x:.2f},{y:.2f}"
        else:
            tm=th0+(th1-th0)*(i-0.5)/k; Rb=R0+bulge
            mx=cx+Rb*math.sin(tm); my=cy-Rb*1.05*math.cos(tm)
            d+=f" Q{mx:.2f},{my:.2f} {x:.2f},{y:.2f}"
        prev=(x,y)
    return d
cx,cy=180,250
s=""
for R0,k,span,b,c in [(150,11,1.75,22,INK),(112,9,1.6,18,MAD),(78,7,1.45,14,INK)]:
    d=scallop_layer(R0,k,-span,span,cx,cy,b)
    s+=path(d+f" L{cx},{cy} Z",c)
    for i in range(1,k):
        t=-span+2*span*i/k
        s+=path(P([(cx+(R0-22)*math.sin(t),cy-(R0-22)*1.05*math.cos(t)),(cx+(R0-4)*math.sin(t),cy-(R0-4)*1.05*math.cos(t))]),c,0.7)
s+=path(f"M{cx},{cy-120} C{cx+28},{cy-80} {cx+26},{cy-30} {cx},{cy-6} C{cx-26},{cy-30} {cx-28},{cy-80} {cx},{cy-120} Z",INK,1.3,"#f7f3f0")
s+=rosette(cx,cy-58,16,8,MAD)
s+=path(f"M{cx},{cy-120} L{cx},{cy-150}")+circle(cx,cy-155,5)
s+=path(f"M{cx-40},{cy+30} Q{cx},{cy-10} {cx+40},{cy+30} Q{cx},{cy+18} {cx-40},{cy+30} Z")
s+=path(f"M{cx},{cy+24} L{cx},{cy+70}")
panels.append(("Shah Abbasi palmette","one half, mirrored left to right",s))

# 3 Islimi spiral (curvature grows -> spiral), C2
def grow(x,y,phi,k0,c,L,ds=1.0,sign=1):
    pts=[(x,y)]; k=k0
    for i in range(int(L/ds)):
        k=k0*math.exp(c*i*ds)
        phi+=sign*k*ds; x+=math.cos(phi)*ds; y+=math.sin(phi)*ds; pts.append((x,y))
    return pts,phi
def islimi_leaf(x,y,phi,size,side):
    # cleft half-palmette: two horns
    nx,ny=math.cos(phi+side*math.pi/2),math.sin(phi+side*math.pi/2)
    tx,ty=math.cos(phi),math.sin(phi)
    tip1=(x+nx*size+tx*size*0.6, y+ny*size+ty*size*0.6)
    tip2=(x+nx*size*0.55-tx*size*0.5, y+ny*size*0.55-ty*size*0.5)
    mid=(x+nx*size*0.45, y+ny*size*0.45)
    return path(f"M{x:.1f},{y:.1f} Q{x+tx*size*0.9:.1f},{y+ty*size*0.9:.1f} {tip1[0]:.1f},{tip1[1]:.1f} Q{mid[0]+tx*4:.1f},{mid[1]+ty*4:.1f} {mid[0]:.1f},{mid[1]:.1f} Q{mid[0]-tx*2:.1f},{mid[1]-ty*2:.1f} {tip2[0]:.1f},{tip2[1]:.1f} Q{x-tx*size*0.3:.1f},{y-ty*size*0.3:.1f} {x:.1f},{y:.1f} Z",MAD,1)
g=""
main,_=grow(-170,40,-0.35,0.004,0.0105,330)
g+=path(P(main),INK,1.6)
for idx,L,sz in [(60,95,14),(130,80,12),(200,55,10),(255,36,8)]:
    i=idx
    x,y=main[i]; x2,y2=main[i+1]; phi=math.atan2(y2-y,x2-x)
    br,phe=grow(x,y,phi,0.006,0.045 if L<60 else 0.03,L,sign=-1)
    g+=path(P(br),INK,1.1)
    g+=islimi_leaf(x,y,phi,sz+6,1)
    g+=circle(br[-1][0],br[-1][1],2.2,INK,1)
isl=f'<defs><g id="isl">{g}</g></defs><g transform="translate(180,180)"><use href="#isl"/><use href="#isl" transform="rotate(180)"/></g>'
panels.append(("Islimi (Nain)","one vine that curls tighter as it grows, copied at 180°",isl))

# 4 Mina Khani: circle net p4m, rotated 45
s=""; S=64
for i in range(-4,6):
    for j in range(-4,6):
        x,y=i*S,j*S
        s+=circle(x+S/2,y+S/2,S/math.sqrt(2),INK,1.1)
for i in range(-4,6):
    for j in range(-4,6):
        x,y=i*S,j*S
        s+=circle(x,y,15,"#f7f3f0",0,"#f7f3f0")+rosette(x,y,14,8,INK)
        s+=rosette(x+S/2,y+S/2,8,4,MAD,1)
        for (dx,dy) in [(S/2,0),(0,S/2)]:
            s+=path(P([(x+dx-4,y+dy),(x+dx,y+dy-4),(x+dx+4,y+dy),(x+dx,y+dy+4)],True),INK,0.8)
mk=f'<g transform="translate(180,180) rotate(45)">{s}</g>'
panels.append(("Mina Khani","square grid of flowers joined by overlapping circles",mk))

# 5 Herati (from your screenshot): quarter mirrored 4x, on a rhombic lattice
q=""
q+=leaf((44,-6),(6,-34),(40,-40),7,0.35,8,1)
q+=path("M34,0 L0,-22",INK,1.1)
q+=circle(34,0,3,MAD,1)+circle(0,-22,3,MAD,1)
unit=f'<g id="hq">{q}</g>'
herati_unit='<use href="#hq"/><use href="#hq" transform="scale(-1,1)"/><use href="#hq" transform="scale(1,-1)"/><use href="#hq" transform="scale(-1,-1)"/>'+rosette(0,0,12,8,INK)
tiles=""
for i in range(-4,5):
    for j in range(-5,6):
        x=i*120+(60 if j%2 else 0); y=j*58
        tiles+=f'<g transform="translate({x},{y})">{herati_unit}</g>'
her=f'<defs>{unit}</defs><g transform="translate(180,180)">{tiles}</g>'
panels.append(("Herati (your screenshot)","one quarter, mirrored 4 ways, then tiled",her))

# 6 Hamadan border (your screenshot): frieze with glide
U=60
def guard(y0):
    s=path(P([(-20,y0),(400,y0)]))+path(P([(-20,y0+16),(400,y0+16)]))
    for k in range(-1,40):
        x=k*12
        s+=path(f"M{x},{y0+13} Q{x+3},{y0+3} {x+9},{y0+3}",MAD,1)
    return s
def crab(x,y,flip):
    f=-1 if flip else 1
    pts=[(x,y-20*f),(x+10,y-6*f),(x+18,y-10*f),(x+14,y+2*f),(x+8,y+4*f),(x+10,y+14*f),(x,y+8*f),(x-10,y+14*f),(x-8,y+4*f),(x-14,y+2*f),(x-18,y-10*f),(x-10,y-6*f)]
    return path(P(pts,True))+path(P([(x,y-10*f),(x+5,y-2*f),(x,y+4*f),(x-5,y-2*f)],True),MAD,1)
def oct_rosette(x,y,R):
    pts=[(x+R*math.cos(math.pi/8+k*math.pi/4),y+R*math.sin(math.pi/8+k*math.pi/4)) for k in range(8)]
    pts2=[(x+R*0.55*math.cos(k*math.pi/4),y+R*0.55*math.sin(k*math.pi/4)) for k in range(8)]
    return path(P(pts,True))+path(P(pts2,True),MAD,1)+circle(x,y,2,INK,1)
b=guard(70)
b+=path(P([(-20,96),(400,96)]))+path(P([(-20,264),(400,264)]))
zz=[]
for k in range(-1,9):
    x=k*U; zz+= [(x,150),(x+U/2,210)]
b+=path(P(zz),INK,1.2)
for k in range(-1,8):
    x=k*U
    b+=crab(x+U/2,236,False) if k%2==0 else crab(x+U/2,236,False)
    b+=oct_rosette(x,124,14)
    for (px,py) in [(x+U/4,170),(x+3*U/4,170)]:
        b+=path(P([(px,py),(px+4,py-8),(px+8,py)]),INK,1)
b+=guard(270)
panels.append(("Hamadan border (your screenshot)","one tile slid along a line, motifs alternate",b))

W,H=360,360; gap=28; capH=58
cols=3
svg=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{cols*W+(cols+1)*gap}" height="{2*(H+capH)+3*gap}" font-family="Zen Kaku Gothic New, sans-serif"><rect width="100%" height="100%" fill="#ece6e2"/><defs><clipPath id="cp"><rect x="0" y="0" width="{W}" height="{H}"/></clipPath></defs>']
for n,(title,sub,body) in enumerate(panels):
    cx=gap+(n%cols)*(W+gap); cy=gap+(n//cols)*(H+capH+gap)
    svg.append(f'<g transform="translate({cx},{cy})"><rect width="{W}" height="{H}" fill="#f7f3f0" stroke="#2b232722"/>{panel(body)}<text x="0" y="{H+24}" font-size="17" font-family="Shippori Mincho B1, serif" fill="{INK}">{title}</text><text x="0" y="{H+46}" font-size="13" fill="#5a4e53">{sub}</text></g>')
svg.append("</svg>")
open("sheet.svg","w").write("".join(svg))
open("sheet.html","w").write('<html><body style="margin:0">'+"".join(svg)+'</body></html>')
