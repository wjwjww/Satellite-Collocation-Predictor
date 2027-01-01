'use strict';
// Both screens use the same local solar time mean, including passes across midnight.
function nodeClock(passes,direction){
 const hours=(passes||[]).filter(p=>p.direction===direction).map(p=>p.local_solar_hour);
 if(!hours.length)return '—';
 const sin=hours.reduce((sum,h)=>sum+Math.sin(h/12*Math.PI),0);
 const cos=hours.reduce((sum,h)=>sum+Math.cos(h/12*Math.PI),0);
 const h=Math.atan2(sin,cos)*12/Math.PI;
 const n=Math.round((h<0?h+24:h)*60)%1440;
 return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
}
function orbitAltitude(height){
 return height?height.minimum.toFixed(0)+'–'+height.maximum.toFixed(0)+' km':'—';
}
