'use strict';
(()=>{
  const $=id=>document.getElementById('irs-'+id);
  const query=new URLSearchParams(location.search), tab=document.querySelector('[data-tab=irs]');
  const day=HirasOrbit.utcDay(), size=60;
  const first=$('start'),last=$('end'),sat=$('satellite'),channel=$('channel');
  for(const [k,label] of Object.entries(window.SCPGeo))channel.add(new Option(label,k));
  channel.value=Object.hasOwn(window.SCPGeo,location.hash.slice(1))?location.hash.slice(1):'all';
  const clock=t=>t.slice(5,19).replace('T',' ');
  let data, rows=[], page=0, map, layer, serial=0, latest, timer;
  const timeline=CrossTimeline.create($('timeline'),index=>{
    page=Math.floor(index/size);render(index);
  },L('个候选窗口','windows'),filter);
  first.value=query.get('start')||day;last.value=query.get('end')||first.value;
  for(const field of [first,last]){
    field.min='1957-10-04';
    field.max=new Date(Date.now()+6*86400000).toISOString().slice(0,10);
    OrbitCalendar.attach(field);
  }
  for(const id of Object.keys(window.SCPPlatforms)){
    sat.add(new Option(HirasOrbit.name(id),id));
  }
  if([...sat.options].some(o=>o.value===query.get('satellite')))sat.value=query.get('satellite');
  function initMap(){
    if(map){map.updateSize();return;}
    layer=new ol.source.Vector();
    const base=new ol.layer.Tile({source:new ol.source.XYZ({projection:'EPSG:4326',
      tileGrid:HirasMapTools.tileGrid(5),wrapX:true,url:'/map-assets/tiles/{z}/{x}/{y}.jpg',
      attributions:L('NASA Blue Marble · 离线底图','NASA Blue Marble · Offline map')})});
    map=new ol.Map({target:'irs-map',layers:[base,new ol.layer.Vector({source:layer})],
      view:new ol.View({projection:'EPSG:4326',center:[0,0],zoom:1,maxZoom:8,multiWorld:true})});
  }
  let current=null, request=null, closeView=false;
  new ResizeObserver(()=>{
    if(map&&current&&!$('form').closest('section').hidden)viewMode(closeView);
  }).observe($('map'));
  function viewMode(close){
    closeView=close;
    $('full').setAttribute('aria-pressed',String(!close));
    $('close').setAttribute('aria-pressed',String(close));
    if(!current)return;
    const {e,overlay}=current;
    map.updateSize();
    const focus=close||!overlay ? [...e.track,...(overlay?.dwell.flat()||[])] : overlay.area.flat();
    const extent=ol.extent.boundingExtent(focus);
    map.getView().fit(extent,{padding:close?[48,55,48,55]:[27,34,27,34],maxZoom:close?6:5});
    layer.changed();
  }
  $('full').onclick=()=>viewMode(false);
  $('close').onclick=()=>viewMode(true);
  function feature(shape,style){
    const f=new ol.Feature(shape);
    f.setStyle(style);layer.addFeature(f);
  }
  const stroke=(color,width,lineDash)=>new ol.style.Stroke({color,width,lineDash});
  const fill=color=>new ol.style.Fill({color});
  function shade(rings,border,color,zIndex){
    for(const ring of rings){
      feature(new ol.geom.Polygon([ring]),new ol.style.Style({
        fill:fill(color),stroke:stroke(border,zIndex===3?2:1.5),zIndex}));
    }
  }
  function flightArrow(){
    const canvas=document.createElement('canvas');
    canvas.width=44;canvas.height=54;
    const ctx=canvas.getContext('2d');
    ctx.scale(2,2);ctx.beginPath();
    for(const [x,y] of [[11,2],[20,17],[13.25,14],[13.25,25],[8.75,25],[8.75,14],[2,17]])ctx.lineTo(x,y);
    ctx.closePath();ctx.lineJoin='round';ctx.lineWidth=1.65;
    ctx.fillStyle='#fff';ctx.strokeStyle='#112638';ctx.fill();ctx.stroke();
    return canvas;
  }
  const arrow=flightArrow();
  function drawTrack(e,overlay){
    const context=overlay?.context||[];
    for(const line of context){
      if(line.length<2)continue;
      feature(new ol.geom.LineString(line),[
        new ol.style.Style({stroke:stroke('rgba(8,20,32,.9)',3.6,[6,5]),zIndex:4}),
        new ol.style.Style({stroke:stroke('#e0e6f0',1.9,[6,5]),zIndex:5})]);
    }
    if(e.track.length>1){
      feature(new ol.geom.LineString(e.track),[
        new ol.style.Style({stroke:stroke('#082843',6),zIndex:6}),
        new ol.style.Style({stroke:stroke('#62d9ff',3.7),zIndex:7})]);
    }
    const forward=context[1]?.length>1?context[1]:e.track;
    if(forward.length>1){
      const path=new ol.geom.LineString(forward);
      // Keep the arrow a fixed screen distance from the end of the candidate.
      // atan2(east,north) rotates a north-pointing symbol clockwise.
      feature(path,(_,resolution)=>{
        const f=forward===e.track ? .74 : Math.min(.90,25*resolution/path.getLength());
        const a=path.getCoordinateAt(Math.max(0,f-.015)),b=path.getCoordinateAt(Math.min(1,f+.015));
        const angle=Math.atan2(b[0]-a[0],b[1]-a[1]);
        return new ol.style.Style({geometry:new ol.geom.Point(path.getCoordinateAt(f)),zIndex:8,
          image:new ol.style.Icon({img:arrow,scale:.5,rotation:angle,rotateWithView:true})});
      });
    }
    const spot=new ol.geom.Point([e.mapLon??e.lon,e.lat]);
    feature(spot,()=>{
      const x=map.getPixelFromCoordinate(spot.getCoordinates())?.[0]||0;
      const side=x>map.getSize()[0]/2?-1:1;
      return new ol.style.Style({image:new ol.style.Circle({radius:6.5,fill:fill('#ff972e'),stroke:stroke('#18202c',2)}),
        text:new ol.style.Text({text:L('最小时差  ','Min |Δt|  ')+Math.abs(e.delta_s)+' s',offsetX:side*72,offsetY:0,
          font:'bold 12px Microsoft YaHei, sans-serif',fill:fill('#ffe0a1'),
          backgroundFill:fill('rgba(10,20,32,0.92)'),padding:[3,6,3,6]}),zIndex:9});
    });
  }
  function mapMessage(message){
    $('map-status').textContent=message;
    $('map-status').hidden=!message;
  }
  async function choose(e,tr){
    timeline.mark(e?.polar_utc);
    request?.abort();current=null;
    $('map').setAttribute('aria-busy',String(!!e));
    for(const row of $('rows').children)row.setAttribute('aria-selected',String(row===tr));
    layer.clear();
    document.getElementById('geo-legend').hidden=!e;
    $('full').disabled=$('close').disabled=!e;
    mapMessage('');
    if(!e){$('title').textContent=L('暂无候选','No candidates');$('detail').textContent='';return;}
    const name=HirasOrbit.name(e.platform);
    $('title').textContent=name+' × '+e.geo_platform+' / '+e.geo_instrument;
    $('area').textContent=e.geo_instrument+(e.full_disk?L(' 天顶角 ≤ 70°',' zenith ≤ 70°'):e.estimated_sweep?L(' 设定区域',' configured bounds'):L(' 标称覆盖区',' coverage'));
    for(const key of ['sector','dwell'])document.querySelector('.key-'+key).parentElement.hidden=!!(e.estimated_sweep||e.full_disk);
    if(e.full_disk)$('title').textContent+=L(' · 全圆盘周期中点估算',' · Full disk midpoint estimate');
    if(e.estimated_sweep)$('title').textContent+=L(' · 区域线性估算',' · Linear sweep estimate');
    $('sector').textContent=e.channel==='giirs'?L('第 ','Row ')+e.scan_row+L(' 扫描行',''):e.region+L(' 分区',' sector');
    $('line').textContent=e.samples>1?L('初筛合格轨段','Candidate track'):L('单采样点','Single sample');
    $('tail').textContent=L('窗外轨迹与航向','Outside window');
    const duration=(Date.parse(e.end_utc)-Date.parse(e.start_utc))/1000;
    const label=e.full_disk?e.geo_window_start_utc.slice(11,16)+'–'+e.geo_window_end_utc.slice(11,16)+' UTC':e.estimated_sweep?L('区域扫描','Regional sweep'):e.channel==='giirs'?L('第 ','Row ')+e.scan_row+L(' 行第 ',', column ')+e.scan_col+L(' 列',''):e.region;
    const coordinate=(v,pos,neg)=>Math.abs(v).toFixed(3)+'°'+(v<0?neg:pos);
    const delta=(e.delta_s>0?'+':'')+e.delta_s+' s';
    const lines=[
      [L('窗口','Window'),e.start_utc.slice(11,19)+' – '+e.end_utc.slice(11,19)+' UTC  ·  '+duration+L(' 秒  ·  ',' s  ·  ')+e.samples+L(' 点  ·  ',' samples  ·  ')+UI.text(e.direction)],
      [L('初筛','Screening'),L('每 ','Every ')+e.sample_seconds+L(' 秒采样  ·  |时差| ≤ ',' s  ·  |Δt| ≤ ')+e.max_time_seconds+L(' 秒  ·  静轨天顶角 ≤ ',' s  ·  GEO zenith ≤ ')+e.max_zenith_deg+'°'],
      [L('位置','Location'),coordinate(e.lat,'N','S')+'  '+coordinate(e.lon,'E','W')+'  ·  '+label],
      [L('根数历元','Epoch'),e.epoch.slice(0,19).replace('T',' ')+' UTC'+(e.retained?L('  ·  沿用上次结果','  ·  previous result'):'')],
      [name,clock(e.polar_utc)+' UTC'],
      [e.geo_instrument,clock(e.geo_utc)+L(' UTC  ·  时差 ',' UTC  ·  Δt ')+delta]];
    if(e.full_disk)lines[2][0]=L('位置 / 周期','Site / cycle');
    $('detail').replaceChildren(...lines.map(([title,value])=>{
      const p=document.createElement('p'),key=document.createElement('span'),val=document.createElement('b');
      key.textContent=title;val.textContent=value;p.append(key,val);return p;
    }));
    const job=new AbortController();request=job;
    const args=new URLSearchParams({channel:e.channel,platform:e.platform,polar_utc:e.polar_utc,geo_utc:e.geo_utc});
    let overlay=null;
    try{
      const r=await fetch('/api/geo-map?'+args,{signal:job.signal});
      if(!r.ok)throw Error(L('未能读取扫描范围','Cannot read scan coverage'));
      overlay=await r.json();e.track=overlay.track;
      if(e.full_disk){
        // Keep the track and coverage on the same copy of the map at the date line.
        const unwrap=x=>x+360*Math.round((e.nominal_lon-x)/360);
        for(const pt of [...e.track,...overlay.context.flat()])pt[0]=unwrap(pt[0]);
        e.mapLon=unwrap(e.lon);
      }
    }catch(err){
      if(job.signal.aborted)return;
      e.track=[[e.lon,e.lat]];mapMessage(L('轨迹读取失败，仅显示代表点。','Cannot load track. Reference point only.'));
    }
    if(job.signal.aborted)return;
    current={e,overlay};
    if(overlay){
      shade(overlay.area,'#65ecc4','rgba(34,205,156,.14)',1);
      shade(overlay.sector,'#cbacff','rgba(155,102,244,.26)',2);
      shade(overlay.dwell,'#ffe16b','rgba(255,220,65,.28)',3);
      if(!overlay.context.length)$('tail').textContent=e.track.length>1?L('飞行方向','Heading'):L('无窗外轨迹','No extra track');
    }
    drawTrack(e,overlay);
    viewMode(closeView);
    map.renderSync();
    $('map').setAttribute('aria-busy','false');
  }
  function warn(s){$('warning').title=$('warning').textContent=s;$('warning').hidden=!s;}
  function render(index){
    const start=page*size;
    $('rows').replaceChildren();
    for(const e of rows.slice(start,start+size)){
      const tr=document.createElement('tr');tr.tabIndex=0;
      const fields=[HirasOrbit.name(e.platform)+(e.geometry_only?L(' · 仅几何',' · Geometry only'):'')+(e.retained?' *':''),e.geo_platform+' / '+e.geo_instrument,clock(e.polar_utc),clock(e.geo_utc),
        (e.delta_s>0?'+':'')+e.delta_s+' s',e.zenith.toFixed(1)+'°',UI.text(e.direction)];
      for(const value of fields){const td=document.createElement('td');td.textContent=value;tr.append(td);}
      tr.children[1].dataset.geo=e.channel;
      tr.onclick=()=>choose(e,tr);
      tr.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();tr.click();}};
      $('rows').append(tr);
    }
    $('rows').closest('.table-scroll').scrollTop=0;
    $('empty').hidden=rows.length>0;
    $('empty').textContent=data.outside_service?L('所选时段不在仪器的预设业务期内。','Outside the instrument’s preset service periods.'):data.inactive?L('所选卫星已退役，该时段不适用。','Satellite retired. This period is outside the mission.'):!data.ready?L('暂无可用结果，请在控制窗口选择日期并开始预报。','No results. Select dates and start a forecast in the desktop app.'):L('已有结果中没有符合条件的候选。','No candidates match these filters.');
    $('page').textContent=rows.length?(start+1)+' – '+Math.min(rows.length,start+size)+' / '+rows.length:L('0 项','0 results');
    $('prev').disabled=!page;$('next').disabled=start+size>=rows.length;
    $('export').disabled=!rows.length;
    $('total').textContent=rows.length.toLocaleString()+L(' 个候选窗口',' windows');
    const selected=index??start;
    const row=$('rows').children[selected-start];
    choose(rows[selected],row);
    if(index!=null)CrossTimeline.reveal(row);
  }
  function filter(){
    if(!data)return;
    const zoom=timeline.sync(first.value,last.value);
    const lag=Number($('lag').value),angle=Number($('angle').value);
    rows=data.events.filter(e=>{
      if(Math.abs(e.delta_s)>lag||e.zenith>angle)return false;
      const stamp=Date.parse(e.polar_utc);
      return !zoom||(stamp>=zoom[0]&&stamp<zoom[1]);
    });
    timeline.set(first.value,last.value,rows.map(e=>[Date.parse(e.polar_utc),1]),data.ready_dates);
    page=0;render();
  }
  async function load(){
    const id=++serial;
    clearTimeout(timer);timeline.clear();data=null;
    $('next').disabled=$('prev').disabled=true;
    $('total').textContent=L('正在查询…','Searching…');$('export').disabled=true;
    const args=new URLSearchParams({start:first.value,end:last.value,platform:sat.value,channel:channel.value});
    try{
      const r=await fetch('/api/geo?'+args),payload=await r.json();
      if(id!==serial)return;
      if(!r.ok)throw Error(UI.text(payload.error));
      data=payload;latest=data.days.at(-1);
      $('latest').disabled=!latest;
      $('coverage').textContent=latest?L('已有记录 ','Coverage: ')+data.days.length+L(' 天 · 最近 ',' days · Latest ')+latest+' UTC':L('尚未补算','No forecasts yet');
      warn(data.issues.slice(0,6).map(UI.text).join('  ·  ')+(data.issues.length>6?L(' 等 ',' · Total ')+data.issues.length+L(' 项',' notices'):''));
      filter();
      const status=await fetch('/api/range').then(r=>r.json()).catch(()=>({}));
      if(status.status==='RUNNING'&&!$('form').closest('section').hidden&&id===serial){
        const completed=status.completed;
        const check=async()=>{
          if(id!==serial||$('form').closest('section').hidden)return;
          const next=await fetch('/api/range').then(r=>r.json()).catch(()=>null);
          if(!next)return;
          if(next.status!=='RUNNING'||next.completed!==completed)load();
          else timer=setTimeout(check,5000);
        };
        timer=setTimeout(check,5000);
      }
    }catch(e){
      if(id!==serial)return;
      warn(L('查询失败，','Search failed. ')+e.message);$('total').textContent=L('请重新查询','Retry search');
      data=null;rows=[];$('rows').replaceChildren();choose(null);$('export').disabled=true;
      $('next').disabled=$('prev').disabled=true;$('page').textContent='';
    }
  }
  $('form').onsubmit=e=>{e.preventDefault();load();};
  $('latest').onclick=()=>{if(latest){first.value=last.value=latest;timeline.sync(first.value,last.value,true);load();}};
  $('next').onclick=()=>{page++;render();};$('prev').onclick=()=>{page--;render();};
  for(const control of [first,last,sat,channel])control.onchange=()=>{if(first.value&&last.value)load();};
  $('lag').onchange=$('angle').onchange=filter;
  $('export').onclick=()=>{
    const keys=['platform','geo_platform','geo_instrument','polar_utc','geo_utc',
      'start_utc','end_utc','geo_window_start_utc','geo_window_end_utc','geo_scan_count',
      'delta_s','region','scan_row','scan_col','cycle_utc','zenith','lat','lon','direction',
      'epoch','retained','model','sample_seconds','max_time_seconds','max_zenith_deg'];
    const header=L('极轨卫星,静轨卫星,静轨仪器,极轨时刻UTC,静轨估计时刻UTC,极轨窗口开始UTC,极轨窗口结束UTC,静轨估计窗口开始UTC,静轨估计窗口结束UTC,静轨估计扫描时刻数,静轨减极轨秒,区域,估计扫描行,估计扫描列,扫描轮次开始UTC,静轨天顶角度,纬度,经度,轨向,根数历元UTC,沿用旧结果,标称模型,采样秒,时差上限秒,天顶角上限度','Polar satellite,GEO satellite,GEO instrument,Polar pass UTC,Estimated GEO UTC,Polar window start UTC,Polar window end UTC,Estimated GEO window start UTC,Estimated GEO window end UTC,Estimated GEO scan count,GEO minus polar (s),Region,Scan row,Scan column,Scan cycle UTC,GEO zenith (deg),Latitude,Longitude,Direction,Epoch UTC,Previous result,Model,Sample interval (s),Max offset (s),Max zenith (deg)');
    const csv=[header,...rows.map(e=>keys.map(k=>'"'+UI.text(String(k==='platform'&&e.platform.startsWith('N')&&e.platform.length>=18?HirasOrbit.name(e.platform):e[k]??'')).replaceAll('"','""')+'"').join(','))].join('\r\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
    a.download='GEO_'+channel.value+'_'+first.value+'_'+last.value+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  };
  tab.addEventListener('click',()=>{initMap();load();});
  for(const b of document.querySelectorAll('[data-tab]')){
    b.addEventListener('click',()=>{if(b!==tab)clearTimeout(timer);});
  }
  if(location.hash==='#geo'||Object.hasOwn(window.SCPGeo,location.hash.slice(1)))tab.click();
})();
