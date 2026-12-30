'use strict';
(()=>{
  const $=s=>document.querySelector(s),o=globalThis.ol,mt=HirasMapTools,orbit=HirasOrbit;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clock=t=>t.replace('T',' ').replace('Z','').replace('+00:00','');
  const query=new URLSearchParams(location.search),state={datasets:[],events:[],allEvents:[],dayDetails:[],allDayDetails:[],initialized:false,supportsDailyTracks:false,selected:null,details:null,projection:'EPSG:4326',sequence:0};
  const panel=$('#event-panel'),openDetails=$('#open-details'),closeDetails=$('#close-details');
  function showDetails(visible){
    panel.hidden=!visible;
    openDetails.hidden=visible;
    openDetails.setAttribute('aria-expanded',String(visible));
    (visible?closeDetails:openDetails).focus({preventScroll:true});
  }
  closeDetails.onclick=()=>showDetails(false);
  openDetails.onclick=()=>showDetails(true);
  panel.onkeydown=e=>{if(e.key==='Escape')showDetails(false);};
  const calendar=OrbitCalendar.attach($('#date')),daysCache=new Map(),detailsCache=new Map();
  async function api(path){const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),30000);try{const r=await fetch('/api/orbit-review/'+path,{signal:controller.signal});const v=await r.json();if(!r.ok)throw Error(v.error||L('读取轨道失败','Cannot read orbit'));return v;}catch(e){if(e.name==='AbortError')throw Error(L('轨道读取超时，请重新选择日期或事件重试。','Request timed out. Select the date or event again.'));throw e;}finally{clearTimeout(timeout);}}
  function cacheSet(cache,key,value,limit){cache.delete(key);cache.set(key,value);while(cache.size>limit)cache.delete(cache.keys().next().value);return value;}
  async function readDay(dataset,date){const key=dataset+'/'+date,prior=daysCache.get(key);if(prior&&Date.now()-prior.at<60000)return prior.promise;const promise=(async()=>{const args=new URLSearchParams({dataset,date});if(state.supportsDailyTracks)return Promise.all([api('events?'+args),api('tracks?'+args)]);const d=await api('events?'+args),daily={groups:[]};for(let n=0;n<d.events.length;n+=4){const details=await Promise.all(d.events.slice(n,n+4).map(e=>api('event?'+new URLSearchParams({dataset,id:e.id}))));daily.groups.push(...details.map(detail=>({event_ids:[detail.event.id],detail})));}return [d,daily];})();cacheSet(daysCache,key,{at:Date.now(),promise},6);try{return await promise;}catch(e){daysCache.delete(key);throw e;}}
  function loading(seq,text){state.loadingSeq=seq;$('#map-loading span').textContent=text;$('#map-loading').hidden=false;$('#orbit-map').setAttribute('aria-busy','true');}
  function loaded(seq=state.loadingSeq){if(seq!==state.loadingSeq)return;$('#map-loading').hidden=true;$('#orbit-map').setAttribute('aria-busy','false');}
  function fail(e){state.loadingDate=false;$('#event-list').inert=false;$('#event-list').setAttribute('aria-busy','false');$('#mode').disabled=false;calendar.setBusy(false);loaded();$('#error').hidden=false;$('#error').textContent=e.message||String(e);}
  mt.register();
  const base=new o.layer.Tile({source:new o.source.XYZ({projection:'EPSG:4326',tileGrid:mt.tileGrid(5),wrapX:true,url:'/map-assets/tiles/{z}/{x}/{y}.jpg',attributions:L('NASA Blue Marble · 本地底图','NASA Blue Marble · Offline map')})});
  const lines=new o.source.Vector({wrapX:true}),points=new o.source.Vector({wrapX:true});
  const trackLayer=new o.layer.Vector({source:lines,style:f=>{
    const active=f.get('active'),color=orbit.colors[f.get('role')]+(active?'':'a0');
    if(f.get('endpoint')){
      const start=f.get('endpoint')==='start';
      return new o.style.Style({image:new o.style.Circle({radius:4,fill:new o.style.Fill({color}),stroke:new o.style.Stroke({color:'#102235',width:1.5})}),text:new o.style.Text({text:f.get('label'),font:'12px Microsoft YaHei',offsetX:start?-10:10,offsetY:f.get('role')==='source'?-30:30,textAlign:start?'right':'left',fill:new o.style.Fill({color}),stroke:new o.style.Stroke({color:'#102235',width:3})}),zIndex:3});
    }
    if(f.get('arrow'))return new o.style.Style({image:new o.style.RegularShape({points:3,radius:active?8:5,fill:new o.style.Fill({color}),stroke:new o.style.Stroke({color:'#102235',width:1}),rotation:f.get('rotation')})});
    return [new o.style.Style({stroke:new o.style.Stroke({color:'#102235',width:active?5:3.5})}),new o.style.Style({stroke:new o.style.Stroke({color,width:active?3:1.8})})];
  }});
  const pointLayer=new o.layer.Vector({source:points,style:f=>{const active=f.get('event').id===state.selected;return new o.style.Style({image:new o.style.Circle({radius:active?8:5,fill:new o.style.Fill({color:active?'#ffb35b':'#18293a'}),stroke:new o.style.Stroke({color:active?'#ffe6bd':'#8ab8d6',width:2})}),zIndex:active?2:1});}});
  const map=new o.Map({target:'orbit-map',layers:[base,trackLayer,pointLayer],view:new o.View({projection:'EPSG:4326',center:[100,20],zoom:2}),controls:[new o.control.Zoom(),new o.control.ScaleLine(),new o.control.Attribution({collapsible:false})]});
  function transform(p){return o.proj.transform(p.slice(0,2),'EPSG:4326',state.projection);}
  function draw(){
    lines.clear();points.clear();
    for(const event of state.events){const p=event.intersection_position;points.addFeature(new o.Feature({event,geometry:new o.geom.Point(transform([p.longitude,p.latitude]))}));}
    const mode=$('#context').value,actual=mode==='actual';
    $('#track-window-status').hidden=!(actual&&state.details&&!state.details.coarse_window);
    const groups=state.dayDetails.slice();if(state.details&&!groups.some(g=>g.event_ids.includes(state.selected)))groups.push({event_ids:[state.selected],detail:state.details});
    for(const group of groups){const detail=group.detail,active=group.event_ids.includes(state.selected),context=actual&&!detail.coarse_window?'120':mode;
    for(const track of detail.tracks){
      const coords=orbit.windowTrack(track,detail.coarse_window,context);
      for(const part of orbit.splitLine(coords)){
        const ps=part.map(transform);lines.addFeature(new o.Feature({role:track.role,active,event_ids:group.event_ids,geometry:new o.geom.LineString(ps)}));
        if(ps.length>1){const a=ps.at(-2),b=ps.at(-1);lines.addFeature(new o.Feature({role:track.role,active,event_ids:group.event_ids,arrow:true,rotation:Math.atan2(b[0]-a[0],b[1]-a[1]),geometry:new o.geom.Point(b)}));}
      }
      if(actual&&active)for(const [edge,p] of [['start',coords[0]],['end',coords.at(-1)]])lines.addFeature(new o.Feature({role:track.role,active,event_ids:group.event_ids,endpoint:edge,label:`${orbit.name(track.platform)} ${edge==='start'?L('起','Start'):L('止','End')} ${new Date(p[2]*1000).toISOString().slice(11,23)} UTC`,geometry:new o.geom.Point(transform(p))}));
    }}
  }
  function projectionFor(){return $('#projection').value||'EPSG:4326';}
  function changeProjection(event){const p=projectionFor(event);if(p===state.projection)return;state.projection=p;map.setView(new o.View({projection:p,center:o.proj.transform([100,0],'EPSG:4326',p),zoom:2}));}
  function fit(all=false){
    const features=all?lines.getFeatures():lines.getFeatures().filter(f=>f.get('event_ids')?.includes(state.selected));if(!features.length)return;
    const extent=[Infinity,Infinity,-Infinity,-Infinity];for(const f of features){const e=f.getGeometry().getExtent();extent[0]=Math.min(extent[0],e[0]);extent[1]=Math.min(extent[1],e[1]);extent[2]=Math.max(extent[2],e[2]);extent[3]=Math.max(extent[3],e[3]);}
    const size=map.getSize(),left=Math.min($('.catalogue').getBoundingClientRect().right+20,size[0]*.32),right=panel.hidden?55:Math.min(panel.offsetWidth+30,size[0]*.29);
    map.getView().fit(extent,{padding:[100,right,65,left],maxZoom:state.projection==='EPSG:4326'?6:5,duration:250});
  }
  function renderList(){
    $('#event-list').innerHTML=state.events.length?state.events.map(e=>`<button class="event" data-event="${esc(e.id)}" aria-current="false"><span><b>${e.source_time.slice(11,19)} UTC</b><small>${e.mode==='SNOX'?'SNO-X':'SNO'} · ${e.intersection_position.latitude.toFixed(2)}°</small></span><span><small>${esc(eventLabel(e))}</small><small>${L('交角 ','Angle ')}${e.track_angle_degrees.toFixed(2)}°</small></span></button>`).join(''):L('<p class="notice">该日没有此组合的交叉事件。</p>','<p class="notice">No events for this pair on this date.</p>');
    document.querySelectorAll('[data-event]').forEach(b=>b.onclick=()=>selectEvent(b.dataset.event).catch(fail));
  }
  function geometryMarkup(detail){
    const e=detail.event,p=e.intersection_position,position=`${p.longitude.toFixed(6)}°, ${p.latitude.toFixed(6)}°`;
    return e.mode==='SNOX'?`<dt>${L('轨道近接距离','Track separation')}</dt><dd>${e.distance_km.toFixed(3)} km</dd><dt>${L('代表位置（源卫星星下点）','Reference point (satellite 1 nadir)')}</dt><dd>${position}</dd>`:`<dt>${L('严格交点','Intersection')}</dt><dd>${position}</dd><dt>${L('数值求交残差','Intersection residual')}</dt><dd>${(detail.repropagated_intersection_residual_km*1000).toFixed(3)} m</dd>`;
  }
  const eventLabel=e=>e.actual_event||e.id.split('--').at(-1);
  async function selectEvent(id,{focus=true}={}){
    const seq=++state.sequence,dataset=$('#dataset').value;
    loading(seq,L('正在加载事件详情…','Loading details…'));$('#error').hidden=true;
    document.querySelectorAll('[data-event]').forEach(b=>b.setAttribute('aria-current',String(b.dataset.event===id)));
    const compact=state.events.find(e=>e.id===id);if(compact&&focus){state.details=null;state.selected=id;$('#projection').value=orbit.eventProjection(compact);changeProjection();draw();fit();}
    const key=dataset+'/'+id,d=detailsCache.get(key)||await api('event?'+new URLSearchParams({dataset,id}));cacheSet(detailsCache,key,d,128);if(seq!==state.sequence||dataset!==$('#dataset').value)return;
    state.details=d;state.selected=id;
    const actualOption=$('#context option[value="actual"]'),hasPublishedWindows=Boolean(d.coarse_window||state.dayDetails.some(g=>g.detail.coarse_window));actualOption.disabled=!hasPublishedWindows;actualOption.textContent=hasPublishedWindows?L('预报匹配窗口','Forecast window'):L('窗口不可用','Unavailable');
    $('#context').title=hasPublishedWindows?'':L('当前事件没有预报匹配窗口','No forecast window for this event');
    if(!hasPublishedWindows&&$('#context').value==='actual'){$('#context').value='120';state.contextFallback=true;}
    else if(hasPublishedWindows&&state.contextFallback){$('#context').value='actual';state.contextFallback=false;}
    const e=d.event;if(focus)$('#projection').value=orbit.eventProjection(e);changeProjection();draw();fit(!focus);
    document.querySelectorAll('[data-event]').forEach(b=>b.setAttribute('aria-current',String(b.dataset.event===id)));
    const row=document.querySelector(`[data-event="${id}"]`);orbit.revealEvent($('#event-list'),row,'smooth');
    $('#event-title').textContent=orbit.pairName(e)+' · '+eventLabel(e)+(e.geometry_only?L(' · 仅轨道几何',' · Geometry only'):'');$('#source-name').textContent=orbit.name(e.source_platform);$('#target-name').textContent=orbit.name(e.target_platform);
    const moment=e.mode==='SNOX'?L('参考时刻','Reference time'):L('经过交点','Crossing time'),direction=v=>v==='ASCENDING'?L('升轨','Ascending'):v==='DESCENDING'?L('降轨','Descending'):'—';
    $('#event-details').scrollTop=0;
    $('#event-details').innerHTML=`<dl><dt>${esc(orbit.name(e.source_platform))} ${moment}${L('（UTC）',' (UTC)')}</dt><dd class="clock">${esc(clock(e.source_time))}</dd><dt>${esc(orbit.name(e.target_platform))} ${moment}${L('（UTC）',' (UTC)')}</dt><dd class="clock">${esc(clock(e.target_time))}</dd><dt>${L('双星时间差（','Time offset (')}${esc(orbit.name(e.target_platform))} − ${esc(orbit.name(e.source_platform))}${L('）</dt>',')</dt>')}<dd>${e.time_difference_seconds.toFixed(3)} s</dd>${e.source_direction?`<dt>${L('卫星1 / 卫星2轨段方向','Pass directions (1 / 2)')}</dt><dd>${direction(e.source_direction)} / ${direction(e.target_direction)}</dd>`:''}<dt>${L('地面轨迹交角','Crossing angle')}</dt><dd>${e.track_angle_degrees.toFixed(3)}°</dd>${geometryMarkup(d)}${coarseMarkup(d)}${d.window_warning?`<dd class="notice">${esc(UI.text(d.window_warning))}</dd>`:''}<dt>${L('轨道根数历元','Element epochs')}${L('（UTC）',' (UTC)')}</dt>${Object.entries(d.model).map(([name,m])=>`<dd>${esc(orbit.name(name))}${L('：',': ')}${esc(clock(new Date(m.epoch_utc).toISOString()))}</dd>`).join('')}${d.event_table_available?`<dd><a href="/api/orbit-review/csv?${new URLSearchParams({dataset:$('#dataset').value,lang:UI.en?'en':'zh'})}">${L('下载该组合的轨道事件','Download pair events')} CSV ↓</a></dd>`:''}</dl>`;
    history.replaceState(null,'','?'+new URLSearchParams({dataset,date:$('#date').value,mode:$('#mode').value,event:id}));
    loaded(seq);
  }
  function coarseMarkup(detail){
    const c=detail.coarse_window;if(!c)return '';
    const snox=detail.event.mode==='SNOX';
    return ['source','target'].map(role=>`<dt>${esc(orbit.name(c[role].platform))} ${snox?L('近重叠轨段','Near overlap'):L('初筛候选范围','Screening window')}${L('（UTC）',' (UTC)')}</dt><dd class="clock">${esc(clock(c[role].start_utc))}<br>— ${esc(clock(c[role].end_utc))}</dd>`).join('')+
      (c.hemisphere_cutoff_applied?L('<dt>窗口分段</dt><dd>候选持续跨越赤道，按各星经过交点所在半球的轨段列出。</dd>','<dt>Window split</dt><dd>The candidate spans the equator. Each window is limited to the crossing hemisphere.</dd>'):'')+
      (snox||detail.event_table_available?'':`<dd><a href="/api/orbit-review/csv?${new URLSearchParams({dataset:$('#dataset').value,lang:UI.en?'en':'zh'})}">${L('下载该组合的初筛时间窗','Download screening windows')} CSV ↓</a></dd>`);
  }
  async function loadDate(){
    const seq=++state.sequence;if(!$('#date').value||!$('#date').checkValidity())return;
    const dataset=$('#dataset').value,date=$('#date').value;state.loadingDate=true;$('#event-list').inert=true;$('#event-list').setAttribute('aria-busy','true');$('#mode').disabled=true;calendar.setBusy(true);$('#error').hidden=true;$('#coverage').textContent=date+L(' · 正在加载当日事件与轨迹…',' · Loading events and tracks…');loading(seq,L('正在加载 ','Loading ')+date+L(' 的轨道事件与轨迹…',' events and tracks…'));
    const [eventsPayload,tracksPayload]=await readDay(dataset,date),d={...eventsPayload,events:eventsPayload.events.slice()},daily={...tracksPayload,groups:tracksPayload.groups.slice()};
    if(seq!==state.sequence)return;
    const requested=query.get('event');
    if(requested&&query.get('dataset')===dataset&&query.get('date')===date&&!d.events.some(e=>e.id===requested)){
      try{const old=await api('event?'+new URLSearchParams({dataset,id:requested}));if(seq!==state.sequence)return;d.events.push(old.event);daily.groups.push({event_ids:[requested],detail:old});}catch(e){fail(e);}
    }
    state.allEvents=d.events;state.allDayDetails=daily.groups;state.datePending=d.date_pending;state.loadingDate=false;$('#event-list').inert=false;$('#event-list').setAttribute('aria-busy','false');$('#mode').disabled=false;calendar.setBusy(false);
    for(const group of daily.groups)cacheSet(detailsCache,dataset+'/'+group.detail.event.id,group.detail,128);
    query.delete('event');updateCalendar();
    await applyMode(requested);
  }
  async function applyMode(requested=null){
    ++state.sequence;const mode=$('#mode').value,dataset=$('#dataset').value,date=$('#date').value;
    state.events=state.allEvents.filter(e=>!mode||e.mode===mode);const visible=new Set(state.events.map(e=>e.id));
    state.dayDetails=state.allDayDetails.map(g=>({...g,event_ids:g.event_ids.filter(id=>visible.has(id))})).filter(g=>g.event_ids.length);
    state.details=null;state.selected=null;$('#projection').value='EPSG:4326';changeProjection();renderList();draw();
    $('#coverage').textContent=`${date} · ${state.events.length}${L(' 项','')}${mode==='SNOX'?' SNO-X':mode==='SNO'?' SNO':''}${L('事件',' events')}`;
    if(state.events.length)await selectEvent(visible.has(requested)?requested:state.events[0].id,{focus:visible.has(requested)});
    else{const all=state.datasets.find(x=>x.id===dataset);$('#event-title').textContent=L('该日没有交叉事件','No crossings on this day');$('#event-details').textContent=state.datePending||all.status==='WAITING_ORBIT_DATA'?L('该日期尚未完成计算或等待根数，暂不能判断是否有事件。','Pending forecasts or missing orbital elements. Crossings are unknown.'):L('本日没有满足预报条件的交叉事件。','No events meet the criteria on this day.');history.replaceState(null,'','?'+new URLSearchParams({dataset,date,mode}));loaded();}
  }
  function selectedDates(){const d=state.datasets.find(x=>x.id===$('#dataset').value);return $('#mode').value?d?.mode_dates?.[$('#mode').value]:null;}
  function updateCalendar(){const allowed=selectedDates(),date=$('#date').value;calendar.setAllowed(allowed);$('#previous-day').disabled=!orbit.stepDate(date,-1,allowed)||orbit.stepDate(date,-1,allowed)<$('#date').min;$('#next-day').disabled=!orbit.stepDate(date,1,allowed)||orbit.stepDate(date,1,allowed)>$('#date').max;}
  function adjustModeDate(){const d=state.datasets.find(x=>x.id===$('#dataset').value),prior=$('#date').value;orbit.syncModes($('#mode'),d.mode_dates?Object.fromEntries(Object.entries(d.mode_dates).map(([k,dates])=>[k,dates.length])):{});const target=orbit.modeDate(prior,$('#mode').value,d.mode_dates);$('#date').value=target;if(target!==prior){$('#date-notice').textContent=`${prior}${L(' 无',' has no')}${$('#mode').value==='SNOX'?' SNO-X':' SNO'}${L('事件，已切换至',' events. Showing the ')}${$('#mode').value==='SNO'?L('最近有事件','nearest event'):L('最后一个有结果','last available event')}${L('的日期',' on')} ${target}${L('。','.')}`;$('#date-notice').hidden=false;}else $('#date-notice').hidden=true;updateCalendar();return target!==prior;}
  async function loadDataset(){const d=state.datasets.find(x=>x.id===$('#dataset').value),wanted=state.initialized?$('#date').value:(query.get('date')||orbit.utcDay());$('#source-name').textContent=orbit.name(d.source_platform);$('#target-name').textContent=orbit.name(d.target_platform);$('#date').min=d.dates[0];$('#date').max=d.dates.at(-1);$('#date').value=wanted<$('#date').min?$('#date').min:wanted>$('#date').max?$('#date').max:wanted;state.initialized=true;adjustModeDate();await loadDate();}
  map.on('singleclick',e=>{if(state.loadingDate)return;const f=map.forEachFeatureAtPixel(e.pixel,f=>f,{layerFilter:l=>l===pointLayer,hitTolerance:6});if(f)selectEvent(f.get('event').id).catch(fail);});
  $('#dataset').onchange=()=>loadDataset().catch(fail);$('#date').onchange=()=>{$('#date-notice').hidden=true;loadDate().catch(fail);};$('#mode').onchange=()=>{if(adjustModeDate())loadDate().catch(fail);else applyMode().catch(fail);};
  for(const [id,delta] of [['previous-day',-1],['next-day',1]])$('#'+id).onclick=()=>{const s=$('#date'),target=orbit.stepDate(s.value,delta,selectedDates());if(!target)return;s.value=target;$('#date-notice').hidden=true;loadDate().catch(fail);};
  $('#context').onchange=()=>{try{state.contextFallback=false;draw();fit();}catch(e){fail(e);}};$('#projection').onchange=()=>{try{changeProjection();draw();fit();}catch(e){fail(e);}};$('#all-events').onclick=()=>{$('#projection').value='EPSG:4326';changeProjection();draw();fit(true);};
  $('#mode').value=['SNO','SNOX'].includes(query.get('mode'))?query.get('mode'):'';
  (async()=>{loading(state.sequence,L('正在加载卫星组合与事件日期…','Loading satellite pairs and dates…'));calendar.setBusy(true);const requested=query.get('dataset'),c=await api('catalogue'+(requested?'?'+new URLSearchParams({dataset:requested}):''));state.datasets=c.datasets;state.supportsDailyTracks=Boolean(c.daily_tracks);$('#dataset').innerHTML=c.datasets.map(d=>`<option value="${esc(d.id)}">${esc(orbit.pairName(d))}${d.label_suffix?' · '+esc(UI.text(d.label_suffix)):''}</option>`).join('');if(requested&&!c.datasets.some(d=>d.id===requested))throw Error(L('未找到指定的预报记录，请返回首页选择。','Forecast not found. Select a record on the home page.'));if(requested)$('#dataset').value=requested;if(!c.datasets.length)throw Error(L('尚无已发布的轨道核查数据','No orbit data available for review'));await loadDataset();})().catch(fail);
})();
