import math, random
def P(pts, close=True):
    return "M"+" L".join(f"{x:.2f},{y:.2f}" for x,y in pts)+(" Z" if close else "")
def sh(d, fill="none", stroke="none", w=1.0, op=1):
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round" opacity="{op}"/>'
def circ(x,y,r,fill,stroke="none",w=1):
    return f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r:.2f}" fill="{fill}" stroke="{stroke}" stroke-width="{w}"/>'
def polar(cx,cy,f,n=360,rot=0):
    return [(cx+f(math.radians(i*360/n))*math.cos(math.radians(i*360/n)+rot), cy+f(math.radians(i*360/n))*math.sin(math.radians(i*360/n)+rot)) for i in range(n)]
def rosette(x,y,R,n,petal,line,center,p=0.8,rot=0,inner=None):
    s=sh(P(polar(x,y,lambda t:R*(0.38+0.62*abs(math.cos(n/2*t))**p),360,rot)),petal,line,max(0.6,R/14))
    if inner: s+=sh(P(polar(x,y,lambda t:R*0.55*(0.4+0.6*abs(math.cos(n/2*t))**p),360,rot+math.pi/n)),inner,"none")
    return s+circ(x,y,R*0.2,center)
def quad(A,C,B,t):
    return ((1-t)**2*A[0]+2*(1-t)*t*C[0]+t*t*B[0],(1-t)**2*A[1]+2*(1-t)*t*C[1]+t*t*B[1])
def leaf(A,C,B,W,fill,line,rib,serr=0.0,n=8,lw=1.0):
    L=[];R=[];N=90
    for i in range(N+1):
        t=i/N; x,y=quad(A,C,B,t); x2,y2=quad(A,C,B,min(1,t+1e-3)); x1,y1=quad(A,C,B,max(0,t-1e-3))
        dx,dy=x2-x1,y2-y1; m=math.hypot(dx,dy) or 1; nx,ny=-dy/m,dx/m
        w=W*math.sin(math.pi*t)**0.75
        wo=w*(1+serr*((t*n)%1)) if serr else w
        L.append((x+nx*wo,y+ny*wo)); R.append((x-nx*w,y-ny*w))
    s=sh(P(L+R[::-1]),fill,line,lw)
    if rib: s+=sh(P([quad(A,C,B,i/30) for i in range(3,28)],False),"none",rib,lw*0.9)
    return s
def small_leaf(x,y,ang,L,W,fill,line):
    A=(x,y); B=(x+L*math.cos(ang),y+L*math.sin(ang)); C=(x+L*0.5*math.cos(ang)-W*math.sin(ang),y+L*0.5*math.sin(ang)+W*math.cos(ang))
    return leaf(A,C,B,W*0.6,fill,line,None,0,lw=0.7)
def fan(x,y,R,ang,fills,line,k=7):
    # small Shah Abbasi palmette pointing along ang
    s=""
    for j,(sc,col) in enumerate(zip([1,0.74,0.5],fills)):
        pts=[]; span=1.25; kk=k-2*j
        for i in range(kk+1):
            t=-span+2*span*i/kk
            if i>0:
                tm=t-span/kk; rb=R*sc*1.18
                pts.append(('Q',x+rb*math.cos(ang+tm),y+rb*math.sin(ang+tm)))
            pts.append(('P',x+R*sc*math.cos(ang+t),y+R*sc*math.sin(ang+t)))
        d=f"M{x:.2f},{y:.2f} L{pts[0][1]:.2f},{pts[0][2]:.2f}"
        i=1
        while i<len(pts):
            d+=f" Q{pts[i][1]:.2f},{pts[i][2]:.2f} {pts[i+1][1]:.2f},{pts[i+1][2]:.2f}"; i+=2
        s+=sh(d+" Z",col,line,0.8)
    return s
def abrash(w,h,col,seed):
    r=random.Random(seed); s=""; y=0
    while y<h:
        hh=r.uniform(18,60); s+=f'<rect x="0" y="{y:.1f}" width="{w}" height="{hh:.1f}" fill="{col}" opacity="{r.uniform(0,0.07):.3f}"/>'; y+=hh
    return s

# ---------- HERATI ----------
def herati(pal, seed):
    f=pal
    u=""
    q=""
    q+=leaf((54,-4),(52,-46),(6,-40),7.2,f['leaf'],f['line'],f['rib'],0.55,10,1.0)
    u+=f'<g id="hq{seed}">{q}</g>'
    unit=''.join(f'<use href="#hq{seed}" transform="scale({sx},{sy})"/>' for sx,sy in [(1,1),(-1,1),(1,-1),(-1,-1)])
    dia=[(0,-29),(46,0),(0,29),(-46,0)]
    unit+=sh(P(dia),f['dia'],f['line'],1.2)
    unit+=sh(P([(x*0.74,y*0.74) for x,y in dia]),"none",f['diaLine'],1.1)
    for x,y in [(0,-12),(0,12),(-24,0),(24,0)]:
        unit+=circ(x,y,1.8,f['dot'])
    unit+=rosette(0,0,12,8,f['ros'],f['line'],f['rosC'],0.7,0,f['rosIn'])
    for x,y in [(46,0),(-46,0)]:
        unit+=rosette(x,y,8,4,f['flo'],f['line'],f['floC'],0.9,math.pi/4)
    for x,y in [(0,-29),(0,29)]:
        unit+=rosette(x,y,6,4,f['flo2'],f['line'],f['floC'],0.9)
    gap=rosette(0,0,9,6,f['gap'],f['line'],f['gapC'],0.8)
    for a in range(4):
        ang=a*math.pi/2+math.pi/4
        gap+=small_leaf(9*math.cos(ang),9*math.sin(ang),ang,11,5,f['gapLeaf'],f['line'])
    dots=''.join(circ(x,y,1.7,f['dot']) for x,y in [(-3,-3),(3,-3),(-3,3),(3,3)])
    tiles=""
    A=(132,0); B=(66,86)
    for i in range(-4,5):
        for j in range(-4,5):
            x=i*A[0]+j*B[0]; y=j*B[1]
            if -330<x<330 and -330<y<330:
                tiles+=f'<g transform="translate({x:.1f},{y:.1f})">{unit}</g>'
                tiles+=f'<g transform="translate({x+66:.1f},{y:.1f})">{gap}</g>'
                tiles+=f'<g transform="translate({x+33:.1f},{y+43:.1f})">{dots}</g>'
                tiles+=f'<g transform="translate({x-33:.1f},{y+43:.1f})">{dots}</g>'
    return f'<defs>{u}</defs><rect width="400" height="400" fill="{f["field"]}"/>{abrash(400,400,f["abr"],seed)}<g transform="translate(200,200)">{tiles}</g>'

NAVY="#1c2338"; IVORY="#ece0c4"; MAD="#8c1d27"; RED="#b5262d"; BLUE="#2f6f8f"; LBLUE="#a3c3d2"; TAN="#b47a52"; ROSE="#e39a83"; ORANGE="#d4762c"; OLIVE="#5f6e45"; DBR="#3a2119"
hamadan=dict(field=RED,abr="#3a0a0a",leaf=NAVY,line=NAVY,rib=ROSE,dia=NAVY,diaLine=IVORY,dot=IVORY,ros=IVORY,rosIn=ROSE,rosC="#3c5a7a",flo=ROSE,flo2=IVORY,floC=NAVY,gap=IVORY,gapC=RED,gapLeaf=DBR)
nain=dict(field=BLUE,abr="#0a2030",leaf=LBLUE,line=NAVY,rib=NAVY,dia=IVORY,diaLine=MAD,dot=IVORY,ros=MAD,rosIn=IVORY,rosC=NAVY,flo=IVORY,flo2=TAN,floC=MAD,gap=IVORY,gapC=MAD,gapLeaf=TAN)
ivory=dict(field=IVORY,abr="#6b5030",leaf=BLUE,line=NAVY,rib=LBLUE,dia=NAVY,diaLine=TAN,dot=IVORY,ros=MAD,rosIn=TAN,rosC=IVORY,flo=LBLUE,flo2=MAD,floC=NAVY,gap=MAD,gapC=IVORY,gapLeaf=BLUE)

# ---------- ISLIMI ----------
def grow(x,y,phi,k0,c,L,sign,ds=1.0):
    pts=[(x,y,phi)]
    for i in range(int(L/ds)):
        k=k0*math.exp(c*i*ds); phi+=sign*k*ds; x+=math.cos(phi)*ds; y+=math.sin(phi)*ds; pts.append((x,y,phi))
    return pts
def vine(pts,col,edge,w):
    d=P([(p[0],p[1]) for p in pts],False)
    return sh(d,"none",edge,w+1.6)+sh(d,"none",col,w)
def curl_center(pts):
    tail=pts[int(len(pts)*0.8):]
    return sum(p[0] for p in tail)/len(tail), sum(p[1] for p in tail)/len(tail)
def islimi_cell(pal):
    f=pal; back=""; mid=""; front=""
    v2=f.get('vine2',f['leafA'])
    layers=[(100,100,0.55,f['vine'],2.0,1.15),(100,100,2.2,v2,1.3,0.85),(0,100,-0.4,f['vine'],1.6,0.95),(100,0,1.9,v2,1.3,0.9),(0,0,0.8,v2,1.2,0.8)]
    for li,(ox,oy,base,col,wd,scl) in enumerate(layers):
        for phi0 in [base, base+math.pi]:
            half=grow(ox,oy,phi0,0.007/scl,0.017/scl,165*scl,1)
            (back if li==0 else mid).__class__
            v=vine(half,col,f['edge'],wd)
            if li in (0,2): mid+=v
            else: back+=v
            for idx in range(10,len(half)-25,14):
                x,y,ph=half[idx]; side=1 if (idx//14)%2 else -1
                front+=small_leaf(x,y,ph+side*0.8,11*scl,5,f['leafA'] if side>0 else f['leafB'],f['edge'])
            for n,frac in enumerate([0.16,0.33,0.5,0.68]):
                x,y,ph=half[int(len(half)*frac)]
                L=(64-n*8)*scl
                br=grow(x,y,ph,0.014,0.05,L,-1)
                v=vine(br,col,f['edge'],wd*0.7)
                if li in (0,2): mid+=v
                else: back+=v
                j=len(br)//2; sx,sy,sp=br[j]
                sb=grow(sx,sy,sp,0.03,0.08,20*scl,1)
                mid+=vine(sb,col,f['edge'],wd*0.5)
                cx,cy=curl_center(br)
                front+=rosette(cx,cy,4.5*scl,5,f['budA'],f['edge'],f['rosC'],0.9)
                bx,by,bp=br[int(len(br)*0.55)]
                nx,ny=math.cos(bp+1.57),math.sin(bp+1.57)
                if n%2==0: front+=fan(bx-nx*9,by-ny*9,13*scl,bp-1.57,[f['fanA'],f['fanB'],f['fanC']],f['edge'],7)
                else: front+=rosette(bx-nx*9,by-ny*9,8*scl,8,f['rosA'],f['edge'],f['rosC'],0.7,0,f['rosB'])
                for jj in range(8,len(br)-10,12):
                    lx,ly,lp=br[jj]; front+=small_leaf(lx,ly,lp+0.9,9*scl,4,f['leafB'],f['edge'])
            cx,cy=curl_center(half)
            front+=rosette(cx,cy,7*scl,8,f['rosA'],f['edge'],f['rosC'],0.7,0,f['rosB'])
    front+=rosette(100,100,11,8,f['rosA'],f['edge'],f['rosC'],0.7,0,f['rosB'])
    for x,y in [(0,0),(200,0),(0,200),(200,200)]:
        front+=rosette(x,y,12,8,f['rosA'],f['edge'],f['rosC'],0.6,0,f['rosB'])
    return back+mid+front
def islimi(pal,seed,scale=1.0,abr=True):
    cell=islimi_cell(pal)
    defs=f'<defs><g id="ic{seed}">{cell}</g><g id="ib{seed}"><use href="#ic{seed}"/><use href="#ic{seed}" transform="translate(400,0) scale(-1,1)"/><use href="#ic{seed}" transform="translate(0,400) scale(1,-1)"/><use href="#ic{seed}" transform="translate(400,400) scale(-1,-1)"/></g></defs>'
    tiles=''.join(f'<use href="#ib{seed}" transform="translate({i*400},{j*400})"/>' for i in range(-1,3) for j in range(-1,3))
    bg=f'<rect width="400" height="400" fill="{pal["field"]}"/>'+(abrash(400,400,pal['abr'],seed) if abr else "")
    return defs+bg+f'<g transform="scale({scale}) translate(-60,-40)">{tiles}</g>'
isl_blue=dict(vine2=LBLUE,field=BLUE,abr="#0a2030",vine=IVORY,edge=NAVY,leafA=LBLUE,leafB=TAN,fanA=IVORY,fanB=MAD,fanC=LBLUE,rosA=IVORY,rosB=MAD,rosC=NAVY,budA=TAN)
isl_ivory=dict(vine2=TAN,field="#efe4c8",abr="#6b5030",vine="#6d8796",edge=NAVY,leafA=BLUE,leafB=TAN,fanA=BLUE,fanB=IVORY,fanC=MAD,rosA=NAVY,rosB=LBLUE,rosC=ORANGE,budA=MAD)

# ---------- NAIN MEDALLION ----------
def medallion():
    s=islimi(isl_ivory,7,0.7,False)
    cx=cy=200
    r1=lambda t:128+22*abs(math.sin(8*t))**0.6
    s+=sh(P(polar(cx,cy,lambda t:r1(t)+4,720)),MAD,"none")
    s+=sh(P(polar(cx,cy,r1,720)),NAVY,"none")
    s+=sh(P(polar(cx,cy,lambda t:r1(t)-6,720)),LBLUE,NAVY,1)
    for k in range(16):
        a=(k+0.5)*math.pi/8
        s+=fan(cx+112*math.cos(a),cy+112*math.sin(a),20,a,[NAVY,BLUE,MAD] if k%2 else [BLUE,NAVY,IVORY],NAVY,9)
    ring=lambda t:92+7*abs(math.cos(8*t))
    s+=sh(P(polar(cx,cy,lambda t:ring(t)+3,720)),MAD,"none")
    s+=sh(P(polar(cx,cy,ring,720)),IVORY,NAVY,1)
    for k in range(16):
        a=k*math.pi/8
        x,y=cx+76*math.cos(a),cy+76*math.sin(a)
        s+=rosette(x,y,8,6,MAD if k%2 else BLUE,NAVY,IVORY,0.8)
        a2=a+math.pi/16
        s+=small_leaf(cx+66*math.cos(a2),cy+66*math.sin(a2),a2+0.9,14,6,TAN,NAVY)
    star=lambda t:50+16*abs(math.cos(4*t))**3
    s+=sh(P(polar(cx,cy,lambda t:star(t)+3,720)),MAD,"none")
    s+=sh(P(polar(cx,cy,star,720)),NAVY,"none")
    s+=sh(P(polar(cx,cy,lambda t:38+6*abs(math.cos(8*t)),720)),LBLUE,NAVY,1)
    for k in range(8):
        a=k*math.pi/4+math.pi/8
        s+=circ(cx+46*math.cos(a),cy+46*math.sin(a),2.2,IVORY)
    s+=rosette(cx,cy,30,16,ORANGE,NAVY,MAD,0.9,0,"#e9c27a")
    s+=rosette(cx,cy,10,8,IVORY,NAVY,NAVY,0.8)
    return s

# ---------- BOTEH ----------
def cubic(p0,p1,p2,p3,n=40):
    return [(((1-t)**3)*p0[0]+3*((1-t)**2)*t*p1[0]+3*(1-t)*t*t*p2[0]+t**3*p3[0], ((1-t)**3)*p0[1]+3*((1-t)**2)*t*p1[1]+3*(1-t)*t*t*p2[1]+t**3*p3[1]) for t in [i/n for i in range(n)]]
SEGS=[((0,58),(-50,58),(-62,8),(-42,-26)),((-42,-26),(-26,-54),(4,-70),(34,-70)),((34,-70),(60,-70),(74,-52),(66,-34)),((66,-34),(60,-46),(46,-50),(36,-42)),((36,-42),(28,-34),(40,-16),(48,4)),((48,4),(60,34),(38,58),(0,58))]
def boteh_pts(sc,dx,dy,ang):
    pts=[]
    for sgm in SEGS: pts+=cubic(*sgm)
    ca,sa=math.cos(ang),math.sin(ang)
    return [(dx+sc*(x*ca-y*sa),dy+sc*(x*sa+y*ca)) for x,y in pts]
def offset(pts,d,saw=0,n=60):
    out=[];N=len(pts)
    for i in range(N):
        x0,y0=pts[i-1]; x1,y1=pts[(i+1)%N]; tx,ty=x1-x0,y1-y0; m=math.hypot(tx,ty) or 1
        nx,ny=ty/m,-tx/m
        dd=d*(1+saw*((i*n/N)%1)) if saw else d
        out.append((pts[i][0]+nx*dd,pts[i][1]+ny*dd))
    return out
def boteh(sc,x,y,ang):
    base=boteh_pts(sc,x,y,ang)
    # orientation check: ensure offset goes outward
    def ar(p): return abs(sum(p[i-1][0]*p[i][1]-p[i][0]*p[i-1][1] for i in range(len(p))))
    sgn=1 if ar(offset(base,5))>ar(base) else -1
    s=""
    ring=offset(base,sgn*sc*13)
    for i in range(0,len(ring),8):
        rx,ry=ring[i]; s+=rosette(rx,ry,sc*6.5,6,[MAD,BLUE,"#c9553d"][(i//8)%3],NAVY,IVORY if (i//8)%3!=1 else ORANGE,0.8)
    s+=sh(P(offset(base,sgn*sc*3.5,0.45,90)),NAVY,"none")
    s+=sh(P(base),"#a8382f",NAVY,1)
    inner=boteh_pts(sc*0.68,x+sc*-2,y+sc*8,ang)
    s+=sh(P(offset(inner,sgn*sc*2.5,0.8,50)),LBLUE,"none")
    s+=sh(P(inner),"#f3e7cc",BLUE,1)
    core=boteh_pts(sc*0.4,x+sc*-4,y+sc*16,ang)
    s+=sh(P(core),"#a8382f",NAVY,1)
    for (ox,oy,R,c) in [(-10,8,7,BLUE),(10,0,6,"#a8382f"),(0,-14,5,OLIVE),(-4,24,5,ORANGE),(14,20,5,BLUE)]:
        s+=rosette(x+ox*sc*0.9,y+oy*sc*0.9+sc*6,R*sc*0.55,6,c,NAVY,IVORY,0.8)
    cx,cy=x+sc*2,y+sc*20
    s+=rosette(cx,cy,sc*7,8,BLUE,NAVY,ORANGE,0.7,0,IVORY)
    return s
def boteh_panel():
    r=random.Random(3)
    s=f'<rect width="400" height="400" fill="#efdfb8"/>'+abrash(400,400,"#6b5030",9)
    # flowering vine net
    for k in range(7):
        y0=k*70-30
        pts=[(x,y0+18*math.sin(x/38+k)) for x in range(-10,420,6)]
        s+=sh(P(pts,False),"none","#8a99a3",1.3)
        for x in range(10,400,52):
            yy=y0+18*math.sin(x/38+k)
            s+=rosette(x+r.uniform(-6,6),yy,r.uniform(7,11),r.choice([6,8]),r.choice([MAD,BLUE,NAVY,"#c9553d"]),NAVY,r.choice([IVORY,ORANGE,LBLUE]),0.75,0,r.choice([None,IVORY,LBLUE]))
            s+=small_leaf(x+14,yy,r.uniform(-2.5,0.5),13,6,r.choice([OLIVE,BLUE,"#2b4d3a"]),NAVY)
    s+=boteh(2.05,200,214,-0.25)
    return s

panels=[("Herati, Hamadan red",herati(hamadan,1)),("Herati, Nain blue",herati(nain,2)),("Herati, ivory",herati(ivory,3)),
        ("Islimi, blue field (your 1st pic)",islimi(isl_blue,4,0.8)),("Nain medallion (your 2nd pic)",medallion()),("Boteh / paisley (your 4th pic)",boteh_panel())]
W=400;gap=26;cap=40;cols=3
svg=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{cols*W+(cols+1)*gap}" height="{2*(W+cap)+3*gap}"><rect width="100%" height="100%" fill="#ece6e2"/><defs><clipPath id="cp"><rect width="{W}" height="{W}"/></clipPath></defs>']
for n,(t,b) in enumerate(panels):
    x=gap+(n%cols)*(W+gap); y=gap+(n//cols)*(W+cap+gap)
    svg.append(f'<g transform="translate({x},{y})"><g clip-path="url(#cp)">{b}</g><text x="0" y="{W+26}" font-size="17" font-family="Shippori Mincho B1, serif" fill="#2b2327">{t}</text></g>')
svg.append("</svg>")
open("sheet2.html","w").write('<html><body style="margin:0">'+"".join(svg)+"</body></html>")

# ---------- ISLIMI v2: running vine with branching spirals ----------
def islimi2(f,seed,D=130,A=24,rowH=96,scl=1.0,abr=True):
    back="";mid="";front=""
    rows=range(-1,int(400/rowH)+2)
    for j in rows:
        y0=j*rowH; xo=(D/2 if j%2 else 0)-D
        layer=j%2
        col=f['vine'] if layer==0 else f.get('vine2',f['leafA'])
        wd=2.2 if layer==0 else 1.6
        wave=[(x,y0+A*math.sin(math.pi*(x-xo)/D)) for x in range(int(xo)-10,520,3)]
        v=vine([(x,y,0) for x,y in wave],col,f['edge'],wd)
        if layer==0: mid+=v
        else: back+=v
        k=0
        x=xo+D/2
        while x<520:
            up = (k%2==1)
            cy=y0+(-A if up else A)
            sign=-1 if up else 1
            for dirn in [1,-1]:
                sp=grow(x,cy,(0.25 if dirn==1 else math.pi-0.25)*1,0.008,0.024,138,sign*dirn)
                vv=vine(sp,col,f['edge'],wd*0.85)
                if layer==0: mid+=vv
                else: back+=vv
                ex,ey=curl_center(sp)
                front+=rosette(ex,ey,6.5,8,f['rosA'],f['edge'],f['rosC'],0.7,0,f['rosB'])
                for jj in range(10,110,11):
                    lx,ly,lp=sp[jj]; front+=small_leaf(lx,ly,lp+sign*dirn*(0.9 if (jj//11)%2 else -2.2),11,5,f['leafA'] if (jj//11)%2 else f['leafB'],f['edge'])
                bx,by,bp=sp[44]
                br=grow(bx,by,bp,0.02,0.05,40,-sign*dirn)
                mid+=vine(br,col,f['edge'],wd*0.6)
                cx2,cy2=curl_center(br)
                front+=rosette(cx2,cy2,4,5,f['budA'],f['edge'],f['rosC'],0.9)
                tx,ty,tp=sp[80]
                front+=fan(tx,ty,14,tp-sign*dirn*1.57,[f['fanA'],f['fanB'],f['fanC']],f['edge'],9)
            for t in [0.3,0.7]:
                lx=x+D*t; ly=y0+A*math.sin(math.pi*(lx-xo)/D)
                ang=math.atan(A*math.pi/D*math.cos(math.pi*(lx-xo)/D))
                front+=small_leaf(lx,ly,ang+(0.9 if up else -0.9),12,5,f['leafB'],f['edge'])
            front+=rosette(x+D/2,y0,9,8,f['rosA'],f['edge'],f['rosC'],0.7,0,f['rosB'])
            x+=D; k+=1
    bg=f'<rect width="400" height="400" fill="{f["field"]}"/>'+(abrash(400,400,f['abr'],seed) if abr else "")
    return bg+f'<g transform="scale({scl})">{back}{mid}{front}</g>'
panels[3]=("Islimi, blue field (your 1st pic)",islimi2(isl_blue,4))
med=medallion()
i=med.index('<rect width="400"')
# swap medallion background to the new islimi
med_bg=islimi2(isl_ivory,7,scl=0.8,abr=False)
med_parts=med.split('<g transform="scale(0.7)')
panels[4]=("Nain medallion (your 2nd pic)",med_bg+med[med.index('</g>',med.rindex('translate(-60,-40)'))+4:])
W=400;gap=26;cap=40;cols=3
svg=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{cols*W+(cols+1)*gap}" height="{2*(W+cap)+3*gap}"><rect width="100%" height="100%" fill="#ece6e2"/><defs><clipPath id="cp"><rect width="{W}" height="{W}"/></clipPath></defs>']
for n,(t,b) in enumerate(panels):
    x=gap+(n%cols)*(W+gap); y=gap+(n//cols)*(W+cap+gap)
    svg.append(f'<g transform="translate({x},{y})"><g clip-path="url(#cp)">{b}</g><text x="0" y="{W+26}" font-size="17" font-family="Shippori Mincho B1, serif" fill="#2b2327">{t}</text></g>')
svg.append("</svg>")
open("sheet2.html","w").write('<html><body style="margin:0">'+"".join(svg)+"</body></html>")
