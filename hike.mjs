// Dolomiti — body-relative walking, attached eyes and an occlusion-aware orbit.
// Metres, seconds, Y up. At yaw 0 the hiker looks north (-Z).
const PI=Math.PI, TAU=PI*2, EYE=1.665, RADIUS=.238, WADE=.28;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const finite=(x,d=0)=>Number.isFinite(x)?x:d;
const mix=(a,b,t)=>a+(b-a)*t;
const ease=(k,dt)=>1-Math.exp(-k*dt);
const angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const smooth=t=>(t=clamp(t,0,1),t*t*(3-2*t));
const controls=new Set(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','KeyC','Space',
  'ArrowLeft','ArrowRight','ArrowUp','ArrowDown']);

export function createHike(THREE, camera, terrain, canvas) {
  const doc=canvas.ownerDocument||document, win=doc.defaultView||window;
  const keys=new Set(), listeners=[];
  const listen=(target,type,handler,options)=>{
    target.addEventListener(type,handler,options);
    listeners.push(()=>target.removeEventListener(type,handler,options));
  };
  const bounds=terrain.bounds||{}, spawn=terrain.start||{x:0,z:0};
  const west=finite(bounds.minX,-1e6)+.4, east=finite(bounds.maxX,1e6)-.4;
  const north=finite(bounds.minZ,-1e6)+.4, south=finite(bounds.maxZ,1e6)-.4;
  const h=(x,z)=>terrain.height(clamp(x,west,east),clamp(z,north,south));
  const water=(x,z)=>finite(terrain.waterLevel?.(x,z),-Infinity);
  const cameraFloor=(x,z)=>Math.max(h(x,z),water(x,z));
  const state={x:0,y:0,z:0,vx:0,vy:0,vz:0,yaw:0,viewYaw:0,pitch:0,
    speed:0,grounded:true,firstPerson:true,renderFirstPerson:true,running:false,
    distance:0,stride:0,slope:0,waterDepth:0,active:false,binocular:false,zoom:6,opticsBlend:0,opticalPower:1};
  let lookYaw=0,lookPitch=0,orbit=0,boom=0,desiredBoom=3.65,restorePitch=null;
  let eyeY=0, gait=0, lean=0, landing=0, vertical=0, grace=0, pendingJump=0;
  let padX=0,padZ=0,padRun=false,drag=null,lockPending=false,dead=false;
  let opticalTime=0,opticalZoom=6,baseFov=finite(camera.fov,61),lastFov=camera.fov;
  const oldTouch=canvas.style.touchAction;
  canvas.style.touchAction='none';

  // Resolve OBB and tree contacts as circular footprints. The same local frame
  // is used for the orbit's swept ray, so a wall won't expose its interior.
  let lastObstacles,lastTrees,lastCount=-1,lastTreeCount=-1,nearX=Infinity,nearZ=Infinity;
  const near=[];
  function gather(x,z,force=false) {
    const list=terrain.obstacles,trees=terrain.treeObstacles;
    if(!force && Math.abs(x-nearX)<3 && Math.abs(z-nearZ)<3 && list===lastObstacles &&
      trees===lastTrees && lastCount===list?.length && lastTreeCount===trees?.length)return;
    lastObstacles=list;lastTrees=trees;lastCount=list?.length;lastTreeCount=trees?.length;
    nearX=x;nearZ=z;
    near.length=0;
    for(const collection of [list,trees]){
      if(!collection)continue;
      for(const o of collection){
        if(!Number.isFinite(o.x)||!Number.isFinite(o.z))continue;
        const r=Math.max(0,finite(o.r,finite(o.radius))), hx=Math.max(0,finite(o.hx)),hz=Math.max(0,finite(o.hz));
        const range=hx+hz+r+12;
        if(Math.abs(x-o.x)>range||Math.abs(z-o.z)>range)continue;
        const a=finite(o.yaw),c=Math.cos(a),s=Math.sin(a);
        near.push({x:o.x,z:o.z,top:(Number.isFinite(o.y)?o.y:h(o.x,o.z))+finite(o.height,6),c,s,r,hx,hz});
      }
    }
  }
  const resolved={x:0,z:0};
  function contacts(x,z,y) {
    gather(x,z);
    for(let pass=0;pass<2 && near.length;pass++){
      let hit=false;
      for(const o of near){
        if(y>=o.top-.02)continue;
        const dx=x-o.x,dz=z-o.z;
        let u=dx*o.c-dz*o.s, v=dx*o.s+dz*o.c;
        const r=RADIUS+o.r;
        if(Math.abs(u)>o.hx+r||Math.abs(v)>o.hz+r)continue;
        const a=u-clamp(u,-o.hx,o.hx),b=v-clamp(v,-o.hz,o.hz),d2=a*a+b*b;
        if(d2>=r*r)continue;
        if(d2>1e-10){
          const t=r/Math.sqrt(d2)-1;
          u+=a*t;v+=b*t;
        }else if(o.hx-Math.abs(u)<o.hz-Math.abs(v))u=(u<0?-1:1)*(o.hx+r);
        else v=(v<0?-1:1)*(o.hz+r);
        x=o.x+u*o.c+v*o.s;z=o.z-u*o.s+v*o.c;
        hit=true;
      }
      if(!hit)break;
    }
    resolved.x=clamp(x,west,east);resolved.z=clamp(z,north,south);
    return resolved;
  }
  function shore(p,x,z,y){
    // At knee-deep water keep any part of the step parallel to the shore.
    // A small uphill bias stops round banks sticking on the next sample.
    const dx=p.x-x,dz=p.z-z;
    const nx=h(x+.18,z)-h(x-.18,z),nz=h(x,z+.18)-h(x,z-.18);
    const len2=nx*nx+nz*nz;
    if(len2>1e-8){
      const into=Math.min(0,(dx*nx+dz*nz)/len2);
      contacts(x+dx-nx*into*1.003,z+dz-nz*into*1.003,y);
      const floor=h(p.x,p.z);
      if(water(p.x,p.z)-floor<=WADE)return floor;
    }
    // Flat-bottom pools can have a discontinuous water mask.
    p.x=x;p.z=z;
    return h(x,z);
  }
  function cameraClearance(x,y,z,dx,dy,dz,distance){
    let free=distance;
    gather(x,z);
    for(const o of near){
      const px=x-o.x,pz=z-o.z;
      const u=px*o.c-pz*o.s, v=px*o.s+pz*o.c;
      const du=dx*o.c-dz*o.s, dv=dx*o.s+dz*o.c;
      const ex=o.hx+o.r+.12,ez=o.hz+o.r+.12;
      let begin=0,end=free;
      if(o.r>0&&!o.hx&&!o.hz){
        // A cylindrical trunk must not catch the boom at box-shaped corners.
        const a=du*du+dv*dv,b=u*du+v*dv,c=u*u+v*v-ex*ex;
        const disc=b*b-a*c;
        if(disc<0||a<1e-10&&c>0)continue;
        if(a>=1e-10){
          const t=Math.sqrt(disc);
          begin=Math.max(0,(-b-t)/a);end=Math.min(free,(-b+t)/a);
        }
      }else{
        if((Math.abs(du)<1e-8&&Math.abs(u)>ex)||(Math.abs(dv)<1e-8&&Math.abs(v)>ez))continue;
        const ux=Math.abs(du)<1e-8?-Infinity:(-u-Math.sign(du)*ex)/du;
        const uz=Math.abs(dv)<1e-8?-Infinity:(-v-Math.sign(dv)*ez)/dv;
        const vx=Math.abs(du)<1e-8?Infinity:(-u+Math.sign(du)*ex)/du;
        const vz=Math.abs(dv)<1e-8?Infinity:(-v+Math.sign(dv)*ez)/dv;
        begin=Math.max(0,ux,uz);end=Math.min(free,vx,vz);
      }
      if(Math.abs(dy)<1e-8){if(y>o.top+.1)continue;}
      else if(dy>0)end=Math.min(end,(o.top+.1-y)/dy);
      else begin=Math.max(begin,(o.top+.1-y)/dy);
      if(begin<=end)free=Math.max(0,begin-.04);
    }
    // Check the entire boom, not just its endpoint: a crest can hide the player.
    const n=Math.ceil(free/.24);
    for(let i=1;i<=n;i++){
      const t=i*free/n;
      if(y+t*dy>cameraFloor(x+t*dx,z+t*dz)+.18)continue;
      let low=(i-1)*free/n,hi=t;
      for(let j=0;j<4;j++){
        const d=(low+hi)*.5;
        if(y+d*dy>cameraFloor(x+d*dx,z+d*dz)+.18)low=d;else hi=d;
      }
      return low;
    }
    return free;
  }

  function lens(power){
    state.opticalPower=power;
    if(!Number.isFinite(camera.fov))return;
    if(camera.fov!==lastFov)baseFov=camera.fov;
    const fov=power===1?baseFov:Math.atan(Math.tan(baseFov*PI/360)/power)*360/PI;
    if(Math.abs(fov-camera.fov)>1e-7){camera.fov=fov;camera.updateProjectionMatrix?.();}
    lastFov=camera.fov;
  }
  function advanceRig(dt,instant=false) {
    const s=state;
    opticalTime=instant?Number(s.binocular):clamp(opticalTime+dt*(s.binocular?1/.27:-1/.21),0,1);
    opticalZoom=instant?s.zoom:mix(opticalZoom,s.zoom,ease(21,dt));
    if(Math.abs(opticalZoom-s.zoom)<.00001)opticalZoom=s.zoom;
    s.opticsBlend=smooth(opticalTime);
    const blend=instant?1:ease(s.binocular?25:12,dt);
    orbit=mix(orbit,s.firstPerson||s.binocular?0:1-s.opticsBlend,blend);
    if(orbit<.001)orbit=0;else if(orbit>.999)orbit=1;
    eyeY=instant?s.y:mix(eyeY,s.y,ease(s.grounded?21:38,dt));
    eyeY=clamp(eyeY,s.y-.11,s.y+.11);
    gait=instant?0:mix(gait,s.grounded?smooth(s.speed/1.8):0,ease(14,dt));
    landing*=Math.exp(-12*dt);
  }
  function compose(dt,instant=false) {
    const s=state;
    if(instant)advanceRig(0,true);
    const a=s.viewYaw, cy=Math.cos(a),sy=Math.sin(a), cp=Math.cos(s.pitch),sp=Math.sin(s.pitch);
    const roll=Math.sin(s.stride)*gait;
    const steady=1-.96*s.opticsBlend;
    const bob=steady*(1-orbit)*(.020+.010*smooth((s.speed-1.9)/2.5))*gait*Math.cos(2*s.stride);
    const side=steady*.022*roll*(1-orbit);
    // Looking at the boots inclines the neck and upper back, rather than
    // rotating in place over the hips and hiding both feet behind the knees.
    const down=smooth((-s.pitch-.48)/.96)*(1-orbit)*(1-s.opticsBlend);
    const y=eyeY+mix(EYE,1.285,orbit)+bob-landing*steady-.056*down;
    const ax=s.x+cy*side,az=s.z-sy*side;
    let fore=.10*(1-orbit)+(.195+.04*smooth(s.slope/.4))*down;
    if(fore>.101)fore=cameraClearance(ax,y,az,-sy,0,-cy,fore);
    const x=ax-sy*fore,z=az-cy*fore;
    const dx=sy*cp,dz=cy*cp,dy=-sp;
    const limit=orbit>0?cameraClearance(x,y,z,dx,dy,dz,desiredBoom*orbit):0;
    boom=instant?limit:Math.min(limit,mix(boom,limit,ease(13,dt)));
    // First-person render mesh suppresses the head when the boom is pinched
    // between a hut and the player. Lift back toward eye height when pinched.
    const nearBody=smooth(boom/.82);
    s.renderFirstPerson=boom<.58;
    const lift=(1-nearBody)*orbit*(EYE-1.285);
    camera.position.set(x+boom*dx,y+boom*dy+lift,z+boom*dz);
    const cameraRoll=steady*(lean*.006+.0025*roll)*(1-orbit);
    camera.rotation.set(s.pitch,a,cameraRoll,'YXZ');
    lens(1+(opticalZoom-1)*s.opticsBlend*(1-smooth(boom/1.35)));
  }

  function setBinocular(enabled){
    if(dead)return false;
    state.binocular=!!enabled;
    if(state.binocular)pendingJump=0;
    return state.binocular;
  }
  function setZoom(magnification){
    if(!dead)state.zoom=clamp(finite(magnification,state.zoom),4,10);
    return state.zoom;
  }
  function setMove(strafe=0,forward=0,run=false) {
    padX=clamp(finite(strafe),-1,1);
    padZ=clamp(finite(forward),-1,1);
    padRun=!!run;
  }
  function clearInput() {keys.clear();setMove();drag=null;pendingJump=0;}
  function setLook(yaw,pitch,immediate=true) {
    lookYaw=angle(finite(yaw,lookYaw));
    const first=state.firstPerson||state.binocular;
    const target=clamp(finite(pitch,lookPitch),first?-1.545:-1.34,first?1.35:.68);
    if(immediate||Math.abs(target-lookPitch)>.00001)restorePitch=null;
    lookPitch=target;
    if(immediate){
      state.viewYaw=lookYaw;state.pitch=lookPitch;
      if(first)state.yaw=lookYaw;
      compose(0,true);
    }
  }
  function look(dx,dy,sensitivity=.0022) {
    if(!state.active)return;
    const scale=sensitivity/state.opticalPower;
    setLook(lookYaw-finite(dx)*scale,lookPitch-finite(dy)*scale,false);
  }
  function toggleView() {
    if(state.binocular){setBinocular(false);return state.firstPerson;}
    state.firstPerson=!state.firstPerson;
    if(!state.firstPerson){
      restorePitch=lookPitch;
      lookPitch=clamp(lookPitch-.115,-.78,.37);
    }
    else {
      lookPitch=restorePitch??clamp(lookPitch+.115,-1.45,1.25);
      restorePitch=null;
    }
    return state.firstPerson;
  }
  function jump() {if(state.active&&!state.binocular)pendingJump=.115;}
  function reset(x=spawn.x,z=spawn.z) {
    clearInput();setBinocular(false);
    const sx=clamp(finite(x,finite(spawn.x)),west,east),sz=clamp(finite(z,finite(spawn.z)),north,south);
    let px=sx,pz=sz,py=h(px,pz);
    gather(px,pz,true);
    for(let i=0;i<64;i++) {
      const d=i===0?0:Math.min(20,.5+i*.29);
      const tx=clamp(sx+Math.cos(i*2.39996)*d,west,east),tz=clamp(sz+Math.sin(i*2.39996)*d,north,south);
      const ground=h(tx,tz);if(!Number.isFinite(ground)||water(tx,tz)-ground>WADE)continue;
      const p=contacts(tx,tz,ground);
      if(Math.abs(p.x-tx)+Math.abs(p.z-tz)>.002)continue;
      const grade=Math.hypot(h(tx+.3,tz)-h(tx-.3,tz),h(tx,tz+.3)-h(tx,tz-.3))/.6;
      if(grade>1.2)continue;
      px=tx;pz=tz;py=ground;break;
    }
    if(!Number.isFinite(py)||water(px,pz)-py>WADE){
      px=finite(spawn.x);pz=finite(spawn.z);py=finite(h(px,pz));
    }
    // On switchbacks the next refuge can be behind a wall. Face along the
    // first stretch of actual trail rather than aiming through a mountain.
    const markers=terrain.waypoints||[];
    let startAt=0;
    for(let i=0;i<markers.length;i++){
      const p=markers[i];
      if(Math.hypot(px-p.x,pz-p.z)<6){startAt=i+1;break;}
    }
    let next=markers.slice(startAt).find(p=>Math.hypot(px-p.x,pz-p.z)>3) || markers[0];
    const path=terrain.trail;
    if(path?.length){
      let closest=-1,minD2=25;
      for(let i=0;i<path.length;i++){
        const p=path[i],d2=(p.x-px)**2+(p.z-pz)**2;
        if(d2<minD2){closest=i;minD2=d2;}
      }
      if(closest>=0){
        const dir=closest===path.length-1||startAt>0&&startAt===markers.length?-1:1;
        for(let j=closest+dir;path[j];j+=dir){
          const p=path[j],d=Math.hypot(px-p.x,pz-p.z);
          if(d>3)next=p;
          if(d>=15)break;
        }
      }
    }
    let yaw=next?Math.atan2(px-next.x,pz-next.z):0;
    if(Math.hypot(px-spawn.x,pz-spawn.z)<6)yaw=finite(spawn.yaw,yaw);
    const pitch=finite(spawn.pitch,state.firstPerson?.017:-.135);
    Object.assign(state,{x:px,y:py,z:pz,vx:0,vy:0,vz:0,yaw,viewYaw:yaw,pitch,
      speed:0,grounded:true,running:false,distance:0,stride:0,slope:0,waterDepth:Math.max(0,water(px,pz)-py)});
    vertical=0;grace=.1;gait=0;landing=0;lean=0;
    setLook(yaw,pitch,true);
    return state;
  }

  function step(dt) {
    const s=state;
    const held=k=>keys.has(k)?1:0;
    const xLook=held('ArrowLeft')-held('ArrowRight'),yLook=held('ArrowUp')-held('ArrowDown');
    if(xLook||yLook)setLook(lookYaw+xLook*dt*1.68/s.opticalPower,lookPitch+yLook*dt*1.28/s.opticalPower,false);
    s.viewYaw=angle(s.viewYaw+angle(lookYaw-s.viewYaw)*ease(43,dt));
    s.pitch=mix(s.pitch,lookPitch,ease(39,dt));
    const side=held('KeyD')-held('KeyA')+padX;
    const fwd=held('KeyW')-held('KeyS')+padZ;
    const mag=Math.hypot(side,fwd),input=Math.min(1,mag);
    const cy=Math.cos(s.viewYaw),sy=Math.sin(s.viewYaw);
    let dx=(side*cy-fwd*sy)/(mag||1), dz=(-side*sy-fwd*cy)/(mag||1);
    let speed=0;
    const first=s.firstPerson||s.binocular;
    s.running=!!(!s.binocular&&input>.05&&(padRun||held('ShiftLeft')||held('ShiftRight')));
    if(input){
      const span=.36;
      const gx=(h(s.x+span,s.z)-h(s.x-span,s.z))/(span*2);
      const gz=(h(s.x,s.z+span)-h(s.x,s.z-span))/(span*2);
      const g=Math.hypot(gx,gz);
      let grade=finite(dx*gx+dz*gz);
      // Beyond a scramble, let the requested motion follow the contour.
      // A diagonal climb costs effort but doesn't pull the player downhill.
      if(g>1.04&&grade>0){
        const reduce=smooth((g-1.04)/.42)*grade/(g*g);
        dx-=gx*reduce;dz-=gz*reduce;
        grade=finite(dx*gx+dz*gz);
      }
      const uphill=Math.max(0,grade), descent=Math.max(0,-grade);
      const traction=1/(1+.86*uphill+.30*uphill*uphill+.48*Math.max(0,descent-.2));
      const direction=first?1-.14*Math.abs(side)/(mag||1)-.28*Math.max(0,-fwd)/(mag||1):1;
      speed=(s.binocular?.70:s.running?4.65:1.85)*input*traction*direction*(1-.53*smooth(s.waterDepth/WADE));
      if(!first&&Math.hypot(dx,dz)>.15){
        const heading=Math.atan2(-dx,-dz);
        s.yaw=angle(s.yaw+angle(heading-s.yaw)*ease(13,dt));
      }
    }
    if(first)s.yaw=s.renderFirstPerson?s.viewYaw:angle(s.yaw+angle(s.viewYaw-s.yaw)*ease(15,dt));
    lean=mix(lean,clamp(side,-1,1),ease(8,dt));
    const response=ease(s.grounded?(s.binocular?17:input?10:14):3,dt);
    s.vx=mix(s.vx,dx*speed,response);
    s.vz=mix(s.vz,dz*speed,response);
    if(!input&&Math.hypot(s.vx,s.vz)<.008)s.vx=s.vz=0;

    const oldX=s.x,oldZ=s.z,oldY=s.y;
    const p=contacts(oldX+s.vx*dt,oldZ+s.vz*dt,oldY);
    // A fresh vegetation tile can contain a trunk exactly at a fast-travel
    // point. Ease out of overlaps without turning the correction into speed.
    const intended=Math.hypot(s.vx,s.vz);
    const change=Math.hypot(p.x-oldX,p.z-oldZ);
    const depenetrating=change>intended*dt+.00001;
    if(depenetrating&&change>1.85*dt){
      const factor=1.85*dt/change;
      p.x=oldX+(p.x-oldX)*factor;p.z=oldZ+(p.z-oldZ)*factor;
    }
    let floor=h(p.x,p.z);
    if(water(p.x,p.z)-floor>WADE)floor=shore(p,oldX,oldZ,oldY);
    const dxm=p.x-oldX,dzm=p.z-oldZ,dd=Math.hypot(dxm,dzm);
    const limit=Math.max(.06,dd*1.62);
    // No tunneling through vertical cliffs or data voids, even on a long frame.
    if(!Number.isFinite(floor)||floor-oldY>limit){
      s.vx=s.vz=0;
    } else {
      s.x=p.x;s.z=p.z;
      if(depenetrating)s.vx=s.vz=0;
      else {s.vx=dxm/dt;s.vz=dzm/dt;}
    }
    const ground=s.x===p.x&&s.z===p.z&&Number.isFinite(floor)?floor:finite(h(s.x,s.z),s.y);
    if(s.grounded)grace=.095;else grace=Math.max(0,grace-dt);
    if(pendingJump>0&&grace>0){
      vertical=2.75;s.grounded=false;grace=0;pendingJump=0;
    }
    pendingJump=Math.max(0,pendingJump-dt);
    if(s.grounded&&s.y-ground<=Math.max(.09,dd*1.55)){
      s.y=ground;vertical=0;
    } else {
      s.grounded=false;
      vertical=Math.max(-31,vertical-9.81*dt);
      s.y+=vertical*dt;
      if(s.y<=ground&&vertical<=0){
        landing=clamp(-vertical*.012,0,.086);
        s.y=ground;vertical=0;s.grounded=true;
      }else if(s.y<ground)s.y=ground;
    }
    s.vy=(s.y-oldY)/dt;
    s.waterDepth=Math.max(0,water(s.x,s.z)-s.y);
    const horizontal=depenetrating?0:Math.hypot(s.x-oldX,s.z-oldZ);
    s.speed=horizontal/dt;
    const grade=s.grounded&&horizontal>.00005?clamp((s.y-oldY)/horizontal,-1.8,1.8):0;
    s.slope=mix(s.slope,grade,ease(7,dt));
    if(horizontal>0){
      const travelled=horizontal*Math.sqrt(1+grade*grade);
      s.distance+=travelled;
      const cycle=1.56+.94*smooth((s.speed-1.85)/2.8);
      if(s.grounded)s.stride=(s.stride+TAU*travelled/cycle)%TAU;
    }
    advanceRig(dt);
  }
  function update(dt=0) {
    if(dead||!state.active)return state;
    dt=clamp(finite(dt),0,.25);
    if(dt===0){compose(0);return state;}
    // Fixed maximum 1/90 s step keeps foot contacts stable at 15 and 144 fps.
    const n=Math.ceil(dt*90);
    for(let i=0;i<n;i++)step(dt/n);
    // Camera occlusion only needs to be sampled for the frame being drawn.
    compose(dt);
    return state;
  }

  function setActive(on) {
    if(dead)return;
    state.active=!!on;
    clearInput();
    if(!state.active){
      if(doc.pointerLockElement===canvas)doc.exitPointerLock?.();
    }else compose(0,true);
  }
  function pointer() {
    if(dead||!state.active||doc.pointerLockElement===canvas||lockPending||!canvas.requestPointerLock)return false;
    try{
      lockPending=true;
      const request=canvas.requestPointerLock();
      if(request?.catch)request.catch(()=>{lockPending=false;});
      return true;
    }catch{lockPending=false;return false;}
  }
  const editable=target=>target?.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(target?.tagName);
  listen(win,'keydown',e=>{
    if(dead||!state.active||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||editable(e.target)||!controls.has(e.code))return;
    e.preventDefault();
    if(!keys.has(e.code)&&!e.repeat){
      if(e.code==='KeyC')toggleView();
      if(e.code==='Space')jump();
    }
    keys.add(e.code);
  });
  listen(win,'keyup',e=>keys.delete(e.code));
  listen(win,'blur',clearInput);
  listen(doc,'visibilitychange',()=>{if(doc.hidden)clearInput();});
  listen(doc,'pointerlockchange',()=>{
    lockPending=false;
    if(doc.pointerLockElement===canvas){
      drag=null;
      if(!state.active)doc.exitPointerLock?.();
    }else clearInput();
  });
  listen(doc,'pointerlockerror',()=>{lockPending=false;});
  listen(doc,'mousemove',e=>{
    if(!state.active||doc.pointerLockElement!==canvas)return;
    if(Math.abs(e.movementX)>640||Math.abs(e.movementY)>640)return;
    look(e.movementX,e.movementY);
  });
  listen(canvas,'pointerdown',e=>{
    if(!state.active||e.button!==0||drag||doc.pointerLockElement===canvas)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,touch:e.pointerType==='touch'};
    try{canvas.setPointerCapture?.(e.pointerId);}catch{}
    if(e.pointerType==='mouse')pointer();
  });
  listen(canvas,'pointermove',e=>{
    if(!state.active||!drag||drag.id!==e.pointerId||doc.pointerLockElement===canvas)return;
    const sensitivity=drag.touch?clamp(2.35/Math.max(1,canvas.clientHeight),.003,.008):.0031;
    look(e.clientX-drag.x,e.clientY-drag.y,sensitivity);
    drag.x=e.clientX;drag.y=e.clientY;
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture']){
    listen(canvas,name,e=>{if(drag?.id===e.pointerId)drag=null;});
  }
  listen(canvas,'wheel',e=>{
    if(!state.active||e.ctrlKey||e.metaKey)return;
    if(state.binocular){
      e.preventDefault();
      const pixels=finite(e.deltaY)*(e.deltaMode===1?34:e.deltaMode===2?125:1);
      setZoom(state.zoom-clamp(pixels*.01,-1.2,1.2));
      return;
    }
    if(state.firstPerson)return;
    e.preventDefault();
    desiredBoom=clamp(desiredBoom+clamp(e.deltaY*(e.deltaMode===1?.045:.0032),-.7,.7),1.4,6.5);
  },{passive:false});
  function dispose(){
    setActive(false);setBinocular(false);state.opticsBlend=0;lens(1);dead=true;
    listeners.forEach(unlisten=>unlisten());listeners.length=0;
    canvas.style.touchAction=oldTouch;
  }
  reset();
  return {update,state,setActive,setMove,setLook,look,pointer,toggleView,setBinocular,setZoom,jump,reset,dispose};
}
