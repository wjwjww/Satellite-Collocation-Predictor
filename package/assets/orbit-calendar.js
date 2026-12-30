'use strict';
(()=>{
  const day=d=>d.toISOString().slice(0,10),date=s=>new Date(s+'T12:00:00Z');
  function attach(input){
    input.type='text';input.readOnly=true;input.classList.add('calendar-input');input.setAttribute('aria-haspopup','dialog');input.setAttribute('autocomplete','off');
    const wrapper=document.createElement('div');wrapper.className='calendar-field';input.before(wrapper);wrapper.append(input);
    const trigger=document.createElement('button');trigger.type='button';trigger.className='calendar-trigger';trigger.setAttribute('aria-label',L('打开日期日历','Open calendar'));trigger.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 5h14v16H5zM8 2v6m8-6v6M5 10h14"/></svg>';wrapper.append(trigger);
    const popup=document.createElement('section');popup.className='orbit-calendar';popup.hidden=true;popup.setAttribute('role','dialog');popup.setAttribute('aria-label',L('选择UTC日期','Choose UTC date'));document.body.append(popup);
    let allowed=null,month='',picker=0,viewYear=0,yearEnd=0;
    const enabled=s=>(!input.min||s>=input.min)&&(!input.max||s<=input.max)&&(!allowed||allowed.has(s));
    const hasMonth=m=>{if(allowed)return [...allowed].some(d=>d.startsWith(m)&&enabled(d));return (!input.min||m>=input.min.slice(0,7))&&(!input.max||m<=input.max.slice(0,7));};
    const shift=n=>{const d=date(month+'-01');d.setUTCMonth(d.getUTCMonth()+n);return day(d).slice(0,7);};
    function targetMonth(delta){let m=shift(delta);for(let n=0;n<2400;n++){if(input.min&&m<input.min.slice(0,7)||input.max&&m>input.max.slice(0,7))return null;if(hasMonth(m))return m;const d=date(m+'-01');d.setUTCMonth(d.getUTCMonth()+delta);m=day(d).slice(0,7);}return null;}
    function place(){const b=wrapper.getBoundingClientRect();popup.style.left=Math.max(8,Math.min(innerWidth-304,b.left))+'px';popup.style.top=Math.max(8,Math.min(innerHeight-popup.offsetHeight-8,b.bottom+5))+'px';}
    function close(){popup.hidden=true;trigger.setAttribute('aria-expanded','false');}
    function render(){
      const [year,number]=month.split('-').map(Number);
      const now=new Date().getUTCFullYear(),min=Number(input.min.slice(0,4)||1957),max=Number(input.max.slice(0,4)||now+1);
      const monthName=n=>new Date(Date.UTC(2000,n-1,1)).toLocaleString('en',{month:'short',timeZone:'UTC'});
      const heading=picker===2?(yearEnd-11)+' – '+yearEnd:picker===1?viewYear+L(' 年',''):L(year+' 年 '+number+' 月',monthName(number)+' '+year);
      const page=n=>picker===2?(n<0?yearEnd-12>=min:yearEnd<max):picker===1?
        (n<0?viewYear>min:viewYear<max):targetMonth(n);
      const unit=picker===2?L('12 年','12 years'):picker===1?L('年','year'):L('月','month');
      popup.innerHTML=`<div class="calendar-heading"><button type="button" data-prev aria-label="${L('前','Previous ')}${unit}" ${page(-1)?'':'disabled'}>‹</button><button type="button" class="calendar-month-title" aria-label="${L('选择年月','Choose month and year')}">${heading}${picker===2?'':' ▾'}</button><button type="button" data-next aria-label="${L('后','Next ')}${unit}" ${page(1)?'':'disabled'}>›</button></div>`;
      function move(n){
        if(picker===2)yearEnd+=12*n;
        else if(picker===1)viewYear+=n;
        else month=targetMonth(n);
        render();
      }
      popup.querySelector('[data-prev]').onclick=()=>move(-1);
      popup.querySelector('[data-next]').onclick=()=>move(1);
      popup.querySelector('.calendar-month-title').onclick=()=>{
        if(picker===2)return;
        if(!picker)viewYear=year;
        yearEnd=now+12*Math.ceil((viewYear-now)/12);
        picker++;render();
      };
      if(picker){
        const grid=document.createElement('div');
        grid.className='calendar-month-grid';
        popup.append(grid);
        for(let i=0;i<12;i++){
          const b=document.createElement('button');
          b.type='button';grid.append(b);
          if(picker===2){
            const y=yearEnd-11+i;
            b.textContent=b.dataset.year=String(y);
            b.disabled=y<min||y>max||(allowed&&![...allowed].some(v=>v.startsWith(y+'-')&&enabled(v)));
            b.classList.toggle('selected',y===viewYear);
            b.onclick=()=>{viewYear=y;picker=1;render();};
          }else{
            const m=viewYear+'-'+String(i+1).padStart(2,'0');
            b.dataset.month=m;b.textContent=L((i+1)+' 月',monthName(i+1));b.disabled=!hasMonth(m);
            b.classList.toggle('selected',m===month);
            b.onclick=()=>{month=m;picker=0;render();};
          }
        }
      }else{
        popup.insertAdjacentHTML('beforeend','<div class="calendar-week">'+L(['一','二','三','四','五','六','日'],['Mo','Tu','We','Th','Fr','Sa','Su']).map(d=>`<span>${d}</span>`).join('')+'</div><div class="calendar-days" role="grid"></div>');
        const start=date(month+'-01'),offset=(start.getUTCDay()+6)%7;start.setUTCDate(start.getUTCDate()-offset);const grid=popup.querySelector('.calendar-days');
        for(let n=0;n<42;n++){const d=new Date(start);d.setUTCDate(d.getUTCDate()+n);const s=day(d),button=document.createElement('button');button.type='button';button.textContent=d.getUTCDate();button.dataset.date=s;button.disabled=!enabled(s);button.className=(s.slice(0,7)!==month?'outside ':'')+(s===input.value?'selected':'');button.setAttribute('aria-label',s);button.setAttribute('aria-selected',String(s===input.value));button.setAttribute('role','gridcell');button.onclick=()=>{input.value=s;close();input.dispatchEvent(new Event('change',{bubbles:true}));};grid.append(button);}
      }
      popup.insertAdjacentHTML('beforeend',L('<div class="calendar-footer">UTC 日期</div>','<div class="calendar-footer">UTC date</div>'));place();
    }
    function open(){if(trigger.disabled||input.disabled)return;month=(input.value||day(new Date())).slice(0,7);viewYear=Number(month.slice(0,4));picker=0;popup.hidden=false;trigger.setAttribute('aria-expanded','true');render();}
    input.onclick=open;trigger.onclick=()=>popup.hidden?open():close();input.onkeydown=e=>{if(e.key==='Enter'||e.key===' '||e.key==='ArrowDown'){e.preventDefault();open();}};
    document.addEventListener('pointerdown',e=>{if(!wrapper.contains(e.target)&&!popup.contains(e.target))close();});popup.addEventListener('keydown',e=>{if(e.key==='Escape'){close();trigger.focus();}});window.addEventListener('resize',()=>{if(!popup.hidden)place();});
    return {setAllowed(dates){allowed=dates?new Set(dates):null;if(!popup.hidden)render();},setBusy(busy){trigger.disabled=busy;input.setAttribute('aria-busy',String(busy));if(busy)close();},close,enabled};
  }
  globalThis.OrbitCalendar={attach};
})();
