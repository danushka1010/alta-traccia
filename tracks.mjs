import {lakeDistance} from './lake-shore.mjs';
// Trail impressions share a single small mesh. Positions are baked in world
// space at the moment of contact; no mark is parented to the hiker or terrain LOD.
export function createTracks(T,scene,terrain){
  const capacity=300, cols=3, rows=4, n=cols*rows, stride=n*3;
  const positions=new Float32Array(capacity*stride), uvs=new Float32Array(capacity*n*2);
  const stamp=new Float32Array(capacity*n).fill(-10000), tint=new Float32Array(capacity*n);
  const indices=new Uint16Array(capacity*(cols-1)*(rows-1)*6);
  let at=0;
  for(let k=0;k<capacity;k++) for(let j=0;j<rows;j++) for(let i=0;i<cols;i++){
    const p=k*n+j*cols+i;
    uvs[p*2]=i/(cols-1);uvs[p*2+1]=j/(rows-1);
    if(j<rows-1&&i<cols-1){indices.set([p,p+1,p+cols,p+1,p+1+cols,p+cols],at);at+=6;}
  }
  const geo=new T.BufferGeometry();
  const dynamic=(a,k)=>new T.BufferAttribute(a,k).setUsage(T.DynamicDrawUsage);
  const pos=dynamic(positions,3), born=dynamic(stamp,1), materialTint=dynamic(tint,1);
  geo.setAttribute('position',pos);geo.setAttribute('uv',new T.BufferAttribute(uvs,2));
  geo.setAttribute('born',born);geo.setAttribute('printTint',materialTint);geo.setIndex(new T.BufferAttribute(indices,1));
  geo.setDrawRange(0,0);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.FrontSide,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    uniforms:{now:{value:0},snow:{value:0}},vertexShader:`
      attribute float born,printTint;
      varying vec2 p; varying float start, icy;
      void main(){p=vec2(printTint<0.?1.-uv.x:uv.x,uv.y);
        start=born;icy=abs(printTint)-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,fragmentShader:`
      uniform float now,snow; varying vec2 p; varying float start,icy;
      void main(){
        float age=now-start;
        float life=mix(90.,245.,max(0.,icy));
        if(age>=life) discard;
        float fade=(1.+min(0.,icy))*(1.-smoothstep(life*.70,life,age));
        vec2 q=vec2((p.x-.5)*2., p.y);
        float heel=length(vec2(q.x/.67,(q.y-.225)/.184));
        float toe=length(vec2((q.x-.07)/.86,(q.y-.72)/.239));
        float bridge=length(vec2((q.x+.08)/.52,(q.y-.44)/.205));
        float d=min(heel,min(toe,bridge));
        float edge=max(.045,fwidth(d)*.84);
        float sole=1.-smoothstep(1.-edge,1.+edge,d);
        float rim=smoothstep(.78,.96,d)*(1.-smoothstep(1.01,1.14,d));
        float r=abs(fract(q.y*13.+abs(q.x)*.24)-.5);
        float g=abs(fract(q.x*1.83+.5)-.5);
        float tread=(1.-smoothstep(.27,.38,r))*(1.-smoothstep(.35,.47,g));
        vec3 dirt=mix(vec3(.061,.040,.021),vec3(.17,.265,.36),snow);
        vec3 lip=mix(vec3(.225,.165,.100),vec3(.64,.78,.86),snow);
        gl_FragColor=vec4(mix(dirt,lip,clamp(rim*.89,0.,1.)),fade*max(sole*(.18+.27*tread+.13*snow),rim*(.14+.21*snow)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `});
  const mesh=new T.Mesh(geo,mat);mesh.name='Boot tread on the ground';mesh.frustumCulled=false;
  mesh.renderOrder=3;scene.add(mesh);
  let slot=0,used=0,wet=false,t=0;
  const pressure=terrain.bootPressure, dents=[];
  function updatePressure(){
    if(!pressure)return;
    pressure.dolBootClock.value=t;
    while(dents.length&&dents[0].born+dents[0].life<=t)dents.shift();
    const a=pressure.dolBootPosition.value,b=pressure.dolBootProfile.value;
    let n=0,minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
    for(const d of dents){
      if(d.born+d.life<=t)continue;
      a.set([d.x,d.z,d.c,-d.s],n*4);
      // Material coordinates use physical metre axes; sides mirror the toe.
      b.set([d.born,d.depth,d.life,d.side],n*4);n++;
      minX=Math.min(minX,d.x-.29);maxX=Math.max(maxX,d.x+.29);
      minZ=Math.min(minZ,d.z-.29);maxZ=Math.max(maxZ,d.z+.29);
    }
    pressure.dolBootCount.value=n;
    if(n)pressure.dolBootBounds.value.set(minX,minZ,maxX,maxZ);
  }
  const xLast=[Infinity,Infinity],zLast=[Infinity,Infinity];
  function place(x,z,yaw,side,impact=0){
    // The forward toe corner is 22.6 cm from the contact point. Reject
    // the full sole at Antorno, not just its centre, even on curved banks.
    const shore=lakeDistance(x,z);
    const wetAt=terrain.isWater;
    if(shore<.29||wetAt?.(x,z)||wetAt?.(x+.28,z)||wetAt?.(x-.28,z)||
      wetAt?.(x,z+.28)||wetAt?.(x,z-.28))return 0;
    const leg=side<0?0:1;
    if((x-xLast[leg])**2+(z-zLast[leg])**2<.115)return;
    const y=terrain.height(x,z);
    if(!Number.isFinite(y))return;
    const path=terrain.pathDistance?.(x,z)??100;
    const yx=terrain.height(x+.18,z)-terrain.height(x-.18,z);
    const yz=terrain.height(x,z+.18)-terrain.height(x,z-.18);
    if(!Number.isFinite(yx+yz)||Math.hypot(yx,yz)>.33)return;
    // Signed UVs distinguish left and right. Summer meadows bruise more
    // faintly than wet gravel. Life is fixed at birth, colour follows the season.
    const pigment=(leg?1:-1)*(wet ? 2 : path>3&&shore>4 ? .57 : 1);
    xLast[leg]=x;zLast[leg]=z;
    const c=Math.cos(yaw),s=Math.sin(yaw),first=slot*n; let p=first;
    const grade=Math.hypot(yx,yz)/.36;
    const softness=Math.max(0,Math.min(1,(.43-grade)/.20));
    const brush=path<2.85||shore<4.2?1:y<2460?.70:y<2630?.31:0;
    const speed=Number.isFinite(impact)?Math.min(1,Math.max(0,impact)):0;
    const depth=softness*(wet?.043:.025*brush)*(.82+.18*speed);
    if(pressure&&depth>.002){
      if(dents.length===12)dents.shift();
      dents.push({x,z,s,c,born:t,depth,life:wet?92:41,side:leg?1:-1});
      updatePressure();
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++,p++){
      const side=(i/(cols-1)-.5)*.151, ahead=(j/(rows-1)-.34)*.322;
      const wx=x+c*side-s*ahead,wz=z-s*side-c*ahead;
      const wy=terrain.height(wx,wz);
      positions.set([wx,(Number.isFinite(wy)?wy:y)+.019,wz],p*3);
      stamp[p]=t;tint[p]=pigment;
    }
    for(const [a,size] of [[pos,3],[born,1],[materialTint,1]]){a.addUpdateRange(first*size,n*size);a.needsUpdate=true;}
    used=Math.min(capacity,used+1);slot=(slot+1)%capacity;
    geo.setDrawRange(0,used*(cols-1)*(rows-1)*6);
    return depth;
  }
  return {place,update(time){
    t=time;mat.uniforms.now.value=time;
    if(pressure){pressure.dolBootClock.value=t;if(dents.some(d=>d.born+d.life<=t))updatePressure();}
  },setWinter(v){
    if(wet!==!!v){dents.length=0;updatePressure();}
    wet=!!v;mat.uniforms.snow.value=wet?1:0;
  },resetContact(){xLast.fill(Infinity);zLast.fill(Infinity);dents.length=0;updatePressure();}};
}
