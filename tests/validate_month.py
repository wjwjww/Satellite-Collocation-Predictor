"""Audit the actual SCP output from month.ps1 with a separate Skyfield propagation.
Usage: python validate_month.py <isolated SCP folder> <Python CSV root> <baseline CSV root>
Use with the 2026-11 TLE regression fixture. Requires numpy and skyfield.
"""
from pathlib import Path
from datetime import datetime,timezone,timedelta
from collections import defaultdict,Counter
from skyfield.api import EarthSatellite,load,wgs84
import csv,json,struct,sys,re
import numpy as np

root,py,old=map(Path,sys.argv[1:])
out=root/'ForecastResults'
ts=load.timescale(builtin=True)
def table(p):
    with p.open(encoding='utf-8-sig',newline='') as f:
        rows=csv.reader(f)
        header=next(rows)
        return list(rows)
def stamp(s):
    return datetime.fromisoformat(s)
def us(s,day):
    delta=stamp(s)-day
    return (delta.days*86400+delta.seconds)*1000000+delta.microseconds
def iso(day,v):
    return (day+timedelta(microseconds=int(v))).isoformat().replace('+00:00','Z')
def vectors(sat,day,t):
    values=[]
    for part in np.array_split(t,max(1,(len(t)+1199)//1200)):
        z=np.concatenate([part,part-.5,part+.5])
        at=ts.utc(day.year,day.month,day.day,0,0,z)
        state=sat.at(at)
        assert all(msg is None for msg in state.message)
        sub=wgs84.geographic_position_of(state)
        lat,lon=sub.latitude.radians,sub.longitude.radians
        q,l,r=np.split(np.stack([np.cos(lat)*np.cos(lon),np.cos(lat)*np.sin(lon),np.sin(lat)],axis=-1),3)
        h=r-l
        h-=q*(q*h).sum(axis=-1,keepdims=True)
        values.append(np.column_stack([q,h/np.linalg.norm(h,axis=-1,keepdims=True)]))
    result=np.concatenate(values,axis=0)
    return result[:,:3],result[:,3:]
def metrics(source,target):
    p,v=source
    q,w=target
    distance=12742*np.arcsin(np.linalg.norm(p-q,axis=-1)/2)
    dot=(v*w).sum(axis=-1)
    angle=np.rad2deg(np.arctan2(np.linalg.norm(np.cross(v,w),axis=-1),abs(dot)))
    return distance,angle,np.sign(dot)

def counts(folder):
    files={p.relative_to(folder) for p in folder.glob('*/2026-11-*.csv')}
    return files,Counter((r[2] if len(r)==17 else r[3]) for path in files for r in table(folder/path))
files,totals=counts(out)
mismatches=[]
matched=Counter()
for label,ref in [('Python',py),('baseline',old)]:
    prev,summary=counts(ref)
    print(label,summary,flush=True)
    assert files==prev and len(files)==842
    for path in sorted(files):
        src,new=table(ref/path),table(out/path)
        assert len(src)==len(new)>0,path
        for x,y in zip(src,new):
            assert len(x)==len(y) and len(y) in (17,26),path
            if len(y)==17:
                assert x[:2]==y[:2],path
            else:
                assert x[0]==y[0] and x[2:4]==y[2:4],path
            if len(y)==17 and x[2]!=y[2]:
                assert label=='Python' and path.as_posix()=='FY3H_JPSS1/2026-11-16.csv'
                assert x[2]=='SNO' and y[2]=='SNO-X'
                assert stamp(y[5])<=stamp(x[3])<stamp(y[6]) and stamp(y[7])<=stamp(x[4])<=stamp(y[8])
                mismatches.append(y[5])
                continue
            offset=3 if len(y)==17 else 4
            mode=y[2] if offset==3 else y[3]
            for i in range(6):
                diff=abs((stamp(x[offset+i])-stamp(y[offset+i])).total_seconds())
                name=label+'_'+mode+('_pass_s' if i<2 else '_window_s')
                matched[name]=max(matched[name],diff)
                assert diff<=(0.05 if label=='baseline' and mode=='SNO-X' and i<2 else 0.001),(name,diff,path)
assert len(mismatches)==4
print('SCP 1.0',totals,matched,mismatches,flush=True)
members=defaultdict(list)
for e in json.loads((root/'snox.json').read_text(encoding='utf-8-sig')):
    assert e['mode']=='SNOX'
    members[(e['source_platform']+'_'+e['target_platform'],e['id'][:10],e['segment_id'])].append(e)
assert len(members)==totals['SNO-X']
archives=list((out/'.scp').glob('*/2026-11-*.scp'))
assert len(archives)==1620
x_blocks=0
for archive in archives:
    content=archive.read_bytes()
    magic,n,nx,z=struct.unpack_from('<4i',content)
    assert magic==0x31504353 and n>=nx>=0 and z==len(content)-16
    assert (n>0)==(archive.relative_to(out/'.scp').with_suffix('.csv') in files)
    x_blocks+=nx
assert x_blocks==sum(map(len,members.values()))
print('All 1620 archives valid, SNO-X members',x_blocks,flush=True)
details=[]
maxerr=0.
for (pair,d,seg),blocks in sorted(members.items()):
    day=stamp(d+'T00:00:00Z')
    raw=(out/'.scp'/pair/(d+'.scp')).read_bytes()
    sats={}
    for a,b in re.findall(rb'(1 [0-9]{5}[^\r\n]{62})xE(2 [0-9]{5}[^\r\n]{62})',raw[:2048]):
        tle=a.decode(),b.decode()
        sats[int(a[2:7])]=EarthSatellite(*tle,ts=ts)
    config=json.loads((root/'satellites.json').read_text(encoding='utf-8-sig'))
    ids={sat['id']:sat['norad'] for sat in config}
    sat1,sat2=[sats[ids[n]] for n in pair.split('_')]
    assert len(blocks)>=2
    blocks.sort(key=lambda e:e['verified_block']['source_s'])
    first=us(seg,day)
    times=[]
    reps=[]
    for i,e in enumerate(blocks):
        payload=e['verified_block']
        assert payload['step_s']==10 and payload['source_s']*1000000==first+300000000*i
        assert payload['source_s']%300==0
        targets=payload['target_us']
        assert len(targets)==31
        if i:assert times[-1]==targets[0]
        times.extend(targets[1:] if i else targets)
        pos,rem=divmod(us(e['source_time'],day)-first,10000000)
        assert not rem and 30*i<=pos<30*(i+1)
        assert us(e['target_time'],day)==times[pos]
        reps.append(pos)
    t=first+np.arange(len(times),dtype=np.int64)*10000000
    u=np.array(times,dtype=np.int64)
    assert len(t)==30*len(blocks)+1
    dist,angle,direction=metrics(vectors(sat1,day,t/1.e6),vectors(sat2,day,u/1.e6))
    lag=abs(t-u)*1.e-6
    assert (direction==direction[0]).all() and (np.diff(u)*direction[0]>0).all()
    assert (dist<=50).all() and (angle<1).all() and (lag<=900).all(),(pair,d,seg,max(dist),max(angle),max(lag))
    for idx,e in zip(reps,blocks):
        maxerr=max(maxerr,abs(angle[idx]-e['track_angle_degrees']))
        assert abs(dist[idx]-e['distance_km'])<.0001 and abs(angle[idx]-e['track_angle_degrees'])<.00001
        w=e['coarse_window']
        assert [us(w[r][field+'_utc'],day) for r in ['source','target'] for field in ['start','end']]==[t[0],t[-1],min(u),max(u)]
    row,=[r for r in table(out/pair/(d+'.csv')) if r[2]=='SNO-X' and r[5]==seg]
    assert [us(k,day) for k in row[5:9]]==[t[0],t[-1],min(u),max(u)]
    p,=[idx for idx in reps if t[idx]==us(row[3],day) and u[idx]==us(row[4],day)]
    assert abs(angle[p]-float(row[15]))<.00001
    details.append([pair,seg,row[6],row[7],row[8],len(blocks),len(t),max(lag),max(dist),max(angle),row[3],row[4],dist[p],angle[p],int(seg in mismatches and pair=='FY3H_JPSS1')])
with (root/'SNO-X-check.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.writer(f)
    w.writerow(['卫星组合','卫星1开始UTC','卫星1结束UTC','卫星2开始UTC','卫星2结束UTC','五分钟块数','采样点数','最大时差秒','最大距离km','最大夹角度','卫星1代表UTC','卫星2代表UTC','代表距离km','复核代表夹角度','原争议轨段'])
    w.writerows(details)
stats=dict(segments=len(details),blocks=x_blocks,samples=sum(r[6] for r in details),max_lag=max(r[7] for r in details),max_dist=max(r[8] for r in details),max_angle=max(r[9] for r in details),max_angle_error=maxerr)
print(stats)
for r in details:
    if r[-1]:print(r)
(root/'validation.json').write_text(json.dumps(dict(counts=totals,max_deltas=matched,changed=mismatches,checks=stats),indent=2))
