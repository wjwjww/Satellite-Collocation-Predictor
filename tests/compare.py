"""Read-only regression comparison against the development CSVs. Run from project root."""
from pathlib import Path
from datetime import datetime as dt
import csv,sys
a,b,day=Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3]
def read(root):
    rows={}
    for p in root.glob('*/'+day+'.csv'):
        with p.open(encoding='utf-8-sig',newline='') as f:
            rd=csv.reader(f);next(rd);rows[p.parent.name]=[r[:1]+[""]+r[1:] if len(r)==25 else r for r in rd]
    return rows
ref,new=read(a),read(b)
print(day,len(ref),len(new),sum(map(len,ref.values())),sum(map(len,new.values())))
times=[];windows=[];geo=[];diffs=[]
def delta(x,y):return abs((dt.fromisoformat(x)-dt.fromisoformat(y)).total_seconds())
for k in sorted(set(ref)|set(new)):
    r=ref.get(k,[]);s=new.get(k,[])
    if len(r)!=len(s):diffs.append((k,len(r),len(s)));continue
    for x,y in zip(r,s):
        if len(x)==17:
            times.extend(delta(x[i],y[i]) for i in [3,4])
            windows.extend(delta(x[i],y[i]) for i in range(5,9) if x[i] and y[i])
        else:geo.extend(delta(x[i],y[i]) for i in range(4,10))
print('count mismatch',diffs)
for name,values in [('pass',times),('window',windows),('geo',geo)]:
    print(name,'samples',len(values),'max (s)',max(values,default=None),'>0.1s',sum(x>.1 for x in values))
