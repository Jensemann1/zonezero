# Luftbild (DOP20, LGB) auf Spielkoordinaten von Bad Freienwalde umrechnen; braucht /tmp/bfb.json (Grundrisse aus maps/badfreienwalde.js)
import math, numpy as np
from PIL import Image
from pyproj import Transformer
Image.MAX_IMAGE_PIXELS=None
LAT0, LON0, SX, SZ = 52.78725, 14.0320, 50, -120
X0,Z0,X1,Z1,RES=-350,-420,350,420,0.35
W=int((X1-X0)/RES); H=int((Z1-Z0)/RES)
src=np.asarray(Image.open('/mnt/project-files/echte-orte/bad-freienwalde/luftbild_20cm_8000.jpg').convert('RGB'))
gx=X0+(np.arange(W)+0.5)*RES; gz=Z0+(np.arange(H)+0.5)*RES
GX,GZ=np.meshgrid(gx,gz)
lon=LON0+(GX-SX)/(111320*math.cos(math.radians(LAT0))); lat=LAT0-(GZ-SZ)/110574
e,n=Transformer.from_crs(4326,25833,always_xy=True).transform(lon,lat)
px=(e-433800)/0.2; py=(5849900-n)/0.2
# bilinear
x0=np.clip(np.floor(px).astype(int),0,7998); y0=np.clip(np.floor(py).astype(int),0,7998); fx=(px-x0)[...,None]; fy=(py-y0)[...,None]
s=src.astype(np.float32)
o=(s[y0,x0]*(1-fx)*(1-fy)+s[y0,x0+1]*fx*(1-fy)+s[y0+1,x0]*(1-fx)*fy+s[y0+1,x0+1]*fx*fy)
Image.fromarray(np.clip(o,0,255).astype(np.uint8)).save('/home/user/zonezero/tex/bf_luftbild.jpg',quality=82)
print(W,H, px.min(),px.max(),py.min(),py.max())
# Detail-Textur: Graustufen, Mittelwert 128, weich
d=np.asarray(Image.open('/home/user/zonezero/tex/forest_ground_04_diff.jpg').convert('L').resize((512,512))).astype(np.float32)
d=(d-d.mean())*0.8+128
Image.fromarray(np.clip(d,0,255).astype(np.uint8)).save('/home/user/zonezero/tex/detail_ground.jpg',quality=85)
# Häuserkanten: im Luftbild kippen Dächer über die Gehwege -> Grundrisse + 2,5 m Rand neutral grau (Pflaster)
import json
from PIL import ImageDraw, ImageFilter
im=Image.open('/home/user/zonezero/tex/bf_luftbild.jpg'); m=Image.new('L',im.size,0); dr=ImageDraw.Draw(m)
for b in json.load(open('/tmp/bfb.json')):
    P=[((b[i]-X0)/RES,(b[i+1]-Z0)/RES) for i in range(0,len(b)-1,2)]
    if len(P)>2: dr.polygon(P,fill=255)
m=m.filter(ImageFilter.MaxFilter(15)).filter(ImageFilter.GaussianBlur(3))
grey=Image.new('RGB',im.size,(150,146,138))
Image.composite(grey,im,m).save('/home/user/zonezero/tex/bf_luftbild.jpg',quality=82)
im2=Image.open('/home/user/zonezero/tex/bf_luftbild.jpg'); im2.crop((560,700,1420,1420)).resize((430,360)).save('/home/user/shots/align2.jpg')
