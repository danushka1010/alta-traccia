import {Reflector} from './Reflector.js?v=7';
import {outer as antornoOuter,inner as antornoInner,lakeY as antornoY} from './lake-shore.mjs';
const antorno={outer:antornoOuter,inner:antornoInner,height:antornoY,center:{x:-2648,z:3118},rect:[-2726,2976,-2566,3259],name:'Озеро Анторно'};
function naturalShore(points){
  // Keep the mapped shore, but round each corner locally rather than treating
  // a surveying chord as a perfectly straight physical bank.
  return points.flatMap(([x,z],i)=>{
    const [a,b]=points[(i+1)%points.length],dx=a-x,dz=b-z,d=Math.hypot(dx,dz)||1,gap=Math.min(1.18/d,.14);
    const n=Math.max(2,Math.ceil(d/3.4));
    return Array.from({length:n+1},(_,j)=>{
      const t=gap+(1-2*gap)*(j/n),dist=d*t;
      const wave=Math.min(.82,d*.052)*Math.sin(Math.PI*j/n)*(.62*Math.sin(.8*dist+i*2.17)+.38*Math.sin(1.67*dist+i*.63));
      return [x+dx*t+dz/d*wave,z+dz*t-dx/d*wave];
    });
  });
}
function metrics(rings,bounds){
  const [x0,z0,x1,z1]=bounds;
  const rows=Array.from({length:Math.ceil(z1-z0)+3},()=>[]);
  const segments=[];
  for(const loop of rings)for(let i=0,j=loop.length-1;i<loop.length;j=i++){
    const [x,z]=loop[j],[a,b]=loop[i], dx=a-x,dz=b-z;
    const segment={x,z,a,b,dx,dz,inv:1/Math.max(1e-9,dx*dx+dz*dz)};
    segments.push(segment);
    for(let k=Math.max(0,Math.floor(Math.min(z,b)-z0));k<=Math.min(rows.length-1,Math.floor(Math.max(z,b)-z0));k++)rows[k].push(segment);
  }
  function contains(x,z){
    if(x<x0||x>x1||z<z0||z>z1)return false;
    let odd=false;
    for(const s of rows[Math.floor(z-z0)]) if((s.z>z)!==(s.b>z)&&x<(z-s.z)*s.dx/s.dz+s.x)odd=!odd;
    return odd;
  }
  function distance(x,z){
    let best=Infinity;
    for(const s of segments){
      const q=x-s.x,r=z-s.z,t=Math.min(1,Math.max(0,(q*s.dx+r*s.dz)*s.inv));
      best=Math.min(best,(q-t*s.dx)**2+(r-t*s.dz)**2);
    }
    return Math.sqrt(best)*(contains(x,z)?-1:1);
  }
  return {contains,distance};
}
const shader={
  name:'DolomiteLake',
  uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},field:{value:null},time:{value:0},reflect:{value:1},sun:{value:null},mood:{value:0},rect:{value:null},refTexel:{value:null},lightColor:{value:null},sunEnergy:{value:1},windiness:{value:1},lakeKind:{value:0},winterWeight:{value:0}},
  vertexShader:`
    uniform mat4 textureMatrix;
    varying vec4 refUv;
    varying vec3 wpos;
    void main(){
      wpos=(modelMatrix*vec4(position,1.)).xyz;
      refUv=textureMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(wpos,1.);
    }
  `,
  fragmentShader:`
    #include <common>
    uniform sampler2D tDiffuse;
    uniform sampler2D field;
    uniform float time;
    uniform float reflect;
    uniform vec3 sun;
    uniform vec4 rect;
    uniform float mood;
    uniform vec2 refTexel;
    uniform vec3 lightColor;
    uniform float sunEnergy;
    uniform float windiness;
    uniform float lakeKind,winterWeight;
    varying vec4 refUv;
    varying vec3 wpos;
    float hashLake(vec2 p){
      vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
    }
    float shoreStone(vec2 p){
      vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
      return mix(mix(hashLake(i),hashLake(i+vec2(1,0)),f.x),mix(hashLake(i+vec2(0,1)),hashLake(i+1.),f.x),f.y);
    }
    void main(){
      vec2 p=wpos.xz;
      vec2 a=normalize(vec2(.89,.46)),b=normalize(vec2(-.42,.91)),c=normalize(vec2(.4,-.91));
      float gust=.37+.63*smoothstep(.05,.83,.52+.25*sin(dot(p,b)*.105+time*.28)+.23*sin(dot(p,a)*.051-time*.17));
      float phase=dot(p,a)*2.04-time*1.11+.71*sin(dot(p,b)*.26+time*.20);
      float phase2=dot(p,b)*4.17+time*.95+.27*cos(p.x*.19-p.y*.12);
      float phase3=dot(p,c)*9.1-time*1.44+.39*sin(dot(p,a)*1.1);
      float phase4=dot(p,normalize(a+b))*16.8-time*2.17;
      vec2 dd=(a*cos(phase)*.020+b*cos(phase2)*.011+c*cos(phase3)*.004+normalize(a+b)*cos(phase4)*.0017)*gust*windiness;
      vec3 N=normalize(vec3(-dd.x,1.,-dd.y));
      vec3 V=normalize(cameraPosition-wpos);
      float grazing=clamp(dot(N,V),0.,1.);
      float f=.021+.979*pow(1.-grazing,5.);
      vec2 uv=(p-rect.xy)/rect.zw;
      vec2 sampleField=texture2D(field,uv).rg;
      float depth=sampleField.r;
      float edge=(sampleField.g-.5)*5.5;
      float edgeWidth=.43+clamp(length(fwidth(p))*.52,0.,.57);
      float shore=1.-smoothstep(.008,.20,depth);
      float detail=shoreStone(p*5.6)*.63+shoreStone(p*16.3)*.37;
      float detailWeight=1.-smoothstep(.11,.67,length(fwidth(p)));
      vec3 nearColor=mix(vec3(.153,.143,.110),vec3(.30,.265,.165),detail*detailWeight+.38*(1.-detailWeight));
      vec3 poolColor=mix(vec3(.020,.150,.131),vec3(.035,.218,.161),lakeKind);
      vec3 bottom=mix(nearColor,poolColor,smoothstep(.018,.42,depth));
      bottom=mix(bottom,vec3(.009,.070,.092),smoothstep(.28,1.,depth));
      float sparkle=.77+.23*pow(.5+.5*sin(phase*.88+sin(phase2*.73))*cos(phase3*.77),2.);
      bottom*=mix(1.,sparkle,.30+.53*shore*detailWeight);
      bottom*=mix(1.,.84,mood);
      float winterEdge=(1.-smoothstep(.03,.20,depth))*(.12+.18*detail)*winterWeight;
      bottom=mix(bottom,mix(vec3(.063,.085,.086),vec3(.026,.089,.119),depth),winterWeight*.70);
      vec3 reflected=mix(vec3(.33,.51,.67),vec3(.77,.57,.35),mood);
      if(reflect>.5){
        vec2 st=refUv.xy/refUv.w;
        vec2 uv2=clamp(st+vec2(dd.x,-dd.y)*.12,vec2(.004),vec2(.996));
        reflected=(texture2D(tDiffuse,uv2).rgb*.64+
          (texture2D(tDiffuse,uv2+refTexel*.65).rgb+texture2D(tDiffuse,uv2-refTexel*.65).rgb)*.18)*.94;
      }
      // Angle-dependent sun glitter. When a ridge hides the sun there is no
      // painted-on bright streak: sunEnergy includes local horizon visibility.
      vec3 sum=V+sun;
      vec3 H=sum*inversesqrt(max(1e-6,dot(sum,sum)));
      float alpha=mix(.018,.047,gust)*windiness;
      alpha+=clamp(length(fwidth(N))*.35,0.,.034);
      float nh=max(0.,dot(H,N));
      float nh2=nh*nh;
      float aa=max(.00008,alpha*alpha);
      float roughDenom=1.+(aa-1.)*nh2;
      float sparkleLobe=min(4.,aa/(roughDenom*roughDenom*3.14159))*.16;
      float incidence=max(0.,dot(N,sun));
      float glitter=sparkleLobe*smoothstep(.001,.13,incidence);
      vec3 transmission=bottom*(.81+.19*min(sunEnergy,1.));
      vec3 tint=mix(transmission,reflected,.10+f*.88);
      tint+=glitter*min(2.2,sunEnergy)*lightColor;
      float dampBand=1.-smoothstep(.03,.73,max(0.,edge));
      tint=mix(tint,tint*.77+nearColor*.09,dampBand*.36);
      tint=mix(tint,mix(tint,vec3(.27,.34,.36),.64),winterEdge);
      gl_FragColor=vec4(tint,smoothstep(-.17,edgeWidth,edge));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
};
export function createLake(THREE,scene,terrain,renderer,readSun,region){
  const profile=region?.outer?region:antorno;
  const CENTER=profile.center,[X0,Z0,X1,Z1]=profile.rect,lakeY=profile.height;
  const outer=naturalShore(profile.outer),inner=naturalShore(profile.inner);
  const {contains:inLake,distance:lakeDistance}=metrics([outer,inner],profile.rect);
  const verts=r=>r.map(([x,z])=>new THREE.Vector2(x-CENTER.x,CENTER.z-z));
  const shape=new THREE.Shape(verts(outer));if(inner.length>2)shape.holes.push(new THREE.Path(verts(inner)));
  const water=new Reflector(new THREE.ShapeGeometry(shape),{textureWidth:480,textureHeight:380,clipBias:.002,multisample:0,shader});
  water.rotation.x=-Math.PI*.5;water.position.set(CENTER.x,lakeY+.055,CENTER.z);
  water.material.transparent=true;water.material.depthWrite=false;
  // The channel for shoreline distance has high enough spatial resolution
  // to soften the edge without a postage-stamp or checker pattern.
  const tx=profile===antorno?256:192,tz=profile===antorno?420:192;
  const a=new Uint8Array(tx*tz*4);
  for(let j=0;j<tz;j++)for(let i=0;i<tx;i++){
    const x=X0+(i+.5)/tx*(X1-X0),z=Z0+(j+.5)/tz*(Z1-Z0);
    const dist=-lakeDistance(x,z);
    const d=Math.max(0,Math.min(1,dist/(profile===antorno?30:16)));
    const k=(j*tx+i)*4;a[k]=Math.round(d*255);a[k+1]=Math.round(Math.max(0,Math.min(1,.5+dist/5.5))*255);a[k+3]=255;
  }
  const field=new THREE.DataTexture(a,tx,tz);field.needsUpdate=true;field.minFilter=field.magFilter=THREE.LinearFilter;
  const u=water.material.uniforms;
  u.lakeKind.value=Number(profile!==antorno);
  u.field.value=field;u.rect.value=new THREE.Vector4(X0,Z0,X1-X0,Z1-Z0);u.sun.value=new THREE.Vector3(-.55,.56,.48).normalize();
  u.refTexel.value=new THREE.Vector2(1/480,1/380);
  u.lightColor.value=new THREE.Color(0xfff2df);
  // Pre-bake a compact radial horizon at lake level. Linear interpolation
  // avoids search work per frame and interpolates the actual sun azimuth.
  const horizon=new Float32Array(96);
  for(let i=0;i<horizon.length;i++){
    const a=i/horizon.length*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a);
    let maxSlope=-.06;
    for(let d=profile===antorno?38:12;d<9600;d=d*1.13+10){
      const y=terrain.height(CENTER.x+dx*d,CENTER.z+dz*d);
      if(Number.isFinite(y))maxSlope=Math.max(maxSlope,(y-lakeY-.25)/d);
    }
    horizon[i]=Math.atan(maxSlope);
  }
  let targetWind=1,targetMood=0;
  let lastMirrorTime=-Infinity;
  scene.add(water);
  const superRender=water.onBeforeRender.bind(water), lastCam=new THREE.Vector3(Infinity,Infinity,Infinity), lastRot=new THREE.Quaternion();
  const projectLake=new THREE.Matrix4();
  // Clip homogeneous shore coordinates before perspective division. One
  // temporary polygon per pass, with storage reused every frame. The rendered
  // lake has an inner island, which can only reduce this conservative bound.
  const ringA=Array.from({length:outer.length*8},()=>new THREE.Vector4());
  const ringB=ringA.map(()=>new THREE.Vector4());
  const planes=[v=>1.002*v.w+v.z,v=>1.006*v.w+v.x,v=>1.006*v.w-v.x,v=>1.006*v.w+v.y,v=>1.006*v.w-v.y];
  function mirrorScissor(camera){
    projectLake.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    let points=outer.length,src=ringA,dst=ringB;
    for(let i=0;i<points;i++)src[i].set(outer[i][0],water.position.y,outer[i][1],1).applyMatrix4(projectLake);
    for(const plane of planes){
      let k=0,a=src[points-1],da=plane(a);
      for(let i=0;i<points;i++){
        const b=src[i],db=plane(b);
        if((da>=0)!==(db>=0))dst[k++].copy(a).lerp(b,da/(da-db));
        if(db>=0)dst[k++].copy(b);
        a=b;da=db;
      }
      if(!k)return false;
      const swap=src;src=dst;dst=swap;points=k;
    }
    let minX=1,minY=1,maxX=-1,maxY=-1;
    for(let i=0;i<points;i++){
      const v=src[i],x=-v.x/v.w,y=v.y/v.w; // Reflection reverses screen X.
      minX=Math.min(minX,x);maxX=Math.max(maxX,x);
      minY=Math.min(minY,y);maxY=Math.max(maxY,y);
    }
    const target=water.getRenderTarget();
    const x0=Math.max(0,Math.min(width-1,Math.floor((minX*.5+.5)*width)-18));
    const y0=Math.max(0,Math.min(height-1,Math.floor((minY*.5+.5)*height)-18));
    const x1=Math.min(width,Math.max(x0+1,Math.ceil((maxX*.5+.5)*width)+18));
    const y1=Math.min(height,Math.max(y0+1,Math.ceil((maxY*.5+.5)*height)+18));
    target.scissor.set(x0,y0,x1-x0,y1-y0);target.scissorTest=(x1-x0)*(y1-y0)<width*height*.98;
    return true;
  }
  let enabled=true,ultra=false,frame=0,lastFrame=-1,lastFov=-1,lastAspect=-1,width=480,height=380;
  water.onBeforeRender=(r,s,c,...args)=>{
    if(!enabled||!water.visible)return;
    // Keep the planar image and view matrix in sync while walking or turning.
    // A still camera need not run a second scene pass at the display refresh rate.
    const moved=c.position.distanceToSquared(lastCam)>1e-8||1-Math.abs(c.quaternion.dot(lastRot))>1e-9||Math.abs(c.fov-lastFov)>.001||c.aspect!==lastAspect;
    if(lastFrame>=0&&lastFrame===frame)return;
    if(lastFrame>=0&&!moved&&u.time.value-lastMirrorTime<.10)return;
    if(!mirrorScissor(c))return;
    lastFrame=frame;lastMirrorTime=u.time.value;lastFov=c.fov;lastAspect=c.aspect;lastCam.copy(c.position);lastRot.copy(c.quaternion);
    superRender(r,s,c,...args);
  };
  terrain.isWater=inLake;terrain.waterLevel=(x,z)=>inLake(x,z)?lakeY:null;
  // Choose a dry, gently graded shoreline point from an arc along the NW bank.
  let p=profile.start||{x:-2683,z:2992},rank=1e6;
  if(!profile.start)for(let x=-2727;x<=-2648;x+=3)for(let z=2978;z<=3059;z+=3){
    const d=lakeDistance(x,z);if(d<5||d>22)continue;
    const y=terrain.height(x,z);
    if(y<lakeY+.18||y>lakeY+8)continue;
    const slope=Math.max(Math.abs(terrain.height(x+2,z)-terrain.height(x-2,z)),Math.abs(terrain.height(x,z+2)-terrain.height(x,z-2)))/4;
    const score=slope*23+Math.abs(d-10)*.12+Math.abs(z-3014)*.06+(y-lakeY)*.45;
    if(score<rank){rank=score;p={x,z};}
  }
  return {
    center:CENTER,start:p,contains:inLake,name:profile.name,height:water.position.y,
    mirrorHeight(camera){
      const {x,y,z}=camera.position;
      return enabled&&y>=water.position.y-.005&&Math.hypot(x-CENTER.x,z-CENTER.z)<1600.01
        ?water.position.y:NaN;
    },
    update(t,camera,binocular=false){
      const pos=camera.position||camera;
      frame++;u.time.value=t;u.winterWeight.value=terrain.winter?.value??0;water.visible=Math.hypot(pos.x-CENTER.x,pos.z-CENTER.z)<1600;
      if(enabled&&water.visible){
        const want=Math.min(renderer.capabilities.maxTextureSize||2048,ultra?(binocular?1152:960):(binocular?768:480));
        if(width!==want){width=want;height=Math.round(width*(binocular?.75:.79));water.getRenderTarget().setSize(width,height);u.refTexel.value.set(1/width,1/height);lastFrame=-1;}
      }
      u.mood.value+=(targetMood-u.mood.value)*.058;
      u.windiness.value+=(targetWind-u.windiness.value)*.058;
      const sun=readSun?.();
      if(sun?.target){
        const d=u.sun.value.copy(sun.position).sub(sun.target.position).normalize();
        u.lightColor.value.copy(sun.color);
        const h=(Math.atan2(d.z,d.x)/Math.PI*.5+1)%1*horizon.length;
        const j=Math.floor(h),f=h-j;
        const rim=horizon[j]*(1-f)+horizon[(j+1)%horizon.length]*f;
        const clear=Math.max(0,Math.min(1,(Math.asin(d.y)-rim+.011)/.027));
        u.sunEnergy.value=Math.max(0,sun.intensity)*clear*clear*(3-2*clear);
      }
    },
    setQuality(v){enabled=v===true||v==='high'||v==='ultra';ultra=v==='ultra';u.reflect.value=enabled?1:0;lastFrame=-1;},
    setMood(v,instant=false){
      targetMood=v==='sunset'?1:v==='golden'?.75:v==='dawn'?.73:v==='overcast'?.10:0;
      targetWind=(v==='overcast'?1.42:v==='sunset'?.61:v==='golden'||v==='dawn'?.77:1)*(profile===antorno?1:.54);
      if(instant){u.mood.value=targetMood;u.windiness.value=targetWind;}
    }
  };
}
