export function createMap(terrain, lake) {
  let base=null;
  const B=terrain.bounds;
  const seasonal=!!terrain.region;
  const x0=Math.max(B.minX,seasonal?-520:-3600),x1=Math.min(B.maxX,seasonal?590:2200),
    z0=Math.max(B.minZ,seasonal?-580:-2750),z1=Math.min(B.maxZ,seasonal?480:3860);
  const worldW=x1-x0,worldH=z1-z0;
  const palette=[[156,174,141],[196,200,162],[223,212,175],[235,223,199]];
  const clamp=(a,l,h)=>Math.max(l,Math.min(h,a));
  function bake(){
    const nw=248, nh=Math.round(nw*worldH/worldW), hs=new Float32Array(nw*nh);
    const c=document.createElement('canvas'); c.width=nw;c.height=nh;
    const ctx=c.getContext('2d'),im=ctx.createImageData(nw,nh);
    for(let j=0;j<nh;j++)for(let i=0;i<nw;i++)hs[j*nw+i]=terrain.height(x0+(i+.5)/nw*worldW,z0+(j+.5)/nh*worldH);
    for(let j=0;j<nh;j++)for(let i=0;i<nw;i++){
      const k=j*nw+i,y=hs[k],e=hs[j*nw+Math.min(nw-1,i+1)]-hs[j*nw+Math.max(0,i-1)],s=hs[Math.min(nh-1,j+1)*nw+i]-hs[Math.max(0,j-1)*nw+i];
      const shade=clamp((e-s)*.27,-43,34);
      const lev=clamp((y-1750)/430,0,2.999), q=Math.floor(lev), t=lev-q;
      const crosses=(m)=>Math.floor(y/m)!==Math.floor(hs[Math.min(nh-1,j+1)*nw+i]/m)||Math.floor(y/m)!==Math.floor(hs[j*nw+Math.min(nw-1,i+1)]/m);
      const clear=crosses(200)?27:crosses(50)?12:0;
      const wet=lake?.contains(x0+(i+.5)/nw*worldW,z0+(j+.5)/nh*worldH);
      for(let c=0;c<3;c++)im.data[k*4+c]=wet?[85,147,155][c]:clamp(palette[q][c]*(1-t)+palette[q+1][c]*t+shade-clear,0,255);
      im.data[k*4+3]=255;
    }ctx.putImageData(im,0,0);base=c;
  }
  function draw(c,state,visited=new Set()){
    if(!base)bake();const ctx=c.getContext('2d'),w=c.width,h=c.height;
    const k=Math.min(w/worldW,h/worldH),dx=(w-worldW*k)/2,dz=(h-worldH*k)/2;
    const X=x=>dx+(x-x0)*k, Z=z=>dz+(z-z0)*k;
    ctx.fillStyle='#17292a';ctx.fillRect(0,0,w,h);ctx.imageSmoothingEnabled=true;ctx.drawImage(base,dx,dz,k*worldW,k*worldH);
    const trail=terrain.trail||terrain.route||terrain.waypoints||[];
    if(trail?.length>1){ctx.beginPath();trail.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](X(p.x),Z(p.z)));ctx.lineWidth=6;ctx.strokeStyle='#f3e2c6';ctx.stroke();ctx.lineWidth=3;ctx.strokeStyle='#a64b2b';ctx.stroke();}
    const pts=[...(terrain.waypoints||[])];if(lake)pts.push({...lake.start,name:lake.name||'Озеро Анторно',lake:true});
    for(let i=0;i<pts.length;i++){
      const p=pts[i],x=X(p.x),z=Z(p.z),short=p.short||p.name;
      if(!Number.isFinite(x)||!Number.isFinite(z))continue;
      ctx.beginPath();ctx.arc(x,z,6,0,Math.PI*2);ctx.fillStyle=p.lake?'#31636a':visited.has(i)?'#4e6835':'#9a4f32';ctx.fill();ctx.lineWidth=1.7;ctx.strokeStyle='#fff5ca';ctx.stroke();
      ctx.font='600 12px system-ui';ctx.strokeStyle='#f7ecd5';ctx.lineWidth=3.5;ctx.lineJoin='round';
      ctx.textAlign=x>w-135?'right':'left';const tx=x+(x>w-135?-11:11);const ty=z+(i===2?-9:4);
      ctx.strokeText(short,tx,ty);ctx.fillStyle='#25312a';ctx.fillText(short,tx,ty);
    }
    if(state){
      const x=clamp(X(state.x),dx+8,w-dx-8),y=clamp(Z(state.z),dz+8,h-dz-8);
      ctx.save();ctx.translate(x,y);ctx.rotate(-(state.viewYaw??state.yaw??0));ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(8,7);ctx.lineTo(0,4);ctx.lineTo(-8,7);ctx.closePath();ctx.fillStyle='#165e78';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#fff';ctx.stroke();ctx.restore();
    }
    const length=seasonal?200:1000;const bx=dx+13, bz=h-dz-19;ctx.strokeStyle='#26392c';ctx.beginPath();ctx.moveTo(bx,bz);ctx.lineTo(bx+length*k,bz);ctx.stroke();ctx.font='600 11px system-ui';ctx.textAlign='left';ctx.fillStyle='#26392c';ctx.fillText(seasonal?'200 м':'1 км',bx,bz-6);
  }
  return {draw};
}
