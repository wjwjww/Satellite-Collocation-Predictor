'use strict';
const UI=(()=>{
  const lang=new URLSearchParams(location.search).get('lang');
  let preferred='en';
  try{preferred=localStorage.getItem('orbit-language')||preferred;}catch{}
  const en=(['zh','en'].includes(lang)?lang:preferred)!=='zh';
  try{localStorage.setItem('orbit-language',en?'en':'zh');}catch{}
  const labels={
  "卫星轨道交叉预报": "Satellite Collocation Predictor",
  "正在读取预报": "Loading forecasts",
  "主要功能": "Main navigation",
  "极轨交叉": "Polar crossings",
  "静轨交叉": "GEO crossings",
  "卫星概况": "Satellites",
  "预报记录": "Forecast records",
  "软件说明": "About SCP",
  "关闭": "Close",
  "© 王俊伟": "© Junwei Wang",
  "SCP 根据轨道根数、观测范围和扫描时间，预报不同卫星在相近时刻观测同一区域的机会，为多源观测比对和交叉定标提供候选时段。": "SCP uses orbital elements, observation footprints and scan timing to predict when satellites may observe the same area at nearly the same time. These windows help identify data for comparison and cross-calibration.",
  "可按日期和卫星组合回算历史事件或预报未来交叉，通过时间轴和地图查看交叉位置与匹配窗口，并导出 CSV。实际匹配需用观测数据核验。": "Select dates and satellite pairs to reconstruct past events or predict future crossings. Explore locations and time windows on the map and timeline, then export results to CSV. Verify candidate matches against observations.",
  "轨道根数": "Orbit data",
  "轨道推算": "Propagation",
  "观测参数": "Observation parameters",
  "底图影像来源": "Basemap imagery",
  "发布声明": "Release statement",
  "卫星轨道交叉预报是王俊伟以个人名义发布的开源科研软件。预报结果仅供科研参考。": "Junwei Wang publishes SCP as a personal open-source project for scientific research. Forecasts are intended for research use and require observational verification.",
  "原创代码采用 Apache 2.0 许可。第三方数据和组件遵循各自的条款。": "Original code is licensed under Apache 2.0. Third-party data and components retain their own terms.",
  "全部交叉": "All crossings",
  "UTC · 轨道预报": "UTC · Orbit forecasts",
  "极轨卫星 × 极轨卫星": "Polar × Polar",
  "开始日期（UTC）": "Start date (UTC)",
  "结束日期（含当天）": "End date (inclusive)",
  "极轨卫星": "Polar satellite",
  "全部卫星": "All satellites",
  "卫星组合": "Satellite pair",
  "全部组合": "All pairs",
  "交叉类型": "Event type",
  "最大时差": "Max offset",
  "15 分钟": "15 min",
  "10 分钟": "10 min",
  "5 分钟": "5 min",
  "1 分钟": "1 min",
  "查询": "Search",
  "最近已算日": "Latest day",
  "导出 CSV": "Export CSV",
  "交叉分布": "Crossings",
  "交叉分布 · UTC": "Crossings · UTC",
  "拖选放大": "Drag to zoom",
  "双击时间轴也可恢复原始时间范围": "Double-click the timeline to reset the time range",
  "还原": "Reset",
  "类型": "Type",
  "卫星 1 过境 UTC": "Pass 1 (UTC)",
  "卫星 2 过境 UTC": "Pass 2 (UTC)",
  "轨向": "Direction",
  "纬度 / 经度": "Lat / Lon",
  "时差": "Offset",
  "上一页": "Previous",
  "下一页": "Next",
  "极轨双星轨迹": "Polar satellite tracks",
  "双星轨迹": "Ground tracks",
  "轨迹全景": "Full tracks",
  "交叉近景": "Close-up",
  "详细轨道 ↗": "Details ↗",
  "双星地面轨迹与飞行方向": "Ground tracks and directions of travel",
  "选择交叉事件": "Select a crossing",
  "静轨探测仪 × 极轨卫星": "Geostationary sounder × Polar satellite",
  "静轨卫星 / 仪器": "GEO instrument",
  "全部静轨仪器": "All instruments",
  "静轨天顶角上限": "Max zenith",
  "全部": "All",
  "静轨仪器": "GEO instrument",
  "极轨过境 UTC": "Polar pass (UTC)",
  "静轨估计 UTC": "GEO est. (UTC)",
  "天顶角": "Zenith",
  "选择候选查看位置": "Select a candidate",
  "地图范围": "Map extent",
  "观测全区": "Coverage",
  "窗口近景": "Close-up",
  "静轨标称扫描区与极轨卫星飞行方向": "Nominal GEO scan area and polar satellite heading",
  "地图图例": "Map legend",
  "静轨标称覆盖区": "GEO coverage",
  "所选扫描区": "Scan sector",
  "驻留区": "Dwell area",
  "初筛合格轨段": "Candidate track",
  "窗外轨迹与航向": "Track outside window",
  "最小时差位置": "Minimum offset",
  "静止轨道卫星": "Geostationary satellites",
  "SGP4 推算 · 经度向东为正，纬度向北为正 · 交叉预报使用标称星位": "SGP4 estimates · Positive east and north · Forecasts use nominal slots",
  "正在读取静轨概况…": "Loading GEO satellites…",
  "正在读取极轨概况…": "Loading polar satellites…",
  "赤道过境时间为地方太阳时，轨道参数由根数推算": "Equator crossings use local solar time. Orbital parameters are derived from elements.",
  "依据本轮轨道根数计算 · 非官方标称参数": "Estimates from orbital elements, not official specifications",
  "赤道过境时间为地方太阳时；上午、下午或晨昏类型根据本轮轨道估计。升轨／降轨是具体轨向，每颗卫星均有两种轨段。": "Equator crossings use local solar time. Morning, afternoon and dawn–dusk orbit classifications are estimates. Each satellite has both ascending and descending passes.",
  "双星地面轨迹与 SNO 交点": "Ground tracks and SNO crossings",
  "事件日期（UTC）": "Event date (UTC)",
  "上一日": "Previous day",
  "下一日": "Next day",
  "正在读取已发布预报…": "Loading published forecasts…",
  "SNO 事件列表": "SNO events",
  "轨道交叉预报；尚未进行实测 FOV 匹配。": "Predicted crossings only. Observed fields of view have not been matched.",
  "投影": "Projection",
  "全球经纬度": "World",
  "北极": "Arctic",
  "南极": "Antarctic",
  "轨迹展示": "Track extent",
  "实际匹配窗口": "Matching window",
  "交点前后 2 分钟": "±2 min",
  "交点前后 5 分钟": "±5 min",
  "交点前后 10 分钟": "±10 min",
  "当日全部轨迹": "All daily tracks",
  "全天轨迹": "Day tracks",
  "返回预报首页": "Back to forecasts",
  "选择一次交叉事件": "Select a crossing",
  "源卫星": "Satellite 1",
  "目标卫星": "Satellite 2",
  "关闭事件详情": "Close event details",
  "事件详情": "Event details",
  "未配置窗口，显示参考时刻前后各 2 分钟。": "No window available. Showing ±2 minutes around the reference time.",
  "正在加载轨道…": "Loading tracks…",
  "该组合尚未配置 FOV 初筛几何参数；当前展示轨道交叉预报。": "This pair has no FOV parameters. Only orbit crossings are shown.",
  "未确定": "Unknown",
  "晨昏轨道": "Dawn–dusk",
  "上午星": "Morning",
  "下午星": "Afternoon",
  "原历史核查版": "Original archive",
  "查询起止日期应在 366 天以内": "Select a range of 1 to 366 days",
  "结束日期不能早于开始日期": "End date must be on or after start date",
  "最大时差无效": "Invalid time offset",
  "时间轴范围无效": "Invalid timeline range",
  "未知静轨仪器": "Unknown GEO instrument",
  "无视场几何初筛窗口": "No geometric screening window",
  "无连续轨段窗口": "No continuous track window",
  "连续近重叠轨段": "Continuous near-overlap",
  "视场几何初筛（连续候选，按赤道分段）": "FOV screening (split at the equator)",
  "视场几何初筛": "FOV screening",
  "升轨": "Ascending",
  "降轨": "Descending"
};
  const pick=(zh,english)=>en?english:zh;
  function text(value){
    if(!en||!value)return value;
    if(Object.hasOwn(labels,value))return labels[value];
    return value.replace(/(\d{4}-\d\d-\d\d) 至 /g,'$1 to ')
      .replace(/跳过（标称星位模型从 (.*?) 起适用）/g,'skipped (nominal model starts on $1)')
      .replaceAll('未计算','not computed').replaceAll('沿用上次结果','previous result')
      .replaceAll('缺少结果','missing result').replaceAll('中国区','China')
      .replaceAll('升轨','Ascending').replaceAll('降轨','Descending');
  }
  document.documentElement.lang=en?'en':'zh-CN';
  if(en){
    document.title=labels['卫星轨道交叉预报']+' (SCP)';
    const walker=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
      const node=walker.currentNode,key=node.data.trim();
      if(Object.hasOwn(labels,key))node.data=node.data.replace(key,labels[key]);
    }
    for(const el of document.querySelectorAll('[alt],[title],[aria-label]')){
      for(const attr of ['alt','title','aria-label'])if(el.hasAttribute(attr))el.setAttribute(attr,text(el.getAttribute(attr)));
    }
  }
  // Restore navigation and language together, before the first visible frame.
  if(document.documentElement.hasAttribute('data-initializing')){
    const initial=({satellites:'satellites',history:'history',irs:'irs',geo:'irs',giirs:'irs'})[location.hash.slice(1)];
    if(typeof initial==='string'){
      for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-selected',String(b.dataset.tab===initial));
      for(const panel of document.querySelectorAll('.tab-panel'))panel.hidden=panel.id!==initial;
    }
    if(en)document.getElementById('polar-title').textContent='Polar satellites';
    document.documentElement.removeAttribute('data-initializing');
  }
  const button=document.querySelector('.language-toggle');
  button.textContent=pick('English','中文');
  button.lang=pick('en','zh-CN');
  button.onclick=()=>{
    const url=new URL(location.href);
    url.searchParams.set('lang',en?'zh':'en');
    const tab=document.querySelector('[data-tab][aria-selected="true"]')?.dataset.tab;
    if(tab==='history'){
      url.hash='history';
      ForecastRecords.saveFilters(url);
    }else if(tab){
      const prefix=tab==='irs'?'irs':'polar';
      for(const key of ['start','end'])url.searchParams.set(key,document.getElementById(prefix+'-'+key).value);
      const sat=document.getElementById(tab==='irs'?'irs-satellite':'satellite-filter').value;
      if(sat)url.searchParams.set('satellite',sat);else url.searchParams.delete('satellite');
      url.hash=tab==='irs'?(document.getElementById('irs-channel').value==='all'?'geo':document.getElementById('irs-channel').value):tab;
    }
    location.replace(url);
  };
  const credit=document.querySelector('.author');
  fetch('/assets/author.json').then(r=>r.json()).then(author=>{
    const about=document.getElementById('about-author');
    credit.textContent='© '+(en&&author.name_en||author.name);
    if(about)about.textContent=credit.textContent;
    for(const [title,url] of [[pick('邮箱','Email'),author.email&&'mailto:'+author.email],[pick('个人主页','Personal website'),author.researchgate]]){
      if(!url||!(/^(mailto:[^\s?]+@[^\s?]+|https:\/\/(www\.)?researchgate\.net\/profile\/[^\s]+)$/i.test(url)))continue;
      const a=document.createElement('a');
      a.href=url;a.textContent=title;a.target='_blank';a.rel='noopener noreferrer';
      credit.append(' · ',a);
      if(about){
        const contact=a.cloneNode(true);
        if(url.startsWith('mailto:'))contact.textContent=author.email;
        about.append(' · ',contact);
      }
    }
  }).catch(()=>{});
  return {en,pick,text};
})();
const L=UI.pick;
