# Baut eine ZONE-ZERO-Karte aus OpenStreetMap (optional mit amtlichen LoD2-Gebäuden).
# Aufruf: python3 tools/build_map.py karte.json   (Beispiel: tools/alexanderplatz.json)
import xml.etree.ElementTree as ET, math, json, random, sys, glob
from PIL import Image, ImageDraw
from collections import deque
CFG=json.load(open(sys.argv[1]))
r=ET.parse(CFG['osm']).getroot()
nodes={}; trees=[]
for n in r.iter('node'):
    nodes[n.get('id')]=(float(n.get('lat')),float(n.get('lon')))
    if any(x.get('k')=='natural' and x.get('v')=='tree' for x in n.iter('tag')): trees.append(n.get('id'))
LAT0,LON0=CFG['lat0'],CFG['lon0']; SX,SZ=CFG.get('sx',0),CFG.get('sz',0)   # Verschiebung: Spielfeldmitte = 0,0
def xy(ll): return (round((ll[1]-LON0)*111320*math.cos(math.radians(LAT0))+SX,1), round(-(ll[0]-LAT0)*110574+SZ,1))
HW=CFG['hw']; HD=CFG['hd']  # Spielfeld halbe Breite/Tiefe
LOD2=CFG.get('lod2'); OSMB=[]; LM=[]; GL=[]
LIM=700
def inlim(pts): return any(abs(p[0])<LIM and abs(p[1])<LIM for p in pts)
B=[];R=[];A=[];T=[];BAR=[]
RW={'primary':9,'primary_link':7,'secondary':8,'tertiary':7,'residential':6,'unclassified':6,'living_street':5,'service':4,'pedestrian':6,'footway':2.2,'path':1.8,'steps':2.5,'cycleway':2,'track':3,'construction':5,'platform':3}
for w in r.iter('way'):
    t={x.get('k'):x.get('v') for x in w.iter('tag')}
    pts=[xy(nodes[x.get('ref')]) for x in w.iter('nd') if x.get('ref') in nodes]
    if len(pts)<2 or not inlim(pts): continue
    flat=[c for p in pts for c in p]
    if t.get('man_made') in ('tower','mast','communications_tower') and t.get('tower:type')=='communication' and float(t.get('height','0').split()[0] or 0)>100:
        LM.append(['tv',round(sum(p[0] for p in pts)/len(pts),1),round(sum(p[1] for p in pts)/len(pts),1),float(t['height'].split()[0])]); continue
    if 'building' in t and len(pts)>=4 and LOD2:
        OSMB.append((pts,t)); continue
    if 'building' in t and len(pts)>=4:
        b=t['building']
        try: h=float(t.get('height','').replace('m','')) 
        except: h=0
        if not h:
            lv=t.get('building:levels')
            try: h=float(lv)*3.0+1.2
            except: h={'apartments':12,'garages':3,'garage':3,'shed':3,'church':22,'roof':4,'industrial':8,'supermarket':6,'sports_hall':9,'school':11,'train_station':8}.get(b,8.5)
        rnd=random.Random(int(w.get('id')))
        h=round(h+rnd.uniform(-0.6,0.6),1) if b not in ('church',) else h
        B.append({'h':h,'k':b,'c':rnd.randrange(8),'p':flat[:-2] if pts[0]==pts[-1] else flat,'id':w.get('id')})
    elif 'highway' in t and t['highway'] in RW and not t.get('area')=='yes':
        R.append([RW[t['highway']], 1 if RW[t['highway']]>=4 else 0]+flat)
    elif t.get('landuse') in ('grass','village_green','meadow','forest','allotments') or t.get('leisure') in ('park','pitch','playground','garden') or t.get('natural') in ('wood','scrub','grassland'):
        typ='w' if (t.get('natural')=='wood' or t.get('landuse')=='forest') else 'k' if t.get('leisure')=='park' else 'g'
        A.append([typ]+flat)
    elif t.get('amenity') in ('parking','marketplace') or t.get('highway')=='pedestrian':
        A.append(['p']+flat)
    elif t.get('natural')=='water': A.append(['water']+flat)
    elif 'waterway' in t: R.append([5 if t['waterway']=='river' else 2, 2]+flat)
    elif t.get('barrier') in ('hedge','wall','retaining_wall','fence'):
        BAR.append([{'hedge':'h','wall':'m','retaining_wall':'m','fence':'f'}[t['barrier']]]+flat)
    elif t.get('natural')=='tree_row':
        for i in range(len(pts)-1):
            (x0,z0),(x1,z1)=pts[i],pts[i+1]; n=max(1,int(math.hypot(x1-x0,z1-z0)/7))
            for k in range(n): T.append([round(x0+(x1-x0)*k/n,1),round(z0+(z1-z0)*k/n,1)])
for rel in r.iter('relation'):
    t={x.get('k'):x.get('v') for x in rel.iter('tag')}
    if t.get('type')=='multipolygon' and (t.get('leisure')=='park' or t.get('natural')=='wood' or t.get('landuse') in ('forest','grass')):
        wid={w.get('id'):w for w in r.iter('way')}
        for m in rel.iter('member'):
            if m.get('type')=='way' and m.get('role')=='outer' and m.get('ref') in wid:
                pts=[xy(nodes[x.get('ref')]) for x in wid[m.get('ref')].iter('nd') if x.get('ref') in nodes]
                if len(pts)>3: A.append(['k' if t.get('leisure')=='park' else 'w']+[c for p in pts for c in p])
for tid in trees: T.append(list(xy(nodes[tid])))
for n in r.iter('node'):
    t={x.get('k'):x.get('v') for x in n.iter('tag')}
    if t.get('man_made') in ('tower','mast','communications_tower') and t.get('tower:type')=='communication' and float((t.get('height') or '0').split()[0])>100 and not LM:
        x,z=xy((float(n.get('lat')),float(n.get('lon')))); LM.append(['tv',x,z,float(t['height'].split()[0])])
def pip(P,x,z):
    c=False
    for k in range(len(P)):
        (x0,z0),(x1,z1)=P[k],P[k-1]
        if (z0>z)!=(z1>z) and x<(x1-x0)*(z-z0)/(z1-z0)+x0: c=not c
    return c
if LOD2:
    # amtliche Gebäude (CityGML LoD2): Grundriss = GroundSurface, Höhe = höchster Dachpunkt - Boden
    from pyproj import Transformer
    tl=Transformer.from_crs(25833,4326,always_xy=True)
    GML='{http://www.opengis.net/gml}'; BL='{http://www.opengis.net/citygml/building/1.0}'
    ob_bb=[(min(p[0] for p in P),min(p[1] for p in P),max(p[0] for p in P),max(p[1] for p in P),P,t) for P,t in OSMB]
    def osmtag(x,z):
        for x0,z0,x1,z1,P,t in ob_bb:
            if x0<=x<=x1 and z0<=z<=z1 and pip(P,x,z): return t
        return {}
    def parts(bld):
        ps=[q for q in bld.iter(BL+'BuildingPart')]
        return ps if ps else [bld]
    for f in sorted(glob.glob(LOD2)):
        for ev,el in ET.iterparse(f):
            if el.tag!=BL+'Building': continue
            for part in parts(el):
                gs=None; zs=[]
                for s_ in part.iter(BL+'GroundSurface'):
                    pl=s_.find('.//'+GML+'posList')
                    if pl is not None:
                        v=[float(a) for a in pl.text.split()]; q=[(v[i],v[i+1],v[i+2]) for i in range(0,len(v),3)]
                        if gs is None or len(q)>len(gs): gs=q
                for pl in part.iter(GML+'posList'): zs+= [float(a) for a in pl.text.split()][2::3]
                if not gs or not zs: continue
                lon,lat=tl.transform([q[0] for q in gs],[q[1] for q in gs])
                pts=[xy((la,lo)) for la,lo in zip(lat,lon)]
                if pts[0]==pts[-1]: pts=pts[:-1]
                if len(pts)<3 or not inlim(pts): continue
                h=round(max(zs)-min(q[2] for q in gs),1)
                if h<2: continue
                cx=sum(p[0] for p in pts)/len(pts); cz=sum(p[1] for p in pts)/len(pts)
                t=osmtag(cx,cz); bk=t.get('building','yes')
                mat=t.get('building:material','')
                if bk in ('office','commercial','retail','hotel','government','civic','public','train_station') and h>=14 or h>=45 or mat in ('glass',): st=2
                elif bk in ('apartments','residential') and h>=17 or mat in ('concrete','plaster_concrete'): st=1
                else: st=0
                rnd=random.Random(hash((round(cx),round(cz)))&0xffffffff)
                B.append({'h':h,'k':'church' if bk in ('church','cathedral') else bk,'c':rnd.randrange(8)+8*st,'p':[c for p in pts for c in p],'id':part.get(GML+'id')})
            el.clear()
    for lm in LM:   # Turm selbst nicht als Klotz
        B=[b for b in B if not (b['h']>60 and math.hypot(sum(b['p'][0::2])/len(b['p'][0::2])-lm[1],sum(b['p'][1::2])/len(b['p'][1::2])-lm[2])<30)]
    print('lod2 buildings',len(B))
# --- Kollisions-Raster (0.5 m)
RES=2; W=HW*2*RES; D=HD*2*RES
im=Image.new('I',(W,D),0); dr=ImageDraw.Draw(im)
def px(p): return ((p[0]+HW)*RES,(p[1]+HD)*RES)
heights={}
# ---- begehbare Häuser: Auswahl + Innenleben als gedrehte Quader (OBB)
def obb2(P):
    best=None
    for i in range(len(P)):
        ax,az=P[i]; bx,bz=P[(i+1)%len(P)]; l=math.hypot(bx-ax,bz-az)
        if l<0.5: continue
        ux,uz=(bx-ax)/l,(bz-az)/l
        A=[x*ux+z*uz for x,z in P]; Bv=[-x*uz+z*ux for x,z in P]
        ar=(max(A)-min(A))*(max(Bv)-min(Bv))
        if not best or ar<best[0]: best=(ar,ux,uz,min(A),max(A),min(Bv),max(Bv))
    return best
def parea(P): return abs(sum(P[i][0]*P[(i+1)%len(P)][1]-P[(i+1)%len(P)][0]*P[i][1] for i in range(len(P)))/2)
roadim=Image.new('L',(W,D),0); rodr=ImageDraw.Draw(roadim)
for rd in R:
    pts=[px((rd[j],rd[j+1])) for j in range(2,len(rd),2)]
    if len(pts)>1 and rd[1]!=2: rodr.line(pts,fill=255,width=int(rd[0]*RES+2))
if CFG.get('door_plaza'):
    for a_ in A:
        if a_[0]=='p':
            pts=[px((a_[j],a_[j+1])) for j in range(1,len(a_),2)]
            if len(pts)>2: rodr.polygon(pts,fill=255)
OB=[]; ENTER=set()
def addob(o,a0,a1,b0,b1,y0,y1,m):
    if a1-a0<0.02 or b1-b0<0.02 or y1-y0<0.02: return
    ux,uz=o[1],o[2]; am=(a0+a1)/2; bm=(b0+b1)/2
    cx=am*ux-bm*uz; cz=am*uz+bm*ux
    OB.append([round(cx,3),round(cz,3),round((a1-a0)/2,3),round((b1-b0)/2,3),round(ux,4),round(uz,4),round(y0,3),round(y1,3),m]+([CURH[0]] if CURH[0] is not None else []))
FL=3.2; TH=0.3; WIN=CFG.get('win',[0.95,2.25,1.1]); CURH=[None]
def wall_side(o,fixed,along0,along1,is_a,h,door,floors):
    # Wand entlang einer Seite: is_a -> Seite mit konstantem b (läuft entlang a)
    L=along1-along0; ops=[]
    if door: ops.append((L/2-0.65,L/2+0.65,0,2.25))
    for f in range(floors):
        n=int((L-1.4)//3.0)
        for k in range(n):
            c=(L-(n-1)*3.0)/2+k*3.0
            if door and f==0 and abs(c-L/2)<1.6: continue
            ops.append((c-WIN[2]/2,c+WIN[2]/2,f*FL+WIN[0],f*FL+WIN[1]))
            if CFG.get('glass'): addglass(o,fixed,along0+c,is_a,WIN[2],f*FL+WIN[0],f*FL+WIN[1])
    # in vertikale Bänder zerlegen
    cuts=sorted(set([0,L]+[x for op in ops for x in op[:2]]))
    for i in range(len(cuts)-1):
        s0,s1=cuts[i],cuts[i+1]; mid=(s0+s1)/2
        holes=sorted([(op[2],op[3]) for op in ops if op[0]<=mid<=op[1]])
        y=0
        for (h0,h1) in holes:
            seg(o,fixed,along0+s0,along0+s1,is_a,y,h0); y=h1
        seg(o,fixed,along0+s0,along0+s1,is_a,y,h)
def addglass(o,fixed,a,is_a,w,y0,y1):
    ux,uz=o[1],o[2]; bm=(fixed[0]+fixed[1])/2
    A,Bv=(a,bm) if is_a else (bm,a)
    dx,dz=(ux,uz) if is_a else (-uz,ux)
    GL.append([round(A*ux-Bv*uz,3),round(A*uz+Bv*ux,3),round(dx,4),round(dz,4),round(w/2,3),round(y0,3),round(y1,3),CURH[0]])
def seg(o,fixed,s0,s1,is_a,y0,y1):
    if is_a: addob(o,s0,s1,fixed[0],fixed[1],y0,y1,0)
    else: addob(o,fixed[0],fixed[1],s0,s1,y0,y1,0)
cands=[]
for i,b in enumerate(B):
    if b['k'] in ('roof','church','garages','garage','shed'): continue
    P=[(b['p'][j],b['p'][j+1]) for j in range(0,len(b['p']),2)]
    if len(P)<4: continue
    cx=sum(p[0] for p in P)/len(P); cz=sum(p[1] for p in P)/len(P)
    X0_,Z0_,X1_,Z1_=CFG.get('enter_box',[-200,-260,200,120])
    if cx<X0_ or cx>X1_ or cz<Z0_ or cz>Z1_: continue
    o=obb2(P)
    if not o: continue
    La=o[4]-o[3]; Lb=o[6]-o[5]
    EL=CFG.get('enter_lim',[6.5,24,14,6,14])
    if parea(P)/o[0]<CFG.get('enter_rect',0.9) or min(La,Lb)<EL[0] or max(La,Lb)>EL[1] or min(La,Lb)>EL[2] or b['h']<EL[3] or b['h']>EL[4]: continue
    ec=CFG.get('enter_center',[0,-100]); cands.append((math.hypot(cx-ec[0],cz-ec[1]),i,o))
cands.sort(); print('cands',len(cands))
for _,i,o in cands[:CFG.get('enter_n',45)]:
    CURH[0]=i; b=B[i]; h=b['h']; floors=max(1,int(h//FL)); h=floors*FL+0.3; b['h']=round(h,1)
    floors=min(floors,CFG.get('max_floors',99))   # begehbare Etagen, darüber geschlossen
    a0,a1,b0,b1=o[3],o[4],o[5],o[6]
    # Türseite: Seite mit Straße davor
    DD_=CFG.get('door_dist',2.5); sides=[('b0',(a0+a1)/2,b0-DD_),('b1',(a0+a1)/2,b1+DD_),('a0',a0-DD_,(b0+b1)/2),('a1',a1+DD_,(b0+b1)/2)]
    dsides=[]
    for nm,sa,sb in sides:
        X,Z=px((sa*o[1]-sb*o[2], sa*o[2]+sb*o[1]))
        if 0<=X<W and 0<=Z<D and roadim.getpixel((int(X),int(Z))): dsides.append(nm)
    if not dsides:
        if not CFG.get('door_any'): continue
        dsides=['b0' if (a1-a0)>=(b1-b0) else 'a0','b1' if (a1-a0)>=(b1-b0) else 'a1']
    dside=dsides[0]; md=CFG.get('multi_door',False)
    ENTER.add(i)
    wall_side(o,(b0,b0+TH),a0,a1,True,h,'b0'==dside or md and 'b0' in dsides,floors)
    wall_side(o,(b1-TH,b1),a0,a1,True,h,'b1'==dside or md and 'b1' in dsides,floors)
    wall_side(o,(a0,a0+TH),b0+TH,b1-TH,False,h,'a0'==dside or md and 'a0' in dsides,floors)
    wall_side(o,(a1-TH,a1),b0+TH,b1-TH,False,h,'a1'==dside or md and 'a1' in dsides,floors)
    # Treppe entlang der langen Achse, gegenüber der Tür, mit Platz davor; Böden mit Loch
    longA=(a1-a0)>=(b1-b0)
    run=3.7; sw=1.1; steps=13; LAND=1.1
    # lokales Gitter: s entlang der Treppe (0..S), t quer (0..Tq), innen gemessen
    if longA: S0,S1,T0,T1=a0+TH,a1-TH,b0+TH,b1-TH
    else: S0,S1,T0,T1=b0+TH,b1-TH,a0+TH,a1-TH
    fs=(dside==('a0' if longA else 'b0'))   # Tür an der Startseite -> Treppe vom anderen Ende
    ft=(dside==('b0' if longA else 'a0'))   # Tür an der Seite t=0 -> Treppe an t=Ende
    def put(s0,s1,t0,t1,y0,y1,m):
        if fs: s0,s1=S0+S1-s1,S0+S1-s0
        if ft: t0,t1=T0+T1-t1,T0+T1-t0
        if longA: addob(o,s0,s1,t0,t1,y0,y1,m)
        else: addob(o,t0,t1,s0,s1,y0,y1,m)
    hs0,hs1,ht0,ht1=S0+LAND,S0+LAND+run,T0+0.05,T0+0.05+sw
    put(S0,S1,T0,T1,0,0.03,1)
    for k in range(1,floors+1):
        y=k*FL
        if k<floors:
            put(hs1,S1,T0,T1,y-0.2,y,1); put(S0,hs1,ht1,T1,y-0.2,y,1); put(S0,hs0,T0,ht1,y-0.2,y,1)
            for st in range(steps): put(hs0+st*run/steps,hs0+(st+1)*run/steps,ht0,ht1,(k-1)*FL,(k-1)*FL+(st+1)*FL/steps,2)
            # Geländer am Loch (zur Raummitte)
            put(hs0,hs1,ht1,ht1+0.08,y,y+1.0,0)
        else: put(S0,S1,T0,T1,y-0.2,y,1)
        ns=int((S1-S0)/9); nt=int((T1-T0)/9)
        if ns<2 and S1-S0>=9.4:
            sm=(S0+S1)/2+1.0; tm=(T0+T1)/2+0.4
            put(sm-0.1,sm+0.1,T0,tm-0.55,(k-1)*FL,y-0.2,0); put(sm-0.1,sm+0.1,tm+0.55,T1,(k-1)*FL,y-0.2,0); put(sm-0.1,sm+0.1,tm-0.55,tm+0.55,(k-1)*FL+2.2,y-0.2,0)
        elif ns>=2:   # großes Haus: Räume im Raster, jede Wand mit Durchgang
            y0_=(k-1)*FL; y1_=y-0.2
            cuts=[S0+q*(S1-S0)/ns for q in range(1,ns) if S0+q*(S1-S0)/ns>hs1+1.2]
            tcuts=[T0+q*(T1-T0)/nt for q in range(1,nt) if T0+q*(T1-T0)/nt>ht1+1.0]
            tg=[T0]+tcuts+[T1]
            for sm in cuts:
                for q in range(len(tg)-1):
                    ta,tb=tg[q],tg[q+1]; tm=(ta+tb)/2
                    put(sm-0.1,sm+0.1,ta,tm-0.6,y0_,y1_,0); put(sm-0.1,sm+0.1,tm+0.6,tb,y0_,y1_,0); put(sm-0.1,sm+0.1,tm-0.6,tm+0.6,y0_+2.2,y1_,0)
            sg=[max(S0,hs1+1.2)]+cuts+[S1]
            for tq in tcuts:
                for q in range(len(sg)-1):
                    sa_,sb_=sg[q]+0.1,sg[q+1]-0.1; sm_=(sa_+sb_)/2
                    if sb_-sa_<2: continue
                    put(sa_,sm_-0.6,tq-0.1,tq+0.1,y0_,y1_,0); put(sm_+0.6,sb_,tq-0.1,tq+0.1,y0_,y1_,0); put(sm_-0.6,sm_+0.6,tq-0.1,tq+0.1,y0_+2.2,y1_,0)
print('enterable',len(ENTER),'obbs',len(OB))
for i,b in enumerate(B):
    if b['k']=='roof': continue
    pts=[px((b['p'][j],b['p'][j+1])) for j in range(0,len(b['p']),2)]
    dr.polygon(pts,fill=i+1); heights[i+1]=b['h']
for bar in BAR:
    pts=[px((bar[j],bar[j+1])) for j in range(1,len(bar),2)]
    v={'h':-1,'m':-2,'f':-3}[bar[0]]; dr.line(pts,fill=v,width=2)
for t in T:
    if abs(t[0])<HW and abs(t[1])<HD:
        x,z=px(t); dr.rectangle([x-0.5,z-0.5,x+0.5,z+0.5],fill=-4)
heights.update({-1:1.4,-2:1.2,-3:1.3,-4:5})
# Bäume in Parks und Wäldern verteilen (nicht auf Wegen/Häusern)
rim=Image.new('L',(W,D),0); rdr=ImageDraw.Draw(rim)
for rd in R:
    pts=[px((rd[j],rd[j+1])) for j in range(2,len(rd),2)]
    if len(pts)>1: rdr.line(pts,fill=255,width=int(rd[0]*RES+4))
for i,b in enumerate(B):
    pts=[px((b['p'][j],b['p'][j+1])) for j in range(0,len(b['p']),2)]
    if len(pts)>2: rdr.polygon(pts,fill=255)
aim=Image.new('L',(W,D),0); adr=ImageDraw.Draw(aim)
for a in A:
    if a[0] in ('k','w'):
        pts=[px((a[j],a[j+1])) for j in range(1,len(a),2)]
        if len(pts)>2: adr.polygon(pts,fill=1 if a[0]=='k' else 2)
rnd2=random.Random(5); extra=[]
for z in range(-HD+4,HD-4,3):
    for x in range(-HW+4,HW-4,3):
        jx=x+rnd2.uniform(-1.4,1.4); jz=z+rnd2.uniform(-1.4,1.4)
        X,Z=px((jx,jz)); X=int(X); Z=int(Z)
        if not(0<=X<W and 0<=Z<D): continue
        v=aim.getpixel((X,Z))
        if v==0 or rim.getpixel((X,Z)): continue
        if rnd2.random() < (0.09 if v==1 else 0.22): extra.append([round(jx,1),round(jz,1)])
print('extra trees',len(extra))
for t in extra:
    T.append(t); x,z=px(t); dr.rectangle([x-0.5,z-0.5,x+0.5,z+0.5],fill=-4)
# Straßenmöbel und parkende Autos (mit Kollision im Raster)
PR=[]; rp=random.Random(9)
def free_rect(cx,cz,L,Wd,yaw):
    c,s_=math.cos(yaw),math.sin(yaw); pts=[]
    for a,b in ((-L/2,-Wd/2),(L/2,-Wd/2),(L/2,Wd/2),(-L/2,Wd/2)): pts.append((cx+a*c-b*s_, cz+a*s_+b*c))
    for x,z in pts+[(cx,cz)]:
        X,Z=px((x,z))
        if not(0<=X<W and 0<=Z<D) or im.getpixel((int(X),int(Z)))!=0: return None
        if abs(x)>HW-3 or abs(z)>HD-3: return None
    return pts
def place(kind,cx,cz,yaw,L,Wd,h,val):
    pts=free_rect(cx,cz,L,Wd,yaw)
    if not pts: return False
    if any(math.hypot(cx-p[1],cz-p[2])<max(L,3.5) for p in PR[-60:]): return False
    dr.polygon([px(p) for p in pts],fill=val); heights[val]=h
    PR.append([kind,round(cx,2),round(cz,2),round(yaw,3)]); return True
for rd in R:
    if rd[1]!=1: continue
    wdt=rd[0]; P=[(rd[j],rd[j+1]) for j in range(2,len(rd),2)]
    for i in range(len(P)-1):
        (x0,z0),(x1,z1)=P[i],P[i+1]; l=math.hypot(x1-x0,z1-z0)
        if l<8: continue
        ux,uz=(x1-x0)/l,(z1-z0)/l; nx,nz=-uz,ux; yaw=math.atan2(uz,ux)
        t=4.0
        while t<l-4:
            side=1 if rp.random()<0.5 else -1
            r_=rp.random()
            if wdt>=6 and r_<0.33:
                place('car',x0+ux*t+nx*side*(wdt/2-1.1),z0+uz*t+nz*side*(wdt/2-1.1),yaw+(math.pi if side<0 else 0),4.6,2.0,1.55,-5); t+=rp.uniform(6,14)
            elif r_<0.5:
                place('lamp',x0+ux*t+nx*side*(wdt/2+0.8),z0+uz*t+nz*side*(wdt/2+0.8),yaw+(math.pi/2 if side>0 else -math.pi/2),0.4,0.4,6,-6); t+=rp.uniform(18,30)
            elif r_<0.62:
                place('bin',x0+ux*t+nx*side*(wdt/2+0.7),z0+uz*t+nz*side*(wdt/2+0.7),yaw,0.7,0.7,1.0,-7); t+=rp.uniform(10,20)
            elif r_<0.7:
                place('box',x0+ux*t+nx*side*(wdt/2+0.7),z0+uz*t+nz*side*(wdt/2+0.7),yaw,0.9,0.5,1.3,-8); t+=rp.uniform(10,20)
            else: t+=rp.uniform(5,12)
for rd in R:
    if rd[1]!=0: continue
    P=[(rd[j],rd[j+1]) for j in range(2,len(rd),2)]
    for i in range(len(P)-1):
        (x0,z0),(x1,z1)=P[i],P[i+1]; l=math.hypot(x1-x0,z1-z0)
        if l<10 or rp.random()>0.35: continue
        ux,uz=(x1-x0)/l,(z1-z0)/l; nx,nz=-uz,ux; X,Z=px((x0+ux*l/2+nx*2,z0+uz*l/2+nz*2))
        if 0<=X<W and 0<=Z<D and aim.getpixel((int(X),int(Z))): place('bench',x0+ux*l/2+nx*2,z0+uz*l/2+nz*2,math.atan2(uz,ux),1.8,0.7,0.9,-9)
# Deckung: Fässer und Kisten in Höfen/an Nebenstraßen
for rd in R:
    if rd[0]!=4 or rp.random()>0.5: continue
    P=[(rd[j],rd[j+1]) for j in range(2,len(rd),2)]
    (x0,z0),(x1,z1)=P[0],P[-1]; cx,cz=(x0+x1)/2+rp.uniform(-2,2),(z0+z1)/2+rp.uniform(-2,2)
    place('barrels' if rp.random()<0.5 else 'crates',cx,cz,rp.uniform(0,6.28),1.6,1.6,1.1,-10)
heights.update({-5:1.55,-6:6,-7:1.0,-8:1.3,-9:0.9,-10:1.1})
from collections import Counter; print('props',Counter(p[0] for p in PR))
g=list(im.getdata()); grid=[g[i*W:(i+1)*W] for i in range(D)]
used=[[False]*W for _ in range(D)]; rects=[]
for z in range(D):
    for x in range(W):
        v=grid[z][x]
        if v==0 or used[z][x]: continue
        x1=x
        while x1+1<W and grid[z][x1+1]==v and not used[z][x1+1]: x1+=1
        z1=z
        while z1+1<D and all(grid[z1+1][k]==v and not used[z1+1][k] for k in range(x,x1+1)): z1+=1
        for zz in range(z,z1+1):
            for k in range(x,x1+1): used[zz][k]=True
        if v>0 and (v-1) in ENTER: continue
        rects.append([x/RES-HW, z/RES-HD, (x1+1)/RES-HW, (z1+1)/RES-HD, heights[v]])
print('rects',len(rects))
# --- Erreichbarkeit (1 m Raster, 0.5 m Abstand)
G=1; WW=HW*2; DD=HD*2
blk=[[False]*WW for _ in range(DD)]
for z in range(DD):
    for x in range(WW):
        for dz in range(-1,3):
            for dx in range(-1,3):
                zz=z*2+dz; xx=x*2+dx
                if 0<=zz<D and 0<=xx<W and grid[zz][xx]!=0: blk[z][x]=True
for z in range(DD):
    for x in range(WW):
        if x<2 or z<2 or x>=WW-2 or z>=DD-2: blk[z][x]=True
def flood(sx,sz):
    seen={(sx,sz)}; q=deque([(sx,sz)])
    while q:
        x,z=q.popleft()
        for dx,dz in ((1,0),(-1,0),(0,1),(0,-1)):
            n=(x+dx,z+dz)
            if 0<=n[0]<WW and 0<=n[1]<DD and not blk[n[1]][n[0]] and n not in seen: seen.add(n); q.append(n)
    return seen
# größte zusammenhängende Fläche
best=set(); done=set()
for z in range(0,DD,4):
    for x in range(0,WW,4):
        if not blk[z][x] and (x,z) not in done:
            s=flood(x,z); done|=s
            if len(s)>len(best): best=s
print('reachable cells',len(best),'of',WW*DD)
nav=[[x-HW+0.5,z-HD+0.5] for (x,z) in best if x%4==0 and z%4==0]
def spawns(side):
    sp=CFG.get('spawns',[[-130,-100],[130,-100]])[side]; tx,tz=(sp[0]+HW,sp[1]+HD)
    cand=sorted(best,key=lambda c: (c[0]-tx)**2+(c[1]-tz)**2)
    out=[]
    for c in cand:
        p=[c[0]-HW+0.5,c[1]-HD+0.5]
        if all(math.hypot(p[0]-q[0],p[1]-q[1])>4 for q in out): out.append(p)
        if len(out)>=16 or math.hypot(c[0]-tx,c[1]-tz)>40: break
    return out
SP=[spawns(0),spawns(1)]
print('spawns',SP[0][:3],SP[1][:3])
out={'name':CFG['name'],'geo':{'lat0':LAT0,'lon0':LON0,'sx':SX,'sz':SZ},'lm':LM,'gl':GL,'hw':HW,'hd':HD,'b':[[b['h'],b['c'],3 if i in ENTER else 1 if b['k']=='roof' else 2 if b['k']=='church' else 0]+b['p'] for i,b in enumerate(B)],'ob':OB,'r':R,'a':A,'t':T,'bar':BAR,'rects':[[round(v,2) for v in q] for q in rects],'sp':SP,'nav':nav,'pr':PR,
     'attr':CFG.get('attr','Kartendaten © OpenStreetMap-Mitwirkende, ODbL')}
s=json.dumps(out,separators=(',',':'))
open(CFG['out'],'w').write('// '+out['attr']+'. Umgewandelt für ZONE ZERO.\nwindow.ZZ_MAP=' + s + ';\n')
print('size',len(s))
