import {chapters,stages,PER_CHAPTER} from './levels';
import {inProgress} from './saves';
import {paintChapter} from './chapters';
import {savePref,readPref} from './preferences.js';
import {savedIndex} from './village';

const $=id=>document.getElementById(id);
const length=stages.length;
const valid=i=>Number.isInteger(i)&&i>=0&&i<length;
export function readCampaign(){
 let stored;
 try{stored=JSON.parse(readPref('campaign','null'))}catch{}
 const old=Number(readPref('done','0'))&7;
 const best=stages.map((s,i)=>{
  const v=stored?.best?.[i];
  if(v===0||(Number.isInteger(v)&&v>0&&v<=Number.MAX_SAFE_INTEGER))return v;
  // A checkmark without a score is a finish carried over from the original edition.
  return i<3&&(old&(1<<i))?0:null;
 });
 return {best,last:savedIndex(stored,length)??0};
}
export function firstLevel(campaign){
 const n=Number(new URL(location.href).searchParams.get('level'))-1;
 return valid(n)?n:campaign.last;
}
export function saveCampaign(campaign,index,tries=0){
 if(!valid(index))return;
 campaign.last=index;
 if(tries)campaign.best[index]=Math.min(campaign.best[index]||Infinity,tries);
 savePref('campaign',JSON.stringify(campaign));
}
export function chapterBook(current,campaign,assets,start,click){
 const host=$('choices');
 const total=campaign.best.filter(n=>n!==null).length;
 $('headline').textContent='选择关卡';
 $('message').textContent='已通关 '+total+' / '+length;
 host.innerHTML=`<div class="chapterArt">
  <canvas aria-hidden="true" width="1170" height="657"></canvas>
  <div class="chapterCaption"><strong id="chapterName"></strong><small id="chapterGoal"></small></div>
  <button id="prevPage" aria-label="上一章"><svg class="icon"><use href="#chevron"/></svg></button>
  <button id="nextPage" aria-label="下一章"><svg class="icon"><use href="#chevron"/></svg></button>
 </div>
 <div class="chapterTabs" role="group" aria-label="章节"></div>
 <div class="chapterGrid" role="group" aria-label="关卡"></div>`;
 const tabs=host.querySelector('.chapterTabs'),grid=host.querySelector('.chapterGrid');
 let page=stages[current].chapter;
 const buttons=chapters.map((chapter,k)=>{
  const b=document.createElement('button');
  b.setAttribute('aria-label','第 '+(k+1)+' 章 '+chapter.name);
  b.textContent=k+1;b.title=chapter.name;
  b.onclick=click(()=>show(k));tabs.appendChild(b);return b;
 });
 function show(p){
  page=(p+chapters.length)%chapters.length;
  const chapter=chapters[page];
  const end=chapter.first+PER_CHAPTER;
  const count=campaign.best.slice(chapter.first,end).filter(n=>n!==null).length;
  host.style.setProperty('--paint',chapter.ink);
  for(const [i,b] of buttons.entries())b.setAttribute('aria-pressed',i===page?'true':'false');
  paintChapter(host.querySelector('canvas'),assets,page);
  $('chapterName').textContent=chapter.name;
  $('chapterGoal').textContent='第 '+(page+1)+' 章 · 已通关 '+count+' / '+PER_CHAPTER;
  grid.replaceChildren();
  for(let i=chapter.first;i<end;i++){
   const l=stages[i],b=document.createElement('button'),best=campaign.best[i],done=best!==null,active=inProgress(i);
   b.setAttribute('aria-label','第 '+(i+1)+' 关 '+l.name);
   b.title=l.task;
   if(i===current)b.setAttribute('aria-current','true');
   b.className='stageSlot'+(done?' done':'')+(active?' underway':'');
   const status=active?'继续本关':best?'最佳 '+best+' 发':done?'已通关':l.corn+' 根玉米';
   b.innerHTML=`<b>${i+1}</b><span>${l.name}<small>${status}</small></span>`;
   if(active){b.title='继续本关 · '+l.task;b.setAttribute('aria-description','已保存进度和道具')}
   b.onclick=click(()=>start(i));grid.appendChild(b);
  }
 }
 $('prevPage').onclick=click(()=>show(page-1));
 $('nextPage').onclick=click(()=>show(page+1));
 show(page);
 return grid.querySelector('[aria-current]');
}

