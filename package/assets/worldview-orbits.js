'use strict';
(()=>{
  // Soft cool colours; a shared dark outline separates them from either basemap.
  const colors={source:'#8ab8d6',target:'#c2abd9'},width=3,outline={color:'#102235',width:1};
  const name=platform=>window.SCPPlatforms?.[platform]||({FY3H:'FY-3H',FY3D:'FY-3D',FY3E:'FY-3E',FY3F:'FY-3F',JPSS2:'JPSS-2',JPSS1:'JPSS-1',METOPB:'Metop-B',METOPC:'Metop-C',METOPSGA1:'Metop-SG-A1',SNPP:'Suomi-NPP'}[platform]||platform);
  const pairName=pair=>name(pair.source_platform)+' × '+name(pair.target_platform);
  function pairOptions(pairs,satellite,selected=''){const visible=pairs.filter(p=>!satellite||[p.source_platform,p.target_platform].includes(satellite));return {pairs:visible,selected:visible.some(p=>p.id===selected)?selected:''};}
  const utcDay=()=>new Date().toISOString().slice(0,10);
  const eventProjection=event=>event?.mode==='SNO'?(event.intersection_position.latitude<0?'EPSG:3031':'EPSG:3413'):'EPSG:4326';
  function modeCounts(events){const counts={SNO:0,SNOX:0};for(const e of events||[])if(e.mode in counts)counts[e.mode]++;return counts;}
  function syncModes(select,counts){for(const option of select.options){if(!option.value)continue;option.disabled=counts[option.value]===0;}if(select.selectedOptions[0]?.disabled)select.value='';}
  function modeDate(current,mode,dates){
    if(!mode||!dates?.[mode]?.length||dates[mode].includes(current))return current;
    const available=dates[mode].slice().sort(),time=Date.parse(current+'T12:00:00Z');
    if(mode==='SNO'&&Number.isFinite(time))return available.reduce((best,d)=>Math.abs(Date.parse(d+'T12:00:00Z')-time)<Math.abs(Date.parse(best+'T12:00:00Z')-time)?d:best);
    return available.at(-1);
  }
  function stepDate(current,delta,dates){if(dates){const ordered=dates.slice().sort();return delta<0?ordered.filter(d=>d<current).at(-1):ordered.find(d=>d>current);}const day=new Date(current+'T12:00:00Z');day.setUTCDate(day.getUTCDate()+delta);return day.toISOString().slice(0,10);}
  function pairGroups(pairs){
    const groups=new Map(),order=['IASI','CrIS','HIRAS'];
    for(const pair of pairs){const instrument=pair.target_instrument||L('其他','Other'),label=instrument.startsWith('IASI')?'IASI':instrument;if(!groups.has(label))groups.set(label,[]);groups.get(label).push(pair);}
    const rank=label=>order.includes(label)?order.indexOf(label):order.length;
    return [...groups].sort(([a],[b])=>rank(a)-rank(b)||a.localeCompare(b)).map(([label,items])=>({label,pairs:items.slice().sort((a,b)=>a.target_platform.localeCompare(b.target_platform,'en',{numeric:true}))}));
  }
  function splitLine(coordinates){
    const parts=[];let line=[];
    const finish=()=>{if(line.length>1)parts.push(line);line=[];};
    for(const raw of coordinates||[]){
      if(!raw||!Number.isFinite(raw[0])||!Number.isFinite(raw[1])||Math.abs(raw[1])>90){finish();continue;}
      const p=raw.slice(),previous=line.at(-1);
      if(previous&&Math.abs(p[0]-previous[0])>180){
        const shifted=p[0]+(p[0]>previous[0]?-360:360),edge=shifted>previous[0]?180:-180,fraction=(edge-previous[0])/(shifted-previous[0]);
        const cross=[edge,previous[1]+fraction*(p[1]-previous[1]),previous[2]+fraction*(p[2]-previous[2])];line.push(cross);finish();line.push([-edge,cross[1],cross[2]]);
      }
      line.push(p);
    }
    finish();return parts;
  }
  function eventAt(track,coordinate,events){
    if(!track)return null;
    if(track.event_id)return events.find(e=>e.id===track.event_id)||null;
    const candidates=events.filter(e=>e.mode===track.mode&&e.source_platform===track.source_platform&&e.target_platform===track.target_platform&&(!track.segment_id||e.segment_id===track.segment_id));
    if(!candidates.length)return null;
    let nearest=track.coordinates[Math.floor(track.coordinates.length/2)],best=Infinity;
    if(coordinate){
      const rad=Math.PI/180,phi=coordinate[1]*rad,lam=coordinate[0]*rad,q=[Math.cos(phi)*Math.cos(lam),Math.cos(phi)*Math.sin(lam),Math.sin(phi)];
      for(const p of track.coordinates){const a=p[1]*rad,b=p[0]*rad,d=1-(q[0]*Math.cos(a)*Math.cos(b)+q[1]*Math.cos(a)*Math.sin(b)+q[2]*Math.sin(a));if(d<best){best=d;nearest=p;}}
    }
    const key=track.role+'_time';return candidates.reduce((a,b)=>Math.abs(Date.parse(b[key])/1000-nearest[2])<Math.abs(Date.parse(a[key])/1000-nearest[2])?b:a);
  }
  function selected(track,id){return Boolean(id&&track.event_id===id);}
  function markers(events,selectedId){
    return (events||[]).flatMap(event=>{const p=event.source_position;if(!['SNO','SNOX'].includes(event.mode)||!p||!Number.isFinite(p.longitude)||!Number.isFinite(p.latitude)||Math.abs(p.latitude)>90)return [];
      const chosen=event.id===selectedId;return [{event,coordinate:[p.longitude,p.latitude],radius:(event.mode==='SNO'?5:4)+(chosen?2:0),fill:chosen?colors.target:outline.color,stroke:colors.source,strokeWidth:1.7}];});
  }
  function revealEvent(container,row,behavior='smooth'){
    if(!container||!row)return false;
    const viewport=container.getBoundingClientRect(),item=row.getBoundingClientRect();
    if(item.top>=viewport.top+4&&item.bottom<=viewport.bottom-4)return false;
    const top=Math.max(0,Math.min(container.scrollHeight-container.clientHeight,container.scrollTop+item.top-viewport.top-(container.clientHeight-item.height)/2));
    container.scrollTo({top,behavior});return true;
  }
  function coveringSegment(event,segments){
    if(event?.mode!=='SNO')return null;
    const source=Date.parse(event.source_time),target=Date.parse(event.target_time);
    if(!Number.isFinite(source)||!Number.isFinite(target))return null;
    return (segments||[]).find(s=>s.pair_id===event.pair_id&&source>=Date.parse(s.source_window_start)&&source<Date.parse(s.source_window_end)&&target>=Date.parse(s.target_window_start)&&target<=Date.parse(s.target_window_end))||null;
  }
  function forDisplay(catalogue,trackCatalogue){
    const removed=new Map(),events=(catalogue.events||[]).filter(event=>{if(!coveringSegment(event,catalogue.segments))return true;removed.set(event.pair_id,(removed.get(event.pair_id)||0)+1);return false;});
    const pairs=(catalogue.pairs||[]).map(pair=>{const modes={...pair.modes},absorbed=removed.get(pair.id)||0;if(Number.isFinite(modes.SNO))modes.SNO=Math.max(0,modes.SNO-absorbed);return {...pair,modes,raw_modes:{...pair.modes},absorbed_sno_count:absorbed};});
    const visible=new Set(events.map(event=>event.id)),counts={};for(const event of events)counts[event.status]=(counts[event.status]||0)+1;
    return {events:{...catalogue,events,pairs,counts,raw_event_count:(catalogue.events||[]).length,absorbed_sno_count:[...removed.values()].reduce((a,b)=>a+b,0),classification_policy:'SNOX_PRIORITY'},tracks:{...trackCatalogue,tracks:(trackCatalogue.tracks||[]).filter(track=>track.mode!=='SNO'||visible.has(track.event_id))}};
  }
  function nearEvent(track,event){
    if(track.mode==='SNO')return track.coordinates;
    const time=Date.parse(event[track.role+'_time'])/1000;return track.coordinates.filter(p=>Math.abs(p[2]-time)<=180);
  }
  function windowTrack(track,windows,mode){
    const seconds=iso=>{const text=String(iso),fraction=text.match(/\.(\d+)(?:Z|[+-]\d\d:\d\d)$/)?.[1]||'';return Date.parse(text.replace(/\.\d+(?=Z|[+-]\d\d:\d\d$)/,''))/1000+(fraction?Number('0.'+fraction):0);};
    const actual=mode==='actual',window=windows?.[track.role],centre=seconds(track.event_time);
    if(actual&&!window)throw Error(L('该事件尚无实际初筛窗口，请选择固定时长查看轨迹。','No predicted window. Select a fixed track duration.'));
    const start=actual?seconds(window.start_utc):centre-Number(mode),end=actual?seconds(window.end_utc):centre+Number(mode),coords=track.coordinates;
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw Error(L('轨迹时间范围无效。','Invalid track time range.'));
    if(!coords?.length||coords[0][2]>start||coords.at(-1)[2]<end)throw Error(L('已发布轨迹未覆盖所选窗口，不能完整展示。','The published track does not cover the entire selected window.'));
    function at(time){
      const index=coords.findIndex(p=>p[2]>=time),b=coords[index];
      if(b[2]===time)return b.slice();
      const a=coords[index-1],fraction=(time-a[2])/(b[2]-a[2]),rad=Math.PI/180;
      const unit=p=>[Math.cos(p[1]*rad)*Math.cos(p[0]*rad),Math.cos(p[1]*rad)*Math.sin(p[0]*rad),Math.sin(p[1]*rad)];
      const u=unit(a),v=unit(b),angle=Math.acos(Math.max(-1,Math.min(1,u.reduce((sum,x,i)=>sum+x*v[i],0)))),sine=Math.sin(angle);
      const x=angle<1e-10?u:u.map((value,i)=>(Math.sin((1-fraction)*angle)*value+Math.sin(fraction*angle)*v[i])/sine);
      return [Math.atan2(x[1],x[0])/rad,Math.atan2(x[2],Math.hypot(x[0],x[1]))/rad,time];
    }
    // Preserve interior samples and interpolate only the two endpoints on the
    // sphere. This avoids rounding calculated UTC bounds to 5-second samples.
    return [at(start),...coords.filter(p=>p[2]>start&&p[2]<end).map(p=>p.slice()),at(end)];
  }
  globalThis.HirasOrbit={colors,width,outline,name,pairName,pairOptions,utcDay,eventProjection,modeCounts,syncModes,modeDate,stepDate,pairGroups,splitLine,eventAt,selected,markers,revealEvent,nearEvent,coveringSegment,forDisplay,windowTrack};
})();
