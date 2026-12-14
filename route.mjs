// Via 101, Dolomiti. Original lightweight models, paintwork and sound synthesis.
// Local bearings are Three.js Y rotations (+Z is the front of each building).
// Signage proportions: CAI Quaderno 1, pp. 37–52. The buildings are artistic
// interpretations, not a survey. References: rifugioauronzo.it,
// rifugiolavaredo.com, dreizinnenhuette.com, prenotarifugi.cai.it.
const TAU = Math.PI*2, clamp = (v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const rand = seed => ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const dist = (a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const finite = Number.isFinite;

// Shared colour atlas and a half-resolution packed surface map (height,
// roughness, metalness). One material across glass, wood, cliffs and metal;
// diagonal weathering is based on local exposure, not a repeated overlay.
function surfaces(T) {
  const tex = {none:[.875,.046,.875,.046]};
  const canvas = typeof document==='undefined'?null:document.createElement('canvas');
  if (!canvas) return {tex,map:null,pack:()=>null};
  canvas.width=2048; canvas.height=1024;
  const ctx=canvas.getContext('2d'), r=rand(0xd010), gray=v=>'rgb('+v+','+v+','+v+')';
  if(!ctx) return {tex,map:null,pack:()=>null};
  const cells=[];
  function cell(key,x,y,w,h,action,inset=5) {
    cells.push({key,x,y,w,h});
    ctx.save(); ctx.translate(x,y); ctx.beginPath(); ctx.rect(0,0,w,h); ctx.clip();
    ctx.fillStyle='#fff'; ctx.fillRect(0,0,w,h);
    tex[key]=[(x+inset)/2048,1-(y+h-inset)/1024,(x+w-inset)/2048,1-(y+inset)/1024];
    action(w,h); ctx.restore();
  }
  function stroke(x,y,b,c,color,w) {
    ctx.strokeStyle=color; ctx.lineWidth=w; ctx.beginPath(); ctx.moveTo(x,y);ctx.lineTo(b,c);ctx.stroke();
  }
  function speck(count,size,alpha=.24) {
    for(let i=0;i<count;i++){
      ctx.fillStyle=(r()<.53?'rgba(29,23,18,':'rgba(255,252,233,')+(alpha*r())+')';
      ctx.fillRect(512*r(),512*r(),size*r()+.6,.5+size*.65*r());
    }
  }
  function stains(count) {
    for(let i=0;i<count;i++){
      const x=r()*512,y=r()*512,rad=9+r()*85;
      const g=ctx.createRadialGradient(x,y,0,x,y,rad);
      g.addColorStop(0,r()<.35?'rgba(157,127,87,.19)':'rgba(51,43,38,.18)');
      g.addColorStop(1,'rgba(75,54,31,0)');
      ctx.fillStyle=g; ctx.fillRect(x-rad,y-rad,rad*2,rad*2);
    }
  }
  function poly(p,fill) {
    ctx.fillStyle=fill;ctx.beginPath();
    for(const [x,y] of p)ctx.lineTo(x,y);
    ctx.closePath();ctx.fill();
  }
  cell('stone',0,0,512,512,()=>{
    ctx.fillStyle='#8d897f';ctx.fillRect(0,0,512,512);
    // Irregular courses of pale dolostone with chipped upper edges.
    for(let y=-21;y<512;){
      const h=25+r()*34;
      for(let x=-r()*74;x<512;){
        const w=29+r()*71,b=1+r()*7,d=2+r()*6,e=1+r()*3;
        const p=[[x+e,y+h*.57],[x+b,y+d*.56],[x+w*(.24+r()*.4),y-2+r()*7],[x+w-b,y+2+r()*4],
          [x+w-1,y+h*.33],[x+w-e,y+h-d-3*r()],[x+w-b,y+h-1-r()*3],[x+w*(.27+r()*.34),y+h-e],[x+d,y+h-1]];
        poly(p,gray(169+(r()*69|0)));
        stroke(...p[1],...p[2],'rgba(255,254,230,.72)',1.8);
        stroke(...p[6],...p[7],'rgba(45,42,33,.46)',2.3);
        // Grain and narrow fractures carry a darker mineral seam.
        const gx=x+w*.2,gy=y+h*.8,gp=x+w*.77;
        stroke(gx,gy,gp,gy-.18*h,'rgba(72,64,60,.24)',.65);
        for(let j=0;j<6;j++){
          const sx=x+5+r()*(w-10),sy=y+6+r()*(h-11);
          ctx.fillStyle=r()<.6?'rgba(68,58,51,.15)':'rgba(255,249,227,.53)';
          ctx.fillRect(sx,sy,1.5+r()*3,.68+r()*1.6);
        }
        if(r()<.32)stroke(x+w*.6,y+1,x+w*.56,y+h*.34,'rgba(35,36,32,.24)',.8);
        x+=w;
      }y+=h;
    }
    stains(95);speck(9200,1.5,.36);
    // Pigment in the outer limestone pores, not a coloured grid over the wall.
    for(let i=0;i<330;i++){
      const x=512*r(),y=512*r(),a=.11+.17*r();
      ctx.fillStyle=(r()<.6?'rgba(107,108,70,':'rgba(139,119,84,')+a+')';
      ctx.fillRect(x,y,.65+r()*3.7,.48+r()*2.2);
      ctx.fillStyle='rgba(226,216,182,.15)';ctx.fillRect(x+1,y-.7,1.32,.74);
    }
  });
  cell('wood',512,0,512,512,()=>{
    for(let x=-7;x<512;){
      const w=10+16*r();
      ctx.fillStyle=gray(160+(89*r()|0));ctx.fillRect(x,0,w,512);
      stroke(x,0,x,512,'rgba(39,28,19,.8)',1.5);
      stroke(x+1.5,0,x+1.5,512,'rgba(255,240,209,.85)',1.25);
      const kx=x+w*(.36+r()*.33),ky=r()*512;
      for(let k=0;k<15;k++){
        const skew=(r()-.5)*.3,lx=x+(k+.37)*w/15,end=r()*521;
        ctx.beginPath();ctx.moveTo(lx,0);
        ctx.bezierCurveTo(lx+1,ky-28,lx+(kx-lx)*.62,ky-13,lx+(kx-lx)*.35,ky+18);
        ctx.bezierCurveTo(lx,ky+45,lx+skew,end*.4+512*.6,lx-skew,512);
        ctx.strokeStyle='rgba(35,24,16,'+(.04+.3*r())+')';ctx.lineWidth=.19+r()*.94;ctx.stroke();
      }
      if(r()<.7){
        for(let k=8;k>0;k--){
          ctx.beginPath();ctx.ellipse(kx,ky,.41+k*.38,1.9+k*1.8,-.07+.09*r(),0,TAU);
          ctx.lineWidth=.57+r()*.44;ctx.strokeStyle=k%2?'rgba(55,38,29,.27)':'rgba(105,75,45,.29)';ctx.stroke();
        }
        ctx.fillStyle='rgba(23,16,15,.49)';ctx.fillRect(kx,ky-3,.9,6+r()*5);
      }
      for(const cy of [8,503])for(const px of [x+4,x+w-5]){
        ctx.fillStyle='rgba(46,43,41,.52)';ctx.fillRect(px-1,cy-1,2.1,2);
        ctx.fillStyle='rgba(244,228,205,.48)';ctx.fillRect(px-.77,cy-1,.85,.85);
      }
      for(let j=0;j<28;j++){
        const a=x+r()*w,y=r()*533-22;
        stroke(a,y,a+r()-.5,y+r()*157,'rgba(52,38,28,'+r()*.36+')',.45+r()*.9);
      }x+=w;
    }
    stains(39);speck(2100,1,.28);
  });
  cell('tin',1024,0,512,512,()=>{
    for(let x=-4;x<512;x+=25){
      ctx.fillStyle=gray(211+(r()*40|0));ctx.fillRect(x,0,25,512);
      // Sun-tarnish and wet-runoff vary by panel, with the strongest
      // oxidation gathered around folded standing seams.
      const patina=ctx.createLinearGradient(x,0,x+25,512);
      patina.addColorStop(0,'rgba(90,80,71,.22)');patina.addColorStop(.43,'rgba(97,80,64,.012)');
      patina.addColorStop(.81,'rgba(145,126,117,.073)');patina.addColorStop(1,'rgba(81,73,68,.28)');
      ctx.fillStyle=patina;ctx.fillRect(x,0,25,512);
      for(let n=0;n<12;n++){
        const u=x+2+r()*22,v=r()*512,L=r()*135;
        stroke(u,v-.36*L,u+(r()-.5)*.6,v+L,'rgba(255,246,230,'+(r()*.09)+')',.36+r()*1.04);
      }
      stroke(x+1,0,x+1,512,'rgba(50,38,29,.55)',2);
      stroke(x+2.3,0,x+2.3,512,'rgba(255,252,246,.9)',1.1);
      for(let j=0;j<8;j++){
        const u=x+r()*25,y=r()*511;
        stroke(u,y,u,y+76*r(),'rgba(84,53,42,'+r()*.25+')',1+r());
      }
    }
    for(let y=23;y<=494;y+=70)for(let x=24;x<512;x+=25){
      const q=y+r()*4;
      ctx.fillStyle='rgba(44,42,39,.45)';ctx.fillRect(x,q,2.3,2.3);
      ctx.fillStyle='rgba(255,240,218,.5)';ctx.fillRect(x,q,1.5,.9);
    }
    const eave=ctx.createLinearGradient(0,440,0,512);
    eave.addColorStop(0,'rgba(59,47,43,0)');eave.addColorStop(1,'rgba(69,59,51,.23)');
    ctx.fillStyle=eave;ctx.fillRect(0,440,512,72);
    stains(29);speck(3300,1);
  });
  cell('wash',1536,0,512,512,()=>{
    ctx.fillStyle='#f6f5f4';ctx.fillRect(0,0,512,512);stains(42);speck(6500,1,.25);
    for(let i=0;i<180;i++){
      const x=r()*512;stroke(x,0,x+4*r(),50*r(),'rgba(109,89,65,'+r()*.17+')',r()*2.7);
    }
    const g=ctx.createLinearGradient(0,0,0,512);
    g.addColorStop(0,'rgba(72,61,52,.26)');g.addColorStop(.09,'rgba(72,61,52,0)');
    g.addColorStop(.91,'rgba(72,61,52,0)');g.addColorStop(1,'rgba(72,61,52,.18)');
    ctx.fillStyle=g;ctx.fillRect(0,0,512,512);
  });
  cell('rock',0,512,512,512,()=>{
    ctx.fillStyle='#dbd9d7';ctx.fillRect(0,0,512,512);stains(142);
    for(let i=0;i<85;i++){
      const x=r()*512,y=r()*512;stroke(x,y,x+8+r()*83,y-3-r()*22,'rgba(47,39,35,'+r()*.28+')',r()*5);
    }speck(8100,2.2,.46);
  });
  // Reserved blank cell avoids a separate material for trim.
  ctx.fillStyle='#fff';ctx.fillRect(1536,848,512,176);
  function label(i,key,action) {
    cell(key,512+512*(i%3),512+84*Math.floor(i/3),512,84,action,3);
  }
  const places=['Rif. Auronzo','Cappella degli Alpini','Rif. Lavaredo','Forc. Lavaredo','Rif. A. Locatelli'];
  places.forEach((s,i)=>label(i,'dir'+i,()=>{
    ctx.fillStyle='#f2eee3';ctx.fillRect(0,0,512,84);
    ctx.fillStyle='#ab251f';ctx.fillRect(0,0,93,20);ctx.fillRect(0,64,93,20);
    ctx.fillStyle='#251e18';ctx.font='bold 39px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText('101',47,43,85);ctx.fillText(s,293,44,356);
    for(let j=0;j<740;j++){
      ctx.fillStyle='rgba(98,84,61,'+r()*.35+')';ctx.fillRect(r()*512,r()*84,2,1);
    }
  }));
  ['RIFUGIO  AURONZO','ALPINI','RIFUGIO  LAVAREDO','PATERNSATTEL','RIF.  A. LOCATELLI','DREIZINNENHÜTTE'].forEach((s,i)=>label(i+5,'name'+i,()=>{
    ctx.fillStyle=i===0?'#ede9dd':i>=4?'#e8e4db':'#453126';ctx.fillRect(0,0,512,84);
    ctx.fillStyle=i===0?'#214b42':i>=4?'#8c241f':'#f4ddaa';
    ctx.font='bold 49px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(s,256,45,454);
    ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=1.6;ctx.strokeRect(8,8,496,68);
    for(const x of [16,496])for(const y of [16,68]){ctx.fillStyle='#65513e';ctx.fillRect(x-2,y-2,5,5);ctx.fillStyle='#fff4c6';ctx.fillRect(x-2,y-2,3,2);}
  }));
  label(11,'blaze',()=>{
    ctx.fillStyle='#fffcec';ctx.fillRect(0,0,512,84);
    ctx.fillStyle='#b62921';ctx.fillRect(0,42,512,42);
    for(let j=0;j<1100;j++){
      ctx.fillStyle='rgba(93,84,72,'+r()*.67+')';ctx.fillRect(r()*512,r()*84,2+r()*3,1.6*r());
    }
  });
  // Subtle, differently lit rooms. A single repeated reflection across a
  // whole façade would look like a row of posters from trail height.
  for(let k=0;k<3;k++) label([12,14,15][k],['glass','glass1','glass2'][k],()=>{
    const g=ctx.createLinearGradient(0,0,0,84);
    g.addColorStop(0,'#293036');g.addColorStop(.24,['#576a73','#394c55','#6c7780'][k]);g.addColorStop(1,'#19282d');
    ctx.fillStyle=g;ctx.fillRect(0,0,512,84);
    for(let h=0;h<2;h++){
      const p=[[0,84]];
      for(let x=0;x<=520;x+=13)p.push([x,41+15*h+Math.sin(x*.013+k)*6+Math.sin(x*.042)*2.5+6*r()]);
      p.push([520,84]);poly(p,'rgba(21,25,28,.40)');
    }
    if(k!==1)for(const s of [1,-1])for(let j=0;j<6;j++){
      const x=(s===1?0:512)+s*(1+21*j)*(k===2?.87:.52),w=14*s;
      poly([[x,84],[x*.89+29,0],[x*.89+29+w,0],[x+w,84]],'rgba(224,193,153,'+(.05+r()*.19)+')');
    }
    for(let i=0;i<7;i++){
      const x=r()*530;poly([[x-70,84],[x,0],[x+24,0],[x-48,84]],'rgba(239,245,255,.045)');
    }
  });
  label(13,'101',()=>{
    ctx.fillStyle='#e8e2cd';ctx.fillRect(0,0,512,84);
    ctx.fillStyle='#b3271e';ctx.fillRect(0,0,512,21);ctx.fillRect(0,63,512,21);
    ctx.fillStyle='#322420';ctx.font='bold 41px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.save();ctx.scale(2.6,1);ctx.fillText('101',98,44);ctx.restore();
  });
  label(16,'pass',()=>{
    ctx.fillStyle='#e5e0d4';ctx.fillRect(0,0,512,84);
    ctx.strokeStyle='#84725d';ctx.lineWidth=3;ctx.strokeRect(5,5,502,74);
    ctx.fillStyle='#44352b';ctx.textAlign='left';ctx.textBaseline='middle';ctx.font='bold 27px sans-serif';
    ctx.fillText('FORCELLA LAVAREDO',37,26);
    ctx.font='19px sans-serif';ctx.fillText('PATERNSATTEL',37,59);
    ctx.textAlign='right';ctx.font='bold 19px sans-serif';ctx.fillText('2 454 m',479,57);
  });
  // Keep two white samples on the last atlas row: one for neutral trim,
  // one for flowers that turn to dry stems in winter.
  tex.petals=[.86,.046,.86,.046];
  for(let i=0;i<2;i++)cell('slats'+i,1536+i*72,932,72,84,()=>{
    ctx.fillStyle='#b5b4af';ctx.fillRect(0,0,72,84);
    for(let y=11;y<74;y+=5){
      ctx.fillStyle='#696866';ctx.fillRect(10,y,52,4);
      ctx.fillStyle=gray(187+((y*11)%34));ctx.fillRect(11,y+1,50,2);
      ctx.fillStyle='#faf9f1';ctx.fillRect(12,y+1,48,.68);
    }
    for(const x of [5,63])stroke(x,5,x,79,'#d8d6cc',3);
    for(const y of [12,69]){
      ctx.fillStyle=i?'#423f3b':'#5f5e56';ctx.fillRect(4,y,24,2.8);
      for(const x of [7,22]){ctx.fillStyle='#e5e0cc';ctx.fillRect(x,y+.3,2,1);}
    }
    if(i){ctx.fillStyle='#dedcd8';ctx.fillRect(5,39,62,5);}
  },3);
  cell('rail',1680,932,64,84,()=>{
    const paint=rand(92765);
    ctx.fillStyle='#dfdfdc';ctx.fillRect(0,0,64,84);
    for(let j=0;j<138;j++){
      const y=paint()*84;
      stroke(-4,y,67,y+paint()*3-1.5,paint()<.53?'rgba(255,251,238,.3)':'rgba(61,46,26,.13)',paint()*1.6);
    }
    for(const j of [5,59])for(const k of [11,73]){
      ctx.fillStyle='#4e4a41';ctx.fillRect(j,k,1.5,3);
    }
  },3);
  cell('guide',1840,932,204,84,()=>{
    ctx.fillStyle='#f0e7d1';ctx.fillRect(0,0,204,84);
    ctx.fillStyle='#384c43';ctx.fillRect(0,0,204,18);
    ctx.fillStyle='#fff4da';ctx.font='bold 10px sans-serif';ctx.fillText('TRE CIME   /   101',9,14);
    for(let n=0;n<8;n++){
      ctx.strokeStyle='rgba(131,114,70,.48)';ctx.lineWidth=1;
      ctx.beginPath();ctx.ellipse(54,53,8+n*8,3+n*3,-.27,0,TAU);ctx.stroke();
    }
    for(const [a,b,c,d] of [[12,63,42,58],[42,58,58,36],[58,36,86,47],[86,47,105,25]]){
      stroke(a,b,c,d,'#ad3f31',2);ctx.fillStyle='#34483b';ctx.fillRect(a-2,b-2,4,4);
    }
    ctx.fillStyle='#975345';ctx.fillRect(119,23,75,9);
    for(let y=36;y<79;y+=6)stroke(119,y,194-(y%11),y,'#7d7562',1.65);
  },3);
  let packed=null;
  function pack(){
    if(packed)return packed;
  const dataCanvas=document.createElement('canvas');
  dataCanvas.width=1024;dataCanvas.height=512;
  const dataCtx=dataCanvas.getContext('2d',{willReadFrequently:true});
  let surface=null;
  if(dataCtx){
    const props={
      stone:[.42,.94,.004],wood:[.22,.84,.002],tin:[.36,.57,.29],wash:[.105,.86,.001],rock:[.27,.96,.005],
      slats0:[.37,.84,.002],slats1:[.36,.81,.002],rail:[.14,.86,0],glass:[0,.35,.085],glass1:[0,.37,.085],glass2:[0,.38,.085],blaze:[.014,.77,0]
    };
    dataCtx.drawImage(canvas,0,0,1024,512);
    const image=dataCtx.getImageData(0,0,1024,512),pixels=image.data;
    // One draw/readback instead of separate GPU→CPU fences for each tile.
    const rows=Array.from({length:512},()=>[]);
    for(const {key,x,y,w,h} of cells){
      const kind=props[key];
      if(kind)for(let j=y/2;j<(y+h)/2;j++)rows[j].push([x/2,(x+w)/2,...kind]);
    }
    for(let j=0;j<512;j++){
      let x=0;
      const base=4096*j;
      for(const [lo,hi,depth,rough,metal] of rows[j]){
        for(;x<lo;x++){
          const m=base+x*4;
          pixels[m]=128;pixels[m+1]=217;pixels[m+2]=3;
        }
        for(;x<hi;x++){
          const m=base+x*4;
          const value=(pixels[m]*.49+pixels[m+1]*.41+pixels[m+2]*.10-178)/255;
          const t=((Math.imul(x^j*419,155276393)&255)-128)/256;
          pixels[m]=128+(value*.79+t*.07)*255*depth;
          pixels[m+1]=(rough+value*.074+t*.053)*255;
          pixels[m+2]=(metal+value*.08*(metal>0.08))*255;
        }
      }
      for(;x<1024;x++){
        const m=base+x*4;
        pixels[m]=128;pixels[m+1]=217;pixels[m+2]=3;
      }
    }
    dataCtx.putImageData(image,0,0);
    surface=new T.CanvasTexture(dataCanvas);surface.colorSpace=T.NoColorSpace;
    surface.anisotropy=4;surface.name='Via 101 • mineral and grain relief';
  }
  return packed=surface;
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.name='Via 101 • locally painted surfaces';
  return {tex,map,pack};
}

function routeDetail(T){
  const n=256,data=new Uint8Array(n*n*4),r=rand(0x311ca1);
  const pressure=Float32Array.from({length:256},()=>r());
  const grain=Float32Array.from({length:n},(_,x)=>.5+.35*Math.sin(x*18*TAU/n+r()*.43)+.095*Math.sin(x*76*TAU/n));
  function field(x,y,step){
    const u=x/step,v=y/step,i=Math.floor(u),j=Math.floor(v);
    let q=u-i,w=v-j;q=q*q*(3-2*q);w=w*w*(3-2*w);
    const m=(n/step)-1;
    const a=pressure[((i&m)+(j&m)*16)],b=pressure[(((i+1)&m)+(j&m)*16)];
    const c=pressure[((i&m)+((j+1)&m)*16)],d=pressure[(((i+1)&m)+((j+1)&m)*16)];
    return (a+(b-a)*q)*(1-w)+(c+(d-c)*q)*w;
  }
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
    const k=(z*n+x)*4,s=r()-.5;
    const pebble=field(x,z,16),grainShift=Math.floor(6*field(x,z,32)+2*field(x,z,16));
    data[k]=94+pebble*79+s*45;
    data[k+1]=67+grain[(x+grainShift)&255]*115+field(x,z,16)*40+s*31;
    data[k+2]=119+s*54+15*Math.sin((23*x+z)*TAU/n);
    data[k+3]=255;
  }
  const tex=new T.DataTexture(data,n,n);tex.colorSpace=T.NoColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=16;tex.generateMipmaps=true;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
  tex.name='Via 101 • Ultra mineral pores and timber grain';
  return tex;
}
function routeUltraShader(mat,preset,micro,cold){
  mat.customProgramCacheKey=()=>preset()==='ultra'?'via101-surface-ultra-a':'via101-surface';
  mat.onBeforeCompile=shader=>{
    // Use the existing roof UVs for a broken snow blanket. Window, stone,
    // timber and signage ranges stay untouched. No additional texture fetch.
    shader.uniforms.uHutCold=cold;
    shader.fragmentShader='uniform float uHutCold;\n'+shader.fragmentShader.replace(
      '#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        #ifdef USE_MAP
          if(uHutCold>0.001) {
            if(vMapUv.y>0.5 && vMapUv.x>0.5 && vMapUv.x<0.75){
              vec2 sheet=(vMapUv-vec2(.5))*vec2(4.,2.);
              float drift=sheet.y+.05*sin(21.*sheet.x)+.03*sin(53.*sheet.x+sheet.y*7.);
              float frost=smoothstep(.10,.26,drift)*uHutCold;
              diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.84,.9)*(.87+.13*sheet.y),frost);
              roughnessFactor=mix(roughnessFactor,.95,frost);metalnessFactor*=1.-frost;
            }else if(abs(vMapUv.x-.86)<.001 && abs(vMapUv.y-.046)<.001) {
              diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.116,.068),uHutCold);
            }
          }
        #endif
      `);
    if(preset()!=='ultra'||!micro.value)return;
    shader.uniforms.uRouteFine=micro;
    shader.vertexShader='varying vec3 vRouteFine;\n'+shader.vertexShader.replace(
      '#include <worldpos_vertex>','#include <worldpos_vertex>\n vRouteFine = (modelMatrix * vec4(transformed,1.0)).xyz;');
    shader.fragmentShader='varying vec3 vRouteFine;\nuniform sampler2D uRouteFine;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        #include <map_fragment>
        #ifdef USE_MAP
          vec3 rDX=dFdx(vRouteFine),rDY=dFdy(vRouteFine);
          vec3 rPlane=abs(cross(rDX,rDY));
          vec2 rUV=rPlane.y>max(rPlane.x,rPlane.z)?vRouteFine.xz:
              rPlane.x>rPlane.z?vRouteFine.zy:vRouteFine.xy;
          float rRock=1.0-step(0.25,vMapUv.x);
          float rWall=step(0.5,vMapUv.y),rWood=rWall*step(0.25,vMapUv.x)*(1.0-step(0.5,vMapUv.x));
          float rTin=rWall*step(0.5,vMapUv.x)*(1.0-step(0.75,vMapUv.x));
          vec2 rScale=mix(vec2(5.4,5.4),vec2(6.2,1.05),rWood)+rTin*vec2(3.1,1.8);
          vec3 rFine=texture2D(uRouteFine,rUV*rScale).rgb;
          float rGrain=mix(mix(rFine.x,rFine.y,rWood),rFine.z,rTin)-0.5;
          float rFade=(1.0-smoothstep(0.012,0.075,max(length(rDX),length(rDY))))*
              max(rWall,rRock)*mix(0.60,1.0,rRock+rWood);
          float rHeight=rGrain*rFade*mix(0.021,0.009,rTin);
          diffuseColor.rgb*=1.0+rGrain*(0.80+0.34*rWood)*rFade;
        #endif
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        #if defined(USE_MAP) && defined(USE_BUMPMAP)
          normal=perturbNormalArb(-vViewPosition,normal,vec2(dFdx(rHeight),dFdy(rHeight)),faceDirection);
        #endif
      `);
  };
}

// Batch utilities. All geometry in each distance band is collapsed to a single
// mesh with vertex tinting, UVs and deliberately flat normals at joinery edges.
function builder(T,tex,material) {
  const positions=[],colors=[],uvs=[],cache=new Map();
  let c=1,s=0;
  function turn(yaw=0){c=Math.cos(yaw);s=Math.sin(yaw)}
  function vertex(p,color,u,v,ao=1) {
    positions.push(p[0]*c+p[2]*s,p[1],p[2]*c-p[0]*s);
    colors.push(color.r*ao,color.g*ao,color.b*ao);
    uvs.push(u,v);
  }
  function face(a,b,e,d,tint=0xffffff,kind='none',shade=1,mirror=false,crop=1) {
    let color=cache.get(tint);
    if(!color){color=new T.Color(tint);cache.set(tint,color);}
    let [u,v,w,h]=tex[kind]||tex.none;
    if(mirror){const tmp=w;w=u;u=tmp}
    if(crop<1)h=v+(h-v)*crop;
    vertex(a,color,u,v,shade);vertex(b,color,w,v,shade);vertex(e,color,d?w:(u+w)/2,h);
    if(d){vertex(a,color,u,v,shade);vertex(e,color,w,h);vertex(d,color,u,h)}
  }
  function panel(x,y,z,w,h,tint,kind,shade=1,mirror=false) {
    const a=w/2,b=h/2;
    face([x-a,y-b,z],[x+a,y-b,z],[x+a,y+b,z],[x-a,y+b,z],tint,kind,shade,mirror);
  }
  function box(x,y,z,w,h,d,tint,kind='none',shade=1) {
    const a=x-w*.5,b=x+w*.5,l=y-h*.5,t=y+h*.5,p=z-d*.5,q=z+d*.5;
    function side(ax,az,bx,bz){
      const strips=kind==='stone'?Math.ceil(Math.hypot(bx-ax,bz-az)/4.0):1;
      const crop=kind==='stone'?clamp(h/3.0,.09,1):1;
      for(let i=0;i<strips;i++){
        const p=i/strips,q=(i+1)/strips,u=ax+(bx-ax)*p,v=az+(bz-az)*p;
        const x=ax+(bx-ax)*q,z=az+(bz-az)*q;
        face([u,l,v],[x,l,z],[x,t,z],[u,t,v],tint,kind,shade,i%2>0,crop);
      }
    }
    side(a,q,b,q);side(b,p,a,p);side(b,q,b,p);side(a,p,a,q);
    face([a,t,q],[b,t,q],[b,t,p],[a,t,p],tint);
    face([a,l,p],[b,l,p],[b,l,q],[a,l,q],tint);
  }
  function result(name,cast=true) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    g.computeVertexNormals();g.computeBoundingSphere();
    const mesh=new T.Mesh(g,material);mesh.name=name;
    mesh.castShadow=cast;mesh.receiveShadow=true;return mesh;
  }
  return {face,box,panel,turn,result};
}

const huts={
  0:{w:22,d:12.6,floors:4,rise:3.15,roof:0x949b9c,shutter:0x60846d},
  1:{w:5.7,d:7.9,floors:1,rise:2.75,roof:0x787975},
  2:{w:15.5,d:10,floors:2,rise:3.24,roof:0x70655c,shutter:0xa6362d},
  4:{w:21.5,d:14,floors:2,rise:5.45,roof:0xaa5642,shutter:0x913e2d}
};
const floorH=2.82;
function pitched(b,half,depth,eave,rise,metal,wood,angle=0) {
  const over=.47,H=half+over,D=depth+over,Y=eave-over*rise/depth,peak=eave+rise;
  for(const side of [0,Math.PI]){
    b.turn(angle+side);
    b.face([-H,Y,D],[H,Y,D],[H,peak,0],[-H,peak,0],metal,'tin',.83);
    b.face([-H,Y-.16,D],[-H,peak-.16,0],[H,peak-.16,0],[H,Y-.16,D],wood,'wood');
    b.box(0,Y-.09,D,H*2,.21,.12,wood);
    b.box(0,Y+.025,D+.052,H*2+.16,.092,.14,0x77736e);
    b.turn(angle+side+Math.PI/2);
    b.face([-depth,eave,half],[depth,eave,half],[0,peak,half],null,wood,'wood');
    b.face([-D,Y-.17,H],[0,peak-.17,H],[0,peak,H],[-D,Y,H],wood);
    b.face([0,peak-.17,H],[D,Y-.17,H],[D,Y,H],[0,peak,H],wood);
  }
  b.turn(angle); b.box(0,peak+.04,0,H*2+.08,.14,.23,metal);b.turn();
}

function windowBay(b,x,y,z,w,h,shutter,wide=false,gap=3,omit=0) {
  const fw=w+.13,fh=h+.13,k=Math.min(.43,w*.4,(gap-fw-.192)*.5);
  // A recessed dark reveal, glass with a mountain reflection, larch frame
  // and cast-sill lip. Narrow shutters flank the bedrooms.
  b.panel(x,y,z+.017,fw+.12,fh+.12,0x73665a);
  b.box(x,y,z+.047,fw,fh,.065,0xe1d6be);
  const reflection=Math.abs(Math.floor(x*31+y*7+z*9));
  b.panel(x,y,z+.084,w,h,wide?0xe7f0f2:0xd7d6cc,wide?'glass':['glass','glass1','glass2'][reflection%3],.82,reflection%2===1);
  b.panel(x,y-.17*h,z+.098,w,.049,0xc7bda8);
  const panes=wide?3:2;
  for(let k=1;k<panes;k++)b.box(x-w*.5+k*w/panes,y,z+.101,.044,h,.038,0xd8ccb3);
  b.box(x,y-fh*.5,z+.09,fw+.2,.095,.2,0x9c9a92);
  if(shutter)for(const sign of [-1,1]){
    if(omit===sign)continue;
    const a=x+sign*(fw+k+.075)*.5;
    b.box(a,y,z+.063,k,fh,.089,shutter,'none',.70);
    b.panel(a,y,z+.112,k,fh,shutter,'slats'+(reflection%2),.86+.043*(reflection%4),sign<0);
    b.panel(a+sign*(k*.51),y-.14,z+.08,.045,.123,0x49413c);
  }
}

function entry(b,z) {
  b.box(0,1.12,z+.09,1.79,2.27,.17,0x5f5045);
  b.panel(0,1.12,z+.18,1.53,2.12,0x956741,'wood');
  for(const j of [-1,1]){
    b.panel(j*.373,1.5,z+.188,.50,.91,0xedede9,'glass');
    b.box(j*.078,.94,z+.208,.035,.34,.04,0xa49776);
  }
  b.box(0,1.12,z+.184,.037,2.19,.041,0x493727);
  for(const s of [-1,1]){
    b.panel(s*.38,.462,z+.185,.544,.618,0x573c2b);
    b.panel(s*.38,.462,z+.190,.472,.549,0x99734d,'wood');
    b.box(s*.376,.885,z+.199,.73,.054,.059,0x694526);
    b.panel(s*.373,1.51,z+.201,.53,.034,0xc3a273);
    b.box(s*.705,.931,z+.211,.109,.056,.032,0x433e34);
  }
  b.box(0,2.33,z+.37,2.27,.13,.83,0x685441);
  b.box(0,2.41,z+.375,2.35,.056,.87,0x7d7a72);
  for(const side of [-1,1])b.box(side*.91,2.15,z+.29,.12,.3,.57,0x70533d);
  b.box(0,-.075,z+.29,2.37,.18,.63,0xc3b9a6);
  b.panel(-.97,1.51,z+.056,.114,.208,0x71543b);
  b.panel(-.97,1.51,z+.063,.084,.171,0xdfd0b1);
  b.box(0,2.16,z+.26,.197,.187,.158,0xf5dba6);
  b.box(0,2.063,z+.26,.234,.045,.183,0x45423e);
  b.box(0,2.244,z+.26,.243,.073,.19,0x514d47);
  // Worn threshold ribs and enamel trail notice beside the door.
  for(let i=0;i<4;i++)b.box(0,.016,z+.275+i*.077,1.51,.011,.026,0x695f4e);
  b.box(1.11,1.62,z+.059,.391,.258,.114,0x62462e);
  b.panel(1.11,1.62,z+.121,.358,.221,0xffffff,'guide');
  b.box(1.11,1.768,z+.083,.417,.041,.175,0x705948,'rail');
}

function flowerBox(b,x,y,z,r) {
  b.box(x,y,z+.189,1.07,.194,.252,0x705038,'wood');
  b.box(x,y+.088,z+.194,1.114,.055,.273,0x906b4c);
  for(let n=0;n<32;n++){
    const u=x+r()-.5,t=y+.1+r()*.093,d=z+.25+r()*.088;
    const v=(r()-.5)*.203,w=.039+r()*.058;
    b.face([u-w,t,d],[u+w,t,d],[u+v,y+.22+r()*.2,d+.067],null,
      [0x40502c,0x516438,0x414929,0x687241][n%4],'petals');
    if(n%2===0){
      const a=y+.245+r()*.151,k=.023+r()*.026,o=d+.081;
      b.face([u-k,a,o],[u,a-k,o+.006],[u+k,a,o],[u,a+k,o-.012],
        [0xa93323,0xd15337,0x94281d,0xcd3823][(n/2)%4],'petals');
    }
  }
}

// Cantilevered larch galleries. Short alternating boards, half-lapped cross
// braces and handrails remain in the same near batch as the window surrounds.
function loggia(b,x,y,z,span,depth,palisade){
  const dark=0x503e30,timber=0x79563d,rail=0x916c49;
  const Z=z+depth,half=span*.5,segments=Math.max(2,Math.round(span/1.52)),stride=span/segments;
  b.box(x,y,z+depth*.5,span+.16,.172,depth+.07,timber,'wood');
  b.box(x,y-.07,Z+.04,span+.23,.084,.076,dark);
  for(const h of [.165,.893])b.box(x,y+h,Z,span+.15,.074,.091,timber);
  b.box(x,y+.953,Z,span+.23,.064,.154,rail,'rail');
  for(let k=0;k<=segments;k++){
    const a=x-half+k*stride;
    b.box(a,y+.46,Z,.112,1.013,.126,dark);
    b.box(a,y-.146,z+depth*.45,.141,.173,depth*1.14,dark);
    for(const s of [-1,1]){
      const dx=a+s*.055;
      b.face([dx,y-.68,z-.008],[dx,y-.517,z-.008],[dx,y-.18,Z-.29],[dx,y-.18,Z-.12],timber);
    }
    b.face([a-.055,y-.68,z],[a+.055,y-.68,z],[a+.055,y-.18,Z-.12],[a-.055,y-.18,Z-.12],dark);
    if(k===segments)continue;
    if(palisade){
      for(let j=1;j<9;j++){
        const u=a+stride*j/9;
        b.panel(u,y+.513,Z,.112,.697,j%2?rail:timber);
        b.panel(u,y+.338,Z+.008,.034,.062,dark);
      }
    }else for(const s of [-1,1]){
      const l=a+.058,r=a+stride-.058,lo=y+.516-s*.339,hi=y+.516+s*.339,t=Z+.017*s;
      b.face([l,lo-.05,t],[r,hi-.05,t],[r,hi+.05,t],[l,lo+.05,t],s>0?timber:rail);
    }
  }
  for(const sign of [-1,1]){
    const a=x+sign*half;
    for(const bar of [.163,.919])b.box(a,y+bar,z+depth*.5,.102,.085,depth,timber);
    for(let j=1;j<5;j++)b.box(a,y+.533,z+depth*j/5,.053,.704,.06,rail);
  }
}

function refuge(staticB,fine,far,site,index,r) {
  const cfg=huts[index],w=cfg.w*.5,d=cfg.d*.5,h=cfg.floors*floorH;
  const shell=staticB, wood=index===2?0x9e7957:0x79583f;
  const base=Math.max(.46,site.y-site.low+.42);
  shell.box(0,-base/2,0,2*w+.18,base,2*d+.18,0xc5bbad,'stone',.63);
  shell.box(0,.005,0,w*2+.24,.12,d*2+.24,0x9e9283);
  for(let i=0;i<cfg.floors;i++){
    const timber=index!==4&&i===cfg.floors-1,stone=index===2&&i===0;
    shell.box(0,floorH*(i+.5),0,w*2,floorH,d*2,
      timber?0xa07e5e:stone?0xdcd8ce:0xeae6db,timber?'wood':stone?'stone':'wash',.91);
    if(timber||i===0)shell.box(0,floorH*(i+1)-.046,0,w*2+.115,.104,d*2+.115,0x716252);
  }
  pitched(shell,w,d,h,cfg.rise,cfg.roof,index===4?0xe6e2d9:wood);
  // Slate-capped flues at asymmetrical intervals along the ridge.
  const count=index===2?1:2;
  for(let i=0;i<count;i++){
    const x=w*(i?-.64:.51),Z=(i?.92:-1.36),cy=h+cfg.rise+.23;
    shell.box(x,cy-.8,Z,.61,1.9,.65,0xbbad98,'stone');
    shell.box(x,cy,Z,.55,.46,.49,0x3b3a34);
    shell.box(x,cy+.24,Z,.82,.09,.84,0x65615e);
  }
  // Glazed gallery and stone stair core distinguish Auronzo. Lavaredo has
  // larch cladding; the far Locatelli refuge has the red standing-seam roof.
  for(let side=0;side<4;side++){
    const front=side===0,gable=side%2===1;
    const z=gable?w:d,span=gable?d:w,angle=side*Math.PI*.5;
    shell.turn(angle);fine.turn(angle);far.turn(angle);
    // Low masonry plinth, with an interruption for the entry steps.
    const length=front?span-.95:span;
    for(const sign of [-1,1]){
      fine.box(sign*(span-length*.5),.179,z+.037,length,.35,.089,0xaba498,'stone',.74);
      fine.box(sign*(span-length*.5),.365,z+.035,length,.061,.109,0xa8a296);
    }
    const bays=2*Math.floor(span/2.55)+1,spacing=2*(span-.4)/bays;
    for(let level=0;level<cfg.floors;level++){
      const gallery=index===0&&level===0&&front;
      const y=floorH*(level+.5)+.05,ww=gallery?spacing*.89:Math.min(1.08,spacing*.51);
      const hh=gallery?1.66:level===0?1.34:1.07;
      for(let k=0;k<bays;k++){
        const x=(k-(bays-1)/2)*spacing;
        if(front&&level===0&&k===(bays-1)/2){entry(fine,z);continue;}
        if(index===0&&k===bays-1&&front)continue;
        // Far silhouettes retain the fenestration; extra trim is only drawn nearby.
        const access=front&&level===(index===0?3:1)&&Math.abs(k-(bays-1)/2)===(index===4?3:2);
        const wy=access?level*floorH+1.14:y,wh=access?1.88:hh;
        const omitted=front&&level===0&&k===(bays+1)/2?-1:0;
        far.panel(x,wy,z+.021,ww+.105,wh+.05,0x34464b);
        const shutters=gallery?null:cfg.shutter;
        if(shutters)for(const f of [-1,1])if(f!==omitted)far.panel(x+f*(ww*.5+.287),wy,z+.023,.4,wh+.105,shutters);
        windowBay(fine,x,wy,z,ww,wh,shutters,gallery,spacing,omitted);
        if(access){
          fine.panel(x,wy-.68,z+.126,ww,.533,wood,'rail');
          fine.box(x+.359,wy-.035,z+.133,.159,.033,.072,0xb8a67e);
        }
        if(front&&level===1&&k%2===1&&Math.abs(x)>.6&&!(index===4&&k===bays-2)){
          if(access)flowerBox(fine,x,floorH+.79,z+(index===2?1.14:.93),r);
          else flowerBox(fine,x,y-hh*.5-.084,z,r);
        }
        if(gallery)fine.box(x,y+1.09,z+.38,spacing+.03,.15,.77,0x625444);
      }
    }
    if(front){
      const [cx,cy,sw,sz]=index===0?[5.1,3*floorH-.025,4.64,.94]:
        index===2?[5.03,floorH+.03,4.12,1.14]:[6.12,floorH-.055,5.56,.93];
      for(const s of [-1,1]){
        loggia(fine,s*cx,cy,z,sw,sz,index===2);
        far.box(s*cx,cy,z+sz*.5,sw+.15,.19,sz+.07,0x694b37);
        far.panel(s*cx,cy+.921,z+sz,sw+.19,.136,0x79563d);
        if(index===2)far.panel(s*cx,cy+.50,z+sz,sw,.70,0x80634c);
        else {
          const steps=Math.round(sw/1.52),stride=sw/steps;
          for(let i=0;i<=steps;i++){
            const a=s*cx-sw*.5+i*stride;
            far.panel(a,cy+.447,z+sz,.108,.837,0x604530);
            if(i<steps)for(const k of [-1,1]){
              const h=cy+.475+k*.343,q=cy+.475-k*.343,Z=z+sz+.012*k;
              far.face([a,h-.057,Z],[a+stride,q-.057,Z],[a+stride,q+.057,Z],[a,h+.057,Z],0x785844);
            }
          }
        }
      }
      far.panel(0,1.104,z+.046,1.84,2.23,0x543f2f);
    }
    if(index===0&&front){
      for(let i=0;i<cfg.floors;i++)shell.box(span-1.44,(i+.5)*floorH,z+.067,2.88,floorH,.145,0xcfcbbe,'stone');
      for(let level=0;level<cfg.floors;level++){
        windowBay(fine,span-1.44,level*floorH+1.42,z+.15,.91,1.22,null);
        far.panel(span-1.44,level*floorH+1.42,z+.178,.99,1.31,0x39474a);
      }
      shell.panel(-.8,2*floorH+.025,z+.084,7.18,.78,0xffffff,'name0');
      // A shallow metal awning shelters the ground-floor viewing gallery.
      const A=span+.31;
      shell.face([-A,2.74,z+1.13],[A,2.74,z+1.13],[A,3.18,z-.03],[-A,3.18,z-.03],0x6f7a80,'tin');
      shell.box(0,2.71,z+1.16,2*A,.125,.105,0x525353);
    }
    if(index===2&&front){
      shell.box(0,2.93,z+.069,5.1,.58,.12,0x543928);
      shell.panel(0,2.93,z+.134,5.02,.526,0xffffff,'name2');
    }
    if(gable){
      const n=index===4?4:2;
      for(let j=0;j<n;j++){
        const x=(j-(n-1)*.5)*1.94;
        windowBay(fine,x,h+1.085,z,.73,.77,cfg.shutter);
        far.panel(x,h+1.085,z+.023,1.17,.78,index===4?cfg.shutter:0x37413b);
      }
      if(index===4){
        shell.panel(0,h+.047,z+.065,5.6,.56,0xffffff,side===1?'name4':'name5');
        for(const j of [-1,1])windowBay(fine,j*.78,h+3.01,z,.53,.64,cfg.shutter);
      }
    }
    if(side%2===0){
      for(const j of [-1,1]){
        fine.box(j*(span-.21),h*.5,z+.125,.102,h,.105,0x737475);
        for(let n=0;n<cfg.floors;n++)fine.box(j*(span-.21),n*floorH+.46,z+.122,.14,.066,.125,0x464944);
      }
      // Folded zinc ridges, continuous drip edge and bracketed gutter elbows.
      const lipY=h-.47*cfg.rise/d;
      for(let u=21;u<507;u+=25){
        const x=(2*(u-5)/502-1)*(span+.47);
        const A=[x-.026,lipY+.005,z+.47],B=[x+.026,lipY+.005,z+.47];
        const C=[x,lipY+.048,z+.47],P=h+cfg.rise;
        fine.face(A,C,[x,P+.045,0],[x-.026,P+.005,0],cfg.roof,'tin',.69);
        fine.face(C,B,[x+.026,P+.005,0],[x,P+.045,0],cfg.roof,'tin');
      }
      fine.box(0,lipY-.057,z+.546,span*2+.93,.135,.077,0x5d605c);
      for(const s of [-1,1]){
        const x=s*(span-.21);
        fine.box(x,lipY-.105,z+.32,.143,.118,.491,0x626460);
        fine.box(x,.107,z+.183,.141,.136,.242,0x575957);
      }
      // Snow-retention rail and iron stanchions on the lower roof apron.
      const railZ=z-.41,railY=h+.41*cfg.rise/d+.142;
      fine.box(0,railY,railZ,span*2-.28,.055,.055,0x665d55);
      for(let x=-span+.28;x<span;x+=1.27)fine.box(x,railY-.079,railZ,.042,.204,.049,0x6c635c);
      for(let x=-span+.16;x<span;x+=.77)fine.box(x,h-.24,z+.185,.12,.16,.525,0x64513e);
    }
  }
  shell.turn();fine.turn();
  if(index===4){
    // Low ribbon dormers sit on the red roof.
    for(let k=0;k<2;k++){
      const x=k?3.16:-4.7, z=d*.53, y=h+cfg.rise*(1-z/d)-.12, w0=k?3.54:1.94;
      shell.box(x,y+.37,z-.5,w0,1.02,1.35,0x9b4235);
      shell.box(x,y+.905,z-.45,w0+.25,.135,1.6,0x9d5243);
      const a=x-(w0+.25)*.5,b=x+(w0+.25)*.5,t=y+.984;
      shell.face([a,t,z+.35],[b,t,z+.35],[b,t,z-1.25],[a,t,z-1.25],0x9d5243,'tin');
      for(let j=0;j<(k?4:2);j++){
        const cx=x+(j-(k?1.5:.5))*.76;
        shell.panel(cx,y+.48,z+.188,.565,.53,0x362e2a);
        fine.panel(cx,y+.48,z+.2,.48,.455,0xf8efeb,'glass');
      }
    }
    shell.panel(0,floorH+.08,d+.07,5.21,.58,0xffffff,'name4');
  }
  // Benches against the façade, away from the route corridor.
  for(const sign of [-1,1]){
    const x=sign*w*.52,z=d+.57;
    for(const l of [-1,1])fine.box(x+l*.79,-.015,z,.115,.96,.44,0x5e4938);
    for(let j=0;j<3;j++)fine.box(x,.476,z+(j-1)*.151,2.21,.095,.138,0xa27e57,'rail');
    for(const l of [-1,1])fine.box(x+l*.76,.63,z-.245,.081,.62,.073,0x644c39);
    fine.box(x,.846,z-.25,2.18,.226,.071,0x9e7854,'rail');
    fine.box(x,.29,z,1.64,.104,.093,0x644831,'rail');
    for(const l of [-1,1])for(const t of [-1,1])fine.panel(x+l*.755,.846+t*.055,z-.211,.021,.022,0x483e32);
  }
}

function chapel(b,f,site) {
  const w=huts[1].w*.5,d=huts[1].d*.5,base=Math.max(.38,site.y-site.low+.29);
  b.box(0,.51-base*.5,0,2*w+.05,base+1.02,2*d+.05,0xd1c3ad,'stone',.71);
  b.box(0,2.025,0,2*w,2.05,2*d,0xe8e4da,'wash');
  pitched(b,d,w,3.05,2.75,0x888982,0x5f4736,Math.PI*.5);
  const X=0xe1b26c;
  b.box(0,4.12,d+.067,.134,1.49,.095,X);
  b.box(0,4.41,d+.067,.97,.121,.095,X);
  // Pointed portal with timber reveals and a black iron grille.
  for(const [z,hw,y,apex,tint] of [[d+.047,.7,1.98,2.83,0x786651],[d+.068,.565,1.91,2.64,0x29251f]]){
    b.panel(0,y*.5,z,hw*2,y,tint);
    b.face([-hw,y,z],[hw,y,z],[0,apex,z],null,tint);
  }
  for(let j=-4;j<=4;j++){
    const h=2.56-Math.abs(j)*.145;
    f.box(j*.116,h*.5,d+.105,.029,h,.035,0x665f54);
  }
  for(const s of [-1,1]){
    f.box(s*.687,.98,d+.043,.189,1.98,.102,0x9a8566,'stone');
    f.box(s*.69,1.96,d+.074,.268,.118,.175,0xb4a18a);
    f.box(s*.677,.11,d+.067,.281,.249,.156,0xad9a81);
  }
  for(const y of [.45,1.76])f.box(0,y,d+.101,1.12,.055,.05,0x665e54);
  f.box(0,-.041,d+.3,2,.1,.6,0xb2aba0);
  for(const sign of [-1,1]){
    f.turn(sign*Math.PI/2);
    for(const x of [-1.76,1.59])windowBay(f,x,1.99,w,.58,.82,null);
  }f.turn();
  b.box(1.79,1.89,d+.065,.62,.36,.09,0x554235);
  f.panel(1.79,1.89,d+.12,.55,.128,0xffffff,'name1');
  // Offset stone campanile and open bell chamber.
  const x=2.55,z=-2.69;
  b.box(x,2.70-base*.5,z,.98,5.4+base,1.08,0xbeb5a2,'stone');
  b.box(x,5.34,z,1.15,.19,1.22,0xe2d7c2);
  for(const i of [-1,1])for(const j of [-1,1])b.box(x+i*.39,6.035,z+j*.43,.23,1.21,.23,0xf1eee1);
  b.box(x,6.67,z,1.067,.25,1.14,0xf1eee1);
  b.face([x-.54,6.77,z+.57],[x+.54,6.77,z+.57],[x,7.42,z+.57],null,0xf1eee1);
  b.face([x+.54,6.77,z-.57],[x-.54,6.77,z-.57],[x,7.42,z-.57],null,0xf1eee1);
  for(const s of [-1,1]){
    b.face([x+s*.72,6.61,z-s*.74],[x+s*.72,6.61,z+s*.74],[x,7.46,z+s*.74],[x,7.46,z-s*.74],0x564538,'tin');
    b.box(x+s*.7,6.6,z,.12,.1,1.53,0x514536);
  }
  b.box(x,6.12,z,.084,.78,.073,0x484234);
  const bell=[[.045,6.17],[.123,6.10],[.146,5.91],[.195,5.81],[.229,5.78],[.229,5.745]];
  for(let i=0;i<12;i++)for(let j=1;j<bell.length;j++){
    const section=(k,l)=>[x+bell[l][0]*Math.sin(k*TAU/12),bell[l][1],z+bell[l][0]*Math.cos(k*TAU/12)];
    b.face(section(i,j),section(i+1,j),section(i+1,j-1),section(i,j-1),j===4?0xa08a57:0x766141);
  }
  b.box(x,5.75,z,.058,.225,.061,0x4c412d);
  b.box(x,5.648,z,.085,.089,.084,0x604f37);
  b.box(x,7.74,z,.063,.79,.075,0x494238);b.box(x,7.9,z,.51,.063,.075,0x494238);
}

// Canonical path arclength and smoothed local tangent. This keeps the signs
// on the shoulder, even where the source track has a sharp pen stroke.
function routePath(terrain) {
  const path=[terrain.trail,terrain.route,terrain.waypoints].find(a=>Array.isArray(a)&&a.length>1)||[];
  const nodes=path.filter(p=>finite(p.x)&&finite(p.z));let length=0;
  const arc=nodes.map((p,i)=>i?length+=dist(p,nodes[i-1]):0);
  function point(m) {
    m=clamp(m,0,length);let i=0,j=nodes.length-1;
    while(j-i>1){const k=(i+j)>>1;if(arc[k]<m)i=k;else j=k}
    const t=(m-arc[i])/(arc[j]-arc[i]||1),a=nodes[i],b=nodes[j];
    return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
  }
  function at(m) {
    const a=point(m-4),b=point(m+4),d=dist(a,b)||1;
    return {...point(m),dx:(b.x-a.x)/d,dz:(b.z-a.z)/d};
  }
  function nearest(p){
    let m=0,best=Infinity;
    for(let i=0;i<nodes.length;i++){const d=dist(p,nodes[i]);if(d<best){best=d;m=arc[i]}}
    return m;
  }
  return {length,at,nearest};
}
function placeHut(terrain,p,marker,index,track,arc) {
  const {w,d}=huts[index],hx=w*.5,hz=d*.5;
  const compact=index===1,anchor=compact?hz+3.45:hz+4.12;
  const clearance=compact?2.7:3.35;
  const samples=[];
  for(let m=Math.max(0,arc-53);m<Math.min(track.length,arc+53);m+=1.75)samples.push(track.at(m));
  samples.push(marker,...(terrain.start?[terrain.start]:[]));
  let best=Infinity,site;
  // Prefer a level site close to the path. Check the actual curved centreline,
  // not just distance to one waypoint, before committing an oriented footprint.
  for(const flank of [1,-1])for(const lateral of [anchor,anchor+.92,anchor+2.8,anchor+6.2])
  for(const along of [0,-3,3,-6,6])for(const turn of [0,-.14,.14,-.29,.29]){
    let x=p.x+along*p.dx-lateral*p.dz*flank,z=p.z+along*p.dz+lateral*p.dx*flank;
    const yaw=Math.atan2(p.dz*flank,-p.dx*flank)+turn,c=Math.cos(yaw),s=Math.sin(yaw);
    if(samples.some(q=>Math.abs((q.x-x)*c-(q.z-z)*s)<hx+clearance&&Math.abs((q.x-x)*s+(q.z-z)*c)<hz+clearance))continue;
    let low=Infinity,top=-Infinity;
    for(const ix of [-hx,0,hx])for(const iz of [-hz,0,hz]){
      const y=terrain.height(x+ix*c+iz*s,z-ix*s+iz*c);
      low=Math.min(low,y);top=Math.max(top,y);
    }
    const entry=terrain.height(x+(hz+.6)*s,z+(hz+.6)*c);
    const y=Math.max(top-.26,entry+.10);
    let cost=(top-low)*2.1+Math.abs(y-entry)*3.25+(lateral-anchor)*.69+Math.abs(turn)*.89+Math.abs(along)*.14;
    if(index===0)cost+=Math.max(0,along+3)*.28+(z<marker.z?.78:0);
    if(cost<best){best=cost;site={x,y,z,yaw,low,hx,hz,height:index===1?8.22:huts[index].floors*floorH+huts[index].rise+.48}}
  }
  return site;
}

function direction(b,index,forward) {
  const brown=0x927255,red=0xb33225;
  b.box(0,.962,0,.122,2.76,.121,brown,'wood',.56);
  b.box(0,2.35,0,.142,.045,.15,0x74675a);
  b.box(0,.13,0,.15,.36,.15,0x878477);
  b.box(0,1.28,0,.128,.087,.128,0xeee7d8);
  b.box(0,1.193,0,.128,.087,.128,red);
  // Point along the track in world space; the reverse face is legible too.
  function arrow(height,sign,dest){
    const w=.735,h=.163,offset=.272;
    b.box(offset*sign,height,.086,w,h,.047,0xd1c6ab);
    for(const side of [1,-1]){
      b.turn(side===1?0:Math.PI);
      const a=sign*side,m=offset*a,z=side*.086+.026;
      b.panel(m,height,z,w,h,0xffffff,'dir'+dest);
      const root=a*(offset+w*.5-.005),tip=root+.121*a;
      b.face([root,height-h*.5*a,z],[tip,height,z],[root,height+h*.5*a,z],null,red);
      for(const y of [-.044,.044])b.panel(.009*a,height+y,z+.003,.017,.017,0x544942);
    }
    b.turn();
    const x=sign*(offset+w*.5),y=height;
    for(const k of [-1,1])b.face([x,y+k*h*.5,.062],[x,y+k*h*.5,.111],[x+sign*.122,y,.111],[x+sign*.122,y,.062],red);
  }
  if(index===3){
    // A separate enamel plate identifies the saddle, in Italian and German.
    b.box(0,1.711,.089,.473,.138,.041,0x786953);
    for(const a of [0,Math.PI]){
      b.turn(a);b.panel(0,1.711,a===0?.113:-.064,.463,.128,0xffffff,'pass');
      for(const x of [-.222,.222])b.box(x,1.725,a===0?.116:-.058,.009,.01,.008,0x71695d);
    }
    b.turn();
  }
  if(index<4)arrow(2.177,forward,index+1);
  if(index>0)arrow(index===4?2.177:1.972,-forward,index-1);
  if(index===0)arrow(1.972,forward,2);
  if(index===4)arrow(1.972,-forward,2);
}
// Each boulder has a deliberately planar chipped face: the 15 × 8 cm blaze
// belongs to the stone rather than hovering in the air on a billboard.
function paintedRock(b,r,number) {
  const size=.79+r()*.53,h=(.46+.26*r())*size,d=.24*size,w=(.37+.16*r())*size;
  const tint=[0xbdb5a6,0xd2c9b7,0xc7c0b0,0xe0d7c5][Math.floor(r()*4)];
  const vertices=[[-w*.95,-.24,d],[w,-.22,d],[w*.57,h*.77,d],[-w*.37,h*.89,d],
    [-w*1.15,-.23,-d*.16],[-w*.76,h*.67,-d*.92],[w*.27,h*.82,-d*.94],[w*1.13,-.26,-d*1.13]];
  function f(a,c,e,g){b.face(vertices[a],vertices[c],vertices[e],g===undefined?null:vertices[g],tint,'rock',.63)}
  f(0,1,2,3);f(3,2,6,5);f(1,7,6,2);f(4,0,3,5);f(7,4,5,6);
  const t=.041,u=.077;
  b.face([-u,h*.5-t,d+.004],[u*.91,h*.52-t,d+.004],[u,h*.52+t,d+.004],[-u*.96,h*.5+t,d+.004],0xf7f0e3,number?'101':'blaze');
}

// Two folded wings, a forked tail and a small golden bill. The birds bank
// along warm updrafts, rather than tracking the camera or flapping in sync.
function choughs(T,terrain,group) {
  const bodies=[],material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  for(let i=0;i<3;i++){
    const bird=new T.Group(),base=builder(T,{none:[0,0,0,0]},material);
    bird.name='Gracchio alpino';
    base.face([-.047,0,.12],[.047,0,.12],[.055,.027,-.115],[-.055,.027,-.115],0x222426);
    base.face([-.049,0,.08],[.049,0,.08],[.078,.019,.23],[-.078,.019,.23],0x181919);
    base.face([-.034,.018,-.115],[.034,.018,-.115],[0,.019,-.19],null,0xd8972f);
    const wing=builder(T,{none:[0,0,0,0]},material);
    wing.face([.012,0,.077],[.229,.009,.092],[.224,.019,-.088],[.02,.015,-.087],0x292b2c);
    wing.face([.229,.009,.092],[.413,.029,.074],[.377,.017,-.044],[.224,.019,-.088],0x1d2021);
    for(let j=0;j<4;j++)wing.face([.327,0,.059-.028*j],[.438-.005*j,.023,.114-.041*j],[.34,.018,.018-.025*j],null,0x202021);
    const left=wing.result('Ala',false),right=left.clone();
    right.scale.x=-1;bird.add(base.result('Corpo',false),left,right);group.add(bird);
    bodies.push({bird,left,right});
  }
  const anchor={x:0,y:0,z:0};let initialized=false;
  function position(x,z) {
    if(!initialized||dist(anchor,{x,z})>178){
      initialized=true;
      anchor.x=x+34;anchor.z=z-27;
      anchor.y=Math.max(terrain.height(x,z),terrain.height(anchor.x,anchor.z))+33;
      for(const [dx,dz] of [[36,0],[-36,0],[0,27],[0,-27]])anchor.y=Math.max(anchor.y,terrain.height(anchor.x+dx,anchor.z+dz)+13);
    }
  }
  function fly(t) {
    for(let i=0;i<bodies.length;i++){
      const {bird,left,right}=bodies[i];
      const f=t*(.209+.027*i)+i*2.66, k=1-i*.123,flap=Math.max(0,Math.sin(.86*t+2*i)-.65);
      bird.position.set(anchor.x+33*k*Math.sin(f),anchor.y+i*3+3*Math.sin(f*1.37+i),anchor.z+24*k*Math.cos(f));
      bird.rotation.order='YXZ';bird.rotation.y=Math.atan2(-33*Math.cos(f),24*Math.sin(f));
      bird.rotation.z=-.19-.18*Math.cos(f+.31*i);bird.rotation.x=.058*Math.cos(1.37*f+i);
      left.rotation.z=.063+.093*Math.cos(f*2)+flap*Math.sin(t*21+2*i);
      right.rotation.z=-left.rotation.z;
    }
  }
  return {position,fly,material};
}

export function createRoute(T,scene,terrain,initialQuality='high') {
  const group=new T.Group();scene.add(group);group.name='Sentiero 101 • Tre Cime di Lavaredo';
  const {tex,map,pack}=surfaces(T),material=new T.MeshStandardMaterial({map,roughness:1,vertexColors:true,side:T.DoubleSide});
  let quality='',surface=null;const micro={value:null};
  material.name='Tre Cime • plaster, timber, paint & limestone';
  const farPaint=material.clone();farPaint.name='Tre Cime • distant window panels';
  // At a long view the hardware depth buffer cannot distinguish wood panels
  // centimetres ahead of the wall. Draw only this distant batch biased toward
  // the viewer. Real window frames replace it completely on approach or zoom.
  farPaint.polygonOffset=true;farPaint.polygonOffsetFactor=-.22;farPaint.polygonOffsetUnits=-5;
  const cold={value:0};
  function setWinter(enabled){cold.value=Number.isFinite(enabled)?clamp(enabled,0,1):enabled?1:0;}
  for(const mat of [material,farPaint]) routeUltraShader(mat,()=>quality,micro,cold);
  let lastX=NaN,lastZ=NaN,lastOptics=1;
  function setQuality(next='high'){
    if(next!=='low'&&next!=='ultra')next='high';
    if(next===quality)return;
    quality=next;
    if(next!=='low'&&!surface)surface=pack();
    if(next==='ultra'&&map&&!micro.value)micro.value=routeDetail(T);
    const aniso=next==='ultra'?16:next==='high'?8:2,data=next==='low'?null:surface;
    for(const tex of [map,data])if(tex&&tex.anisotropy!==aniso){tex.anisotropy=aniso;tex.needsUpdate=true;}
    for(const mat of [material,farPaint]){
      mat.bumpMap=data;mat.roughnessMap=data;mat.metalnessMap=data;
      mat.bumpScale=.047;mat.metalness=data ? .66 : 0;mat.needsUpdate=true;
    }
    if(finite(lastX)&&finite(lastZ))update(lastX,lastZ,1,lastOptics);
  }
  const build=()=>builder(T,tex,material);
  const track=routePath(terrain),markers=terrain.waypoints||[],r=rand(311019);
  const draw=[],obstacles=terrain.obstacles??=[],solids=[];
  const set=(mesh,p,yaw,distance,shadow,near=0)=>{
    mesh.position.set(p.x,p.y??terrain.height(p.x,p.z),p.z);mesh.rotation.y=yaw;
    mesh.updateMatrix();mesh.matrixAutoUpdate=false;
    draw.push({mesh,p,d2:distance*distance,near:near*near,shadow:shadow*shadow});group.add(mesh);
  };
  if(track.length>0){
    for(let n=0;n<Math.min(5,markers.length);n++){
      const waypoint=markers[n],m=track.nearest(waypoint),v=track.at(m);
      let flank=n%2?1:-1;
      if(huts[n]){
        const place=placeHut(terrain,v,waypoint,n,track,m);
        if(place){
          const b=build(),fine=build();
          if(n===1)chapel(b,fine,place);
          else {
            const far=builder(T,tex,farPaint);
            refuge(b,fine,far,place,n,r);
            set(far.result('Finestre lontane • '+(waypoint.name||'Rifugio'),false),place,place.yaw,2200,0,210);
          }
          set(b.result(waypoint.name||'Rifugio'),place,place.yaw,7500,180);
          set(fine.result('Serramenti • '+(waypoint.name||'Rifugio')),place,place.yaw,210,75);
          const footprint={...place,hx:place.hx+.11,hz:place.hz+.15};
          obstacles.push(footprint);solids.push(footprint);
          flank=(place.x-v.x)*v.dz-(place.z-v.z)*v.dx>0?1:-1;
        }
      }
      const p=track.at(m+(n===0?7:n===4?-3:1));
      const sign={x:p.x-flank*p.dz*2.26,z:p.z+flank*p.dx*2.26};
      const pole=build();
      direction(pole,n,-flank);
      const yaw=Math.atan2(flank*p.dz,-flank*p.dx)+.56*flank;
      set(pole.result('Segnavia • 101'),sign,yaw,277,86);
    }
    const arcs=markers.map(p=>track.nearest(p));
    let count=0;
    for(let m=16;m<track.length;m+=57+r()*52){
      if(arcs.some(x=>Math.abs(x-m)<10))continue;
      const p=track.at(m),sgn=(count++%2?1:-1),off=sgn*(2.31+r()*.66);
      const rock=build();paintedRock(rock,r,count%4===1);
      const q={x:p.x-off*p.dz,z:p.z+off*p.dx};
      const yaw=Math.atan2(p.dz*sgn,-p.dx*sgn)+sgn*(.67+r()*.46);
      set(rock.result('Bollo bianco-rosso'),q,yaw,163,68);
    }
  }
  const birds=choughs(T,terrain,group);
  function update(x,z,dt,opticsZoom=1){
    lastX=x;lastZ=z;lastOptics=opticsZoom;
    const zoom=finite(opticsZoom)?clamp(opticsZoom,1,3.4)**2:1;
    const detail=quality==='ultra'?1.89:quality==='low' ? .485 : 1;
    for(const item of draw){
      const d=(item.p.x-x)**2+(item.p.z-z)**2,bound=item.d2===44100?detail:1;
      item.mesh.visible=d<item.d2*zoom*bound&&d>=item.near*zoom*detail;item.mesh.castShadow=d<item.shadow;
    }
    birds.position(x,z);
    if(dt===0)birds.fly(0);
  }
  function dispose() {
    group.removeFromParent();
    const used=new Set();
    group.traverse(o=>{if(o.geometry)used.add(o.geometry)});
    used.forEach(g=>g.dispose());material.dispose();farPaint.dispose();map?.dispose();surface?.dispose();micro.value?.dispose();birds.material.dispose();
    for(const s of solids){const i=obstacles.indexOf(s);if(i>=0)obstacles.splice(i,1)}
  }
  const start=terrain.start||markers[0]||{x:0,z:0};
  setQuality(initialQuality);update(start.x,start.z,0);
  return {group,update,animate:birds.fly,checkPoints:markers,setQuality,setWinter,dispose};
}

// All sound is made on-device after a gesture. No microphone, network,
// timers driving footfalls, or auto-start when the title screen appears.
export function createAmbience(terrain=null) {
  let audio,master,wind,air,gust,crunch,steps=[],on=false,lastPulse=-1,landed=true;
  let quietTimer=0,phase=0,change=0,lastStep=-2,lastSeed=0,offPath=0;
  const r=rand(1776);
  function filters(source,type,f,q,dest) {
    const node=audio.createBiquadFilter();node.type=type;node.frequency.value=f;node.Q.value=q;
    source.connect(node);node.connect(dest);return node;
  }
  function source(buffer,channel,gain){
    const s=audio.createBufferSource();s.buffer=buffer;s.loop=true;
    const g=audio.createGain();g.gain.value=gain;
    s.connect(g);g.connect(channel);s.start();return g;
  }
  function windNoise() {
    const sr=audio.sampleRate,n=Math.floor(sr*5.31),b=audio.createBuffer(2,n,sr);
    // Filtered pressure fluctuations, with natural stereo correlation. 
    const left=b.getChannelData(0),right=b.getChannelData(1);
    let low=0,middle=0,high=0,side=0;
    for(let i=0;i<n;i++){
      const v=r()*2-1;
      low=low*.997+v*.025;middle=middle*.966+v*.067;high=high*.815+v*.093;
      side=side*.946+(r()*2-1)*.092;
      const p=(low+middle+high)*.58,edge=Math.min(i/140,(n-i)/140,1);
      left[i]=(p+side*.49)*edge;right[i]=(p-side*.49)*edge;
    }return b;
  }
  function stepBuffer(id,gravel){
    const sr=audio.sampleRate,b=audio.createBuffer(1,Math.ceil(sr*.33),sr),x=b.getChannelData(0);
    let bass=0,body=0,grain=0,prev=0;
    const pitch=80+r()*26;
    for(let i=0;i<x.length;i++){
      const t=i/sr,k=r()*2-1;
      bass=bass*.984+.104*k;body=body*.88+.196*k;grain=grain*.45+.42*k;
      const heel=Math.min(1,t*360)*Math.exp(-t*(21+id*.66));
      const toe=Math.min(1,Math.max(0,(t-.064)*72))*Math.exp(-Math.max(0,t-.069)*17);
      const impact=Math.sin(TAU*(pitch*t-73*t*t))*.146;
      x[i]=((bass*.95+body*.51+impact)*heel+
           ((grain-prev)*(gravel?.21:.055)+body*.29)*(.63*heel+.67*toe)+bass*.31*toe);
      prev=grain;
    }
    const clicks=gravel?39:10;
    for(let j=0;j<clicks;j++){
      const t=.009+r()**1.6*.176,at=Math.round(sr*t),freq=390+4750*r(),amp=.035+.095*r();
      for(let n=0;n<sr*.021;n++){
        const d=n/sr;
        x[at+n]+=amp*Math.min(1,n/6)*Math.exp(-d*212)*(.57*Math.sin(TAU*d*freq)+.82*r()-.41);
      }
    }
    return b;
  }
  function setup(Ctx) {
    audio=new Ctx();
    master=audio.createGain();master.gain.value=0;master.connect(audio.destination);
    air=audio.createGain();air.gain.value=.136;
    const high=filters(air,'highpass',71,.5,master);
    const low=audio.createGain();low.gain.value=.72;
    gust=filters(low,'lowpass',650,.48,air);
    wind=source(windNoise(),low,.95);
    crunch=audio.createGain();crunch.gain.value=.49;crunch.connect(master);
    for(let i=0;i<10;i++)steps.push(stepBuffer(i%5,i<5));
    if(typeof document!=='undefined')document.addEventListener('visibilitychange',visibility);
  }
  function visibility() {
    if(!audio||!on)return;
    if(document.hidden){audio.suspend?.()?.catch?.(()=>{});lastPulse=-1}
    else audio.resume?.()?.catch?.(()=>{});
  }
  function enable(){
    const Ctx=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Ctx)return false;
    if(!audio){try{setup(Ctx)}catch{audio=null;return false}}
    clearTimeout(quietTimer);on=true;lastPulse=-1;
    master.gain.cancelScheduledValues(audio.currentTime);
    master.gain.setTargetAtTime(.72,audio.currentTime,.18);
    return audio.resume?.();
  }
  function stop(){
    on=false;lastPulse=-1;
    if(!audio||audio.state==='closed')return;
    master.gain.cancelScheduledValues(audio.currentTime);
    master.gain.setTargetAtTime(0,audio.currentTime,.038);
    clearTimeout(quietTimer);
    quietTimer=setTimeout(()=>{if(!on&&audio?.state==='running')audio.suspend()?.catch?.(()=>{});},210);
  }
  function foot(s,strong) {
    if(audio.currentTime-lastStep<.132)return;
    lastStep=audio.currentTime;
    let id=(lastSeed+1+Math.floor(r()*4))%5;lastSeed=id;
    const sample=audio.createBufferSource();sample.buffer=steps[id+(offPath>.48?5:0)];
    sample.playbackRate.value=(strong?.87:1.02)+.097*(r()-.5)+(s.running?.048:0);
    const g=audio.createGain();
    g.gain.value=strong?.97:(.41+clamp((s.speed||0)*.105,0,.43))*(.86+.19*r());
    sample.connect(g);
    if(audio.createStereoPanner){
      const pan=audio.createStereoPanner();pan.pan.value=lastPulse===1?.126:-.126;
      g.connect(pan);pan.connect(crunch);
    }else g.connect(crunch);
    sample.start();
  }
  function update(dt,s) {
    if(!on||!audio||audio.state!=='running'||!s)return;
    phase+=dt;change-=dt;
    if(change<=0){
      change=.13;
      const exposed=clamp(((s.y??2250)-1830)/550,0,1);
      const breeze=.53+.22*Math.sin(phase*.44)+.14*Math.sin(phase*.73+1.3)+.08*Math.sin(phase*1.8);
      wind.gain.setTargetAtTime(.49+breeze*.71+exposed*.19,audio.currentTime,.19);
      gust.frequency.setTargetAtTime(270+exposed*260+breeze*570,audio.currentTime,.31);
      air.gain.setTargetAtTime(.074+exposed*.073+(s.running?.022:0),audio.currentTime,.26);
      if(terrain?.pathDistance&&finite(s.x)&&finite(s.z))offPath=clamp((terrain.pathDistance(s.x,s.z)-1.35)*.86,0,1);
    }
    const step=finite(s.stride)?Math.floor(((s.stride+Math.PI*.51)%TAU)/Math.PI):
      Math.floor((s.distance??0)/.8)%2;
    if(s.grounded!==false){
      if(!landed)foot(s,true);
      else if(lastPulse>=0&&lastPulse!==step&&s.speed>.285)foot(s,false);
    }
    landed=s.grounded!==false;lastPulse=step;
  }
  function dispose(){
    clearTimeout(quietTimer);on=false;
    if(typeof document!=='undefined')document.removeEventListener('visibilitychange',visibility);
    audio?.close?.()?.catch?.(()=>{});audio=null;steps=[];
  }
  return {enable,update,stop,dispose};
}
