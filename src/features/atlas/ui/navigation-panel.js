export function navigationPanel(open,activate){
  const main=document.querySelector('main'),prompt=document.getElementById('atlas-near');
  document.getElementById('atlas-open').onclick=open;
  prompt.onclick=activate;
  return {
    occupy(){main.inert=true;prompt.hidden=true},
    release(){main.inert=false},
    hint(label){
      if(label && prompt.textContent!==label)prompt.textContent=label;
      if(prompt.hidden===!!label)prompt.hidden=!label;
    },
    angle(name){
      document.getElementById('figure-angles').querySelector('[data-angle="'+name+'"]').click();
    }
  };
}
