import math, re, os
ns4={}
exec(open("gen4.py").read(),ns4)
ns=ns4['ns']; g=ns4['g']; PAPER=ns['PAPER']; INK=ns['INK']
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),"../../public/patterns"); os.makedirs(OUT,exist_ok=True)
def rdp(pts,eps):
    if len(pts)<3: return pts
    keep=[False]*len(pts); keep[0]=keep[-1]=True; st=[(0,len(pts)-1)]
    while st:
        a,b=st.pop(); ax,ay=pts[a]; bx,by=pts[b]; dx,dy=bx-ax,by-ay; L=math.hypot(dx,dy) or 1e-9
        best,bi=0,-1
        for i in range(a+1,b):
            px,py=pts[i]; d=abs(dy*(px-ax)-dx*(py-ay))/L if L>1e-6 else math.hypot(px-ax,py-ay)
            if d>best: best,bi=d,i
        if best>eps: keep[bi]=True; st+=[(a,bi),(bi,b)]
    return [p for p,k in zip(pts,keep) if k]
def simp(m):
    d=m.group(1)
    if re.search(r'[QCAqca]',d): return m.group(0)
    closed=d.rstrip().endswith('Z')
    nums=re.findall(r'-?\d+\.?\d*',d); pts=[(float(nums[i]),float(nums[i+1])) for i in range(0,len(nums)-1,2)]
    pts=rdp(pts,0.18)
    out="M"+" ".join(f"{x:.1f},{y:.1f}" for x,y in pts)+(" Z" if closed else "")
    return f'd="{out}"'
def tidy(s):
    s=re.sub(r'(?<=\s)d="([^"]*)"',simp,s)
    s=re.sub(r'(\d+\.\d)\d+', r'\1', s)
    return s.replace(' stroke-linejoin="round" stroke-linecap="round"','').replace('<path ','<path stroke-linejoin="round" stroke-linecap="round" ' if False else '<path ')
def save(name, vb, body):
    s=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" stroke-linejoin="round" stroke-linecap="round">{tidy(body)}</svg>'
    open(f"{OUT}/{name}.svg","w").write(s); print(name, len(s)//1024, "KB")
BG=ns4['BG']

# --- Herati tile: keep only units near one period window (132 x 172) ---
h=g['herati'](g['hamadan'],11)
defs=h[:h.index('</defs>')+7]
keep=[]
for m in re.finditer(r'<g transform="translate\(([-\d.]+),([-\d.]+)\)">(.*?)</g>', h[h.index('<g transform="translate(200,200)">')+34:]):
    x,y=float(m.group(1)),float(m.group(2))
    if -90<x<222 and -90<y<262: keep.append(m.group(0))
save("herati","0 0 132 172",defs+"".join(keep))

# --- Mina Khani tile: square period S*sqrt2 in the rotated frame ---
S=72; R=S*math.sqrt(2); rot=lambda x,y:((x-y)/math.sqrt(2),(x+y)/math.sqrt(2))
P=g['P']; sh=g['sh']; rosette=g['rosette']; small_leaf=g['small_leaf']
NAVY=g['NAVY']; MAD=g['MAD']; IVORY=g['IVORY']
near=lambda x,y,m=60:-m<rot(x,y)[0]<R+m and -m<rot(x,y)[1]<R+m
circ_s=""; flow=""
for i in range(-3,6):
    for j in range(-3,6):
        x,y=i*S,j*S
        if near(x+S/2,y+S/2,80):
            circ_s+=f'<circle cx="{x+S/2}" cy="{y+S/2}" r="{S/math.sqrt(2):.2f}" fill="none" stroke="{INK}" stroke-width="2.6"/><circle cx="{x+S/2}" cy="{y+S/2}" r="{S/math.sqrt(2):.2f}" fill="none" stroke="{PAPER}" stroke-width="1.1"/>'
        if near(x,y): flow+=rosette(x,y,17,8,IVORY,NAVY,MAD,0.7,0,IVORY)
        if near(x+S/2,y+S/2):
            flow+=rosette(x+S/2,y+S/2,10,4,MAD,NAVY,NAVY,0.9,math.pi/4)
            for k in range(4):
                a=k*math.pi/2+math.pi/4
                flow+=small_leaf(x+S/2+10*math.cos(a),y+S/2+10*math.sin(a),a,10,4,IVORY,NAVY)
        for dx,dy,a in [(S/2,0,0),(0,S/2,math.pi/2)]:
            if near(x+dx,y+dy):
                flow+=rosette(x+dx,y+dy,5,6,IVORY,NAVY,NAVY,0.8)
                flow+=small_leaf(x+dx,y+dy,a+0.6,9,4,IVORY,NAVY)+small_leaf(x+dx,y+dy,a+math.pi+0.6,9,4,IVORY,NAVY)
save("mina-khani",f"0 0 {R:.3f} {R:.3f}",f'<g transform="rotate(45)">{circ_s}{flow}</g>')

# --- single pieces ---
ns4['ground']=lambda:""
_src=open("gen2.py").read(); _isl=_src[_src.index("def islimi2("):_src.index("panels[3]=")]
_tj={}; exec("import math\n"+_isl.replace("rows=range(-1,int(400/rowH)+2)","rows=range(1,7)").replace("x=xo+D/2\n","x=xo+D/2\n        while x<110: x+=D; k+=1\n").replace("while x<520:","while x<400:").replace("range(int(xo)-10,520,3)","range(int(xo)-10,420,3)"),{**g,**_tj},_tj)
ns4['islimi2']=_tj['islimi2']
t=ns4['toranj']().replace(BG,"")
save("toranj","70 -18 260 436",f'<defs><clipPath id="vb"><rect x="70" y="-18" width="260" height="436"/></clipPath></defs><g clip-path="url(#vb)">{t}</g>')
l=ns4['lachak']()
l=l.replace(f'<path d="M0,0 L272,0 A272,272 0 0 1 0,272 Z" fill="{PAPER}"/>',"")
save("lachak","0 0 280 280",l)
save("nain-medallion","42 42 316 316",ns['med_tail'])
save("shah-abbasi","40 70 320 290",ns4['shah_scroll']().replace(BG,""))

# --- Islimi tile: period 2D x 2rowH ---
src=open("gen2.py").read()
isl=src[src.index("def islimi2("):src.index("panels[3]=")]
isl=isl.replace("rows=range(-1,int(400/rowH)+2)","rows=range(-1,4)").replace("while x<520:","while x<330:").replace("range(int(xo)-10,520,3)","range(int(xo)-10,330,3)")
exec(isl,g)
D,A,rH=118,22,84
body=g['islimi2'](g['isl_blue'],12,D=D,A=A,rowH=rH,abr=False)
body=re.sub(r'<rect width="400" height="400" fill="[^"]+"/>','',body)
save("islimi",f"0 0 {2*D} {2*rH}",body)

