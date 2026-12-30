'use strict';
(()=>{
  const $=s=>document.querySelector(s),orbit=HirasOrbit,esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clock=t=>t?new Date(t).toISOString().replace('T',' ').slice(0,19):'—',shortClock=t=>t?clock(t).slice(5):'—';
  const direction=v=>v==='ASCENDING'?L('↑ 升轨','↑ Asc'):v==='DESCENDING'?L('↓ 降轨','↓ Desc'):'—';
  const state={home:null,page:0,size:60,sequence:0,controller:null};
  const first=$('#polar-start'),last=$('#polar-end');
  const timeline=CrossTimeline.create($('#polar-timeline'),index=>{
    const page=Math.floor(index/state.size);
    if(page===state.page&&state.home.page===page)renderEvents(index);
    else{state.page=page;load(index);}
  },L('项事件','events'),search);
  for(const field of [first,last]){
    field.min='1957-10-04';
    field.max=new Date(Date.now()+6*86400000).toISOString().slice(0,10);
    OrbitCalendar.attach(field);
  }
  const labels={RUNNING:L('正在更新','Updating'),COMPLETE:L('预报已更新','Forecast updated'),FORECAST_READY:L('预报已更新','Forecast updated'),PARTIAL_HISTORY:L('部分日期待补算','Some days pending'),PARTIAL_FORECAST:L('部分组合待更新','Some pairs pending'),SOURCE_WARNING:L('根数更新异常 · 使用有效缓存','Using cached elements'),WAITING_ORBIT_DATA:L('等待轨道数据','Waiting for elements'),WAITING_FIRST_FORECAST:L('首轮预报准备中','Preparing first forecast'),UPDATE_FAILED:L('更新失败 · 保留已有结果','Update failed · Previous results retained'),NOT_STARTED:L('等待首次更新','No forecasts yet')};
  const stages={ORBIT_DATA:L('获取轨道根数','Fetching elements'),SATELLITE_OVERVIEW:L('计算卫星概况','Computing satellite orbits'),FORECAST:L('计算交叉事件','Finding crossings'),PUBLISH:L('发布预报','Saving forecasts'),IDLE:L('等待下次更新','Idle')};
  async function api(path,options){const r=await fetch(path,options);const d=await r.json();if(!r.ok)throw Error(UI.text(d.error)||L('读取预报失败','Cannot read forecasts'));return d;}
  function options(selector,rows){const s=$(selector),old=s.value;s.innerHTML=s.options[0].outerHTML+rows.map(([value,label])=>`<option value="${esc(value)}">${esc(label)}</option>`).join('');if([...s.options].some(o=>o.value===old))s.value=old;}
  function updateState(home){const update=home.update?.status;if(['RUNNING','UPDATE_FAILED','WAITING_ORBIT_DATA','PARTIAL_FORECAST'].includes(update))return update;return Object.keys(home.update?.source_warnings||{}).length?'SOURCE_WARNING':home.status;}
  function syncPairs(){if(!state.home)return;const filtered=orbit.pairOptions(state.home.pairs,$('#satellite-filter').value,$('#pair-filter').value);options('#pair-filter',filtered.pairs.map(p=>[p.id,orbit.pairName(p)]));$('#pair-filter').value=filtered.selected;}
  function detailLink(e){return '/orbit-review?'+new URLSearchParams({dataset:e.dataset,date:e.source_time.slice(0,10),mode:$('#mode-filter').value,event:e.id});}
  function renderEvents(index){
    const rows=state.home.events,total=state.home.indexed?state.home.event_total:rows.length,pages=Math.max(1,Math.ceil(total/state.size));state.page=state.home.indexed?state.home.page:Math.min(state.page,pages-1);const begin=state.page*state.size,visible=state.home.indexed?rows:rows.slice(begin,begin+state.size);
    const body=$('#event-rows'),scroll=body.closest('.table-scroll');
    const active=visible[index-begin]||visible.find(e=>e.id===state.eventId&&e.dataset===state.dataset)||visible[0];
    if(!active||active.id!==state.eventId)scroll.scrollTop=0;
    const top=scroll.scrollTop;
    body.replaceChildren(...visible.map(e=>{
      const tr=document.createElement('tr'),p=e.intersection_position;
      tr.tabIndex=0;
      const fields=[orbit.pairName(e),e.mode==='SNOX'?'SNO-X':'SNO',shortClock(e.source_time),shortClock(e.target_time),
        direction(e.source_direction)+' / '+direction(e.target_direction),
        Number(p.latitude).toFixed(2)+'°, '+Number(p.longitude).toFixed(2)+'°',Number(e.time_difference_seconds).toFixed(1)+' s'];
      fields.forEach((v,i)=>{
        const td=tr.insertCell();
        if(i===1){
          const badge=document.createElement('span');badge.className='mode'+(e.mode==='SNOX'?' snox':'');
          badge.textContent=v;td.append(badge);
        }else td.textContent=v;
        if(i===0&&e.geometry_only){
          const flag=document.createElement('small');
          flag.className='geo-flag';flag.textContent=L(' · 仅几何',' · Geometry only');
          flag.title=L('Suomi-NPP 的 CrIS 已停用','Suomi-NPP CrIS is offline');td.append(flag);
        }
        if(i===2||i===3)td.className='clock';
        if(i===4)td.className='direction';
      });
      tr.onclick=()=>select(e,tr);
      tr.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();tr.click();}};
      return tr;
    }));
    function select(e,tr){
      for(const row of body.rows)row.setAttribute('aria-selected',String(row===tr));
      state.eventId=e?.id;state.dataset=e?.dataset;
      timeline.mark(e?.source_time);
      PolarMap.choose(e,e?detailLink(e):null);
    }
    select(active,body.rows[visible.indexOf(active)]);
    scroll.scrollTop=top;
    if(index!=null)CrossTimeline.reveal(body.rows[visible.indexOf(active)]);
    $('#filtered-count').textContent=`${total.toLocaleString()}${L(' 项事件',' events')}`;
    $('#polar-export').disabled=!total;
    $('#event-empty').hidden=!!rows.length;$('#event-empty').textContent=state.home.inactive?L('所选卫星已退役，该时段不适用。','Satellite retired. This period is outside the mission.'):state.home.date_pending?L('所选日期或组合尚未完成补算，暂不能判断是否有交叉事件。','Some dates or pairs are pending. Crossings are unknown.'):state.home.status==='WAITING_FIRST_FORECAST'?L('当前目录暂无极轨记录，请在控制窗口开始预报。','No polar results here. Start a forecast in the desktop app.'):L('当前筛选条件下没有交叉事件。','No crossings match these filters.');
    $('#page-status').textContent=total?`${begin+1}–${Math.min(begin+state.size,total)} / ${total} · ${L('第 ','Page ')}${state.page+1}${L(' 页','')}`:L('0 项事件','0 events');$('#previous-page').disabled=state.page===0;$('#next-page').disabled=state.page>=pages-1;
  }
  function nodeClock(passes,d){const h=passes.filter(p=>p.direction===d).map(p=>p.local_solar_hour);if(!h.length)return '—';let a=Math.atan2(h.reduce((s,v)=>s+Math.sin(v/12*Math.PI),0),h.reduce((s,v)=>s+Math.cos(v/12*Math.PI),0))*12/Math.PI;if(a<0)a+=24;const n=Math.round(a*60)%1440;return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
  let instruments={},satTimer,satRequest=0;
  function satelliteCard(s,{name,instrument,badge,badgeTitle,rows,footer,source,note}){
    const geo=s.channel?' geo-card':'';
    const lines=rows.map(([label,value])=>`<dt>${esc(label)}</dt><dd>${esc(value)}</dd>`).join('');
    return `<article class="satellite-card${geo}"${geo?' data-geo="'+esc(s.channel)+'"':''}>
      <header><h3>${esc(name)}</h3><span title="${esc(badgeTitle||badge)}">${esc(badge)}</span></header>
      <p class="norad"><strong>${esc(instrument)}</strong>NORAD ${s.norad_id}${source?'<span>'+esc(source)+'</span>':''}</p>
      <dl>${lines}</dl>
      <div class="epoch" title="${esc(note||'')}">${footer.map(line=>`<p>${esc(line)}</p>`).join('')}</div>
    </article>`;
  }
  const epoch=t=>L('根数历元','Epoch')+'  '+clock(t)+' UTC';
  function geoCard(s){
    const ready=Number.isFinite(s.lon);
    const east=(n,places=4)=>Math.abs(n).toFixed(places)+'°'+(n<0?'W':n>0?'E':'');
    const north=n=>Math.abs(n).toFixed(4)+'°'+(n<0?'S':n>0?'N':'');
    const signed=n=>(n>0?'+':'')+n.toFixed(4)+'°';
    const fy=s.channel==='giirs';
    const status=s.loading?L('正在获取轨道根数…','Fetching orbital elements…'):L('暂无有效根数，请查看桌面日志','No valid elements · Check the log');
    return satelliteCard(s,{
      name:s.platform,instrument:s.instrument,
      badge:fy?L('中国 · REGC','China · REGC'):L('欧洲 · LAC 1–4','Europe · LAC 1–4'),
      badgeTitle:fy?L('中国 · REGC 区域扫描','China · REGC regional scan'):L('欧洲 · LAC 1–4 分区轮扫','Europe · LAC 1–4 scan cycle'),
      source:s.historical?L('历史根数','Historical'):s.provider==='cache'?L('有效缓存','Cached'):s.provider,
      rows:[
        [L('高度 / 倾角','Alt. / Incl.'),ready?s.height_km.toFixed(1)+' km / '+s.inclination_deg.toFixed(4)+'°':'—'],
        [L('标称星位','Nominal slot'),east(s.nominal_lon,0)+' / 0°'],
        [s.historical?L('历史星下点','Past subpoint'):L('推算星下点','Subpoint'),ready?east(s.lon)+' / '+north(s.lat):'—'],
        [L('经纬偏差','Δ lon / lat'),ready?signed(s.delta_lon)+' / '+signed(s.delta_lat):'—'],
        [L('星下点偏移','Ground offset'),ready?'≈ '+s.offset_km.toFixed(1)+' km':'—']
      ],
      footer:ready?[epoch(s.epoch_utc),(s.historical?L('历史时刻','Historical time'):L('推算时刻','As of'))+'  '+clock(s.asof_utc)+' UTC']:[status]
    });
  }
  async function updateSatellites(){
    clearTimeout(satTimer);
    if($('#satellites').hidden||document.hidden)return;
    const id=++satRequest;
    let delay=60000;
    try{
      const result=await api('/api/satellite-overview',{signal:AbortSignal.timeout(12000)});
      if(id!==satRequest)return;
      instruments=result.instruments;
      if(state.home){state.home.satellites=result.polar;renderSatellites();}
      $('#geo-cards').innerHTML=result.geo.map(geoCard).join('');
      if(result.geo.some(s=>s.loading))delay=1800;
    }catch{
      if(id!==satRequest)return;
      $('#geo-cards').textContent=L('静轨概况读取失败，稍后自动重试','Cannot read GEO information. Retrying shortly.');
      delay=15000;
    }
    if(!$('#satellites').hidden&&!document.hidden)satTimer=setTimeout(updateSatellites,delay);
  }
  document.addEventListener('visibilitychange',updateSatellites);
  function renderSatellites(){
    $('#satellite-cards').innerHTML=state.home.satellites.map(s=>{
      const ready=!!s.height_km;
      const badge=s.retired?L('已退役','Retired'):UI.text(s.orbit_type)||L('等待根数','Waiting for elements');
      const node=direction=>ready?nodeClock(s.equator_passes,direction)+L(' 地方时',' local'):'—';
      const footer=ready?[epoch(s.epoch_utc)]:s.retired?[L('缺少退役前的根数','No historical elements')]:[L('暂无根数，请查看桌面下载日志。','No elements yet. Check the desktop log.')];
      if(s.retired)footer.push(L('退役日期','Retired')+'  '+s.retired_on+' UTC');
      else if(s.overview_cached)footer.push(L('历史推算起点','Historical start')+'  '+clock(s.computed_start_utc||s.overview_asof_utc)+' UTC');
      else if(s.element_cache_reused)footer.push(L('本轮下载失败，使用有效缓存','Download failed · Using cached elements'));
      else if(ready&&s.computed_start_utc)footer.push(L('推算起点','Start')+'  '+clock(s.computed_start_utc)+' UTC');
      return satelliteCard(s,{
        name:orbit.name(s.platform),instrument:instruments[s.platform]||s.instrument||'',badge,
        source:s.retired?L('CrIS 已停用','CrIS offline'):s.overview_cached?L('历史根数','Historical'):s.element_cache_reused?L('有效缓存','Cached'):'',
        rows:[
          [L('轨道高度','Altitude'),ready?s.height_km.minimum.toFixed(0)+'–'+s.height_km.maximum.toFixed(0)+' km':'—'],
          [L('轨道周期','Period'),ready?s.period_minutes.toFixed(2)+L(' 分钟',' min'):'—'],
          [L('轨道倾角','Inclination'),ready?s.inclination_degrees.toFixed(2)+'°':'—'],
          [L('升轨赤道过境','Ascending node'),node('ASCENDING')],
          [L('降轨赤道过境','Descending node'),node('DESCENDING')]
        ],
        footer,note:s.current_error||s.element_warning||s.error
      });
    }).join('');
  }
  function renderHome(home,index){
    state.home=home;const u=home.update,status=updateState(home);
    $('#run-badge').textContent=L('极轨 · ','Polar · ')+(home.stale?L('预报已过期 · ','Out of date · '):'')+(labels[status]||status);$('#run-badge').className='badge '+(status==='RUNNING'?'running':home.stale||['UPDATE_FAILED','SOURCE_WARNING','PARTIAL_HISTORY','WAITING_FIRST_FORECAST','WAITING_ORBIT_DATA','PARTIAL_FORECAST'].includes(status)?'pending':'ready');

    const days=home.ready_dates??home.available_dates??(home.end_utc?[home.end_utc.slice(0,10)]:[]);
    state.latest=days.at(-1);
    $('#polar-latest').disabled=!state.latest;
    $('#prediction-range').textContent=state.latest?L('已有记录 ','Coverage: ')+days.length+L(' 天 · 最近 ',' days · Latest ')+state.latest+' UTC':L('暂无已算记录','No forecasts yet');
    options('#satellite-filter',home.satellites.map(s=>[s.platform,orbit.name(s.platform)]));syncPairs();
    warning(!home.inactive&&home.date_pending?L('所选日期或组合有部分预报未完成，仅显示已有事件。','Some forecasts are pending. Showing available events.'):'');
    if(home.indexed&&!home.timeline)timeline.clear();
    else{
      const points=home.timeline||home.events.map(e=>[Date.parse(e.source_time),1,Number(e.mode==='SNOX')]);
      const ready=home.ready_dates??(home.status==='WAITING_FIRST_FORECAST'?[]:null);
      timeline.set(first.value,last.value,points,ready);
    }
    renderEvents(index);renderSatellites();$('#error').hidden=true;
  }
  function warning(text){
    const box=$('#polar-warning');
    box.title=box.textContent=text;box.hidden=!text;
  }
  function params(){
    const zoom=timeline.sync(first.value,last.value);
    const date=t=>new Date(t).toISOString().slice(0,10);
    const range=zoom?{start_date:date(zoom[0]),end_date:date(zoom[1]-1),from_s:zoom[0]/1000,until_s:zoom[1]/1000}
      :{start_date:first.value,end_date:last.value};
    return new URLSearchParams({...range,
      satellite:$('#satellite-filter').value,pair:$('#pair-filter').value,
      mode:$('#mode-filter').value,max_lag:$('#polar-lag').value});
  }
  function failed(text){
    timeline.clear();warning(text);
    $('#filtered-count').textContent=L('请重新查询','Retry search');
    $('#event-rows').replaceChildren();PolarMap.choose(null);
    $('#page-status').textContent='';$('#event-empty').hidden=true;
    $('#previous-page').disabled=$('#next-page').disabled=$('#polar-export').disabled=true;
  }
  async function load(index){
    const seq=++state.sequence;state.controller?.abort();
    if(!first.value||!last.value||first.value>last.value){failed(L('结束日期不能早于开始日期','End date must be on or after start date'));return;}
    const args=params();args.set('timeline','2');args.set('page',state.page);args.set('size',state.size);
    state.controller=new AbortController();
    $('#polar-export').disabled=true;
    $('#filtered-count').textContent=L('正在查询…','Searching…');
    try{
      const home=await api('/api/orbit-home?'+args,{signal:state.controller.signal});
      if(seq===state.sequence)renderHome(home,index);
    }catch(e){if(e.name!=='AbortError'&&seq===state.sequence)failed(L('查询失败，','Search failed. ')+e.message);}
  }
  function refreshEvents(){load();}
  function search(){
    timeline.clear();
    $('#previous-page').disabled=$('#next-page').disabled=true;
    state.page=0;state.eventId=null;state.dataset=null;
    load();
  }
  $('#polar-form').onsubmit=e=>{e.preventDefault();search();};
  $('#polar-latest').onclick=()=>{if(state.latest){first.value=last.value=state.latest;timeline.sync(first.value,last.value,true);search();}};
  $('#polar-export').onclick=async()=>{
    const seq=state.sequence;
    const filename='POLAR_'+first.value+'_'+last.value+'.csv';
    const button=$('#polar-export');button.disabled=true;
    try{
      const result=await fetch('/api/orbit-home/csv?'+params()+(UI.en?'&lang=en':''));
      if(!result.ok)throw Error((await result.json()).error||L('导出失败','Export failed'));
      const a=document.createElement('a');a.download=filename;a.href=URL.createObjectURL(await result.blob());
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    }catch(err){if(state.sequence===seq)warning(L('导出失败，','Export failed. ')+err.message);}
    finally{if(state.sequence===seq)button.disabled=false;}
  }
  document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(x=>x.setAttribute('aria-selected',String(x===b)));document.querySelectorAll('.tab-panel').forEach(p=>p.hidden=p.id!==b.dataset.tab);if(b.dataset.tab==='overview')PolarMap.show();if(b.dataset.tab==='satellites')updateSatellites();else clearTimeout(satTimer);if(b.dataset.tab==='history')ForecastRecords.open();});
  for(const field of [first,last,$('#satellite-filter'),$('#pair-filter'),$('#mode-filter'),$('#polar-lag')]){
    field.onchange=()=>{
      if(field.id==='satellite-filter')syncPairs();
      if(field.id==='satellite-filter'||field.id==='pair-filter')$('#polar-latest').disabled=true;
      search();
    };
  }
  $('#previous-page').onclick=()=>{state.page--;refreshEvents();};$('#next-page').onclick=()=>{state.page++;refreshEvents();};
  const entry=new URLSearchParams(location.search);
  const focus=entry.get('satellite');
  if(focus&&/^[A-Z0-9]+$/.test(focus))$('#satellite-filter').add(new Option(orbit.name(focus),focus,true,true));
  const pair=entry.get('pair');
  if(pair&&/^[a-z0-9]+-[a-z0-9]+$/.test(pair))$('#pair-filter').add(new Option(pair,pair,true,true));
  first.value=entry.get('start')||orbit.utcDay();last.value=entry.get('end')||first.value;load();setInterval(()=>{if(!document.hidden)load();},60000);
  if(location.hash==='#satellites')updateSatellites();
  if(location.hash==='#history'){
    ForecastRecords.open();
  }
})();
