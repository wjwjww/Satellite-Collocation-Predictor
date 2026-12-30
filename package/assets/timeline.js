'use strict';
// Both tables use the first UTC column. Counts before a bin are the absolute
// row offset, including records on pages that have not been loaded.
window.CrossTimeline=(()=>{
  const second=1000,minute=60000,day=1440*minute;
  const iso=t=>new Date(t).toISOString(),date=t=>iso(t).slice(5,10);
  const clock=(t,fine=false)=>iso(t).slice(11,fine?19:16);
  const steps=[1,2,5,10,15,20,30,60,120,180,300,600,900,1200,1800,3600,7200,10800,14400,21600,28800,43200,
    ...[1,2,3,5,7,14,30,60,90,180].map(n=>n*86400)];
  const niceStep=ms=>(steps.find(s=>s*second>=ms)||Math.ceil(ms/day)*86400)*second;
  const duration=n=>n%day===0?n/day+L(' 天',' d'):n%3600000===0?n/3600000+L(' 小时',' h'):n%minute===0?n/minute+L(' 分钟',' min'):n/second+L(' 秒',' s');
  function interval(a,b){
    const label=t=>iso(t).slice(0,10);
    if(!(a%day||b%day))return label(a)+(b-a>day?' – '+label(b-1):'');
    const fine=!!(a%minute||b%minute);
    const end=b%day?clock(b,fine):'24:00';
    return label(a)+' '+clock(a,fine)+' – '+(label(a)===label(b-1)?'':label(b-1)+' ')+end;
  }
  function create(root,jump,unit,onRange){
    const get=key=>root.querySelector('.time-'+key);
    const plot=get('plot'),axis=get('axis'),tip=get('tip'),reset=get('reset');
    const polar=!!get('key');
    let from,to,points,ready,active,step,columns=[],counts=[],snox=[];
    let zoom=null,base='',multiDay=false,drag=null,clickTimer;
    const hide=()=>{tip.hidden=true;};
    function sync(first,last,resetZoom=false){
      const dates=first+' / '+last;
      if(base!==dates||resetZoom){base=dates;zoom=null;}
      multiDay=first!==last;
      reset.hidden=!zoom;get('guide').hidden=!!zoom;
      return zoom;
    }
    function change(next){
      clearTimeout(clickTimer);
      hide();
      zoom=next;
      onRange();
    }
    function restore(){
      if(zoom)change(null);
    }
    reset.onclick=restore;
    root.ondblclick=e=>{e.preventDefault();restore();};
    function mark(utc){
      active=utc;
      const t=Date.parse(utc),pos=(t-from)/(to-from);
      const valid=pos>=0&&pos<1;
      plot.classList.toggle('has-selection',valid);
      if(valid)plot.style.setProperty('--position',pos*100+'%');
      get('selection').textContent=valid?(to-from>day?date(t)+' ':'')+clock(t,true):'';
      const index=Math.floor((t-from)/step);
      for(const el of plot.querySelectorAll('[aria-current]')){
        el.removeAttribute('aria-current');el.tabIndex=-1;
      }
      const cell=columns[index]||plot.querySelector('button');
      if(cell){
        cell.tabIndex=0;
        if(columns[index])cell.setAttribute('aria-current','true');
      }
    }
    function ticks(width){
      axis.replaceChildren();
      const span=to-from,days=span/day,fine=span<=30*minute||!!(from%minute||to%minute);
      const multi=iso(from).slice(0,10)!==iso(to-1).slice(0,10);
      const slots=Math.max(2,Math.floor(width/(fine?82:72)));
      const edge=t=>multi?(date(t)+(t%day?' '+clock(t,fine):'')):clock(t,fine);
      function tick(t,label,side){
        const el=document.createElement('span');
        el.textContent=label;el.style.left=(t-from)/span*100+'%';
        if(side)el.className=side;
        axis.append(el);
      }
      const showDate=multiDay&&!multi;
      tick(from,(showDate?date(from)+' ':'')+edge(from),'first');
      if(days<=60){
        const skip=niceStep(span/slots);
        const margin=showDate||multi&&(from%day||to%day)?130:fine?85:65;
        for(let t=Math.floor(from/skip)*skip+skip;t<to;t+=skip){
          if(Math.min(t-from,to-t)/span*width<margin)continue;
          tick(t,t%day?clock(t,skip<minute):date(t));
        }
        tick(to,to%day?edge(to):multi&&from%day?date(to-1)+' 24:00':'24:00','last');
      }else{
        const start=new Date(from),year=start.getUTCFullYear();
        const stride=[1,2,3,6,12,24,60,120,240,600].find(m=>m*28*slots>=days)||1200;
        for(let m=start.getUTCMonth()+1;;m++){
          const t=Date.UTC(year,m,1);
          if(t>=to)break;
          if((year*12+m)%stride!==0||(t-from)/span*width<100||(to-t)/span*width<100)continue;
          tick(t,stride>=12?iso(t).slice(0,4)+L(' 年',''):date(t));
        }
        tick(to,to%day?edge(to):date(to-1)+' 24:00','last');
      }
    }
    function show(text,x){
      tip.textContent=text;tip.hidden=false;
      tip.style.left=Math.max(0,Math.min(plot.clientWidth-tip.offsetWidth,x-tip.offsetWidth/2))+'px';
    }
    function hover(el){
      if(!drag)show(el.getAttribute('aria-label'),el.offsetLeft+el.offsetWidth/2);
    }
    function total(n,x){
      return n+' '+unit+(polar&&n?' · SNO '+(n-x)+' / SNO-X '+x:'');
    }
    function draw(){
      const width=plot.clientWidth;
      if(!width||!points||drag)return;
      hide();ticks(width);
      const span=to-from;
      step=niceStep(span/Math.max(1,Math.min(240,Math.floor(width/7))));
      counts=Array(Math.ceil(span/step)).fill(0);
      snox=Array(counts.length).fill(0);
      for(const [t,n,x=0] of points){
        if(t<from||t>=to)continue;
        const index=Math.floor((t-from)/step);
        counts[index]+=n;snox[index]+=x;
      }
      get('step').textContent=L('每格 ','Bin ')+duration(step);
      const peak=Math.max(...counts);
      const fragment=document.createDocumentFragment();
      let offset=0;
      columns=counts.map((n,i)=>{
        const a=from+i*step,b=Math.min(to,a+step);
        const el=document.createElement(n?'button':'span');
        if(n){
          const index=offset;
          el.type='button';el.tabIndex=-1;
          el.style.setProperty('--amount',100*n/peak+'%');
          if(snox[i]){
            el.className=snox[i]===n?'snox-only':'mixed';
            el.style.setProperty('--snox-share',100*snox[i]/n+'%');
          }
          el.onclick=e=>{
            hide();clearTimeout(clickTimer);
            // Wait for a possible double click before switching pages.
            if(zoom&&e.detail)clickTimer=setTimeout(()=>jump(index),280);
            else jump(index);
          };
          el.onfocus=()=>{if(el.matches(':focus-visible'))hover(el);};
          el.onblur=hide;
          el.onkeydown=e=>{
            const dir=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
            if(!dir)return;
            e.preventDefault();
            for(let j=i+dir;columns[j];j+=dir){
              if(columns[j].tagName==='BUTTON'){columns[j].focus();break;}
            }
          };
          offset+=n;
        }
        let missing=false;
        if(ready){
          for(let d=Math.floor(a/day)*day;d<b;d+=day){
            if(!ready.has(iso(d).slice(0,10))){missing=true;break;}
          }
        }
        if(missing)el.classList.add('missing');
        const count=total(n,snox[i]);
        const message=missing?(n||b-a>day?count+L(' · 含无记录日期',' · Includes missing dates'):L('暂无预报记录','No forecast data')):count;
        el.setAttribute('aria-label',interval(a,b)+' UTC · '+message);
        el.style.width=(b-a)/span*100+'%';
        el.onpointerenter=()=>hover(el);
        fragment.append(el);
        return el;
      });
      plot.replaceChildren(fragment);
      mark(active);
    }
    // Snap the brush outwards to whole displayed bins, including the short
    // final bin. The right endpoint is exclusive in both tables and exports.
    const brush=document.createElement('div');
    brush.className='time-brush';brush.hidden=true;
    root.append(brush);
    let suppressClick=false;
    function cancelDrag(){
      drag=null;brush.hidden=true;hide();
    }
    root.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      suppressClick=false;
      if(!points||!columns.length||!e.target.closest('.time-plot,.time-axis'))return;
      clearTimeout(clickTimer);
      drag={id:e.pointerId,start:e.clientX,box:plot.getBoundingClientRect()};
      e.target.setPointerCapture(e.pointerId);
    };
    function move(e){
      if(!drag||drag.id!==e.pointerId)return;
      if(!drag.range&&Math.abs(e.clientX-drag.start)<4)return;
      suppressClick=true;
      const {start,box}=drag;
      const slot=x=>(x-box.left)/box.width*(to-from)/step;
      const low=Math.max(0,Math.min(counts.length-1,Math.floor(slot(Math.min(start,e.clientX)))));
      const high=Math.min(counts.length,Math.max(low+1,Math.ceil(slot(Math.max(start,e.clientX)))));
      const a=from+low*step,b=Math.min(to,from+high*step);
      drag.range=[a,b];
      const left=(a-from)/(to-from),right=(b-from)/(to-from);
      brush.hidden=false;
      brush.style.left=left*100+'%';brush.style.width=(right-left)*100+'%';
      let n=0,x=0;
      for(let i=low;i<high;i++){n+=counts[i];x+=snox[i];}
      show(interval(a,b)+' UTC · '+total(n,x),box.width*(left+right)/2);
    }
    root.onpointermove=move;
    root.onpointerup=e=>{
      if(!drag||e.pointerId!==drag.id)return;
      move(e);
      const range=drag.range;
      cancelDrag();
      if(range&&(range[0]!==from||range[1]!==to))change(range);
    };
    root.onlostpointercapture=root.onpointercancel=e=>{
      if(drag?.id===e.pointerId)cancelDrag();
    };
    root.addEventListener('click',e=>{
      if(suppressClick&&e.detail){e.preventDefault();e.stopPropagation();}
    },true);
    root.onkeydown=e=>{
      if(e.key==='Escape'){
        if(drag)cancelDrag();else restore();
      }
    };
    plot.onpointerleave=()=>{if(!drag)hide();};
    new ResizeObserver(draw).observe(plot);
    function set(first,last,entries,dates){
      sync(first,last);
      [from,to]=zoom||[Date.parse(first+'T00:00:00Z'),Date.parse(last+'T00:00:00Z')+day];
      points=entries;ready=dates?new Set(dates):null;active=null;
      cancelDrag();draw();
    }
    function clear(){
      clearTimeout(clickTimer);
      points=null;columns=[];cancelDrag();plot.replaceChildren();axis.replaceChildren();
      plot.classList.remove('has-selection');
      get('step').textContent=get('selection').textContent='';
    }
    return {set,mark,clear,sync};
  }
  function reveal(row){
    if(!row)return;
    const scroll=row.closest('.table-scroll');
    const rect=row.getBoundingClientRect();
    scroll.scrollTop+=rect.top-scroll.getBoundingClientRect().top-(scroll.clientHeight-rect.height)/2;
  }
  return {create,reveal};
})();
