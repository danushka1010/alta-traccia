import {Reflector} from './Reflector.js';
import {outer,inner,lakeY,inLake,lakeDistance} from './lake-shore.mjs';
const CENTER={x:-2648,z:3118}, X0=-2722,Z0=2980,X1=-2570,Z1=3255;
const shader={
  name:'DolomiteLake',
  uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null},field:{value:null},time:{value:0},reflect:{value:1},sun:{value:null},mood:{value:0},rect:{value:null}},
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
    varying vec4 refUv;
    varying vec3 wpos;
    void main(){
      vec2 p=wpos.xz;
      vec2 a=normalize(vec2(.89,.46)),b=normalize(vec2(-.42,.91)),c=normalize(vec2(.4,-.91));
      float phase=dot(p,a)*1.96-time*1.13+.42*sin(dot(p,b)*.29+time*.21);
      float phase2=dot(p,b)*4.3+time*.97;
      float phase3=dot(p,c)*8.2-time*1.49;
      vec2 dd=a*cos(phase)*.024+b*cos(phase2)*.015+c*cos(phase3)*.006;
      vec3 N=normalize(vec3(-dd.x,1.,-dd.y));
      vec3 V=normalize(cameraPosition-wpos);
      float grazing=clamp(dot(N,V),0.,1.);
      float f=.045+.955*pow(1.-grazing,5.);
      vec2 uv=(p-rect.xy)/rect.zw;
      float depth=texture2D(field,uv).r;
      vec3 bottom=mix(vec3(.187,.207,.146),vec3(.043,.146,.155),smoothstep(.03,.53,depth));
      bottom=mix(bottom,vec3(.017,.076,.101),smoothstep(.19,1.,depth));
      bottom*=.88+.10*sin(phase+phase2)*sin(phase3)+.04*cos(phase*.3);
      bottom*=mix(1.,.83,mood);
      vec3 reflected=mix(vec3(.31,.52,.71),vec3(.77,.57,.35),mood);
      if(reflect>.5){
        vec2 st=refUv.xy/refUv.w;
        vec2 uv2=clamp(st+vec2(dd.x,-dd.y)*.12,vec2(.005),vec2(.995));
        reflected=texture2D(tDiffuse,uv2).rgb*.90;
      }
      float glint=pow(max(0.,dot(normalize(V+sun),N)),115.);
      vec3 tint=mix(bottom,reflected,.19+f*.78);
      tint+=glint*(.48+.6*mood)*mix(vec3(1.,.93,.79),vec3(1.,.64,.31),mood);
      gl_FragColor=vec4(tint,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
};
export function createLake(THREE,scene,terrain,renderer,readSun){
  const verts=r=>r.map(([x,z])=>new THREE.Vector2(x-CENTER.x,CENTER.z-z));
  const shape=new THREE.Shape(verts(outer));shape.holes.push(new THREE.Path(verts(inner)));
  const water=new Reflector(new THREE.ShapeGeometry(shape),{textureWidth:480,textureHeight:380,clipBias:.002,multisample:0,shader});
  water.rotation.x=-Math.PI*.5;water.position.set(CENTER.x,lakeY+.055,CENTER.z);
  const a=new Uint8Array(144*256*4);
  for(let j=0;j<256;j++)for(let i=0;i<144;i++){
    const x=X0+(i+.5)/144*(X1-X0),z=Z0+(j+.5)/256*(Z1-Z0);
    const d=Math.max(0,Math.min(1,-lakeDistance(x,z)/30));
    const k=(j*144+i)*4;a[k]=Math.round(d*255);a[k+3]=255;
  }
  const field=new THREE.DataTexture(a,144,256);field.needsUpdate=true;field.minFilter=field.magFilter=THREE.LinearFilter;
  const u=water.material.uniforms;
  u.field.value=field;u.rect.value=new THREE.Vector4(X0,Z0,X1-X0,Z1-Z0);u.sun.value=new THREE.Vector3(-.55,.56,.48).normalize();
  scene.add(water);
  const superRender=water.onBeforeRender.bind(water), lastCam=new THREE.Vector3(Infinity,Infinity,Infinity), lastRot=new THREE.Quaternion();
  let enabled=true,frame=0,lastFrame=-1;
  water.onBeforeRender=(r,s,c,...args)=>{
    if(!enabled||!water.visible)return;
    const refresh=lastFrame<0||c.position.distanceToSquared(lastCam)>9||Math.abs(c.quaternion.dot(lastRot))<.9994||frame-lastFrame>2;
    if(!refresh)return;
    lastFrame=frame;lastCam.copy(c.position);lastRot.copy(c.quaternion);superRender(r,s,c,...args);
  };
  terrain.isWater=inLake;terrain.waterLevel=(x,z)=>inLake(x,z)?lakeY:null;
  // Choose a dry, gently graded shoreline point from an arc along the NW bank.
  let p={x:-2683,z:2992},rank=1e6;
  for(let x=-2727;x<=-2648;x+=3)for(let z=2978;z<=3059;z+=3){
    const d=lakeDistance(x,z);if(d<5||d>22)continue;
    const y=terrain.height(x,z);
    if(y<lakeY+.18||y>lakeY+8)continue;
    const slope=Math.max(Math.abs(terrain.height(x+2,z)-terrain.height(x-2,z)),Math.abs(terrain.height(x,z+2)-terrain.height(x,z-2)))/4;
    const score=slope*23+Math.abs(d-10)*.12+Math.abs(z-3014)*.06+(y-lakeY)*.45;
    if(score<rank){rank=score;p={x,z};}
  }
  return {
    center:CENTER,start:p,contains:inLake,
    update(t,camera){
      camera=camera.position||camera;
      frame++;u.time.value=t;water.visible=Math.hypot(camera.x-CENTER.x,camera.z-CENTER.z)<1400;
      const sun=readSun?.();if(sun?.target)u.sun.value.copy(sun.position).sub(sun.target.position).normalize();
    },
    setQuality(v){enabled=Boolean(v);u.reflect.value=enabled?1:0;lastFrame=-1;},
    setMood(v){u.mood.value=v==='golden'?1:v==='overcast'?.12:0;}
  };
}
