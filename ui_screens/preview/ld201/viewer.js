(() => {
'use strict';
const yawSlots=36, minZoom=1, maxZoom=2.32, zoomStep=.17;
const displayLevels=['低位','标准','俯视'];
const $=(id)=>document.getElementById(id);
const scene=$('turntable'), frame=$('frame'), yaw=$('yaw'), scale=$('scale'), angle=$('angle'), status=$('loadstatus');
const state={u:0, v:1, z:1};
const pointers=new Map(), cache=new Map();
const groups=Array.from(document.querySelectorAll('[data-level]'));
const wrap=(x,n)=>((x%n)+n)%n;
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const iKey=(v,u)=>'v'+v+'-'+String(u).padStart(2,'0');
const frameURL=(key)=>(typeof LD201_EMBEDDED!=='undefined' && LD201_EMBEDDED[key]) || './frames/'+key+'.webp';
const index=(x)=>wrap(Math.round(x),yawSlots);
let prior='v1-00', displayed=prior, lastDistance=0, ticket=0, warmTimer=0;
function cached(key){
  if(cache.has(key)) return cache.get(key);
  const image=new Image(), record={image,promise:null};
  record.promise=new Promise((resolve,reject)=>{
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(new Error(key));
    image.decoding='async'; image.src=frameURL(key);
  }).catch(err=>{cache.delete(key);throw err});
  cache.set(key,record);
  if(cache.size>20){
    for(const k of cache.keys()){
      if(k!==prior && k!==displayed && k!==key){cache.delete(k);break}
    }
  }
  return record;
}
function warm(v,u){
  clearTimeout(warmTimer);
  warmTimer=setTimeout(()=>{for(const a of [-2,-1,1,2]) cached(iKey(v,wrap(u+a,yawSlots))).promise.catch(()=>{});},165);
}
function show(){
  const u=index(state.u),v=clamp(Math.round(state.v),0,2),key=iKey(v,u);
  scene.style.setProperty('--z',String(state.z));
  const degrees=u*10;
  angle.textContent=String(degrees).padStart(3,'0')+'° · '+displayLevels[v];
  scale.textContent=Math.round(state.z*100)+'%';
  yaw.value=String(u);yaw.setAttribute('aria-valuetext',degrees+' 度');
  for(const b of groups) b.setAttribute('aria-pressed',String(Number(b.dataset.level)===v));
  $('minus').disabled=state.z <= minZoom+.001;
  $('plus').disabled=state.z >= maxZoom-.001;
  if(key===prior && (displayed===key || cache.has(key)))return;
  prior=key;const my=++ticket;
  if(displayed===key) {status.textContent='';return;}
  cached(key).promise.then(()=>{
    if(my !== ticket) return;
    frame.src=frameURL(key);displayed=key;status.textContent='';
    warm(v,u);
  }).catch(()=>{
    if(my===ticket){status.textContent='这个角度暂时载入失败，请松手后再试。';}
  });
}
const rot=(dx,dy)=>{state.u += dx;state.v=clamp(state.v+dy,0,2);show();};
const zoom=(z)=>{state.z=clamp(z,minZoom,maxZoom);show();};
function reset(){state.u=0;state.v=1;state.z=1;show();}
function hypot(a){const ary=Array.from(a.values());return Math.hypot(ary[0].x-ary[1].x,ary[0].y-ary[1].y);}
scene.addEventListener('pointerdown',(e)=>{
  if(e.target.closest('button') || (e.pointerType==='mouse' && e.button !==0)) return;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2)lastDistance=hypot(pointers);
  scene.setPointerCapture(e.pointerId);
  scene.classList.add('dragging');
});
scene.addEventListener('pointermove',(e)=>{
  const old=pointers.get(e.pointerId);if(!old)return;
  const dx=e.clientX-old.x,dy=e.clientY-old.y;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size>1){
    const distance=hypot(pointers);
    if(distance>0 && lastDistance>0)zoom(state.z*distance/lastDistance);
    lastDistance=distance;
  }else{
    rot(-dx*yawSlots/Math.max(scene.clientWidth*.88,270),dy/Math.max(scene.clientHeight*.27,83));
  }
});
function stop(e){
  if(!pointers.has(e.pointerId))return;
  pointers.delete(e.pointerId);lastDistance=pointers.size>=2?hypot(pointers):0;
  if(!pointers.size){
    scene.classList.remove('dragging');
    state.v=clamp(Math.round(state.v),0,2);show();
  }
}
for(const t of ['pointerup','pointercancel','lostpointercapture'])scene.addEventListener(t,stop);
scene.addEventListener('wheel',(e)=>{
  e.preventDefault();
  const d=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?180:1);
  zoom(state.z*Math.exp(clamp(-d*.0018,-1,1)));
},{passive:false});
scene.addEventListener('dblclick',(e)=>{if(!e.target.closest('button'))reset();});
scene.addEventListener('keydown',(e)=>{
  if(e.target!==scene)return;
  switch(e.key){
    case 'ArrowLeft': rot(-1,0);break;
    case 'ArrowRight':rot(1,0);break;
    case 'ArrowUp':rot(0,1);break;
    case 'ArrowDown':rot(0,-1);break;
    case '+':case '=':zoom(state.z+zoomStep);break;
    case '-':zoom(state.z-zoomStep);break;
    case '0':case 'Home':reset();break;
    default:return;
  }
  e.preventDefault();
});
$('left').addEventListener('click',()=>rot(-1,0));
$('right').addEventListener('click',()=>rot(1,0));
$('reset').addEventListener('click',reset);
$('minus').addEventListener('click',()=>zoom(state.z-zoomStep));
$('plus').addEventListener('click',()=>zoom(state.z+zoomStep));
yaw.addEventListener('input',()=>{state.u=Number(yaw.value);show();});
for(const b of groups)b.addEventListener('click',()=>{state.v=Number(b.dataset.level);show();});
if(typeof LD201_EMBEDDED!=='undefined'){
  frame.src=frameURL('v1-00');
  const logo=document.querySelector('.brand');logo.removeAttribute('href');logo.removeAttribute('aria-label');
}
show();warm(1,0);
})();