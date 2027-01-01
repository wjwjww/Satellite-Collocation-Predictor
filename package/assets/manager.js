'use strict';
const $=id=>document.getElementById(id), zh=new URLSearchParams(location.search).get('lang')==='zh';
const L=(a,b)=>zh?a:b, label=s=>L(...s.split('|'));
document.documentElement.lang=zh?'zh-CN':'en';
document.querySelectorAll('[data-l]').forEach(n=>n.textContent=label(n.dataset.l));
document.title=document.querySelector('h1').textContent+' · SCP';
$('lang').textContent=L('English','中文');
$('back').href='/?lang='+L('zh','en')+'#satellites';
$('search').placeholder=L('搜索名称或编号，如 Aqua、27424','Satellite name or ID, e.g. Aqua or 27424');
$('search').setAttribute('aria-label',$('search').placeholder);
function placeNoradTip(){
 const help=$('noradHelp');
 help.parentElement.classList.toggle('below',help.getBoundingClientRect().top<$('noradTip').offsetHeight+8);
}
$('noradHelp').onmouseenter=$('noradHelp').onfocus=placeNoradTip;
const fields={slot:['标称经度 °|Nominal longitude °',-180,180],period:['周期（分钟）|Cycle (min)',1,1440],west:['西界 °|West °',-180,180],east:['东界 °|East °',-180,180],south:['南界 °|South °',-90,90],north:['北界 °|North °',-90,90],offset:['首轮开始 UTC|First start UTC'],sweep:['单次用时（秒）|Sweep time (s)',1,86400]};
for(const [id,[title,min,max]] of Object.entries(fields)){
 const box=document.createElement('label'),span=document.createElement('span'),input=document.createElement('input');
 span.textContent=label(title);input.id=id;input.required=true;
 if(id==='offset'){input.type='time';input.step=1}
 else Object.assign(input,{type:'number',min,max,step:['period','sweep'].includes(id)?1:'any'});
 box.append(span,input);$('fields').append(box);
}
const extras=[{name:'Aqua',norad:27424,type:'polar'},{name:'Terra',norad:25994,type:'polar'}];
const fyCatalog=[32958,37214,39260,43010,49008,57490,56232,65815].map((norad,i)=>({norad,name:'FY-3'+'ABCDEFGH'[i],type:'polar'}));
const synonyms={
 43013:['NOAA-20','JPSS-1'],54234:['NOAA-21','JPSS-2'],37849:['SNPP','NPP','Suomi NPP','索米'],
 65159:['Metop SG A1','Metop SGA1'],43823:['GK2A','GEO KOMPSAT 2A','千里眼2A'],
 40267:['H8','Himawari 8','葵花8号','葵花八号','向日葵8号'],
 41836:['H9','葵花九号','Himawari 9','葵花9号','葵花9','向日葵9号','AHI'],54743:['MTG I1','Meteosat 12','Met 12'],
 28912:['MSG 2','Meteosat 9','Met 9','M9','IODC','印度洋'],
 38552:['MSG 3','Meteosat 10','Met 10'],60133:['GOES East','GOES 19'],51850:['GOES West','GOES 18']
};
function normalize(t){
 return String(t).normalize('NFKC').toUpperCase().replace(/[\s_().–—-]/g,'').replace(/风云|風雲|FENGYUN/g,'FY')
  .replace(/一/g,'1').replace(/二/g,'2').replace(/三/g,'3').replace(/四/g,'4').replace(/[号號星]/g,'');
}
function queryForCatalog(text){
 const q=normalize(text);
 if(/^FY[1-4]?[A-Z]?$/.test(q))return q;
 if(/^NOAA\d+$/.test(q))return 'NOAA '+q.slice(4);
 const match=Object.entries(synonyms).find(([,names])=>names.some(n=>normalize(n)===q));
 return match?match[0]:text.trim();
}
function score(q,r){
 const values=[r.name,r.norad,r.instrument||'',...(synonyms[r.norad]||[])].map(normalize);
 if(values.includes(q))return 0;
 if(values.some(x=>x.startsWith(q)))return 1;
 if(values.some(x=>x.includes(q)))return 2;
 if(q.length>=4&&/^[A-Z]+$/.test(q)&&values.some(x=>{
  const t=x.replace(/[^A-Z]/g,'');
  return [...q].some((_,i)=>t.startsWith(q.slice(0,i)+q.slice(i+1))||t.slice(0,i)+t.slice(i+1,q.length+1)===q);
 }))return 3;
 return 10;
}
function catalog(extra=[]){
 const family=tab==='polar'?[...extras,...fyCatalog]:[];
 const seen=new Map();
 for(const r of [...state.rows,...family,...extra]){
  const known=state.rows.find(v=>v.norad===r.norad);
  const geo=known?isGeo(known):r.type==='unknown'?/^(FENGYUN [24]|GOES |HIMAWARI|METEOSAT|GEO-KOMPSAT|MTG-)/i.test(r.name)||(!/^FENGYUN [13]/i.test(r.name)&&tab==='geo'):isGeo(r);
  if(geo!==(tab==='geo'))continue;
  if(!seen.has(r.norad))seen.set(r.norad,{...r});
  else if(r.instrument)seen.get(r.norad).instrument+=' '+r.instrument;
 }
 return [...seen.values()];
}
function showMatches(query,extra=[]){
 const q=normalize(query);
 const results=catalog(extra).map(r=>[r,score(q,r)]).filter(([r,v])=>q?(v<10||extra.some(x=>x.norad===r.norad)):(tab==='polar'?extras.some(x=>x.norad===r.norad):false));
 results.sort((a,b)=>a[1]-b[1]||a[0].name.localeCompare(b[0].name,'en',{numeric:true}));
 $('choices').replaceChildren(...results.slice(0,40).map(([r])=>btn(r.name+' · '+r.norad,()=>select(r))));
 return results.length;
}
let state,tab=new URLSearchParams(location.search).get('tab')==='geo'?'geo':'polar',editing=-1,timer,working=false,demo=false;
function notify(s,error=false){
 const n=$('message');n.textContent=s;n.hidden=false;n.className=error?'error':'';
 clearTimeout(timer);timer=setTimeout(()=>n.hidden=true,error?9500:4500);
}
function btn(text,click){
 const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=click;return b;
}
function explain(){
 const isPolar=tab==='polar',width=+$('width_km').value;
 for(const b of $('widthChoices').children)b.classList.toggle('chosen',Number(b.value)===width);
 $('source').replaceChildren();
 if(isPolar&&[27424,25994].includes(+$('norad').value)){
  const link=document.createElement('a');
  link.href='https://modis.gsfc.nasa.gov/about/specifications.php';link.rel='noreferrer';link.target='_blank';
  link.textContent=L('NASA MODIS 幅宽示例 ↗','NASA MODIS swath example ↗');
  const example=widthButton(2330);
  example.className='example';
  $('source').append(link,'  ',example);
 }
 if(isPolar)swathSketch(width);
 const hints=[];
 if(editing>=0){
  const row=state.rows[editing];
  if(row.pending_widths)hints.push(L('旧清单有多个幅宽。请自行选择或输入幅宽，保存后启用。','Multiple saved swaths. Choose or enter a width to enable this satellite.'));
  else if(!isPolar||width!==row.width_km)hints.push(L('修改参数后单独归档，原有结果保留。','Changed settings use a separate archive. Existing results are kept.'));
 }
 if(demo)hints.push(L('演示参数不代表实际观测计划，请核实后保存。','Illustration only. Check the actual scan plan before saving.'));
 $('notice').textContent=hints.join(' ');
}
function widthButton(w){
 const b=btn(w+' km',()=>{$('width_km').value=w;explain()});
 b.value=w;return b;
}
function fill(r={},idx=-1){
 editing=idx;demo=false;
 $('addSensor').hidden=true;$('modelView').hidden=true;$('configure').hidden=false;
 $('newGeo').hidden=tab!=='geo';
 const geo=tab==='geo';
 $('configure').reset();
 $('heading').textContent=geo?(idx>=0?L('编辑扫描模型','Edit scan model'):L('添加静轨仪器','Add GEO instrument')):(idx>=0?L('修改扫描幅宽','Edit swath width'):L('添加极轨卫星','Add polar satellite'));
 $('finder').hidden=idx>=0||!!(geo&&r.norad);
 $('polar').hidden=$('width_km').disabled=geo;
 $('geo').disabled=$('geo').hidden=!geo;
 $('save').textContent=r.pending_widths?L('保存并启用','Save and enable'):L('保存并应用','Save and apply');
 $('clearForm').textContent=idx>=0||geo?L('取消','Cancel'):L('清空','Clear');
 $('name').placeholder=geo?'FY-4B':'Aqua';$('norad').placeholder=geo?'48808':'27424';
 $('search').placeholder=geo?L('搜卫星、仪器或编号，如 FY、AHI','Satellite, sensor or ID, e.g. FY, AHI'):L('搜卫星或编号，如 FY、风云、NOAA','Satellite name or ID, e.g. FY, NOAA');
 $('search').setAttribute('aria-label',$('search').placeholder);
 for(const k of ['name','norad','instrument','width_km'])$(k).value=r[k]??'';
 $('norad').readOnly=$('name').readOnly=idx>=0||!!(geo&&r.norad&&state.rows.some(v=>v.norad===r.norad));
 $('widthChoices').replaceChildren(...[...new Set(r.pending_widths||[100,500,1000,2000])].map(widthButton));
 for(const k of Object.keys(fields)){
  if(r[k]==null)$(k).value='';
  else $(k).value=k==='offset'?new Date(r[k]*1000).toISOString().slice(11,19):k==='period'?r[k]/60:r[k];
 }
 $('reverse').value=r.reverse?'1':'0';
 explain();
}
$('width_km').oninput=$('norad').oninput=explain;
$('demo').onclick=()=>{
 const anchor=Number($('slot').value||105);
 const sample={slot:anchor,period:15,west:Math.max(-180,anchor-25),east:Math.min(180,anchor+25),south:10,north:45,offset:'00:00:00',sweep:600,reverse:0};
 for(const [k,val] of Object.entries(sample))$(k).value=val;
 demo=true;explain();
};
async function request(suffix='',body){
 const response=await fetch('/api/profiles'+suffix,body?{method:'POST',headers:{'content-type':'application/json','x-orbit-session':state.session},body:JSON.stringify(body)}:{});
 if(response.status===403)throw Error(L('会话已更新，请刷新页面。','Session changed. Reload this page.'));
 const data=await response.json();
 if(!response.ok)throw Error(data.error||'SCP '+response.status);
 return data;
}
function confirmChange(title,summary,details=''){
 const dialog=$('confirm');
 $('dialogTitle').textContent=title;$('summary').textContent=summary;$('changeDetails').textContent=details;
 dialog.returnValue='cancel';dialog.showModal();
 return new Promise(resolve=>dialog.onclose=()=>resolve(dialog.returnValue==='ok'));
}
const isGeo=r=>r.type!=='polar';
const same=(a,b)=>a.norad===b.norad&&isGeo(a)===isGeo(b)&&(!isGeo(a)||a.instrument.toLowerCase()===b.instrument.toLowerCase());
const desc=r=>isGeo(r)?r.name+' / '+r.instrument:r.name;
function tag(r){
 if(!isGeo(r))return r.pending_widths?L('待选幅宽','Choose width'):r.width_km+' km';
 if(r.type==='disk'){
  const mode=r.norad===40267?L('历史全圆盘','Historical full disk'):r.norad===28912?L('印度洋全圆盘','IODC full disk'):L('全圆盘估算','Full disk estimate');
  return mode+' · '+r.period/60+L(' 分钟',' min');
 }
 if(r.type==='giirs')return L('中国区 REGC · 2 小时一轮','China REGC · 2 h cycle');
 if(r.type==='irs')return L('LAC 1–4 分区轮扫 · 每 15 分钟一个分区','LAC 1–4 rotation · one sector per 15 min');
 return L('区域线性估算 · ','Regional estimate · ')+r.period/60+L(' 分钟一轮',' min cycle');
}
function slot(r){return r.type==='giirs'?105:r.type==='irs'?0:r.slot}
function longitude(n){return Math.abs(n)+'°'+(n>0?'E':n<0?'W':'')}
async function store(rows,clear=false,focusRow=null){
 if(working)return;
 working=true;$('save').disabled=true;
 try{
  state=await request('',{revision:state.revision,rows});
  if(clear){resetPanel(focusRow)}
  else draw(focusRow);
  if(focusRow){
   const list=$('rows'),child=list.querySelector('.selected');
   if(child)list.scrollTop+=child.getBoundingClientRect().top-list.getBoundingClientRect().top-(list.clientHeight-child.clientHeight)/2;
  }
  notify(L('已应用到桌面程序和预报网页 · ','Applied to desktop and viewer · ')+state.pairs+L(' 个组合',' pairs'));
  try{localStorage.setItem('scp-profiles',String(Date.now()))}catch{}
 }catch(e){notify(e.message,true)}
 finally{working=false;$('save').disabled=false}
}
$('configure').onsubmit=async e=>{
 e.preventDefault();
 const r={name:$('name').value.trim(),norad:+$('norad').value,type:tab,enabled:editing<0||!!state.rows[editing].pending_widths||state.rows[editing].enabled};
 if(isGeo(r))r.instrument=$('instrument').value.trim();
 if(!r.name||(isGeo(r)&&!r.instrument))return notify(L('请填写名称。','Enter a name.'),true);
 if(state.rows.some((v,i)=>i!==editing&&same(v,r)))return notify(isGeo(r)?L('已有该仪器，请编辑或启用。','Already listed. Edit or enable this instrument.'):L('此卫星已在清单中，请点击「修改幅宽」。','Already listed. Select Edit swath.'),true);
 if(isGeo(r)){
  for(const k of Object.keys(fields))r[k]=k==='offset'?$('offset').value.split(':').reduce((n,v,i)=>n+Number(v)*[3600,60,1][i],0):+$(k).value;
  r.period*=60;r.reverse=$('reverse').value==='1';
  if(r.sweep>r.period||86400%r.period||r.south>=r.north||r.west>=r.east)return notify(L('请检查边界、周期和用时。一次扫描不能超过周期。','Check bounds, cycle and duration. A sweep cannot exceed its cycle.'),true);
  if(demo&&!await confirmChange(desc(r),L('示例仅演示格式。请确认已核实扫描参数后再应用。','The sample only illustrates the format. Apply only if you verified these parameters.')))return;
 }else r.width_km=+$('width_km').value;
 const rows=state.rows.slice();rows[editing<0?rows.length:editing]=r;tab=r.type;
 await store(rows,true,r);
};
function select(r){
 const idx=state.rows.findIndex(v=>v.norad===r.norad),other=state.rows[idx];
 const orbit=other?.type||r.type;
 if(orbit!=='unknown'&&((orbit==='polar')!==(tab==='polar')))return notify(L('请切换到相应的轨道类型。','Switch to the corresponding orbit tab.'),true);
 if(tab==='polar'){
  fill(other||r,idx);draw(other);
  $('hint').textContent=L('已填入编号。可输入跨轨全幅宽或选择下方数值。','Catalog ID filled. Enter a full swath or choose a width below.');
  $('width_km').focus();
 }else{
  if(other&&!r.add){showModel(state.rows.find(v=>v.norad===r.norad&&normalize(v.instrument)===normalize($('search').value))||other);return}
  fill({name:other?.name||r.name,norad:r.norad,slot:other?slot(other):null});
  $('hint').textContent=L('已填入卫星。请核对标称星位和实际扫描计划。','Verify the slot and the scan schedule.');
  draw();$('instrument').focus();
 }
}
function suggest(){
 if(!state)return;
 const query=$('search').value.trim(),count=showMatches(query);
 $('hint').textContent=query?(count?L('按别名和编号匹配 · ','Alias and ID matches · ')+count:L('本地未找到，试试在线搜索。','No local matches. Try online search.')):tab==='geo'?L('已预设的仪器可直接在清单中启用。','Enable a preset directly in the list.'):L('选择搜索结果可自动填入名称和编号。','Choose a match to fill in its name and ID.');
}
$('search').oninput=suggest;
$('clearForm').onclick=()=>resetPanel();
$('newGeo').onclick=()=>{fill();$('search').value='';suggest();draw();$('search').focus()};
function resetPanel(r){
 $('search').value='';fill();suggest();
 const model=tab==='geo'&&((r&&state.rows.find(v=>same(v,r)))||state.rows.find(isGeo));
 if(model)showModel(model);else draw(r);
}
function showModel(r){
 fill();
 $('configure').hidden=$('finder').hidden=true;
 $('addSensor').hidden=false;
 $('addSensor').onclick=()=>select({...r,add:true});
 $('heading').textContent=L('扫描模型','Scan model');
 const panel=$('modelView');panel.hidden=false;panel.replaceChildren();
 function node(tag,text,parent=panel){
  const e=document.createElement(tag);e.textContent=text;parent.append(e);return e;
 }
 const label=node('div','');label.className='modelTitle';
 node('h3',desc(r),label);
 node('span',r.enabled?L('已启用','Enabled'):L('未启用','Disabled'),label).className=r.enabled?'on':'off';
 geoSketch(node('div',''),r);

 const dl=node('dl','');
 function line(k,v){node('dt',k,dl);node('dd',v,dl)}
 line(L('标称星位','Nominal slot'),longitude(slot(r)));
 const units=L(' 分钟',' min');
 if(r.type==='disk'){
  line(L('观测模式','Mode'),L('全圆盘 · 周期中点估算','Full disk · Midpoint estimate'));
  line(L('扫描周期','Cycle'),r.period/60+units);
  if(r.norad===28912)line(L('业务区域','Service'),L('印度洋（IODC）','Indian Ocean (IODC)'));
  if(r.service?.length){
   const utc=s=>s.slice(0,16).replace('T',' ');
   r.service.forEach(([start,end],i)=>{
    const title=r.norad===40267?(i?L('临时代班','Backup service'):L('主星业务','Primary service')):L('主星业务','Primary service');
    line(title+' (UTC)',utc(start)+(end?' – '+utc(end):L(' 起',' onward')));
   });
  }else line(L('预设起始日','Preset valid from'),r.since+' UTC');
 }else if(r.type==='giirs'){
  line(L('扫描区域','Coverage'),L('中国区 REGC','China REGC'));
  line(L('扫描网格','Scan grid'),L('12 行 × 27 列','12 rows × 27 columns'));
  line(L('扫描周期','Cycle'),L('2 小时','2 hours'));
  line(L('每行间隔','Row interval'),'7.5'+units);
  line(L('轮次开始','Start times'),'01:00, 03:00, …, 23:00 UTC');
 }else if(r.type==='irs'){
  line(L('扫描区域','Coverage'),'LAC 1 – 4');
  line(L('分区时长','Sector duration'),'15'+units);
  line(L('轮扫周期','Full cycle'),L('6 小时','6 hours'));
  line(L('首小时顺序','First hour'),'LAC 3 → 4 → 3 → 4');
 }else{
  line(L('经度范围','Longitude'),longitude(r.west)+' – '+longitude(r.east));
  line(L('纬度范围','Latitude'),r.south+'° – '+r.north+'°');
  line(L('扫描方向','Direction'),r.reverse?L('南 → 北','South → North'):L('北 → 南','North → South'));
  line(L('扫描周期','Cycle'),r.period/60+units);
  line(L('首轮开始','First start'),new Date(r.offset*1000).toISOString().slice(11,19)+' UTC');
  line(L('单次用时','Sweep duration'),r.sweep+L(' 秒',' s'));
 }
 const help=node('div','');help.className='help';
 if(r.type==='disk'){
  if(r.norad===40267)node('small',L('仅补算上述历史时段，其他日期自动跳过。当前常规预报请选择 Himawari-9。','Only the listed historical periods are eligible. Select Himawari-9 for routine forecasts.'),help);
  node('b',L('如何估算观测时间？','How is time estimated?'),help);
  node('small',L('从 00:00 UTC 起按标称周期分段，以时段中点估算。地图仅显示天顶角不超过 70° 的筛选区域。实际像元时间、加密观测与停机情况需查观测文件。','Cycles start at 00:00 UTC. Times use the cycle midpoint within a 70° zenith limit. Check observation files for pixel timing and schedule changes.'),help);
 }else{
 node('b',L('时间匹配','Time matching'),help);
 node('small',L('每 10 秒采样一次极轨星下点，对照该位置的静轨预计扫描时刻，筛选时差不超过 15 分钟、静轨天顶角不超过 70° 的候选。','The polar ground track is sampled every 10 s. Candidates must be within 15 min of the estimated scan and within a 70° GEO zenith angle.'),help);
 }
 draw(r);
}
$('lookup').onsubmit=async e=>{
 e.preventDefault();const q=$('search').value.trim();
 if(!q)return $('search').focus();
 $('find').disabled=true;$('hint').textContent=L('正在检索卫星目录…','Searching the catalog…');
 try{
  const key=queryForCatalog(q),origin=tab;
  const results=await request('/search',{q:key});
  if(tab!==origin||$('search').value.trim()!==q)return;
  const n=showMatches(q,results);
  $('hint').textContent=n?L('合并本地与在线结果 · ','Local and online matches · ')+n+L('，请核对轨道类型。',' · Verify orbit type.'):L('未找到。请核对名称或编号。','Check the name or catalog number.');
 }catch(err){if($('search').value.trim()===q)$('hint').textContent=L('在线搜索失败，仍可选择本地结果。','Search unavailable. Local matches are still available. ')+err.message}
 finally{$('find').disabled=false}
};
function draw(focusRow=null){
 const geo=tab==='geo', list=$('rows');
 $('counts').textContent=state.pairs+L(' 个组合',' pairs');
 $('library').classList.toggle('geoList',geo);
 $('listHint').textContent=geo?L('选择仪器查看模型。开启右侧开关即可加入预报。','Select an instrument to inspect its model. Switch it on to include it in forecasts.'):L('↑ 升轨　↓ 降轨　赤道过境时间为地方太阳时。','↑ Ascending　↓ Descending　Equator crossings use local solar time.');
 list.replaceChildren();
 for(const b of $('filters').children){
  const rows=state.rows.filter(r=>isGeo(r)===(b.dataset.tab==='geo'));
  b.classList.toggle('active',tab===b.dataset.tab);
  b.setAttribute('aria-pressed',String(tab===b.dataset.tab));
  b.textContent=label(b.dataset.l)+'  '+new Set(rows.filter(r=>r.enabled).map(r=>r.norad)).size+' / '+new Set(rows.map(r=>r.norad)).size;
  b.onclick=()=>{
   if(tab===b.dataset.tab)return;
   tab=b.dataset.tab;list.scrollTop=0;
   history.replaceState(null,'','?lang='+L('zh','en')+'&tab='+tab);
   $('message').hidden=true;resetPanel();
  };
 }
 const node=(cls,text='')=>{const e=document.createElement('div');e.className=cls;e.textContent=text;return e};
 const labels=[L('卫星 / NORAD','Satellite / NORAD'),geo?L('仪器 / 扫描模型','Sensor / Scan model'):L('观测幅宽','Swath'),L('操作','Action'),L('启用','On')];
 if(geo)labels.splice(1,0,L('标称星位','Slot'));
 else labels.splice(2,0,L('轨道高度','Altitude'),L('赤道过境','Equator crossings'));
 $('columns').replaceChildren(...labels.map(v=>node('',v)));
 const sorted=state.rows.map((r,i)=>[r,i]).filter(([r])=>isGeo(r)===geo);
 const order=[...new Set(sorted.map(([r])=>r.norad))];
 const enabled=sorted.filter(([r])=>r.enabled).length;
 $('inventory').textContent=geo?L('仪器已启用 ','Sensors on ')+enabled+' / '+sorted.length:'';
 if(geo)$('columns').children[1].className='slotColumn';
 sorted.sort(([a],[b])=>order.indexOf(a.norad)-order.indexOf(b.norad));
 for(const [r,i] of sorted){
   const row=node('item'+(geo?' sensor':'')+(focusRow&&same(focusRow,r)?' selected':''));
   const title=node('cell'),name=document.createElement('b'),id=document.createElement('small');
   name.textContent=r.name;id.textContent='NORAD '+r.norad;title.append(name,id);
   const info=node('detail');
   if(geo){
    const b=document.createElement('b'),sm=document.createElement('small');
    b.textContent=r.instrument;
    const compactSlot=document.createElement('span');compactSlot.className='compactSlot';compactSlot.textContent=' · '+longitude(slot(r));
    b.append(compactSlot);sm.textContent=tag(r);info.append(b,sm);
   }else info.textContent=tag(r);
   const actions=node('actions');
   const edit=()=>{fill(r,i);draw(r);$(geo?'instrument':'width_km').focus()};
   const open=()=>geo?showModel(r):edit();
   row.onclick=e=>{
    if(e.target.closest('button,a,input,select'))return;
    if(!geo&&editing===i){$('width_km').focus();return}
    open();
   };
   actions.append(btn(geo?L('查看','View'):L('修改幅宽','Edit swath'),open));
   if(r.type==='geo')actions.append(btn(L('编辑','Edit'),edit));
   if(!state.defaults.some(v=>same(v,r)))actions.append(btn('×',async()=>{
    if(await confirmChange(desc(r),L('从清单移除？已保存的结果会保留。','Remove from the list? Saved results will be kept.')))await store(state.rows.filter((v,j)=>i!==j),true);
   }));
   if(actions.lastChild.textContent==='×')actions.lastChild.title=L('移除','Remove');
   const toggle=btn('',()=>{if(r.pending_widths)return edit();
    const rows=state.rows.slice();rows[i]={...r,enabled:!r.enabled};
    store(rows,editing===i||!$('modelView').hidden,r);
   });
   toggle.className='toggle';toggle.setAttribute('role','switch');toggle.setAttribute('aria-checked',String(r.enabled));toggle.setAttribute('aria-label',desc(r));
   toggle.title=r.enabled?L('已启用 · 点击停用','Enabled · Disable'):L('已停用 · 点击启用','Disabled · Enable');
   row.append(title);
   if(geo)row.append(node('slotColumn',longitude(slot(r))));
   row.append(info);
   if(!geo){
    const orbit=state.orbits?.[r.norad];
    const altitude=node('altitude',orbitAltitude(orbit?.height_km));
    const times=node('nodeTimes');
    if(orbit?.height_km){
     const passes=orbit.equator_passes;
     for(const [direction,arrow,label] of [['ASCENDING','↑',L('升轨','Ascending')],['DESCENDING','↓',L('降轨','Descending')]]){
      const time=document.createElement('span');
      time.textContent=arrow+' '+nodeClock(passes,direction);
      time.title=label+L('赤道过境 · 地方太阳时',' equator crossing · local solar time');
      times.append(time);
     }
     altitude.title=L('根数历元 ','Element epoch ')+orbit.epoch_utc.slice(0,19).replace('T',' ')+' UTC';
    }else times.textContent='—';
    if(!orbit?.height_km||orbit.overview_cached||orbit.retired){
     const note=document.createElement('small');
     note.textContent=orbit?.height_km?L('历史根数','Historical'):L('暂无根数','No elements');
     altitude.append(note);
    }
    row.append(altitude,times);
   }
   row.append(actions,toggle);list.append(row);
 }
}
$('export').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'SCP-profiles-1',rows:state.rows},null,2)],{type:'application/json'}));
 a.download='SCP-profiles.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};
async function replace(title,rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>64||rows.some(r=>typeof r?.name!=='string'||(isGeo(r)&&typeof r.instrument!=='string')||!Number.isInteger(r.norad)))throw Error(L('请选择 SCP 导出的配置。','Use an SCP profile export.'));
 const unique=new Map();
 for(const r of rows.filter(r=>!isGeo(r))){
  const prev=unique.get(r.norad);
  if(prev){
   if(prev.width_km===r.width_km&&!prev.pending_widths)prev.enabled=prev.enabled||r.enabled;
   else{
    prev.pending_widths=[...(prev.pending_widths||[prev.width_km]),r.width_km];
    delete prev.width_km;prev.enabled=false;
   }
  }else unique.set(r.norad,{...r});
 }
 rows=[...unique.values(),...rows.filter(isGeo)];
 const summary=L('将替换当前清单，保留预报文件。共 ','Replace the current list and keep forecast files. Profiles: ')+rows.length;
 if(await confirmChange(title,summary,rows.map(r=>desc(r)+' · '+tag(r)+(r.enabled===false?L('（停用）',' (off)'):'')).join('\n')))await store(rows,true);
}
$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{
 const f=$('file').files[0];if(!f)return;
 try{
  if(f.size>65536)throw Error();
  const data=JSON.parse(await f.text());
  if(data.format!=='SCP-profiles-1')throw Error();
  await replace(L('导入清单','Import profiles'),data.rows);
 }catch{notify(L('请选择 SCP 导出的有效配置文件。','Choose a valid SCP profile export.'),true)}
 finally{$('file').value=''}
};
$('defaults').onclick=()=>replace(L('恢复内置清单','Restore default list'),state.defaults);
$('lang').onclick=()=>location.assign('?lang='+L('en','zh')+'&tab='+tab);
request().then(data=>{state=data;resetPanel();
 if(state.rows.some(r=>r.pending_widths))notify(L('旧清单含多个幅宽，请为待选卫星指定幅宽后启用。','Select a width for satellites with multiple previous swaths.'),true)}).catch(err=>{console.error(err);notify(L('服务不可用，请从桌面设置重新打开。','Service unavailable. Reopen from desktop settings.'),true)});

// Draw schematic geometry locally. Coordinates are illustrative, not forecast samples.
function picture(box,height,title){
 box.replaceChildren();box.className='sketch';
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 520 '+height);
 svg.setAttribute('role','img');svg.setAttribute('aria-label',title);
 box.append(svg);
 function add(type,attrs,text,parent=svg){
  const el=document.createElementNS(svg.namespaceURI,type);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
  if(text!=null)el.textContent=text;
  parent.append(el);return el;
 }
 const path=(d,color,w=1,fill='none',extra={})=>add('path',{d,fill,stroke:color,'stroke-width':w,...extra});
 const label=(x,y,t,color='#cbd9e8',align='start')=>add('text',{x,y,fill:color,'text-anchor':align,'font-size':13,'font-weight':500},t);
 for(let x=0;x<520;x+=26)path('M'+x+' 0v'+height,'#233243',.6);
 for(let y=0;y<height;y+=26)path('M0 '+y+'h520','#233243',.6);
 if(height>160)label(503,20,L('示意图','Schematic'),'#8ba3bc','end');
 return {add,path,label};
}
function swathSketch(value){
 const {add,path,label}=picture($('polarSketch'),156,L('两条星下轨迹与跨轨幅宽','Ground tracks and cross-track swath'));
 const valid=value>0&&value<6300,w=valid?Math.min(48,7+Math.sqrt(value)*.72):39;
 const band=(x,y,a,width,color)=>{
  const g=add('g',{transform:'translate('+x+' '+y+') rotate('+a+')'});
  add('rect',{x:-530,y:-width,width:1060,height:2*width,fill:color,opacity:.13},null,g);
  add('path',{d:'M-530 '+width+'h1060 M-530 '+(-width)+'h1060',stroke:color,opacity:.68,'stroke-width':1},null,g);
  add('path',{d:'M-530 0h1060',stroke:color,'stroke-width':2},null,g);
  add('path',{d:'M109 -5L123 0L109 5Z',fill:color},null,g);return g;
 };
 band(283,78,33,25,'#ce9df5');
 const group=band(283,78,-12,w,'#4ecbff');
 add('path',{d:'M-102 '+(-w)+'v'+2*w+' M-109 '+w+'h14 M-109 '+(-w)+'h14',stroke:'#eefaff','stroke-width':1.5,transform:'translate(0 -0.5)'},null,group);
 add('path',{d:'M-106 '+(6-w)+'l4 -6 4 6 M-106 '+(w-6)+'l4 6 4 -6',fill:'none',stroke:'#eefaff','stroke-width':1.4},null,group);
 add('circle',{cx:283,cy:78,r:5,fill:'#ffb449',stroke:'#182535','stroke-width':2});
 path('M288 82L307 101H333','#ffbc66');
 label(340,106,L('轨道交点','Intersection'),'#ffcb80');
 label(504,144,L('示意图','Schematic'),'#8ba3bc','end');
 label(15,24,L('观测幅宽','Swath width'),'#8edaff');
 label(15,45,valid?value+' km':L('待设置','Set a width'),'#f0f9ff');
 path('M91 43H116L'+(283-102*.97815-w*.20791)+' '+(78+102*.20791-w*.97815),'#cfefff');
}
function geoSketch(box,r){
 const {path,add,label}=picture(box,202,L('静轨扫描与极轨过境示意图','GEO scan and polar crossing'));
 const cx=130,cy=101,R=87,cyan='#5dd6ff',gold='#ffc16f',mint='#55dec6';
 const circle=(x,y,r,fill,stroke)=>add('circle',{cx:x,cy:y,r,fill,stroke});
 circle(cx,cy,R,'#13304a','#5b9cd0');
 for(let i=-3;i<=3;i++){
   const t=i*Math.PI/8;
   add('ellipse',{cx,cy,rx:Math.max(.1,Math.abs(Math.sin(t))*R),ry:R,fill:'none',stroke:'#365777','stroke-width':.75});
   const d=Math.cos(t)*R;path('M'+(cx-d)+' '+(cy+R*Math.sin(t))+'h'+2*d,'#365777',.75);
 }
 const disk=r.type==='disk',irs=r.type==='irs';
 if(disk||irs){
  circle(cx,cy,76,'#41daba20',mint);
  const step=irs?38:9;
  for(let y=-76+step;y<76;y+=step){
   const d=Math.sqrt(76**2-y*y);
   path('M'+(cx-d)+' '+(cy+y)+'h'+2*d,mint,irs?1.5:.65);
  }
  if(irs)for(let i=0;i<4;i++)label(134,49+i*38,'LAC '+(4-i),'#a8f2ed','middle');
 }else{
  const x=83,y=48,w=103,h=62;
  add('rect',{x,y,width:w,height:h,stroke:mint,fill:'#51deb535'});
  for(let i=1;i<12;i++)path('M83 '+(y+i*h/12)+'h103','#65ceb9',.7);
  if(r.type==='giirs')for(let i=1;i<27;i++)path('M'+(x+i*w/27)+' 48v62','#65ceb9',.4);
 }
 path('M58 187Q73 90 167 8',cyan,2.6);
 path('M132 33l12 -4 -3 12 -3 -7Z',cyan,1,cyan);
 circle(102,81,5,gold,'#122135');
 path('M106 80L220 47H261',gold,1);
 label(270,51,L('候选交叉位置','Candidate location'),gold);
 path('M190 106L231 99H261',mint);
 label(270,103,disk?L('全圆盘内筛选区','Full disk screening area'):irs?L('分区轮扫','Sector rotation'):L('区域扫描','Regional scan'),mint);
 path('M70 148H260',cyan,1);
 label(270,153,L('极轨星下轨迹','Polar ground track'),cyan);
}
