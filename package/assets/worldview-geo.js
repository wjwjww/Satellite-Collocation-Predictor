(function(root){
  'use strict';
  const wrapLongitude=x=>((x+180)%360+360)%360-180;
  const fitBounds=b=>b.extent[2]-b.extent[0]>180?[b.center[0]-16,b.extent[1],b.center[0]+16,b.extent[3]]:b.extent.slice();
  function nearestChannel(channels,x){if(!Number.isFinite(x))throw Error(L('请输入有效波数','Enter a valid wavenumber'));let best=0;channels.forEach((c,i)=>{if(Math.abs(c.wavenumber_cm-x)<Math.abs(channels[best].wavenumber_cm-x))best=i;});return best;}
  function tileGeometry(z,x,y){const n=2**z;return {sx:((x%(2*n)+2*n)%(2*n))/(2*n),sy:y/n,sw:1/(2*n),sh:1/n};}
  function unwrapRing(ring){
    if(!Array.isArray(ring)||ring.length<4||ring.some(p=>!Array.isArray(p)||!Number.isFinite(p[0])||!Number.isFinite(p[1])))return null;
    const result=[ring[0].slice(0,2)];
    for(const p of ring.slice(1)){let lon=p[0],previous=result[result.length-1][0];while(lon-previous>180)lon-=360;while(lon-previous< -180)lon+=360;result.push([lon,p[1]]);}
    return result;
  }
  const api={wrapLongitude,fitBounds,nearestChannel,tileGeometry,unwrapRing};if(typeof module==='object')module.exports=api;else root.HirasGeo=api;
})(globalThis);
