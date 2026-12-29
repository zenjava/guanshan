"""Read the nine public Overture PMTiles building tiles around Guanshan.
Usage from the project root: python3 tools/read-houses.py
"""
from pathlib import Path
import gzip,math,struct,subprocess,sys,json
from bisect import bisect_right
work=Path("checks/round3/dem")
work.mkdir(exist_ok=True,parents=True)
url="https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/2026-12-16.0/buildings.pmtiles"
lat,lon=25.07248,118.32670
def fetch(start,size,name):
    assert size<2**24
    path=work/name
    if not path.exists() or path.stat().st_size!=size:
        subprocess.run(["curl","-fsSL","--retry","2","--max-time","90","-r",f"{start}-{start+size-1}",url,"-o",str(path)],check=True)
    b=path.read_bytes()
    assert len(b)==size
    return b
def readit(it):
    i=0;s=0
    while True:
        b=next(it)
        i|=(b&127)<<s
        if b<128:return i
        s+=7
        if s>70:raise ValueError("Invalid varint")
def directory(zipped,id):
    it=iter(gzip.decompress(zipped))
    n=readit(it)
    ids=[]
    for k in range(n):ids.append((ids[-1] if k else 0)+readit(it))
    item=bisect_right(ids,id)-1
    if item<0:return None
    runs=[readit(it) for i in range(n)]
    sizes=[readit(it) for i in range(n)]
    offset=0
    for k in range(item+1):
        diff=readit(it)
        offset=offset+sizes[k-1] if diff==0 and k else diff-1
    if runs[item]>0 and id>=ids[item]+runs[item]:return None
    return offset,sizes[item],runs[item],ids[item]
def index(z,x,y):
    n=2**z;total=(n*n-1)//3
    s=n//2
    while s:
        a=1 if x&s else 0
        b=1 if y&s else 0
        total+=s*s*((3*a)^b)
        if not b:
            if a:x,y=s-1-x,s-1-y
            x,y=y,x
        s//=2
    return total
def protobuf(data):
    it=iter(data)
    while True:
        try:key=readit(it)
        except StopIteration:return
        code=key&7
        if not code:val=readit(it)
        elif code==2:val=bytes(next(it) for _ in range(readit(it)))
        elif code==1:val=struct.unpack('<d',bytes(next(it) for _ in range(8)))[0]
        elif code==5:val=struct.unpack('<f',bytes(next(it) for _ in range(4)))[0]
        else:raise ValueError(code)
        yield key>>3,val
def decode(data,x0,y0,z):
    rows=[]
    for f,layer in protobuf(data):
        if f!=3:continue
        tags=list(protobuf(layer))
        extent=next((v for k,v in tags if k==5),4096)
        name=next(v for k,v in tags if k==1).decode()
        keys=[v.decode() for k,v in tags if k==3]
        print('Layer',name,keys)
        values=[]
        for k,v in tags:
            if k==4:
                value=next(protobuf(v))[1]
                values.append(value.decode() if isinstance(value,bytes) else value)
        for k,v in tags:
            if k!=2:continue
            parts=dict(protobuf(v))
            if parts.get(3)!=3:continue
            p=iter(parts.get(2,b''));tags={}
            while True:
                try:key=readit(p)
                except StopIteration:break
                tags[keys[key]]=values[readit(p)]
            it=iter(parts[4]);x=y=0;pts=[]
            while True:
                try:cmd=readit(it)
                except StopIteration:break
                kind=cmd&7
                if kind==7:
                    if len(pts)>2:rows.append([name,pts,tags])
                    pts=[]
                    continue
                assert kind in (1,2)
                for i in range(cmd>>3):
                    dx,dy=readit(it),readit(it)
                    x+=(dx>>1)^-(dx&1);y+=(dy>>1)^-(dy&1)
                    lng=(x0+x/extent)/(2**z)*360-180
                    latitude=math.degrees(math.atan(math.sinh(math.pi*(1-2*(y0+y/extent)/(2**z)))))
                    pts.append([round((lng-lon)*100895,2),round((latitude-lat)*110773,2)])
    return rows
header=fetch(0,16384,'regional.pmheader')
root,nroot,meta,nmeta,leaf,nleaf,base,nbase=struct.unpack_from('<8Q',header,8)
assert header[:8]==b'PMTiles\x03' and list(header[97:100])==[2,2,1]
z=header[101];mesh=2**z
x0=int((lon+180)*mesh/360)
y0=int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)*mesh*.5)
def local_tile(x0,y0):
    tileID=index(z,x0,y0)
    entry=directory(header[root:root+nroot],tileID)
    for level in range(3):
        if not entry: return []
        offset,size,runs,first=entry
        if runs:break
        entry=directory(fetch(leaf+offset,size,f'leaf-{offset}.gz'),tileID)
    if not runs:raise ValueError('Unsupported directory depth')
    return decode(gzip.decompress(fetch(base+offset,size,f'buildings-{tileID}.mvt.gz')),x0,y0,z)

combined=[]
for i,j in [(0,0),(1,0),(-1,0),(0,-1),(0,1),(1,-1),(-1,-1),(1,1),(-1,1)]:
    fragment=local_tile(x0+i,y0+j)
    if (i,j)==(0,0):rows=sorted(fragment,key=lambda rec:math.hypot(*rec[1][0]))
    combined.extend(fragment)
(work/'district.json').write_text(json.dumps(combined))
print(len(combined),'building rings')
(work/'nearby.json').write_text(json.dumps(rows))
