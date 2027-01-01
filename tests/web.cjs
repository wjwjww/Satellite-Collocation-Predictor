const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const base=process.argv[2];
 const browser=await chromium.launch({channel:'msedge',headless:true});
 const p=await browser.newPage({viewport:{width:1600,height:900}}),issues=[];
 let tiles=0;
 p.on('pageerror',e=>issues.push(e.stack));
 p.on('console',msg=>{if(msg.type()==='error')console.log(msg.text().slice(0,150))});
 p.on('response',r=>{if(r.status()>=400)issues.push(r.status()+' '+r.url()); if(r.url().endsWith('.jpg')&&r.ok())tiles++});
 p.setDefaultTimeout(6000);
 const wait=async s=>{await p.waitForSelector(s);await p.waitForTimeout(500)};
 const screenshot=async name=>p.screenshot({path:'build/'+name+'.png'});
 const show=async s=>console.log(s,(await p.locator(s).innerText()).slice(0,110));
 async function checkExport(id,firstColumn,width){
  const [file]=await Promise.all([p.waitForEvent('download'),p.click('#'+id+'-export')]);
  const body=await require('node:fs/promises').readFile(await file.path(),'utf8');
  const [header,first]=body.replace(/^\uFEFF/,'').split(/\r?\n/);
  assert.equal(header.split(',')[0],firstColumn);
  assert.equal(header.split(',').length,width);
  assert(first);
 }
 try{
 await p.goto(base);
 assert.equal(await p.locator('html').getAttribute('lang'),'en');
 await p.goto(base+'?start=2026-11-19&end=2026-11-19');
 await checkExport('polar','Satellite 1',17);
 await p.click('[data-tab=irs]');
 await checkExport('irs','Polar satellite',25);
 await p.goto(base+'?lang=zh&start=2026-11-19&end=2026-11-19');
 await wait('#polar-info');await show('#polar-title');await show('#page-status');
 await screenshot('polar');
 const detail=await p.locator('#polar-link').getAttribute('href');
 await checkExport('polar','卫星1',17);
 assert(tiles>0);
 await p.click('[data-tab=irs]');
 await wait('#irs-detail > *');await show('#irs-title');await show('#irs-map-status');await screenshot('geo');
 await checkExport('irs','极轨卫星',25);
 await p.selectOption('#irs-channel','giirs');await p.click('#irs-form .active');await wait('#irs-detail > *');await show('#irs-title');
 await p.click('[data-tab=satellites]');await wait('#satellite-cards strong');await show('#satellite-cards');await screenshot('sats');
 await p.click('[data-tab=history]');await wait('#record-rows tr');await show('#record-summary');await screenshot('records');
 assert.equal(await p.locator('.rec-month').count(),12);
 assert.equal(await p.inputValue('#record-year'),String(new Date().getUTCFullYear()));
 const range=await Promise.all(['#record-start','#record-end'].map(id=>p.inputValue(id)));
 await p.selectOption('#record-year','2024');
 await wait('#record-months [data-date="2024-02-29"]');
 assert.equal(await p.locator('#record-months button').count(),366);
 assert.deepEqual(await Promise.all(['#record-start','#record-end'].map(id=>p.inputValue(id))),range);
 assert.equal(await p.locator('.page-bottom > *').count(),1);
 await p.click('#about-open');await wait('#about-dialog');
 assert.match(await p.innerText('#about-disclosure'),/王俊伟以个人名义发布/);
 await p.click('#about-close');
 await p.goto(base);
 assert.equal(await p.locator('html').getAttribute('lang'),'zh-CN');
 await p.goto(base+'?lang=en#help');await wait('#about-dialog');
 assert.match(await p.innerText('#about-disclosure'),/personal open-source project/);
 await p.click('#about-close');
 await p.goto(new URL(detail+'&lang=en',base).href);await wait('#event-details > *');await show('#event-details');await screenshot('detail');
 const panels=await p.locator('.catalogue,.map-tools,.details').evaluateAll(nodes=>nodes.map(n=>n.offsetWidth));
 assert.equal(panels.length,3);
 assert(panels.every(w=>w===panels[0]&&w<=355));
 for(const crs of ['EPSG:3413','EPSG:3031','EPSG:4326']){
  await p.selectOption('#projection',crs);
  await p.waitForTimeout(400);
  assert(await p.locator('#error').isHidden());
 }
 assert(await p.locator('.author a[href^="mailto:"]').count());
 console.log('tiles',tiles);
 assert.deepEqual(issues,[]);
 }catch(e){console.log(issues.slice(0,5));console.log((await p.locator('body').innerText()).slice(0,500));await screenshot('web-error');throw e}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
