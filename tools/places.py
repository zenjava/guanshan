"""Read public Overture names around the village, if available in the tile."""
from pathlib import Path
src=Path('tools/read-houses.py').read_text()
src=src.replace('checks/round3/dem','checks/round3/places').replace('buildings.pmtiles','places.pmtiles').replace('buildings-{tileID}','places-{tileID}').replace('parts.get(3)!=3','parts.get(3)!=1').replace('rows.append([name,pts,tags])','rows.append([name,pts,tags])').replace("    return rows","            if pts:rows.append([name,pts,tags])\n    return rows")
exec(src[:src.index('combined=[]')])
print('z, tile',z,x0,y0)
res=[]
for i,j in ((0,0),(0,1),(1,0),(-1,0),(0,-1),(-1,-1),(1,1),(1,-1),(-1,1)):
 rows=local_tile(x0+i,y0+j)
 for r in rows:
  if math.hypot(*r[1][0])<3700:res.append(r)
 print('names',len(res))
res.sort(key=lambda r:math.hypot(*r[1][0]))
print('sample',str(res[:3])[:1400])
(work/'names.json').write_text(json.dumps(res,ensure_ascii=False))
for r in res[:38]:print(r[1][0],r[2].get('names',r[2].get('name','')))
