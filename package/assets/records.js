'use strict';
window.ForecastRecords=(()=>{
  const $=id=>document.getElementById(id);
  const first=$('record-start'),last=$('record-end'),sat=$('record-satellite'),
    channel=$('record-channel'),only=$('record-only'),job=$('record-job'),
    rows=$('record-rows'),months=$('record-months'),allButton=$('record-fill'),
    pairButton=$('pair-fill'),dayButton=$('day-fill'),link=$('record-link');
  const entry=new URLSearchParams(location.search);
  let data,selected,active=false,loading=false,posting=false,revision=0,timer,stamp;
  let mode='all',pair=entry.get('rPair'),day=entry.get('rDay');
  const yearPick=$('record-year'),prev=$('record-prev'),next=$('record-next');
  const today=new Date().toISOString().slice(0,10);
  const horizon=new Date(Date.now()+6*86400000).toISOString().slice(0,10);
  const maxYear=Number(horizon.slice(0,4)),minYear=1970;
  let year=Number(entry.get('rYear')),annual,yearDays=[];
  if(!Number.isInteger(year)||year<minYear||year>maxYear)year=Number(today.slice(0,4));
  for(let y=maxYear;y>=minYear;y--)yearPick.add(new Option(y+L(' 年',''),String(y)));
  yearPick.setAttribute('aria-label',L('日历年份（UTC）','Calendar year (UTC)'));
  prev.title=L('上一年','Previous year');next.title=L('下一年','Next year');
  for(const b of [prev,next])b.setAttribute('aria-label',b.title);
  function syncYear(){
    yearPick.value=String(year);
    prev.disabled=year===minYear;next.disabled=year===maxYear;
  }
  function switchYear(y){
    if(y<minYear||y>maxYear||year===y)return;
    year=y;day=null;syncYear();read(true);
  }
  prev.onclick=()=>switchYear(year-1);next.onclick=()=>switchYear(year+1);
  yearPick.onchange=()=>switchYear(Number(yearPick.value));
  syncYear();
  const inFilter=key=>data&&key>=data.dates[0]&&key<=data.dates.at(-1);
  const outside=L('筛选范围外','Outside filter');
  const kind=()=>mode==='geo'?channel.value:mode;
  const names={giirs:'FY-4B / GIIRS',irs:'MTG-S1 / IRS'};
  const title=r=>HirasOrbit.name(r.source)+' × '+(names[r.kind]||HirasOrbit.name(r.target));
  const gap=n=>[-1,-2,-4].includes(n);
  const styles=['has-events','no-events','failed','missing','na'];
  const status=n=>n>0?0:n===0?1:n===-1?3:(n===-3||n===-5)?4:2;
  const labels=[L('有交叉','With events'),L('无交叉','No events'),L('失败或未完成','Failed or partial'),L('未计算','Not run'),L('不适用','Not applicable')];
  const describe=n=>n===-5?L('不适用 · 卫星已退役','Not applicable · Satellite retired'):n>0?n+L(' 项交叉',' events'):n===-4?L('计算未完成','Partial coverage'):n===-2?L('预报失败或缺少根数','Failed or missing elements'):n===-3?L('早于仪器模型适用日期','Before model availability'):labels[status(n)];
  const busy=()=>posting||loading||active;
  function buttons(){
    for(const b of [allButton,pairButton,dayButton]){
      b.disabled=busy()||!data?.session||!(Number(b.dataset.count)>0);
      b.title=!data?.session?L('请从桌面程序打开预报网页','Open the portal from the desktop app'):active?L('已有任务正在计算','A forecast is running'):'';
    }
    $('record-refresh').disabled=loading||posting;
    yearPick.disabled=posting;prev.disabled=posting||year===minYear;next.disabled=posting||year===maxYear;
  }
  function action(b,label,n){
    b.dataset.count=n;
    b.textContent=label+(n&&b!==dayButton?' ('+n+')':'');
  }
  function selectDay(key){
    day=key;
    const r=selected,n=yearDays[annual?.dates.indexOf(day)];
    months.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
    if(n!==undefined)months.querySelector('[data-date="'+day+'"]').setAttribute('aria-pressed','true');
    $('record-selected').textContent=n===undefined?'':day+' UTC  ·  '+describe(n)+(inFilter(day)?'':'  ·  '+outside);
    const mission=annual?.missions?.[r?.source]||annual?.missions?.[r?.target];
    if(n>0&&mission&&day>mission.instrument_end.slice(0,10))
      $('record-selected').textContent+='  ·  '+mission.instrument+L(' 已停用，仅轨道几何',' offline, geometry only');
    link.hidden=!(n>0);
    if(n>0){
      const q=new URLSearchParams({start:day,end:day,satellite:r.source});
      if(r.kind==='polar')q.set('pair',r.id.toLowerCase().replace('_','-'));
      link.href='/?'+q+(r.kind==='polar'?'':'#'+r.kind);
    }
    dayButton.hidden=!gap(n)||!inFilter(day);
    action(dayButton,L('补算当天','Fill this day'),Number(!dayButton.hidden));
    buttons();
  }
  function calendar(r,reset){
    selected=r;
    if(r)pair=r.id;
    for(const tr of rows.children)tr.setAttribute('aria-selected',String(tr.dataset.pair===r?.id));
    $('record-name').textContent=r?title(r):L('预报日历','Forecast calendar');
    action(pairButton,L('补算本组合','Fill pair gaps'),r?.missing||0);
    const scroll=months.scrollTop;
    months.replaceChildren();
    const legend=$('record-legend');
    legend.replaceChildren();
    yearDays=(r&&annual?.rows.find(row=>row.id===r.id)?.days)||[];
    const counts=styles.map(()=>0);
    const fmt=new Intl.DateTimeFormat(L('zh-CN','en-US'),{month:'long',timeZone:'UTC'});
    const week=L('一 二 三 四 五 六 日','Mo Tu We Th Fr Sa Su').split(' ');
    const start=Date.UTC(year,0,1);
    for(let m=0;m<12;m++){
      const begin=Date.UTC(year,m,1),end=Date.UTC(year,m+1,1);
      const section=document.createElement('section');
      section.className='rec-month';
      const heading=document.createElement('h4');
      heading.textContent=fmt.format(begin);
      const grid=document.createElement('div');grid.className='rec-grid';
      for(const name of week){
        const label=document.createElement('span');label.textContent=name;grid.append(label);
      }
      for(let time=begin;time<end;time+=86400000){
        const date=new Date(time),key=date.toISOString().slice(0,10);
        const b=document.createElement('button'),n=yearDays[(time-start)/86400000];
        if(time===begin)b.style.gridColumn=1+(date.getUTCDay()+6)%7;
        b.dataset.date=key;b.textContent=date.getUTCDate();
        if(key===today)b.setAttribute('aria-current','date');
        if(n===undefined){
          b.disabled=true;
          b.title=key+' UTC · '+(key>horizon?L('超出预报时限','Beyond forecast horizon'):L('无可用记录','No records available'));
        }else{
          const i=status(n);counts[i]++;
          b.dataset.value=n;b.className=styles[i];
          b.title=key+' UTC · '+describe(n)+(inFilter(key)?'':' · '+outside);
          b.setAttribute('aria-pressed','false');
          b.onclick=()=>selectDay(key);
        }
        b.setAttribute('aria-label',b.title);
        grid.append(b);
      }
      section.append(heading,grid);months.append(section);
    }
    if(r){
      const annualLabel=document.createElement('strong');
      annualLabel.textContent=L('全年','Full year');legend.append(annualLabel);
      labels.forEach((label,i)=>{
        if(i===4&&!counts[i])return;
        const item=document.createElement('span'),swatch=document.createElement('i');
        swatch.className=styles[i];item.append(swatch,label+' '+counts[i]);legend.append(item);
      });
    }else legend.textContent=L('没有符合筛选条件的组合','No matching pairs');
    const dates=yearDays.length?annual.dates:[];
    selectDay(dates.includes(day)?day:dates.find(d=>d===today&&inFilter(d))||
      dates.find(d=>inFilter(d))||dates.find(d=>d===today)||dates[0]||null);
    months.scrollTop=reset?0:scroll;
  }
  function render(reset=false){
    $('record-instrument').hidden=mode!=='geo';
    for(const b of $('record-types').children){
      b.classList.toggle('active',mode===b.dataset.kind);
      b.setAttribute('aria-pressed',String(mode===b.dataset.kind));
    }
    if(!data)return;
    const scope=kind();
    const list=data.rows.filter(r=>(scope==='all'||scope===r.kind||scope==='geo'&&r.kind!=='polar')
      &&(sat.value==='ALL'||[r.source,r.target].includes(sat.value))&&(!only.checked||r.missing))
      .sort((a,b)=>b.missing-a.missing||a.id.localeCompare(b.id));
    const total=list.reduce((sum,r)=>sum+r.ready,0),missing=list.reduce((sum,r)=>sum+r.missing,0);
    $('record-summary').textContent=L(list.length+' 个组合  ·  按天统计  ·  已完成 '+total.toLocaleString('en-US')+' / '+(total+missing).toLocaleString('en-US')+' 项  ·  缺失 '+missing+' 项',
      list.length+(list.length===1?' pair':' pairs')+'  ·  '+total+' / '+(total+missing)+' pair-days complete  ·  '+missing+' missing');
    action(allButton,L('补算筛选范围内缺失项','Fill filtered gaps'),missing);
    $('record-empty').hidden=!!list.length;
    $('record-empty').textContent=only.checked?L('当前范围没有缺失项','No gaps in this range'):L('没有符合条件的组合','No pairs found');
    const scroll=rows.closest('.table-scroll');
    const y=scroll.scrollTop;
    rows.replaceChildren();
    for(const r of list){
      const tr=rows.insertRow(),n=r.ready+r.missing;
      tr.tabIndex=0;tr.dataset.pair=r.id;
      tr.insertCell().textContent=title(r);
      const ready=tr.insertCell();
      ready.textContent=n?r.ready+' / '+n:'—';
      const bar=document.createElement('span'),fill=document.createElement('i');
      bar.className='bar';fill.style.width=(n?100*r.ready/n:0)+'%';
      bar.append(fill);ready.append(bar);
      const missing=tr.insertCell();missing.className=r.missing?'gap':'done';
      missing.textContent=n?r.missing:'—';
      tr.insertCell().textContent=r.ready?r.events.toLocaleString('en-US'):'—';
      tr.onclick=()=>{day=null;calendar(r,true);};
      tr.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();tr.click();}};
    }
    calendar(list.find(r=>r.id===pair)||list[0],reset);
    scroll.scrollTop=reset?0:y;
    const tr=rows.querySelector('[aria-selected=true]');
    if(reset&&tr&&tr.getBoundingClientRect().bottom>scroll.getBoundingClientRect().bottom)
      scroll.scrollTop=tr.getBoundingClientRect().top-scroll.getBoundingClientRect().top-scroll.clientHeight/2;
  }
  function schedule(){
    clearTimeout(timer);
    if(!document.hidden&&!$('history').hidden)timer=setTimeout(check,active?2400:6500);
  }
  const running=L('正在计算，可在桌面程序停止','Running · Stop in desktop app');
  const offline=L('连接中断，请确认桌面程序正在运行后刷新','Connection lost. Check the desktop app and refresh.');
  const outcomes={
    COMPLETE:L('预报完成','Forecast complete'),CANCELLED:L('已停止计算','Stopped'),
    PARTIAL:L('部分完成，请查看桌面日志','Partial results · See desktop log'),
    UPDATE_FAILED:L('预报失败，请查看桌面日志','Forecast failed · See desktop log')
  };
  async function check(){
    if(document.hidden||$('history').hidden)return;
    if(loading||posting){schedule();return;}
    const id=revision;
    try{
      const res=await fetch('/api/records/status',{signal:AbortSignal.timeout(8000)});
      if(!res.ok)throw Error();
      const state=await res.json();
      if(id!==revision||loading||posting)return;
      const key=[state.started,state.completed,state.finished].join('/');
      const changed=active!==state.active||(stamp!==undefined&&stamp!==key);
      stamp=key;active=state.active;
      if(active)job.textContent=running+(state.status==='RUNNING'&&state.days?'  ·  '+state.completed+' / '+state.days+L(' 天',' days'):'');
      else if(changed)job.textContent=outcomes[state.status]||'';
      if(changed||job.textContent===offline)await read();
      buttons();
    }catch{if(id===revision)job.textContent=offline;}
    finally{schedule();}
  }
  async function read(reset=false){
    const id=++revision;
    loading=true;buttons();
    try{
      const query=new URLSearchParams();
      if(first.value||last.value){
        if(!first.value||!last.value||first.value>last.value||Date.parse(last.value)-Date.parse(first.value)>365*86400000){
          throw Error('dates');
        }
        query.set('start',first.value);query.set('end',last.value);
      }
      if(!data)$('record-summary').textContent=L('正在读取预报记录…','Loading forecasts…');
      const fetchRecords=async params=>{
        const res=await fetch('/api/records?'+params,{signal:AbortSignal.timeout(30000)});
        if(!res.ok)throw Error(res.status===400?'dates':'records');
        return res.json();
      };
      // Calendar dates are independent of the range used for totals and backfill.
      const jan=year+'-01-01',dec=year+'-12-31',end=dec<horizon?dec:horizon;
      const result=await fetchRecords(query);
      if(id!==revision)return;
      const fullYear=result.dates[0]===jan&&result.dates.at(-1)===end?result:
        await fetchRecords(new URLSearchParams({start:jan,end}));
      if(id!==revision)return;
      const focus=data?sat.value:entry.get('rSat');
      sat.length=1;
      for(const name of result.satellites)sat.add(new Option(HirasOrbit.name(name),name,false,name===focus));
      data=result;annual=fullYear;active=data.active;
      first.value=data.dates[0];last.value=data.dates.at(-1);
      for(const r of data.rows){
        r.missing=r.days.filter(gap).length;
        r.ready=r.days.filter(n=>n>=0).length;
        r.events=r.days.reduce((sum,n)=>sum+Math.max(n,0),0);
      }
      if(active)job.textContent=running;
      else if(job.textContent===offline||job.textContent.startsWith(running))job.textContent='';
      render(reset);
    }catch(e){
      if(id!==revision)return;
      data=annual=null;rows.replaceChildren();calendar(null,true);
      $('record-summary').textContent='';
      job.textContent=e.message==='dates'?L('请选择连续的 1 至 366 天','Select a range of 1 to 366 days'):offline;
    }finally{
      if(id===revision){loading=false;buttons();schedule();}
    }
  }
  async function submit(scope){
    const b=scope==='all'?allButton:scope==='pair'?pairButton:dayButton;
    if(b.disabled||!data?.session||busy()||(scope==='day'&&!inFilter(day)))return;
    const body={start:scope==='day'?day:first.value,end:scope==='day'?day:last.value,
      mode:kind(),satellite:sat.value,pair:scope==='all'?'':selected.id,lang:UI.en?'en':'zh'};
    posting=true;revision++;buttons();job.textContent=L('正在核对缺失项…','Checking gaps…');
    try{
      const res=await fetch('/api/records/backfill',{method:'POST',signal:AbortSignal.timeout(30000),
        headers:{'Content-Type':'application/json','X-Orbit-Session':data.session},body:JSON.stringify(body)});
      const {result}=await res.json();
      const messages={
        started:running,complete:L('所选范围已算完','Already complete'),
        busy:L('程序忙，请检查当前任务或关闭设置窗口','Busy · Check the current task or close Settings'),
        forbidden:L('请刷新页面后再试','Refresh and try again'),
        unconfirmed:L('未收到确认，请查看桌面日志','No confirmation · Check the desktop log')
      };
      active=result==='started';
      stamp=undefined;
      job.textContent=messages[result]||L('未能启动补算，请查看桌面日志','Could not start · See desktop log');
      if(result==='complete')await read();
    }catch{job.textContent=offline;}
    finally{posting=false;buttons();schedule();}
  }
  for(const field of [first,last]){
    field.min='1957-10-04';field.max=horizon;
    OrbitCalendar.attach(field);
    field.onchange=()=>{day=null;job.textContent='';read(true);};
  }
  first.value=entry.get('rStart')||'';last.value=entry.get('rEnd')||'';
  const scope=entry.get('rMode');
  if(['giirs','irs','geo'].includes(scope)){mode='geo';channel.value=scope;}
  if(scope==='polar')mode=scope;
  only.checked=entry.get('rOnly')==='1';
  for(const b of $('record-types').children)b.onclick=()=>{mode=b.dataset.kind;render(true);};
  for(const field of [sat,only,channel])field.onchange=()=>render(true);
  $('record-refresh').textContent=L('刷新','Refresh');
  $('record-refresh').onclick=()=>{job.textContent='';read();};
  $('only-label').textContent=L('仅看缺失组合','Pairs with gaps');
  $('col-ready').textContent=L('完成 / 适用天数','Done / eligible');
  $('col-missing').textContent=L('缺失天数','Missing days');
  $('col-count').textContent=L('交叉条数','Events');
  $('col-count').title=L('按网页列表统计，SNO-X 按 5 分钟分段','Table rows, including 5-minute SNO-X segments');
  link.textContent=L('查看当天交叉 ↗','View events ↗');
  allButton.onclick=()=>submit('all');pairButton.onclick=()=>submit('pair');dayButton.onclick=()=>submit('day');
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!$('history').hidden)check();});
  function saveFilters(url){
    const values={rYear:year,rStart:first.value,rEnd:last.value,rMode:kind(),rSat:sat.value,rPair:pair,rDay:day,rOnly:+only.checked};
    for(const [k,v] of Object.entries(values))if(v)url.searchParams.set(k,v);else url.searchParams.delete(k);
  }
  return {open(){if(!posting){render();read(!data);}},saveFilters};
})();
