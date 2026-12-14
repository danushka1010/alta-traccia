/*
 * Dolomiti | Vegetation, meadow mosaics and exposed scree.
 * All geometry, needle/grass coverage masks and mineral textures are generated
 * here. There are no network assets, photo billboards or per-plant scene nodes.
 * Ground cells use signed world coordinates as seeds: an out-and-back hike
 * revisits identical plants, irrespective of quality level or walking speed.
 */
const TAU = 2 * Math.PI;
const { sin, cos, floor, abs, max, min, hypot, atan2 } = Math;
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
    map.anisotropy=4;map.colorSpace=T.NoColorSpace;return map;
  };
  const r=rng(8213), value=c=>'rgb('+c+','+c+','+c+')';
  const lawn=make(512,300), sprig=make(320,352), tree=make(384,640), spruce=make(384,640), pine=make(384,640);
  if(lawn) {
    // Micro-curves follow blade bundling, not randomized upright rectangles.
    // The painted vanes supplement individually modeled foreground grass.
    const c=lawn,R=rng(33027),W=c.canvas.width,H=c.canvas.height;
    for(let i=0;i<285;i++){
      const root=W*(.025+R()*.95), drift=(R()-.48)*(39+102*R());
      const height=(.22+.72*R()**1.45)*(H-25), tipY=H-height;
      const tipX=max(6,min(W-6,root+drift)),w=.85+R()*.94+R()**3*1.85;
      const cur=tipY+height*(.45+.23*R()), fold=(R()-.5)*.83;
      const lum=160+R()*88, young=R()<.39;
      const base=young?[.73,.88,.70]:[.93,.89,.72];
      const leaf=(k)=>'rgb('+base.map(v=>floor(min(255,v*k))).join(',')+')';
      const g=c.createLinearGradient(root,H-1,tipX,tipY);
      g.addColorStop(0,leaf(101));g.addColorStop(.3,leaf(lum*.79));g.addColorStop(1,leaf(lum*1.12));
      c.fillStyle=g;c.beginPath();c.moveTo(root-w*.76,H+2);
      c.quadraticCurveTo(root+(tipX-root)*(.32+fold*.3),cur,tipX,tipY);
      c.quadraticCurveTo(root+(tipX-root)*(.32+fold*.3)+w*1.67,cur+3,root+w*.76,H+2);
      c.fill();
      if(i%4===0){
        c.strokeStyle='rgba(245,246,211,.16)';c.lineWidth=.58;
        c.beginPath();c.moveTo(root,H);c.quadraticCurveTo(root+.4*drift,cur+3,tipX,tipY+1);c.stroke();
      }
      if(i%13===2&&tipY>20&&height>H*.6){
        c.fillStyle='#eed5a2';
        for(let j=0;j<6;j++){
          const side=j%2?1:-1;c.beginPath();
          c.ellipse(tipX+side*(1.2+R()),tipY-2.85*j,1.+R()*.41,2.1+R()*1.5,side*.46,0,TAU);c.fill();
        }
      }
    }
  }
  if(sprig) {
    const c=sprig;
    c.save();c.scale(320/300,352/320);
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
    // Variegated bark strip: rods use this UV column, not the foliage alpha.
    c.fillStyle='#f0e3d3'; c.fillRect(0,0,10,320);
    for(let k=0;k<520;k++){
      const lit=(10+floor(57*r())).toString();
      c.fillStyle='rgba('+lit+','+lit+','+lit+','+(.15+.5*r())+')';
      const u=r()*9,v=r()*320,w=.14+r()*.9,l=.5+r()**2*26;
      c.fillRect(u,v,w,l);
    }
    c.restore();
  }
  if(tree && sprig) {
    // Crown masks are synthesized from overlapping, individually shaded
    // needles. Three profiles read differently even through binoculars:
    // larch's open irregular branches, spruce's pendants, pine's raised crown.
    const needleTones=Array.from({length:6},(_,i)=>{
      const ctx=make(320,352);
      ctx.drawImage(sprig.canvas,12,0,308,352,0,0,320,352);
      ctx.globalCompositeOperation='source-atop';
      ctx.fillStyle='rgba(0,0,0,'+(.35-i*.07)+')';
      ctx.fillRect(0,0,320,352);
      return ctx.canvas;
    });
    [tree,spruce,pine].forEach((c,species)=>{
      const rr=rng(712+species*987), W=c.canvas.width,H=c.canvas.height;
      const sway=species===2?.10:species===0?.034:-.018;
      const center=t=>W*(.5+t*t*sway+.029*t*sin(t*3.4+species));
      const trunk=c.createLinearGradient(W*.44,0,W*.52,0);
      trunk.addColorStop(0,'#60442e');trunk.addColorStop(1,'#af9070');
      c.fillStyle=trunk;c.beginPath();c.moveTo(center(0)-7,H);
      c.quadraticCurveTo(center(.5)-4,H*.5,center(1),7);
      c.quadraticCurveTo(center(.5)+5,H*.5,center(0)+7,H);c.fill();
      const levels=species===2?34:39;
      for(let i=0;i<levels;i++){
        const t=i/levels, a=species===2?.29:species===0?.12:.065;
        const y=H*(1-a-t*(.982-a)), b=1-t;
        const width=(species===2?(.053+.34*sin(.24+b*2.33)*b**.4):
          species===1?(.07+.345*b**1.12):(.05+.31*b**.66))*W*(.86+.25*rr());
        const n=species===1?8:species===0?7:6;
        for(let j=0;j<n;j++){
          const a=TAU*(j/n+.3*rr())+i*.73;
          const dx=width*(.38+rr()*.85)*cos(a);
          const drop=species===1?width*.32:species===2?-width*.34:-width*.13;
          const dy=drop+width*(.04+.17*rr()+sin(a)*.26)-6;
          const len=hypot(dx,dy), angle=atan2(dx,-dy);
          const needles=needleTones[floor(4.78*rr()+t)];
          c.save();c.translate(center(t)+rr()*10-5,y+rr()*17);c.rotate(angle);
          const span=(species===0?.25:species===1?.49:.38)*len+7+rr()*10;
          c.drawImage(needles,-span*.5,-len,span,len+8);c.restore();
          if(species===1&&j%2&&i<levels*.82){
            // Pendulous secondary spruce shoot, distinct from its main whorl.
            c.save();c.translate(center(t)+dx*.74,y+dy*.74);c.rotate(3.13+.42*cos(a));
            const d=width*(.19+.15*rr());
            c.drawImage(needles,-d*.22,-d,d*.44,d+3);c.restore();
          }
        }
      }
      c.drawImage(needleTones[5],center(.99)-12,2,24,54);
    });
  }

  // Separate rough mineral colour and bump channels. Height reflects bedding
  // planes and pits rather than the surface pigment/lichen on top of them.
  const N=320, data=new Uint8Array(N*N*4), relief=new Uint8Array(N*N*4);
  for(let x=0;x<N;x++) for(let z=0;z<N;z++){
    const u=x/N,v=z/N, p=4*(z*N+x);
    const pebble=noise(u*31,v*25,511), weather=noise(u*7,v*12,61);
    const sand=noise(u*103,v*101,515), grit=r()-.5;
    const bend=noise(u*3,v*4,123)*.17+noise(u*19,v*23,54)*.013;
    const bedding=sin((v+.69*u+bend)*79), fissure=smooth(.95,.995,sin((v+.57*u+weather*.095)*47));
    const lichen=smooth(.61,.88,noise(u*6,v*5,744)+.28*(pebble-.5))*
          smooth(.21,.72,.59*pebble+.41*sand), oxide=smooth(.58,.95,noise(u*7,v*14,903));
    const salt=smooth(.53,.88,powder(pebble,sand))*.83;
    const b=190+29*(weather-.5)+41*(pebble-.5)+23*grit+17*salt+10*bedding+8*sin(u*347.+v*183.)*(1-fissure)
            -fissure*40-lichen*37-(sand<.16?26:0), bh=135+49*(pebble-.5)+39*(sand-.5)+30*grit+18*bedding-fissure*78;
    data[p]=min(255,b+6+oxide*18);data[p+1]=min(255,b+lichen*10);data[p+2]=min(255,b-oxide*27-lichen*23);data[p+3]=255;
    relief[p]=relief[p+1]=relief[p+2]=max(0,min(255,bh));relief[p+3]=255;
  }
  function powder(a,b){return .45*a+.55*b;}
  function makeRock(bytes,colour){
    const tex=new T.DataTexture(bytes,N,N,T.RGBAFormat);
    tex.colorSpace=colour?T.SRGBColorSpace:T.NoColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
    tex.generateMipmaps=true;tex.anisotropy=8;tex.needsUpdate=true;
    return tex;
  }
  const stone=makeRock(data,true),stoneRelief=makeRock(relief,false);
  const loadingAtlas=(ctx,asset)=>{
    const texture=asTexture(ctx);
    if(texture && typeof document!=='undefined' && typeof document.createElementNS==='function'){
      let alive=true;
      texture.addEventListener('dispose',()=>{alive=false;});
      new T.ImageLoader().load(new URL(asset,import.meta.url).href,img=>{
        if(alive){texture.image=img;texture.needsUpdate=true;}
      },undefined,()=>{ /* Keep the alpha-correct offline fallback. */ });
    }
    return texture;
  };
  // Keep trees present while the local atlases load.
  const profiles=make(2048,512), boughs=make(1024,768);
  if(profiles)[tree,spruce,pine,tree].forEach((c,i)=>{
    for(let j=0;j<2;j++)profiles.drawImage(c.canvas,(i*2+j)*256,0,256,512);
  });
  if(boughs&&sprig)for(let i=0;i<3;i++){
    boughs.drawImage(sprig.canvas,0,0,10,352,0,256*i,112,256);
    for(let j=0;j<4;j++)boughs.drawImage(sprig.canvas,12,0,308,352,120+228*j,12+256*i,212,232);
  }
  return {lawn:asTexture(lawn),boughs:loadingAtlas(boughs,'./forest-boughs.webp'),
    wood:loadingAtlas(profiles,'./forest-profiles.webp'),stone,stoneRelief};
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
      const u=uvX?.003+.024*k/sides:0;
      const i=put(plus(root,mul(N,r1)),N,mul(C,.68),u,.06,0);
      put(plus(end,mul(N,r2)),N,C,u,.94,0);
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

function blades(T,form=0) {
  const m=geometry(T),r=rng(319+form*751);
  const length=form===1?.7:form===2?1.28:1;
  const width=form===1?1.42:form===2?.61:1;
  for(let i=0;i<(form===2?8:11);i++){
    const a=r()*TAU, h=length*(.36+r()*.69), spread=.11+(form===1?.98:.61)*r();
    const foot=polar(a,r()*.26,-.13), dx=polar(a,spread);
    const mid=plus(plus(foot,mul(dx,.27)),[0,h*.62,0]);
    const tip=plus(plus(foot,dx),[0,h*(1-spread*.27),0]);
    const rad=polar(a+1.57+r()*1.2-.6,width*(.013+r()*.020));
    const N=norm(polar(a,.45,.78)), tone=.62+r()*.51;
    const dry=(.5+.5*sin(7.11*i+form))**3;
    const body=mul(blend([.72,.88,.89],[1.18,.89,.6],dry),tone);
    const root=mul(body,.23), top=mul(blend([1.04,1.17,.91],[1.51,1.19,.78],dry),tone);
    const rim=polar(a+1.57,.37);
    mid[0]+=rad[0]*sin(i*4.1)*1.4;mid[2]+=rad[2]*sin(i*4.1)*1.4;
    const j=m.put(sub(foot,rad),N,root,0,0,0);
    m.put(plus(foot,rad),N,root,1,0,0);
    m.put(plus(mid,mul(rad,.67)),norm(plus(N,rim)),body,1,.54,.016);
    m.put(sub(mid,mul(rad,.67)),norm(sub(N,rim)),mul(body,.87),0,.54,.016);
    m.put(tip,norm(polar(a,.76,.46)),top,.5,1,.09);
    m.idx.push(j,j+1,j+2,j,j+2,j+3,j+3,j+2,j+4);
    if(form===2&&i<4){
      // Attach alternating spikelets to the flowering stem, not the leaf tip.
      const panicle=plus(tip,polar(a,.063,.255+r()*.15));
      m.plane(mid,panicle,mul(rad,.48),mul(rad,.32),body,mul(top,1.19),N,.086);
      for(let k=0;k<5;k++){
        const u=(k+r()*.55)*.158,base=blend(mid,panicle,.6+.42*u);
        const seed=plus(base,polar(a+(k%2?2:-2),.016+.034*(1-u),.047+r()*.018));
        const tint=mul([1.78,1.52,.97],.61+r()*.43);
        m.tri(base,plus(seed,mul(rad,.93)),plus(seed,[0,.032+.014*r(),0]),body,tint,top,N,.091);
      }
    }
  }
  return m.finish();
}
function tuftFine(T,type=0){
  // Folded living blades. A lifted midrib and oppositely curved rims make
  // each blade catch light from different angles without any sprites.
  const m=geometry(T),r=rng(86519+type*77), count=type===0?7:8;
  for(let j=0;j<count;j++){
    const a=(j*.382+r()*.28)*TAU, L=(.27+r()*.66)*(type===1?1.32:.94);
    const d=(.24+r()*.61)*(type===1?.69:1.12),w=(.010+r()*.018)*(type===1?.61:1.06);
    const base=polar(a,.029+r()*.099,-.08-r()*.024), prof=r();
    const tonic=blend([.78,.99,.69],[1.26,1.18,.84],prof**2);
    let prev=-1;
    for(let k=0;k<4;k++){
      const t=k*.242;
      const leaf=plus(base,polar(a,d*t*t,L*sin(t*2.4)));
      const n=norm(polar(a,-cos(t*2.15)*.66,.66+t*.39));
      const width=w*(.51+.61*sin(t*4.17));
      const l=polar(a+1.57+t*(prof-.52)*1.66,width);
      const c=mul(tonic,mix(.39,1.4,smooth(-.05,.79,t))*(.91+r()*.15));
      const stretch=t*t*.18;
      const i=m.put(sub(leaf,l),n,mul(c,.84),0,t,stretch);
      m.put(plus(leaf,polar(a,.13*width,.49*width)),norm(blend(n,UP,.16)),c,.5,t,stretch);
      m.put(plus(leaf,l),n,mul(c,.93),1,t,stretch);
      if(k)m.idx.push(prev,i,prev+1,prev+1,i,i+1,prev+1,i+1,prev+2,prev+2,i+1,i+2);
      prev=i;
    }
    const tip=plus(base,polar(a,d,L*sin(2.4)));
    const n=norm(polar(a,-.18,.95));
    const ti=m.put(tip,n,mul(tonic,1.36),.5,1,.19);
    m.idx.push(prev,ti,prev+1,prev+1,ti,prev+2);
    if(type===1&&j<3){
      const stem=plus(base,polar(a,d*.06,L*1.56));
      const wp=polar(a+1.57,.0062);
      m.plane(base,stem,wp,mul(wp,.35),grey(.56),[1.21,1.07,.66],n,.13);
      for(let k=0;k<4;k++){
        const bud=blend(stem,base,.06*k);
        m.tri(bud,plus(bud,polar(a+1.5,.028+k*.003,.053)),plus(bud,polar(a-1.51,.015,.09)),
          [.96,.86,.54],[.93,.783,.415],[1.32,1.09,.63],n,.132);
      }
    }
  }
  return m.finish();
}
function carpet(T,far=false){
  const m=geometry(T);
  if(far){
    // Ground-anchored swath aligned with the slope, never faced toward the eye.
    m.plane([0,-.23,0],[.03,1.16,.047],[.5,0,0],[.486,0,0],grey(.92),grey(1.54),UP,.06);
  } else {
    for(let i=0;i<2;i++){
      const a=i*1.60+.041,rad=polar(a+1.57,.755+i*.025);
      m.plane(polar(a,.046,-.164),polar(a,.145+i*.079,1.08+i*.095),
              rad,mul(rad,.96),grey(.97),grey(1.54),norm(polar(a,.21,.97)),.075);
    }
  }
  return m.finish();
}
// Far meadow is a world-fixed strip with a shallow fold, not a camera-facing
// sprite. The tucked roots follow the walking surface at both ends.
function distantSwardStrip(T){
  const m=geometry(T);
  for(const [x,z,h,u] of [[-.50,-.09,.865,0],[-.034,.13,1.06,.47],[.50,-.07,.94,1]]){
    m.put([x,-.52,z],UP,grey(.91),u,0,0);
    m.put([x+.008,h,z+.03],UP,grey(1.28),u,1,0);
  }
  m.idx.push(0,2,3,0,3,1,2,4,5,2,5,3);
  return m.finish();
}
function distantSwardMaterial(T,map,ranges,shared){
  const mat=new T.MeshLambertMaterial({map,alphaTest:.155,vertexColors:true,side:T.DoubleSide});
  mat.name='Distant alpine sward';
  mat.customProgramCacheKey=()=> 'eco7-grounded-sward';
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{swardEye:shared.eye,swardClock:shared.clock,
      swardWind:shared.wind,swardWinter:shared.winter,swardBands:ranges});
    shader.vertexShader=`
      uniform vec4 swardBands;
      uniform vec2 swardEye;
      uniform float swardClock,swardWind,swardWinter;
      attribute vec3 swardPlot;
    `+shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      float faded=dot(vColor.rgb,vec3(.31,.60,.09));
      vColor.rgb=mix(vColor.rgb,faded*vec3(1.22,.97,.58),swardWinter);
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 root=instanceMatrix[3].xz;
      float d=distance(swardEye,root);
      float reach=mix(swardBands.w,swardBands.z,swardPlot.x);
      float edge=smoothstep(swardBands.x,swardBands.y,d)*(1.-smoothstep(.79*reach,reach,d));
      // Stable coverage in the snow: only longer dead seed stems remain.
      float seed=fract(dot(root,vec2(.3273,.7101)));
      float buried=swardWinter*swardPlot.y;
      edge*=(1.-buried*(1.-.50*smoothstep(.82,.98,seed)))
             *smoothstep(0.,.88,swardClock-swardPlot.z);
      float tip=max(0.,position.y);
      if(d<245.){
        float gust=sin(dot(root,vec2(.54,.24))-1.56*swardClock);
        transformed.z+=.017*gust*tip*tip*swardWind*(1.-smoothstep(120.,245.,d));
      }
      transformed.y*=edge*(1.-.21*swardWinter);
      transformed*=step(.001,edge);
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      #ifdef USE_MAP
        // Do not darken the mipmapped seed heads as the leaves merge into
        // one subpixel silhouette. It still obeys the distance-independent mask.
        diffuseColor.rgb*=.67+.33/clamp(sampledDiffuseColor.a,.33,1.);
      #endif
    `).replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      #ifdef DOUBLE_SIDED
        normal*=faceDirection;
      #endif
    `);
  };
  return mat;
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
function fragment(T,seed,big,shape=0){
  const m=geometry(T),r=rng(seed), count=big?9:6;
  const flat=shape===1, split=shape===2;
  const rings=[], rim=[];
  for(let i=0;i<count;i++)rim.push([TAU*(i+.45*r())/count,.43+r()*.18]);
  for(let j=0;j<(big?4:2);j++){
    const pts=[];
    for(let i=0;i<count;i++){
      const [a,w]=rim[i], k=big?[.76,1,.85,.5][j]:[1,.72][j];
      const h=(big?[-.34,-.035,.24,.41][j]:[-.24,.26][j])+(r()-.5)*.169,
        textureRidge=split?abs(cos(a*1.7+.17))*.08:0;
      const chunk=polar(a+(r()-.5)*.13,w*k*(.77+.35*r()),h);
      chunk[1]+=(split?chunk[0]*.27:0)+textureRidge;
      if(flat){chunk[0]*=1.2;chunk[1]*=.54;chunk[2]*=.64;}
      pts.push(plus(chunk,[h*.21,0,-h*.09]));
    }
    rings.push(pts);
  }
  function facet(a,b,c){
    let N=norm(cross(sub(b,a),sub(c,a)));
    const center=mul(plus(plus(a,b),c),1/3);
    if(center[0]*N[0]+center[1]*N[1]+center[2]*N[2]<0){N=mul(N,-1);[b,c]=[c,b];}
    const shade=.82+r()*.24;
    for(const p of [a,b,c]){
      const ao=shade*mix(.59,1.08,smooth(-.14,.33,p[1]));
      m.idx.push(m.put(p,norm(blend(N,norm(p),big?(flat?.085:.17):.12)),grey(ao),
        .52+p[0]+.41*p[1]+.24*p[2],.51+p[2]-.64*p[1]-.17*p[0],0));
    }
  }
  for(let i=0;i<count;i++){
    const j=(i+1)%count;
    facet([.08,flat?.244:big?.43:.32,-.058],rings.at(-1)[i],rings.at(-1)[j]);
    facet([0,flat?-.195:-.38,0],rings[0][i],rings[0][j]);
    for(let k=1;k<rings.length;k++){
      const b=rings[k-1],t=rings[k];facet(b[i],t[i],t[j]);facet(t[j],b[j],b[i]);
    }
  }
  return m.finish();
}


// Species templates retain a real taper, crooks, root flares and living
// branch topology. The cards carry clusters of individual needles, not copies
// of a tree silhouette. Far forest uses orthographic cuts of these same trees.
function conifer(T,species=0,hero=false){
  const m=geometry(T), dwarf=species<0, f=dwarf?2:species;
  const r=rng(0xb9f61+(species+2)*1031+133635*Number(hero));
  const bz=[[.371,.304,.238],[.361,.328,.295],[.357,.297,.240]][f];
  const lean=dwarf?0:f===1?.009:f===2?.059:hero?.058:.027;
  const point=t=>[lean*t*t+.006*sin(t*8+f)*t,t,(.003+lean*.134)*sin(t*7.65)*t];
  const vBark=(u,v)=>[(6+94*u)/1024,1-(f*256+244-232*sat(v))/768];
  const palette = (lum,t) => mul([[.764,.931,1.032],[.918,.978,1.055],[.858,.981,1.106]][f],
    lum*(.981+.036*t));
  function cylinder(A,B,a,b,sides,base,va=0,vb=1){
    const dir=norm(sub(B,A)), right=norm(cross(dir,Math.abs(dir[1])>.95?[1,0,0]:UP));
    const up=cross(dir,right);
    let prev;
    for(let i=0;i<=sides;i++){
      const angle=i*TAU/sides;
      const n=plus(mul(right,cos(angle)),mul(up,sin(angle)));
      const bot=vBark(i/sides,va), top=vBark(i/sides,vb);
      const idx=m.put(plus(A,mul(n,a)),n,mul(base,.79+cos(angle*2)*.095),...bot,0);
      m.put(plus(B,mul(n,b)),n,mul(base,.96+cos(angle*2)*.095),...top,0);
      if(i)m.idx.push(prev,idx,idx+1,prev,idx+1,prev+1);
      prev=idx;
    }
  }
  if(!dwarf){
    const rings=hero?19:6, sides=hero?12:7;
    for(let i=0;i<=rings;i++){
      const y=mix(-.078,1.009,i/rings), center=point(y);
      const radius=(hero?.0218:f===0?.0204:f===1?.0206:.023)*(1-sat(y)**.84*.956);
      const flare=1+.29*(1-smooth(-.035,.174,y));
      for(let j=0;j<=sides;j++){
        const j0=j%sides, a=j0*TAU/sides+.04*sin(6*y);
        const n=norm(polar(a,1,.07+.13*(1-smooth(.015,.18,y))));
        const ridge=.93+.14*hash(j0,19,67)/4294967296+.043*sin(y*23+j0*2.4);
        const [u,v]=vBark(j/sides,(y+.078)/1.087);
        const tone=.86+.215*hash(j0,4,147)/4294967296+.082*sin(y*21+j0);
        const p=m.put(plus(center,polar(a,radius*flare*ridge)),n,mul(bz,tone),u,v,0);
        if(i&&j){
          const prev=p-sides-2;
          m.idx.push(prev,prev+sides+1,p,prev,p,prev+1);
        }
      }
    }
    for(let j=0;j<(hero?8:4);j++){
      const a=j*2.399964 + f*.71+r()*.42;
      const P=polar(a,.049+r()*.042,-.036-r()*.015);
      const Q=polar(a+.14,.031+r()*.018,.015);
      const rootWidth=(hero?.012:.009)*(.72+r()*.56);
      if(hero){
        cylinder(point(.05+r()*.04),Q,rootWidth,.008,5,bz,.04,.25);
        cylinder(Q,P,.008,.0018,4,bz,.25,.57);
      }else cylinder(point(.039),P,rootWidth,.0017,4,bz,.04,.54);
    }
  }
  // Tangent-aligned continuous elbow. Hide the joints inside concentric
  // branch taper instead of stacking cylinders whose corner caps show.
  function bendStem(limb,R,sides){
    for(let ring=0;ring<3;ring++){
      const t=(ring===1?.46:ring*.5), P=limb(t), d=norm(sub(limb(min(1.,t+.03)),limb(max(0.,t-.03))));
      const w=norm(cross(d,UP)), v=cross(d,w), radius=ring===2?.00034:R*(ring===1?.51:1);
      for(let j=0;j<=sides;j++){
        const a=j*TAU/sides, n=plus(mul(w,cos(a)),mul(v,sin(a)));
        const q=m.put(plus(P,mul(n,radius)),n,mul(bz,.83+.14*t+.066*cos(2*a)),
          ...vBark(j/sides,.11+.83*t),0);
        if(ring&&j){
          const p=q-sides-2;
          m.idx.push(p,p+1,q,p,q,q-1);
        }
      }
    }
  }
  // Atlas U<.106 is bark. Remaining cells hold broad, broken-tip,
  // downward and young branchlets respectively in each species row.
  function fan(A,B,width,yaw,tilt,lum,t,k,spread=1){
    const along=norm(sub(B,A)), transverse=polar(yaw+Math.PI*.5,1);
    const vertical=norm(cross(along,transverse));
    const side=norm(plus(mul(transverse,cos(tilt)),mul(vertical,sin(tilt))));
    const planeN=norm(plus(mul(cross(along,side),cos(tilt)>=0?-1:1),UP));
    const outward=norm(polar(yaw,.53,.94));
    const N=norm(plus(planeN,outward));
    const a=width*(.82+.18*spread), b=width*(.73+.27*spread);
    const [lo,hi]=[(120+228*k)/1024,(332+228*k)/1024];
    const floorUv=1-(244+256*f)/768, topUv=1-(12+256*f)/768;
    const low=palette(lum*.78,t), high=palette(lum*1.12,t);
    const start=m.put(sub(A,mul(side,a)),N,low,lo,floorUv,hero?.0018:.001);
    m.put(plus(A,mul(side,a)),N,low,hi,floorUv,hero?.0018:.001);
    m.put(plus(B,mul(side,b)),N,high,hi,topUv,hero?.0084:.0065);
    m.put(sub(B,mul(side,b)),N,high,lo,topUv,hero?.0084:.0065);
    m.idx.push(start,start+1,start+2,start,start+2,start+3);
  }
  if(dwarf){
    // Crag-hugging mugo, radial trunks hidden below dense upturned shoots.
    for(let i=0;i<12;i++){
      const a=i*2.399963+r()*.61;
      const L=(.33+.37*r())*(species===-2?.93:1.);
      const R=polar(a,.035,-.11),M=polar(a+.27,L*.50,.12+.16*r());
      const E=polar(a,L,.44+.43*r()-(species===-2?.13:0));
      if(i%6===0)cylinder(R,M,.021,.009,3,bz,.03,.50);
      const w=.180+.08*r(),k=i%4;
      fan(M,E,w,a,.37+.49*r(),.79+.31*r(),.34,k);
      fan(blend(R,M,.6),E,w*.88,a,-.84+.24*r(),.82+.31*r(),.43,(k+1)%4);
    }
    return m.finish();
  }
  const tiers=hero?20:f===1?14:f===0?13:12;
  const foot=f===0?.176:f===1?.139:.234;
  for(let i=0;i<tiers;i++){
    const t=i/(tiers-1);
    const y0=mix(foot,.943,t)+(hero?.016*sin(i*3.7):0);
    const around=(f===1&&i%2===0?6:5)-(i%3===2?1:0)-(t>.81?1:0);
    for(let j=0;j<around;j++){
      if(hero&&t<.64&&hash(i,j,10)%10<2)continue;
      const a0=i*2.3999645+TAU*j/around+(r()-.5)*.62;
      const y=y0+(r()-.46)*(.027+.026*(1-t));
      const s=point(y);
      const rough=.76+.37*r()-.138*(hash(i,j,727)%9===0);
      const L=(f===0?.266*(1-.91*t**.86):
        f===1?.281*(1-.96*t**1.13):(.064+.206*sin((.12+.78*t)*Math.PI))*(1-.79*t**3.61))*rough;
      const spin=(r()-.52)*(f===1?.3:.58);
      const slope=f===0?(.13+.43*t)*L + (r()-.54)*.036 :
        f===1?(.41*t-.144)*L + (r()-.5)*.021 : (.068+.34*r())*L+.006;
      const limb=u=>plus(s,polar(a0+spin*(1.-u)**2,L*u,
        slope*u-(f===1?.16:f===0?.23:.18)*L*sin(Math.PI*u)));
      const end=limb(1.);
      if(hero || i<.77*tiers&&j%3===1&&i%2===0){
        const rr=(.0027+.0164*L)*(1-.78*y);
        if(hero){
          bendStem(limb,rr,y<.37?6:5);
        }else cylinder(s,limb(f===1?.79:.88),rr,.00048,3,bz,.12,.89);
      }
      // Structure in the branches determines where the lit fans open.
      // Larch forks irregularly, spruce curtains droop, stone-pine ends in
      // dense tufts of 5-needle fascicles rather than horizontal shingles.
      const tone=.74+.292*r()+.11*t;
      if(hero){
        const sprays=4+floor(L*16);
        for(let k=0;k<sprays;k++){
          const u=.26+.71*(k+.46*r())/sprays, Q=limb(u);
          const a=a0+(k%2===0?1:-1)*(.28+r()*1.13);
          const reach=(.026+L*.178)*(1-.39*u)*(.83+.46*r());
          const point=plus(Q,polar(a,reach,(r()-.45)*.031+.005));
          const w=reach*(.39+.14*r());
          fan(Q,point,w,a,.196+(r()-.5)*.51,tone*(.91+.26*r()),t,k%4);
          if(r()>.22){
            const P=plus(point,polar(a+.14,reach*.16,-(.014+r()*.032)*(1-.36*t)));
            fan(blend(Q,point,.32),P,w*.76,a,-1.01+.42*r(),tone*.89,t,(k+2)%4);
          }
          if(i<7&&k%3===0&&j%3===0)cylinder(Q,point,.00116,.00031,3,bz,.32,.59);
        }
        const extent=plus(end,polar(a0,.022,.014+r()*.017));
        const w=.013+.03*L;
        fan(limb(.83),extent,w,a0,.02,tone*1.12,t,3);
        fan(limb(.84),extent,w*.76,a0,1.31,tone,t,1);
      }else if(f===0){
        const Q=plus(end,polar(a0+.15,.016,.009+.012*r()));
        fan(limb(.21),Q,.019+.26*L,a0,.066+r()*.26,tone*.94,t,j%4);
        const b=a0+(j%2?-.23:.29);
        const P=plus(limb(.85),polar(b,.038+.135*L,-(.014+.134*L)));
        fan(limb(.40),P,.019+.26*L,b,-1.05+.35*r(),tone,t,2);
        if(i%4===1&&j%3===1)fan(limb(.23),plus(limb(.61),polar(a0-.87,L*.26,.017)),
          .014+.14*L,a0-.87,.62,tone*.81,t,1);
      }else if(f===1){
        fan(limb(.15),plus(end,polar(a0,.015,.017)),.016+.24*L,a0,-.17+r()*.38,tone,t,0);
        const b=a0+(j%2?-.31:.35);
        const P=plus(limb(.97),polar(b,.018+.074*L,-(.013+.216*L)));
        P[1]=max(.027,P[1]);
        fan(limb(.25),P,.017+.218*L,b,1.18-.42*r(),tone*.88,t,2);
        if(i<.73*tiers&&j%3===0)fan(limb(.34),
          plus(limb(.64),polar(a0-.82,L*.206,-.019-L*.161)),
          .014+.119*L,a0-.82,-1.06,tone*.74,t,2);
      }else{
        const wing=(j%2?1:-1);
        const b=a0+wing*(.43+.53*r());
        const c=a0-wing*(.53+.44*r());
        const Q=plus(end,polar(a0,.013,.019));
        const turn=.24+.36*r();
        fan(limb(.37),Q,.022+.238*L,a0,turn,tone,t,0);
        fan(limb(.62),plus(limb(.84),polar(c,.025+.176*L,.026)),
          .022+.183*L,c,-turn-.45,tone*.97,t,3);
        if(i%3!==2&&j%2===0){
          fan(limb(.33),plus(limb(.62),polar(b,.029+.156*L,.023)),
            .024+.143*L,b,.48,tone*.89,t,1);
        }
      }
    }
  }
  for(let j=0;j<3;j++){
    const a=j*TAU/3+.281;
    const high=plus(point(1.009),polar(a,.003,.001));
    fan(point(.925-(f===1?.014:0)),high,.011+(f===2?.009:0),a,1.,.93,1.,3);
  }
  return m.finish();
}

// Matching branch projections from two directions in each one of the three
// full crowns, plus two dormant larch profiles. Rotated once about real roots.
function coniferDistance(T) {
  const m=geometry(T);
  [[.357,0,0],[0,0,.357]].forEach((axis,i)=>
    m.plane([0,-.08,0],[0,1.047,0],axis,axis,grey(.906),grey(1.096),UP,0,i,i+1));
  return m.finish();
}

// The same vertex displacement and alpha cutout run in the shadow pass.
// Dither is restricted to the tree-detail transition so the meadow never
// flashes/noises when walking. Grass and stones shrink only at the outer edge.
function installShader(mat, opt, shared) {
  mat.onBeforeCompile=shader=>{
    shader.uniforms.ecoViewer=shared.eye;
    shader.uniforms.ecoClock=shared.clock;
    if(opt.grass){
      shader.uniforms.ecoWind=shared.wind;
      shader.uniforms.ecoWinter=shared.winter;
      shader.uniforms.ecoSnowNoise=shared.snow;
    }
    shader.uniforms.ecoRanges=opt.ranges;
    if(opt.tree || opt.woodlet){
      shader.uniforms.ecoWinter=shared.winter||{value:0};
      shader.vertexShader='uniform float ecoWinter;\n'+shader.vertexShader;
      if(!mat.isMeshDepthMaterial){
        shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
          // Per-instance pigment belongs to needles, not the trunk.
          ${opt.tree==='far'?'':"if(uv.x<.107)vColor.rgb=color.rgb;"}
          vColor.rgb*=mix(vec3(1.),vec3(.928,.891,.93),ecoWinter);`);
      }
      if(opt.tree==='far')shader.vertexShader='attribute vec3 profile;\n'+shader.vertexShader.replace(
        '#include <uv_vertex>',`#include <uv_vertex>
        #ifdef USE_MAP
          float dormant=(1.-step(.5,profile.x))*step(.5,ecoWinter);
          vMapUv.x=(vMapUv.x+profile.x*2.+6.*dormant)*.125;
        #endif`);
    }
    shader.vertexShader=`
      uniform vec2 ecoViewer;
      ${opt.grass?'uniform float ecoWind,ecoWinter; uniform sampler2D ecoSnowNoise; varying vec2 vMeadow;':''}
      uniform float ecoClock;
      uniform vec4 ecoRanges;
      attribute float sway;
      varying float vEcoOpacity;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 ecoXZ=instanceMatrix[3].xz;
      float ecoDist=distance(ecoViewer,ecoXZ);
      float ecoEdge=1.-smoothstep(ecoRanges.x,ecoRanges.y,ecoDist);
      vEcoOpacity=1.;
      ${opt.tree==='near'||opt.tree==='far'?`
        // Overlap the silhouettes over metres rather than popping an entire
        // crown at a single threshold. The same seed governs both meshes.
        float treeSeed=fract(dot(ecoXZ,vec2(.03125,.015625)));
        float span=ecoRanges.w-ecoRanges.z;
        float start=ecoRanges.z+span*.21*treeSeed;
        float ecoFar=smoothstep(start,start+span*.79,ecoDist);
      `:''}
      ${opt.tree==='near'||opt.tree==='far'?`
        // The small asymmetry is keyed by the real root, not tile/cache
        // index, and matches through the near model and its projection.
        float topMix=clamp(position.y,0.,1.);
        transformed.xz+=(vec2(treeSeed,fract(treeSeed*4.71))-.5)*(.059*topMix*topMix);
      `:''}
      ${opt.tree==='far'?`
        float rim=mix(ecoRanges.x,ecoRanges.y,.18+.82*profile.y);
        vEcoOpacity=ecoFar*smoothstep(.0,.84,ecoClock-profile.z)*(1.-smoothstep(rim-(ecoRanges.y-ecoRanges.x)*.18,rim,ecoDist));
      `:opt.tree==='near'?'vEcoOpacity=1.-ecoFar;':opt.tree==='hero'?'vEcoOpacity=ecoEdge;':''}
      ${opt.grass?`
        // Blend fixed swaths into the living meadow using hiker distance.
        if(ecoRanges.y>65.)ecoEdge*=smoothstep(.136*ecoRanges.y,.247*ecoRanges.y,ecoDist);
        if(ecoWinter>.001){
          // Use the same broad slope, aspect and snowline as the ground.
          // The tuft's local up vector follows its plot independent of yaw.
          vec3 ecoN=normalize(instanceMatrix[1].xyz);
          float ecoY=instanceMatrix[3].y;
          float ecoLee=.24*ecoN.x-.97*ecoN.z;
          vec3 broad=textureLod(ecoSnowNoise,ecoXZ*(1./32768.),0.).rgb-.50;
          float retention=ecoN.y-.842+.146*smoothstep(1440.,2500.,ecoY)+.078*ecoLee+.032*broad.g;
          float buried=smoothstep(-.066,.066,retention)*smoothstep(1190.,1700.,ecoY+118.*ecoLee+72.*broad.r);
          // Only a handful of long, dry seed tips push through the pack.
          // The mask is fixed at each root, including the depth pass.
          float stalk=smoothstep(.84,.99,fract(dot(ecoXZ,vec2(.3273,.7101))));
          transformed.y*=1.-ecoWinter*(.30+.38*buried);
          ecoEdge*=1.-ecoWinter*buried*(1.-.59*stalk);
        }
        // Resolve the breeze in world space, irrespective of random tuft yaw.
        vec2 p=ecoXZ+(mat3(instanceMatrix)*position).xz;
        float h=max(position.y,0.);
        float gust=.44+.41*sin(dot(p,vec2(.52,.27))-1.66*ecoClock)
                       +.23*sin(dot(p,vec2(1.37,-.55))-3.2*ecoClock);
        float ripple=sin(dot(p,vec2(4.67,2.91))-5.1*ecoClock);
        vec2 wind=vec2(gust,.4*gust+.125*ripple)*ecoWind;
        vec2 along=vec2(dot(wind,normalize(instanceMatrix[0].xz)),dot(wind,normalize(instanceMatrix[2].xz)));
        float bend=.175*h*h/(.72+.44*h);
        transformed.xz+=along*bend*length(instanceMatrix[1].xyz)/length(instanceMatrix[0].xyz);
        transformed.y-=.5*bend*bend*dot(wind,wind);
        vMeadow=vec2(uv.x,min(h,1.));
      `:opt.wave?`
        float ecoGust=sin(dot(ecoXZ,vec2(.42,.31))+ecoClock*1.6)
                   +.44*sin(dot(ecoXZ,vec2(1.96,-.89))+ecoClock*2.43);
        transformed.xz+=vec2(1.,.41)*sway*ecoGust;
      `:''}
      transformed*=${opt.tree?'step(.0005,vEcoOpacity)':'ecoEdge'};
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
    if(opt.grass&&!mat.isMeshDepthMaterial){
      // Three calls RE_Direct after both local and mountain shadow visibility.
      shader.fragmentShader='uniform float ecoWinter; varying vec2 vMeadow;\n'+shader.fragmentShader.replace(
        '#include <lights_lambert_pars_fragment>',`
        #include <lights_lambert_pars_fragment>
        #undef RE_Direct
        #define RE_Direct RE_Meadow
        void RE_Meadow(IncidentLight sun, vec3 point, vec3 n, vec3 eye, vec3 coat,
                       LambertMaterial leaf, inout ReflectedLight light){
          float incidence=dot(n,sun.direction);
          float forward=max(0.,-dot(eye,sun.direction));
          float scatter=forward*forward*forward*forward*smoothstep(.03,.86,vMeadow.y);
          vec3 diffuse=vec3(.09+.9*max(incidence,0.));
          vec3 transmitted=vec3(1.,.91,.56)*(.31*max(-incidence,0.)+.39*scatter);
          light.directDiffuse+=sun.color*BRDF_Lambert(leaf.diffuseColor)*(diffuse+transmitted);
        }`).replace('#include <color_fragment>',`
        #include <color_fragment>
        diffuseColor.rgb*=mix(.73,1.,smoothstep(.0,.53,vMeadow.y));
        float fadedLeaf=dot(diffuseColor.rgb,vec3(.31,.60,.09));
        diffuseColor.rgb=mix(diffuseColor.rgb,fadedLeaf*vec3(1.22,.97,.58),ecoWinter);
        #ifndef USE_MAP
          float xLeaf=abs(2.*vMeadow.x-1.);
          float vein=(1.-smoothstep(.04,.19,xLeaf))*(1.-smoothstep(.16,.62,fwidth(xLeaf)));
          diffuseColor.rgb*=1.+vein*vec3(.23,.18,.10);
        #endif
      `);
    }
    if((opt.tree||opt.woodlet)&&!mat.isMeshDepthMaterial){
      if(opt.tree==='far'){
        shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          float evergreen=step(.5,profile.x);
          vColor.rgb+=evergreen*ecoWinter*max(0.,position.y)*vec3(.074,.091,.111);`);
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          #ifdef USE_MAP
            float timber=smoothstep(.036,.086,sampledDiffuseColor.r-sampledDiffuseColor.g);
            diffuseColor.rgb=mix(diffuseColor.rgb,sampledDiffuseColor.rgb*.63,timber*.86);
          #endif`);
      }else{
        shader.vertexShader='varying float vNeedleFrost;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>',`
          #include <begin_vertex>
          float exposure=.12+.74*smoothstep(.54,1.31,color.g)*smoothstep(.13,.89,normal.y);
          float boughHeight=clamp(position.y,0.,1.);
          vNeedleFrost=ecoWinter*${opt.larch?'.11':'1.'}*step(.107,uv.x)*exposure*(.56+.44*boughHeight);
        `);
        shader.fragmentShader='varying float vNeedleFrost;\n'+shader.fragmentShader.replace(
          '#include <lights_lambert_pars_fragment>',`
          #include <lights_lambert_pars_fragment>
          #undef RE_Direct
          #define RE_Direct RE_Bough
          void RE_Bough(IncidentLight sun, vec3 point, vec3 n, vec3 eye, vec3 coat,
                       LambertMaterial foliage, inout ReflectedLight light){
            float incidence=dot(n,sun.direction);
            float wrap=max(incidence,0.);
            vec3 lobes=vec3(wrap);
            #ifdef USE_MAP
              // Diffuse transmission across lit needle clusters, not trunks.
              float needles=step(.107,vMapUv.x);
              float beam=max(0.,-dot(eye,sun.direction));
              beam*=beam;beam*=beam;
              lobes+=needles*(vec3(.062,.071,.062)+
                vec3(.148,.174,.098)*(beam+.61*max(-incidence,0.)));
            #endif
            light.directDiffuse+=sun.color*BRDF_Lambert(foliage.diffuseColor)*lobes;
          }`).replace('#include <alphatest_fragment>',`
          #include <alphatest_fragment>
          #ifdef USE_MAP
            float powderMask=smoothstep(.52,.80,sampledDiffuseColor.g)*
                         (.31+.69*smoothstep(.25,.84,sampledDiffuseColor.a));
            float needleEnd=smoothstep(.23,.78,fract(vMapUv.y*3.));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.59,.683,.773),
                                 vNeedleFrost*powderMask*(.48+.52*needleEnd));
          #endif`);
      }
    }
    if(opt.larch)shader.fragmentShader='uniform float ecoWinter;\n'+shader.fragmentShader.replace(
      '#include <alphatest_fragment>',`
      #ifdef USE_MAP
        // Larch retains the timber and twig network after dropping needles.
        // Use the same cutout when rendering the tree and its shadows.
        float twig=smoothstep(.056,.126,sampledDiffuseColor.r-sampledDiffuseColor.g);
        if(vMapUv.x>.107)diffuseColor.a*=1.-ecoWinter*(1.-twig);
      #endif
      #include <alphatest_fragment>`);
    if(opt.tree) shader.fragmentShader='varying float vEcoOpacity;\n'+shader.fragmentShader.replace(
        '#include <alphatest_fragment>',`
          #include <alphatest_fragment>
          if(vEcoOpacity<.9999){
            float ecoDither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
            if(${opt.tree==='far'?'1.-ecoDither':'ecoDither'}>=vEcoOpacity)discard;
          }
        `);
  };
  const id=['eco7-wood',!!opt.grass,!!opt.wave,!!opt.upright,opt.tree||'-',!!opt.woodlet,!!opt.larch].join(':');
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
  const shared={eye:{value:new T.Vector2()},clock:{value:0},wind:{value:1}};
  shared.winter=terrain.winter||{value:0};
  shared.snow=terrain.snowNoise||{value:null};
  const blossoms=[];
  let breeze=1;
  function setWeather(name,instant=false){
    breeze=name==='overcast'?1.56:name==='sunset'?.48:name==='golden'?.65:name==='dawn'?.54:1;
    if(instant)shared.wind.value=breeze;
  }
  function animate(time,playerX=lastX,playerZ=lastZ,camera,mirrorY){
    distantSward.pump(time);
    shared.eye.value.set(playerX,playerZ);
    pumpWood(time);
    const dt=max(0,min(.16,time-shared.clock.value));
    shared.wind.value=mix(shared.wind.value,breeze,1-Math.exp(-dt*2.2));
    shared.clock.value=time;
    cullMeadow(camera,mirrorY);
    for(const mesh of blossoms)mesh.visible=mesh.count>0&&shared.winter.value<.52;
  }
  const batches=[], layers=[];
  const scenic=terrain.region?.id==='limides';
  const bounds=scenic?{minX:-2300,maxX:2800,minZ:-3300,maxZ:1950}:terrain.bounds||{};
  const x0=bounds.minX??-4096,x1=bounds.maxX??4096,z0=bounds.minZ??-4096,z1=bounds.maxZ??4096;
  const inMap=(x,z)=>x>x0+.03&&x<x1-.03&&z>z0+.03&&z<z1-.03;
  const path=(x,z)=>terrain.pathDistance?.(x,z)??1e4;
  const wet=(x,z)=>terrain.isWater?.(x,z)===true;
  let lastX=terrain.start?.x??0,lastZ=terrain.start?.z??0,tier=1,active=false;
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
    if(scenic)return dx*dx+dz*dz<13*13&&(.682*dx-.731*dz>0||dx*dx+dz*dz<3.1*3.1);
    return dx*dx+dz*dz<20*20&&(dx*dx+dz*dz<5*5||dx*(-2648-p.x)+dz*(3111-p.z)>0);
  }

  // Cut off-screen instances, never the grass/stones that can cast shadows
  // into view. Preserve stream order and the original transform/tint bytes.
  const meadowFrustum=new T.Frustum(),meadowVP=new T.Matrix4();
  const viewPos=new T.Vector3(Infinity,Infinity,Infinity),viewRot=new T.Quaternion();
  let viewX=0,viewY=0,viewMirror=Infinity,meadowCropped=false,meadowDirty=true;
  function uploadPlants(mesh,n){
    if(n)for(const att of [mesh.instanceMatrix,mesh.instanceColor]){
      att.clearUpdateRanges();att.addUpdateRange(0,n*att.itemSize);att.needsUpdate=true;
    }
  }
  function meadowSource(batch,g){
    if(batch.o.cast||batch.o.tree)return;
    g.computeBoundingBox();
    const {min:a,max:b}=g.boundingBox;
    const {grass,wave}=batch.o;
    let sway=0;
    if(!grass&&wave){
      const weights=g.getAttribute('sway')?.array;
      if(weights)for(const w of weights)sway=max(sway,abs(w)*1.44);
    }
    const hp=max(0,b.y);
    // An upper bound for the vertex shader's bend including the strongest
    // gust. Winter only shortens/degenerates blades inside the same bounds.
    const lean=grass?.175*hp*hp/(.72+.44*hp)*1.91:0;
    batch.clip={radius:Infinity,total:0,dirty:true,
      rx:max(abs(a.x),abs(b.x))+sway,ry:max(abs(a.y),abs(b.y))+.5*lean*lean,
      rz:max(abs(a.z),abs(b.z))+.41*sway,lean,
      mat:new Float32Array(batch.size*16),col:new Float32Array(batch.size*3)};
  }
  function refreshMeadow(clip,mat,col,total){
    clip.total=total;clip.dirty=true;meadowDirty=true;
    if(!total)return;
    const n=total*16;
    clip.mat.set(mat.subarray(0,n));clip.col.set(col.subarray(0,total*3));
    let xx=0,yy=0,zz=0,ratio=0;
    for(let k=0;k<n;k+=16){
      const x=mat[k]*mat[k]+mat[k+1]*mat[k+1]+mat[k+2]*mat[k+2];
      const y=mat[k+4]*mat[k+4]+mat[k+5]*mat[k+5]+mat[k+6]*mat[k+6];
      const z=mat[k+8]*mat[k+8]+mat[k+9]*mat[k+9]+mat[k+10]*mat[k+10];
      xx=max(xx,x);yy=max(yy,y);zz=max(zz,z);
      if(clip.lean&&x>0)ratio=max(ratio,z/x);
    }
    // Triangle inequality for instanced bases (some are sheared to match the
    // slope). These bounds are rebuilt only when a species' source tiles are.
    const r=clip.rx*Math.sqrt(xx)+clip.rz*Math.sqrt(zz)+
      Math.sqrt(yy)*(clip.ry+clip.lean*(1+Math.sqrt(ratio)));
    clip.radius=Number.isFinite(r)?r+.025:Infinity;
  }
  function cullMeadow(camera,mirrorY){
    const p=camera?.projectionMatrix?.elements;
    // The planar mirror flips horizontal screen coordinates. Our live camera
    // is symmetric, perspective and unparented. Leave unfamiliar rigs alone.
    if(!p||!camera.isPerspectiveCamera||camera.isArrayCamera||camera.parent||p[8]||p[9]){
      if(meadowCropped)for(const {mesh,clip:q} of batches)if(q?.total){
        mesh.instanceMatrix.array.set(q.mat.subarray(0,q.total*16));
        mesh.instanceColor.array.set(q.col.subarray(0,q.total*3));
        mesh.count=q.total;mesh.visible=true;uploadPlants(mesh,q.total);q.dirty=true;
      }
      meadowCropped=false;meadowDirty=true;
      return;
    }
    meadowCropped=true;
    const mirror=Number.isFinite(mirrorY), my=mirror?mirrorY:Infinity;
    const moved=viewX!==p[0]||viewY!==p[5]||my!==viewMirror||
      viewPos.distanceToSquared(camera.position)>.25||abs(viewRot.dot(camera.quaternion))<.99955;
    if(moved){
      viewX=p[0];viewY=p[5];viewMirror=my;
      viewPos.copy(camera.position);viewRot.copy(camera.quaternion);
      camera.updateMatrixWorld();
      meadowFrustum.setFromProjectionMatrix(meadowVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    if(!moved&&!meadowDirty)return;
    meadowDirty=false;
    const p0=meadowFrustum.planes[0].normal,p1=meadowFrustum.planes[1].normal;
    const p2=meadowFrustum.planes[2].normal,p3=meadowFrustum.planes[3].normal;
    // Reuse the union for up to 0.5 m translation and <0.061 rad of rotation.
    // Culling uses only side planes: the mirror rebuilds its depth planes.
    function inside(x,y,z,r){
      const t=-r-.52-.061*(abs(x)+abs(y)+abs(z));
      return p0.x*x+p0.y*y+p0.z*z>=t&&p1.x*x+p1.y*y+p1.z*z>=t&&
        p2.x*x+p2.y*y+p2.z*z>=t&&p3.x*x+p3.y*y+p3.z*z>=t;
    }
    const ry=2*(my-viewPos.y);
    for(const {mesh,clip:q} of batches){
      if(!q?.total||(!moved&&!q.dirty))continue;
      q.dirty=false;
      const {mat,col,total,radius}=q,dst=mesh.instanceMatrix.array,tint=mesh.instanceColor.array;
      let n=0;
      for(let i=0;i<total;i++){
        const k=i*16,x=mat[k+12]-viewPos.x,y=mat[k+13]-viewPos.y,z=mat[k+14]-viewPos.z;
        if(!inside(x,y,z,radius)&&!(mirror&&inside(x,ry-y,z,radius)))continue;
        for(let j=0;j<16;j++)dst[n*16+j]=mat[k+j];
        for(let j=0;j<3;j++)tint[n*3+j]=col[i*3+j];
        n++;
      }
      mesh.count=n;mesh.visible=n>0;uploadPlants(mesh,n);
    }
  }
  function batch(id,g,size,opt={}){
    const o={...opt,grass:['fescue','sedge','oatgrass','needlegrass','tall-sedge','sward','hayfield'].includes(id),ranges:{value:new T.Vector4(1,2,1,2)}};
    const props={map:o.map||null,vertexColors:true,side:o.upright?T.DoubleSide:T.FrontSide,
      alphaTest:o.cutoff??0};
    const mat=o.crag?new T.MeshStandardMaterial({...props,roughness:.95,metalness:0,
      bumpMap:art.stoneRelief,bumpScale:.027}):new T.MeshLambertMaterial(props);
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
    if(/^(edelweiss|arnica|gentian|blossom-)/.test(id))blossoms.push(mesh);
    const b={mesh,o,size};
    meadowSource(b,g);batches.push(b);
    return id;
  }
  const fineIds=[
    ...[0,1,2].map((i)=>batch(['fescue','sedge','oatgrass'][i],blades(T,i),4050,{upright:true,wave:true})),

    batch('shingle',fragment(T,74,false,1),2750),
    ...['edelweiss','arnica','gentian'].map((id,i)=>batch(id,flowers(T,i),230,{upright:true,wave:true}))
  ];
  const fieldIds=[
    batch('sward',carpet(T),16300,{upright:true,map:art.lawn,cutoff:.22,wave:true}),
    batch('scree',fragment(T,12,false,2),3950,{map:art.stone})
  ];
  const hayIds=[batch('hayfield',carpet(T,true),12300,
    {upright:true,map:art.lawn,cutoff:.16,wave:true,receive:false})];
  const ultraIds=[
    batch('needlegrass',tuftFine(T,0),1650,{upright:true,wave:true,cast:true}),
    batch('tall-sedge',tuftFine(T,1),1160,{upright:true,wave:true,cast:true}),
    batch('blossom-aster',flowers(T,0),190,{upright:true,wave:true}),
    batch('blossom-gentian',flowers(T,2),168,{upright:true,wave:true})
  ];
  const slopeIds=[
    batch('dolostone',fragment(T,403,true,2),1300,{map:art.stone,crag:true,cast:true}),
    batch('limestone',fragment(T,819,true,1),1300,{map:art.stone,crag:true,cast:true}),
    batch('erratic',fragment(T,113,true),1100,{map:art.stone,crag:true,cast:true}),
    batch('mugo',conifer(T,-1),810,{upright:true,map:art.boughs,cutoff:.24,wave:true,cast:true,woodlet:true}),
    batch('mugo-wind',conifer(T,-2),710,{upright:true,map:art.boughs,cutoff:.24,wave:true,cast:true,woodlet:true})
  ];
  const forestIds=[
    batch('larix',conifer(T,0,true),4,{upright:true,map:art.boughs,cutoff:.217,cast:true,wave:true,tree:'hero',larch:true})
  ];
  const nTree=['larch','spruce','stone-pine'];
  for(let i=0;i<3;i++){
    forestIds.push(batch(nTree[i],conifer(T,i),380,{upright:true,map:art.boughs,cutoff:.225,larch:i===0,
      tree:'near',cast:true,wave:true}));
  }
  // Keep the material in the hierarchy so the game's aerial-light pass sees
  // it even at a treeless spawn. Live sectors reuse it with static buffers.
  batch('woodland',coniferDistance(T),1,{upright:true,map:art.wood,cutoff:.172,tree:'far',receive:false});
  const wood=batches.at(-1);wood.mesh.visible=false;
  const yBlend=(y,x,z)=>1-smooth(2335,2573,y+(noise(x*.035,z*.035)-.5)*110);
  const grass=(x,z)=>.59*noise((x+.07*z)*.122,(z-.16*x)*.13,17)+.29*noise(x*.38,z*.41,108)+.12*noise(x*1.45,z*1.48,7);
  function straw(x,z,dry,r){
    // Cool pockets of new growth, olive sward and bleached seed grasses.
    const patch=noise((x+.56*z)*.58,(z-.42*x)*.33,815);
    const hue=sat(.76*noise(x*.084,z*.092,9)+.32*patch+.22*r()+.33*dry-.34);
    const fresh=blend([.086,.155,.048],[.189,.238,.052],smooth(.08,.6,hue));
    return mul(blend(fresh,[.323,.221,.083],smooth(.55,.96,hue)),.84+.44*r()+.13*patch);
  }
  // Each small plot approximates exposed slope; individual roots are sampled
  // on the actual triangle-walking surface. Never float atop an interpolation.
  function plot(x,z){
    const y=h(x,z),a=.48;
    const gx=(h(x+a,z)-h(x-a,z))/(2*a),gz=(h(x,z+a)-h(x,z-a))/(2*a);
    const slope=hypot(gx,gz);
    const cover=yBlend(y,x,z)*(1-smooth(.38,1.02,slope));
    return {gx,gz,slope,cover,dist:path(x,z)};
  }
  function patchCover(p,x,z){
    // Dry exposed runnels remain bare; recesses and broad, flat benches
    // carry continuous grass. This keeps the pass's rocky character intact.
    const g=grass(x,z), moisture=.43+.57*smooth(.193,.681,g);
    const runnel=noise((x+.67*z)*.047,(z-.37*x)*.15,503);
    return p.cover*moisture*(1-.24*smooth(.63,.965,runnel)*smooth(.17,.73,p.slope));
  }
  // Limestone chips collect near the trail shoulders and the high-water line.
  // Reuse the shingle draw. Independent hash keeps every other instance fixed.
  function grit(t,x,z,p,edge){
    const bank=edge>1.723;
    const q=hash(floor(x*127),floor(z*127),66319),side=smooth(.61,1.51,edge);
    if((q&255)>=(bank?25:2+25*side))return;
    const y=h(x,z);
    if(bank&&(y<1866.04||y>1866.68))return;
    const r=rng(q),w=(.024+r()**1.7*.117)*(.48+.52*side);
    const k=r(),lum=(.25+.34*r())*(bank?.77:1.);
    add(t,'shingle',x,y-.018*w,z,TAU*r(),w,w*(.47+.42*r()),w*(.63+.64*r()),
        mul([1.17-.19*k,.92+.1*k,.72+.41*k],lum),p.gx,p.gz);
  }
  function meadow(t,bx,bz,s,r,fine) {
    const plotCount=fine?2:4, side=s/plotCount;
    for(let a=0;a<plotCount;a++)for(let b=0;b<plotCount;b++){
      const cx=bx+(a+.5)*side,cz=bz+(b+.5)*side;
      if(!inMap(cx,cz))continue;
      const p=plot(cx,cz);
      if(p.slope>1.38||p.dist<1.695-side*.708)continue;
      const check=p.dist<2.44+side*.708;
      const n=fine?6:4;
      for(let i=0;i<n*n;i++){
        const x=cx+side*((i%n+r())/n-.5),z=cz+side*((floor(i/n)+r())/n-.5);
        if(!inMap(x,z)||wet(x,z)||built(x,z))continue;
        const edge=check?path(x,z):9;
        if(edge<1.723){
          if(fine)grit(t,x,z,p,edge);
          continue;
        }
        const cover=patchCover(p,x,z), a=r()*TAU;
        const shoulder=mix(.57,1.,smooth(1.69,2.34,edge));
        if(r()<cover*(fine?.92:1.17)*shoulder){
          const y=h(x,z);
          const dry=sat((y-1915)/552+.23*p.slope+.19*(.5-grass(x,z)));
          const ht=(.062+.141*cover+.131*r())*(1-.26*dry);
          const w=ht*(fine?.76+.94*r():2.74+1.62*r())*mix(.81,1.,shoulder);
          const meadowKind=noise(x*.177,z*.177,147)*.74+r()*.26;
          const choice=meadowKind<.38?'sedge':meadowKind>.68?'oatgrass':'fescue';
          const c=straw(x,z,dry,r);
          add(t,fine?choice:'sward',x,y,z,a,w,ht,w,c,p.gx*.44,p.gz*.44);
          if(fine&&r()<.043&&p.slope<.46&&noise(x*.31,z*.31,264)>.48){
            const k=noise(x*.14,z*.14,71), type=k<.383?'gentian':k<.629?'arnica':'edelweiss';
            const f=min(.277,ht*(.91+r()*.48));
            add(t,type,x,y,z,a,f,f,f,grey(.85+r()*.33),p.gx*.29,p.gz*.29);
          }
        }
        const stoneChance=(fine?.275:.206)*(1-cover*.71)*(1+.17*p.slope);
        if(r()<stoneChance){
          const w=fine?.019+.099*r()**1.85:.091+.261*r()**1.94;
          const y=h(x,z),lum=(fine?.29:.56)+r()*(fine?.24:.36);
          add(t,fine?'shingle':'scree',x,y-w*.01,z,a,w,w*(.39+.61*r()),w*(.51+.37*r()),
            mul([1.065,1,.90+r()*.15],lum),p.gx,p.gz);
        }else if(fine&&abs(x+2646)<100&&abs(z-3115)<165)grit(t,x,z,p,edge);
      }
    }
  }
  // Fixed 2.5 m grid with jitter, slope-corrected and masked off trails.
  function swaths(t,bx,bz,s,r){
    if(h(bx+s*.5,bz+s*.5)>2625)return;
    const nearPath=path(bx+s*.5,bz+s*.5)<s*.71+3.65;
    for(let i=0;i<36;i++){
      const x=bx+(i%6+r())*s/6,z=bz+(floor(i/6)+r())*s/6;
      if(!inMap(x,z)||wet(x,z)||built(x,z,1.28))continue;
      const y=h(x,z),cover=yBlend(y,x,z);
      if(r()>cover*(.46+.64*grass(x,z)))continue;
      const a=r()*TAU,c=cos(a),sn=sin(a),w=.79+.78*r(),dx=w*c,dz=w*sn;
      if((nearPath&&path(x,z)<1.79+w)||wet(x+dx,z+dz)||wet(x-dx,z-dz))continue;
      const hi=h(x+dx,z+dz),lo=h(x-dx,z-dz),grade=(hi-lo)/(2*w);
      if(abs(grade)>.68||abs(hi+lo-2*y)>.202)continue;
      const crossSlope=(h(x-dz,z+dx)-h(x+dz,z-dx))/(2*w);
      if(crossSlope*crossSlope+grade*grade>.56)continue;
      const dry=sat((y-1920)/570+.15*abs(grade));
      const ht=(.255+.193*r())*(1-.23*dry);
      add(t,'hayfield',x,y,z,a,2*w*Math.sqrt(1+grade*grade),ht,w,
        straw(x,z,dry,r),grade*c-crossSlope*sn,grade*sn+crossSlope*c);
    }
  }
  function createDistantSward(){
    // Stable signed sectors hold packed instances; only new strips are built
    // when moving. An exact radial fade is evaluated in one unshadowed draw.
    const S=72,step=32,margin=step*.715+.5,capacity=16384;
    const limit=[476,680,760],fringe=[171,232,281],hay=[82,118,136];
    const geo=distantSwardStrip(T),ranges={value:new T.Vector4()};
    const mat=distantSwardMaterial(T,art.lawn,ranges,shared);
    const mesh=new T.InstancedMesh(geo,mat,capacity);
    const tint=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
    const meta=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
    geo.setAttribute('swardPlot',meta);
    mesh.name='distant-sward';mesh.instanceColor=tint;mesh.count=0;
    for(const a of [mesh.instanceMatrix,tint,meta])a.setUsage(T.DynamicDrawUsage);
    mesh.boundingSphere=new T.Sphere();mesh.castShadow=false;mesh.receiveShadow=false;
    mesh.matrixAutoUpdate=false;mesh.renderOrder=1;group.add(mesh);

    const cache=new Map(),work=[];
    let visible=[],cx=Infinity,cz=Infinity,mode=-1,lo=Infinity,hi=-Infinity;
    let dirty=false,flushAfter=-Infinity;
    const name=mesh.name;
    function make(t,band){
      const n=band?12:6, key=hash(t.i,t.j,band?834751:381903);
      return {t,band,n,r:rng(key),shift:key%(n*n),next:0,count:0,info:[],plot:tile(),lo:Infinity,hi:-Infinity};
    }
    function addPlot(job,k){
      const {t,band,n,r,shift}=job,at=(53*k+shift)%(n*n);
      const x=t.i*S+(at%n+.064+.872*r())*S/n;
      const z=t.j*S+(floor(at/n)+.064+.872*r())*S/n;
      if(!inMap(x,z)||wet(x,z))return;
      const y=h(x,z),cover=yBlend(y,x,z);
      if(cover<.115||r()>cover*(band?.65:.765)*(.40+.61*grass(x,z)))return;
      const ang=r()*TAU,c=cos(ang),sn=sin(ang);
      const w=band?1.59+1.71*r():2.24+3.03*r();
      const rad=w*.63;
      if((t.nearPath&&path(x,z)<1.83+rad)||built(x,z,rad))return;
      const dx=w*.50*c,dz=w*.50*sn,ux=-w*.10*sn,uz=w*.10*c;
      // Determine the strip's grade from its ends and its curved shoulder.
      // Reject unstable roots rather than floating a whole patch over a gully.
      const lx=x-dx-ux,lz=z-dz-uz,rx=x+dx-ux,rz=z+dz-uz;
      const mx=x-1.3*ux,mz=z-1.3*uz,px=x+1.3*ux,pz=z+1.3*uz;
      if(!inMap(lx,lz)||!inMap(rx,rz)||!inMap(px,pz)||
         wet(lx,lz)||wet(rx,rz)||wet(mx,mz)||wet(px,pz))return;
      const yl=h(lx,lz),yr=h(rx,rz),ym=h(mx,mz),yp=h(px,pz);
      const grade=(yr-yl)/w,across=(yp-ym)/(.26*w),slope2=grade*grade+across*across;
      const shelf=(yl+yr)*.5+.10*w*across-y;
      if(slope2>.47||abs(shelf)>.12+w*.035||abs(ym+yp-2*y)>.28)return;
      const flat=min(1,1.07-1.16*slope2);
      if(r()>flat)return;
      const dry=sat((y-1910)/570+.21*Math.sqrt(slope2));
      const ht=(.28+.19*r())*(1-.21*dry);
      const gx=grade*c-across*sn,gz=grade*sn+across*c,uy=1/Math.sqrt(1+slope2);
      const lee=(-.24*gx+.97*gz)*uy;
      // Same slope/aspect rules as the near meadow, evaluated once per root.
      const snow=smooth(-.066,.066,uy-.842+.146*smooth(1440,2500,y)+.078*lee);
      const color=straw(x,z,dry,r);
      const sink=.020+max(0,-shelf)*.45;
      add(job.plot,name,x,y-sink,z,ang,w,ht,w,color,gx,gz);
      job.info.push(band,snow);
      ++job.count;job.lo=min(job.lo,y-.42);job.hi=max(job.hi,y+.7);
    }
    function produce(job,deadline,time){
      const n2=job.n*job.n,quota=job.band?47:23;
      do{
        const stop=min(job.next+6,n2);
        while(job.next<stop&&job.count<quota)addPlot(job,job.next++);
      }while(job.next<n2&&job.count<quota&&performance.now()<deadline);
      if(job.next<n2&&job.count<quota)return false;
      const rec=job.plot.records.get(name);
      job.t.bands[job.band]=rec?{mat:Float32Array.from(rec.mat),col:Float32Array.from(rec.col),
        info:Float32Array.from(job.info),lo:job.lo,hi:job.hi,time}:false;
      dirty=true;return true;
    }
    function groundedLow(m){
      if(m.low!==undefined)return m.low;
      if(!terrain.swardFloor)return m.low=m;
      const v=geo.attributes.position.array,keep=[];
      const n=m.info.length/2;
      for(let k=0;k<n;k++){
        const i=k*16,a=m.mat;
        let ok=true;
        for(let j=0;j<v.length;j+=6){
          const bx=v[j],by=v[j+1],bz=v[j+2];
          const x=a[i+12]+a[i]*bx+a[i+4]*by+a[i+8]*bz;
          const y=a[i+13]+a[i+1]*bx+a[i+5]*by+a[i+9]*bz;
          const z=a[i+14]+a[i+2]*bx+a[i+6]*by+a[i+10]*bz;
          if(y>terrain.swardFloor(x,z,limit[0]+28)+.032){ok=false;break;}
        }
        if(ok)keep.push(k);
      }
      if(keep.length===n)return m.low=m;
      const M=new Float32Array(keep.length*16),C=new Float32Array(keep.length*3),I=new Float32Array(keep.length*2);
      for(let j=0;j<keep.length;j++){
        const k=keep[j];
        M.set(m.mat.subarray(k*16,k*16+16),j*16);
        C.set(m.col.subarray(k*3,k*3+3),j*3);
        I.set(m.info.subarray(k*2,k*2+2),j*2);
      }
      return m.low={...m,mat:M,col:C,info:I};
    }
    function flush(time){
      const a=mesh.instanceMatrix.array,b=tint.array,p=meta.array;
      const r=ranges.value;let count=0;lo=Infinity;hi=-Infinity;
      // Lower-left tile order is stable; data that still overlaps a previous
      // cache window retains its coordinates, color and planting timestamp.
      for(const t of visible)for(let k=0;k<2;k++){
        if(!t.use[k])continue;
        const raw=t.bands[k];
        if(!raw?.mat)continue;
        const m=mode===0?groundedLow(raw):raw;
        const n=m.info.length/2;
        const cut=count+n>capacity;
        const rim=(k?r.z:r.w)+margin,basal=max(0,r.x-margin-1.5);
        const dx=abs((t.i+.5)*S-cx),dz=abs((t.j+.5)*S-cz);
        if(!cut&&(dx+S*.5)**2+(dz+S*.5)**2<=rim*rim&&
           max(0,dx-S*.5)**2+max(0,dz-S*.5)**2>=basal*basal){
          a.set(m.mat,count*16);b.set(m.col,count*3);
          for(let j=0;j<n;j++){
            const q=(count+j)*3;
            p[q]=k;p[q+1]=m.info[j*2+1];p[q+2]=m.time;
          }
          count+=n;lo=min(lo,m.lo);hi=max(hi,m.hi);continue;
        }
        for(let j=0;j<n;j++){
          if(count>=capacity)break;
          const q=j*16;
          // Wide tiles straddling the fading edge can have a large invisible
          // corner. Do not submit its degenerate instance data to the GPU.
          const d2=(m.mat[q+12]-cx)**2+(m.mat[q+14]-cz)**2;
          if(d2>rim*rim||d2<basal*basal)continue;
          if(cut&&((hash(floor(m.mat[q+12]*7),floor(m.mat[q+14]*7),829)&3)===0))continue;
          for(let k=0;k<16;k++)a[count*16+k]=m.mat[q+k];
          for(let k=0;k<3;k++)b[count*3+k]=m.col[j*3+k];
          p[count*3]=k;p[count*3+1]=m.info[j*2+1];p[count*3+2]=m.time;
          ++count;
        }
        lo=min(lo,m.lo);hi=max(hi,m.hi);
      }
      mesh.count=count;mesh.visible=count>0;
      if(count){
        mesh.boundingSphere.center.set(cx,(lo+hi)*.5,cz);
        mesh.boundingSphere.radius=hypot(r.w+margin+5,(hi-lo)*.5+3);
        for(const att of [mesh.instanceMatrix,tint,meta]){
          att.clearUpdateRanges();att.addUpdateRange(0,count*att.itemSize);att.needsUpdate=true;
        }
      }
      dirty=false;flushAfter=time+.135;
    }
    function pump(time){
      if(work.length){
        const stop=performance.now()+.93;
        do{
          if(produce(work.at(-1),stop,time))work.pop();
        }while(work.length&&performance.now()<stop);
      }
      if(dirty&&(time>=flushAfter||!work.length))flush(time);
    }
    function stream(x,z,q,time){
      const X=Math.round(x/step)*step,Z=Math.round(z/step)*step;
      if(X===cx&&Z===cz&&q===mode)return;
      const warp=(X-cx)**2+(Z-cz)**2>168*168;
      cx=X;cz=Z;mode=q;
      const F=fringe[q]+margin,R=limit[q]+margin;
      ranges.value.set(hay[q]*.714,hay[q]*1.175,fringe[q],limit[q]);
      visible=[];work.length=0;
      const keep=new Set();
      for(let i=floor((max(x0,cx-R)-.03)/S);i<=floor(min(x1,cx+R)/S);i++)
      for(let j=floor((max(z0,cz-R)-.03)/S);j<=floor(min(z1,cz+R)/S);j++){
        const x=i*S+S*.5,z=j*S+S*.5,a=abs(x-cx),b=abs(z-cz);
        const d2=max(0,a-S*.5)**2+max(0,b-S*.5)**2;
        if(d2>R*R)continue;
        const key=i*65536+j;keep.add(key);
        let t=cache.get(key);
        if(!t)cache.set(key,t={i,j,bands:[null,null],nearPath:path(x,z)<S*.708+5.21,use:[false,false]});
        const outer=(a+S*.5)**2+(b+S*.5)**2;
        const lower=max(0,ranges.value.x-margin-2);
        t.use[0]=outer>lower*lower;t.use[1]=t.use[0]&&d2<F*F;
        if(!t.use[0])continue;
        visible.push(t);
        for(let b=0;b<2;b++)if(t.use[b]&&(t.bands[b]===null||t.bands[b]?.plot)){
          const task=t.bands[b]??(t.bands[b]=make(t,b));
          task.priority=d2-b*48*48;work.push(task);
        }
      }
      for(const key of cache.keys())if(!keep.has(key))cache.delete(key);
      work.sort((a,b)=>b.priority-a.priority);
      dirty=true;
      if(warp){
        // Do not flash the old valley on fast travel. A short startup slice
        // prepares the near ring; later frames stream the distant rim.
        const deadline=performance.now()+5.2;
        while(work.length&&performance.now()<deadline){
          if(produce(work.at(-1),deadline,time-.62))work.pop();
        }
      }
      flush(time);
    }
    function dispose(){
      cache.clear();work.length=0;visible=[];
      mesh.removeFromParent();mesh.dispose();geo.dispose();mat.dispose();
    }
    return {stream,pump,dispose};
  }

  function closeMeadow(t,bx,bz,s,r){
    const n=11, p=plot(bx+s*.5,bz+s*.5);
    if(p.cover<.06||p.slope>.93||p.dist<1.7-s*.709)return;
    for(let i=0;i<n*n;i++){
      const x=bx+(i%n+r())*s/n,z=bz+(floor(i/n)+r())*s/n;
      if(!inMap(x,z)||wet(x,z)||built(x,z))continue;
      if(p.dist<s*.713+1.92&&path(x,z)<1.75)continue;
      const cover=patchCover(p,x,z);
      if(r()>cover*.71)continue;
      const y=h(x,z), dry=sat((y-2020)/492+.26*p.slope);
      const tall=noise(x*.294,z*.294,606)+.25*(r()-.5)>.615;
      const a=r()*TAU, ht=(.041+.116*r()+.086*cover)*(1-.23*dry);
      const w=ht*(.68+.67*r());
      const color=straw(x,z,dry*.8,r);
      add(t,tall?'tall-sedge':'needlegrass',x,y,z,a,w,ht,w,color,p.gx*.46,p.gz*.46);
      if(r()<.034&&p.slope<.43&&cover>.46){
        const bloom=min(.196,ht*(.91+r()*.62));
        const type=noise(x*.37,z*.37,531)<.41?'blossom-gentian':'blossom-aster';
        add(t,type,x,y,z,a,bloom,bloom,bloom,grey(.88+r()*.24),p.gx*.39,p.gz*.39);
      }
    }
  }
  function slope(t,bx,bz,s,r){
    const n=12;
    for(let i=0;i<n*n;i++){
      const x=bx+(i%n+r())*s/n,z=bz+(floor(i/n)+r())*s/n;
      if(!inMap(x,z)||wet(x,z))continue;
      const grove=noise(x*.046,z*.046,171)*.62+noise(x*.16,z*.18,72)*.38;
      const scree=smooth(.24,.77,.72*noise((x+.48*z)*.039,(z-.21*x)*.116,415)+.28*noise(x*.16,z*.13,22));
      const y=h(x,z);
      const green=1-smooth(2110,2425,y+54*(noise(x*.052,z*.052,442)-.5));
      const bush=r()<(.58*green+.021)*smooth(.48,.76,grove)&&y<2385;
      if(!bush&&r()>(.025+.167*scree)*(1-green*.52)) continue;
      const gx=(h(x+.48,z)-h(x-.48,z))/.96,gz=(h(x,z+.48)-h(x,z-.48))/.96;
      const steep=hypot(gx,gz),a=r()*TAU;
      if(steep>1.63)continue;
      if(bush){
        const w=(.41+r()**1.85*2.52)*(.74+.34*green);
        if(steep>.92||path(x,z)<1.76+w*.67||built(x,z,w*.72)||viewCorridor(x,z))continue;
        const l=(.66+.75*r())*(1+.25*noise(x*.3,z*.3,81));
        const c=mul(blend([.045,.103,.038],[.143,.197,.048],r()),l);
        const type=grove+r()*.36>.756?'mugo-wind':'mugo';
        add(t,type,x,y-.041*w,z,a,w,w*(.24+.41*r()),w*(.6+.51*r()),c,gx*.63,gz*.63);
      }else{
        const w=(.26+2.73*r()**3.13)*(.62+.48*scree);
        if(path(x,z)<1.78+w*.63||built(x,z,w*.6)||(w>.72&&viewCorridor(x,z)))continue;
        const rise=w*(.29+.63*r()),depth=w*(.49+.73*r());
        const limestone=scree*.65+r()*.6;
        const warmth=.65*noise(x*.033,z*.041,122)+.35*r();
        const luminosity=.28+r()*.43;
        const tint=mul(blend([.93,.979,1.08],[1.19,1.04,.85],warmth),luminosity);
        const which=limestone>.65?'limestone':limestone<.344?'erratic':'dolostone';
        // Thin slabs line up down the hillside where scree is slipping,
        // while isolated fragments settle with their own broad faces.
        const az=steep>.37&&which==='limestone'?atan2(gz,gx)+(r()-.5)*.9:a;
        add(t,which,x,y-.034*w,z,az,w,rise,depth,tint,gx,gz);
        const top=rise*(which==='limestone'?.24:.435);
        if(top>.35)t.contacts.push({x,y,z,r:min(depth,w)*(which==='limestone'?.31:.412),height:top});
      }
    }
  }
  function forest(t,bx,bz,s,r){
    const cx=bx+.5*s,cz=bz+.5*s;
    // Do not split contiguously seeded tiles when changing quality. The
    // outer ring still depicts their patchy real biomes on adjacent slopes.
    const distL=path(cx,cz), valley=h(cx,cz);
    if(!inMap(cx,cz)||valley>(scenic?2460:2390))return;
    const closeLake=!scenic&&abs(cx+2648)<350&&abs(cz-3118)<415;
    const n=10;
    for(const [x,z,trunk,width,rot,tint] of closeLake&&!t.emit?[
      [-2650.02,3015.36,5.94,6.22,1.37,[.375,.363,.069]],
      [-2648.54,3013.25,1.73,2.25,.61,[.121,.205,.058]],
      [-2701.31,3099.67,8.43,7.46,4.66,[.237,.308,.055]]
    ]:scenic&&!t.emit?[
      [-44.8,13.3,8.0,6.2,.47,[.291,.329,.068]],
      [31.0,48.7,3.45,2.7,.93,[.170,.246,.059]],
      [34.3,-48.8,7.8,5.7,1.88,[.242,.283,.063]]
    ]:[]){
      if(x<bx||x>=bx+s||z<bz||z>=bz+s||wet(x,z)||!inMap(x,z))continue;
      const y=h(x,z);
      if((scenic?(y<2172.2||y>2215):(y<1866||y>1900))||built(x,z,2.5)||path(x,z)<(scenic?2.2:4.1))continue;
      add(t,'larix',x,y,z,rot,width,trunk,width,tint);
      t.contacts.push({x,y,z,r:.021*width,height:trunk});
    }
    const nearPath=distL<s*.708+4.19;
    for(let i=0;i<n*n;i++){
      const x=bx+(i%n+.047+.906*r())*s/n,z=bz+(floor(i/n)+.047+.906*r())*s/n;
      if(!inMap(x,z)||wet(x,z))continue;
      const y=h(x,z);
      if(y>(scenic?2370:2260))continue;
      const altitude=1-smooth(scenic?2070:1930,scenic?2375:2245,y+(noise(x*.0098,z*.0098,71)-.5)*133);
      const stand=.67*noise((x+z*.32)*.011,(z-x*.31)*.012,98)+.33*noise(x*.036,z*.036,892);
      const gap=smooth(.49,.78,noise(x*.024,z*.024,712));
      const belt=scenic?smooth(48,145,Math.hypot(x,z))*(1-smooth(1520,1970,Math.hypot(x,z))):0;
      if(r()>altitude*(.051+(.93+.27*belt)*smooth(scenic?.23:.25,scenic?.695:.699,stand))*(1-(.65-.12*belt)*gap))continue;
      const gx=(h(x+1,z)-h(x-1,z))*.5,gz=(h(x,z+1)-h(x,z-1))*.5;
      const steep=gx*gx+gz*gz;
      if(steep>.81||(nearPath&&path(x,z)<4.15)||built(x,z,3)||viewCorridor(x,z))continue;
      if(closeLake&&x> -2666&&x< -2609&&z>2989&&z<3039&&r()<.52)continue;
      const speciesNoise=noise((x-.49*z)*.0091,(z+.22*x)*.0159,663)*.72+.28*r();
      const shelter=sat(altitude+(gx+gz)*.19), mature=r()**1.4;
      const form=(speciesNoise+.106*(1-shelter))<.393?0:speciesNoise<.679?1:2;
      const baseHeight=form===1?15.4:form===2?12.7:15.8;
      const height=(2.84+baseHeight*mature)*(.47+altitude*.525)*(.64+.38*stand+.22*shelter);
      const ratio=form===0?.84:form===1?.72:1.04;
      const width=height*ratio*(.75+r()*.63),angle=r()*TAU;
      const warm=noise(x*.025,z*.025,47)+.31*(r()-.5);
      const colorways=[
        [[.103,.147,.052],[.321,.312,.064]],
        [[.035,.082,.041],[.074,.152,.064]],
        [[.064,.111,.039],[.193,.228,.083]]
      ][form];
      const tint=mul(blend(colorways[0],colorways[1],smooth(.34,.824,warm)),.77+.48*r());
      if(t.emit){t.emit(x,y,z,angle,width,height,tint,form);continue;}
      add(t,nTree[form],x,y,z,angle,width,height,width,tint,0,0);
      t.contacts.push({x,y,z,r:max(.098,.018*width),height});
    }
  }

  // Forest sectors remain at signed world addresses until they are completely
  // outside the fading rim. Walking no longer repacks a whole valley of trees.
  const woodTiles=new Map(),woodQueue=[],sectorSize=360;
  let woodX=Infinity,woodZ=Infinity,woodTier=-1;
  const forestBands=()=>tier===0?[27,39]:tier===2?[43,64]:[38,58];
  function releaseWood(t){
    if(!t.mesh)return;
    t.mesh.removeFromParent();t.mesh.geometry.dispose();t.mesh.dispose();
  }
  function growSector(t,time,deadline){
    const data=t.data;
    const plot={emit(x,y,z,a,w,h,color,form){
      data.push(x,y,z,a,w,h,color[0],color[1],color[2],form);
    }};
    do{
      const i=t.i*5+t.cell%5,j=t.j*5+floor(t.cell/5);
      forest(plot,i*72,j*72,72,rng(hash(i,j,1849)));
    }while(++t.cell<25&&performance.now()<deadline);
    if(t.cell<25)return;
    const n=data.length/10;
    t.data=null;
    if(!n)return;
    const geo=wood.mesh.geometry.clone();
    const mesh=t.mesh=new T.InstancedMesh(geo,wood.mesh.material,n);
    mesh.name='woodland · '+t.i+','+t.j;
    const m=mesh.instanceMatrix.array,c=new Float32Array(n*3),p=new Float32Array(n*3);
    // Pack longest-lived crowns first. Entire off-range tails are skipped
    // rather than submitted and degenerated every frame, including reflections.
    const bins=t.bins=new Uint16Array(24),rank=new Uint8Array(n),life=new Float32Array(n);
    for(let k=0;k<n;k++){
      const a=k*10;
      life[k]=.77*smooth(4,16,data[a+5])+.23*hash(floor(data[a]*4),floor(data[a+2]*4),631)/4294967296;
      ++bins[rank[k]=min(23,floor(life[k]*24))];
    }
    for(let j=22;j>=0;j--)bins[j]+=bins[j+1];
    const cursor=bins.slice();
    let lo=Infinity,hi=-Infinity;
    for(let k=0;k<n;k++){
      const slot=--cursor[rank[k]],a=k*10,b=slot*16,u=slot*3;
      const x=data[a],y=data[a+1],z=data[a+2],w=data[a+4],h=data[a+5];
      const ca=w*cos(data[a+3]),sa=w*sin(data[a+3]);
      m[b]=ca;m[b+2]=sa;m[b+5]=h;m[b+8]=-sa;m[b+10]=ca;
      m[b+12]=x;m[b+13]=y;m[b+14]=z;
      c[u]=data[a+6]*1.12;c[u+1]=data[a+7]*1.12;c[u+2]=data[a+8]*1.12;
      // Beyond the former range, mature trees remain legible for longer.
      p[u]=data[a+9];p[u+1]=life[k];
      p[u+2]=time;lo=min(lo,y);hi=max(hi,y+h);
    }
    geo.setAttribute('profile',new T.InstancedBufferAttribute(p,3));
    mesh.instanceColor=new T.InstancedBufferAttribute(c,3);
    mesh.boundingSphere=new T.Sphere(new T.Vector3((t.i+.5)*sectorSize,(lo+hi)*.5,(t.j+.5)*sectorSize),
      hypot(sectorSize*.5+16,sectorSize*.5+16,(hi-lo)*.5+3));
    mesh.matrixAutoUpdate=false;group.add(mesh);limitWood(t);
  }
  function limitWood(t){
    const r=wood.o.ranges.value;
    const keep=((Math.sqrt(t.d2)-54-r.x)/(r.y-r.x)-.18)/.82;
    t.mesh.count=keep>=1?0:t.bins[max(0,floor(keep*24))];
    t.mesh.visible=t.mesh.count>0;
  }
  function pumpWood(time){
    if(!woodQueue.length)return;
    const deadline=performance.now()+1.25;
    do{
      const t=woodQueue.at(-1);growSector(t,time,deadline);
      if(!t.data)woodQueue.pop();
    }while(woodQueue.length&&performance.now()<deadline);
  }
  function streamWood(x,z){
    if(tier===woodTier&&(x-woodX)**2+(z-woodZ)**2<48*48)return;
    woodX=x;woodZ=z;woodTier=tier;
    const range=tier===0?870:tier===2?1520:1240;
    wood.o.ranges.value.set(tier===0?507:737,range,...forestBands());
    const lim=range+89,S=sectorSize;
    const keep=new Set();
    woodQueue.length=0;
    for(let i=floor(max(x-lim,x0)/S);i<=floor(min(x+lim,x1)/S);i++)
    for(let j=floor(max(z-lim,z0)/S);j<=floor(min(z+lim,z1)/S);j++){
      const d2=max(0,abs((i+.5)*S-x)-S*.5)**2+max(0,abs((j+.5)*S-z)-S*.5)**2;
      if(d2>lim*lim)continue;
      const key=i*65536+j;
      keep.add(key);
      let t=woodTiles.get(key);
      if(!t)woodTiles.set(key,t={i,j,data:[],cell:0});
      t.d2=d2;
      if(t.mesh)limitWood(t);
      else if(t.data){
        if(d2<188*188)growSector(t,-10,Infinity);
        else woodQueue.push(t);
      }
    }
    woodQueue.sort((a,b)=>b.d2-a.d2);
    for(const [k,t] of woodTiles)if(!keep.has(k)){
      releaseWood(t);woodTiles.delete(k);
    }
  }

  const byName=new Map(batches.map(b=>[b.mesh.name,b]));
  // Different cell sizes per octave: moving 4 m replaces a strip of fine grass,
  // not half a valley's worth of conifers. Visibility radii are shorter than
  // their cache by half a bucket diagonal, so borders cannot reveal a hard cut.
  function layer(ids,s,step,hi,lo,seed,make,extra=hi){
    layers.push({ids,s,step,hi,lo,extra,seed,make,cells:new Map(),cx:NaN,cz:NaN});
  }
  layer(fineIds,4,2,10.6,7.1,1146,(...a)=>meadow(...a,true),12.6);
  layer(fieldIds,10,6,34.8,24.5,8713,(...a)=>meadow(...a,false),40);
  layer(slopeIds,24,10,89,62,3425,slope);
  layer(forestIds,72,5,228,228,1849,forest);
  layer(ultraIds,4,2,0,0,203791,closeMeadow,7.9);
  layer(hayIds,15,10,118,82,98765,swaths,136);
  const distantSward=createDistantSward();

  function stream(l,x,z){
    const cx=Math.round(x/l.step)*l.step,cz=Math.round(z/l.step)*l.step;
    if(cx===l.cx&&cz===l.cz)return;
    l.cx=cx;l.cz=cz;
    const reach=tier===2?l.extra:tier===1?l.hi:l.lo, pad=l.step*.715+.24;
    if(!reach){
      l.cells.clear();
      for(const id of l.ids){
        const {mesh,clip}=byName.get(id);
        if(clip)clip.total=0;
        mesh.count=0;mesh.visible=false;
      }
      return;
    }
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
    const [near,far]=forestBands();
    for(const id of l.ids){
      const {mesh,o,size,clip}=byName.get(id);
      const detail=o.tree==='near',distant=o.tree==='far';
      const radius=detail?far+1:id==='larix'?224:reach, edge=detail?far:radius*(distant?.83:.72);
      o.ranges.value.set(edge,radius,near,far);
      const upper=radius+pad,lower=distant?max(0,near-pad):0;
      const arr=mesh.instanceMatrix.array,tints=mesh.instanceColor.array;
      // Keep the heavier modeled blades sparse on compact GPUs; their shared
      // seed means this reduction stays spatially fixed while walking.
      const sparse=tier===0&&(id==='fescue'||id==='sedge'||id==='oatgrass');
      let n=0;
      for(const t of sorted){
        if(t.distance>upper+s*.708)break;
        if(t.distance<lower-s*.708)continue;
        const rec=t.records.get(id);
        if(!rec)continue;
        const {mat,col}=rec;
        const count=mat.length/16;
        if(!sparse&&t.distance+s*.708<upper&&(lower===0||t.distance-s*.708>lower)&&n+count<=size){
          arr.set(mat,n*16);tints.set(col,n*3);n+=count;
          continue;
        }
        for(let j=0;j<count&&n<size;j++){
          const k=j*16,d2=(cx-mat[k+12])**2+(cz-mat[k+14])**2;
          if(d2>upper*upper||d2<lower*lower)continue;
          if(sparse&&(hash((mat[k+12]*61)|0,(mat[k+14]*61)|0,9132)&127)<34)continue;
          for(let m=0;m<16;m++)arr[n*16+m]=mat[k+m];
          for(let m=0;m<3;m++)tints[n*3+m]=col[j*3+m];
          n++;
        }
        if(n===size)break;
      }
      if(clip)refreshMeadow(clip,arr,tints,n);
      mesh.count=n;mesh.visible=n>0;uploadPlants(mesh,n);
    }
  }
  function update(x,z,dt=0){
    if(!Number.isFinite(x)||!Number.isFinite(z))return;
    lastX=x;lastZ=z;active=true;
    shared.eye.value.set(x,z);

    for(const l of layers)stream(l,x,z);
    distantSward.stream(x,z,tier,shared.clock.value);
    streamWood(x,z);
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
    const next=q==='ultra'?2:q==='low'||q==='lite'||q===false||q===0?0:1;
    if(next===tier)return;
    tier=next;
    for(const l of layers)l.cx=NaN;
    if(active)update(lastX,lastZ);
  }
  function dispose(){
    group.removeFromParent();
    for(const t of woodTiles.values())releaseWood(t);
    woodTiles.clear();woodQueue.length=0;
    for(const {mesh} of batches){
      mesh.geometry.dispose();mesh.material.dispose();mesh.customDepthMaterial?.dispose();mesh.dispose();
    }
    distantSward.dispose();
    Object.values(art).forEach(map=>map?.dispose());
    layers.forEach(l=>l.cells.clear());terrain.treeObstacles=[];
  }
  update(lastX,lastZ);
  return {group,update,setQuality,dispose,setWeather,animate};
}
