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
  // One atlas lets every static woodland sector submit all three species in one draw.
  const atlas=make(1152,640);
  if(atlas)[tree,spruce,pine].forEach((c,i)=>atlas.drawImage(c.canvas,i*384,0));
  return {lawn:asTexture(lawn),sprig:asTexture(sprig),wood:asTexture(atlas),stone,stoneRelief};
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

function crown(T,form=0) {
  const m=geometry(T), r=rng(55+form*81),bush=form===-1;
  const bush2=form===-2, low=bush||bush2;
  const bark=[.227,.149,.076], lean=form===2?.068:form===0?.022:0;
  // A separate trunk, radial woody limbs and two twisted sprays per branch
  // keep the outline volumetric when looking up or walking between the trees.
  if(!low){
    const trunk=t=>[lean*t*t,t,.011*sin(t*4+form)];
    let base=-.082;
    for(let k=0;k<5;k++){
      const tip=(k+1)*.2;
      m.rod(trunk(base),trunk(tip),.018*(1-base*.95),.018*(1-tip*.95),bark,7,.014);
      base=tip;
    }
    for(let k=0;k<5;k++){
      const a=k*2.4+form;
      m.rod(trunk(.032),polar(a,.038+.032*r(),-.04),.008,.0018,bark,4,.014);
    }
  }
  const levels=low?3:form===1?13:12;
  for(let k=0;k<levels;k++){
    const t=k/levels, count=low?5:(k%4===1?6:5);
    const y=low?.022:form===2?(.32+.66*t):form===1?(.068+.91*t):(.131+.845*t);
    for(let j=0;j<count;j++){
      const a=j*TAU/count+k*2.39+r()*.9;
      const length=(bush?.62-.37*t:bush2?.62-.45*t:
        form===2?(.08+.18*sin(.51+(1-t)*2.95)):form===1?.244*(1-.94*t):.216*(1-.844*t))*(.62+r()*.72);
      const root=low?polar(a,.06,-.11):[lean*t*t,y+r()*.041,.011*sin(y*4+form)];
      const rise=low?(bush?.45:.29)+t*.39+r()*.22:form===2?.028+r()*.101:
        form===1?-.42*length+r()*.077:.012+t*.036-.23*length+r()*.091;
      const tip=plus(root,polar(a,length,rise));
      const elbow=plus(root,polar(a,length*.41,rise*.43-(low?.013:length*.16)));
      if(!low&&k<6&&j%2===0) m.rod(root,elbow,.0038,.0012,bark,3,.014);
      const n=norm(polar(a,low?.39:.47,.92));
      const side=polar(a+1.57,low?.242:length*(form===1?.39:.3)+.011);
      const up=mul(norm(cross(norm(sub(tip,elbow)),norm(side))),low?.161:.023+length*.21);
      const foot=blend(root,elbow,low?.23:.019);
      const body=grey(.46+r()*.31+t*.19), high=mul([1.4,1.4,1.21],.86+r()*.4);
      m.plane(foot,tip,mul(side,.81),side,body,high,n,.006,.039);
      m.plane(foot,tip,plus(mul(side,.19),up),plus(mul(side,-.17),mul(up,.84)),
        body,high,n,.006,.039);
      if(form===1&&j%2&&t<.78) {
        const tail=plus(tip,polar(a,.011,-.055*(1-t)));
        m.plane(blend(elbow,tip,.59),tail,mul(side,.64),mul(side,.39),body,high,n,.006,.039);
      }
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
      const u=m.put(p,n,mul(bark,.43+((j*33)%23)/39+.23*r()),.002+j*.0019,(y+.085)/1.085,0);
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
  // Two fixed, crossed profiles. Both stems pass through the physical root;
  // no plane follows the camera, even inside the lake's reflected pass.
  for(const axis of [[.331,0,0],[0,0,.331]]){
    m.plane([0,-.034,0],[0,1.025,0],axis,axis,grey(.86),grey(1.43),UP);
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
    if(opt.grass){
      shader.uniforms.ecoWind=shared.wind;
      shader.uniforms.ecoWinter=shared.winter;
      shader.uniforms.ecoSnowNoise=shared.snow;
    }
    shader.uniforms.ecoRanges=opt.ranges;
    if(opt.tree){
      shader.uniforms.ecoWinter=shared.winter||{value:0};
      shader.vertexShader='uniform float ecoWinter;\n'+shader.vertexShader.replace(
        '#include <color_vertex>',`#include <color_vertex>
        // Bark has its own warm albedo. Do not multiply it by the dark needle tint.
        ${opt.tree==='far'?'':"if(uv.x<.033)vColor.rgb=color.rgb*vec3(.99,.88,.80);"}
        vColor.rgb*=mix(vec3(1.),vec3(.86,.79,.92),ecoWinter);`);
      if(opt.tree==='far')shader.vertexShader='attribute vec3 profile;\n'+shader.vertexShader.replace(
        '#include <uv_vertex>',`#include <uv_vertex>
        #ifdef USE_MAP
          vMapUv.x=(vMapUv.x+profile.x)/3.;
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
    // The top edge of the upright spray is u=.039. Warm bark lies at
    // u<=.027. Use the existing needle mask: no new textures, geometry or
    // shadow pass changes, and the snow moves with the wind, not the camera.
    if(opt.tree&&!mat.isMeshDepthMaterial){
      if(opt.tree==='far'){
        // The distant profile has no individual branches. Fade to their mean
        // reflected sky light towards the crown, keeping the foot dark.
        shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          vColor.rgb+=ecoWinter*max(0.,position.y)*vec3(.089,.105,.125);`);
      }else{
        shader.vertexShader='varying float vBoughFrost;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>',`
          #include <begin_vertex>
          float exposure=.21+.54*smoothstep(.50,1.58,color.g);
          float boughHeight=clamp(position.y,0.,1.);
          vBoughFrost=ecoWinter*step(.033,uv.x)*exposure*(.60+.40*boughHeight);
        `);
        shader.fragmentShader='varying float vBoughFrost;\n'+shader.fragmentShader.replace(
          '#include <alphatest_fragment>',`
          #include <alphatest_fragment>
          #ifdef USE_MAP
            float powderMask=smoothstep(.50,.83,sampledDiffuseColor.g)
                *(.24+.76*smoothstep(.25,.82,sampledDiffuseColor.a));
            float snowCap=1.-.78*smoothstep(.30,.73,vMapUv.x);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.705,.82),vBoughFrost*powderMask*snowCap);
          #endif
        `);
      }
    }
    if(opt.tree) shader.fragmentShader='varying float vEcoOpacity;\n'+shader.fragmentShader.replace(
        '#include <alphatest_fragment>',`
          #include <alphatest_fragment>
          if(vEcoOpacity<.9999){
            float ecoDither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
            if(${opt.tree==='far'?'1.-ecoDither':'ecoDither'}>=vEcoOpacity)discard;
          }
        `);
  };
  const id=['eco6-winter',!!opt.grass,!!opt.wave,!!opt.upright,opt.tree||'-'].join(':');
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
  function animate(time,playerX=lastX,playerZ=lastZ){
    shared.eye.value.set(playerX,playerZ);
    pumpWood(time);
    const dt=max(0,min(.16,time-shared.clock.value));
    shared.wind.value=mix(shared.wind.value,breeze,1-Math.exp(-dt*2.2));
    shared.clock.value=time;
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
    batches.push({mesh,o,size});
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
    batch('mugo',crown(T,-1),810,{upright:true,map:art.sprig,cutoff:.23,wave:true,cast:true}),
    batch('mugo-wind',crown(T,-2),710,{upright:true,map:art.sprig,cutoff:.23,wave:true,cast:true})
  ];
  const forestIds=[
    batch('larix',shorelineLarch(T),4,{upright:true,map:art.sprig,cutoff:.265,cast:true,wave:true,tree:'hero'})
  ];
  const nTree=['larch','spruce','stone-pine'];
  for(let i=0;i<3;i++){
    forestIds.push(batch(nTree[i],crown(T,i),380,{upright:true,map:art.sprig,cutoff:.23,
      tree:'near',cast:true,wave:true}));
  }
  // Keep the material in the hierarchy so the game's aerial-light pass sees
  // it even at a treeless spawn. Live sectors reuse it with static buffers.
  batch('woodland',distantTree(T),1,{upright:true,map:art.wood,cutoff:.185,tree:'far',receive:false});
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

  function stream(l,x,z){
    const cx=Math.round(x/l.step)*l.step,cz=Math.round(z/l.step)*l.step;
    if(cx===l.cx&&cz===l.cz)return;
    l.cx=cx;l.cz=cz;
    const reach=tier===2?l.extra:tier===1?l.hi:l.lo, pad=l.step*.715+.24;
    if(!reach){
      l.cells.clear();
      for(const id of l.ids){const m=byName.get(id).mesh;m.count=0;m.visible=false;}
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
      const {mesh,o,size}=byName.get(id);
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

    for(const l of layers)stream(l,x,z);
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
    Object.values(art).forEach(map=>map?.dispose());
    layers.forEach(l=>l.cells.clear());terrain.treeObstacles=[];
  }
  update(lastX,lastZ);
  return {group,update,setQuality,dispose,setWeather,animate};
}
