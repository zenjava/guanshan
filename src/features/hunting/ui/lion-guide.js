// The guide never captures the pointer, rotates the hunter or moves a target.
// An explicit preference lasts for the visit, even after changing outposts.
export function lionGuide(root){
  const map=root.querySelector('#hunt-guide'),button=root.querySelector('#lion-guide');
  const dial=button.querySelector('svg'),label=button.querySelector('small');
  let tracking=false,chosen=false,lastAngle=null,lastText='';
  function enable(on){
    tracking=on;
    button.setAttribute('aria-pressed',String(on));
    dial.style.transform='';
    label.hidden=!on;
    lastText='';
    lastAngle=null;
    button.title=on?'关闭寻狮指针':'显示雄狮相对镜头的方向和水平距离';
  }
  button.onclick=()=>{chosen=true;enable(!tracking)};
  return {
    arrive(zone){if(!chosen)enable(zone==='lion')},
    update(inside,wildlife){
      if(map.hidden===inside)map.hidden=!inside;
      if(!inside||!tracking)return;
      const bearing=wildlife.lionBearing();
      const text=bearing?(bearing.metres<1?'身旁':bearing.metres+' 米'):'暂无踪迹';
      const angle=bearing?.angle??null;
      if(angle!==lastAngle){
        dial.style.transform=angle===null?'':'rotate('+angle+'deg)';
        lastAngle=angle;
      }
      if(lastText!==text){
        label.textContent=text;
        button.dataset.found=String(!!bearing);
        lastText=text;
      }
    },
  };
}
