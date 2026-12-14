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
  mat.customProgramCacheKey=()=>preset()==='ultra'?'via101-surface-ultra-b':'via101-exterior-b';
  mat.onBeforeCompile=shader=>{
    // Use the existing roof UVs for a broken snow blanket. Window, stone,
    // timber and signage ranges stay untouched. No additional texture fetch.
    shader.uniforms.uHutCold=cold;
    shader.vertexShader='attribute float routeFace; varying float vRouteFace;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n vRouteFace=routeFace;');
    shader.fragmentShader='uniform float uHutCold; varying float vRouteFace;\n'+shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        // Prevent centimetre-thin opposite skins sharing one distant depth
        // value. Distinct from an offset: terrain still occludes the hut.
        if(vRouteFace>.5&&!gl_FrontFacing)discard;
        // Roof ribs are represented by mipmapped standing seams when the
        // hardware can't separate both surfaces (narrow scope included).
        if(vRouteFace>1.5&&vViewPosition.z>115.)discard;
      `).replace(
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
  const positions=[],colors=[],uvs=[],sideFlags=[],cache=new Map();
  let c=1,s=0,sideFlag=0;
  function turn(yaw=0){c=Math.cos(yaw);s=Math.sin(yaw)}
  function vertex(p,color,u,v,ao=1) {
    positions.push(p[0]*c+p[2]*s,p[1],p[2]*c-p[0]*s);
    colors.push(color.r*ao,color.g*ao,color.b*ao);
    uvs.push(u,v);sideFlags.push(sideFlag);
  }
  function face(a,b,e,d,tint=0xffffff,kind='none',shade=1,mirror=false,crop=1) {
    const saved=sideFlag;let flipped=false;
    if(kind==='tin'){
      const up=(b[2]-a[2])*(e[0]-a[0])-(b[0]-a[0])*(e[2]-a[2]);
      if(Math.abs(up)>1.e-6){
        flipped=up<0;
        sideFlag=Math.max(1,sideFlag);
      }
    }
    let color=cache.get(tint);
    if(!color){color=new T.Color(tint);cache.set(tint,color);}
    let [u,v,w,h]=tex[kind]||tex.none;
    if(mirror){const tmp=w;w=u;u=tmp}
    if(crop<1)h=v+(h-v)*crop;
    vertex(a,color,u,v,shade);
    if(flipped){
      vertex(e,color,d?w:(u+w)/2,h);vertex(b,color,w,v,shade);
      if(d){vertex(a,color,u,v,shade);vertex(d,color,u,h);vertex(e,color,w,h);}
    } else {
      vertex(b,color,w,v,shade);vertex(e,color,d?w:(u+w)/2,h);
      if(d){vertex(a,color,u,v,shade);vertex(e,color,w,h);vertex(d,color,u,h);}
    }
    sideFlag=saved;
  }
  function under(a,b,e,d,tint,kind,shade=1){
    const up=(b[2]-a[2])*(e[0]-a[0])-(b[0]-a[0])*(e[2]-a[2]);
    if(up>0){if(d)[b,d]=[d,b];else [b,e]=[e,b];}
    sideFlag=1;face(a,b,e,d,tint,kind,shade);sideFlag=0;
  }
  function seam(...args){
    sideFlag=2;face(...args);sideFlag=0;
  }
  function panel(x,y,z,w,h,tint,kind,shade=1,mirror=false) {
    const a=w/2,b=h/2;
    face([x-a,y-b,z],[x+a,y-b,z],[x+a,y+b,z],[x-a,y+b,z],tint,kind,shade,mirror);
  }
  function box(x,y,z,w,h,d,tint,kind='none',shade=1,skip=0) {
    sideFlag=1;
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
    if(!(skip&1))side(a,q,b,q);if(!(skip&2))side(b,p,a,p);
    if(!(skip&4))side(b,q,b,p);if(!(skip&8))side(a,p,a,q);
    if(!(skip&16))face([a,t,q],[b,t,q],[b,t,p],[a,t,p],tint);
    if(!(skip&32))face([a,l,p],[b,l,p],[b,l,q],[a,l,q],tint);
    sideFlag=0;
  }
  function result(name,cast=true) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    g.setAttribute('routeFace',new T.Uint8BufferAttribute(sideFlags,1));
    g.computeVertexNormals();g.computeBoundingSphere();
    const mesh=new T.Mesh(g,material);mesh.name=name;
    mesh.castShadow=cast;mesh.receiveShadow=true;return mesh;
  }
  // UV window for each reveal strip, preserving the continuous wall material.
  function aurWall(a,b,x0,y0,x1,y1,paint,kind,flip){
    const [x,y,z]=a,[X,Y]=b;
    const [u0,v0,u1,v1]=tex[kind]||tex.none;
    const cu=q=>(flip?u1:u0)+(flip?u0-u1:u1-u0)*(q-x0)/(x1-x0);
    const cv=q=>v0+(v1-v0)*(q-y0)/(y1-y0);
    let color=cache.get(paint);if(!color){color=new T.Color(paint);cache.set(paint,color)}
    const add=(xx,yy)=>vertex([xx,yy,z],color,cu(xx),cv(yy),.96);
    add(x,y); add(X,y); add(X,Y); add(x,y); add(X,Y); add(x,Y);
  }
  return {face,box,panel,turn,result,aurWall,under,seam};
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
    b.under([-H,Y-.16,D],[-H,peak-.16,0],[H,peak-.16,0],[H,Y-.16,D],wood,'wood');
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

// High-saddle lodge: individual punched window openings, a glazed refectory,
// a limestone stair core and a projecting timber headhouse. Coordinates are
// local metres; the three regular route batches still serve every distance.
function buildAuronzo(shell,fine,far,site,r){
  const cfg=huts[0],w=cfg.w*.5,d=cfg.d*.5,H=cfg.floors*floorH,P=H+cfg.rise;
  const walnut=0x69452e,oak=0x916947,bronze=0x725d46,pine=0x44634e,trim=0xefe6d3;
  const stone=0xc5bfb4,metal=0x676860,shadow=0x453b32,roof=0x849093;
  const random=rand(0xa0720), base=Math.max(.46,site.y-site.low+.42);
  const beam=(b,x0,y0,x1,y1,z,r,tint,kind='rail')=>{
    const n=r/(2*Math.hypot(x1-x0,y1-y0)),a=(y1-y0)*n,l=(x0-x1)*n;
    b.face([x0+a,y0+l,z],[x1+a,y1+l,z],[x1-a,y1-l,z],[x0-a,y0-l,z],tint,kind,.87);
  };
  const q=(b,x0,y0,x1,y1,z,tint,kind='none')=>b.panel((x0+x1)*.5,(y0+y1)*.5,z,x1-x0,y1-y0,tint,kind);
  shell.box(0,-base*.5,0,w*2+.19,base,d*2+.19,stone,'stone',.68);
  shell.box(0,.016,0,w*2+.21,.085,d*2+.21,0x8c8275);
  for(let j=0;j<4;j++){
    // The backing wall lies BEHIND the glass. Near fields form true reveals;
    // from the next ridge a simpler timber/stone silhouette closes the hull.
    shell.box(0,(j+.5)*floorH,0,w*2-.42,floorH,d*2-.42,
      j===3?0xa07b56:0xe9e4d7,j===3?'wood':'wash',.89);
    if(j===0||j===2||j===3)shell.box(0,(j+1)*floorH-.06,0,2*w+.105,.108,2*d+.105,j===2?walnut:0x786552);
  }
  pitched(shell,w,d,H,cfg.rise,roof,walnut);
  // Two slate-capped flues with pierced cowls, weathered collars and flashings.
  for(const [x,z] of [[-6.27,-.88],[6.24,1.45]]){
    const y=P+.175;
    shell.box(x,y-.93,z,.72,2.03,.76,0xc3bdb1,'stone');
    shell.box(x,y,z,.835,.108,.874,0x5d5852);
    shell.box(x,y+.15,z,.45,.23,.49,0x272826);
    shell.box(x,y+.314,z,.91,.106,.96,metal);
    for(const a of [-1,1])for(const b of [-1,1])fine.box(x+a*.302,y+.17,z+b*.309,.064,.26,.064,metal);
  }
  // Roof cross-gable with real cheeks and intersecting zinc roof planes.
  // Its ridge ends just inside the main roof, rather than floating over it.
  const nose=d+.42,top=H+2.06,wing=3.14,ey=H-.12,joinZ=(P-top)*d/cfg.rise;
  shell.face([-wing,ey,nose],[wing,ey,nose],[0,top,nose],null,0x906c49,'wood',.74);
  shell.box(0,ey-.126,d+.114,2*wing,.27,.64,walnut,'rail');
  for(const s of [-1,1]){
    const x=s*wing,X=s*(wing+.22),lip=ey-.159,Z=nose+.38;
    shell.face([x,ey,nose],[x,ey,joinZ],[0,top,joinZ],[0,top,nose],roof,'tin');
    shell.face([X,lip,Z],[X,lip,nose],[0,top,nose],[0,top,Z],roof,'tin');
    shell.face([x,ey,nose],[x,ey,d-.32],[x,H+.162,d-.32],null,walnut);
    beam(shell,X,lip-.057,0,top-.052,Z+.01,.184,oak);
    beam(fine,x,ey,0,top,nose+.045,.155,walnut);
    beam(fine,s*2.25,ey,s*.37,ey+.849,nose+.047,.109,oak);
    for(let j=0;j<4;j++){
      const a=.249+j*.742, e=top-a*(top-ey)/wing;
      fine.box(s*a,e-.112,nose+.169,.12,.14,.48,walnut);
    }
  }
  shell.box(0,top+.028,(nose+.38+joinZ)*.5,.135,.094,nose+.38-joinZ,metal);
  // Banded garret oculus with a ventilated bronze cross.
  const oy=ey+.917,oz=nose+.089;
  const arc=(k,rad,z)=>[Math.cos(k*TAU/22)*rad,oy+Math.sin(k*TAU/22)*rad,z];
  for(let k=0;k<22;k++){
    fine.face(arc(k,.423,oz),arc(k+1,.423,oz),arc(k+1,.34,oz),arc(k,.34,oz),trim);
    fine.face(arc(k,.34,oz),arc(k+1,.34,oz),[0,oy,oz],null,0x293b3c);
  }
  for(let n=-2;n<=2;n++)fine.panel(0,oy+n*.116,oz+.015,2*Math.sqrt(.332**2-(n*.116)**2),.027,bronze);
  fine.panel(0,oy,oz+.022,.036,.69,bronze);

  // Glazing sits 16 cm behind the wall, leaving room for an oak jamb,
  // chamfered lime reveal and a weathered drip sill. The atlas is cropped
  // continuously around each opening so mortar courses do not bend or stretch.
  function bay(a,b,y0,y1,z,x,y,width,height,wall,paint,seed,options){
    const {entryDoor,service,stairs,wide,shutters,balcony}=options;
    const left=x-width*.5,right=x+width*.5,bottom=y-height*.5,head=y+height*.5;
    const glass=z-.168,frame=z-.129,glaze=['glass2','glass','glass1'][seed%3];
    const cut=(u,v,m,n)=>{if(m-u>.002&&n-v>.002)
      fine.aurWall([u,v,z],[m,n,z],a,y0,b,y1,paint,wall,seed%2);};
    cut(a,y0,left,y1);cut(right,y0,b,y1);cut(left,y0,right,bottom);cut(left,head,right,y1);
    for(const a0 of [left,right]){
      fine.face([a0,bottom,z],[a0,bottom,glass],[a0,head,glass],[a0,head,z],
        stairs||wall==='stone'?0xa19a8b:wall==='wood'?0x68472f:0xc3b9a7);
    }
    fine.face([left,head,z],[right,head,z],[right,head,glass],[left,head,glass],0x726457);
    fine.face([left,bottom,glass],[right,bottom,glass],[right,bottom,z],[left,bottom,z],0xcbbeaa);
    if(entryDoor){
      entry(fine,z-.188);
      fine.box(1.153,1.413,z+.157,.406,.284,.096,0x63462d);
      fine.panel(1.153,1.413,z+.211,.364,.245,0xffffff,'guide');
      fine.box(1.153,1.566,z+.18,.441,.041,.153,walnut);
      far.panel(x,1.13,z-.14,1.86,2.31,walnut);
      return;
    }
    if(service){
      fine.panel(x,y,glass,width,height,0x7f5639,'wood');
      fine.panel(x,y+.42,frame,width-.22,.71,0xe3e7d9,glaze);
      fine.box(x+.38,.99,frame+.032,.194,.054,.064,bronze);
      for(const i of [-1,1])fine.panel(x+i*(width*.5-.047),y,frame,.09,height,shadow);
      far.panel(x,y,z-.14,width,height,walnut);
      return;
    }
    const fw=width-.108,fh=height-.14;
    fine.panel(x,y,glass,width,height,[0xe8f0f2,0xd8cbb0,0xbbd6e1,0xf5d5a9][seed%4],glaze,.83,seed%2===0);
    const casing=wide?0xa88864:stairs?0xa09781:trim;
    for(const s of [-1,1]){
      fine.panel(x+s*(width*.5-.033),y,frame,.073,height,casing);
      fine.panel(x,y+s*(height*.5-.034),frame,width-.125,.074,casing);
    }
    const panes=wide?3:stairs?1:2;
    for(let j=1;j<panes;j++){
      const cx=x+fw*(j/panes-.5);
      fine.panel(cx,y,frame+.007,.052,fh,casing);
      fine.panel(cx+.027,y,frame+.008,.012,fh,shadow);
    }
    fine.panel(x,y+fh*(wide?.16:.126),frame+.012,fw,.045,casing);
    if(wide||stairs)fine.panel(x,y-fh*.263,frame+.014,fw,.043,casing);
    if(balcony){
      fine.panel(x,y-.669,frame+.016,width-.09,.428,0x826043,'rail');
      fine.panel(x+.341,y-.001,frame+.024,.152,.041,bronze);
    }
    far.panel(x,y,z-.143,width,height,stairs?0x4b595a:0x35494f);
    if(!balcony){
      const A=left-.087,B=right+.087,S=bottom-.025,F=z+.139;
      fine.face([A,S,F],[B,S,F],[B,bottom+.023,frame],[A,bottom+.023,frame],0xc4baaa);
      fine.panel(x,S-.038,F,width+.174,.082,0x9a9081);
      fine.panel(x,S-.101,z+.008,width+.165,.042,0x796f63);
      for(const t of [A,B])fine.face([t,S-.079,z],[t,S-.079,F],[t,S,F],[t,S+.025,z],0x928676);
    }
    if(shutters)for(const s of [-1,1]){
      const widthLeaf=Math.min(.487,(b-a-width)*.5-.057),lo=x+s*(width*.5+.026);
      const adjust=(seed*13+(s+1)*19)%11;
      const turn=adjust===2?.55:adjust===7?.27:.016+(seed%5)*.011;
      const delta=s*widthLeaf*Math.cos(turn),warp=widthLeaf*Math.sin(turn);
      const u=lo+delta,Z=z+.071,ZZ=Z+warp;
      const tint=[0x577e63,0x688771,0x416657,0x799075][seed%4];
      fine.face([lo,bottom,Z],[u,bottom,ZZ],[u,head,ZZ],[lo,head,Z],tint,'slats'+(seed%2),.87,s<0);
      fine.face([u,bottom,ZZ],[u,bottom,ZZ-.052],[u,head,ZZ-.052],[u,head,ZZ],0x344d3c);
      fine.face([lo,bottom,Z],[lo,bottom,Z-.06],[u,bottom,ZZ-.052],[u,bottom,ZZ],0x344d3c);
      for(const dy of [-1,1])fine.panel(lo,y+dy*height*.337,Z+.01,.066,.115,0x3b382e);
      far.panel(lo+delta*.5,y,z-.131,widthLeaf,height,pine);
    }
  }
  for(let side=0;side<4;side++){
    const front=side===0,rear=side===2,gable=!!(side%2),span=gable?d:w,z=gable?w:d;
    const yaw=side*Math.PI*.5;for(const b of [shell,fine,far])b.turn(yaw);
    const bays=gable?5:9;
    for(let level=0;level<4;level++){
      const fourth=level===3,y0=level*floorH,y1=y0+floorH;
      for(let k=0;k<bays;k++){
        const stairs=(front&&k===8)||(rear&&k===0);
        const entrance=front&&level===0&&k===4;
        const service=level===0&&((rear&&k===5)||(side===3&&k===2));
        const wide=front&&level===0&&!stairs&&!entrance;
        const balcony=front&&((fourth&&(k===2||k===6))||(level===1&&k===4));
        const a=span*(2*k/bays-1),b=span*(2*(k+1)/bays-1),x=(a+b)*.5;
        const wall=stairs||level===0?'stone':fourth?'wood':'wash';
        const grain=Math.floor(random()*23);
        const paint=wall==='stone'?[0xcabfb1,0xcbc3b8,0xc6baaa][grain%3]:fourth?0xa4805b:0xece7da;
        const width=entrance?1.89:service?1.36:wide?2.068:stairs?.856:balcony?1.137:level===0?1.33:1.124;
        const height=entrance?2.32:service?2.19:wide?1.774:stairs?1.46:balcony?2.11:fourth?1.11:1.263;
        const y=y0+(entrance||service?height*.5+.031:balcony?1.135:stairs?1.38:1.484);
        const shutters=!wide&&!stairs&&level>0;
        bay(a,b,y0,y1,z,x,y,width,height,wall,paint,grain,{entryDoor:entrance,service,stairs,wide,shutters,balcony});
        if(front&&level===1&&k%2===1)flowerBox(fine,x,y-height*.5-.075,z,r);
        if(entrance||service)continue;
        if(level===0){
          fine.box(x,.33,z+.025,b-a,.084,.096,0x9b9488);
          if(wide)fine.box(a,1.496,z+.07,.142,2.296,.16,walnut,'rail');
        }
      }
    }
    // Interlocking ashlar corners, ties and the timber gable vent.
    for(const s of [-1,1]){
      const x=s*(span-.118);
      for(let j=0;j<3;j++)fine.box(x,floorH*(j+.5),z+.026,.238,floorH,.113,stone,'stone',.89);
      fine.box(x,H-1.43,z+.023,.163,2.779,.109,walnut,'rail');
      for(const t of [floorH,3*floorH])fine.box(x,t-.07,z+.055,.31,.148,.102,0x705d49);
    }
    if(gable){
      for(const a of [-1,1]){
        windowBay(fine,a*.906,H+1.03,z,.753,.814,pine);
        far.panel(a*.906,H+1.03,z+.075,.894,.936,0x3a5353);
        beam(fine,a*(span-.14),H+.041,a*.628,P-.26,z+.072,.126,walnut);
        beam(fine,a*(span*.55),H+.034,a*(span*.39),H+1.64,z+.047,.108,walnut);
      }
      fine.box(0,H+1.427,z+.059,.126,2.821,.128,walnut);
      fine.box(0,H+.017,z+.094,2*span+.21,.145,.149,oak);
      fine.panel(0,H+2.043,z+.167,.55,.53,shadow,'slats1');
    }else{
      for(const s of [-1,1]){
        const x=s*(span-.24);
        fine.box(x,H*.5,z+.118,.092,H,.089,metal);
        fine.box(x,.093,z+.221,.126,.145,.292,metal);
        fine.box(x,H-.295,z+.333,.115,.103,.473,metal);
        for(let n=0;n<4;n++)fine.box(x,n*floorH+.514,z+.114,.127,.068,.129,0x4c483f);
      }
      const lip=H-.47*cfg.rise/d;
      fine.box(0,lip-.084,z+.538,2*span+.923,.132,.077,0x585956);
      for(let x=-span+.31;x<span;x+=.741){
        if(front&&Math.abs(x)<3.22)continue;
        fine.box(x,lip-.185,z+.214,.128,.182,.532,0x654b34);
      }
      for(let x=-span+.35;x<span;x+=1.03){
        if(front&&Math.abs(x)<3.26)continue;
        const A=[x-.022,lip+.005,z+.47],B=[x+.022,lip+.005,z+.47],C=[x,lip+.048,z+.47];
        fine.seam(A,C,[x,P+.043,0],[x-.022,P+.005,0],roof,'tin',.73);
        fine.seam(C,B,[x+.022,P+.005,0],[x,P+.043,0],roof,'tin');
      }
    }
    if(front){
      // Gallery roof bears on independent timber knee brackets and a
      // downturned metal drip edge, not a detached horizontal strip.
      const A=span+.31;
      shell.face([-A,2.569,z+1.176],[A,2.569,z+1.176],[A,3.084,z-.044],[-A,3.084,z-.044],roof,'tin');
      shell.face([-A,2.462,z+1.176],[-A,2.977,z-.044],[A,2.977,z-.044],[A,2.462,z+1.176],walnut,'wood');
      shell.box(0,2.517,z+1.167,2*A,.148,.112,metal);
      for(let j=0;j<=9;j++){
        const x=(span-.14)*(j*2/9-1);
        fine.box(x,2.429,z+.537,.135,.114,1.084,walnut);
        for(const offset of [-.051,.051])fine.face([x+offset,2.006,z],[x+offset,2.114,z],[x+offset,2.426,z+.914],[x+offset,2.319,z+.914],oak);
        fine.face([x-.051,2.006,z],[x+.051,2.006,z],[x+.051,2.319,z+.914],[x-.051,2.319,z+.914],walnut);
      }
      // Fitted nameboard and three galleries; front rhythm broken by the
      // stair core and the single larger gallery for the central room.
      for(const s of [-1,1]){
        const x=s*4.89;
        loggia(fine,x,3*floorH-.028,z,4.41,1.05,false);
        far.box(x,3*floorH-.045,z+.51,4.46,.157,1.063,walnut);
        far.panel(x,3*floorH+.564,z+1.04,4.41,.633,0x7f5e43);
      }
      const y=2*floorH+.087;
      shell.box(0,y,z+.107,7.693,.999,.223,0x57402d,'rail');
      shell.panel(0,y,z+.225,7.49,.817,0xffffff,'name0');
      fine.box(0,y+.546,z+.18,7.83,.087,.346,oak,'rail');
      for(const s of [-1,1]){
        const x=s*3.973;
        fine.box(x,y,z+.098,.12,1.398,.23,oak);
        fine.box(x,y,z+.223,.174,.164,.065,bronze);
      }
      // Upper lobby door and its iron Juliet rail above the awning.
      fine.box(0,3.124,z+.559,2.336,.145,1.127,walnut,'rail');
      for(const j of [0,1])fine.box(0,3.29+j*.762,z+1.028,2.391,.061,.08,0x4b473f);
      for(let j=0;j<=16;j++)fine.panel((j/16-.5)*2.214,3.685,z+1.026,.029,.719,bronze);
      for(const s of [-1,1]){
        const x=s*1.109;fine.box(x,3.635,z+1.025,.078,.941,.077,0x454237);
        fine.box(x,4.049,z+.522,.075,.068,1.037,0x454237);
      }
      far.panel(0,3.685,z+1.025,2.29,.682,0x5e5342);
      // Short, raised limestone stoop and two shallow window seats.
      for(const s of [-1,1]){
        const x=s*5.43;
        for(const i of [-1,1])fine.box(x+i*.744,.127,z+.313,.119,.583,.403,0x71583e);
        for(let i=0;i<3;i++)fine.box(x,.436,z+.154+i*.147,2.17,.076,.135,0xa77b53,'rail');
        fine.box(x,.757,z+.117,2.191,.177,.083,0x946b49,'rail');
        for(const i of [-1,1])fine.box(x+i*.746,.592,z+.089,.073,.543,.076,walnut);
      }
      fine.box(0,-.082,z+.417,2.587,.119,.831,0xa9a193,'stone');
      for(const s of [-1,1]){
        fine.box(s*1.098,1.567,z+.038,.105,2.209,.158,oak);
        fine.box(s*1.099,1.774,z+.164,.216,.284,.171,0xf6d69c);
        fine.box(s*1.099,1.946,z+.17,.261,.072,.226,0x555454);
      }
    }
  }
  shell.turn();fine.turn();far.turn();
}

function refuge(staticB,fine,far,site,index,r) {
  if(index===4)return locatelli6(staticB,fine,far,site,r);
  if(index===2)return lavaredoRefuge(staticB,fine,far,site,r);
  if(index===0)return buildAuronzo(staticB,fine,far,site,r);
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
        fine.seam(A,C,[x,P+.045,0],[x-.026,P+.005,0],cfg.roof,'tin',.69);
        fine.seam(C,B,[x+.026,P+.005,0],[x,P+.045,0],cfg.roof,'tin');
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
  const lime=0xf2ebdb,granite=0xe5d7bf,larch=0x704c33,iron=0x504837;
  const sides=[-1,1];
  // Pointed, two-centre arch. Continue the wall above it; model the return
  // all the way in to the door (or through to the open bell chamber).
  function lancet(x,z,r,y,top,depth,tint){
    for(const s of sides){
      const p=(i,R,Z)=>{
        const a=i*Math.PI/18;
        return [x+s*R*(2*Math.cos(a)-1),y+R*1.55*Math.sin(a),Z];
      };
      for(let i=0;i<6;i++){
        const j=s<0?i:i+1,k=s<0?i+1:i;
        const A=p(j,r,z),B=p(k,r,z);
        b.face(A,B,[B[0],top,z],[A[0],top,z],0xece5d6);
        b.face(A,p(j,r,z-depth),p(k,r,z-depth),B,tint,'rock',.56);
        const stone=i%2===0?.89:1;
        f.face(p(j,r,z+.038),p(k,r,z+.038),p(k,r*1.15,z+.026),p(j,r*1.15,z+.026),tint,'rock',stone);
        f.face(p(k,r*1.15,z+.026),p(j,r*1.15,z+.026),p(j,r*1.15,z),p(k,r*1.15,z),tint,'rock',.79);
        f.face(p(j,r,z),p(k,r,z),p(k,r,z+.038),p(j,r,z+.038),tint,'rock',.72);
      }
    }
  }
  // Both roofs share a standing-seam snow surface. The boards underneath,
  // exposed purlins and folded metal edges stay visible in winter.
  function roof(x,z,W,D,H,slope,over,wood){
    const R=W+over,F=D+over,Y=H-R*slope,e=H-W*slope,t=over*.26;
    for(const s of sides){
      const P=(u,v,h=0)=>[x+s*u,H-slope*Math.abs(u)+h,z+s*v];
      b.face(P(R,F),P(R,-F),P(0,-F),P(0,F),0x959796,'tin',.82);
      b.under(P(R,-F,-t),P(R,F,-t),P(0,F,-t),P(0,-F,-t),larch,'rail',.57);
      const gableY=wood?3.18:6.74,gableFace=(u,y)=>[x+s*u,y,z+s*D];
      b.face(gableFace(-W,gableY),gableFace(W,gableY),gableFace(0,H-.57*t),null,wood?larch:lime,wood?'wood':'wash');
      b.box(x+s*R,Y-.51*t,z,t*.68,t*1.18,2*F,larch);
      for(const m of sides){
        const A=m<0?-R:0,B=m<0?0:R;
        b.face(P(A,F,-t),P(B,F,-t),P(B,F),P(A,F),0x775239,'rail');
        f.face(P(A,F+.012,-.24*t),P(B,F+.012,-.24*t),P(B,F+.012),P(A,F+.012),0x686966);
      }
      for(const a of wood?[0,-.49,.49,-.94,.94]:[-.75,.75]){
        f.box(x+a*W,H-Math.abs(a)*W*slope-1.5*t,z+s*(D+over*.45),t*1.19,t*1.26,over,larch,'wood',.76);
      }
      if(!wood)b.box(x,e-.057,z+s*(D-.01),W*1.94,.052,.08,0x805b42,'rail');
      if(wood){
        f.box(x,e-.1,z+s*(D-.03),W*2,.155,.21,0x664531,'rail');
        // Snow guards only along the eaves, below the roof's frost line.
        f.box(x+s*(R-.205),Y+.314,z,.037,.047,2*D+.92,0x595b57);
        for(let i=-5;i<=5;i++){
          const u=x+s*(R-.205),v=z+i*.846;
          f.face([u,Y+.171,v-.022],[u,Y+.171,v+.022],[u,Y+.31,v+.022],[u,Y+.31,v-.022],0x51524f);
          f.face([u-.023,Y+.17,v],[u+.023,Y+.17,v],[u+.023,Y+.31,v],[u-.023,Y+.31,v],0x51524f);
        }
      }
    }
    b.box(x,H+.008,z,t*1.28,t*.7,2*F+.057,0x757773);
  }
  // Recess the whole porch instead of drawing a gate on top of a flat wall.
  const r=.57,y=2.0,inset=.25,peak=5.975,slope=.96;
  b.box(0,.45-base*.5,-inset*.5-.014,2*w+.056,base+.9,2*d-inset+.028,granite,'stone',.86,1);
  b.panel(0,.45-base*.5,d-inset,2*r,base+.9,granite,'stone',.77);
  b.box(0,2.04,-inset*.5,2*w,2.28,2*d-inset,lime,'wash',1,1);
  for(const s of sides){
    const x=s*(w+r)/2;
    b.box(x+s*.014,.45-base*.5,d-inset*.5+.014,w-r+.028,base+.9,inset+.028,granite,'stone',.86,2);
    b.box(x,2.04,d-inset*.5,w-r,2.28,inset,0xece5d6,'none',1,2);
    f.box(s*(w-.13),2.01,d-.111,.30,2.095,.37,0xf4ebdc);
    f.box(s*(w+.009),.924,0,.105,.08,2*d+.105,0xc2b6a1,'rock');
    f.box(x,.924,d,w-r,.08,.121,0xd4c9bc,'rock');
  }
  f.box(0,.924,-d,2*w,.08,.121,0xc2b6a1,'rock');
  roof(0,0,w,d,peak,slope,.61,true);
  b.box(0,4.32,d+.065,.14,1.61,.137,0xbf8446);
  b.box(0,4.56,d+.072,1.13,.135,.132,0xce8f50);
  lancet(0,d,r,y,3.18,inset,0xbe9477);
  b.panel(0,1.425,d-inset+.015,r*2,2.85,0x241e1c,'wood');
  for(const s of sides){
    f.box(s*r*1.075,y*.5,d,r*.15,y,.076,0xbe9477,'rock');
    f.box(s*(r+.017),1.027,d-.127,.048,1.946,.267,0x9b785f,'rock');
    f.box(s*.647,.195,d,.198,.283,.17,0xa08368,'rock');
    f.box(s*.555,y*.5,d-.108,.049,y,.062,iron);
  }
  // Wrought gate, finials, and pierced lower rail.
  for(let i=-3;i<=3;i++){
    const h=1.92+.66*Math.sqrt(1-Math.pow(.5+Math.abs(i)*.12,2));
    f.box(i*.138,(h+.078)/2,d-.105,.019,h-.078,.029,0x756958);
    f.panel(i*.138,h-.066,d-.087,.102,.023,0x8c795a);
  }
  for(const h of [.122,.37,1.13,1.955])f.box(0,h,d-.107,1.12,.032,.036,iron);
  for(const [h,scale] of [[.245,1.67],[1.208,1]])for(let i=-4;i<4;i++){
    const p=(a,q)=>[(i+.5)*.138+Math.sin(a*TAU/8)*q,h+scale*q*Math.cos(a*TAU/8),d-.088];
    for(let j=0;j<8;j++)f.face(p(j,.054),p(j+1,.054),p(j+1,.069),p(j,.069),0x92806b);
  }
  f.box(0,-.105,d+.21,2.03,.164,.8,0xbfb7aa,'rock');
  f.box(0,.008,d+.019,1.72,.132,.575,0xdbd0bd,'rock');
  b.box(1.62,1.91,d+.036,.72,.355,.092,0x544233);
  f.panel(1.62,1.91,d+.086,.665,.144,0xffffff,'name1');
  f.box(-1.63,1.92,d+.029,.74,.878,.081,0xd4c6ae,'rock');
  for(const i of sides)for(const j of sides){
    f.panel(-1.63+i*.318,1.92+j*.38,d+.082,.032,.028,0x524835);
    f.panel(1.62+i*.31,1.91+j*.131,d+.087,.024,.021,0x998567);
  }
  f.panel(-1.63,1.92,d+.074,.39,.043,0x655841);
  f.panel(-1.63,1.937,d+.075,.046,.63,0x655841);
  f.box(-1.104,1.56,d+.057,.21,.325,.114,iron);
  f.panel(-1.104,1.632,d+.117,.144,.028,0x251d18);
  // Leaded lancets along the nave; a three-light group at the rear.
  for(const side of [-1,1,2]){
    b.turn(side*Math.PI/2);f.turn(side*Math.PI/2);
    const rear=side===2,z=rear?d:w;
    for(const x of rear?[-.692,0,.692]:[-1.27,1.38]){
      const R=rear?.235:.31,h=rear&&x===0?2.474:2.146;
      b.panel(x,(1.255+h)*.5,z+.017,R*2,h-1.255,0xf1ece2,'glass1');
      b.face([x-R,h,z+.017],[x+R,h,z+.017],[x,h+.41,z+.017],null,0x35474a);
      for(const s of sides){
        f.box(x+s*(R+.037),(1.25+h)*.5,z+.023,.09,h-1.25,.145,0xae9279,'rock');
        // Stone hood with a turned-in soffit and an amber leaded light.
        const A=[x+s*(R-.012),h,z+.09],B=[x,h+.394,z+.09];
        f.face(A,[x+s*(R+.089),h,z+.09],[x,h+.51,z+.09],B,0xb69d87,'rock');
        f.face(A,B,[x,h+.394,z+.012],[A[0],h,z+.012],0x8e765f);
        f.face([x+s*(R+.089),h,z+.09],[x,h+.51,z+.09],[x,h+.51,z],[x+s*(R+.089),h,z],0x948067);
        f.face([x+s*.022,h-.19,z+.044],[x+s*R*.41,h,z+.044],[x+s*.022,h+.174,z+.044],null,0x927555);
      }
      f.box(x,1.25,z+.052,2*R+.27,.092,.243,0xc7bda9,'rock');
      f.panel(x,(1.26+h+.387)*.5,z+.038,.031,h+.387-1.26,0xb5a276);
      f.panel(x,1.87,z+.039,2*R,.032,0xc3ac83);
    }
  }
  b.turn();f.turn();
  // Masonry courses stay human-sized on the taller, narrower campanile.
  const x=2.55,z=-2.69;
  for(let i=0;i<4;i++)b.box(x,i===0?.65-base*.5:1.3*(i+.5),z,1.08,1.3+(i===0?base:0),1.08,granite,'stone',i%2?.95:.88,(i===0?0:32)|(i===3?0:16));
  b.box(x,5.214,z,1.206,.14,1.206,0xcebea7,'rock');
  // Fit lead flashing to the inclined joint between the two structures.
  const apron=(u,v,h)=>[x+u*.561,peak-(x+u*.561)*slope+h,z+v*.561];
  for(const s of sides){
    f.face(apron(s,s,-.052),apron(s,-s,-.052),apron(s,-s,.17),apron(s,s,.17),0x646561);
    f.face(apron(-s,s,-.052),apron(s,s,-.052),apron(s,s,.17),apron(-s,s,.17),0x73726d);
  }
  for(const i of sides)for(const j of sides)b.box(x+i*.421,5.994,z+j*.421,.238,1.492,.238,0xece5d6);
  for(const [u,v,a] of [[x,z,0],[-z,x,1],[-x,-z,2],[z,-x,3]]){
    b.turn(a*Math.PI/2);f.turn(a*Math.PI/2);
    lancet(u,v+.54,.302,6.21,6.74,.238,0x9d7962);
    for(const s of sides)f.box(u+s*.325,5.747,v+.54,.046,.926,.076,0x9d7962,'rock');
  }
  b.turn();f.turn();
  roof(x,z,.54,.54,7.393,1.15,.22,false);
  b.box(x,7.74,z,.063,.79,.075,iron);b.box(x,7.9,z,.51,.063,.075,iron);
  b.box(x,6.192,z,.72,.114,.132,0x573d28,'rail');
  b.box(x,6.082,z,.085,.149,.087,iron);
  const bell=[[.036,6.068],[.121,6.012],[.143,5.828],[.195,5.726],[.224,5.71],[.224,5.679]];
  const section=(k,l)=>[x+bell[l][0]*Math.sin(k*TAU/12),bell[l][1],z+bell[l][0]*Math.cos(k*TAU/12)];
  for(let i=0;i<12;i++)for(let j=1;j<bell.length;j++){
    b.face(section(i,j),section(i+1,j),section(i+1,j-1),section(i,j-1),j===4?0xbc9b50:0x816b43);
  }
  b.box(x,5.693,z,.052,.218,.055,0x544832);
  b.box(x,5.594,z,.087,.082,.084,0x675433);
}

// Dreizinnenhütte • white limewash, red standing seams and a projecting
// timber stair bay. All geometry stays in the site's three existing batches.
function locatelli6(shell,fine,far,site,r) {
  const cfg=huts[4],w=cfg.w/2,d=cfg.d/2,h=cfg.floors*floorH,top=h+cfg.rise;
  const W=w+.52,D=d+.54,slope=cfg.rise/d,roofAt=z=>top-z*slope,lip=roofAt(D);
  const plaster=0xf6f1e7,metal=0xc24635,oxblood=0x922e26,beam=0x573625,larch=0x956343,iron=0x4e4a44;
  const both=[-1,1],turn=a=>{shell.turn(a);fine.turn(a);far.turn(a)};
  const base=Math.max(.46,site.y-site.low+.42);
  shell.box(0,-base/2,0,w*2+.18,base,d*2+.18,0xb3a99b,'stone',.8);
  shell.box(0,.01,0,w*2+.23,.13,d*2+.23,0x938677);
  shell.box(0,h*.5,0,2*w,h,2*d,plaster,'wash');
  // A single pitched roof, capped below the metal skin. The shortened
  // front gutter ends at each cheek of the taller transverse gable.
  for(const back of [false,true]){
    turn(back?Math.PI:0);
    shell.face([-W,lip,D],[W,lip,D],[W,top,0],[-W,top,0],metal,'tin');
    shell.under([-W,lip-.18,D],[-W,top-.18,0],[W,top-.18,0],[W,lip-.18,D],beam,'wood');
    for(const sign of both){
      const inner=back?0:2.68,len=W-inner,mid=sign*(W+inner)/2;
      shell.box(mid,lip-.096,D,len,.205,.096,beam);
      shell.box(mid,lip-.018,D+.075,len,.11,.13,0x69615b);
      fine.box(mid,lip-.069,D+.124,len,.095,.052,iron);
      for(let x=inner+.29;x<W-.12;x+=.79){
        fine.box(sign*x,lip-.23,d+.235,.118,.146,.53,0x795238,'wood');
        fine.panel(sign*x,lip-.318,d+.016,.139,.171,beam);
      }
      const x=sign*(w-.23);
      fine.box(x,(lip-.18)/2,d+.148,.121,lip-.18,.121,0x666360);
      fine.box(x,lip-.147,d+.35,.141,.139,.564,0x716b65);
      fine.box(x,.16,d+.222,.161,.149,.287,0x524d48);
      for(const y of [.25,2.21,4.9])fine.box(x,y,d+.119,.148,.062,.204,iron);
      // Double rail with individually anchored snow guards.
      const z=d-.43,y=roofAt(z);
      for(const k of [.095,.21])fine.box(mid,y+k,z-.06,len-.24,.039,.057,iron);
      for(let a=inner+.24;a<W-.1;a+=1.33)fine.box(sign*a,y+.095,z-.06,.045,.255,.074,iron);
    }
    for(let i=-14;i<=14;i++){
      const x=i*.773;
      fine.seam([x-.025,lip+.004,D],[x,lip+.047,D],[x,top+.046,0],[x-.025,top+.004,0],metal,'tin',.67);
      fine.seam([x,lip+.047,D],[x+.025,lip+.004,D],[x+.025,top+.004,0],[x,top+.046,0],metal,'tin');
    }
  }
  turn(0);
  shell.box(0,top+.023,0,2*W+.1,.152,.254,oxblood);
  // The double-capped masonry flues have open dark throats and flashing.
  for(const [x,z] of [[-6.5,-1.37],[5.38,.93]]){
    const q=roofAt(Math.abs(z)+.43);
    shell.box(x,(q+top+.14)/2,z,.675,top+.14-q,.71,0xd3c5b1,'stone');
    shell.box(x,top+.218,z,.55,.211,.55,0x302a26);
    shell.box(x,top+.356,z,.899,.106,.918,iron);
    fine.box(x,top+.132,z,.781,.088,.807,0x776a60);
    for(const a of both)for(const b of both)fine.box(x+a*.294,top+.221,z+b*.288,.076,.22,.076,0xa99680);
    for(const a of both)fine.box(x,roofAt(Math.abs(z+a*.373)),z+a*.373,.789,.222,.075,0x6b5c55);
  }
  // Shed dormer: both cheeks end on the exact roof plane, as does the
  // back of its sloped cap. No unsupported blocks at the uphill edge.
  function dormer(x,n,z){
    const half=n*.462+.148,base=roofAt(z),head=base+1.07,run=1.07/(slope-.114);
    const a=x-half-.118,b=x+half+.118,t=z+.165;
    shell.box(x,base+.486,z-.068,2*half,1.14,.152,oxblood,'wood');
    for(const sign of both){
      const p=x+sign*half;
      shell.face([p,base,z],[p,head,z],[p,head+.114*run,z-run],null,oxblood);
    }
    shell.face([a,head-.016,t],[b,head-.016,t],[b,head+.114*run,z-run],[a,head+.114*run,z-run],metal,'tin');
    shell.box(x,head-.056,t,2*half+.241,.111,.078,oxblood);
    for(let j=0;j<n;j++){
      const cx=x+.924*(j-(n-1)/2);
      far.panel(cx,base+.52,z+.041,.748,.675,0x302f30);
      fine.box(cx,base+.52,z+.039,.757,.719,.081,0xdac6ac);
      fine.panel(cx,base+.52,z+.086,.66,.613,0xf4ede3,'glass'+(1+j%2));
      fine.panel(cx,base+.52,z+.101,.035,.617,0xcdb99c);
    }
    fine.box(x,base+.113,z+.119,2*half,.075,.222,0x9b5a48);
  }
  dormer(-6.81,3,4.56);dormer(6.92,4,4.56);
  turn(Math.PI);dormer(-4.97,5,4.15);dormer(4.48,3,4.15);turn(0);
  // A deep glazed timber risalit cantilevered ABOVE the trail entrance.
  // Its roof valleys are solved from the two roof gradients. The ground
  // floor stays aligned with placeHut's original collision rectangle.
  const A=2.68,Z=d+.653,peak=9.96,eave=peak-A,over=A+.285,edge=Z+.348;
  shell.box(0,4.95,d+.3265,2*A,4.66,.653,larch,'wood');
  shell.face([-A,eave,Z],[A,eave,Z],[0,peak,Z],null,0x855239,'wood');
  shell.box(0,peak+.027,(edge+(top-peak)/slope)*.5,.147,.137,edge-(top-peak)/slope+.08,oxblood);
  for(const sign of both){
    const x=sign*A,xx=sign*over,low=peak-over;
    shell.face([x,roofAt(d),d],[x,eave,d],[x,eave,(top-eave)/slope],null,larch,'wood');
    const strip=(s,a,b,y1,y2,z,thick,color)=>{
      const left=[a,y1-thick,z],right=[b,y2-thick,z],L=[a,y1,z],R=[b,y2,z];
      if(sign===1)s.face(left,right,R,L,color,'rail');
      else s.face(right,left,L,R,color,'rail');
    };
    const line=(x,dy)=>[[x,peak-Math.abs(x)+dy,edge],[x,peak-Math.abs(x)+dy,(top-peak+Math.abs(x)-dy)/slope]];
    const [p,P]=line(0,0),[q,Q]=line(xx,0),[u,U]=line(0,-.15),[v,V]=line(xx,-.15);
    if(sign>0){shell.face(q,Q,P,p,metal,'tin');shell.under(u,U,V,v,beam,'wood')}
    else {shell.face(Q,q,p,P,metal,'tin');shell.under(v,V,U,u,beam,'wood')}
    strip(shell,0,xx,peak,low,edge,.18,beam);
    strip(fine,0,xx,peak+.029,low+.029,edge+.022,.061,oxblood);
    strip(fine,0,x,peak-.12,eave-.12,Z+.074,.131,beam);
    strip(fine,.055*sign,1.547*sign,8.48,7.129,Z+.064,.114,beam);
    shell.box(xx*1.001,low-.054,(edge+Q[2])*.5,.12,.133,edge-Q[2],0x66514a);
    for(let z=edge-.47;z>Q[2]+.05;z-=.672){
      const a=[xx,low+.009,z-.024],b=[xx,low+.047,z],c=[xx,low+.009,z+.024];
      const l=[0,peak+.009,z-.024],m=[0,peak+.047,z],n=[0,peak+.009,z+.024];
      fine.seam(a,b,m,l,metal,'tin',.73);fine.seam(b,c,n,m,metal,'tin');
    }
    // Splayed braces below the cantilever.
    for(const cx of [1.57,2.494]){
      const k=sign*cx;
      for(const off of [-.088,.088])fine.face([k+off,1.941,d+.028],[k+off,2.571,Z],[k+off,2.684,Z],[k+off,2.184,d+.028],beam,'wood');
      fine.face([k-.088,1.941,d+.028],[k+.088,1.941,d+.028],[k+.088,2.571,Z],[k-.088,2.571,Z],larch,'wood');
    }
  }
  for(const y of [2.69,5.18,7.12]){
    shell.box(0,y,d+.341,5.558,.176,.815,beam,'rail');
    fine.box(0,y+.083,Z+.103,5.62,.084,.117,0xab7348,'rail');
  }
  for(const x of [-2.547,-.852,.852,2.547])fine.box(x,4.92,Z+.043,.139,4.41,.147,beam,'wood');
  fine.box(0,8.342,Z+.047,.139,2.487,.133,beam,'wood');
  // A bronze-edged gable medallion: hand-cut edelweiss petals on
  // a deep red enamel ground. The two-tone rosette is relief, not a decal.
  const eye=(a,r,t)=>[r*Math.cos(a),8.206+r*Math.sin(a),Z+t];
  for(let i=0;i<24;i++){
    const a=i*TAU/24,b=(i+1)*TAU/24;
    shell.face(eye(a,.58,.232),eye(b,.58,.232),eye(0,0,.232),null,0x862d21);
    fine.face(eye(a,.629,.081),eye(b,.629,.081),eye(b,.604,.24),eye(a,.604,.24),0x5e3926);
    fine.face(eye(a,.604,.24),eye(b,.604,.24),eye(b,.549,.247),eye(a,.549,.247),0xdab176);
    if(i%2===0){
      const radius=i%4 ? .384 : .486;
      const p=eye(a,.081,.255),q=eye(a,radius,.289);
      fine.face(p,eye(a-.226,.244,.26),q,null,0xddd2af);
      fine.face(p,q,eye(a+.226,.244,.26),null,0xfff5dc);
      fine.face(eye(a,.115,.298),eye(a+TAU/12,.115,.298),eye(0,0,.327),null,0xe3b353);
      far.face(eye(a-.331,.161,.255),q,eye(a+.331,.161,.255),eye(0,0,.255),0xeee1b8);
    }
  }
  for(const x of [-1.69,0,1.69]){
    for(const level of [0,1]){
      const y=level===1?6.175:4.23;
      far.panel(x,y,Z+.069,1.393,1.237,0x384045);
      windowBay(fine,x,y,Z,1.273,1.147,null,true);
      fine.box(x,y+.676,Z+.108,1.52,.071,.177,0xae7953,'rail');
    }
    flowerBox(fine,x,3.538,Z,r); // exactly three, preserving the route's seeded stream
  }
  function enamel(x,y,z,width,which){
    const tall=width*.132;
    shell.box(x,y,z+.104,width+.128,tall+.113,.145,beam,'rail');
    shell.panel(x,y,z+.188,width,tall,0xfffcf7,'name'+which);
    fine.box(x,y+tall/2+.067,z+.137,width+.256,.061,.228,0x82664e,'rail');
  }
  enamel(0,3.059,Z+.052,4.055,4);
  entry(fine,d);far.panel(0,1.124,d+.04,1.847,2.27,beam);
  // Pinned trail notices and the painted route blaze by the doorway.
  fine.box(-2.138,1.425,d+.064,1.336,.802,.122,beam,'rail');
  fine.panel(-2.138,1.426,d+.132,1.215,.687,0xac815e,'wood');
  fine.panel(-2.138,1.516,d+.149,1.145,.459,0xffffff,'guide');
  for(let n=0;n<3;n++)fine.panel(-2.492+n*.354,1.183,d+.149,.287,.106,n===1?0xccb38a:0xf7eed9);
  fine.box(-2.138,1.839,d+.105,1.5,.073,.251,0x6e513b,'rail');
  fine.panel(2.134,1.493,d+.028,.424,.237,0xffffff,'blaze');
  // Weathered lime reveals, chestnut shutters, brass latch and stepped
  // stone sills. Far panels keep the openings in identical positions.
  function room(x,y,z,width,height,index){
    const red=[0xca4633,0xb8392e,0xbf3c2d][index%3];
    const ww=width+.175,hh=height+.175,sw=Math.min(.453,width*.448);
    fine.panel(x,y,z+.009,ww+.16,hh+.164,0xb9ac99,'wash');
    fine.box(x,y,z+.046,ww,hh,.084,0x735849,'wood');
    fine.panel(x,y,z+.092,width+.075,height+.075,0xe2d9c7);
    fine.panel(x,y,z+.098,width,height,0xfffaf1,['glass','glass1','glass2'][index%3],.9,index%2===1);
    fine.panel(x,y,z+.125,.048,height+.054,0xe3d5c0);
    for(const k of [-1,1])fine.panel(x,y+k*height*.171,z+.118,width,.037,0xe4d6bf);
    fine.box(x,y-hh*.5,z+.105,ww+.18,.101,.225,0xb2a798);
    fine.panel(x,y-hh*.5-.074,z+.015,ww+.132,.056,0x978675);
    fine.panel(x+.05,y,z+.124,.046,.108,0x9a774a);
    far.panel(x,y,z+.052,width+.057,height+.076,0x3a4141);
    for(const sign of both){
      const sx=x+sign*(ww+sw+.081)*.5;
      far.panel(sx,y,z+.056,sw,hh,red,'none',.68);
      fine.box(sx,y,z+.062,sw,hh,.08,red,'none',.49);
      fine.panel(sx,y,z+.108,sw,hh,red,'slats'+index%2,1,sign===-1);
      fine.panel(sx+sign*(sw*.5+.022),y-.149,z+.096,.053,.112,iron);
      for(const k of both)fine.panel(sx-sign*(sw/2-.022),y+k*hh*.361,z+.119,.091,.041,iron);
    }
  }
  for(let side=0;side<4;side++){
    turn(side*Math.PI/2);
    const end=side%2===1,front=side===0,z=end?w:d,span=end?d:w;
    if(end){
      shell.face([-d,h,w],[d,h,w],[0,top,w],null,plaster,'wash');
      enamel(0,5.571,z,5.13,side===1?4:5);
      for(const sign of both){
        const a=sign*D,b=sign*D*.98;
        const trim=(k,x,y,depth,height,tint)=>{
          if(sign>0)k.face([0,top-height,depth],[x,y-height,depth],[x,y,depth],[0,top,depth],tint,'rail');
          else k.face([x,y-height,depth],[0,top-height,depth],[0,top,depth],[x,y,depth],tint,'rail');
        };
        trim(shell,a,lip,W,.228,beam);trim(fine,a,lip,W+.026,.074,oxblood);
        trim(fine,b,roofAt(Math.abs(b)),w+.105,.327,0x845639);
        for(let i=1;i<=6;i++)fine.box(i*sign,roofAt(i)-.267,w+.232,.145,.184,.555,beam);
      }
      for(const x of [-3,-1,1,3])room(x,6.97,z,.816,.953,side+(x+3)/2);
      for(const x of [-.91,.91])room(x,8.765,z,.664,.778,side+1);
      // Louvred loft vent and zinc drip cap.
      shell.panel(0,9.898,z+.054,.625,.497,0x483a2f);
      for(let n=0;n<5;n++)fine.box(0,9.711+n*.092,z+.093,.629,.039,.126,0x916245,'rail');
    }
    const gap=front||side===2?1.066:0;
    for(const sign of both){
      const x=sign*(span+gap)*.5;
      fine.box(x,.254,z+.031,span-gap,.51,.096,0xc3b9ac,'stone',.854);
      fine.box(x,.522,z+.042,span-gap,.053,.128,0x9e9387);
      for(let n=0;n<10;n++){
        const length=n%2 ? .291 : .451;
        fine.panel(sign*(span-length/2),.769+n*.456,z+.014,length,.432,0xd5cabb,'wash',n%3 ? .936 : 1);
      }
      for(const level of [0,1]){
        const bays=end?[1.249,3.599,5.88]:front?[4.095,6.661,9.213]:[2.431,4.723,7.067,9.353];
        bays.forEach((cx,j)=>room(cx*sign,level?4.079:1.653,z,level ? .952 : 1.036,level?1.148:1.314,side+j+level+(sign>0?1:0)));
      }
    }
    if(side===2){
      room(0,4.081,z,.861,1.08,0);
      // Low service door, glazed fanlight, iron strap hinges and granite step.
      far.panel(0,1.096,z+.078,1.52,2.16,beam);
      fine.box(0,1.104,z+.06,1.791,2.247,.15,0x968373,'stone');
      fine.box(0,1.103,z+.153,1.512,2.178,.083,beam);
      fine.panel(0,1.027,z+.214,1.373,1.942,0xae7651,'wood');
      fine.panel(0,1.73,z+.22,1.154,.387,0xfff9f0,'glass2');
      for(const k of [-1,0,1])fine.panel(k*.285,1.729,z+.225,.052,.397,beam);
      for(const y of [.32,1.345])fine.box(-.438,y,z+.242,.562,.054,.031,iron);
      fine.box(.542,.978,z+.247,.174,.055,.051,0xc89a58);
      fine.box(0,-.046,z+.246,1.745,.272,.56,0xb7a794,'stone');
      fine.box(0,2.255,z+.241,2.163,.128,.628,iron);
      fine.panel(-1.163,1.679,z+.112,.401,.206,0xffffff,'guide');
    }
    if(front)for(const s of both){
      const x=s*6.664;
      for(const k of both){
        fine.box(x+k*.818,-.046,z+.393,.145,1.027,.372,beam,'wood');
        fine.box(x+k*.818,.691,z+.203,.086,.635,.087,beam);
      }
      fine.box(x,.311,z+.396,1.64,.089,.091,beam);
      for(let i=0;i<3;i++)fine.box(x,.479,z+.288+i*.156,2.255,.079,.147,larch,'rail');
      fine.box(x,.854,z+.226,2.263,.208,.088,0xaa7654,'rail');
    }
  }
  turn(0);
}
// End Locatelli.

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
  const distantJoinery=material.clone();distantJoinery.name='Tre Cime • magnified joinery';
  distantJoinery.polygonOffset=true;distantJoinery.polygonOffsetUnits=-1;distantJoinery.polygonOffsetFactor=0;
  const cold={value:0};
  function setWinter(enabled){cold.value=Number.isFinite(enabled)?clamp(enabled,0,1):enabled?1:0;}
  const buildingMats=[material,farPaint,distantJoinery];
  // The non-drawing group exposes every lighting variant to sky.bindHaze at
  // boot, including the optical joinery variant not yet used by any mesh.
  group.material=buildingMats;
  for(const mat of buildingMats)routeUltraShader(mat,()=>quality,micro,cold);
  let lastX=NaN,lastZ=NaN,lastOptics=1,lastCamera=null;
  function setQuality(next='high'){
    if(next!=='low'&&next!=='ultra')next='high';
    if(next===quality)return;
    quality=next;
    if(next!=='low'&&!surface)surface=pack();
    if(next==='ultra'&&map&&!micro.value)micro.value=routeDetail(T);
    const aniso=next==='ultra'?16:next==='high'?8:2,data=next==='low'?null:surface;
    for(const tex of [map,data])if(tex&&tex.anisotropy!==aniso){tex.anisotropy=aniso;tex.needsUpdate=true;}
    for(const mat of buildingMats){
      mat.bumpMap=data;mat.roughnessMap=data;mat.metalnessMap=data;
      mat.bumpScale=.047;mat.metalness=data ? .66 : 0;mat.needsUpdate=true;
    }
    if(finite(lastX)&&finite(lastZ))update(lastX,lastZ,1,lastOptics,lastCamera);
  }
  const build=()=>builder(T,tex,material);
  const track=routePath(terrain),markers=terrain.waypoints||[],r=rand(311019);
  const draw=[],houses=[],obstacles=terrain.obstacles??=[],solids=[];
  const lensFrustum=new T.Frustum(),lensMatrix=new T.Matrix4();
  const set=(mesh,p,yaw,distance=0,shadow=0)=>{
    mesh.position.set(p.x,p.y??terrain.height(p.x,p.z),p.z);mesh.rotation.y=yaw;
    mesh.updateMatrix();mesh.matrixAutoUpdate=false;
    if(distance)draw.push({mesh,p,d2:distance*distance,shadow:shadow*shadow});
    group.add(mesh);
    return mesh;
  };
  if(track.length>0){
    for(let n=0;n<Math.min(5,markers.length);n++){
      const waypoint=markers[n],m=track.nearest(waypoint),v=track.at(m);
      let flank=n%2?1:-1;
      if(huts[n]){
        const place=placeHut(terrain,v,waypoint,n,track,m);
        if(place){
          const b=build(),fine=build(),label=waypoint.name||'Rifugio';
          let far=null;
          if(n===1)chapel(b,fine,place);
          else {
            const simplified=builder(T,tex,farPaint);
            refuge(b,fine,simplified,place,n,r);
            far=set(simplified.result('Finestre lontane • '+label,false),place,place.yaw);
          }
          const shell=set(b.result(label),place,place.yaw);
          const close=set(fine.result('Serramenti • '+label),place,place.yaw);
          const sphere=shell.geometry.boundingSphere.clone().applyMatrix4(shell.matrix);
          sphere.radius+=2.2;
          houses.push({p:place,shell,close,far,sphere,usingFine:false});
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
  function houseLODs(camera,power){
    const scoped=power>1.015, usingFrustum=scoped&&camera?.isPerspectiveCamera;
    if(usingFrustum){
      camera.updateWorldMatrix(true,false);
      lensMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      lensFrustum.setFromProjectionMatrix(lensMatrix,T.WebGLCoordinateSystem,camera.reversedDepth);
    }
    const detail=quality==='ultra'?1.89:quality==='low'?.485:1;
    for(const h of houses){
      const d=(h.p.x-lastX)**2+(h.p.z-lastZ)**2;
      const magnify=scoped&&(!usingFrustum||lensFrustum.intersectsSphere(h.sphere))?power:1;
      // Use image scale, not the capped cutoff for rocks and trail markers.
      // Keep the painted windows and real window surrounds mutually exclusive.
      const hysteresis=magnify>1&&h.usingFine?1.11:1;
      const range2=44100*magnify*magnify*(magnify<=1?detail:Math.max(.84,detail))*hysteresis;
      h.usingFine=d<range2;
      h.shell.visible=d<5625e4*(magnify>1?2.56:1);
      h.close.visible=h.shell.visible&&h.usingFine;
      if(h.far)h.far.visible=h.shell.visible&&!h.usingFine&&d<(2200*Math.min(5,magnify))**2;
      h.shell.castShadow=d<32400;
      h.close.castShadow=d<5625;
      // One depth quantum for a window/beam at long range, not a biased
      // whole building. Near-material and winter maps stay identical.
      h.close.material=magnify>1&&d>62500&&d<4840000?distantJoinery:material;
    }
  }
  function updateOptics(camera,power=1){
    power=clamp(finite(power)?power:1,1,20);
    if(power<=1.015&&lastOptics<=1.015)return;
    lastOptics=power;lastCamera=power>1.015?camera:null;
    houseLODs(lastCamera,power);
  }
  function update(x,z,dt,opticsZoom=1,camera=null){
    lastX=x;lastZ=z;
    const power=clamp(finite(opticsZoom)?opticsZoom:1,1,20);
    lastOptics=power;lastCamera=power>1.015?camera:null;
    const zoom=Math.min(3.4,power)**2;
    for(const item of draw){
      const d=(item.p.x-x)**2+(item.p.z-z)**2;
      item.mesh.visible=d<item.d2*zoom;item.mesh.castShadow=d<item.shadow;
    }
    houseLODs(lastCamera,power);
    birds.position(x,z);
    if(dt===0)birds.fly(0);
  }
  function dispose() {
    group.removeFromParent();
    const used=new Set();
    group.traverse(o=>{if(o.geometry)used.add(o.geometry)});
    used.forEach(g=>g.dispose());buildingMats.forEach(m=>m.dispose());map?.dispose();surface?.dispose();micro.value?.dispose();birds.material.dispose();
    for(const s of solids){const i=obstacles.indexOf(s);if(i>=0)obstacles.splice(i,1)}
  }
  const start=terrain.start||markers[0]||{x:0,z:0};
  setQuality(initialQuality);update(start.x,start.z,0);
  return {group,update,updateOptics,animate:birds.fly,checkPoints:markers,setQuality,setWinter,dispose};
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

// Lavaredo: ridge perpendicular to the path, limestone dining room
// under a projecting larch loft. All trim shares the existing surface atlas.
function lavaredoRefuge(b,f,far,site,r){
  const {hx:w,hz:d}=site,h=floorH*2,rise=huts[2].rise,peak=h+rise,slope=rise/w;
  const dark=0x483326,oak=0x906540,cut=0xb2a296,red=0xb43a2c,zinc=0x777471;
  const foot=Math.max(.42,site.y-site.low+.32);
  b.box(0,-foot*.5,0,w*2+.1,foot,d*2+.1,0xb7b0a3,'stone',.83);
  b.box(0,.025,0,w*2+.14,.14,d*2+.14,cut);
  // The entrance wall is set back 72 cm. The benches and posts fit on
  // the recessed apron instead of occupying the walkable path.
  b.box(0,1.39,-.30,2*w-.20,2.69,2*d-.84,0xe3dfd4,'stone',.91);
  b.box(0,4.19,0,2*w-.09,2.90,2*d-.09,dark,'wood');
  b.box(0,2.765,0,2*w+.17,.185,2*d+.17,dark);
  pitched(b,d,w,h,rise,0x827973,0xa98566,Math.PI/2);
  // Weathered stone stack with flashing, open smoke channels and rain cap.
  const cx=-1.27,cz=-2.49;
  b.box(cx,peak-.39,cz,.71,1.27,.81,0xd8cfc1,'stone');
  const flashing=x=>peak+x*slope+.047;
  const L=cx-.481,R=cx+.481;
  f.face([L,flashing(L),cz+.51],[R,flashing(R),cz+.51],[R,flashing(R),cz-.51],[L,flashing(L),cz-.51],0x594f46);
  b.box(cx,peak+.23,cz,.83,.105,.91,zinc);
  b.box(cx,peak+.312,cz,.61,.135,.69,0x383335);
  for(const s of [-1,1])f.box(cx+s*.309,peak+.351,cz,.074,.16,.655,0xb2a391);
  b.box(cx,peak+.44,cz,.91,.08,.96,0x625c53);
  // Face-oriented timber beam with a real underside and a narrow sunlit edge.
  function beam(x,y,X,Y,z,thick,tint){
    const dx=X-x,dy=Y-y,L=Math.hypot(dx,dy),a=-dy*.5*thick/L,c=dx*.5*thick/L;
    const A=[x-a,y-c,z],B=[X-a,Y-c,z],C=[X+a,Y+c,z],D=[x+a,y+c,z];
    const back=P=>[P[0],P[1],z-.093];
    f.face(A,B,C,D,tint,'rail');
    f.face(back(A),back(B),B,A,dark);
    f.face(D,C,back(C),back(D),0xa07954);
  }
  // Bevelled jambs, inset panes, opening sash and cast sills. The dark
  // reveals are geometry so they still have depth with shadows switched off.
  function light(x,y,z,W,H,salt,shutters){
    const a=x-W/2,c=x+W/2,l=y-H/2,t=y+H/2,Z=z+.146,Q=z+.023;
    const paint=shutters?0xd9c29b:0xccad80;
    far.panel(x,y,z+.038,W+.12,H+.12,0x60707a);
    f.panel(x,y,z+.010,W+.35,H+.30,dark);
    f.panel(x,y,Q,W,H,0xf0f1ef,['glass1','glass','glass2'][salt%3],1.17,salt%2===1);
    for(const side of [-1,1]){
      const u=x+side*W/2,v=u+.073*side;
      f.face([u,l,Q],[v,l-.065,Z],[v,t+.065,Z],[u,t,Q],0x8a7359,'rail');
      f.face([v,l-.065,Z],[v+.074*side,l-.065,Z],[v+.074*side,t+.065,Z],[v,t+.065,Z],paint,'rail');
      f.face([v+.074*side,l-.065,Z],[v+.074*side,l-.065,z],[v+.074*side,t+.065,z],[v+.074*side,t+.065,Z],dark);
    }
    for(const side of [-1,1]){
      const u=y+side*H/2,v=u+.065*side;
      f.face([a,u,Q],[c,u,Q],[c+.073,v,Z],[a-.073,v,Z],side===1?dark:cut);
      f.panel(x,v+.032*side,Z,W+.294,.067,paint,'rail');
    }
    f.box(x,l-.119,z+.101,W+.411,.085,.244,shutters?oak:cut,'rail');
    const panes=W>1.29?3:2;
    for(let j=1;j<panes;j++)f.box(a+W*j/panes,y,Q+.029,.047,H,.054,paint);
    f.panel(x,y+H*.207,Q+.058,W,.043,paint);
    if(!shutters)return;
    const tone=[red,0xba4435,0xae3226,0xa6352c][salt%4];
    for(const s of [-1,1]){
      const start=x+s*(W/2+.164),outer=start+s*.417;
      const outZ=Z+.012+((salt+(s===1?2:0))%5)*.034;
      f.face([start,l-.087,Z],[outer,l-.087,outZ],[outer,t+.108,outZ],[start,t+.108,Z],tone,'slats'+(salt%2),1.08,s===1);
      f.face([outer,l-.087,outZ],[outer,l-.087,outZ-.041],[outer,t+.108,outZ-.041],[outer,t+.108,outZ],0x843224);
      f.panel(outer,y-.15,outZ+.01,.038,.118,0x393c3a);
      far.panel((start+outer)*.5,y,z+.046,.42,H+.187,tone);
    }
  }
  for(let side=0;side<4;side++){
    const front=side===0,gable=side%2===0,span=gable?w:d,z=gable?d:w;
    const wall=front?d-.72:gable?d-.12:w-.10;
    const angle=side*Math.PI*.5, offset=side===1?.30:-.30;
    b.turn(angle);f.turn(angle);far.turn(angle);
    // Short independent boards keep the grain and knot scale constant.
    const bays=gable?6:4,step=2*span/bays;
    for(let i=0;i<bays;i++){
      const x=-span+(i+.5)*step;
      b.panel(x,4.235,z,step,2.81,i%3===0?0xb88d64:0xad8662,'wood',.965,i%2===0);
      f.box(x-step*.5+.03,4.246,z+.030,.062,2.788,.083,0x79573f);
    }
    for(const s of [-1,1]){
      f.box(s*(span-.10),4.21,z+.042,.211,2.843,.162,dark,'rail');
      for(let k=0;k<8;k++){
        const size=(k+side)%2?.36:.51;
        const joint=gable?s*(w-.12-size*.5):offset+s*(d-.45-size*.5);
        f.box(joint,.279+k*.321,wall+.022,size,.299,.087,k%3?0xbdb5a7:0xa9a499,'rock');
      }
    }
    if(gable){
      for(let k=0;k<6;k++){
        const x=(k-2.5)*2.39;
        light(x,4.118,z,1.006,1.169,k+side*3,true);
        if(front&&(k===1||k===4))flowerBox(f,x,3.375,z+.06,r);
      }
      for(let k=-1;k<=1;k++)light(k*2.286,6.932,d,.774,.864,k+side+7,false);
      for(const s of [-1,1]){
        // Framed gables, projecting purlins and bargeboards.
        beam(0,peak-.126,s*(w+.486),h-.329,d+.525,.217,0x735337);
        beam(s*3.076,h+.153,s*4.417,h+1.251,d+.124,.145,oak);
        f.box(s*3.076,h+.94,d+.046,.132,1.861,.147,0x745236,'rail');
        for(let j=0;j<5;j++){
          if(!j&&s<0)continue;
          const x=s*j*1.856,y=peak-Math.abs(x)*slope;
          f.box(x,y-.248,d+.223,.207,.26,.66,0x75563f,'rail');
          f.panel(x,y-.25,d+.562,.128,.137,0x9f7952);
        }
      }
      b.box(0,h+.021,d+.049,2*w+.047,.14,.165,dark);
      f.box(0,peak-.624,d+.035,.156,.804,.171,oak);
      if(front){
        // Large double-framed enamel name under the sheltered attic.
        b.box(0,h+.055,d+.16,6.88,.795,.169,0x482f1b);
        b.panel(0,h+.07,d+.254,6.704,.678,0xffffff,'name2',1.23);
        f.box(0,h+.48,d+.20,7.03,.068,.328,oak,'rail');
        for(const s of [-1,1])for(let k=0;k<3;k++){
          light(s*(2.08+2.122*k),1.492,wall,1.453,1.374,3*k+(s+1),false);
        }
        entry(f,wall);
        far.panel(0,1.178,wall+.039,1.817,2.298,0x524032);
        // Recessed portico and two slatted seats on the apron.
        for(const s of [-1,1]){
          for(const a of [1.219,5.258,7.51]){
            const x=s*a;
            b.box(x,1.416,d-.116,.167,2.584,.182,0x6c4c36,'rail');
            f.box(x,.353,d-.116,.256,.495,.272,0xa7a198,'rock');
            beam(x,2.139,x+s*(a===1.219?.552:-.552),2.677,d-.023,.124,oak);
            f.box(x,2.59,d-.305,.249,.183,.703,0x8b6849);
            f.panel(x,2.411,d-.016,.043,.043,0x33332f);
          }
          const x=s*3.183;
          for(const t of [-1,1]){
            f.box(x+t*1.153,.292,d-.27,.151,.468,.367,0x6f4d38);
            f.box(x+t*1.153,.521,d-.496,.124,.307,.103,0x6f4d38);
          }
          for(let i=0;i<3;i++)f.box(x,.524,d-.279+(i-1)*.15,2.946,.064,.14,0x946a48,'rail');
          f.box(x,.658,d-.5,2.972,.15,.076,oak,'rail');
        }
        f.box(0,2.603,d-.19,2*w,.16,.26,0x724d34,'rail');
      }else{
        // Service façade: a doubled loading door, transom and two smaller openings.
        for(const s of [-1,1]){
          light(s*3.249,1.483,wall,1.8,1.186,6+s,false);
          light(s*5.98,1.722,wall,.98,.705,8+s,false);
          f.panel(s*.644,1.176,wall+.033,1.259,2.161,0x9e8362,'wood');
          f.panel(s*.644,1.959,wall+.063,.995,.29,0xd4dad6,'glass1');
          beam(s*.132,.234,s*1.191,1.719,wall+.157,.127,oak);
          f.box(s*1.302,1.226,wall+.078,.109,2.244,.145,dark);
          f.box(s*.121,1.068,wall+.089,.031,.304,.081,zinc);
        }
        f.box(0,2.333,wall+.096,2.835,.151,.241,dark);
        far.panel(0,1.224,wall+.043,2.667,2.314,0x695245);
      }
    }else{
      for(let k=0;k<4;k++){
        const x=(k-1.5)*2.054;
        light(x,4.158,z,.90,1.137,side+3*k,true);
        light((k-1.5)*2.107+offset,1.491,wall,1.182,1.317,k+side*2,false);
      }
      // Standing-seam roof, two snow guards, strapped iron drains, roof lights.
      const lip=h-.47*slope;
      for(let j=0;j<20;j++){
        const x=(2*(21+25*j-5)/502-1)*(span+.47);
        f.face([x-.024,lip+.008,z+.47],[x,lip+.046,z+.47],[x,peak+.044,0],[x-.024,peak+.008,0],0x735f54);
        f.face([x,lip+.046,z+.47],[x+.024,lip+.008,z+.47],[x+.024,peak+.008,0],[x,peak+.044,0],0x8b867d);
      }
      for(const sx of [-1,1]){
        const x=sx*(d-.525)+offset;
        f.box(x,h*.489,z+.158,.097,h-.255,.12,0x6a6b69);
        for(let i=0;i<4;i++)f.box(x,.4+i*1.54,z+.059,.136,.053,.353,0x494846);
        f.box(x,lip-.023,z+.325,.105,.105,.389,0x73746f);
        f.box(x,lip-.142,z+.179,.158,.203,.157,0x706c65);
        f.box(x,lip-.041,z+.179,.193,.049,.213,0x928f83);
        const u=1.893*sx+.273*side,v=z*.483;
        for(const [a,e,q,tint,mat] of [[.627,.799,.069,0x534c45,'none'],[.535,.72,.081,0x7895a3,'glass1'],[.037,.72,.095,zinc,'none']]){
          const P=peak-v*slope+q;
          f.face([u-a,P-e*slope,v+e],[u+a,P-e*slope,v+e],[u+a,P+e*slope,v-e],[u-a,P+e*slope,v-e],tint,mat);
        }
      }
      f.box(0,lip-.072,z+.539,2*d+.993,.132,.146,zinc);
      for(const e of [.456,.694])f.box(0,h+e*slope+.177,z-e,d*2+.27,.053,.057,0x64625b);
      for(let k=-4;k<=4;k++)f.box(k*1.153,h+.328,z-.559,.05,.213,.345,0x595955);
    }
  }
  b.turn();f.turn();far.turn();
}
