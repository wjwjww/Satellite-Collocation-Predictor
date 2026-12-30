/* Shared offline imagery and projection support. No remote basemap services. */
(function(root){
  'use strict';
  const o=root.ol,g=root.HirasGeo;
  const tileGrid=(maxZoom=7)=>new o.tilegrid.TileGrid({extent:[-180,-90,180,90],origin:[-180,90],tileSize:256,resolutions:Array.from({length:maxZoom+1},(_,z)=>360/(512*2**z))});
  const imageSources=new Map();
  function imageSource(url){
    if(imageSources.has(url)){const cached=imageSources.get(url);imageSources.delete(url);imageSources.set(url,cached);return cached;}
    const image=new Image(),loaded=new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error(L('观测图像加载失败，请重试','Image unavailable. Try again.')));});image.src=url;
    const source=new o.source.XYZ({key:url,projection:'EPSG:4326',tileGrid:tileGrid(),wrapX:true,interpolate:false,tileUrlFunction:c=>url+'#tile='+c.join('/'),tileLoadFunction:(tile)=>{
      const [z,x,y]=tile.getTileCoord(),p=g.tileGeometry(z,x,y);
      loaded.then(()=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
        if(y>=0&&y<2**z)ctx.drawImage(image,p.sx*image.width,p.sy*image.height,p.sw*image.width,p.sh*image.height,0,0,256,256);
        const target=tile.getImage();
        if(canvas.toBlob&&root.URL?.createObjectURL){canvas.toBlob(blob=>{if(!blob){tile.setState(3);return;}const src=root.URL.createObjectURL(blob),release=()=>root.URL.revokeObjectURL(src);target.addEventListener('load',release,{once:true});target.addEventListener('error',release,{once:true});target.src=src;},'image/png');}
        else target.src=canvas.toDataURL();}).catch(()=>tile.setState(3));
    }});source.ready=loaded;imageSources.set(url,source);while(imageSources.size>2)imageSources.delete(imageSources.keys().next().value);
    loaded.catch(()=>{if(imageSources.get(url)===source)imageSources.delete(url);});return source;
  }
  function register(){
    root.proj4.defs('EPSG:3413','+proj=stere +lat_0=90 +lat_ts=70 +lon_0=-45 +datum=WGS84 +units=m +no_defs');
    root.proj4.defs('EPSG:3031','+proj=stere +lat_0=-90 +lat_ts=-71 +lon_0=0 +datum=WGS84 +units=m +no_defs');
    o.proj.proj4.register(root.proj4);['EPSG:3413','EPSG:3031'].forEach(code=>o.proj.get(code).setExtent([-13000000,-13000000,13000000,13000000]));
  }
  function globalView(view,padding,duration=0){
    const code=view.getProjection().getCode();
    const polar=code==='EPSG:3413'||code==='EPSG:3031';
    const extent=polar?o.proj.get(code).getExtent():o.proj.transformExtent([-80,-90,280,90],'EPSG:4326',code);
    // Match the reference framing around 100E without sidebar-induced offsets.
    view.fit(extent,{padding:polar?[padding?.[0]||40,10,padding?.[0]||40,10]:[padding?.[0]||40,10,padding?.[2]||95,10],duration:polar?duration:0});
    // Keep the map slightly south on the screen, as in the supplied reference.
    // Apply the home position synchronously, including on the very first frame.
    view.setCenter(polar?[0,0]:o.proj.transform([100,6],'EPSG:4326',code));
  }
  function observationFeatures(data,projection){
    return data.rows.flatMap((row,index)=>{
      const ring=g.unwrapRing(data.footprints?.[index]);if(!ring)return [];
      const geometry=new o.geom.Polygon([ring]);geometry.transform('EPSG:4326',projection);
      return [new o.Feature({geometry,row,footprint:ring})];
    });
  }
  root.HirasMapTools={tileGrid,imageSource,register,globalView,observationFeatures};
})(globalThis);
