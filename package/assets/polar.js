'use strict';
(()=>{
  const $=id=>document.getElementById('polar-'+id),o=ol,orbit=HirasOrbit;
  const palette={source:'#50dcff',target:'#ff97cc'};
  let map,source,chosen,detail,request,close=false,extent;
  const visible=()=>!document.getElementById('overview').hidden;
  function init(){
    if(map)return;
    HirasMapTools.register();
    const base=new o.layer.Tile({source:new o.source.XYZ({
      projection:'EPSG:4326',tileGrid:HirasMapTools.tileGrid(5),wrapX:true,
      url:'/map-assets/tiles/{z}/{x}/{y}.jpg',attributions:L('NASA Blue Marble · 离线底图','NASA Blue Marble · Offline map')})});
    source=new o.source.Vector({wrapX:false});
    map=new o.Map({target:'polar-map',layers:[base,new o.layer.Vector({source})],
      view:new o.View({projection:'EPSG:4326',center:[90,20],zoom:1})});
    new ResizeObserver(()=>{if(visible())fit();}).observe($('map'));
  }
  const stroke=(color,width)=>new o.style.Stroke({color,width});
  const fill=color=>new o.style.Fill({color});
  function feature(geometry,styles){
    const f=new o.Feature(geometry);f.setStyle(styles);source.addFeature(f);
  }
  function fit(){
    map.updateSize();
    if(!extent||!map.getSize()?.[0])return;
    map.getView().fit(extent,{padding:[28,35,28,35],maxZoom:8});
  }
  function draw(){
    const e=detail.event,p=e.intersection_position;
    const code=Math.abs(p.latitude)>=55?(p.latitude>0?'EPSG:3413':'EPSG:3031'):'EPSG:4326';
    const geo=code==='EPSG:4326';
    // Keep tracks continuous when a low-latitude pass crosses the date line.
    const project=([lon,lat])=>geo?[lon+360*Math.round((p.longitude-lon)/360),lat]:
      o.proj.transform([lon,lat],'EPSG:4326',code);
    const centre=project([p.longitude,p.latitude]);
    source.clear();extent=null;
    map.setView(new o.View({projection:code,center:centre,zoom:2,multiWorld:geo,maxZoom:10}));
    const minutes=close?2:5;
    const paths=detail.tracks.map(t=>({track:t,coords:orbit.windowTrack(t,null,minutes*60).map(project)}));
    for(const {track,coords} of paths){
      const color=palette[track.role],line=new o.geom.LineString(coords);
      // A dashed second line keeps both colours visible on near-coincident passes.
      const dashed=e.mode==='SNOX'&&track.role==='target';
      const style=(c,width,z)=>new o.style.Style({stroke:new o.style.Stroke({
        color:c,width,lineDash:dashed?[10,9]:undefined}),zIndex:z});
      feature(line,[style('#0a1a2c',6,1),style(color,3.6,2)]);
      const f=track.role==='source'?.86:.72;
      const a=line.getCoordinateAt(f-.01),b=line.getCoordinateAt(f+.01);
      feature(new o.geom.Point(line.getCoordinateAt(f)),new o.style.Style({
        image:new o.style.RegularShape({points:3,radius:10,stroke:stroke('#071624',1.7),
          fill:fill(color),rotation:Math.atan2(b[0]-a[0],b[1]-a[1]),rotateWithView:true}),zIndex:3}));
      const dir=e[track.role+'_direction'];
      $(track.role).textContent=orbit.name(track.platform)+(dir==='ASCENDING'?L(' · 升轨',' · Asc'):dir==='DESCENDING'?L(' · 降轨',' · Desc'):'');
    }
    feature(new o.geom.Point(centre),new o.style.Style({
      image:new o.style.Circle({radius:6.5,fill:fill('#ffac42'),stroke:stroke('#182131',2)}),zIndex:4}));
    $('projection').textContent=geo?L('经纬度','Lat / Lon'):p.latitude>0?L('北极投影','Arctic'):L('南极投影','Antarctic');
    $('point').textContent=e.mode==='SNOX'?L('近重叠代表点','Near overlap'):L('轨道交点','Crossing');
    const coord=(v,a,b)=>Math.abs(v).toFixed(3)+'°'+(v<0?b:a);
    const clock=iso=>iso.slice(5,19).replace('T',' ')+' UTC';
    const facts=[
      [L('轨迹','Track'),L('各自过境前后 ','Each pass ±')+minutes+L(' 分钟',' min')],
      [L('时差','Offset'),(e.time_difference_seconds>0?'+':'')+e.time_difference_seconds.toFixed(1)+' s'],
      [L('位置','Location'),coord(p.latitude,'N','S')+'  '+coord(p.longitude,'E','W')],
      [L('交角','Angle'),e.track_angle_degrees.toFixed(2)+'°'+(e.mode==='SNOX'?L('  ·  近接距离 ','  ·  Distance ')+e.distance_km.toFixed(2)+' km':'')],
      [orbit.name(e.source_platform),clock(e.source_time)],
      [orbit.name(e.target_platform),clock(e.target_time)]];
    $('detail').replaceChildren(...facts.map(([title,value])=>{
      const item=document.createElement('p'),label=document.createElement('span'),val=document.createElement('b');
      label.textContent=title;val.textContent=value;item.append(label,val);return item;
    }));
    $('info').hidden=false;
    extent=source.getExtent();fit();map.renderSync();
  }
  function note(text){
    $('message').textContent=text;$('message').hidden=!text;
    for(const id of ['zoom','wide'])$(id).disabled=!detail;
  }
  function setClose(value){
    close=value;
    $('wide').setAttribute('aria-pressed',String(!close));
    $('zoom').setAttribute('aria-pressed',String(close));
    if(detail)draw();
  }
  $('wide').onclick=()=>setClose(false);
  $('zoom').onclick=()=>setClose(true);
  async function show(){
    if(!visible())return;
    init();map.updateSize();
    if(!chosen||request||detail)return;
    const job=new AbortController();request=job;
    const timer=setTimeout(()=>job.abort(),30000);
    $('map').setAttribute('aria-busy','true');
    try{
      const args=new URLSearchParams({dataset:chosen.dataset,id:chosen.id});
      const response=await fetch('/api/orbit-review/event?'+args,{signal:job.signal});
      if(!response.ok)throw Error(L('未能读取轨迹','Cannot read tracks'));
      const value=await response.json();
      if(request!==job)return;
      if(value.tracks?.length!==2)throw Error(L('双星轨迹不完整','Incomplete tracks'));
      detail=value;draw();note('');
    }catch(err){
      if(request!==job)return;
      source.clear();extent=detail=null;$('info').hidden=true;
      note((job.signal.aborted?L('轨迹加载超时','Track request timed out'):err.message)+L('，请重选事件或打开详细轨道。','. Select the event again or open Details.'));
    }finally{
      clearTimeout(timer);
      if(request===job){request=null;$('map').setAttribute('aria-busy','false');}
    }
  }
  function choose(e,href){
    if(e)$('link').href=href;
    if(e&&chosen?.id===e.id&&chosen.dataset===e.dataset&&(detail||request))return;
    request?.abort();request=detail=extent=null;source?.clear();chosen=e;
    $('map').setAttribute('aria-busy','false');$('info').hidden=true;$('link').hidden=!e;
    $('title').textContent=e?orbit.pairName(e)+(e.geometry_only?L(' · 仅几何',' · Geometry only'):'')+'  ·  '+(e.mode==='SNOX'?'SNO-X':'SNO'):L('双星轨迹','Ground tracks');
    note(e?L('正在读取双星轨迹…','Loading tracks…'):L('暂无交叉事件','No crossings'));
    show();
  }
  globalThis.PolarMap={choose,show};
})();
