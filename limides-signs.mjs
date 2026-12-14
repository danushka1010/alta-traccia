// Small wood-and-enamel waymarkers for the reconstructed approach.
// They deliberately carry no official trail number.
export function createLimidesSigns(T,scene,terrain){
  const group=new T.Group();group.name='Limides waymarkers';scene.add(group);
  const path=terrain.trail,sites=[],arc=[0],count=path.length;
  if(count<3)return {group,update(){},dispose(){group.removeFromParent();}};
  for(let i=1;i<count;i++)arc[i]=arc[i-1]+Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z);
  const total=arc.at(-1);
  for(const [at,side] of [[5,1],[141,-1],[315,1],[492,-1]]){
    let i=1;while(i<count-2&&arc[i]<at)i++;
    const p=path[i],a=path[i-1],b=path[i+1],dir=Math.hypot(b.x-a.x,b.z-a.z);
    const fx=(b.x-a.x)/dir,fz=(b.z-a.z)/dir;
    let best=null;
    for(const s of [side,-side])for(const w of [2.25,2.57,2.87]){
      const x=p.x-fz*w*s,z=p.z+fx*w*s;
      if(terrain.isWater(x,z)||terrain.pathDistance(x,z)<1.71)continue;
      const y=terrain.height(x,z);
      const slope=Math.hypot(terrain.height(x+.22,z)-terrain.height(x-.22,z),
        terrain.height(x,z+.22)-terrain.height(x,z-.22))/.44;
      if(slope>.62)continue;
      const score=(s===side?0:2)+w*.26+slope*.81;
      if(best&&best.score<score)continue;
      const yaw=Math.atan2(-fx+fz*s*.34,-fz-fx*s*.34);
      best={x,y,z,yaw,s,score,remain:Math.round((total-arc[i])/5)*5};
    }
    if(best)sites.push(best);
  }
  if(!sites.length)return {group,update(){},dispose(){group.removeFromParent();}};
  const W=512,H=512,canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
  for(let k=0;k<sites.length;k++){
    const p=sites[k],top=k*79;
    ctx.fillStyle='#e8d6a8';ctx.fillRect(0,top,512,75);
    ctx.fillStyle='#d8c398';ctx.fillRect(1,top+68,510,5);
    ctx.lineWidth=2.4;ctx.strokeStyle='#8c4234';ctx.strokeRect(10,top+9,492,56);
    ctx.fillStyle='#30322a';ctx.font='bold 28px sans-serif';
    ctx.textBaseline='middle';ctx.fillText('LAGO DI LIMIDES',p.s===1?69:26,top+37);
    ctx.fillStyle='#504933';ctx.font='bold 21px sans-serif';
    ctx.textAlign='right';ctx.fillText(p.remain+' m',p.s===1?480:440,top+38);
    ctx.textAlign='start';
    const x=p.s===1?36:475,s=-p.s;
    ctx.beginPath();ctx.moveTo(x+17*s,top+37);ctx.lineTo(x-3*s,top+22);
    ctx.lineTo(x-3*s,top+30);ctx.lineTo(x-17*s,top+30);ctx.lineTo(x-17*s,top+44);
    ctx.lineTo(x-3*s,top+44);ctx.lineTo(x-3*s,top+52);ctx.closePath();
    ctx.fillStyle='#83382d';ctx.fill();
    for(const u of [13,499]){ctx.fillStyle='#575046';ctx.fillRect(u-1,top+36,3,3);}
  }
  ctx.fillStyle='#aaa08e';ctx.fillRect(0,326,512,186);
  let seed=763901;const rng=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let n=0;n<2020;n++){
    const x=rng()*512,y=326+rng()*186,w=.45+rng()*2;
    ctx.strokeStyle=rng()<.41?'#e7dac6':'#6c5c4d';ctx.globalAlpha=.06+.22*rng();
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+w,y+10+rng()*23,x+w*.2,y+25+rng()*90);
    ctx.lineWidth=w;ctx.stroke();
  }
  ctx.globalAlpha=1;
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const geom=new T.BufferGeometry(),verts=[],rgb=[],uvs=[],ids=[],color=new T.Color();
  const uv=(x0,y0,x1,y1)=>[[x0/W,1-y1/H],[x1/W,1-y1/H],[x1/W,1-y0/H],[x0/W,1-y0/H]];
  const wood=uv(3,331,510,510),white=uv(1,320,30,324);
  function quad(q,v,c,t=white){
    const C=Math.cos(q.yaw),S=Math.sin(q.yaw),j=verts.length/3;color.set(c);
    for(let i=0;i<4;i++){
      const [x,y,z]=v[i];
      verts.push(q.x+x*C+z*S,q.y+y,q.z+z*C-x*S);
      rgb.push(color.r,color.g,color.b);uvs.push(...t[i]);
    }
    ids.push(j,j+1,j+2,j,j+2,j+3);
  }
  function box(q,x,y,z,w,h,d,c,t){
    const a=x-w*.5,b=x+w*.5,l=y-h*.5,u=y+h*.5,p=z-d*.5,r=z+d*.5;
    quad(q,[[a,l,r],[b,l,r],[b,u,r],[a,u,r]],c,t);
    quad(q,[[b,l,p],[a,l,p],[a,u,p],[b,u,p]],c,t);
    quad(q,[[b,l,r],[b,l,p],[b,u,p],[b,u,r]],c,t);
    quad(q,[[a,l,p],[a,l,r],[a,u,r],[a,u,p]],c,t);
    quad(q,[[a,u,r],[b,u,r],[b,u,p],[a,u,p]],c,t);
  }
  const solids=terrain.obstacles??=[],owned=[];
  for(const [i,p] of sites.entries()){
    box(p,0,.64,0,.114,1.58,.115,0x967556,wood);
    box(p,0,1.451,0,.139,.047,.137,0x565048,wood);
    box(p,0,.052,0,.194,.195,.192,0xa09782);
    box(p,0,1.277,.074,1.02,.211,.085,0x7d5c42,wood);
    box(p,0,1.396,.074,1.054,.036,.106,0x55493f);
    quad(p,[[-.49,1.184,.118],[.49,1.184,.118],[.49,1.371,.118],[-.49,1.371,.118]],
      0xffffff,uv(1,i*79+1,511,i*79+74));
    box(p,0,.922,.063,.104,.058,.011,0x922f26);
    box(p,0,.956,.063,.104,.037,.011,0xe9dfc0);
    const o={x:p.x,y:p.y,z:p.z,r:.080,height:1.63};
    solids.push(o);owned.push(o);
  }
  geom.setAttribute('position',new T.Float32BufferAttribute(verts,3));
  geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geom.setIndex(ids);
  geom.computeVertexNormals();geom.computeBoundingSphere();
  const m=new T.MeshLambertMaterial({map,vertexColors:true});
  const mesh=new T.Mesh(geom,m);mesh.name='Wooden Limides directions';mesh.receiveShadow=true;
  mesh.matrixAutoUpdate=false;group.add(mesh);
  const update=(x,z,dt=0,zoom=1)=>{mesh.visible=sites.some(p=>(p.x-x)**2+(p.z-z)**2<(173*Math.min(4,zoom))**2);};
  const dispose=()=>{
    group.removeFromParent();geom.dispose();map.dispose();m.dispose();
    for(const o of owned){const i=solids.indexOf(o);if(i>=0)solids.splice(i,1);}
  };
  return {group,update,dispose};
}
