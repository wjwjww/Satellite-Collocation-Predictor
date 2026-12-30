'use strict';
(()=>{
  const dialog=document.getElementById('about-dialog');
  const button=document.getElementById('about-open');
  for(const link of dialog.querySelectorAll('a')){
    link.target='_blank';
    link.rel='noopener noreferrer';
  }
  button.onclick=()=>dialog.showModal();
  document.getElementById('about-close').onclick=()=>dialog.close();
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
  });
  // The desktop About dialog and existing bookmarks link to #help.
  function openFromLink(){
    if(location.hash!=='#help')return;
    history.replaceState(history.state,'',location.pathname+location.search);
    if(!dialog.open)dialog.showModal();
  }
  window.addEventListener('hashchange',openFromLink);
  openFromLink();
})();
