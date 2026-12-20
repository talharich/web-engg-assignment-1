import math
ns={}
exec(open("gen3.py").read(),ns)
g=ns['g']; PAPER=ns['PAPER']; INK=ns['INK']; MADL=ns['MADL']
P=g['P']; sh=g['sh']; circ=g['circ']; polar=g['polar']; rosette=g['rosette']; leaf=g['leaf']; small_leaf=g['small_leaf']
fan=g['fan']; grow=g['grow']; vine=g['vine']; curl_center=g['curl_center']; islimi2=g['islimi2']
NAVY=g['NAVY']; MAD=g['MAD']; IVORY=g['IVORY']
exec('def islimi2(f,seed,D=130,A=24,rowH=96,scl=1.0,abr=True):\n    back="";mid="";front=""\n    rows=range(-1,int(400/(rowH*scl))+2)\n    for j in rows:\n        y0=j*rowH; xo=(D/2 if j%2 else 0)-D\n        layer=j%2\n        col=f[\'vine\'] if layer==0 else f.get(\'vine2\',f[\'leafA\'])\n        wd=2.2 if layer==0 else 1.6\n        wave=[(x,y0+A*math.sin(math.pi*(x-xo)/D)) for x in range(int(xo)-10,int(520/scl),3)]\n        v=vine([(x,y,0) for x,y in wave],col,f[\'edge\'],wd)\n        if layer==0: mid+=v\n        else: back+=v\n        k=0\n        x=xo+D/2\n        while x<520/scl:\n            up = (k%2==1)\n            cy=y0+(-A if up else A)\n            sign=-1 if up else 1\n            for dirn in [1,-1]:\n                sp=grow(x,cy,(0.25 if dirn==1 else math.pi-0.25)*1,0.008,0.024,138,sign*dirn)\n                vv=vine(sp,col,f[\'edge\'],wd*0.85)\n                if layer==0: mid+=vv\n                else: back+=vv\n                ex,ey=curl_center(sp)\n                front+=rosette(ex,ey,6.5,8,f[\'rosA\'],f[\'edge\'],f[\'rosC\'],0.7,0,f[\'rosB\'])\n                for jj in range(10,110,11):\n                    lx,ly,lp=sp[jj]; front+=small_leaf(lx,ly,lp+sign*dirn*(0.9 if (jj//11)%2 else -2.2),11,5,f[\'leafA\'] if (jj//11)%2 else f[\'leafB\'],f[\'edge\'])\n                bx,by,bp=sp[44]\n                br=grow(bx,by,bp,0.02,0.05,40,-sign*dirn)\n                mid+=vine(br,col,f[\'edge\'],wd*0.6)\n                cx2,cy2=curl_center(br)\n                front+=rosette(cx2,cy2,4,5,f[\'budA\'],f[\'edge\'],f[\'rosC\'],0.9)\n                tx,ty,tp=sp[80]\n                front+=fan(tx,ty,14,tp-sign*dirn*1.57,[f[\'fanA\'],f[\'fanB\'],f[\'fanC\']],f[\'edge\'],9)\n            for t in [0.3,0.7]:\n                lx=x+D*t; ly=y0+A*math.sin(math.pi*(lx-xo)/D)\n                ang=math.atan(A*math.pi/D*math.cos(math.pi*(lx-xo)/D))\n                front+=small_leaf(lx,ly,ang+(0.9 if up else -0.9),12,5,f[\'leafB\'],f[\'edge\'])\n            front+=rosette(x+D/2,y0,9,8,f[\'rosA\'],f[\'edge\'],f[\'rosC\'],0.7,0,f[\'rosB\'])\n            x+=D; k+=1\n    bg=f\'<rect width="400" height="400" fill="{f["field"]}"/>\'+(abrash(400,400,f[\'abr\'],seed) if abr else "")\n    return bg+f\'<g transform="scale({scl})">{back}{mid}{front}</g>\'\n',g); islimi2=g['islimi2']
BG=f'<rect width="400" height="400" fill="{PAPER}"/>'
def ground(): return ns['paperbg'](islimi2(g['isl_ivory'],21,scl=0.62,abr=False))
def blank(cx,cy,f): return f'<path d="{P(polar(cx,cy,f,720))}" fill="{PAPER}"/>'

# A. Islimi bandi: two vines interlacing over-under, spirals off each crest
def bandi():
    s=BG; over=""
    D=140;A=30
    for j,y0 in enumerate(range(-40,460,118)):
        xo=-D+(D/2 if j%2 else 0)
        for k,sg in enumerate([1,-1]):
            pts=[(x,y0+sg*A*math.sin(math.pi*(x-xo)/D),0) for x in range(int(xo),520,2)]
            s+=vine(pts,"x","x",2.4)
            cr=xo+D/2; n=0
            while cr<520:
                cy=y0+sg*A*math.sin(math.pi*(cr-xo)/D); up=cy<y0
                tilt=(-0.6 if up else 0.6)*(1 if sg>0 else -1)
                sp=grow(cr,cy,(0 if sg>0 else math.pi)+tilt,0.02,0.035,78,(-1 if up else 1)*(1 if sg>0 else -1))
                s+=vine(sp,"x","x",1.5)
                cx,cy2=curl_center(sp); s+=rosette(cx,cy2,6,8,IVORY,NAVY,MAD,0.7)
                for jj in range(10,60,12):
                    lx,ly,lp=sp[jj]; s+=small_leaf(lx,ly,lp+(0.9 if (jj//12)%2 else -2.3),11,5,IVORY,NAVY)
                tx,ty,tp=sp[30]
                s+=fan(tx,ty,11,tp+(1.57 if up else -1.57)*(1 if sg>0 else -1),[IVORY,MAD,IVORY],NAVY,7)
                for t in [0.25,0.75]:
                    lx=cr-D/2+D*t; ly=y0+sg*A*math.sin(math.pi*(lx-xo)/D)
                    s+=rosette(lx,ly-sg*14,5,6,MAD,NAVY,NAVY,0.8)
                cr+=D; n+=1
        # over-under at crossings: re-draw short segments of alternate vine on top
        x=xo; k=0
        while x<520:
            sg=1 if k%2 else -1
            seg=[(xx,y0+sg*A*math.sin(math.pi*(xx-xo)/D),0) for xx in [x+d for d in range(-16,17,2)]]
            over+=vine(seg,"x","x",2.4)
            over+=rosette(x,y0,0,4,IVORY,NAVY,NAVY) if False else ""
            x+=D; k+=1
    return s+over

# B. Toranj with pendants (your 1st pic)
def toranj():
    s=ground(); cx,cy=200,200
    def body(t,grow_=0):
        a,b=92+grow_,128+grow_
        base=a*b/math.sqrt((b*math.cos(t))**2+(a*math.sin(t))**2)
        return base*(1+0.075*abs(math.sin(6*t))**0.55)
    s+=blank(cx,cy,lambda t:body(t,8))
    inner=ns['paperbg'](islimi2(g['isl_ivory'],22,D=96,A=16,rowH=70,scl=0.75,abr=False)).replace(BG,"")
    cp=P(polar(cx,cy,lambda t:body(t,-10),720))
    s+=f'<defs><clipPath id="tj"><path d="{cp}"/></clipPath></defs><g clip-path="url(#tj)">{inner}</g>'
    s+=sh(P(polar(cx,cy,lambda t:body(t,4),720)),"none",MAD,1.1)
    s+=sh(P(polar(cx,cy,body,720)),"none",NAVY,1.3)
    s+=sh(P(polar(cx,cy,lambda t:body(t,-10),720)),"none",NAVY,0.8)
    s+=blank(cx,cy,lambda t:62+8*abs(math.cos(8*t)))
    s+=sh(P(polar(cx,cy,lambda t:62+8*abs(math.cos(8*t)),720)),"none",MAD,1)
    for k in range(12):
        a=k*math.pi/6+math.pi/12; r=50
        s+=rosette(cx+r*math.cos(a),cy+r*math.sin(a),5,6,IVORY if k%2 else MAD,NAVY,NAVY,0.8)
    s+=blank(cx,cy,lambda t:34+6*abs(math.cos(8*t)))
    s+=sh(P(polar(cx,cy,lambda t:34+6*abs(math.cos(8*t)),720)),"none",NAVY,1)
    s+=rosette(cx,cy,26,16,IVORY,NAVY,MAD,0.9,0,IVORY)
    s+=rosette(cx,cy,9,8,MAD,NAVY,NAVY,0.8)
    # pendants
    for sgn in [1,-1]:
        y=cy-sgn*168
        s+=sh(P([(cx-34,cy-sgn*124),(cx,y-sgn*4),(cx+34,cy-sgn*124)]),IVORY,NAVY,1.1)
        s+=fan(cx,cy-sgn*140,30,-sgn*math.pi/2,[IVORY,MAD,IVORY],NAVY,9)
        s+=sh(P([(cx,y-sgn*36),(cx+9,y-sgn*26),(cx,y-sgn*14),(cx-9,y-sgn*26)]),IVORY,NAVY,1)
        s+=circ(cx,y-sgn*44,4,NAVY)
    return s

# C. Lachak: quarter medallion for a card corner
def lachak():
    s=ground()+f'<path d="M0,0 L272,0 A272,272 0 0 1 0,272 Z" fill="{PAPER}"/>'
    outer=lambda t:250+14*abs(math.sin(10*t))**0.6
    def arc(f,c,w):
        pts=[(f(math.radians(i/4))*math.cos(math.radians(i/4)),f(math.radians(i/4))*math.sin(math.radians(i/4))) for i in range(0,361)]
        return sh(P([(0,0)]+pts),"none",c,w)
    s+=arc(outer,NAVY,1.3)+arc(lambda t:outer(t)-6,MAD,0.9)
    for k in range(10):
        a=(k+0.5)*math.pi/20
        s+=fan(232*math.cos(a),232*math.sin(a),17,a+math.pi,[IVORY,MAD,IVORY],NAVY,7)
    s+=arc(lambda t:205,NAVY,1)
    for k in range(9):
        a=(k+0.5)*math.pi/18
        s+=rosette(180*math.cos(a),180*math.sin(a),8,8,IVORY if k%2 else MAD,NAVY,NAVY,0.7)
        a2=a+math.pi/36
        if k<8: s+=small_leaf(165*math.cos(a2),165*math.sin(a2),a2+1.9,14,6,IVORY,NAVY)
    s+=arc(lambda t:150+8*abs(math.cos(8*t)),NAVY,1.1)
    for k in range(7):
        a=(k+0.5)*math.pi/14
        s+=fan(108*math.cos(a),108*math.sin(a),16,a,[IVORY,MAD,IVORY],NAVY,7)
    s+=arc(lambda t:58+6*abs(math.cos(8*t)),MAD,1)
    s+=f'<g>{rosette(0,0,42,16,IVORY,NAVY,MAD,0.9,0,IVORY)}</g>'
    return s

# D. Cloud band (chi)
def cloudband():
    s=BG
    def band(x,y,rot,sc=1):
        pts=[]
        a=grow(0,0,0,0.006,0.045,74,1); b=grow(0,0,math.pi,0.006,0.045,74,1)
        line=[(p[0],p[1]) for p in b[::-1]]+[(p[0],p[1]) for p in a]
        ca,sa=math.cos(rot),math.sin(rot)
        L=[(x+sc*(px*ca-py*sa),y+sc*(px*sa+py*ca),0) for px,py in line]
        out=f'<path d="{P([(p[0],p[1]) for p in L],False)}" fill="none" stroke="{INK}" stroke-width="13" stroke-linecap="round"/>'
        out+=f'<path d="{P([(p[0],p[1]) for p in L],False)}" fill="none" stroke="{PAPER}" stroke-width="10.4" stroke-linecap="round"/>'
        out+=f'<path d="{P([(p[0],p[1]) for p in L],False)}" fill="none" stroke="{MADL}" stroke-width="0.9" stroke-dasharray="1 0"/>'
        return out
    for j in range(-1,5):
        for i in range(-1,4):
            x=i*140+(70 if j%2 else 0)+40; y=j*96+30
            s+=band(x,y,(0.35 if j%2 else -0.35))
            s+=rosette(x+70,y+2,8,8,IVORY,NAVY,MAD,0.7)
            for d in [-1,1]:
                s+=small_leaf(x+70+d*9,y+2,math.pi/2*(1-d)+d*0.3,12,5,IVORY,NAVY)
    return s

# E. Khatai blossom sampler
def khatai():
    s=BG; cells=[(70+i*130,70+j*130) for j in range(3) for i in range(3)]
    def lotus(x,y,R):
        o=fan(x,y+R*0.4,R,-math.pi/2,[IVORY,MAD,IVORY],NAVY,9)
        o+=sh(f"M{x-R*0.55},{y+R*0.45} Q{x},{y+R*0.1} {x+R*0.55},{y+R*0.45} Q{x},{y+R*0.75} {x-R*0.55},{y+R*0.45} Z",IVORY,NAVY,1)
        return o+sh(P([(x,y+R*0.6),(x,y+R*1.1)],False),"none",NAVY,1)
    def peony(x,y,R):
        o=""
        for k,(rr,n) in enumerate([(R,10),(R*0.75,8),(R*0.5,6)]):
            o+=rosette(x,y,rr,n,IVORY if k!=1 else MAD,NAVY,NAVY,0.5,k*0.3)
        return o+circ(x,y,R*0.15,MAD)
    def bud(x,y,R):
        o=sh(f"M{x},{y-R} C{x+R*0.6},{y-R*0.3} {x+R*0.5},{y+R*0.4} {x},{y+R*0.5} C{x-R*0.5},{y+R*0.4} {x-R*0.6},{y-R*0.3} {x},{y-R} Z",IVORY,NAVY,1.1)
        o+=sh(f"M{x},{y-R*0.6} C{x+R*0.3},{y-R*0.2} {x+R*0.25},{y+R*0.2} {x},{y+R*0.3} C{x-R*0.25},{y+R*0.2} {x-R*0.3},{y-R*0.2} {x},{y-R*0.6} Z",MAD,MAD,0.9)
        for d in [-1,1]: o+=small_leaf(x,y+R*0.45,math.pi/2-d*1.1,R*0.8,R*0.35,IVORY,NAVY)
        return o+sh(P([(x,y+R*0.5),(x,y+R*1.05)],False),"none",NAVY,1)
    def splitleaf(x,y,R):
        o=leaf((x-R,y+R*0.6),(x-R*0.2,y-R*1.2),(x+R,y-R*0.2),R*0.28,IVORY,NAVY,MAD,0.3,7)
        o+=leaf((x-R,y+R*0.6),(x+R*0.4,y+R*0.4),(x+R*0.9,y+R*0.55),R*0.18,IVORY,NAVY,None,0,5)
        return o
    def pomegranate(x,y,R):
        o=sh(P(polar(x,y+R*0.15,lambda t:R*0.7*(1+0.04*math.sin(9*t)),180)),IVORY,NAVY,1.1)
        o+=fan(x,y-R*0.5,R*0.45,-math.pi/2,[IVORY,MAD,IVORY],NAVY,7)
        for k in range(7):
            a=k*2*math.pi/7; o+=circ(x+R*0.35*math.cos(a),y+R*0.15+R*0.35*math.sin(a),R*0.09,MAD,NAVY)
        return o+circ(x,y+R*0.15,R*0.09,MAD,NAVY)
    def cypress(x,y,R):
        o=leaf((x,y+R),(x+R*0.9,y),(x,y-R*1.1),R*0.32,IVORY,NAVY,None,0.25,10)
        o+=leaf((x,y+R),(x-R*0.9,y),(x,y-R*1.1),R*0.32,IVORY,NAVY,None,0.25,10)
        o+=sh(P([(x,y+R),(x,y-R*0.9)],False),"none",MAD,1)
        return o
    def rose12(x,y,R): return rosette(x,y,R,12,IVORY,NAVY,MAD,0.9,0,IVORY)+rosette(x,y,R*0.35,6,MAD,NAVY,NAVY,0.8)
    def tulip(x,y,R):
        o=""
        for d in [-1,0,1]:
            o+=leaf((x,y+R*0.4),(x+d*R*0.9,y-R*0.2),(x+d*R*0.45,y-R),R*0.25,IVORY if d else MAD,NAVY,None,0)
        return o+sh(P([(x,y+R*0.4),(x,y+R*1.05)],False),"none",NAVY,1)+small_leaf(x,y+R*0.8,-0.5,R*0.6,R*0.25,IVORY,NAVY)
    def shah(x,y,R):
        return fan(x,y+R*0.5,R*1.05,-math.pi/2,[IVORY,MAD,IVORY],NAVY,11)+rosette(x,y-R*0.05,R*0.25,8,MAD,NAVY,NAVY,0.8)
    for (x,y),fn in zip(cells,[lotus,peony,bud,splitleaf,shah,pomegranate,cypress,rose12,tulip]):
        s+=fn(x,y,40)
    return s

exec('def herati(pal, seed):\n    f=pal\n    u=""\n    q=""\n    q+=leaf((54,-4),(52,-46),(6,-40),7.2,f[\'leaf\'],f[\'line\'],f[\'rib\'],0.55,10,1.0)\n    u+=f\'<g id="hq{seed}">{q}</g>\'\n    unit=\'\'.join(f\'<use href="#hq{seed}" transform="scale({sx},{sy})"/>\' for sx,sy in [(1,1),(-1,1),(1,-1),(-1,-1)])\n    dia=[(0,-29),(46,0),(0,29),(-46,0)]\n    unit+=sh(P(dia),f[\'dia\'],f[\'line\'],1.2)\n    unit+=sh(P([(x*0.74,y*0.74) for x,y in dia]),"none",f[\'diaLine\'],1.1)\n    for x,y in [(0,-12),(0,12),(-24,0),(24,0)]:\n        unit+=circ(x,y,1.8,f[\'dot\'])\n    unit+=rosette(0,0,12,8,f[\'ros\'],f[\'line\'],f[\'rosC\'],0.7,0,f[\'rosIn\'])\n    for x,y in [(46,0),(-46,0)]:\n        unit+=rosette(x,y,8,4,f[\'flo\'],f[\'line\'],f[\'floC\'],0.9,math.pi/4)\n    for x,y in [(0,-29),(0,29)]:\n        unit+=rosette(x,y,6,4,f[\'flo2\'],f[\'line\'],f[\'floC\'],0.9)\n    gap=rosette(0,0,9,6,f[\'gap\'],f[\'line\'],f[\'gapC\'],0.8)\n    for a in range(4):\n        ang=a*math.pi/2+math.pi/4\n        gap+=small_leaf(9*math.cos(ang),9*math.sin(ang),ang,11,5,f[\'gapLeaf\'],f[\'line\'])\n    dots=\'\'.join(circ(x,y,1.7,f[\'dot\']) for x,y in [(-3,-3),(3,-3),(-3,3),(3,3)])\n    tiles=""\n    A=(132,0); B=(66,86)\n    for i in range(-7,8):\n        for j in range(-7,8):\n            x=i*A[0]+j*B[0]; y=j*B[1]\n            if -470<x<470 and -470<y<470:\n                tiles+=f\'<g transform="translate({x:.1f},{y:.1f})">{unit}</g>\'\n                tiles+=f\'<g transform="translate({x+66:.1f},{y:.1f})">{gap}</g>\'\n                tiles+=f\'<g transform="translate({x+33:.1f},{y+43:.1f})">{dots}</g>\'\n                tiles+=f\'<g transform="translate({x-33:.1f},{y+43:.1f})">{dots}</g>\'\n    return f\'<defs>{u}</defs><rect width="400" height="400" fill="{f["field"]}"/>{abrash(400,400,f["abr"],seed)}<g transform="translate(200,200)">{tiles}</g>\'\n\n',g)
# F. Herati, finer and denser
def herati_fine():
    h=ns['paperbg'](g['herati'](g['hamadan'],31))
    return BG+f'<g transform="translate(200,200) scale(0.62) translate(-200,-200)">{h.replace(BG,"")}</g>'

# G. Shah Abbasi in scrolls
def shah_scroll():
    s=BG; cx,cy=200,250
    for sgn in [1,-1]:
        for (sx,sy,ph,L,k0) in [(cx,cy+60,-math.pi/2+sgn*0.75,300,0.003)]:
            sp=grow(sx,sy,ph,k0,0.012,L,sgn)
            s+=vine(sp,"x","x",1.8)
            for jj in range(14,len(sp)-30,16):
                x,y,p=sp[jj]; s+=small_leaf(x,y,p+sgn*(0.9 if (jj//16)%2 else -2.2),12,5,IVORY,NAVY)
            for fr in [0.35,0.65]:
                x,y,p=sp[int(len(sp)*fr)]
                br=grow(x,y,p,0.02,0.05,40,-sgn)
                s+=vine(br,"x","x",1.2)
                bx,by=curl_center(br); s+=rosette(bx,by,6,8,IVORY,NAVY,MAD,0.7)
            x,y=curl_center(sp)
            s+=rosette(x,y,9,8,MAD,NAVY,NAVY,0.7,0,IVORY)
            ex,ey,ep=sp[int(len(sp)*0.8)]
            s+=fan(ex,ey,14,ep-sgn*1.57,[IVORY,MAD,IVORY],NAVY,7)
    s+=fan(cx,cy,135,-math.pi/2,[IVORY,MAD,IVORY],NAVY,13)
    s+=fan(cx,cy,62,-math.pi/2,[IVORY,MAD,IVORY],NAVY,9)
    s+=sh(f"M{cx},{cy-150} C{cx+30},{cy-110} {cx+30},{cy-50} {cx},{cy-20} C{cx-30},{cy-50} {cx-30},{cy-110} {cx},{cy-150} Z",IVORY,NAVY,1.2)
    s+=rosette(cx,cy-85,15,8,MAD,NAVY,NAVY,0.7,0,IVORY)
    s+=rosette(cx,cy-123,6,6,IVORY,NAVY,NAVY,0.8)+rosette(cx,cy-48,6,6,IVORY,NAVY,NAVY,0.8)
    s+=sh(f"M{cx-46},{cy+18} Q{cx},{cy-14} {cx+46},{cy+18} Q{cx},{cy+40} {cx-46},{cy+18} Z",IVORY,NAVY,1.1)
    s+=sh(P([(cx,cy+30),(cx,cy+90)],False),"none",NAVY,1.2)
    s+=circ(cx,cy-160,5,NAVY)
    return s

# H. Mina Khani, dense
def minakhani():
    s=BG; S=72; core=""
    for i in range(-4,6):
        for j in range(-4,6):
            x,y=i*S,j*S
            core+=f'<circle cx="{x+S/2}" cy="{y+S/2}" r="{S/math.sqrt(2):.2f}" fill="none" stroke="{INK}" stroke-width="2.6"/><circle cx="{x+S/2}" cy="{y+S/2}" r="{S/math.sqrt(2):.2f}" fill="none" stroke="{PAPER}" stroke-width="1.1"/>'
    for i in range(-4,6):
        for j in range(-4,6):
            x,y=i*S,j*S
            core+=rosette(x,y,17,8,IVORY,NAVY,MAD,0.7,0,IVORY)
            core+=rosette(x+S/2,y+S/2,10,4,MAD,NAVY,NAVY,0.9,math.pi/4)
            for k in range(4):
                a=k*math.pi/2+math.pi/4
                core+=small_leaf(x+S/2+10*math.cos(a),y+S/2+10*math.sin(a),a,10,4,IVORY,NAVY)
            for dx,dy,a in [(S/2,0,0),(0,S/2,math.pi/2)]:
                core+=rosette(x+dx,y+dy,5,6,IVORY,NAVY,NAVY,0.8)
                core+=small_leaf(x+dx,y+dy,a+0.6,9,4,IVORY,NAVY)+small_leaf(x+dx,y+dy,a+math.pi+0.6,9,4,IVORY,NAVY)
    return s+f'<g transform="translate(200,200) rotate(45)">{core}</g>'

panels=[("Islimi bandi, two vines interlacing",bandi()),("Toranj medallion with pendants, your 1st pic",toranj()),("Lachak, quarter medallion for a corner",lachak()),("Cloud bands",cloudband()),
        ("Khatai blossoms, 9 flower types",khatai()),("Herati, finer and denser",herati_fine()),("Shah Abbasi in scrolls",shah_scroll()),("Mina Khani, dense",minakhani())]
W=400;gap=26;cap=40;cols=4
svg=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{cols*W+(cols+1)*gap}" height="{2*(W+cap)+3*gap}"><rect width="100%" height="100%" fill="#ece6e2"/><defs><clipPath id="cp4"><rect width="{W}" height="{W}"/></clipPath></defs>']
for n,(t,b) in enumerate(panels):
    x=gap+(n%cols)*(W+gap); y=gap+(n//cols)*(W+cap+gap)
    svg.append(f'<g transform="translate({x},{y})"><g clip-path="url(#cp4)">{b}</g><rect width="{W}" height="{W}" fill="none" stroke="#2b232722"/><text x="0" y="{W+26}" font-size="17" font-family="Shippori Mincho B1, serif" fill="#2b2327">{t}</text></g>')
svg.append("</svg>")
open("sheet4.html","w").write('<html><body style="margin:0">'+"".join(svg)+"</body></html>")
