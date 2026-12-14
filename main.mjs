import * as THREE from './three.module.min.js';
import {createTerrain} from './terrain.mjs?v=5';
import {createEcology} from './ecology.mjs?v=5';
import {createAvatar} from './avatar.mjs?v=5';
import {createHike} from './hike.mjs?v=5';
import {createSky} from './sky.mjs?v=5';
import {createRoute,createAmbience} from './route.mjs?v=5';
import {createMap} from './map.mjs';
import {createLake} from './lake.mjs?v=5';
import {createTracks} from './tracks.mjs?v=5';
import {estimateTerrainDistance,binocularFrame} from './optics.mjs?v=5';

const el=id=>document.getElementById(id);
const set=(id,s)=>{const e=el(id);if(e.textContent!==s)e.textContent=s;};
const show=(id,visible)=>el(id).hidden=!visible;
const touch=matchMedia('(pointer:coarse)').matches;
const fmt=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1});
const met=m=>m<1000?fmt.format(Math.round(m))+' м':fmt.format(m/1000)+' км';
const game=el('game');
const visited=new Set();
let scene,camera,renderer,terrain,sky,hike,avatar,ecology,route,lake,map,sound,tracks;
const requestedQuality=new URLSearchParams(location.search).get('quality');
let savedQuality=0;
try{const v=Number(localStorage.getItem('alta-quality-v3'));if(Number.isInteger(v)&&v>=0&&v<=3)savedQuality=v;}catch{}
const initialQuality=({auto:0,high:1,low:2,ultra:3})[requestedQuality]??savedQuality;
let entered=false, modal='', muted=false, photo=false, spot='trail', quality=initialQuality, mood=0, resumeFocus;
let toastTimer=0, last=0, uiAt=0, ecoAt=0, qualityTime=0, frames=0, frameSum=0, fps=60, autoDpr=1, glLost=false, software=false, lastRender=-1000, autoLite=false;
const moods=[['day','День'],['golden','Золотой час'],['overcast','Пасмурно'],['dawn','Рассвет'],['sunset','Закат']];
const lightParam=new URLSearchParams(location.search).get('light');
let winter=new URLSearchParams(location.search).get('season')==='winter';
let manualLight=moods.some(v=>v[0]===lightParam);
if(manualLight)mood=moods.findIndex(v=>v[0]===lightParam);
else if(winter)mood=4;
const qnames=['авто','высокая','легче','ультра'];
let fpsUi=false, fpsUiAt=0, fpsUiCount=0, fpsUiSum=0, pendingResize=false;
const bearings=['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ'];
const ahead=new THREE.Vector3(), initCam=new THREE.Vector3(), initLook=new THREE.Vector3();
const rangeDir=new THREE.Vector3();
let scopeVisible=false, opticsAt=-Infinity, displayedZoom=1, opticOpacity='', forceHud=false;
let tileX=Infinity,tileZ=Infinity,tileZoom=0,photoEscapeAt=-Infinity;
const hikerPose={};
let opticW=0,opticH=0;
function layOutOptic(w,h){
  if(w===opticW&&h===opticH)return;
  opticW=w;opticH=h;
  const frame=binocularFrame(w,h);
  el('optic-frame').setAttribute('viewBox','0 0 '+frame.width+' '+frame.height);
  el('optic-plate').setAttribute('d',frame.plate);
  el('optic-shadow').setAttribute('d',frame.outline);
  el('optic-edge').setAttribute('d',frame.outline);
  el('optic-aim').setAttribute('transform','translate('+frame.x+' '+frame.y+')');
}
const aimText=n=>n>999?fmt.format(Math.round(n/100)/10)+' км':fmt.format(n<25?Math.round(n):Math.round(n/5)*5)+' м';
function syncOptics(state,time){
  const on=!!state.binocular, blend=state.opticsBlend??Number(on);
  const active=entered&&!modal&&(on||blend>.09);
  if(active!==scopeVisible){
    scopeVisible=active;show('optics',active);document.body.classList.toggle('scoping',active);
    el('binocular-btn').setAttribute('aria-pressed',String(active));
    if(active)opticsAt=-Infinity;
  }
  if(!active)return;
  layOutOptic(innerWidth,innerHeight);
  const zoom=state.zoom??6;
  const opacity=String(Math.min(1,Math.max(0,blend*1.48-.06)));
  if(opacity!==opticOpacity){opticOpacity=opacity;el('optics').style.opacity=opacity;}
  if(displayedZoom!==zoom){displayedZoom=zoom;el('optics').setAttribute('data-zoom',String(zoom));set('optic-mag',fmt.format(zoom)+'×');el('optic-minus').disabled=zoom<=4;el('optic-plus').disabled=zoom>=10;}
  if(time-opticsAt<220)return;
  opticsAt=time;
  camera.getWorldDirection(rangeDir);
  const d=estimateTerrainDistance(camera.position,rangeDir,terrain.height,10500);
  set('optic-range',d==null?'—':('≈ '+aimText(d)));
}
function toggleBinocular(v){
  if(!entered||modal||!hike?.setBinocular)return;
  const on=v??!hike.state.binocular;
  hike.setBinocular(on);forceHud=true;
  if(on){show('toast',false);set('optic-hint',touch?'− / +: кратность':'Колесо: 4–10× · F: убрать');}
  syncOptics(hike.state,performance.now());
}
function nudgeZoom(delta){
  if(!entered||modal||!hike?.state.binocular)return;
  hike.setZoom?.((hike.state.zoom??6)+delta);
  syncOptics(hike.state,performance.now());
}
const markerNames=['Приют Ауронцо','Часовня Альпини','Приют Лаваредо','Перевал Лаваредо','Приют Локателли'];
function waypoints(){return (terrain.waypoints||[]).map((p,i)=>({...p,name:markerNames[i]||p.name,short:p.short||markerNames[i]||p.name}));}

async function boot(){
  renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance',alpha:false,depth:true,stencil:false});
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
  renderer.shadowMap.enabled=!touch;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  game.append(renderer.domElement);renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','Игровой экран');
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();glLost=true;hike?.setActive(false);notify('Графика прервана. Если кадр не восстановится, обнови страницу.',0);});
  renderer.domElement.addEventListener('webglcontextrestored',()=>{glLost=false;show('toast',false);if(entered&&!modal)hike.setActive(true);});
  scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(touch?67:61,1,.06,42000);
  const gl=renderer.getContext(), gpu=gl.getExtension('WEBGL_debug_renderer_info');
  if(gpu)software=/swiftshader|llvmpipe|software/i.test(String(gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL)));
  autoDpr=software?.67:Math.min(devicePixelRatio||1,touch?1.25:1.5);
  game.dataset.renderMode=software?'compact':'normal';
  applyQuality(false);window.addEventListener('resize',resize);
  set('load','Загружаю данные высот и известняковые склоны…');
  terrain=await createTerrain(THREE,scene);
  terrain.waypoints=waypoints();
  sky=await createSky(THREE,scene,renderer,terrain.winter);
  lake=createLake(THREE,scene,terrain,renderer,()=>sky.sun);
  terrain.lakeStart=lake?.start;
  route=createRoute(THREE,scene,terrain,modeGraphics());
  set('load','Добавляю тропы, лес и туриста…');
  await new Promise(resolve=>requestAnimationFrame(resolve));
  ecology=createEcology(THREE,scene,terrain);
  avatar=await createAvatar(THREE,scene);
  hike=createHike(THREE,camera,terrain,renderer.domElement);
  hike.setActive(false);
  map=createMap(terrain,lake);sound=createAmbience(terrain);
  if(terrain.credit)el('credits-text').textContent='Авторская реконструкция, не для навигации. '+terrain.credit;
  if(sky.bindHaze){for(const g of [terrain.group,ecology.group,route.group]) if(g)sky.bindHaze(g);}
  tracks=createTracks(THREE,scene,terrain);hikerPose.onFootContact=tracks.place;
  fillDestinations();setSeason(winter,false);setMood(true);configureMenuCamera();
  if(terrain.update)terrain.update(terrain.start.x,terrain.start.z);
  ecology.update(terrain.start.x,terrain.start.z,0);route.update(terrain.start.x,terrain.start.z,0);
  avatar.group.visible=false;
  applyQuality(false);
  document.addEventListener('pointerlockerror',()=>{if(entered&&!touch)notify('Если мышь не захватилась, зажми кнопку и тяни кадр или используй стрелки.');});
  renderer.render(scene,camera);
  el('play').disabled=el('help').disabled=false;el('directlake').disabled=!lake;set('play','Выйти на тропу');set('load','WASD · C — камера · F — бинокль · Y — админ-панель');
  requestAnimationFrame(tick);
}
function configureMenuCamera(){
  const sx=terrain.start.x,sz=terrain.start.z,tx=terrain.waypoints.find(p=>Math.hypot(p.x-sx,p.z-sz)>250);
  const y=terrain.height(sx,sz);
  initCam.set(sx-29,y+21,sz+93);
  initLook.set(sx+(tx?.x-sx||340)*.32,y+245,sz-570);
  camera.position.copy(initCam);camera.lookAt(initLook);sky.update(0,camera.position);
}
function modeGraphics(){
  return quality===3?'ultra':quality===2||quality===0&&(software||autoLite)?'low':'high';
}
function resize(){
  if(!renderer||!camera)return;
  const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
  const pixels=quality===3?5600000:quality===1?3400000:quality===2?1850000:2700000;
  const device=devicePixelRatio||1;
  const want=quality===3?Math.min(Math.max(device,1.4),touch?1.64:2.20):
    quality===1?Math.min(device,touch?1.35:1.65):quality===2?Math.min(1,device):autoDpr;
  const maxSize=Math.max(512,renderer.capabilities.maxTextureSize||4096);
  const dpr=Math.min(want,Math.sqrt(pixels/(w*h)),maxSize/Math.max(w,h));
  camera.aspect=w/h;camera.updateProjectionMatrix();
  renderer.setDrawingBufferSize(w,h,dpr);
  layOutOptic(w,h);
}
function applyQuality(showText=true){
  if(!renderer)return;
  const mode=modeGraphics();
  renderer.shadowMap.enabled=quality===3||quality===1||(!touch&&!software&&!autoLite&&quality===0);
  const anisotropy=renderer.capabilities.getMaxAnisotropy?.()||1;
  terrain?.setQuality?.(mode,anisotropy);ecology?.setQuality?.(mode);
  sky?.setQuality?.(mode);route?.setQuality?.(mode,anisotropy);avatar?.setQuality?.(mode,anisotropy);
  lake?.setQuality?.(mode==='ultra'?'ultra':mode==='low'||touch?'low':'high');
  game.dataset.quality=mode;tileX=tileZ=Infinity;
  if(modal)pendingResize=true;else resize();
  set('quality','Графика: '+qnames[quality]);el('admin-graphics').value=String(quality);
  if(showText)notify('Графика: '+qnames[quality]);
}
function changeQuality(value){
  if(!Number.isInteger(value)||value<0||value>3)return;
  quality=value;
  try{localStorage.setItem('alta-quality-v3',String(value));}catch{}
  applyQuality();
}
function toggleFps(){
  fpsUi=!fpsUi;fpsUiAt=0;fpsUiCount=0;fpsUiSum=0;
  show('fps-indicator',fpsUi);set('fps-indicator','— FPS');
  el('admin-fps').setAttribute('aria-pressed',String(fpsUi));
  set('admin-fps',fpsUi?'Скрыть FPS':'Показать FPS');
}
function notify(s,ms=2800){
  clearTimeout(toastTimer);set('toast',s);show('toast',true);
  if(ms)toastTimer=setTimeout(()=>show('toast',false),ms);
}
function start(x,z,kind){
  if(!hike)return;
  if(kind&&kind!==spot){spot=kind;if(!manualLight){mood=winter?4:kind==='lake'?1:0;setMood();}}
  if(!entered){entered=true;show('menu',false);show('hud',true);avatar.group.visible=true;visited.add(0);}
  if(Number.isFinite(x)&&Number.isFinite(z)){hike.setBinocular?.(false);hike.reset(x,z);tracks?.resetContact();tileX=tileZ=Infinity;}
  if(spot==='lake'&&Number.isFinite(x)&&Number.isFinite(z)&&lake){
    const vx=lake.center.x-x,vz=lake.center.z-z;
    hike.setLook?.(Math.atan2(-vx,-vz),-.012,true);
  }
  closePanel(false);hike.setActive(true);
  if(!muted)Promise.resolve(sound?.enable()).catch(()=>{});
  if(!touch)hike.pointer?.();
  notify(spot==='lake'?'Озеро Анторно · свободная прогулка':'WASD — идти · C — камера · M — карта',3900);
}
function fillDestinations(){
  const points=terrain.waypoints.map((p,i)=>({...p,type:'trail',idx:i}));
  if(lake)points.unshift({...lake.start,name:'Озеро Анторно',type:'lake'});
  for(const id of ['destinations','admin-destinations']){
    const d=el(id);d.replaceChildren();
    for(const p of points){
      const b=document.createElement('button');b.className='outline';b.textContent=p.name;
      const small=document.createElement('small');small.textContent=Math.round(terrain.height(p.x,p.z))+' м';b.appendChild(small);
      b.addEventListener('click',()=>{if(p.type==='trail')visited.add(p.idx);start(p.x,p.z,p.type);});d.appendChild(b);
    }
  }
}
function setMood(instant=false){
  const [name,label]=moods[mood];
  sky?.setMood?.(name,instant);lake?.setMood?.(name,instant);ecology?.setWeather?.(name,instant);
  set('lightbtn',label);el('admin-weather').value=String(mood);
  if(manualLight&&!instant){
    const url=new URL(location.href);url.searchParams.set('light',name);
    history.replaceState(history.state,'',url);
  }
}
function setSeason(value,announce=true){
  winter=!!value;
  terrain?.setWinter?.(winter);
  ecology?.setWinter?.(winter);
  route?.setWinter?.(winter);
  sky?.setWinter?.(winter);
  tracks?.setWinter(winter);
  el('admin-season').value=winter?'winter':'summer';
  if(announce){
    const url=new URL(location.href);
    if(winter)url.searchParams.set('season','winter');else url.searchParams.delete('season');
    history.replaceState(history.state,'',url);
    if(!manualLight){mood=winter?4:spot==='lake'?1:0;setMood();}
    notify(winter?'Зима · снег на тропах':'Лето · альпийские луга');
  }
}
function cycleMood(){manualLight=true;mood=(mood+1)%moods.length;setMood();notify(moods[mood][1]);}
function openPanel(kind){
  if(!terrain)return;
  if(!modal)resumeFocus=document.activeElement;
  modal=kind;syncOptics(hike.state,performance.now());
  if(document.pointerLockElement)document.exitPointerLock?.();
  hike.setActive(false);show('sheet',true);show('map-panel',kind==='map');show('pause-panel',kind==='pause');show('help-panel',kind==='help');show('admin-panel',kind==='admin');
  set('panel-title',kind==='map'?'Карта тропы':kind==='help'?'Управление':kind==='admin'?'Панель администратора':'Пауза');
  if(kind==='map'){map.draw(el('map-canvas'),hike.state,visited);}
  el('close').focus();
}
function closePanel(lock=false){
  if(modal){modal='';show('sheet',false);if(resumeFocus instanceof HTMLElement&&resumeFocus.offsetWidth)resumeFocus.focus({preventScroll:true});}
  if(pendingResize){pendingResize=false;resize();}
  if(entered){hike.setActive(true);syncOptics(hike.state,performance.now());if(lock&&!touch)hike.pointer?.();}
}
function togglePhoto(){
  if(!entered||modal)return;
  photo=!photo;
  document.body.classList.toggle('photo',photo);
  show('photo-exit',photo);
  set('admin-photo',photo?'Вернуть интерфейс':'Вид без интерфейса');
  if(photo)notify(touch?'Вид без интерфейса':'Интерфейс скрыт · P или Esc, чтобы вернуть');
  else{clearTimeout(toastTimer);show('toast',false);}

}
function hud(state){
  set('elevation',fmt.format(Math.round(state.y))+' м');
  set('walked',met(state.distance||0));
  set('points',visited.size+' / '+terrain.waypoints.length);
  const yaw=((-(state.viewYaw??state.yaw)*180/Math.PI)%360+360)%360;
  set('compass',bearings[Math.round(yaw/45)%8]+' '+Math.round(yaw)%360+'°');
  set('viewbtn',state.firstPerson?'От 1-го лица':'От 3-го лица');
  set('place',spot==='lake'?'Озеро Анторно':'Тре-Чиме-ди-Лаваредо');
  if(spot==='lake'){set('goal-kind','СВОБОДНАЯ ПРОГУЛКА');set('goal-name','Озеро Анторно');set('goal-distance','M — открыть карту');return;}
  for(let i=0;i<terrain.waypoints.length;i++){
    const p=terrain.waypoints[i];
    if(!visited.has(i)&&Math.hypot(state.x-p.x,state.z-p.z)<32){visited.add(i);notify('Точка маршрута: '+p.name);}
  }
  const nearest=terrain.waypoints.find((p,i)=>!visited.has(i));
  set('goal-kind',nearest?'СЛЕДУЮЩАЯ ТОЧКА':'МАРШРУТ ПРОЙДЕН');
  set('goal-name',nearest?.name||'Все точки открыты');
  set('goal-distance',nearest?met(Math.hypot(state.x-nearest.x,state.z-nearest.z))+' по прямой':'Можно продолжить прогулку');
}
function tick(time){
  requestAnimationFrame(tick);
  const dt=last?Math.min((time-last)/1000,.16):.016;
  const raw=last?(time-last)/1000:dt;last=time;
  if(!renderer||document.hidden||glLost||modal)return;
  if(!entered&&time-lastRender<(software?310:100))return;
  lastRender=time;
  if(!entered){
    const t=time*.00026;
    camera.position.copy(initCam).add(ahead.set(Math.sin(t)*17,Math.sin(t*.57)*5,Math.cos(t)*12));
    camera.lookAt(initLook);
  } else if(!modal){
    tracks.update(time*.001);
    hike.update(dt);
    const state=hike.state;
    Object.assign(hikerPose,state);hikerPose.firstPerson=state.renderFirstPerson??state.firstPerson;
    hikerPose.height=terrain.height;hikerPose.binocularBlend=state.opticsBlend;avatar.update(dt,hikerPose);
    syncOptics(state,time);
    if(forceHud||time-uiAt>160){forceHud=false;uiAt=time;hud(state);}
    if(!muted)sound?.update(dt,state);
  }
  if(entered&&time-ecoAt>70){
    ecoAt=time;
    const {x,z,binocular,zoom}=hike.state,power=binocular?zoom:1;
    // Stream the same geometry and LODs when their inputs move. Wind, birds
    // and all per-frame visuals continue independently at the frame rate.
    if(Math.abs(x-tileX)+Math.abs(z-tileZ)>0.002||Math.abs(power-tileZoom)>.005){
      tileX=x;tileZ=z;tileZoom=power;
      terrain.update?.(x,z);ecology.update(x,z,dt);route.update(x,z,dt,power);
    }
  }
  ecology.animate?.(time*.001,entered?hike.state.x:terrain.start.x,entered?hike.state.z:terrain.start.z);route.animate?.(time*.001);sky.update((!entered||modal)?Math.min(.2,software?.23:.058):dt,camera.position);lake?.update?.(time*.001,camera,hike.state.binocular);renderer.render(scene,camera);
  if(entered&&!modal&&fpsUi&&raw>0&&raw<2){
    if(!fpsUiAt)fpsUiAt=time;
    fpsUiCount++;fpsUiSum+=raw;
    if(time-fpsUiAt>700&&fpsUiCount>=2){set('fps-indicator',Math.round(fpsUiCount/fpsUiSum)+' FPS');fpsUiAt=time;fpsUiCount=0;fpsUiSum=0;}
  }
  if(entered&&!software&&quality===0&&raw<4){
    frameSum+=raw;frames++;
    if(time-qualityTime>2600&&frames>7){
      fps=frames/frameSum;frameSum=0;frames=0;qualityTime=time;
      if(fps<36&&autoDpr>.73){autoDpr=Math.max(.72,autoDpr*.84);applyQuality(false);}
      if(fps<20&&!autoLite){autoLite=true;applyQuality(false);}
    }
  }
}
el('play').addEventListener('click',()=>start());
el('directlake').addEventListener('click',()=>{if(lake)start(lake.start.x,lake.start.z,'lake');});
el('help').addEventListener('click',()=>openPanel('help'));
el('mapbtn').addEventListener('click',()=>openPanel('map'));
el('pausebtn').addEventListener('click',()=>openPanel('pause'));
el('close').addEventListener('click',()=>closePanel(entered));
el('resume').addEventListener('click',()=>closePanel(true));
el('viewbtn').addEventListener('click',()=>{hike?.toggleView();hud(hike.state);});
el('lightbtn').addEventListener('click',cycleMood);
el('binocular-btn').addEventListener('click',()=>toggleBinocular());
el('optic-out').addEventListener('click',()=>toggleBinocular(false));
el('optic-minus').addEventListener('click',()=>nudgeZoom(-1));
el('optic-plus').addEventListener('click',()=>nudgeZoom(1));
el('restart').addEventListener('click',()=>{visited.clear();visited.add(0);start(terrain.start.x,terrain.start.z,'trail');});
el('help-inner').addEventListener('click',()=>openPanel('help'));
el('quiet').addEventListener('click',()=>{muted=!muted;set('quiet',muted?'Звук: выкл.':'Звук: вкл.');if(muted)sound?.stop();else if(entered)Promise.resolve(sound?.enable()).catch(()=>{});});
el('quality').addEventListener('click',()=>changeQuality((quality+1)%4));
el('adminbtn').addEventListener('click',()=>openPanel('admin'));
el('admin-graphics').addEventListener('change',e=>changeQuality(Number(e.target.value)));
el('admin-weather').addEventListener('change',e=>{const selected=Number(e.target.value);if(moods[selected]){manualLight=true;mood=selected;setMood();}});
el('admin-season').addEventListener('change',e=>setSeason(e.target.value==='winter'));
el('admin-fps').addEventListener('click',toggleFps);
el('photo-exit').addEventListener('click',()=>{if(photo)togglePhoto();});
el('admin-photo').addEventListener('click',()=>{closePanel(false);togglePhoto();});
el('admin-reset').addEventListener('click',()=>{visited.clear();visited.add(0);start(terrain.start.x,terrain.start.z,'trail');});
document.addEventListener('keydown',e=>{
  if(e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
  if(e.code==='Escape'&&modal){closePanel(false);return;}
  if(!entered)return;
  if(e.code==='Escape'&&!modal){
    if(!document.pointerLockElement){
      if(photo){photoEscapeAt=performance.now();togglePhoto();}
      else if(performance.now()-photoEscapeAt>250)openPanel('pause');
    }
    return;
  }
  if(e.code==='KeyY'){e.preventDefault();modal==='admin'?closePanel(true):openPanel('admin');return;}
  if(e.code==='KeyM'){e.preventDefault();modal==='map'?closePanel(false):openPanel('map');return;}
  if(modal)return;
  if(e.code==='KeyF'){e.preventDefault();toggleBinocular();return;}
  if(hike.state.binocular&&(e.code==='NumpadAdd'||e.code==='NumpadSubtract'||e.code==='Equal'||e.code==='Minus')){
    e.preventDefault();nudgeZoom(e.code==='NumpadAdd'||e.code==='Equal'?1:-1);return;
  }
  if(e.code==='KeyL')cycleMood();
  if(e.code==='KeyP')togglePhoto();
});
let hadLock=false;
document.addEventListener('pointerlockchange',()=>{
  const owns=document.pointerLockElement===renderer?.domElement;
  if(hadLock&&!owns&&entered&&!modal){
    if(photo){photoEscapeAt=performance.now();togglePhoto();}
    else if(performance.now()-photoEscapeAt>250)openPanel('pause');
  }
  hadLock=owns;
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&entered){hike?.setActive(false);if(!modal)openPanel('pause');}});
const stick=el('joystick'),knob=el('knob');
let stickId=null;
function dragStick(e){
  if(e.pointerId!==stickId||!hike)return;
  const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const cap=33,ratio=Math.max(1,Math.hypot(x,y)/cap),sx=x/ratio,sy=y/ratio;
  knob.style.transform='translate('+sx+'px,'+sy+'px)';hike.setMove?.(sx/cap,-sy/cap,Math.hypot(sx,sy)>cap*.94);
}
function releaseStick(e){if(e.pointerId!==stickId)return;stickId=null;knob.style.transform='';hike?.setMove?.(0,0);}
stick.addEventListener('pointerdown',e=>{e.preventDefault();stickId=e.pointerId;stick.setPointerCapture(e.pointerId);dragStick(e);});
stick.addEventListener('pointermove',dragStick);for(const k of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(k,releaseStick);
boot().catch(err=>{console.error(err);set('play','Не загрузилось');set('load','Не удалось открыть 3D-сцену. Включи аппаратное ускорение в Chrome или Edge и обнови страницу.');});
