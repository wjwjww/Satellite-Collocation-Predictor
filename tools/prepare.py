# Build-time data conversion only. No Python is shipped with SCP.
from pathlib import Path
import json,sys
import numpy as np
from hiras_rtm.orbit_geo_map import outlines
from hiras_rtm.orbit_tracks import timescale
import yaml
p=Path("package/assets")
c=yaml.safe_load(Path(sys.argv[1]).read_text(encoding="utf8"))
ts=timescale()
d=np.arange(15000,26000)
u=ts.utc(1970,1,1+d)
(p/'dut1.json').write_text(json.dumps([round(float(n),6) for n in u.dut1]))
for key in ('giirs','irs'):
 args=json.dumps(c[key],sort_keys=True)
 data={'area':outlines(key,args,'area')}
 for i in range(1,13 if key=='giirs' else 5):
  data[str(i)]=outlines(key,args,'sector',i)
  cells=range(i*100+1,i*100+28) if key=='giirs' else range(i*1000+[1,78,152,225][i-1],i*1000+[77,152,225,303][i-1])
  for cell in cells:data[str(cell)]=outlines(key,args,'dwell',cell)
 (p/(key+'.json')).write_text(json.dumps(data,separators=(',',':')))
 print(key,len(data))