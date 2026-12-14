/*
 * Dolomiti | Vegetation, meadow mosaics and exposed scree.
 * All geometry, needle/grass coverage masks and mineral textures are generated
 * here. There are no network assets, photo billboards or per-plant scene nodes.
 * Ground cells use signed world coordinates as seeds: an out-and-back hike
 * revisits identical plants, irrespective of quality level or walking speed.
 */
const TAU = 2 * Math.PI;
const { sin, cos, floor, abs, max, min, hypot } = Math;
const sat = a => max(0, min(1,a));
const mix = (a,b,t) => a+(b-a)*t;
const smooth = (a,b,x) => { const t=sat((x-a)/(b-a)); return t*t*(3-2*t); };
function hash(x,z,seed=0) {
  let h=Math.imul(x,0x1f1f1f1f)^Math.imul(z,0x671770e3)^seed;
  h=Math.imul(h^(h>>>16),0x7feb352d);
  h=Math.imul(h^(h>>>15),0x846ca68b);
  return (h^(h>>>16))>>>0;
}
function rng(seed) {
  let a = seed>>>0;
  return () => {
    a = (a+0x6D2B79F5)|0;
    let t = Math.imul(a^(a>>>15),1|a);
    t ^= t + Math.imul(t^(t>>>7),61|t);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}
function noise(x,z,seed=7) {
  const i=floor(x), j=floor(z), u=smooth(0,1,x-i), v=smooth(0,1,z-j);
  return mix(mix(hash(i,j,seed), hash(i+1,j,seed),u),
             mix(hash(i,j+1,seed), hash(i+1,j+1,seed),u),v)/4294967296;
}
const plus=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const blend=(a,b,s)=>[mix(a[0],b[0],s),mix(a[1],b[1],s),mix(a[2],b[2],s)];
const norm=a=>mul(a,1/(hypot(...a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const polar=(a,w,y=0)=>[w*cos(a),y,w*sin(a)];
const UP=[0,1,0], WHITE=[1,1,1], ZERO=[0,0,0];
const grey=v=>[v,v,v];

function masks(T) {
  // Fine silhouette coverage at middle distances. Assets are painted once at
  // load in a detached canvas; near stems, flowers and trunks are full geometry.
  const make=(w,h)=>{
    const el=typeof document!=='undefined'?document.createElement('canvas'):
      typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(w,h):null;
    if (!el) return null; // allow deterministic headless placement tests
    el.width=w;el.height=h;return el.getContext('2d');
  };
  const asTexture=(ctx)=>{
    if(!ctx)return null;
    const map=new T.CanvasTexture(ctx.canvas);
    map.anisotropy=2;map.colorSpace=T.NoColorSpace;return map;
  };
  const r=rng(8213), value=c=>'rgb('+c+','+c+','+c+')';
  const lawn=make(320,192), sprig=make(300,320), tree=make(400,768);
  if (lawn) {
    // Fine fescue, folded oat grass and a handful of dried seedheads.
    const c=lawn;
    for(let i=0;i<163;i++) {
      const root=160+(r()-.5)*302, end=max(4,min(316,root+18+(r()-.5)*111));
      const y=184-(.18+r()**1.4*.81)*(176-.24*abs(end-160));
      const bend=146+(y-177)*.59, w=.67+r()*1.8;
      const shade=152+r()*101;
      const g=c.createLinearGradient(0,192,0,y);
      g.addColorStop(0,value(105));g.addColorStop(.35,value(shade*.88));g.addColorStop(1,value(shade));
      c.fillStyle=g;c.beginPath();c.moveTo(root-w,193);
      c.quadraticCurveTo(root-w+(end-root)*.20,bend,end,y);
      c.quadraticCurveTo(root+w+(end-root)*.26,bend,root+w,193);
      c.fill();
      if(r()<.09 && y>22){
        c.fillStyle='#ffe7af';
        for(let j=0;j<6;j++){
          c.beginPath();c.ellipse(end+(j%2?2:-2),y-j*2.9,1.25,3.3,j%2?.45:-.45,0,TAU);c.fill();
        }
      }
    }
  }
  if(sprig) {
    const c=sprig;
    const twig=(x,y,angle,length,base)=>{
      const dx=sin(angle),dy=-cos(angle), n=max(4,floor(length*.46));
      c.strokeStyle=value(base*.55);c.lineWidth=2+r()*2.2;
      c.beginPath();c.moveTo(x,y);c.lineTo(x+dx*length,y+dy*length);c.stroke();
      for(let k=0;k<n;k++){
        const u=r(), w=length*u, s=r()<.5?1:-1;
        const a=angle+s*(.25+r()*.96), l=(5+r()*16)*(1-u*.65);
        const bx=x+dx*w, by=y+dy*w;
        c.fillStyle=value(min(250,base*(.72+r()*.72)));
        c.beginPath();c.moveTo(bx-dy*2.1,by+dx*2.1);
        c.lineTo(bx+sin(a)*l,by-cos(a)*l);
        c.lineTo(bx+dy*2.1,by-dx*2.1);c.fill();
      }
    };
    for(let i=0;i<25;i++){
      const t=i/25, x=150+sin(6*t)*5, y=307-270*t;
      for(let j=-1;j<2;j+=2){
        const a=j*(.5+r()*.95), l=(66+r()*58)*(1-t*.75);
        twig(x,y,a,l,117+r()*60+t*35);
        for(let k=0;k<4;k++){
          const p=(.16+r()*.79)*l;
          twig(x+sin(a)*p,y-cos(a)*p,a*(.22+r()*.86),l*(.12+r()*.32),128+r()*85);
        }
      }
    }
    twig(150,68,.02,58,210);
    // A narrow bark sample, referenced only by the trunk vertices.
    c.fillStyle='#eee8db'; c.fillRect(0,0,10,320);
  }
  if(tree && sprig) {
    const c=tree;
    c.fillStyle='#78634a';c.beginPath();c.moveTo(191,768);
    c.lineTo(204,7);c.lineTo(209,768);c.fill();
    // A single distant tree is a projection of many independently lit whorls.
    const needleTones=Array.from({length:6},(_,i)=>{
      const ctx=make(300,320);
      ctx.drawImage(sprig.canvas,11,0,289,320,0,0,300,320);
      ctx.globalCompositeOperation='source-atop';
      ctx.fillStyle='rgba(0,0,0,'+(.39-i*.078)+')';
      ctx.fillRect(0,0,300,320);
      return ctx.canvas;
    });
    for(let i=0;i<39;i++){
      const t=i/39, y=666-640*t, w=(138+27*sin(t*4.5))*Math.pow(1-t,.76)+10;
      for(let j=0;j<9;j++){
        const a=TAU*(j/9+.21*r());
        const dx=w*(.53+r()*.66)*cos(a);
        const dy=w*(.09+r()*.35+sin(a)*.27)-(6+22*t);
        const len=hypot(dx,dy), angle=Math.atan2(dx,-dy);
        const needles=needleTones[floor(4.93*r()+t)];
        c.save();c.translate(200+r()*11-5,y+r()*17);c.rotate(angle);
        const h=.34*len+7+r()*14;
        c.drawImage(needles,-h*.5,-len,h,len+4);c.restore();
      }
    }
    c.drawImage(sprig.canvas,11,0,289,320,190,2,24,58);
  }

  const N=256, data=new Uint8Array(N*N*4);
  for(let x=0;x<N;x++) for(let z=0;z<N;z++){
    const u=x/N, v=z/N;
    const grain=noise(u*38,v*38,812), vein=noise(u*7,v*12,61);
    const strata=sin((v+vein*.26+u*.34+grain*.022)*55);
    const p=4*(z*N+x), moss=smooth(.67,.94,noise(u*6,v*5,744)+(.5-grain)*.14);
    const b=201+28*(vein-.5)+35*(grain-.5)+43*(r()-.5)
       +19*max(0,strata-.55)-moss*57-(r()<.028?47*r():0);
    data[p]=min(255,b+4);data[p+1]=min(255,b+moss*6);data[p+2]=min(255,b-4-moss*16);data[p+3]=255;
  }
  const stone=new T.DataTexture(data,N,N,T.RGBAFormat);
  stone.colorSpace=T.SRGBColorSpace;stone.wrapS=stone.wrapT=T.RepeatWrapping;
  stone.magFilter=T.LinearFilter;stone.minFilter=T.LinearMipmapLinearFilter;
  stone.generateMipmaps=true;stone.anisotropy=4;stone.needsUpdate=true;
  return {lawn:asTexture(lawn),sprig:asTexture(sprig),tree:asTexture(tree),stone};
}

// Indexed geometry writer. Vegetation normals are bent up and out: a needle
// cluster represents many leaves, not a single planar mirror facing the viewer.
function geometry(T) {
  const v=[],n=[],c=[],uv=[],flex=[],idx=[];
  const put=(p,N,C,U,V,w)=>{
    v.push(...p);n.push(...N);c.push(...C);uv.push(U,V);flex.push(w);
    return flex.length-1;
  };
  function tri(a,b,d,A,B,D,N=UP,f=0) {
    const i=put(a,N,A,0,0,f);put(b,N,B,1,0,f);put(d,N,D,.5,1,f);idx.push(i,i+1,i+2);
  }
  function plane(root,tip,rad1,rad2,A,B,N,wind=0,lo=0,hi=1){
    const i=put(sub(root,rad1),N,A,lo,0,0);
    put(plus(root,rad1),N,A,hi,0,0);
    put(plus(tip,rad2),N,B,hi,1,wind);put(sub(tip,rad2),N,B,lo,1,wind);
    idx.push(i,i+1,i+2,i,i+2,i+3);
  }
  function rod(root,end,r1,r2,C,sides=5,uvX=0){
    const dir=norm(sub(end,root));
    const w=norm(cross(dir,abs(dir[1])>.95?[1,0,0]:UP)), h=cross(dir,w);
    let start;
    for(let k=0;k<=sides;k++){
      const a=k*TAU/sides, N=plus(mul(w,cos(a)),mul(h,sin(a)));
      const i=put(plus(root,mul(N,r1)),N,mul(C,.58),uvX,.1,0);
      put(plus(end,mul(N,r2)),N,C,uvX,.86,0);
      if(k)idx.push(start,start+1,i,start+1,i+1,i);start=i;
    }
  }
  const finish=()=>{
    const g=new T.BufferGeometry();
    for(const [name,a,s] of [['position',v,3],['normal',n,3],['color',c,3],['uv',uv,2],['sway',flex,1]]){
      g.setAttribute(name,new T.Float32BufferAttribute(a,s));
    }
    g.setIndex(idx);g.computeBoundingSphere();return g;
  };
  return {put,idx,tri,plane,rod,finish};
}

function blades(T) {
  const m=geometry(T),r=rng(319);
  for(let i=0;i<11;i++){
    const a=r()*TAU, h=.45+r()*.68, spread=.11+r()*.63;
    const foot=polar(a,r()*.21,-.11), dx=polar(a,spread);
    const mid=plus(plus(foot,mul(dx,.27)),[0,h*.62,0]);
    const tip=plus(plus(foot,dx),[0,h*(1-spread*.27),0]);
    const rad=polar(a+1.57+r()*1.2-.6,.018+r()*.018);
    const N=norm(polar(a,.45,.78)), tone=.62+r()*.51;
    const root=grey(.18*tone), body=grey(.82*tone), top=mul([1.2,1.06,.86],tone);
    const j=m.put(sub(foot,rad),N,root,0,0,0);
    m.put(plus(foot,rad),N,root,1,0,0);
    m.put(plus(mid,mul(rad,.67)),N,body,1,.54,.016);
    m.put(sub(mid,mul(rad,.67)),N,body,0,.54,.016);
    m.put(tip,N,top,.5,1,.09);
    m.idx.push(j,j+1,j+2,j,j+2,j+3,j+3,j+2,j+4);
  }
  return m.finish();
}
function carpet(T){
  const m=geometry(T);
  for(let i=0;i<3;i++){
    const a=i*TAU/3;
    const rad=polar(a+1.57,.57), root=polar(a,.066,-.155);
    m.plane(root,polar(a,.17,i===1?1.21:.89),rad,rad,
      grey(.9),grey(1.42),norm(polar(a,.28,.95)),.058);
  }
  return m.finish();
}
function flowers(T,type) {
  const m=geometry(T),r=rng(510+type),leaf=[.097,.168,.031];
  const petal=[[.99,.93,.84],[1,.59,.036],[.24,.18,.92]][type];
  for(let i=0;i<(type===2?2:3);i++){
    const a=i*2.4, foot=polar(a,.22,-.1), end=polar(a,.26+r()*.27,.59+r()*.53);
    m.rod(foot,end,.013,.0065,leaf,3);
    for(let k=0;k<4;k++){
      const base=blend(foot,end,.16+k*.095), b=a+k*2.4,w=polar(b+1.57,.054);
      m.tri(sub(base,w),plus(base,w),plus(base,polar(b,.24,.21)),leaf,leaf,mul(leaf,1.54),norm(polar(b,.4,.92)));
    }
    const count=type===0?10:type===1?8:5;
    for(let k=0;k<count;k++){
      const ang=TAU*k/count, ha=(type===2?.21:.035)+r()*.026;
      const q=plus(end,polar(ang,type===2?.089:.14,ha)), w=polar(ang+1.57,type===2?.052:.039);
      m.tri(end,plus(q,w),sub(q,w),mul(petal,.53),petal,mul(petal,.92),norm(polar(ang,-.4,.9)),.012);
      if(type!==2) m.tri(plus(q,w),sub(q,w),plus(q,polar(ang,.031,.012)),petal,petal,WHITE,UP,.012);
    }
    const heart=type===2?[.42,.44,.88]:[.95,.43,.021];
    for(let k=0;k<6;k++)m.tri(plus(end,[0,.049,0]),plus(end,polar(k*TAU/6,.049,.013)),
       plus(end,polar((k+1)*TAU/6,.049,.013)),heart,heart,heart);
  }
  return m.finish();
}
function fragment(T,seed,big){
  const m=geometry(T),r=rng(seed), count=big?9:6;
  const rings=[], rim=[];
  for(let i=0;i<count;i++)rim.push([TAU*(i+.45*r())/count,.43+r()*.18]);
  for(let j=0;j<(big?4:2);j++){
    const pts=[];
    for(let i=0;i<count;i++){
      const [a,w]=rim[i], k=big?[.76,1,.85,.5][j]:[1,.72][j];
      const h=(big?[-.34,-.035,.24,.41][j]:[-.24,.26][j])+(r()-.5)*.169;
      pts.push(plus(polar(a+(r()-.5)*.11,w*k*(.77+.35*r()),h),[h*.21,0,-h*.09]));
    }
    rings.push(pts);
  }
  function facet(a,b,c){
    let N=norm(cross(sub(b,a),sub(c,a)));
    const center=mul(plus(plus(a,b),c),1/3);
    if(center[0]*N[0]+center[1]*N[1]+center[2]*N[2]<0){N=mul(N,-1);[b,c]=[c,b];}
    const shade=.82+r()*.24;
    for(const p of [a,b,c]){
      const ao=shade*mix(.43,1.09,smooth(-.21,.33,p[1]));
      m.idx.push(m.put(p,norm(blend(N,norm(p),big?.28:.12)),grey(ao),
        .52+p[0]+.41*p[1]+.24*p[2],.51+p[2]-.64*p[1]-.17*p[0],0));
    }
  }
  for(let i=0;i<count;i++){
    const j=(i+1)%count;
    facet([.08,big?.43:.32,-.058],rings.at(-1)[i],rings.at(-1)[j]);
    facet([0,-.38,0],rings[0][i],rings[0][j]);
    for(let k=1;k<rings.length;k++){
      const b=rings[k-1],t=rings[k];facet(b[i],t[i],t[j]);facet(t[j],b[j],b[i]);
    }
  }
  return m.finish();
}

function crown(T,bush=false) {
  const m=geometry(T), r=rng(bush?92:55);
  const bark=[.205,.124,.059];
  // A separate trunk, radial woody limbs and two twisted sprays per branch
  // keep the outline volumetric when looking up or walking between the trees.
  if(!bush) m.rod([0,-.082,0],[.004,1,.009],.016,.0016,bark,8,.014);
  const levels=bush?3:16;
  for(let k=0;k<levels;k++){
    const t=k/levels, count=bush?5:(k%3===1?6:5);
    const y=bush?.035:(.122+.856*t);
    for(let j=0;j<count;j++){
      const a=j*TAU/count+k*2.39+r()*.9;
      const length=(bush?.57-.34*t:.206*(1-.856*t))*(.65+r()*.67);
      const root=bush?polar(a,.06,-.11):[.004*t,y+r()*.041,.009*t];
      const rise=bush?.45+t*.42+r()*.29:.012+t*.036-.44*length+r()*.087;
      const tip=plus(root,polar(a,length,rise));
      const elbow=plus(root,polar(a,length*.41,rise*.43-(bush?.013:length*.16)));
      if(!bush&&k<6&&j%2===0) m.rod(root,elbow,.0038,.0012,bark,3,.014);
      const n=norm(polar(a,bush?.39:.47,.92));
      const side=polar(a+1.57,bush?.249:length*.31+.012);
      const up=mul(norm(cross(norm(sub(tip,elbow)),norm(side))),bush?.179:.024+length*.22);
      const foot=blend(root,elbow,bush?.23:.019);
      const body=grey(.48+r()*.27+t*.17), high=mul([1.4,1.4,1.21],.86+r()*.4);
      m.plane(foot,tip,mul(side,.81),side,body,high,n,.006,.039);
      m.plane(foot,tip,plus(mul(side,.19),up),plus(mul(side,-.17),mul(up,.84)),
        body,high,n,.006,.039);
    }
  }
  return m.finish();
}

// Wind-bent European larch for the near lakeshore. Secondary shoots hang from
// each rising limb; the gaps reveal the trunk, sky and water through the crown.
function shorelineLarch(T){
  const m=geometry(T),r=rng(187179),bark=[.265,.16,.074];
  const point=t=>[.031*t*t+.006*sin(t*12),t,.008*sin(t*7.6)];
  const cone=t=>.021*(1-sat(t)*.95)*(1+.55*(1-smooth(-.04,.1,t)));
  const barkSlices=22;
  for(let i=0;i<=barkSlices;i++){
    const y=mix(-.085,1,i/barkSlices), trunk=point(y);
    for(let j=0;j<14;j++){
      const a=j*TAU/14+.105*sin(y*4),n=polar(a,1);
      const p=plus(trunk,mul(n,cone(y)*(.86+.24*(hash(j,3)/4294967296)+r()*.08)));
      const u=m.put(p,n,mul(bark,.43+((j*33)%23)/39+.23*r()),.015,.5,0);
      if(i>0){
        const w=u+(j===13?-13:1);
        m.idx.push(u-14,u,w,w,w-14,u-14);
      }
    }
  }
  for(let i=0;i<12;i++){
    const a=r()*TAU;
    m.rod(point(.064),polar(a,.067+r()*.048,-.028),.013,.004,bark,5,.014);
  }
  const spray=(start,tip,a,w,lum)=>{
    const n=norm(polar(a,.51,.76)),side=polar(a+1.57,w),vertical=norm(cross(norm(sub(tip,start)),norm(side)));
    const body=mul([.55,.64,.54],lum), top=mul([1.59,1.51,1.25],lum);
    m.plane(start,tip,mul(side,.81),side,body,top,n,.005,.039);
    const tilt=plus(mul(vertical,w*.76),mul(side,.36));
    m.plane(start,tip,tilt,mul(tilt,.88),body,top,n,.006,.039);
  };
  for(let k=0;k<135;k++){
    const t=.127+.861*(k+r())/135, a=k*2.3999632+r()*.44;
    const start=point(t), length=.293*(1-t**1.31)*(.37+.64*r());
    const rise=(.006+.062*t)+(r()-.59)*length*.49;
    const bend=(r()-.5)*.4;
    function limb(u){
      return plus(start,polar(a+bend*(1-u),length*u,rise*u-length*.103*sin(u*3.14)));
    }
    const mid=limb(.47), tip=limb(1), diameter=.0038*(1-t)+.00037;
    m.rod(start,mid,diameter,diameter*.57,bark,4,.014);
    m.rod(mid,tip,diameter*.57,.00063,mul(bark,.76),3,.014);
    if(k<10&&k%3)continue;
    const plenitude=floor(4+length*31);
    for(let j=0;j<plenitude;j++){
      const u=.23+.7*(j+r())/plenitude, begin=limb(u), direction=a+(j%2?1:-1)*(.42+r()*1.37);
      const reach=(.022+length*.24)*(1-u*.36)*(.63+r()*.74);
      const q=plus(begin,polar(direction,reach,reach*(r()*.88-.28)));
      const lum=.66+.31*u+.31*r();
      const w=reach*(.25+r()*.29);
      spray(begin,q,direction,w,lum);
      if(r()>.31){
        const pendant=plus(q,polar(direction,.005+r()*.017,-(.022+r()*.056)*(1-t*.56)));
        spray(blend(begin,q,.65),pendant,direction,w*.56,lum*.91);
      }
    }
    spray(limb(.67),plus(tip,polar(a,.025,.026)),a,.014+length*.045,1.16);
  }
  return m.finish();
}

function distantTree(T) {
  const m=geometry(T);
  for(let i=0;i<2;i++){
    const rad=polar(i*1.57,.257),N=norm(polar(i*1.57+.76,.27,.95));
    m.plane([0,-.049,0],[0,1,0],rad,rad,grey(.59),grey(1.73),N);
  }
  return m.finish();
}

// The same vertex displacement and alpha cutout run in the shadow pass.
// Dither is restricted to the tree-detail transition so the meadow never
// flashes/noises when walking. Grass and stones shrink only at the outer edge.
function installShader(mat, opt, shared) {
  mat.onBeforeCompile=shader=>{
    shader.uniforms.ecoViewer=shared.eye;
    shader.uniforms.ecoClock=shared.clock;
    shader.uniforms.ecoRanges=opt.ranges;
    shader.vertexShader=`
      uniform vec2 ecoViewer;
      uniform float ecoClock;
      uniform vec4 ecoRanges;
      attribute float sway;
      varying float vEcoMix;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 ecoXZ=instanceMatrix[3].xz;
      float ecoDist=distance(ecoViewer,ecoXZ);
      float ecoEdge=1.-smoothstep(ecoRanges.x,ecoRanges.y,ecoDist);
      vEcoMix=smoothstep(ecoRanges.z,ecoRanges.w,ecoDist);
      ${opt.wave?`
        float ecoGust=sin(dot(ecoXZ,vec2(.42,.31))+ecoClock*1.6)
                   +.44*sin(dot(ecoXZ,vec2(1.96,-.89))+ecoClock*2.43);
        transformed.xz+=vec2(1.,.41)*sway*ecoGust;
      `:''}
      transformed*=ecoEdge;
    `);
    if(opt.upright&&!mat.isMeshDepthMaterial) shader.fragmentShader=shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        #ifdef USE_MAP
          diffuseColor.rgb*=.42+.58/clamp(sampledDiffuseColor.a,.295,1.);
        #endif
      `).replace(
      '#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        #ifdef DOUBLE_SIDED
          normal *= faceDirection;
        #endif
      `);
    if(opt.tree) shader.fragmentShader='varying float vEcoMix;\n'+shader.fragmentShader.replace(
        '#include <alphatest_fragment>',`
          #include <alphatest_fragment>
          float ecoDither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          if(ecoDither${opt.tree==='far'?'>=':'<'}vEcoMix)discard;
        `);
  };
  const id=['eco3',!!opt.wave,!!opt.upright,opt.tree||'-'].join(':');
  mat.customProgramCacheKey=()=>id;
}

// A tile owns packed matrices, not Mesh objects. Only an entering strip of
// cells is evaluated on movement, and each species is a single GPU draw.
function tile() {
  return {records:new Map(),contacts:[]};
}
function add(t,id,x,y,z,angle,sx,sy,sz,color,gx=0,gz=0) {
  let rec=t.records.get(id);
  if(!rec){rec={mat:[],col:[]};t.records.set(id,rec);}
  const c=cos(angle),s=sin(angle), mag=1/Math.sqrt(1+gx*gx+gz*gz);
  // Local X/Z follow the ground plane, Y approximately follows its normal.
  const tx=c*gx+s*gz, tz=-s*gx+c*gz;
  const a=sx/Math.sqrt(1+tx*tx),b=sz/Math.sqrt(1+tz*tz);
  rec.mat.push(c*a,tx*a,s*a,0,-gx*sy*mag,sy*mag,-gz*sy*mag,0,-s*b,tz*b,c*b,0,x,y,z,1);
  rec.col.push(color[0],color[1],color[2]);
}

export function createEcology(T,scene,terrain){
  const group=new T.Group();group.name='Alpine ecology';scene.add(group);
  const art=masks(T), h=(x,z)=>terrain.height(x,z);
  const shared={eye:{value:new T.Vector2()},clock:{value:0}};
  const batches=[], layers=[];
  const bounds=terrain.bounds||{};
  const x0=bounds.minX??-4096,x1=bounds.maxX??4096,z0=bounds.minZ??-4096,z1=bounds.maxZ??4096;
  const inMap=(x,z)=>x>x0+.03&&x<x1-.03&&z>z0+.03&&z<z1-.03;
  const path=(x,z)=>terrain.pathDistance?.(x,z)??1e4;
  const wet=(x,z)=>terrain.isWater?.(x,z)===true;
  let lastX=terrain.start?.x??0,lastZ=terrain.start?.z??0,compact=false,active=false;
  let contactX=Infinity,contactZ=Infinity;
  const exclusion=(terrain.obstacles||[]).map(o=>({
    x:o.x,z:o.z,c:cos(o.yaw||0),s:sin(o.yaw||0),dx:(o.hx||o.r||0)+.5,dz:(o.hz||o.r||0)+.5
  }));
  function built(x,z,margin=.08){
    for(const o of exclusion){
      const dx=x-o.x,dz=z-o.z;
      if(abs(dx)+abs(dz)>2*(o.dx+o.dz+margin))continue;
      if(abs(dx*o.c-dz*o.s)<o.dx+margin&&abs(dx*o.s+dz*o.c)<o.dz+margin)return true;
    }
    return false;
  }
  function viewCorridor(x,z){
    const p=terrain.lakeStart;
    if(!p)return false;
    const dx=x-p.x,dz=z-p.z;
    return dx*dx+dz*dz<20*20&&(dx*dx+dz*dz<5*5||dx*(-2648-p.x)+dz*(3111-p.z)>0);
  }
  function batch(id,g,size,opt={}){
    const o={...opt,ranges:{value:new T.Vector4(1,2,1,2)}};
    const props={map:o.map||null,vertexColors:true,side:o.upright?T.DoubleSide:T.FrontSide,
      alphaTest:o.cutoff??0};
    const mat=o.crag?new T.MeshStandardMaterial({...props,roughness:.95,metalness:0,
      bumpMap:art.stone,bumpScale:.018}):new T.MeshLambertMaterial(props);
    mat.name='Alpine '+id;
    installShader(mat,o,shared);
    const mesh=new T.InstancedMesh(g,mat,size);
    mesh.name=id;mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(size*3),3);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count=0;mesh.frustumCulled=false;mesh.receiveShadow=opt.receive!==false;
    mesh.castShadow=!!o.cast;
    if(o.cast){
      const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:props.map,
        side:T.DoubleSide,alphaTest:props.alphaTest});
      installShader(depth,o,shared);mesh.customDepthMaterial=depth;
    }
    group.add(mesh);
    batches.push({mesh,o,size});
    return id;
  }
  const fineIds=[
    batch('fescue',blades(T),7100,{upright:true,wave:true}),
    batch('shingle',fragment(T,74,false),4300),
    ...['edelweiss','arnica','gentian'].map((id,i)=>batch(id,flowers(T,i),230,{upright:true,wave:true}))
  ];
  const fieldIds=[
    batch('sward',carpet(T),12500,{upright:true,map:art.lawn,cutoff:.22,wave:true}),
    batch('scree',fragment(T,12,false),4700,{map:art.stone})
  ];
  const slopeIds=[
    batch('dolostone',fragment(T,403,true),1900,{map:art.stone,crag:true,cast:true}),
    batch('limestone',fragment(T,819,true),1600,{map:art.stone,crag:true,cast:true}),
    batch('mugo',crown(T,true),1300,{upright:true,map:art.sprig,cutoff:.23,wave:true,cast:true})
  ];
  const forestIds=[
    batch('larix',shorelineLarch(T),4,{upright:true,map:art.sprig,cutoff:.265,cast:true,wave:true}),
    batch('larch',crown(T),870,{upright:true,map:art.sprig,cutoff:.23,tree:'near',cast:true,wave:true}),
    batch('woodland',distantTree(T),28000,{upright:true,map:art.tree,tree:'far',cutoff:.18,receive:false})
  ];
  const yBlend=(y,x,z)=>1-smooth(2320,2575,y+(noise(x*.041,z*.041)-.5)*133);
  const grass=(x,z)=>.62*noise(x*.138,z*.138,17)+.27*noise(x*.47,z*.47,108)+.11*noise(x*1.5,z*1.5,7);
  function straw(x,z,dry,r){
    const hue=sat((noise(x*.09,z*.09,9)-.16)*1.16+.25*r()+.28*dry-.13);
    return mul(blend([.118,.214,.045],[.383,.282,.114],hue),.69+.57*r());
  }
  // Use the same coarse normal per small plot, but ask for the actual walking
  // surface at EVERY root. No interpolated metre-high floating tufts on ridges.
  function plot(x,z){
    const y=h(x,z),a=.46;
    const gx=(h(x+a,z)-h(x-a,z))/(2*a),gz=(h(x,z+a)-h(x,z-a))/(2*a);
    const slope=hypot(gx,gz), cover=yBlend(y,x,z)*(1-smooth(.38,.93,slope));
    return {gx,gz,slope,cover,dist:path(x,z)};
  }
  function meadow(t,bx,bz,s,r,fine) {
    const plotCount=fine?2:4, side=s/plotCount;
    for(let a=0;a<plotCount;a++)for(let b=0;b<plotCount;b++){
      const cx=bx+(a+.5)*side,cz=bz+(b+.5)*side;
      if(!inMap(cx,cz))continue;
      const p=plot(cx,cz);
      if(p.slope>1.38||p.dist<1.69-side*.7072)continue;
      const check=p.dist<2.15+side*.708;
      const n=fine?6:4;
      for(let i=0;i<n*n;i++){
        const x=cx+side*((i%n+r())/n-.5),z=cz+side*((floor(i/n)+r())/n-.5);
        if(!inMap(x,z)||wet(x,z)||(check&&path(x,z)<1.72)||built(x,z)) continue;
        const patch=grass(x,z), cover=p.cover*(.19+.81*smooth(.231,.675,patch)), a=r()*TAU;
        if(r()<cover*(fine?.82:.94)){
          const y=h(x,z),dry=sat((y-1920)/530+.22*p.slope);
          const height=(.071+.105*cover+.151*r())*(1-.27*dry);
          const w=height*(fine?.79+.76*r():2.57+1.16*r());
          const c=straw(x,z,dry,r);
          add(t,fine?'fescue':'sward',x,y,z,a,w,height,w,c,p.gx*.45,p.gz*.45);
          if(fine&&r()<.043&&p.slope<.46&&noise(x*.31,z*.31,264)>.48){
            const k=noise(x*.14,z*.14,71), type=k<.383?'gentian':k<.629?'arnica':'edelweiss';
            const f=min(.29,height*(.85+r()*.43));
            add(t,type,x,y,z,a,f,f,f,grey(.82+r()*.38),p.gx*.29,p.gz*.29);
          }
        }else if(r()<(fine?.37:.254)*(1-cover*.72)){
          const w=fine?.023+.10*r()**1.8:.119+.29*r()**1.98;
          const y=h(x,z),lum=(fine?.29:.51)+r()*(fine?.29:.42);
          add(t,fine?'shingle':'scree',x,y-w*.011,z,a,w,w*(.35+.66*r()),w*(.52+.49*r()),
            mul([1.05,1,.92+r()*.17],lum),p.gx,p.gz);
        }
      }
    }
  }
  function slope(t,bx,bz,s,r){
    const n=12;
    for(let i=0;i<n*n;i++){
      const x=bx+(i%n+r())*s/n,z=bz+(floor(i/n)+r())*s/n;
      if(!inMap(x,z)||wet(x,z))continue;
      const grove=noise(x*.063,z*.063,171)*.61+noise(x*.22,z*.22,72)*.39;
      const scree=smooth(.27,.77,noise(x*.088,z*.088,415));
      const y=h(x,z);
      const green=1-smooth(2110,2425,y+54*(noise(x*.052,z*.052,442)-.5));
      const bush=r()<(.58*green+.021)*smooth(.48,.76,grove)&&y<2385;
      if(!bush&&r()>(.025+.167*scree)*(1-green*.52)) continue;
      const gx=(h(x+.48,z)-h(x-.48,z))/.96,gz=(h(x,z+.48)-h(x,z-.48))/.96;
      const steep=hypot(gx,gz),a=r()*TAU;
      if(steep>1.63)continue;
      if(bush){
        const w=(.57+r()**1.4*1.91)*(.69+.36*green);
        if(steep>.92||path(x,z)<1.76+w*.67||built(x,z,w*.72)||viewCorridor(x,z))continue;
        const l=(.66+.75*r())*(1+.25*noise(x*.3,z*.3,81));
        const c=mul(blend([.045,.103,.038],[.143,.197,.048],r()),l);
        add(t,'mugo',x,y-.042*w,z,a,w,w*(.27+.36*r()),w*(.68+.41*r()),c,gx*.65,gz*.65);
      }else{
        const w=(.32+1.64*r()**2.38)*(.66+.44*scree);
        if(path(x,z)<1.78+w*.63||built(x,z,w*.6)||(w>.72&&viewCorridor(x,z)))continue;
        const rise=w*(.36+.62*r()),depth=w*(.61+.64*r());
        const luminosity=.307+r()*.427;
        const tint=mul([1.045,1.01,.93+r()*.18],luminosity);
        add(t,r()>.5?'dolostone':'limestone',x,y-.031*w,z,a,w,rise,depth,tint,gx,gz);
        if(rise>.78)t.contacts.push({x,y,z,r:min(depth,w)*.404,height:rise*.427});
      }
    }
  }
  function forest(t,bx,bz,s,r){
    const n=11,cx=bx+.5*s,cz=bz+.5*s;
    // Small group along the actual west bank. The tallest of these silhouettes
    // frames the view from the shore without blocking the route or the lake.
    for(const [x,z,trunk,width,rot,tint] of [
      [-2650.02,3015.36,5.94,6.22,1.37,[.375,.363,.069]],
      [-2648.54,3013.25,1.73,2.25,.61,[.121,.205,.058]],
      [-2701.31,3099.67,8.43,7.46,4.66,[.237,.308,.055]]
    ]){
      if(x<bx||x>=bx+s||z<bz||z>=bz+s||wet(x,z)||!inMap(x,z))continue;
      const y=h(x,z);
      if(y<1866||y>1900||built(x,z,2.5)||path(x,z)<4.1)continue;
      add(t,'larix',x,y,z,rot,width,trunk,width,tint);
      t.contacts.push({x,y,z,r:.021*width,height:trunk});
    }
    if(!inMap(cx,cz)||h(cx,cz)>2350)return;
    const nearPath=path(cx,cz)<s*.708+4.19;
    for(let i=0;i<n*n;i++){
      const x=bx+(i%n+.06+.88*r())*s/n,z=bz+(floor(i/n)+.06+.88*r())*s/n;
      if(!inMap(x,z)||wet(x,z))continue;
      const y=h(x,z);
      if(y>2250)continue;
      const altitude=1-smooth(1920,2240,y+(noise(x*.009,z*.009,71)-.5)*132);
      const stand=.66*noise(x*.013,z*.013,98)+.34*noise(x*.041,z*.041,892);
      if(r()>altitude*(.065+.86*smooth(.25,.68,stand)))continue;
      const gx=(h(x+1,z)-h(x-1,z))*.5,gz=(h(x,z+1)-h(x,z-1))*.5;
      if(gx*gx+gz*gz>.79||(nearPath&&path(x,z)<4.15)||built(x,z,3)||viewCorridor(x,z))continue;
      const height=(3.3+11.65*r()**.82)*(.54+altitude*.46)*(.73+.44*stand);
      const width=height*(.82+r()*.61),angle=r()*TAU;
      const warm=noise(x*.031,z*.031,47)+.45*(r()-.5);
      const tint=mul(blend([.055,.114,.044],[.292,.301,.059],smooth(.378,.873,warm)),.73+.57*r());
      add(t,'larch',x,y,z,angle,width,height,width,tint);
      add(t,'woodland',x,y,z,angle,width,height,width,mul(tint,1.18));
      t.contacts.push({x,y,z,r:max(.093,.016*width),height});
    }
  }

  const byName=new Map(batches.map(b=>[b.mesh.name,b]));
  // Different cell sizes per octave: moving 4 m replaces a strip of fine grass,
  // not half a valley's worth of conifers. Visibility radii are shorter than
  // their cache by half a bucket diagonal, so borders cannot reveal a hard cut.
  function layer(ids,s,step,hi,lo,seed,make){
    layers.push({ids,s,step,hi,lo,seed,make,cells:new Map(),cx:NaN,cz:NaN});
  }
  layer(fineIds,4,2,10.5,6.9,1146,(...a)=>meadow(...a,true));
  layer(fieldIds,10,6,31,21,8713,(...a)=>meadow(...a,false));
  layer(slopeIds,24,10,89,62,3425,slope);
  layer(forestIds,72,12,597,389,1849,forest);

  function stream(l,x,z){
    const cx=Math.round(x/l.step)*l.step,cz=Math.round(z/l.step)*l.step;
    if(cx===l.cx&&cz===l.cz)return;
    l.cx=cx;l.cz=cz;
    const reach=compact?l.lo:l.hi, pad=l.step*.715+.24;
    const lim=reach+pad,s=l.s, next=new Map(),sorted=[];
    for(let i=floor((cx-lim)/s);i<=floor((cx+lim)/s);i++)
    for(let j=floor((cz-lim)/s);j<=floor((cz+lim)/s);j++){
      const bx=i*s,bz=j*s;
      const dx=abs(cx-bx-s*.5),dz=abs(cz-bz-s*.5);
      if(max(0,dx-s*.5)**2+max(0,dz-s*.5)**2>lim*lim)continue;
      const key=i*65536+j;
      let t=l.cells.get(key);
      if(!t){
        t=tile();l.make(t,bx,bz,s,rng(hash(i,j,l.seed)));
      }
      t.distance=hypot(dx,dz);
      next.set(key,t);sorted.push(t);
    }
    l.cells=next;sorted.sort((a,b)=>a.distance-b.distance);
    const near=compact?30:47, far=compact?43:63;
    for(const id of l.ids){
      const {mesh,o,size}=byName.get(id);
      const detail=o.tree==='near',distant=o.tree==='far';
      const radius=detail?far+1:id==='larix'?186:reach, edge=detail?far:radius*(distant?.8:.72);
      o.ranges.value.set(edge,radius,near,far);
      const upper=radius+pad,lower=distant?max(0,near-pad):0;
      const arr=mesh.instanceMatrix.array,tints=mesh.instanceColor.array;
      let n=0;
      for(const t of sorted){
        if(t.distance>upper+s*.708)break;
        if(t.distance<lower-s*.708)continue;
        const rec=t.records.get(id);
        if(!rec)continue;
        const {mat,col}=rec;
        const count=mat.length/16;
        if(t.distance+s*.708<upper&&(lower===0||t.distance-s*.708>lower)&&n+count<=size){
          arr.set(mat,n*16);tints.set(col,n*3);n+=count;
          continue;
        }
        for(let j=0;j<count&&n<size;j++){
          const k=j*16,d2=(cx-mat[k+12])**2+(cz-mat[k+14])**2;
          if(d2>upper*upper||d2<lower*lower)continue;
          for(let m=0;m<16;m++)arr[n*16+m]=mat[k+m];
          for(let m=0;m<3;m++)tints[n*3+m]=col[j*3+m];
          n++;
        }
        if(n===size)break;
      }
      mesh.count=n;mesh.visible=n>0;
      if(n){
        for(const att of [mesh.instanceMatrix,mesh.instanceColor]){
          att.clearUpdateRanges();att.addUpdateRange(0,n*att.itemSize);att.needsUpdate=true;
        }
      }
    }
  }
  function update(x,z,dt=0){
    if(!Number.isFinite(x)||!Number.isFinite(z))return;
    lastX=x;lastZ=z;active=true;
    shared.eye.value.set(x,z);
    shared.clock.value=typeof performance!=='undefined'?performance.now()*.001:shared.clock.value+dt;
    for(const l of layers)stream(l,x,z);
    // Hike only needs nearby collision discs. Replacing the array invalidates its
    // cache on fast travel as well as regular walking. No visible tree vanishes
    // into a route building, and a boulder is never a full-map invisible wall.
    if((contactX-x)**2+(contactZ-z)**2>9*9){
      contactX=x;contactZ=z;
      const nearby=[];
      for(const l of layers.slice(2))for(const t of l.cells.values()){
        if(t.distance>42+l.s*.72+l.step)continue;
        for(const o of t.contacts)if((x-o.x)**2+(z-o.z)**2<42*42)nearby.push(o);
      }
      terrain.treeObstacles=nearby;
    }
  }
  function setQuality(q){
    const low=q==='low'||q==='lite'||q===false||q===0;
    if(low===compact)return;
    compact=low;
    for(const l of layers)l.cx=NaN;
    if(active)update(lastX,lastZ);
  }
  function dispose(){
    group.removeFromParent();
    for(const {mesh} of batches){
      mesh.geometry.dispose();mesh.material.dispose();mesh.customDepthMaterial?.dispose();mesh.dispose();
    }
    Object.values(art).forEach(map=>map?.dispose());
    layers.forEach(l=>l.cells.clear());terrain.treeObstacles=[];
  }
  update(lastX,lastZ);
  return {group,update,setQuality,dispose};
}
