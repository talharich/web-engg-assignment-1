import math, random
src=open("gen2.py").read()
pre=src[:src.index("panels=[")]
isl2=src[src.index("def islimi2("):src.index("panels[3]=")]
g={}
exec(pre,g); exec(isl2,g)
INK="#2b2327"; MADL="#9E2B25"; PAPER="#f7f3f0"
REDS={g['MAD'],g['RED'],"#a8382f","#c9553d",g['ORANGE'],g['ROSE']}
DARK={g['NAVY'],g['BLUE'],g['DBR'],g['OLIVE'],"#2b4d3a","#3c5a7a","#6d8796"}
def lc(c): return MADL if c in REDS else INK
def sh(d, fill="none", stroke="none", w=1.0, op=1):
    if fill=="none":
        return f'<path d="{d}" fill="none" stroke="{lc(stroke) if stroke!="none" else "none"}" stroke-width="{max(0.7,w)}" stroke-linejoin="round" stroke-linecap="round"/>'
    sc = lc(stroke) if stroke!="none" else lc(fill)
    sw = max(0.75,w) if stroke!="none" else 0.75
    if fill in REDS and stroke!="none": sc=MADL
    return f'<path d="{d}" fill="{PAPER}" stroke="{sc}" stroke-width="{sw}" stroke-linejoin="round" stroke-linecap="round"/>'
def circ(x,y,r,fill,stroke="none",w=1):
    if r<2.6: return f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r:.2f}" fill="{lc(fill)}"/>'
    return f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r:.2f}" fill="{PAPER}" stroke="{lc(fill) if stroke=="none" else lc(stroke)}" stroke-width="0.8"/>'
def vine(pts,col,edge,w):
    d=g['P']([(p[0],p[1]) for p in pts],False)
    return f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{w+1.7:.2f}" stroke-linecap="round"/><path d="{d}" fill="none" stroke="{PAPER}" stroke-width="{max(0.4,w-0.3):.2f}" stroke-linecap="round"/>'
def abrash(*a,**k): return ""
for k,v in dict(sh=sh,circ=circ,vine=vine,abrash=abrash).items(): g[k]=v
def paperbg(s):
    import re
    return re.sub(r'<rect width="400" height="400" fill="[^"]+"/>', f'<rect width="400" height="400" fill="{PAPER}"/>', s)

herati_l=paperbg(g['herati'](g['hamadan'],11))
isl_l=paperbg(g['islimi2'](g['isl_blue'],12,D=118,A=22,rowH=84))
# medallion on islimi ground
medfull=g['medallion']()
med_tail=medfull[medfull.index('</g>',medfull.rindex('translate(-60,-40)'))+4:]
med_l=paperbg(g['islimi2'](g['isl_ivory'],13,scl=0.78,abr=False))+med_tail
boteh_l=paperbg(g['boteh_panel']())
# big herati unit close-up
q=g['leaf']((54,-4),(52,-46),(6,-40),7.2,"x",g['NAVY'],g['ROSE'],0.55,10,1.0)
dia=[(0,-29),(46,0),(0,29),(-46,0)]
u=''.join(f'<g transform="scale({sx},{sy})">{q}</g>' for sx,sy in [(1,1),(-1,1),(1,-1),(-1,-1)])
u+=sh(g['P'](dia),g['NAVY'],g['NAVY'],1.2)+sh(g['P']([(x*0.74,y*0.74) for x,y in dia]),"none",g['NAVY'],0.9)
u+=sh(g['P']([(x*0.5,y*0.5) for x,y in dia]),"none",g['MAD'],0.8)
u+=g['rosette'](0,0,12,8,g['IVORY'],g['NAVY'],g['MAD'],0.7,0,g['ROSE'])
for x,y in [(46,0),(-46,0)]: u+=g['rosette'](x,y,8,4,g['ROSE'],g['NAVY'],g['NAVY'],0.9,math.pi/4)
for x,y in [(0,-29),(0,29)]: u+=g['rosette'](x,y,6,4,g['IVORY'],g['NAVY'],g['NAVY'],0.9)
for x,y in [(0,-14),(0,14),(-26,0),(26,0)]: u+=circ(x,y,1.8,g['NAVY'])
herati_big=f'<rect width="400" height="400" fill="{PAPER}"/><g transform="translate(200,200) scale(3.2)">{u}</g>'

g1={}
exec(open("gen.py").read(),g1)
V1={t:b for t,sub,b in g1['panels']}
def v1panel(title):
    return f'<rect width="400" height="400" fill="{PAPER}"/><defs><clipPath id="c1"><rect width="360" height="360"/></clipPath></defs><g transform="scale({400/360})"><g clip-path="url(#c1)">{V1[title]}</g></g>'
panels=[("Herati, from your Hamadan pic",herati_l),("Herati, one unit up close",herati_big),("Islimi, from your 1st pic",isl_l),("Nain medallion, from your 2nd pic",med_l),
        ("Boteh, from your 4th pic",boteh_l),("Shah Abbasi palmette",v1panel("Shah Abbasi palmette")),("Mina Khani",v1panel("Mina Khani")),("Ardabil medallion",v1panel("Ardabil medallion"))]
W=400;gap=26;cap=40;cols=4
svg=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{cols*W+(cols+1)*gap}" height="{2*(W+cap)+3*gap}"><rect width="100%" height="100%" fill="#ece6e2"/><defs><clipPath id="cp"><rect width="{W}" height="{W}"/></clipPath><clipPath id="cp2"><rect width="{W}" height="{W}"/></clipPath></defs>']
for n,(t,b) in enumerate(panels):
    x=gap+(n%cols)*(W+gap); y=gap+(n//cols)*(W+cap+gap)
    svg.append(f'<g transform="translate({x},{y})"><g clip-path="url(#cp2)">{b}</g><rect width="{W}" height="{W}" fill="none" stroke="#2b232722"/><text x="0" y="{W+26}" font-size="17" font-family="Shippori Mincho B1, serif" fill="#2b2327">{t}</text></g>')
svg.append("</svg>")
open("sheet3.html","w").write('<html><body style="margin:0">'+"".join(svg)+"</body></html>")
