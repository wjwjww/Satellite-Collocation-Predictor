// Run only on a disposable test install with the offline fixtures.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const base=process.argv[2], day='2026-11-19';
 const browser=await chromium.launch({channel:'msedge',headless:true});
 const p=await browser.newPage({viewport:{width:1360,height:900}}),issues=[];
 p.on('pageerror',e=>issues.push(e.stack));
 p.setDefaultTimeout(4500);
 let session;
 async function api(path,body){
  const r=await fetch(base+'api/'+path,body?{method:'POST',headers:{'X-Orbit-Session':session,Origin:new URL(base).origin,'Content-Type':'application/json'},body:JSON.stringify(body)}:{});
  if(!r.ok)throw Error(await r.text());
  return r.json();
 }
 const get=async()=>api('profiles'), rows=async()=>(await api('records?start='+day+'&end='+day)).rows;
 const count=async n=>p.waitForFunction(n=>parseInt(document.querySelector('#counts').textContent)===n,n);
 async function run(row){
  assert.ok(row);
  await api('records/backfill',{start:day,end:day,mode:'all',satellite:'ALL',pair:row.id,lang:'en'});
  for(let i=0;i<160&&(await api('records/status')).active;i++)await p.waitForTimeout(125);
  const done=(await rows()).find(r=>r.id===row.id);
  assert.ok(done.days[0]>0,JSON.stringify(done));console.log(row.id,done.days);
 }
 try{
  const initial=await get();session=initial.session;
  assert.equal(initial.offline,true);assert.equal(initial.pairs,54);
  await p.goto(base+'assets/manager.html?lang=zh');await count(54);
  const item=s=>p.locator('#rows .item').filter({hasText:s});
  const edge=async(name,lower)=>{
   const row=item(name);
   await row.scrollIntoViewIfNeeded();
   const bounds=await row.boundingBox();
   await row.click({position:{x:Math.floor(bounds.width*.44),y:lower?bounds.height-3:2}});
   await row.locator('..').locator('.selected').waitFor();
   assert.match(await row.getAttribute('class'),/selected/);
  };
  assert.match(await item('FY-3H').innerText(),/\d+–\d+ km/);
  assert.match(await item('FY-3H').innerText(),/↑ \d\d:\d\d/);
  await edge('FY-3H',false);assert.equal(await p.inputValue('#norad'),'65815');
  await edge('FY-3E',true);assert.equal(await p.inputValue('#norad'),'49008');
  await p.click('#clearForm');
  await item('FY-3H').locator('.toggle').click();await count(44);
  assert.ok(await p.isVisible('#finder'));
  assert.match(await item('FY-3H').innerText(),/↓ \d\d:\d\d/);
  await item('FY-3H').locator('.toggle').click();await count(54);
  const preset=name=>p.getByRole('button',{name,exact:true}).click();
  for(const q of ['FY','风云','风云三号','FY-3','FENGYUN 3']){
   await p.fill('#search',q);assert.match(await p.innerText('#choices'),/FY-3D/);assert.match(await p.innerText('#choices'),/FY-3H/);
  }
  await p.fill('#search','NOAA-20');assert.match(await p.innerText('#choices'),/JPSS-1/);
  await p.fill('#search','');await p.hover('#noradHelp');assert.ok(await p.isVisible('#noradTip'));
  assert.deepEqual(await p.locator('#widthChoices button').allTextContents(),['100 km','500 km','1000 km','2000 km']);
  for(const w of [100,500,1000,2000]){
   await preset(w+' km');
   assert.equal(await p.inputValue('#width_km'),String(w));
   assert.match(await p.textContent('#polarSketch'),new RegExp(w+' km'));
  }
  await preset('Aqua · 27424');
  assert.equal(await p.inputValue('#width_km'),'');assert.ok(!await p.isVisible('#instrument'));
  await preset('2330 km');
  assert.equal(await p.inputValue('#norad'),'27424');assert.equal(await p.inputValue('#width_km'),'2330');
  await p.screenshot({path:'build/manager-zh.png',fullPage:true});
  await p.click('#save');await count(65);
  await assert.rejects(api('profiles',initial));
  await item('Aqua').locator('.toggle').click();await count(54);
  await item('Aqua').locator('.toggle').click();await count(65);
  await item('JPSS-1').getByText('修改幅宽').click();
  assert.equal(await p.inputValue('#width_km'),'2200');
  await p.fill('#width_km','1800');await p.click('#save');
  await p.waitForFunction(()=>document.querySelector('#rows').innerText.includes('1800 km'));
  await count(65);
  assert.equal((await get()).rows.filter(r=>r.norad===43013).length,1);
  await p.click('[data-tab=geo]');await p.screenshot({path:'build/manager-geo-zh.png',fullPage:true});
  assert.match(await p.innerText('#modelView'),/GIIRS/);
  await edge('AGRI',true);assert.match(await p.innerText('#modelView'),/AGRI/);
  await edge('LAC',false);
  assert.match(await p.innerText('#modelView'),/LAC/);
  await p.goto(base+'assets/manager.html?lang=en');await count(65);
  await p.screenshot({path:'build/manager-en.png',fullPage:true});
  const polar=r=>r.id.includes('N43013')&&r.id.includes('FY3H');
  const pair=(await rows()).find(polar);
  assert.ok(!(await rows()).some(r=>r.id.includes('N43013')&&r.id.includes('JPSS1')));
  await run(pair);
  await p.click('#filters [data-tab=geo]');await p.click('#addSensor');
  await p.fill('#instrument','Demo');await p.click('#demo');await p.click('#save');await p.click('#confirm .blue');await count(75);
  const geo=(await rows()).find(r=>r.kind.startsWith('gn48808demo')&&r.source==='FY3H');
  await run(geo);
  const params={channel:geo.kind,platform:'FY3H'};
  const e=(await api('geo?'+new URLSearchParams({...params,start:day,end:day}))).events[0];
  assert.ok(e.estimated_sweep);
  const map=await api('geo-map?'+new URLSearchParams({...params,polar_utc:e.polar_utc,geo_utc:e.geo_utc}));
  assert.ok(map.area.length&&map.track.length);
  const download=p.waitForEvent('download');await p.click('#export');const f=await download;
  await p.click('#filters [data-tab=polar]');await item('JPSS-1').getByText('Edit swath').first().click();
  await p.fill('#width_km','2180');await p.click('#save');await p.waitForFunction(()=>document.body.textContent.includes('2180 km'));
  assert.notEqual((await rows()).find(polar).id,pair.id);
  await p.click('#defaults');await p.click('#confirm .blue');await count(54);
  await p.setInputFiles('#file',await f.path());await p.click('#confirm .blue');await count(75);
  assert.ok((await rows()).find(r=>r.id===pair.id).days[0]>0);
  const saved=await get();await assert.rejects(api('profiles',{...saved,rows:[...saved.rows,saved.rows[0]]}));
  assert.equal((await get()).pairs,75);
  await p.goto(base+'?lang=en&start='+day+'&end='+day);
  await p.waitForSelector('#polar-info');
  assert.match(await p.innerText('#satellite-filter'),/JPSS-1/);
  await p.click('[data-tab=irs]');
  await p.selectOption('#irs-channel',geo.kind);
  await p.waitForFunction(()=>document.querySelector('#irs-title').textContent.includes('Linear sweep estimate'));
  assert.ok(!await p.isVisible('#profile-manager'));
  await p.click('[data-tab=satellites]');await p.waitForSelector('#satellite-cards strong');
  assert.ok(await p.isVisible('.tabs #profile-manager'));
  assert.match(await p.innerText('#satellite-cards'),/Aqua/);
  const fyCard=p.locator('#satellite-cards article').filter({hasText:'FY-3H'});
  const altitude=await fyCard.locator('dd').first().innerText();
  const ascending=(await fyCard.locator('dd').nth(3).innerText()).slice(0,5);
  assert.match(await p.innerText('#satellite-cards'),/1800 km/);
  assert.doesNotMatch(await p.innerText('#satellite-cards'),/ATMS|CrIS|HIRAS/);
  await p.click('#profile-manager');await count(75);
  assert.ok((await item('FY-3H').innerText()).includes(altitude));
  assert.ok((await item('FY-3H').innerText()).includes('↑ '+ascending));
  const legacy=[...saved.rows,{...saved.rows.find(r=>r.norad===43013),instrument:'Second',width_km:2500}];
  await p.setInputFiles('#file',{name:'old.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'SCP-profiles-1',rows:legacy}))});
  await p.click('#confirm .blue');await count(63);
  await item('JPSS-1').getByText('Edit swath').click();
  assert.equal(await p.inputValue('#width_km'),'');
  await preset('1800 km');await p.click('#save');await count(75);
  await p.click('#filters [data-tab=geo]');
  const diskPresets=(await get()).rows.filter(r=>r.type==='disk');
  assert.equal(diskPresets.length,9);
  assert.ok(diskPresets.every(r=>!r.enabled));
  await p.click('#newGeo');
  for(const [query,name] of [['H8','Himawari-8'],['葵花八号','Himawari-8'],['MSG-2','Meteosat-9'],['IODC','Meteosat-9']]){
   await p.fill('#search',query);assert.ok((await p.innerText('#choices')).includes(name));
  }
  await p.click('#choices button');
  assert.match(await p.innerText('#modelView'),/45.5°E/);
  await item('Himawari-8').getByText('View').click();
  assert.match(await p.innerText('#modelView'),/2025-10-12 13:00/);
  await p.screenshot({path:'build/him8-model.png',fullPage:true});
  const status=async(row,start,end=start)=>(await api('records?start='+start+'&end='+end)).rows.find(x=>x.id===row.id).days;
  async function checkHandover(row,date,after,before){
   await api('records/backfill',{start:date,end:date,mode:'all',satellite:'ALL',pair:row.id,lang:'en'});
   for(let i=0;i<160&&(await api('records/status')).active;i++)await p.waitForTimeout(125);
   const result=await api('geo?'+new URLSearchParams({platform:'FY3H',channel:row.kind,start:date,end:date}));
   assert.ok(result.events.length>0,row.id+' '+date);
   assert.ok(result.events.every(e=>e.full_disk&&e.geo_window_start_utc>=after&&e.geo_window_end_utc<=before));
   console.log(row.id,date,result.events.length,result.events[0].geo_window_start_utc,result.events.at(-1).geo_window_end_utc);
  }
  for(const r of diskPresets){
   const choice=p.getByRole('switch',{name:r.name+' / '+r.instrument,exact:true});
   await choice.click();await count(85);
   const entry=(await rows()).find(v=>v.kind!=='polar'&&v.source==='FY3H'&&v.target.includes(r.instrument)&&(r.instrument!=='ABI'||v.target.includes(r.name.slice(-2))));
   if(r.norad===40267){
    assert.equal(r.period,600);assert.equal(r.slot,140.7);
    assert.deepEqual(entry.days,[-3]);
    assert.deepEqual(await status(entry,'2015-07-06','2015-07-07'),[-3,-1]);
    assert.deepEqual(await status(entry,'2022-12-13','2022-12-14'),[-1,-3]);
    assert.deepEqual(await status(entry,'2025-10-11','2025-10-12'),[-3,-1]);
    assert.deepEqual(await status(entry,'2025-11-26','2025-11-27'),[-1,-3]);
    const skipped=await api('geo?channel=him8ahi&start='+day+'&end='+day);
    assert.ok(skipped.outside_service&&!skipped.events.length);
    if(process.env.SCP_TEST_HANDOVER==='1'){
     await checkHandover(entry,'2025-10-12','2025-10-12T13:00:00Z','2025-10-13T00:00:00Z');
     await checkHandover(entry,'2025-11-26','2025-11-26T00:00:00Z','2025-11-26T05:00:00Z');
    }
    await choice.click();await count(75);continue;
   }
   if(r.norad===41836){
    assert.deepEqual(await status(entry,'2025-11-25','2025-11-26'),[-3,-1]);
    if(process.env.SCP_TEST_HANDOVER==='1')
     await checkHandover(entry,'2025-11-26','2025-11-26T05:00:00Z','2025-11-27T00:00:00Z');
   }
   if(r.norad===28912){
    assert.equal(r.slot,45.5);assert.equal(r.period,900);
    assert.deepEqual(await status(entry,'2022-05-31','2022-06-01'),[-3,-1]);
   }
   await run(entry);
   const filter={platform:'FY3H',channel:entry.kind};
   const disk=(await api('geo?'+new URLSearchParams({...filter,start:day,end:day}))).events[0];
   assert.ok(disk.full_disk);
   assert.equal(Date.parse(disk.geo_utc)-Date.parse(disk.geo_window_start_utc),500*r.period);
   const area=(await api('geo-map?'+new URLSearchParams({...filter,polar_utc:disk.polar_utc,geo_utc:disk.geo_utc}))).area[0];
   assert.ok(area.length>100&&area.every(pt=>Math.abs(pt[0]-r.slot)<70));
   if(r.instrument==='AHI'){
    await p.goto(base+'?lang=zh&start='+day+'&end='+day+'#geo');await p.selectOption('#irs-channel',entry.kind);
    await p.waitForFunction(()=>document.querySelector('#irs-title').textContent.includes('周期中点'));
    assert.equal(await p.locator('#geo-legend div:visible').count(),4);
    await p.waitForTimeout(450);await p.screenshot({path:'build/disk-map.png'});
    await p.goto(base+'assets/manager.html?lang=en&tab=geo');await count(85);
   }
   await choice.click();await count(75);
  }
  assert.deepEqual(issues,[]);console.log('Profile tests passed');
 }catch(e){
  console.log(issues,await p.locator('body').innerText().then(s=>s.slice(-430)).catch(()=>''));throw e;
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
