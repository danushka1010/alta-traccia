// The creator stores only a handful of local numeric settings. It never needs
// a camera, account, photograph, external service or an active terrain render.
const storageKey='alta-hiker-v1';
const defaults=Object.freeze({
  face:Object.freeze({width:50,jaw:50,nose:50,eyes:50,skin:1,eyeColor:0,hairColor:1,hair:1,beard:0}),
  outfit:Object.freeze({jacket:0,pants:0,boots:0,pack:0})
});
const faceSliders=[
  ['width','Ширина лица','Уже','Шире'],
  ['jaw','Линия челюсти','Мягче','Выраженнее'],
  ['nose','Размер носа','Меньше','Больше'],
  ['eyes','Расстояние между глазами','Ближе','Дальше']
];
const facePalettes=[
  ['skin','Тон кожи',[['#f1c6a4','Светлый'],['#dfa17d','Тёплый'],['#c2825c','Медовый'],['#975f44','Тёмный'],['#633c2e','Глубокий']]],
  ['eyeColor','Цвет глаз',[['#68402b','Карие'],['#557781','Серо-голубые'],['#597055','Зелёные'],['#40322c','Тёмно-карие']]],
  ['hairColor','Цвет волос',[['#26201e','Чёрный'],['#53382b','Каштан'],['#855035','Рыжий'],['#b38a58','Русый'],['#99948a','Седой']]]
];
const faceStyles=[
  ['hair','Причёска',['Наголо','Короткая','Зачёс','Волны']],
  ['beard','Растительность на лице',['Нет','Щетина','Борода']]
];
const outfitStyles=[
  ['jacket','Верх',[['#a45034','Штормовка','Водоотталкивающий верх'],['#356a99','Пуховик','Утеплённые секции'],['#ba862c','Жилет','Флис и утеплённый жилет'],['#d7c8a2','Анорак','Закрытая горловина']]],
  ['pants','Брюки',[['#454851','Графит'],['#696b47','Хаки'],['#a79069','Песок'],['#324d62','Синие']]],
  ['boots','Ботинки',[['#74503b','Кожа'],['#292b2b','Чёрные'],['#ac8c66','Замша'],['#7facae','Ледник']]],
  ['pack','Рюкзак',[['#516444','Хвойный'],['#8e463c','Экспедиция'],['#b09045','Дневной'],['#253336','Без рюкзака']]]
];
const limits={face:{width:100,jaw:100,nose:100,eyes:100,skin:4,eyeColor:3,hairColor:4,hair:3,beard:2},outfit:{jacket:3,pants:3,boots:3,pack:3}};
export function normalizeLook(v){
  const out={face:{},outfit:{}};
  for(const section of Object.keys(out)) for(const [key,max] of Object.entries(limits[section])){
    const n=v?.[section]?.[key];out[section][key]=Number.isFinite(n)?Math.min(max,Math.max(0,Math.round(n))):defaults[section][key];
  }
  return out;
}
export function loadLook(){
  try{return normalizeLook(JSON.parse(localStorage.getItem(storageKey)||'null'));}
  catch{return normalizeLook();}
}
export function applyLook(avatar,look){
  avatar?.setFace?.(look.face);
  avatar?.setOutfit?.(look.outfit);
}
const el=(tag,cl,t)=>{
  const e=document.createElement(tag);if(cl)e.className=cl;if(t!==undefined)e.textContent=t;return e;
};
const one=(p,s)=>p.querySelector(s);
function createChoices(name,title,choices,style,onChange){
  const field=el('fieldset','ck-field ck-'+style);
  field.append(el('legend',null,title));
  const wrapper=el('div','ck-choices');
  choices.forEach((item,i)=>{
    const [colour,label,detail]=typeof item==='string'?[null,item,null]:item;
    const card=el('label','ck-choice');card.title=label;
    const input=el('input');input.type='radio';input.name='ck-'+name;input.value=String(i);
    input.setAttribute('aria-label',label);input.addEventListener('change',()=>{if(input.checked)onChange(name,i);});
    card.append(input);
    if(colour){const chip=el('span','ck-swatch');chip.style.setProperty('--swatch',colour);chip.setAttribute('aria-hidden','true');card.append(chip);}
    const copy=el('span','ck-choice-copy',label);card.append(copy);
    if(detail)copy.append(el('small',null,detail));
    wrapper.append(card);
  });
  field.append(wrapper);return field;
}
function createSlider([key,title,left,right],onChange){
  const wrap=el('label','ck-range');const row=el('span','ck-range-head');
  const out=el('output',null,'50');out.dataset.ckValue=key;
  const input=el('input');input.type='range';input.name='ck-'+key;input.min='0';input.max='100';input.step='1';
  input.setAttribute('aria-label',title);
  input.addEventListener('input',()=>onChange(key,Number(input.value)));
  row.append(el('span',null,title),out);
  const sub=el('span','ck-range-labels');sub.setAttribute('aria-hidden','true');sub.append(el('span',null,left),el('span',null,right));
  wrap.append(row,input,sub);return wrap;
}
export function createCharacterEditor(root,{THREE:T,createAvatar,onSave,onClosed}){
  const stage=one(root,'.ck-stage'),slot=one(root,'.ck-canvas'),status=one(root,'.ck-status'),modeLabel=one(root,'.ck-view-label');
  const face=one(root,'#ck-face'),outfit=one(root,'#ck-outfit');
  const faceTab=one(root,'#ck-face-tab'),outfitTab=one(root,'#ck-outfit-tab');
  const commit=one(root,'#ck-save');
  let lookDirty=0;
  let draft=normalizeLook(), mode='face', startFocus=null, pending=null, preview=null, serial=0, raf=0, oldTime=0, dirty=true;
  let yaw=.10,wantYaw=.10,blend=0,drag=null;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function sync(){
    for(const section of ['face','outfit']) for(const [key,n] of Object.entries(draft[section])){
      const slider=one(root,'input[type="range"][name="ck-'+key+'"]');
      if(slider){slider.value=String(n);one(root,'[data-ck-value="'+key+'"]').textContent=n;}
      else{const r=one(root,'input[name="ck-'+key+'"][value="'+n+'"]');if(r)r.checked=true;}
    }
  }
  function apply(){
    lookDirty=3;dirty=true;arm();
  }
  function change(section){return (key,n)=>{
    draft[section][key]=n;
    if(section==='face'){
      const out=one(root,'[data-ck-value="'+key+'"]');if(out)out.textContent=n;
      lookDirty|=1;
    }else lookDirty|=2;
    dirty=true;arm();
  };}
  const changeFace=change('face'),changeOutfit=change('outfit');
  const faceShape=el('section','ck-part'), ranges=el('div','ck-ranges');
  faceShape.append(el('h3','ck-part-title','Пропорции'));
  for(const config of faceSliders)ranges.append(createSlider(config,changeFace));
  faceShape.append(ranges);face.append(faceShape);
  const colours=el('section','ck-part ck-palettes');colours.append(el('h3','ck-part-title','Цвета'));
  for(const [key,title,list] of facePalettes)colours.append(createChoices(key,title,list,'palette',changeFace));
  face.append(colours);
  const styles=el('section','ck-part');styles.append(el('h3','ck-part-title','Волосы'));
  for(const [key,title,list] of faceStyles)styles.append(createChoices(key,title,list,'text',changeFace));
  face.append(styles);
  for(const [key,title,list] of outfitStyles)outfit.append(createChoices(key,title,list,key==='jacket'?'garment':'gear',changeOutfit));

  function select(tab,focus=false){
    mode=tab;const isFace=tab==='face';
    face.hidden=!isFace;outfit.hidden=isFace;
    faceTab.setAttribute('aria-selected',String(isFace));outfitTab.setAttribute('aria-selected',String(!isFace));
    faceTab.tabIndex=isFace?0:-1;outfitTab.tabIndex=isFace?-1:0;
    modeLabel.textContent=isFace?'КРУПНЫЙ ПЛАН':'В ПОЛНЫЙ РОСТ';
    wantYaw=isFace?.10:-.31;dirty=true;arm();
    if(focus)(isFace?faceTab:outfitTab).focus();
    one(root,'.ck-options').scrollTop=0;
  }
  faceTab.addEventListener('click',()=>select('face'));outfitTab.addEventListener('click',()=>select('outfit'));
  one(root,'.ck-tabs').addEventListener('keydown',e=>{
    const n=e.key==='Home'?'face':e.key==='End'?'outfit':e.key==='ArrowLeft'||e.key==='ArrowRight'?(mode==='face'?'outfit':'face'):null;
    if(n){e.preventDefault();select(n,true);}
  });
  const close=()=>{if(root.open)root.close();};
  one(root,'#ck-x').addEventListener('click',close);one(root,'#ck-cancel').addEventListener('click',close);
  one(root,'#ck-reset').addEventListener('click',()=>{draft=normalizeLook();sync();apply();});
  one(root,'#ck-random').addEventListener('click',()=>{
    function dice(max){return Math.floor(Math.random()*(max+1));}
    for(const [k,max] of Object.entries(limits[mode])){
      draft[mode][k]=max===100?25+dice(50):dice(max);
    }
    sync();apply();
  });
  commit.addEventListener('click',()=>{
    const appearance=normalizeLook(draft);
    let persist=false;
    try{localStorage.setItem(storageKey,JSON.stringify(appearance));persist=true;}catch{}
    onSave(appearance,persist);
    close();
  });
  root.addEventListener('close',()=>{
    slot.classList.remove('dragging');
    ++serial;cancelAnimationFrame(raf);raf=0;oldTime=0;drag=null;
    if(startFocus?.isConnected)startFocus.focus({preventScroll:true});
    onClosed?.();
  });

  const turn=delta=>{wantYaw+=delta;dirty=true;arm();};
  one(root,'#ck-left').addEventListener('click',()=>turn(-.48));one(root,'#ck-right').addEventListener('click',()=>turn(.48));
  slot.addEventListener('keydown',e=>{
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();turn(e.key==='ArrowLeft'?-.29:.29);}
  });
  slot.addEventListener('pointerdown',e=>{
    if(e.button!==0||!preview)return;drag={id:e.pointerId,last:e.clientX};slot.setPointerCapture(e.pointerId);slot.classList.add('dragging');
  });
  slot.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    turn((drag.last-e.clientX)*.013);drag.last=e.clientX;
  });
  for(const k of ['pointerup','pointercancel','lostpointercapture'])slot.addEventListener(k,e=>{
    if(drag?.id===e.pointerId)drag=null;slot.classList.remove('dragging');
  });
  const observer=new ResizeObserver(()=>{dirty=true;arm();});
  observer.observe(slot);

  function arm(){
    if(root.open&&preview&&!raf)raf=requestAnimationFrame(frame);
  }
  function frame(time){
    raf=0;if(!root.open||!preview)return;
    const {renderer,camera,scene}=preview;
    const rect=slot.getBoundingClientRect(),w=Math.floor(rect.width),h=Math.floor(rect.height);
    if(w<2||h<2)return;
    if(w!==preview.w||h!==preview.h){
      preview.w=w;preview.h=h;
      const dpr=Math.min(devicePixelRatio||1,1.7,Math.sqrt(850000/(w*h)));
      renderer.setDrawingBufferSize(w,h,dpr);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;
    }
    const dt=oldTime?Math.max(.008,Math.min(.09,(time-oldTime)*.001)):.022;
    oldTime=time;
    const tau=Math.PI*2;
    if(Math.abs(wantYaw)>tau*10){const cut=Math.trunc(wantYaw/tau)*tau;wantYaw-=cut;yaw-=cut;}
    const delta=wantYaw-yaw,aim=mode==='face'?0:1;
    const moving=Math.abs(delta)>.001||Math.abs(aim-blend)>.001;
    if(dirty||moving){
      if(lookDirty&1)preview.avatar.setFace?.(draft.face);
      if(lookDirty&2)preview.avatar.setOutfit?.(draft.outfit);
      lookDirty=0;
      const ease=reduce.matches?1:1-Math.exp(-dt*15);
      yaw=Math.abs(delta)>.001?yaw+delta*ease:wantYaw;
      blend=Math.abs(aim-blend)>.001?blend+(aim-blend)*ease:aim;
      const a=blend*blend*(3-2*blend), aspect=camera.aspect;
      const y=1.683+(.908-1.683)*a;
      const d=(.65+(3.50-.65)*a)*Math.max(1,.68/aspect);
      camera.position.set(d*Math.sin(yaw),y+.018+.095*a,-d*Math.cos(yaw));
      camera.lookAt(0,y,0);
      renderer.render(scene,camera);dirty=false;
    }
    if(moving)arm();else oldTime=0;
  }

  async function prepare(){
    const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
    renderer.setClearColor(0x000000,0);renderer.domElement.setAttribute('aria-hidden','true');slot.append(renderer.domElement);
    renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();status.textContent='3D-просмотр прерван. Настройки по-прежнему можно сохранить.';status.hidden=false;});
    renderer.domElement.addEventListener('webglcontextrestored',()=>{status.hidden=true;dirty=true;arm();});
    try{
      const scene=new T.Scene(), camera=new T.PerspectiveCamera(35,1,.025,20);
      scene.add(new T.HemisphereLight(0xe7efff,0x81786e,2.25));
      const key=new T.DirectionalLight(0xffecd1,2.8);key.position.set(3.8,4.5,-4.4);scene.add(key);
      const fill=new T.DirectionalLight(0xbddaff,1.65);fill.position.set(-2.5,2.4,2.5);scene.add(fill);
      const avatar=await createAvatar(T,scene);
      avatar.setQuality('high');
      avatar.update(.016,{x:0,y:0,z:0,yaw:0,viewYaw:0,grounded:true,speed:0,firstPerson:false,pitch:.055,height:()=>0});
      return {renderer,scene,camera,avatar,w:0,h:0};
    }catch(err){renderer.domElement.remove();renderer.dispose();throw err;}
  }
  return {
    get open(){return root.open;},
    show(initial,invoker=document.activeElement){
      if(root.open)return;
      draft=normalizeLook(initial);startFocus=invoker;++serial;
      yaw=wantYaw=.10;blend=0;select('face');sync();
      root.showModal();faceTab.focus({preventScroll:true});status.hidden=!!preview;
      commit.disabled=false;stage.classList.toggle('is-ready',!!preview);
      if(preview){apply();return;}
      status.textContent='Подготавливаю 3D-модель…';
      if(!pending)pending=prepare().then(x=>preview=x).finally(()=>{pending=null;});
      const tag=serial;
      pending.then(()=>{
        if(tag!==serial||!root.open)return;
        stage.classList.add('is-ready');status.hidden=true;apply();
      }).catch(err=>{
        if(tag!==serial||!root.open)return;
        status.hidden=false;status.textContent='3D-просмотр недоступен. Настройки можно сохранить и проверить на тропе.';
        console.warn('Character preview unavailable:',err?.message??err);
      });
    }
  };
}
