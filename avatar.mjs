// An original lightweight touring rig. All measurements are in metres; the
// bind pose faces -Z. No model downloads, loaders, fonts or textures required.
const TAU = 2*Math.PI;
const sat = t=>Math.max(0, Math.min(1,t));
const mix = (a,b,t)=>a+(b-a)*t;
const smooth = t=>sat(t)**2*(3-2*sat(t));
const power = (x,k)=>Math.sign(x)*Math.pow(Math.abs(x),k);
const clamp = (x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const upperLen=.447, lowerLen=.430, ankle=.097;
const C = {
  pant:0x364650,knee:0x293945,edge:0x53636c,boot:0x754a32,toe:0x302c29,
  sole:0x1c2124,gaiter:0x1a252a,lace:0xd59b52,laceDark:0x49362b,
  shell:0xc45331,shoulder:0x963f2a,sleeve:0xc55835,seam:0x843a2d,trim:0xdd8050,
  pack:0x315054,lid:0x426767,pocket:0x233d44,strap:0x222d32,
  webbing:0x354147,buckle:0x111b20,zip:0x202426,metal:0x818585,ivory:0xf8d99a,
  glove:0x282c2c,palm:0x343534,skin:0xc7825d,shade:0x8f553a,hair:0x372924,
};
const CLOTH=[.86,.005,1], LEATHER=[.655,.018,.86], RUBBER=[.895,.00,.42],
  NYLON=[.755,.01,.91], FLEECE=[.95,.00,1.15], WEB=[.885,.005,1.11],
  METAL=[.37,.47,.06], SKIN=[.57,.00,.14], GLASS=[.19,.09,.00], HAIR=[.72,.00,.43];
const surfaces=new Map([
  ...[C.shell,C.shoulder,0xb46e55,0xaf563d].map(c=>[c,NYLON]),
  ...[0x213937].map(c=>[c,FLEECE]),
  ...[C.strap,C.webbing,C.pack,C.pocket,C.lid].map(c=>[c,WEB]),
  ...[C.boot,C.toe,0x976342,0xb47a4c,0x80523b,0x84684b,C.glove,C.palm].map(c=>[c,LEATHER]),
  ...[C.sole,C.gaiter,C.buckle,C.zip,0x282b2c,0x313330,0x252928].map(c=>[c,RUBBER]),
  ...[C.metal,0xa4a7a1,0x93a8aa,0xb1b9b7,0x8f9899,0x5d6866].map(c=>[c,METAL]),
  ...[C.skin,C.shade,0x80523d,0xae6f51,0xd28b68,0x683f30,0x704232].map(c=>[c,SKIN]),
  ...[0x162d38,0x253133,0x273738,0x283e42,0x304349,0x3c5256,0x27383c,0x73989e,0x77a2af,0x618799,0x48646c,0x46565f,
      0x14292f,0x1e4455,0x316375,0x5c847e,0x91a9a7].map(c=>[c,GLASS]),
  [C.hair,HAIR]
]);
function meshBuilder(T, fabric, dye=null) {
  const p=[], c=[], f=[], surfaces3=[], cache=new Map();
  function v(x,y,z,clr,mul=1) {
    if(!cache.has(clr))cache.set(clr,new T.Color(dye?.[clr]??clr));
    const col=cache.get(clr); c.push(col.r*mul,col.g*mul,col.b*mul);
    const response=surfaces.get(clr)||CLOTH;
    const [roughness,metalness,grain]=response;
    surfaces3.push(roughness,metalness,grain,response===LEATHER?1:response===RUBBER?.54:0);
    p.push(x,y,z); return p.length/3-1;
  }
  // Section format: [height, half-width, half-depth, z center, x center, roundness]
  // Lower powers let footwear and bags take a soft rectangular cross section.
  function loft(rows,colors,n=14,folds=0,sculpt=null,cap=3) {
    let previous=-1;
    const first=p.length/3;
    for(let j=0;j<rows.length;j++){
      const [y,w,d,cz=0,cx=0,k=1]=rows[j], start=p.length/3;
      const clr=Array.isArray(colors)?colors[j]:colors;
      for(let i=0;i<n;i++){
        const a=TAU*i/n, x=power(Math.sin(a),k), z=-power(Math.cos(a),k);
        const fold=folds*(.42*Math.sin(a*3-j*1.6)+.3*Math.sin(a*6+j*.71)+.28*Math.cos(a*5+j*3.2));
        const pt=[cx+w*x*(1+fold),y,cz+d*z*(1+fold),clr,(j===0||j===rows.length-1?.78:1)*(1+fold*2.1)];
        if(sculpt)sculpt(pt,i,j,a,x,z);
        v(...pt);
      }
      if(previous>=0)for(let i=0;i<n;i++) {
        const next=(i+1)%n;
        f.push(previous+i,start+i,previous+next,previous+next,start+i,start+next);
      }
      previous=start;
    }
    for(let i=1;i<n-1;i++){
      if(cap&1)f.push(first,first+i,first+i+1);
      if(cap&2)f.push(previous,previous+i+1,previous+i);
    }
  }
  function oval(x,y,z,w,h,d,color,n=10,layers=6) {
    const rows=[];
    for(let i=0;i<=layers;i++){
      const a=Math.PI*(.497*2*i/layers-.497),r=Math.cos(a);
      rows.push([y+Math.sin(a)*h,w*r,d*r,z,x]);
    }
    loft(rows,color,n);
  }
  function box(x,y,z,w,h,d,color,k=.30) {
    const o=Math.min(w,h,d)*.10;
    loft([[y-h*.5,w*.44,d*.44,z,x,k],[y-h*.5+o,w*.5,d*.5,z,x,k],
          [y+h*.5-o,w*.5,d*.5,z,x,k],[y+h*.5,w*.44,d*.44,z,x,k]],color,10);
  }
  /** A parallel-transport tube, optional tapered radius per control point. */
  function cord(points,r,color,n=6) {
    const X=new T.Vector3(),Y=new T.Vector3(),Z=new T.Vector3(),tmp=new T.Vector3();
    let prev=-1;
    for(let j=0;j<points.length;j++){
      const u=points[Math.max(0,j-1)], b=points[Math.min(j+1,points.length-1)];
      Z.set(b[0]-u[0],b[1]-u[1],b[2]-u[2]).normalize();
      if(!j){
        if(Math.abs(Z.y)<.87)Y.set(0,1,0);else Y.set(1,0,0);
      }
      X.crossVectors(Y,Z).normalize();Y.crossVectors(Z,X).normalize();
      const a=points[j],rr=Array.isArray(r)?r[j]:r,start=p.length/3;
      for(let i=0;i<n;i++){
        const t=TAU*i/n;
        tmp.copy(X).multiplyScalar(Math.cos(t)*rr).addScaledVector(Y,Math.sin(t)*rr);
        v(a[0]+tmp.x,a[1]+tmp.y,a[2]+tmp.z,color);
      }
      if(prev>=0)for(let i=0;i<n;i++){
        const m=(i+1)%n;
        f.push(prev+i,prev+m,start+i,prev+m,start+m,start+i);
      }
      prev=start;
    }
  }
  // Fine locked stitches, intentionally placed only at wearable close-up edges.
  function sew(points, color, pitch=.010, radius=.0008, fill=.65) {
    for(let i=1;i<points.length;i++){
      const a=points[i-1], b=points[i], length=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]), count=Math.max(1,Math.round(length/pitch));
      for(let j=0;j<count;j++){
        const la=(j+(1-fill)*.5)/count,lb=(j+(1+fill)*.5)/count;
        cord([a.map((e,k)=>mix(e,b[k],la)), a.map((e,k)=>mix(e,b[k],lb))],radius,color,4);
      }
    }
  }
  function tapedZip(points,size=1) {
    cord(points,.0056*size,C.zip,8);
    const flanks=points.map(([x,y,z])=>[x+.009*size,y,z+.0013*size]);
    sew(flanks,0xaf563d,.0105*size,.00070*size);
    for(let h=1;h<points.length;h++){
      const a=points[h-1],b=points[h],count=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/(.0065*size)));
      for(let k=0;k<count;k++){
        const t=(k+.5)/count,x=mix(a[0],b[0],t),y=mix(a[1],b[1],t),z=mix(a[2],b[2],t)-.00495*size;
        cord([[x-.00245*size,y-.0011*size,z],[x+.00245*size,y+.0004*size,z]],.00069*size,0x5d6866,4);
      }
    }
  }
  function zipper(x,y,z,scale=1) {
    box(x,y,z,.012*scale,.018*scale,.009*scale,C.metal);
    cord([[x,y,z-.003],[x+.003,y-.013*scale,z-.006],[x+.006,y-.025*scale,z-.006]],.003*scale,C.zip);
    box(x+.006,y-.028*scale,z-.006,.006*scale,.01*scale,.004*scale,C.ivory);
  }
  function finish(name,parent,material=fabric,skin=null) {
    const geo=new T.BufferGeometry(),uv=[];
    for(let i=0;i<p.length;i+=3)uv.push(p[i]*6.3+p[i+2]*4.7,p[i+1]*6.3-p[i+2]*2.6);
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('surfaceResponse',new T.Float32BufferAttribute(surfaces3,4));
    geo.setIndex(f);geo.computeVertexNormals();
    let mesh;
    if(!skin)mesh=new T.Mesh(geo,material);
    else {
      // Continuous cloth over joints instead of intersecting rigid cylinders.
      const iw=[], idx=[];
      for(let i=1;i<p.length;i+=3){
        const t=smooth((skin.joint-p[i]+skin.width)/(2*skin.width));
        idx.push(0,1,0,0); iw.push(1-t,t,0,0);
      }
      if(skin.flex){
        // A bind-space corrective preserves fabric volume and compresses the
        // inside of the joint in the real bend direction. It is shared by
        // normal, depth and preview passes via Three’s native morph target.
        const cut=new Float32Array(p.length),deltas=new Float32Array(p.length);
        for(let i=0;i<p.length;i+=3){
          const x=p[i],y=p[i+1],z=p[i+2],radius=Math.hypot(x,z);
          const t=(y-skin.joint)/(skin.width*1.29);
          let mx=x,my=y,mz=z;
          if(Math.abs(t)<1&&radius>.021){
            const inside=smooth(.5+.5*skin.flex*z/radius),profile=1-smooth(Math.abs(t));
            const ribs=Math.cos(t*(skin.flex>0?8.4:10.6)+x*24)+.27*Math.sin(t*14+x*31);
            const amplitude=skin.flex>0?.013:.010;
            const change=profile*amplitude*(.79+(ribs*.44-.27)*inside);
            mx+=x*change/radius;mz+=z*change/radius;
            my-=t*.0062*profile*inside;
          }
          cut[i]=mx;cut[i+1]=my;cut[i+2]=mz;
          deltas[i]=mx-x;deltas[i+1]=my-y;deltas[i+2]=mz-z;
        }
        const shape=new T.BufferGeometry();
        shape.setAttribute('position',new T.BufferAttribute(cut,3));shape.setIndex(geo.index);
        shape.computeVertexNormals();
        const baseNormals=geo.attributes.normal.array,targetNormals=shape.attributes.normal.array;
        for(let i=0;i<targetNormals.length;i++)targetNormals[i]-=baseNormals[i];
        geo.morphAttributes.position=[new T.BufferAttribute(deltas,3)];
        geo.morphAttributes.normal=[shape.attributes.normal];geo.morphTargetsRelative=true;
      }
      geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(idx,4));
      geo.setAttribute('skinWeight',new T.Float32BufferAttribute(iw,4));
      mesh=new T.SkinnedMesh(geo,material);
      mesh.add(skin.first);skin.first.add(skin.second);
      skin.second.position.y=skin.joint;
      mesh.bind(new T.Skeleton([skin.first,skin.second]));
      mesh.frustumCulled=false;
    }
    mesh.castShadow=true;mesh.receiveShadow=true;mesh.name=name;parent.add(mesh);return mesh;
  }
  return {loft,oval,box,cord,sew,tapedZip,zipper,finish};
}

// Each palette is local to a garment, never a change to the shared material.
// All four series are stable save-file indices. A palette only replaces dye;
// the original textile, hides, fasteners, rubber and reflective tape stay distinct.
const coats=[
  null,
  {[C.shell]:0x3168b9,[C.shoulder]:0x183c61,[C.sleeve]:0x2a5ba2,[C.seam]:0x192c4d,
   [C.trim]:0x79d2e2,[C.ivory]:0xccebf7,0xb46e55:0x6d97bd,0xaf563d:0x81b1da},
  {[C.shell]:0xe49e37,[C.shoulder]:0xb66623,[C.sleeve]:0x38534d,[C.seam]:0x6b4323,
   [C.trim]:0xecd598,[C.ivory]:0xffefce,0xb46e55:0xf5c983,0xaf563d:0x694322},
  {[C.shell]:0xece4ce,[C.shoulder]:0x1e425c,[C.sleeve]:0xe3dcca,[C.seam]:0x33637a,
   [C.trim]:0xef7639,[C.ivory]:0xf97435,0xb46e55:0xd29461,0xaf563d:0x78919c}
];
const legDyes=[
  null,
  {[C.pant]:0x676e4b,[C.knee]:0x434d39,[C.edge]:0x999c75,[C.gaiter]:0x393e2e,
    0x304049:0x4b5335,0x33444f:0x626849,0x2a3940:0x4b4d34},
  {[C.pant]:0xb8a07a,[C.knee]:0x776e59,[C.edge]:0xd5b789,[C.gaiter]:0x504839,
    0x304049:0x97815e,0x33444f:0xab9470,0x2a3940:0x776347},
  {[C.pant]:0x23466b,[C.knee]:0x142939,[C.edge]:0x607c90,[C.gaiter]:0x233147,
    0x304049:0x1c374f,0x33444f:0x1a3755,0x2a3940:0x13293d}
];
const leathers=[
  null,
  {[C.boot]:0x262c2e,[C.toe]:0x192225,[C.lace]:0xbb5033,0x976342:0x50524f,
    0x80523b:0x3b4346,0x84684b:0x655d53,0x563b2d:0x242c2e,0xad8865:0x8d8a7e},
  {[C.boot]:0xc39864,[C.toe]:0x574638,[C.lace]:0x6c3d28,0x976342:0xdfb67e,
    0x80523b:0x976544,0x84684b:0xa37c54,0x563b2d:0x654634,0xad8865:0xf3d597},
  {[C.boot]:0x747e82,[C.toe]:0x233545,[C.lace]:0xe6eef3,0x976342:0x8da5b5,
    0x80523b:0x2a8fa4,0x84684b:0xc9d0d2,0x563b2d:0x3c565c,0xad8865:0x89b6c7}
];
const packDyes=[null,
  {[C.pack]:0xa43e32,[C.pocket]:0x612727,[C.lid]:0xcf5d3a,0x65807a:0xb57761,
    0x5d7773:0x8b5a51,0x688780:0xd79c79},
  {[C.pack]:0xd89c2f,[C.pocket]:0x866232,[C.lid]:0xedb951,0x65807a:0xe3ce95,
    0x5d7773:0x66432d,0x688780:0xffda84},null];
// Interpolated cross-sections form sewn baffles in silhouette, not painted lines.
function quilt(rows,lo,hi,count,extra){
  const out=[];
  function section(y,amount){
    let k=0;while(k+2<rows.length&&rows[k+1][0]<y)k++;
    const a=rows[k],b=rows[k+1],u=sat((y-a[0])/(b[0]-a[0]));
    const f=(j,v=0)=>mix(a[j]??v,b[j]??v,u);
    out.push([y,f(1)+extra*amount,f(2)+extra*.76*amount,f(3),f(4),f(5,1),.74+.26*amount,k+Math.round(u)]);
  }
  for(let j=0;j<rows.length&&rows[j][0]<lo;j++){const a=rows[j];out.push([a[0],a[1],a[2],a[3],a[4],a[5],1,j]);}
  for(let i=0;i<count;i++)for(const [u,d] of [[0,0],[.13,.69],[.48,1],[.86,.71]])
    section(mix(lo,hi,(i+u)/count),d);
  section(hi,0);
  for(let j=0;j<rows.length;j++){const a=rows[j];if(a[0]>hi)out.push([a[0],a[1],a[2],a[3],a[4],a[5],1,j]);}
  return out;
}

function makeBoot(B,side,parent,style=0) {
  const b=B(), {loft,cord,box,sew}=b;
  // Anatomical rocker sole: packed rubber heel, high abrasion toe cap and
  // separated tread blocks. The ankle sits directly above the heel cup.
  const rows=[
    [-.092,.053,.135,-.058,0,.70],[-.085,.059,.150,-.061,0,.71],
    [-.071,.062,.154,-.061,0,.74],[-.063,.062,.155,-.061,0,.72],
    [-.055,.062,.153,-.060,0,.72],[-.049,.059,.152,-.059,0,.7],
    [-.036,.058,.15,-.059,0,.71],[-.023,.056,.145,-.055,0,.7],
    [-.008,.054,.128,-.046,0,.65],[.006,.053,.102,-.027,0,.69],
    [.017,.055,.086,-.014,0,.8],[.032,.057,.078,-.006,0,.9],
    [.055,.059,.071,-.001],[.067,.057,.066,.001],[.073,.052,.064,.002],
  ];
  loft(rows,[C.sole,C.sole,C.sole,0x84684b,0x80523b,C.toe,C.toe,C.boot,0x976342,C.boot,C.boot,C.boot,C.toe,C.palm,C.palm],20,0,(p,i,j,a,x,z)=>{
    const outer=Math.max(0,side*x),toe=Math.max(0,-z);
    p[1]+=.020*toe**7*(j<7?1:.5);
    p[0]+=.005*side*toe*(1-outer);
    p[2]+=.018*toe*outer;
    if(z<-.73&&j<8)p[3]=C.toe;
  });
  for(let i=0;i<6;i++){
    const z=.059-i*.043, y=-.093+(i===5?.004:0);
    for(const s of [-1,1])box(s*.028,y,z,.043,.008,.025,C.sole,.4);
  }
  const rand=[], welt=[];
  for(let i=0;i<=22;i++){
    const a=TAU*i/22,q=-power(Math.cos(a),.722),toe=Math.max(0,-q),x=power(Math.sin(a),.724);
    rand.push([.0629*x+.005*side*toe*(1-Math.max(0,side*x)),-.0575+.0198*toe**7,-.0606+.1546*q+.018*toe*Math.max(0,side*x)]);
    welt.push([.0609*x+.005*side*toe*(1-Math.max(0,side*x)),-.0485+.0198*toe**7,-.059+.1532*q+.018*toe*Math.max(0,side*x)]);
  }
  cord(rand,.00148,0x282b2c,5);cord(welt,.00128,0x80523b,5);
  sew(welt.map(([x,y,z])=>[x*1.01,y+.0021,z]),0x84684b,.015,.00063);
  // Tongue and loop.
  loft([[-.005,.028,.032,-.123],[.006,.030,.034,-.101],[.025,.028,.026,-.076],
        [.052,.027,.025,-.059],[.082,.03,.017,-.054]],C.toe,12);
  box(0,.060,-.078,.032,.012,.005,0xa65c30);
  cord([[-.017,.042,.064],[-.012,.077,.081],[.012,.077,.081],[.017,.042,.064]],.005,C.palm);
  for(const s of [-1,1]){
    cord([[s*.047,-.03,-.148],[s*.055,-.014,-.094],[s*.057,.01,-.052],[s*.054,.043,-.036],
          [s*.045,.055,.035],[s*.038,.029,.061]],.0018,0x563b2d);
    sew([[s*.048,-.03,-.148],[s*.056,-.014,-.094],[s*.058,.01,-.052],[s*.055,.043,-.036],
         [s*.046,.055,.035],[s*.039,.029,.061]],0xad8865,.008,.00095);
    cord([[s*.047,-.041,.05],[s*.053,-.012,.037],[s*.054,.008,.018],[s*.052,.02,-.02]],.006,C.toe);
  }
  const eyelets=[[.003,-.139,.031],[.015,-.118,.031],[.027,-.100,.033],[.042,-.085,.033],[.057,-.074,.035]];
  eyelets.forEach(([y,z,w],j)=>{
    for(const s of [-1,1]){
      box(s*w,y,z,.009,.009,.011,0x534b3c);
      if(j) {
        const [ly,lz,lw]=eyelets[j-1];
        cord([[s*lw,ly,lz],[0,(y+ly)*.5+.006,(z+lz)*.5-.005],[-s*w,y,z]],.0025,C.lace,5);
      }
    }
  });
  cord([[-.033,.057,-.074],[-.008,.069,-.080],[.012,.073,-.074],[.022,.079,-.070],
    [.019,.087,-.065],[.005,.081,-.065],[0,.069,-.072]],.0018,C.lace,6);
  cord([[.035,.057,-.074],[.009,.070,-.079],[-.013,.073,-.074],[-.022,.083,-.070],
    [-.014,.092,-.063],[0,.075,-.066]],.0018,C.lace,6);
  if(style===1){
    // High padded ankle with a red pull and reinforcing heel seam.
    loft([[.044,.06,.072],[.056,.063,.074],[.092,.06,.07],[.102,.055,.065]],C.boot,16,.019);
    cord([[side*.048,.045,.047],[side*.048,.09,.04],[side*.045,.1,.04]],.004,C.lace);
  } else if(style===2){
    for(const s of [-1,1]){
      const seam=[[s*.052,-.026,-.109],[s*.056,.003,-.072],[s*.05,.032,-.045]];
      cord(seam,.005,0x80523b);sew(seam,0xad8865,.006,.001);
    }
  } else if(style===3){
    loft([[.03,.059,.075],[.05,.065,.078],[.076,.064,.075],[.095,.062,.071],[.11,.063,.068]],
      [C.toe,C.boot,0x976342,0x80523b,C.toe],18);
    box(side*.062,.069,-.009,.009,.021,.033,C.metal);
    for(const zz of [-.04,-.01,.02])cord([[side*.056,-.025,zz],[side*.06,.016,zz+.021]],.0031,0x80523b);
  }
  return b.finish('Trek boot',parent);
}

function makeLeg(T,B,side,pelvis,style=0){
  const thigh=new T.Bone(),shin=new T.Bone(),foot=new T.Group();
  thigh.name='Hip';shin.name='Knee';foot.name='Ankle';
  const b=B(),{loft,cord,box,sew}=b;
  loft([[-.855,.058,.059,.001],[-.842,.062,.061],[-.83,.062,.061],
    [-.813,.066,.067,.002],[-.794,.064,.062],[-.779,.068,.067],
    [-.76,.063,.066,.003],[-.731,.068,.069],[-.705,.063,.064],
    [-.66,.066,.068,.006],[-.61,.073,.075,.015],[-.57,.071,.073,.009],
    [-.535,.069,.071,.004],[-.507,.071,.075,-.002],[-.494,.073,.075,-.006],
    [-.465,.072,.078,-.011],[-.442,.073,.081,-.009],[-.421,.077,.082,-.006],
    [-.394,.075,.085],[-.36,.078,.088],[-.29,.085,.096,.003],
    [-.245,.088,.102],[-.215,.091,.102,.003],[-.168,.094,.109],
    [-.11,.096,.111,.004],[-.064,.095,.107,.005],[.005,.084,.096,.006],
    [.044,.058,.069,.004]],C.pant,18,.044,(p,i,j,a,x,z)=>{
      const t=(p[1]+.486)/.134,front=z<-.30-.42*t*t;
      if(j<5||j===7)p[3]=C.gaiter;
      if(j>=10&&j<=18&&front)p[3]=C.knee;
      if(j>19&&side*x>.7)p[3]=0x304049;
      if(j===2||j===6||j===16||j===23)p[4]*=.81;
      if(j>2&&j<24)p[1]+=.007*Math.sin(a*2+2*j);
      if(j===13||j===17)p[1]+=.008*z;
    });
  // Gusset seams along both outer pant legs.
  cord([[side*.061,-.788,-.016],[side*.064,-.705,-.012],[side*.073,-.613,-.012],
    [side*.068,-.535,-.013],[side*.072,-.48,-.009],[side*.073,-.45,-.012],
    [side*.074,-.409,-.012],[side*.078,-.36,-.012],[side*.084,-.28,-.014],
    [side*.092,-.186,-.014],[side*.094,-.09,-.012]],.002,C.edge);
  for(const s of [-1,1]){
    const knee=[[s*.033,-.603,-.063],[s*.055,-.557,-.051],[s*.061,-.515,-.05],
      [s*.063,-.452,-.053],[s*.055,-.422,-.069],[s*.038,-.389,-.078]];
    cord(knee,.00145,C.knee,5);
    sew(knee.map(([x,y,z])=>[x+s*.0016,y,z-.0011]),C.edge,.0145,.00062);
  }
  box(side*.084,-.245,.0,.018,.129,.115,0x33444f,.55);
  box(side*.092,-.198,.0,.012,.032,.112,0x2a3940,.52);
  cord([[side*.098,-.184,.041],[side*.098,-.184,-.039]],.003,C.zip);
  box(side*.098,-.193,-.039,.006,.022,.009,0xb1b9b7);
  if(style===1){
    // Bellows cargo pocket on the outer thigh, with snaps and reinforced pleat.
    const x=side*.092;
    box(x,-.262,.002,.033,.141,.122,0x33444f,.42);
    box(x*1.17,-.215,.002,.009,.039,.128,0x2a3940,.43);
    for(const z of [-.043,.043])b.oval(side*.115,-.224,z,.002,.005,.005,C.buckle,7,4);
    cord([[x*1.18,-.329,.002],[x*1.18,-.232,.002]],.0022,C.edge);
  }else if(style===2){
    loft([[-.829,.064,.065],[-.813,.072,.075],[-.793,.073,.076,.003],[-.735,.074,.078,.007],
      [-.658,.078,.082,.014],[-.624,.081,.084,.016],[-.606,.082,.084,.017]],
      [C.gaiter,C.knee,C.knee,C.knee,C.knee,C.gaiter,C.edge],20,.012);
  }else if(style===3){
    for(const y of [-.671,-.685])
      cord([[side*.05,y,-.046],[side*.067,y,.002],[side*.05,y,.052]],.0042,0xb1b9b7);
  }
  // Belt hem above the boot.
  loft([[-.804,.067,.07],[-.792,.068,.068],[-.785,.066,.067]],C.webbing,12);
  box(side*.064,-.794,-.006,.007,.018,.02,0x5f6868);
  const skin=b.finish('Articulated trekking pants',pelvis,undefined,{first:thigh,second:shin,joint:-upperLen,width:.083,flex:1});
  skin.position.set(side*.093,0,0);
  shin.add(foot);foot.position.y=-lowerLen;
  // Footwear is a separate slot and never rebinds the leg skeleton.
  return {thigh,shin,foot,side,skin,anchor:null,goal:new T.Vector3(),hip:new T.Vector3(),
    anklePitch:0, roll:0, turn:0, terrainY:0, stance:false};
}

// Raglan opening, rolled edge and return lining. In front, the vest falls
// into a soft V over the base layer; at the nape it rises with the shoulders.
function neckline(style){
  const [h,drop,w,d,topW,topD,frontRise,sideRise,backRise,shift]=[
    [.561,.016,.110,.102,.086,.080,.035,.051,.059,.003],
    [.564,.013,.116,.104,.091,.086,.031,.057,.062,.004],
    [.553,.036,.115,.105,.086,.082,.021,.028,.040,.003],
    [.563,.016,.111,.103,.088,.087,.044,.055,.064,.004]
  ][style];
  const angleInfo=a=>{
    const x=Math.sin(a),z=-Math.cos(a),f=Math.max(0,-z),back=Math.max(0,z);
    const asym=shift*(.58*Math.sin(a+.36)+.37*Math.sin(2*a-.56));
    return {x,z,f,back,asym,bend:Math.pow(f,style===2?3.3:3.9)};
  };
  const dropAt=a=>{const q=angleInfo(a);return drop*q.bend-.004*q.back-q.asym;};
  function point(a,row){
    const q=angleInfo(a),{x,z,f,back,bend,asym}=q;
    const rootY=h-dropAt(a),rootZ=.005;
    if(row===0)return [x*w,rootY,rootZ+d*z];
    const rise=sideRise+f*f*(frontRise-sideRise)+back*back*(backRise-sideRise);
    const scallop=asym*.57+.0036*Math.sin(3*a+.7)*f+.0021*Math.sin(4*a+1.31);
    const y=rootY+rise+scallop;
    const rimZ=.003+.006*f*f-.002*back;
    if(row<=5){
      const t=[0,.23,.49,.75,.92,1][row];
      const bunch=Math.sin(t*2.85)*(style===2?.0063:.0086)*(1-.63*bend);
      const wave=Math.sin(4*a+.85+2*t)*(.0019+.0026*f)+.0019*Math.sin(a*7.0-.9);
      const aW=mix(w,topW,t)+bunch+wave;
      const aD=mix(d,topD,t)+.76*bunch+wave;
      return [x*aW+.0024*t,mix(rootY,y,t),mix(rootZ,rimZ,t)+z*aD];
    }
    const t=[0,0,0,0,0,0,.112,.37,.73,1][row];
    const linerW=mix(topW-.0041,.057,t),linerD=mix(topD-.0043,.056,t);
    const below=style===2?.486:.493;
    return [x*linerW+.0024*(1-t),mix(y-.0023,below+.012*back,t),mix(rimZ,.002,t)+z*linerD];
  }
  return {point,dropAt};
}
function makeShell(T,B,parent,style=0){
  const b=B(),{loft,cord,box,sew,tapedZip,zipper}=b, neck=neckline(style);
  let rows=[[-.029,.184,.134,.004,0,.68],[-.018,.198,.142,.003,0,.69],[-.011,.199,.144,0,0,.69],
    [.010,.197,.144,0,0,.71],[.048,.191,.139,0,0,.8],[.073,.189,.138,.002],[.085,.17,.12],
    [.125,.164,.117],[.167,.18,.129],[.189,.174,.122],[.243,.17,.123],
    [.29,.18,.125],[.34,.19,.131,-.004],[.392,.196,.133,-.003],
    [.425,.20,.134,-.004],[.477,.203,.129,-.002],[.505,.205,.125],
    [.527,.193,.121,.002],[.539,.169,.115,.004],[.552,.137,.11,.005],
    [.562,.111,.103,.005]];
  const padded=style===1||style===2;
  if(padded)rows=quilt(rows,.014,.521,style===1?8:5,style===1?.012:.008);
  loft(rows,C.shell,32,padded?.012:.031,(p,i,j,a,x,z)=>{
    const y=p[1];
    if(padded){
      // Sew the baffles into the flat zipper placket; lofted insulation can't
      // protrude through the zipper or make the teeth appear in segments.
      const centre=z<-.60?1-smooth(Math.abs(x)/.39):0;
      const volume=(rows[j][6]-.74)/.26*(style===1?.012:.008);
      p[2]-=z*volume*.76*centre;
      p[4]*=mix(rows[j][6],1,.65*centre);j=rows[j][7];
    }
    if(j>15&&Math.abs(x)>.35)p[3]=C.shoulder;
    if(style===3&&j<10)p[3]=C.shoulder;
    if(style===2&&j>16&&Math.abs(x)>.71)p[3]=C.sleeve;
    if(j===0||j===1)p[3]=C.seam;
    if(j===3||j===9||j===16)p[4]*=.88;
    p[4]*=1+.045*Math.sin(a*2.6+j*.69)+.02*Math.cos(j*1.1+a*2);
    const chest=Math.max(0,1-Math.abs(p[1]-.402)/.133);
    const front=Math.max(0,-z);
    p[2]-=.009*chest*front*Math.sin(a*2.68)**2;
    p[1]+=.004*Math.sin(a*3.1+2*j)+.005*x*chest;
    if(j>=16&&j<20)p[0]*=1.029;
    p[1]-=neck.dropAt(a)*smooth((y-.478)/.084);
    if(y===.562)[p[0],p[1],p[2]]=neck.point(a,0);
  },1);
  // The collar has an actual hole and rolled, sewn lining, rather than two
  // filled tubes. The end of the lining hides far below the visible neck.
  const collarRow=Array.from({length:10},(_,j)=>[j,1,1]);
  const inner=style===2?0x213937:C.seam,outer=style===2?C.shoulder:C.shell;
  loft(collarRow,[C.shell,outer,outer,outer,C.shoulder,outer,inner,inner,inner,inner],32,0,
    (p,i,j,a)=>{
      [p[0],p[1],p[2]]=neck.point(a,j);
      p[4]=(j<6?.946: .83)*(1+.026*Math.sin(a*5+.57)*(j>0?1:0));
    },2);
  const piping=[];
  for(let j=0;j<=38;j++){
    const a=TAU*j/38,[x,y,z]=neck.point(a,4);
    piping.push([x+.00055*Math.sin(a),y-.0012,z-.00055*Math.cos(a)]);
  }
  cord(piping,.00112,C.seam,5);
  sew(piping.map(([x,y,z])=>[x,y+.0014,z]),style===2?0xb46e55:0xaf563d,.013,.00058,.72);
  const throat=neck.point(0,0),lip=neck.point(0,4);
  const pin=style===2?[0,.508,-.128]:[lip[0],lip[1]-.006,lip[2]-.0029];
  const shut=style===2?[]:[[throat[0],throat[1],throat[2]-.0023],pin];
  const upZip=style===2?[...pin]:[0,mix(.51,throat[1],.57),mix(-.134,throat[2]-.003,.57)];
  // Main waterproof zip and twin pocket zips.
  if(style===3){
    // Pullover storm guard, zipped chest and a real double-wall map pocket.
    tapedZip([[0,.358,-.15],[0,.50,-.14],upZip,...shut],.94);
    box(0,.216,-.121,.247,.141,.044,C.shoulder,.45);
    box(0,.272,-.145,.244,.048,.013,C.seam);
    cord([[-.109,.25,-.153],[.109,.25,-.153]],.0025,C.trim);
    for(const s of [-1,1])box(s*.102,.265,-.155,.013,.013,.004,C.buckle);
  }else tapedZip([[0,-.018,-.145],[0,.038,-.143],[0,.083,-.131],[0,.126,-.125],
    [0,.168,-.133],[0,.23,-.132],[0,.29,-.133],[0,.34,-.141],[0,.429,-.143],
    [0,style===2?.496:.512,-.135],upZip,...shut]);
  zipper(pin[0],pin[1]-.009,pin[2]-.004,style===2?.85:.92);
  for(const s of [-1,1]){
    cord([[s*.142,.12,-.063],[s*.126,.18,-.091],[s*.111,.238,-.101],
      [s*.096,.293,-.111]],.005,C.seam);
    zipper(s*.097,.283,-.113,.72);
    sew([[s*.148,.123,-.068],[s*.132,.18,-.096],[s*.116,.238,-.106],
      [s*.099,.293,-.117]],0xb46e55,.010,.00092);
    const point=neck.point(s*.80,0);
    const sag=style===2?.014:.006;
    const cover=[[point[0],point[1]-.006,point[2]-.0004],[s*.105,.528-sag,-.086],
      [s*.139,.503-sag,-.091],[s*.166,.480,-.079],[s*.185,.473,-.061],[s*.198,.464,-.027]];
    cord(cover,.00147,C.seam,5);
    sew(cover.map(([x,y,z])=>[x,y+.0026,z-.0014]),0xaf563d,.012,.00070);
    cord([[s*.184,.347,-.041],[s*.18,.417,-.042],[s*.182,.467,-.049],
      [s*.176,.496,-.054],[s*.162,.534,-.071]],.0018,0xaf563d);
  }
  if(style===2){
    for(const s of [-1,1]){
      const binding=[[s*.157,.266,-.069],[s*.162,.362,-.084],[s*.158,.448,-.093],
        [s*.158,.514,-.089],[s*.156,.549,-.058],[s*.156,.555,.013],
        [s*.16,.513,.086],[s*.169,.422,.082],[s*.17,.307,.055]];
      cord(binding,.005,C.seam,7);
      cord([[s*.044,.314,-.139],[s*.082,.315,-.13]],.003,C.seam);
    }
  }
  cord([[-.074,.327,-.13],[-.072,.383,-.134],[-.072,.431,-.133]],.004,C.seam);
  zipper(-.073,.423,-.136,.66);
  // A discreet stitched ridgeline sign on the shell.
  cord([[.041,.407,-.14],[.051,.42,-.14],[.056,.414,-.14],[.062,.422,-.14],[.075,.405,-.14]],.0018,C.ivory,5);
  if(style===3)for(const side of [-1,1]){
    const [x,y,z]=neck.point(side*.64,3);
    cord([[x,y,z-.002],[x+side*.009,y-.034,z-.013],[x+side*.009,.508,-.142],
      [x+side*.015,.478,-.147]],.00245,C.trim);
    box(x+side*.015,.478,-.147,.008,.011,.006,C.buckle);
  }
  return b.finish('Weatherproof shell',parent);
}
function makeArm(T,B,s,parent,style=0){
  const upper=new T.Bone(),elbow=new T.Bone(), wrist=new T.Group();
  upper.name='Shoulder';elbow.name='Elbow';
  const b=B(),{loft,cord,box,sew}=b;
  let rows=[[-.588,.042,.043],[-.571,.046,.047],[-.562,.049,.05],
    [-.543,.052,.056],[-.532,.054,.053],[-.509,.053,.054],[-.498,.05,.055],
    [-.466,.057,.059],[-.411,.061,.064],[-.385,.064,.067],[-.356,.06,.064],
    [-.337,.065,.069],[-.318,.065,.067],[-.30,.064,.067],[-.289,.061,.066],
    [-.265,.066,.071],[-.239,.062,.07],[-.166,.071,.076],[-.116,.075,.083],
    [-.063,.078,.085],[-.01,.08,.084],[.027,.074,.077],[.051,.061,.065],
    [.069,.043,.049],[.074,.015,.024]];
  if(style===1)rows=quilt(rows,-.547,-.046,8,.009);
  loft(rows,C.sleeve,18,style===1?.018:.037,(p,i,j,a,x,z)=>{
      if(style===1){p[4]*=rows[j][6];j=rows[j][7];}
      if(j>=19||j<=2||(j>6&&j<14&&z>.27))p[3]=C.shoulder;
      if(style===2)p[3]=(j<3||j>8&&j<16&&z>.35)?0x213937:C.sleeve;
      if(style===3&&(j<=8||j===16))p[3]=C.shoulder;
      if(j===4||j===9||j===13||j===15||j===20)p[4]*=.8;
      if(j>1&&j<19)p[1]+=.008*Math.sin(a*2+j*2.6);
    });
  loft([[-.598,.042,.044],[-.583,.047,.047],[-.562,.048,.049],[-.556,.046,.048]],C.strap,14);
  box(s*.047,-.578,-.004,.008,.016,.042,C.buckle);
  cord([[s*.038,-.571,-.026],[s*.043,-.565,-.014],[s*.048,-.564,.004],[s*.042,-.570,.024]],.0017,C.webbing);
  sew([[s*.06,-.246,-.029],[s*.059,-.278,-.033],[s*.057,-.315,-.039],[s*.056,-.35,-.044]],
    0xaf563d,.0125,.00064);
  cord([[s*.077,-.045,.01],[s*.074,-.107,.01],[s*.069,-.169,.01],
    [s*.063,-.247,.012],[s*.063,-.288,.009]],.0023,C.seam);
  // Small woven reflective chevron on the sleeve and a stitched panel edge.
  cord([[s*.073,-.11,-.024],[s*.075,-.119,-.006],[s*.074,-.111,.012]],.0026,0xe3ba8d,5);
  cord([[s*.031,-.408,-.051],[s*.055,-.403,-.022],[s*.062,-.398,.01],
    [s*.05,-.401,.036],[s*.023,-.408,.054]],.0018,C.seam,5);
  const skin=b.finish('Softshell sleeve',parent,undefined,{first:upper,second:elbow,joint:-.319,width:.087,flex:-1});
  skin.position.set(s*.19,.472,.003);
  elbow.add(wrist);wrist.position.y=-.565+.319;
  const g=B();
  g.loft([[-.118,.026,.036],[-.10,.032,.044],[-.067,.030,.045],
    [-.038,.029,.039],[-.016,.032,.036],[.01,.031,.033]],C.glove,12,.032);
  g.box(s*.026,-.074,.002,.014,.054,.063,C.palm,.62);
  for(let i=0;i<4;i++){
    const z=-.028+i*.019,dy=[.049,.055,.049,.040][i];
    g.cord([[s*.009,-.099,z],[s*.009,-.119,z],[-s*.002,-.115-dy*.48,z+.002],
      [-s*.018,-.107-dy*.82,z+.005],[-s*.032,-.096-dy*.72,z+.008]],
      [.0115,.0115,.0105,.010,.008],C.glove,7);
    g.oval(s*.018,-.104,z,.009,.015,.009,C.palm,7,4);
  }
  g.cord([[-s*.011,-.051,-.026],[-s*.028,-.073,-.041],[-s*.036,-.089,-.028],[-s*.034,-.102,-.01]],
    [.018,.017,.014,.011],C.palm,8);
  if(s<0){
    // Altimeter worn immediately below the cuff, facing the outside of the wrist.
    g.loft([[-.054,.034,.042],[-.05,.036,.044],[-.031,.04,.045],[-.028,.037,.043]],C.strap,12);
    g.oval(-.042,-.043,-.008,.012,.025,.025,C.buckle,14,9);
    g.oval(-.048,-.043,-.008,.008,.022,.022,C.metal,14,9);
    g.oval(-.051,-.043,-.008,.006,.019,.019,0x162d38,14,9);
    g.cord([[-.057,-.038,-.017],[-.057,-.042,-.008],[-.057,-.053,-.002]],.0016,C.ivory,5);
    g.box(-.045,-.044,-.032,.007,.009,.006,C.trim);
  }
  g.finish('Glove',wrist);
  return {upper,elbow,wrist,s,skin};
}

function makePack(T,B,parent,style=0){
  if(style===3)return new T.Group();
  // Shoulder harness, sternum strap, adjusters and padded lumbar belt.
  const a=B();
  a.loft([[.06,.187,.132],[.074,.19,.14],[.104,.186,.136],[.135,.18,.131],[.144,.175,.13]],C.strap,18,.012);
  a.box(0,.103,-.138,.069,.037,.012,C.buckle);
  a.box(0,.103,-.146,.036,.023,.009,C.webbing);
  for(const s of [-1,1]){
    const shoulder=[[s*.182,.122,-.02],[s*.179,.169,-.058],[s*.151,.237,-.088],
      [s*.131,.291,-.102],[s*.115,.363,-.117],[s*.109,.455,-.125],[s*.114,.511,-.118],
      [s*.122,.555,-.084],[s*.126,.574,-.036],[s*.126,.576,.025],[s*.12,.544,.125],[s*.12,.466,.167]];
    a.cord(shoulder,[.009,.012,.014,.021,.025,.025,.027,.027,.026,.025,.025,.025],C.strap,9);
    a.cord(shoulder.slice(1,-1).map(([x,y,z],i)=>[x,y+.021*(i>5?1:0),z-(i<=5?.022:0)]),.006,C.webbing,6);
    a.box(s*.125,.298,-.124,.041,.028,.014,C.buckle);
    a.box(s*.125,.297,-.133,.023,.009,.004,C.metal);
    a.cord([[s*.14,.272,-.108],[s*.152,.20,-.101],[s*.172,.16,-.096]],.005,C.strap);
    a.box(s*.094,.089,-.123,.105,.021,.011,C.webbing);
  }
  a.box(0,.38,-.148,.223,.021,.009,C.webbing);
  a.box(-.023,.38,-.157,.035,.028,.013,C.buckle);
  a.box(-.023,.38,-.165,.017,.016,.006,0xd78027);
  a.finish('Climbing harness',parent);
  const rig=new T.Group();parent.add(rig);rig.name='Pack sway';
  const b=B(),{loft,cord,box,oval,sew}=b;
  loft([[.021,.106,.068,.205,0,.66],[.034,.15,.105,.208,0,.65],
    [.076,.167,.118,.213,0,.59],[.149,.171,.121,.214,0,.63],
    [.245,.166,.123,.218,0,.63],[.34,.168,.122,.217,0,.69],
    [.398,.174,.123,.215,0,.69],[.467,.178,.116,.212,0,.78],
    [.526,.161,.108,.209,0,.74],[.553,.125,.077,.203,0,.73]],
    [C.pocket,C.pocket,C.pocket,C.pack,C.pack,C.pack,C.pack,C.pack,C.zip,C.zip],20,.019);
  loft([[.444,.18,.117,.219,0,.63],[.451,.183,.119,.219,0,.63],
    [.462,.181,.121,.219,0,.64],[.472,.183,.122,.219,0,.65],
    [.519,.18,.119,.221,0,.68],[.558,.165,.108,.218,0,.72],
    [.579,.134,.092,.217,0,.76],[.588,.089,.059,.217]],
    [C.pocket,C.strap,C.lid,C.lid,C.lid,C.lid,C.lid,C.lid],22,.013);
  loft([[.083,.119,.035,.309,0,.62],[.108,.139,.045,.308,0,.64],
    [.148,.141,.05,.31,0,.55],[.226,.144,.046,.313,0,.62],
    [.291,.14,.031,.327,0,.66],[.322,.124,.028,.331,0,.68],
    [.339,.092,.011,.331,0,.64]],C.pocket,15,.021);
  for(const s of [-1,1]){
    // Roll-top side compression and external stretch pockets.
    loft([[.062,.021,.04,.216,s*.161,.6],[.08,.038,.064,.214,s*.16,.73],
      [.125,.041,.074,.21,s*.16,.76],[.21,.046,.075,.205,s*.16,.74],
      [.245,.046,.073,.205,s*.16,.75],[.253,.047,.075,.205,s*.16,.75]],
      [C.strap,C.pocket,C.pocket,C.pack,C.webbing,C.strap],13,.023);
    cord([[s*.156,.085,.3],[s*.153,.152,.315],[s*.151,.24,.31],[s*.146,.36,.316],
      [s*.14,.438,.310],[s*.134,.469,.29]],.004,0x65807a);
    for(const h of [.15,.36]){
      cord([[s*.136,h,.119],[s*.174,h,.16],[s*(h<.2?.204:.177),h-.016,.21],
        [s*.186,h-.012,.271],[s*.126,h+.012,.334]],.009,C.strap,7);
      box(s*.17,h,.30,.019,.024,.017,C.buckle);
    }
    cord([[s*.101,.477,.328],[s*.102,.444,.33],[s*.105,.397,.34],[s*.104,.346,.351]],.011,C.strap);
    box(s*.104,.391,.348,.031,.045,.015,C.buckle);
    box(s*.104,.392,.357,.019,.015,.007,C.webbing);
    cord([[s*.105,.369,.353],[s*.102,.315,.372],[s*.095,.29,.369]],.005,C.webbing);
    box(s*.104,.425,.35,.024,.013,.009,0x928d72);
    cord([[s*.077,.344,.344],[s*.04,.347,.349],[0,.347,.35]],.0018,0x5d7773,5);
    sew([[s*.127,.319,.334],[s*.143,.286,.340],[s*.147,.235,.338],
      [s*.145,.151,.336],[s*.133,.108,.332]],0x688780,.012,.00125);
    cord([[s*.12,.298,.355],[s*.12,.235,.361],[s*.115,.173,.364],[s*.104,.105,.354]],.003,C.webbing);
    for(const h of [.289,.202,.112])box(s*.112,h,.361,.016,.022,.009,C.strap);
    cord([[s*.11,.288,.367],[-s*.11,.202,.367],[s*.106,.112,.361]],.0028,0x9ea886,5);
  }
  // Rear fabric logo, water-resistant zipper, high visibility rescue pull.
  cord([[-.147,.513,.308],[-.122,.521,.33],[-.072,.523,.343],[0,.523,.343],
         [.072,.523,.343],[.118,.521,.331],[.147,.513,.308]],.004,C.pocket);
  box(-.091,.522,.341,.014,.01,.009,C.metal);
  cord([[-.091,.522,.343],[-.09,.495,.349],[-.08,.486,.349]],.003,C.trim,5);
  cord([[-.032,.415,.343],[-.014,.436,.345],[-.003,.424,.345],[.008,.44,.345],[.031,.415,.343]],.0024,0xe6dfbc,6);
  box(0,.401,.343,.044,.004,.005,0xbfcbb4);
  cord([[-.037,.570,.202],[-.034,.610,.223],[-.018,.618,.224],[.019,.618,.224],[.034,.610,.223],[.037,.57,.207]],.007,C.strap);
  // Brushed metal trail flask with contrasting cap on the left.
  loft([[.22,.035,.035,.21,-.168],[.287,.034,.034,.21,-.17],[.303,.027,.026,.21,-.171],
    [.315,.019,.019,.21,-.171],[.328,.019,.019,.21,-.172]],0x93a8aa,14);
  loft([[.319,.023,.023,.21,-.172],[.335,.024,.024,.21,-.172],[.341,.021,.021,.21,-.172]],0x252a2a,12);
  cord([[-.193,.329,.21],[-.204,.353,.21],[-.186,.364,.206],[-.177,.336,.21]],.0035,0xe2a851,6);
  // Slim folded trekking poles, safely seated in the right side pocket.
  for(let i=0;i<2;i++){
    const x=.183+i*.012,z=.179+i*.049;
    cord([[x,.206,z],[x+.005,.38,z]],.006,C.buckle,7);
    cord([[x+.005,.375,z],[x+.01,.455+i*.045,z]],.0066,0xa4a7a1,7);
    cord([[x+.01,.448+i*.045,z],[x+.012,.525+i*.045,z],[x+.013,.555+i*.045,z]],
      [.011,.014,.018],C.toe,8);
    oval(x+.013,.554+i*.045,z,.017,.013,.017,C.palm,8,4);
    cord([[x+.012,.54+i*.045,z],[x+.008,.501+i*.045,z+.025],[x+.006,.469+i*.045,z+.028],
      [x+.005,.468+i*.045,z+.018],[x+.012,.531+i*.045,z]],.003,C.strap,5);
  }
  if(style===1){
    // Lash a closed-cell bivouac roll along the crown. The two visible end
    // spirals and compression straps sit on the *same* swaying luggage mesh.
    const y=.617,z=.268,r=.071;
    const roll=(profiles,dye)=>loft(profiles.map(([x,d])=>[x,d,d,z]),dye,20,0,p=>{
      const xx=p[0];p[0]=p[1];p[1]=y-xx;
    });
    roll([[-.238,r*.91],[-.229,r],[-.13,r],[-.11,r*.965],[.11,r*.965],[.13,r],[.229,r],[.238,r*.91]],0x728884);
    for(const s of [-1,1]){
      const x=s*.127;
      roll([[x-.013,r+.001],[x-.011,r+.004],[x+.011,r+.004],[x+.013,r+.001]],C.strap);
      cord([[x,y+.009,z+r],[x,.555,.336],[x,.481,.339]],.009,C.strap);
      box(x,.561,.342,.025,.022,.014,C.buckle);
      const end=[];
      for(let i=0;i<84;i++){
        const a=i*.281,d=.007+.056*i/83;
        end.push([s*.239,y+d*Math.cos(a),z+d*Math.sin(a)]);
      }
      cord(end,.0018,0x394e4e,4);
    }
  }
  const body=b.finish('34 litre alpine pack',rig);
  if(style===2){body.scale.set(.86,.737,.8);body.position.set(0,.091,.043);}
  if(style===1){body.scale.set(1.035,1.022,1.036);body.position.z=-.006;}
  return rig;
}

function makeHead(T,B,parent){
  // Face geometry is sculpted in millimetres, but rendered on the unchanged
  // metre-scale hiker skeleton. No photograph or external asset is used.
  const pivot=new T.Group();pivot.position.set(0,.577,-.009);pivot.name='Look';parent.add(pivot);
  const pixels=new Uint8Array(128*128*4);
  let seed=0x154e0c6b;
  for(let i=0;i<pixels.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const q=seed>>>24,p=q/255,x=(i>>2)&127,y=i>>9;
    pixels[i]=Math.round(128+46*(p-.5)-92*p**10);
    pixels[i+1]=96+Math.round(57*(.5+.5*Math.sin(x*.491+y*.294+1.8*Math.sin(y*.245))));
    // Two channels shared by all haircuts: aligned fine fibres and broader,
    // discontinuous locks. Both tile with matching slope at U/V boundaries.
    const u=x/128*TAU,v=y/128*TAU;
    const flow=u+.052*Math.sin(v*2+.81*Math.sin(u*3))+.021*Math.sin(v*5-u*4);
    const fibre=.51*Math.cos(flow*29+1.03*Math.sin(flow*7))
      +.24*Math.cos(flow*47+.96*Math.sin(v*3+flow*6))
      +.17*Math.cos(flow*61+.2*Math.sin(v*4-flow*9));
    const lock=.44*Math.cos(flow*9+1.31*Math.sin(flow*4+v*2))
      +.32*Math.cos(flow*16-.86*Math.sin(flow*7-v));
    pixels[i+2]=Math.round(128+122*fibre);pixels[i+3]=Math.round(132+106*lock);
  }
  const pores=new T.DataTexture(pixels,128,128,T.RGBAFormat);
  pores.wrapS=pores.wrapT=T.RepeatWrapping;pores.generateMipmaps=true;
  pores.minFilter=T.LinearMipmapLinearFilter;pores.magFilter=T.LinearFilter;pores.needsUpdate=true;
  const gaze={value:new T.Vector2()},pupilColor={value:new T.Color()},lipColor={value:new T.Vector3()},faceWidth={value:1};
  const material=new T.MeshStandardMaterial({vertexColors:true,map:pores,roughness:.64,metalness:0});
  material.customProgramCacheKey=()=> 'alpine-portrait-pbr4-fibre-cervical';
  material.onBeforeCompile=s=>{
    s.uniforms.uEyeAim=gaze;s.uniforms.uIris=pupilColor;s.uniforms.uLip=lipColor;s.uniforms.uFaceWidth=faceWidth;
    s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
      attribute vec4 portraitSurface;
      attribute vec2 eyeCoord;
      varying vec4 vPortrait;
      varying vec2 vEyeCoord;
      varying vec3 vFeature;
    `).replace('#include <begin_vertex>',`#include <begin_vertex>
      vPortrait=portraitSurface;
      vEyeCoord=eyeCoord;
      vFeature=position*1000.;
    `);
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec4 vPortrait;
      varying vec2 vEyeCoord;
      varying vec3 vFeature;
      uniform vec2 uEyeAim;
      uniform vec3 uIris;
      uniform vec3 uLip;
      uniform float uFaceWidth;
      float faceBell(float t){return 1./(1.+t*t*(1.+.64*t*t));}

    `).replace('#include <map_fragment>',`
      // Small surface variations blur into each other at hiking distance.
      // The map is an in-memory tile of pores, sebum and fine hair fibres.
      // On the scalp the UV follows brush direction, not world-space XY.
      float scalp=step(.5,vPortrait.z);
      vec4 portraitSample=texture2D(map,vMapUv);
      float fibre=portraitSample.b-.5, lock=portraitSample.a-.52;
      float portraitGrain=mix(portraitSample.r-.5,.82*fibre+.51*lock,scalp);
    `).replace('#include <color_fragment>',`#include <color_fragment>
      float skinAlbedo=(portraitGrain+(.5+portraitSample.g)*.18-.17)*vPortrait.y*.64;
      diffuseColor.rgb*=1.+mix(skinAlbedo, .68*fibre+.49*lock, scalp);
      // The scalp catches a thin warm scatter on backlit ridges; fine
      // variation stays in the material even when silhouettes mip down.
      diffuseColor.rgb+=scalp*(.004+.007*max(0.,lock))*vec3(1.,.81,.65);
      float lipShade=0.;
      if(vFeature.z<-65.&&vFeature.y>86.&&vFeature.y<103.){
        float lx=vFeature.x*uFaceWidth, ly=vFeature.y, ax=abs(lx);
        float center=93.8+1.3*pow(lx/24.,2.)-1.04*faceBell((lx+.53)/3.8)
          +.63*faceBell((ax-5.9)/3.8)+.27*sin(lx*.139);
        float area=pow(max(0.,1.-pow(lx/24.3,2.)),.82);
        float crest=ly>center?5.06+1.24*faceBell((ax-5.6)/3.15)-.95*faceBell(lx/3.5):5.8;
        float lipEdge=abs(ly-center)/max(.001,crest*area);
        lipShade=(1.-smoothstep(.55,1.09,lipEdge))*smoothstep(.01,.26,area);
        float crease=(1.-smoothstep(.16,.68+fwidth(ly)*.35,abs(ly-center)))*smoothstep(.03,.43,area);
        float lipGroove=sin(lx*3.79+.85*sin(lx*2.19)+.85*ly)*.018;
        diffuseColor.rgb=mix(diffuseColor.rgb,uLip*(.966+lipGroove+.026*(1.-smoothstep(center,center+3.,ly))),lipShade);
        diffuseColor.rgb*=1.-.63*crease;
      }
      if(vPortrait.w>.5){
        // The iris is radial and looks with the head; the lid's own varying
        // masks the globe, so no geometry is painted on top of the face.
        vec2 p=vEyeCoord-uEyeAim;
        float r=length(p), a=atan(p.y+.0001,p.x);
        float aa=clamp(.68*fwidth(r),.056,.48);
        float rib=.17*sin(31.*a+r*.94)+.12*sin(57.*a-r*1.28);
        float ring=1.-.54*smoothstep(4.4,5.62,r);
        float gold=(.11+.12*rib)*(1.-smoothstep(2.4,4.3,r));
        vec3 lens=(uIris*(.86+.37*smoothstep(1.7,4.2,r)+rib)+uIris*vec3(.57,.23,.015)*gold)*ring;
        lens=mix(lens,vec3(.006,.0045,.0043),1.-smoothstep(2.07-aa,2.35+aa,r));
        float lidLit=clamp(dot(diffuseColor.rgb,vec3(.26,.64,.10))/.49,.30,1.0);
        diffuseColor.rgb=mix(diffuseColor.rgb,lens*lidLit,1.-smoothstep(5.28-aa,5.66+aa,r));
        // Restrained wet reflection, smaller than the pupil and separate
        // from roughness/specular response to in-world lights.
        vec2 glint=(p-vec2(-1.50,1.77))*vec2(.94,1.27);
        diffuseColor.rgb+=vec3(.186,.208,.231)*(1.-smoothstep(.26,.60+aa,length(glint)))*lidLit;
      }
    `).replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=clamp(vPortrait.x-.12*portraitGrain-lipShade*.056-.24*scalp*lock,.12,.88);
    `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      vec3 skinDx=dFdx(-vViewPosition),skinDy=dFdy(-vViewPosition);
      vec3 skinT1=cross(skinDy,normal),skinT2=cross(normal,skinDx);
      float skinArea=dot(skinDx,skinT1)*faceDirection;
      float microHeight=mix(portraitGrain*.00044*vPortrait.y, .00026*fibre+.00067*lock,scalp);
      vec2 skinGrad=vec2(dFdx(microHeight),dFdy(microHeight));
      normal=normalize(max(abs(skinArea),1e-11)*normal-sign(skinArea)*(skinT1*skinGrad.x+skinT2*skinGrad.y));
    `);
  };
  const face=new T.Mesh(new T.BufferGeometry(),material);
  face.name='Portrait';face.castShadow=true;face.receiveShadow=true;pivot.add(face);
  const defaults={width:50,jaw:50,nose:50,eyes:50,skin:1,eyeColor:0,hairColor:1,hair:1,beard:0};
  const limits={width:100,jaw:100,nose:100,eyes:100,skin:4,eyeColor:3,hairColor:4,hair:3,beard:2};
  const skinSurf=[.65,.69,0,0],lipsSurf=[.59,.36,0,0],wetSurf=[.44,.145,0,0],
    globeSurf=[.238,0,0,1],hairSurf=[.683,.51,1,0],cutSurf=[.65,.23,0,0];
  let applied,blinks=[],lastBlink=0,neckRest=null;
  const lastNeck=new T.Quaternion(0,0,0,0);
  function bendNeck(g){
    const q=pivot.quaternion;
    if(!neckRest||1-Math.abs(q.dot(lastNeck))<2e-8)return false;
    lastNeck.copy(q);
    const {weights,positions,n,count}=neckRest;
    const p=g.attributes.position,normal=g.attributes.normal,a=p.array,b=normal.array;
    // The root follows the chest, not the skull. Quaternion interpolation
    // gives the exposed neck soft twist without collapsing the throat width.
    let j=0;
    for(let i=0;i<count;i++,j+=3){
      const s=1-weights[i];
      const k=1+s*(q.w-1);
      const inv=1/Math.sqrt(s*s*(q.x*q.x+q.y*q.y+q.z*q.z)+k*k);
      const x=-q.x*s*inv,y=-q.y*s*inv,z=-q.z*s*inv,w=k*inv;
      const rx=positions[j],ry=positions[j+1],rz=positions[j+2];
      const ax=2*(y*rz-z*ry),ay=2*(z*rx-x*rz),az=2*(x*ry-y*rx);
      a[j]=rx+w*ax+y*az-z*ay;a[j+1]=ry+w*ay+z*ax-x*az;a[j+2]=rz+w*az+x*ay-y*ax;
    }
    // Recover surface gradients only on the animated rings. The first
    // unbent head row participates so there is no hard lighting seam.
    for(let i=0,k=0;i<count;i++,k+=3){
      const m=i%n,lo=3*(m>0?i-1:i+n-1),hi=3*(m<n-1?i+1:i-n+1);
      const dn=3*(i>=n?i-n:i),up=3*(i+n);
      const ux=a[hi]-a[lo],uy=a[hi+1]-a[lo+1],uz=a[hi+2]-a[lo+2];
      const vx=a[up]-a[dn],vy=a[up+1]-a[dn+1],vz=a[up+2]-a[dn+2];
      const x=vy*uz-vz*uy,y=vz*ux-vx*uz,z=vx*uy-vy*ux;
      const l=1/Math.max(1e-12,Math.sqrt(x*x+y*y+z*z));
      b[k]=x*l;b[k+1]=y*l;b[k+2]=z*l;
    }
    p.addUpdateRange(0,count*3);normal.addUpdateRange(0,count*3);normal.needsUpdate=true;
    return true;
  }
  function animate(t,dt,yaw,pitch){
    const a=1-Math.exp(-16*dt);
    gaze.value.x+= (clamp(-yaw*5.1+Math.sin(t*.91)*.26,-3.3,3.3)-gaze.value.x)*a;
    gaze.value.y+= (clamp(pitch*4.7+Math.sin(t*1.3+.7)*.1,-1.8,1.8)-gaze.value.y)*a;
    const k=Math.floor(t/4.6), onset=2.13+1.67*(.5+.5*Math.sin(k*3.07+1.7));
    const p=(t-k*4.6-onset)/.158;
    const v=p<0||p>1?0:(p<.39?smooth(p/.39):smooth((1-p)/.61));
    // Both face motions submit small dirty ranges to the same buffer.
    const geometry=face.geometry,pos=geometry.attributes.position;
    const bent=bendNeck(geometry);
    if(Math.abs(v-lastBlink)<.0005){if(bent)pos.needsUpdate=true;return;}
    lastBlink=v;
    for(const record of blinks){
      let o=record.base*3;
      for(let i=0;i<record.ys.length;i++,o+=3){
        pos.array[o+1]=record.ys[i]+v*record.dy[i];
        pos.array[o+2]=record.zs[i]+v*record.dz[i];
      }
      pos.addUpdateRange(record.base*3,record.ys.length*3);
    }
    pos.needsUpdate=true;
  }
  function setFace(change={}){
    const f={...defaults,...applied};
    for(const k of Object.keys(limits))if(Number.isFinite(change?.[k]))f[k]=Math.round(clamp(change[k],0,limits[k]));
    if(applied&&Object.keys(f).every(k=>f[k]===applied[k]))return {...f};
    const {abs,sin,cos,pow,PI,exp}=Math;
    const xScale=1+(f.width-50)*.00245,jaw=(f.jaw-50)*.02,nose=(f.nose-50)*.02;
    faceWidth.value=1/xScale;
    const eyeX=30.75+(f.eyes-50)*.077,eyeY=156.4;
    const rgb=value=>new T.Color(value).toArray();
    const skin=rgb([0xf1c6a4,0xdfa17d,0xc2825c,0x975f44,0x633c2e][f.skin]);
    const hair=rgb([0x26201e,0x53382b,0x855035,0xb38a58,0x99948a][f.hairColor]);
    pupilColor.value.set([0x68402b,0x557781,0x597055,0x40322c][f.eyeColor]);
    const tint=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
    const blend=(c,d,t)=>[mix(c[0],d[0],t),mix(c[1],d[1],t),mix(c[2],d[2],t)];
    const rose=[skin[0]*1.15,skin[1]*.73,skin[2]*.76],cool=[skin[0]*.81,skin[1]*.88,skin[2]*.92];
    const lip=[skin[0]*.91,skin[1]*.59,skin[2]*.69],hairRoot=blend(hair,cool,.11);
    lipColor.value.set(...lip);
    const white=rgb(0xcac0bb),lidInk=blend(cool,hair,.43);
    const nostrilInk=tint(blend(lip,hair,.53),.38);
    // Upper bounds cover every combination of hair and beard. Buffer
    // views keep slider changes from churning dynamically growing arrays.
    const pos=new Float32Array(17600*3),col=new Float32Array(17600*3),idx=new Uint16Array(99000),
      uv=new Float32Array(17600*2),surfaces=new Float32Array(17600*4),eye=new Float32Array(17600*2),moving=[];
    let hairSeam=-1;
    let vc=0,ic=0;
    const fall=t=>1/(1+t*t*(1+t*t*.64));
    const bell=(x,y,w,h)=>fall(x/w)*fall(y/h);
    const ss=(a,b,x)=>smooth((x-a)/(b-a));
    function vertex(x,y,z,c,k=1,q=skinSurf,ex=0,ey=0){
      const xx=x*xScale*.001,deltaX=xx*1000;
      const i=vc++,p=i*3,u=i*2,a=i*4;
      pos[p]=xx;pos[p+1]=y*.001;pos[p+2]=z*.001;
      col[p]=c[0]*k;col[p+1]=c[1]*k;col[p+2]=c[2]*k;
      surfaces[a]=q[0];surfaces[a+1]=q[1];surfaces[a+2]=q[2];surfaces[a+3]=q[3];
      uv[u]=(deltaX+z*.31)*.079;uv[u+1]=(y-z*.29)*.074;eye[u]=ex;eye[u+1]=ey;
    }
    function grid(u,v,draw,wrap=false,flip=false){
      const first=vc,stride=wrap?u:u+1;
      for(let j=0;j<=v;j++)for(let i=0;i<stride;i++){
        const a=first+j*stride+i;
        draw(i/u,j/v,i,j);
        if(j<v&&i<u){
          const b=first+j*stride+(i+1)%stride;
          const d=a+stride,e=b+stride;
          idx[ic++]=a;idx[ic++]=flip?b:d;idx[ic++]=flip?d:b;
          idx[ic++]=b;idx[ic++]=flip?e:d;idx[ic++]=flip?d:e;
        }
      }
    }
    function oval(x,y,z,rx,ry,rz,c,n=12,h=6){
      grid(n,h,(u,v)=>{
        const a=TAU*u,b=PI*(v-.5)*.999,r=cos(b);
        vertex(x+sin(a)*rx*r,y+sin(b)*ry,z-cos(a)*rz*r,c,.855+.145*v);
      },true);
    }
    const profile=[
      // height, half-width, front, back
      [50,2,-57,-50],[54,21,-73,-24],[62,35.8+5*jaw,-83,-.6],
      [74,48+9.1*jaw,-84,23],[88,56+8*jaw,-86,40],[101,62+5*jaw,-87,58],
      [119,68+2*jaw,-85,73],[139,73,-83,86],[156,73.4,-83,94],[173,74,-87,97],
      [192,73,-88,98],[212,72,-85,94],[231,69.3,-79,84],[248,59.2,-67,73],
      [260,44.7,-51,59],[269,25,-29,39],[273,.01,2,2.01]
    ];
    function at(y){
      let i=1;while(i<profile.length-1&&y>profile[i][0])i++;
      const b=profile[i-1],c=profile[i],a=profile[Math.max(0,i-2)],d=profile[Math.min(profile.length-1,i+1)];
      const h=c[0]-b[0],t=sat((y-b[0])/h),s=t*t*(3-2*t);
      const sample=k=>mix(b[k],c[k],s)+h*t*(1-t)*((1-t)*(c[k]-a[k])/(c[0]-a[0])-t*(d[k]-b[k])/(d[0]-b[0]));
      return [sample(1),sample(2),sample(3)];
    }
    const lipLine=x=>93.8+1.3*(x/24)**2-1.04*fall((x+.53)/3.8)+.63*fall((abs(x)-5.9)/3.8)+.27*sin(x*.139);
    function front(x,y,row=at(y)){
      const [w,a,b]=row,t=x/w,X=abs(x);
      const plane=mix(.475,.5,ss(188,247,y));
      let z=(a+b)*.5-(b-a)*.5*pow(Math.max(0,1-t*t),plane);
      const mid=1-ss(.79,1,abs(t));
      if(mid<=0)return z;
      const eye=X-eyeX;
      const septum=x-.64*fall((y-124)/26.);
      const midLip=2.1*bell(x+.65,y-96,26,14.8);
      const bridge=(11.2+nose*3.9)*bell(septum,y-138,10.4+2.4*nose,24);
      const tip=(16.2+5.1*nose)*bell(septum,y-122,11.5+2*nose,8.8);
      const alae=(10.9+2.2*nose)*bell(X-(12+2.15*nose),y-116,6.1,6.5);
      const cheeks=8.9*bell(X-43,y-137,23.4,19);
      const forehead=2.6*bell(X-25,y-183,29,19);
      const chin=2.9*bell(x+.54,y-70,18.8+2.9*jaw,11.);
      const beard=f.beard===2?3.87*(1-ss(75,111,y)):0;
      const crease=1.8*bell(X-(19.9+.56*(113-y)),y-107,3.9,11);
      z+=mid*(7.3*bell(eye,y-eyeY,15.9,9.4)+1.55*bell(X-52,y-177,17.5,14.)
        -3.7*bell(eye,y-171.8,20.8,6.77)-cheeks-forehead
        -bridge-tip-alae-.87*bell(septum,y-112,4.5,5.4)
        -midLip-.97*bell(X-4.2,y-105,1.9,5.4)+1.05*bell(x,y-103,2.8,4.8)
        -chin+2.53*bell(x,y-82,14.6,5.1)+crease-beard
        +.65*sin(x*.067+.9)*bell(X-44,y-143,33,34));
      if(y>84&&y<105&&X<25){
        const line=lipLine(x),crease=bell(x,y-line,20,.9);
        z+=1.0*crease-1.45*bell(x,y-line-1.95,19,2.1)-2.05*bell(x,y-line+2.45,18,2.82);
      }
      return z;
    }
    function beardMask(X,y){
      const edge=84+.60*X+9.6*ss(41,66,X)+1.55*sin(X*.38);
      const jaw=ss(edge+5,edge-5,y)*ss(21.3,33,X);
      const chin=ss(86+.42*X,75+.43*X,y)+.81*bell(X,y-81,8.7,5.4);
      const moustache=ss(29,20,X)*ss(114,105,y+X*.25)*ss(97,102,y+X*.17)*(1-.32*fall(X/3.1));
      return Math.min(1,Math.max(jaw,chin,moustache));
    }
    const arch=(u,s)=>171.9+s*.373+5.43*sin(u*PI*.88)-2.78*u+.58*sin(13.1*u);
    function skinAt(x,y,z){
      const X=abs(x);
      const flush=.44*bell(X-43,y-139,22,15)+.48*bell(X,y-121,15.7,11)
        +.12*bell(X-63,y-146,12,27)*ss(-29,-86,z);
      const deep=.32*bell(X-eyeX,y-151.1,17.9,8.1)+.24*bell(X-53,y-167,22,18)
        +.34*bell(X-20,y-77,31,21);
      let c=blend(blend(skin,rose,flush),cool,deep);
      if(y>165&&y<184){
        const u=(X-eyeX+17.6)/38.5;
        if(u>0&&u<1){
          const a=pow(sin(u*PI),.56)*(1.24-.57*u);
          const k=1.-ss(.46,1.16,abs(y-arch(u,x>0?1:-1))/(.4+2.8*a));
          c=blend(c,hairRoot,k*a*(.57+.14*sin(X*2.87+.94*y)));
        }
      }
      return c;
    }
    const headY=[50,52,54,56,59,62,65,68,71,74,77,80,83,86,88,90,92,94,96,98,100,102,104,106,108,110,112,114,116,118,120,122,124,126,128,131,134,137,140,143,146,149,152,155,158,161,164,167,170,173,176,179,182,186,191,196,202,209,216,224,231,238,244,249,254,259,263,266,269,271,272,273];
    // The same vertex rings travel from the clavicles and trapezius to the
    // chin, angle of the mandible, mastoids and occiput. They are stitched
    // into the skull, not drawn as a second intersecting skin tube.
    const ringSize=96,neckRows=16,neckRings=neckRows+2;
    const weights=new Float32Array(neckRings*ringSize);
    const headSample=(r,y)=>{
      const row=at(y),x=sin(r)*row[0],c=cos(r);
      const z=c>=0?front(x,y,row):(row[1]+row[2])*.5-(row[2]-row[1])*.5*c;
      return [x,y,z];
    };
    const section=Array.from({length:ringSize},(_,i)=>{
      const a=(i/ringSize-.5)*TAU,r=a*(.49+.51*(a/PI)**2),A=abs(r),ca=cos(r),sa=sin(r);
      const back=ss(1.79,3.13,A),side=ss(.48,1.38,A)*(1-.78*back);
      const jawY=59.5+13.9*ss(.25,1.12,A)+24.5*ss(.97,1.74,A)+29.8*back;
      const [jx,,jz]=headSample(r,jawY);
      const [dx,,dz]=headSample(r,jawY+3.2);
      const base=[
        // y, half-width, front depth, rear depth, depth centre
        [-88,68,58,70,8],[-57,65,54,69,8],[-37,63,50,65,7],
        [-19,60,48,62,7],[-3,56.7,46,61,8],[12,53,43.8,59.3,9.3],
        [27+5.7*back,50.4,41.9,57,10.9],[39+14.5*back,49.4,39,55.6,11.4],
        [47+25.3*back+7.0*side,48.5,38.4,53.1,10.8]
      ].map(([y,w,f,b,oz])=>{
        const tendonAngle=.45+1.15*ss(-19,113,y);
        const sc=bell(A-tendonAngle,y-36,.16,39.);
        const hollow=bell(A-tendonAngle-.23,y-36,.18,35.);
        const trap=5.6*bell(A-1.96,y+20,.56,35.);
        const styloid=.41*ss(46,96,y)*ss(.8,1.82,A);
        const adam=2.5*bell(A,y-43,.31,13.5);
        const soft=2.55*sc-1.95*hollow+trap+styloid;
        const girth=1.0+.03*jaw;
        return [(sa*(w+soft)*girth)/mix(xScale,1,ss(38,95,y)),y,
           oz-ca*((ca>=0?f:b)+soft+adam)-1.23*bell(A-.2,y,.52,22.)];
      });
      // Three distance-preserving contour handles join the sternocleidomastoid
      // to the jaw. The last tangent matches the real head surface gradient.
      const top=base.at(-1),low=base.at(-2);
      const join=[jx,jawY,jz];
      const extended=[jx+(dx-jx)*.37,jawY+1.18,jz+(dz-jz)*.37];
      const points=[...base];
      for(const q of [.35,.72]){
        const t=q,dy=join[1]-top[1];
        const k=t*t*(3-2*t);
        const y=mix(top[1],join[1],t);
        const curve=(i)=>mix(top[i],join[i],k)+dy*t*(1-t)*
          ((1-t)*.68*(top[i]-low[i])/(top[1]-low[1])-t*(extended[i]-join[i])/(extended[1]-join[1]));
        points.push([curve(0),y,curve(2)]);
      }
      points.push(join);
      // Extra rows resolve the underside of the jaw without changing the
      // already detailed eyelids, cheekbones, eyebrow or lip vertex bands.
      const levels=[0,1,2,3,4,5,6,7,7.43,8,8.43,9,9.43,10,10.38,10.7];
      function part(k){
        const lo=Math.floor(k),t=k-lo;
        if(t===0)return points[lo];
        const a=points[Math.max(0,lo-1)],b=points[lo],c=points[lo+1],d=points[lo+2]??extended;
        const y=mix(b[1],c[1],t),len=c[1]-b[1],s=t*t*(3-2*t);
        const pull=j=>mix(b[j],c[j],s)+len*t*(1-t)*((1-t)*(c[j]-a[j])/(c[1]-a[1])-t*(d[j]-b[j])/(d[1]-b[1]));
        return [pull(0),y,pull(2)];
      }
      return {r,ca,jawY,neck:levels.map(part)};
    });
    grid(ringSize,neckRows+headY.length-1,(u,v,i,j)=>{
      const {r,ca,jawY,neck}=section[i];
      if(j<neckRows){
        const [x,y,z]=neck[j],A=abs(r);
        const tendon=.13*bell(A-(.45+1.15*ss(-19,113,y)),y-36,.20,39.);
        const jugular=.16*bell(A,y-23,.38,43.);
        const high=ss(23,jawY,y);
        // Collarbones receive slightly cooler bounce; the chin casts a
        // gradual shadow on the upper throat, not a black floating rim.
        const under=ss(.10,.91,ca)*high;
        let c=blend(skin,cool,.15+.35*under+.12*ss(0.,-41.,y));
        if(f.beard)c=blend(c,hairRoot,ss(jawY-15,jawY,y)*ss(-.14,.46,ca)*(f.beard===1?.25:.87));
        const shade=.81+.15*ss(-52,20,y)-.19*under+.25*tendon-.21*jugular;
        weights[j*ringSize+i]=ss(-24,jawY-2.5,y);
        vertex(x,y,z,c,shade,skinSurf);
        return;
      }
      const k=j-neckRows,j0=headY[k];
      const t=(j0-50)/97;
      const y=j0<147?mix(jawY,147,Math.pow(t,1.12)):j0;
      const [x,,z]=headSample(r,y),X=abs(x),isFront=ca>=0;
      if(j<neckRings)weights[j*ringSize+i]=1;
      const grain=sin(i*i*.167+j*j*1.425+i*j*4.142);
      let color=isFront?skinAt(x,y,z):blend(skin,cool,.29*bell(x,y-111,42,30));
      let light=.988+.011*grain+.019*sin(x*.076+y*.21)*sin(y*.125+z*.18);
      let stubble=0;
      if(isFront){
        light*=1-.20*bell(X-eyeX,y-eyeY+1.9,19.5,8.8)-.18*bell(X,y-111,15.5,4.1)
          -.124*bell(X,y-82,16,4.9)-.12*bell(X-(20+.51*(111-y)),y-107,3.9,10);
        if(f.beard){
          stubble=beardMask(X,y)*(f.beard===1?.385:.965);
          color=blend(color,tint(hairRoot,.74+.20*grain),stubble*(.967+.033*grain));
        }
      }
      light*=1.-.30*(1.-ss(jawY,Math.max(jawY+10,86),y))*ss(.0,.85,ca);
      const shine=.19*bell(X,y-122,13.3,13)+.085*bell(X-4,y-190,28,31);
      vertex(x,y,z,color,light,[.65-shine+stubble*.072,.71+stubble*.14,stubble,0]);
    },true);
    for(const s of [-1,1]){
      const earLift=s>0?.65:-.68,earY=139.9+earLift;
      // Flattened pinna with rolled helix, antihelix and separate tragus
      // integrated into the front edge. Tone follows the actual recesses.
      oval(s*73.4,earY,7.6,10.4,27.3,13.2,blend(rose,skin,.41),16,9);
      grid(38,13,(u,v)=>{
        const a=u*TAU,b=sin(a),r=cos(a);
        const h=v*b*(26.1+3.3*b)+v*r*2.18;
        const fwd=v*r*(14.1+3.5*b)-6.55*v*b;
        const rim=exp(-(((v-.807)/.13)**2));
        const concha=(1-v)*(.4-.6*b)+.45*b*v;
        const helix=4.2*rim*(.69+.23*r+.31*b);
        const fold=3.0*exp(-(((v-.46-.15*b)/.103)**2))*ss(-.91,.27,r);
        const d=1.75+helix+fold-2.2*concha;
        const c=blend(tint(rose,.75+.2*rim+.24*ss(-.9,-.35,b)),skin,.39+.42*rim);
        vertex(s*(76.4+.48*fwd+.85*d),earY+h,4.5+.845*fwd-.54*d,c);
      },true,s>0);
      oval(s*77.6,earY-4.8,-7.4,3.7,4.9,3.1,blend(rose,skin,.49),12,6);
      // Recess darkens gradually along the nasal wings, not a drawn hole.
      const nostril=9.8+1.85*nose;
      grid(20,6,(u,v)=>{
        const x=nostril+(u-.5)*9.45,y=114.85-.23*(x-nostril)+(v-.5)*3.05*pow(sin(PI*u),.8);
        const outside=ss(.08,.36,abs(v-.48))*ss(.12,.5,abs(u-.51))+.62*ss(.69,1,abs(u-.5)*2);
        vertex(s*x,y,front(s*x,y)-.56,blend(nostrilInk,tint(skinAt(s*x,y,0),.67),outside),1,cutSurf);
      },false,s<0);
      const width=14.61+(.2*s),shift=s*.51;
      function lid(t,top){
        const lash=pow(Math.max(0,1-t*t),.756);
        return eyeY+shift+1.31*t+(top?4.61:-3.47)*lash*(1-(top?.12:-.13)*t)+.18*fall((t+.49)/.38);
      }
      const qu=(x,y)=>front(s*x,y);
      function eyeZ(t,y){
        const x=eyeX+t*width;
        const at=qu(x,y);
        return at-.67-2.82*pow(Math.max(0,1-t*t),.66)*fall((y-eyeY-shift)/11.);
      }
      const eyeRecord={base:vc,ys:[],zs:[],dy:[],dz:[]};
      function moveEye(x,y,z,closedY,closedZ,c,k,q,ex=0,ey=0){
        eyeRecord.ys.push(y*.001);eyeRecord.zs.push(z*.001);
        eyeRecord.dy.push((closedY-y)*.001);eyeRecord.dz.push((closedZ-z)*.001);
        vertex(s*x,y,z,c,k,q,ex,ey);
      }
      function shut(t){
        return mix(lid(t,false),lid(t,true),.24+.095*t);
      }
      grid(36,11,(u,v)=>{
        const t=u*2-1,x=eyeX+t*width,y=mix(lid(t,false),lid(t,true),v);
        const shutY=shut(t)+(y-shut(t))*.015;
        const caruncle=.64*ss(.67,.999,-t)+.23*ss(.75,1,t);
        const color=blend(white,blend(rose,cool,.36),caruncle);
        const tone=.94-.46*ss(.48,1,v)-.14*ss(.19,0,v)-.10*ss(.77,1,abs(t));
        moveEye(x,y,eyeZ(t,y),shutY,eyeZ(t,shutY)+1.2,color,tone,globeSurf,
          s*((x-eyeX)*xScale+.54),y-eyeY-shift+.12);
      },false,s<0);
      for(const top of [false,true]){
        grid(34,7,(u,v)=>{
          const t=u*2-1,x=eyeX+width*t,y0=lid(t,top),edge=shut(t);
          const dy=(top?7.66:-5.12)*v*(1-.55*t*t),y=y0+dy;
          const vy=edge+(y0-edge)*v+dy,yEdge=eyeZ(t,y0);
          const bulge=(top?1.31:.83)*sin(v*PI)*(1-.55*t*t);
          const crease=top?.64*fall((v-.67)/.14)*(1-.6*t*t):0;
          const z=mix(yEdge-.18,qu(x,y)+.29,v*v)-bulge+crease;
          const closeZ=mix(eyeZ(t,edge)-.29,qu(x,vy)+.28,v*v)-bulge+crease;
          const root=tint(blend(skinAt(s*x,y,z),rose,top?.28:.32),top?.92:1.01);
          let c=blend(root,skinAt(s*x,y,z),ss(.08,1,v));
          if(top)c=blend(c,lidInk,(1-ss(0,.173,v))*(.65+.29*cos(t*1.4))+.19*fall((v-.71)/.135));
          else c=blend(c,rose,.43*ss(.19,0,v));
          moveEye(x,y,z,vy,closeZ,c,1,top?lipsSurf:wetSurf);
        },false,(s<0)===top);
      }
      // Move the finely tapered upper lashes with the eyelid, not the bone.
      grid(31,3,(u,v)=>{
        const t=mix(-.58,.93,u),x=eyeX+width*t+1.48*v*t,opening=lid(t,true);
        const wave=.8+.38*sin(u*84)+.22*sin(u*174);
        const lash=(.61+1.08*ss(.1,.94,u))*wave*v;
        moveEye(x,opening-lash,eyeZ(t,opening)-.34-lash*.45,
          shut(t)-lash,eyeZ(t,shut(t))-.37-lash*.38,lidInk,.83+.16*v,cutSurf);
      },false,s>0);
      moving.push(eyeRecord);
      // Individual short, tapered brow fibres; colour is also part of
      // the underlying skin so eyebrows never float above their ridges.
      for(let i=0;i<37;i++){
        const u=(i+.55+.42*sin(i*27.741))/37.9;
        const p=sin(u*PI),root=arch(u,s)-(1.1+1.7*cos(i*122))*p;
        const x=eyeX-18.3+38.6*u,reach=1.05+2.69*u;
        const span=1.18+2.63*p*(.57+.43*sin(i*4.6+.3)**2);
        const w=.28+.30*p, c=blend(hairRoot,skinAt(s*x,root,0),.18+.33*sin(2.17*i)**2);
        grid(1,3,(a,b)=>{
          const xx=x+b*reach+(a-.5)*w*(1-.94*b);
          const y=root+span*(b-b*b*.24);
          vertex(s*xx,y,qu(xx,y)-.72,c,1,cutSurf);
        },false,s<0);
      }
    }
    if(f.hair){
      const swipe=f.hair===2,waves=f.hair===3,short=f.hair===1;
      function cut(a,t){
        const r=cos(a),s=sin(a),front=ss(.46,.98,r);
        const drift=swipe?.325:waves?.17:.084;
        const dir=a+drift*sin(2.1*t)*(swipe?1.:.69+.31*cos(5*a));
        const fn=sin(13.1*dir+2.3*sin(4.8*dir+4.31*t)+.5*sin(12.6*t));
        const fiber=sin(38.3*dir+3.74*sin(6.95*dir+2.43*t)-4.3*t);
        const wrap=sin(8.*dir+(waves?3.14*sin(5.43*t):1.81*t));
        const fringe=waves?6.2*sin(4*a+.64)+4.1*sin(11*a+.4)
          :swipe?5.9*s+5.9*sin(4*a+.71):2.05*sin(5*a-.51)+1.15*sin(17*a);
        const edge=101+60*ss(-.77,.34,r)+46*ss(.39,.87,r)+
          (fringe+3.9*sin(12.1*a))*front-29*fall((r-.374)/.072)-(waves?10.5*(1-front):0);
        const q=1-(1-t)*(1-t),y=mix(edge,273,q),row=at(y);
        const cap=1-ss(.76,1,t),lift=ss(0,.27,t);
        const liftFront=ss(.48,1,r),sideTaper=ss(.07,.46,abs(r));
        const radial=(short?4.2:8.5)+(swipe?9.0:short?5.9:8.05)*front+.75*fn;
        const d=(radial+2.17*wrap+(waves?2.47:.68)*fn)*cap*(.40+.60*lift)*(.84+.16*sideTaper);
        const halfZ=.5*(row[2]-row[1]),centerZ=(row[2]+row[1])*.5;
        const swing=(swipe?-10.8:short?-3.3:-2.4)*lift*(.33+.67*t);
        let x=s*(row[0]+d)+swing, z=centerZ-r*(halfZ+d+2.2*front*cap);
        const h=y+(short?6.:swipe?14.8:17.2)*lift*(.46+.54*t)+cap*(fn*(waves?1.76:.98)+wrap*(waves?2.19:1.31));
        // Keep the swept profile outside the actual skull at the
        // same height, including the shell's uneven forelock.
        if(h<272){
          const side=at(h),cz=(side[1]+side[2])*.5;
          const ell=Math.hypot(x/(side[0]+2.1),(z-cz)/((side[2]-side[1])*.5+2.7));
          if(ell<1.016){const m=1.016/Math.max(.075,ell);x*=m;z=cz+(z-cz)*m;}
        }
        const value=(.975+.071*wrap+.063*fn+.043*fiber+.086*liftFront)*(.79+.21*lift);
        return [x,h,z,value,fn];
      }
      hairSeam=vc;
      grid(112,20,(u,v,i,j)=>{
        const t=Math.max(0,(j-2)/18),a=u*TAU;
        const [x,y,z,value,fn]=cut(a,t);
        const k=j===0?.84:j===1?.975:1;
        vertex(k*x,y-(j===1?.78:0),k*z,blend(hairRoot,hair,.79+.15*fn),value*k*k,hairSurf);
        const uFlow=swipe?.14:waves?.087:.033;
        uv[(vc-1)*2]=3*(u+uFlow*Math.sin(2.21*t)*(1+.19*cos(a*3))
          +.011*sin(a*5+.4)*sin(3.11*t));
        uv[(vc-1)*2+1]=v*2+.091*sin(a*2)*t;
      });
      // A few contour wisps at the part, short enough to avoid needles
      // at gameplay distance. Their roots curve with the chosen haircut.
      for(let i=0;i<112;i++){
        const a=i/112*TAU+sin(i*5.8)*.023;
        const q=sin(i*37.4),n=cos(a),e=sin(a),front=ss(.22,.95,n);
        const t=.007+.029*sin(i*9.7)**2;
        const reach=(short?3.3:6.3)*(q*q*.55+.45)*(.66+.34*front);
        const [x,y,z]=cut(a,t);
        const tintColor=blend(hairRoot,hair,.53+.18*q);
        // A three-sided taper stays visible at either profile and casts
        // tiny silhouette interruptions, with the roots sealed in the cap.
        const first=vc;
        for(let j=0;j<4;j++)for(let k=0;k<3;k++){
          const v=j/3,w=(.31+.31*q*q)*(1-.97*v);
          const t2=k*TAU/3,side=w*cos(t2),lift=w*sin(t2);
          const drift=v*v*(swipe?-3.4:1.45*q);
          vertex(x+side*n+lift*e+drift,y-reach*v,
            z+side*e-lift*n+.85*n*sin(PI*v)-1.55*n*v,tintColor,.84+.10*q+.16*v,hairSurf);
          uv[(vc-1)*2]=3*(a/TAU)+.006*cos(t2);
          uv[(vc-1)*2+1]=t-v*.089;
          if(j===3)continue;
          const b=first+j*3+k,c=first+j*3+(k+1)%3;
          idx[ic++]=b;idx[ic++]=b+3;idx[ic++]=c;
          idx[ic++]=c;idx[ic++]=b+3;idx[ic++]=c+3;
        }
      }
    }
    const geometry=new T.BufferGeometry();
    const attr=(geo,n)=>new T.BufferAttribute(geo.subarray(0,vc*n),n);
    geometry.setAttribute('position',attr(pos,3).setUsage(T.DynamicDrawUsage));
    geometry.setAttribute('color',attr(col,3));geometry.setAttribute('uv',attr(uv,2));
    geometry.setAttribute('portraitSurface',attr(surfaces,4));
    geometry.setAttribute('eyeCoord',attr(eye,2));
    geometry.setIndex(new T.BufferAttribute(idx.subarray(0,ic),1));
    geometry.computeVertexNormals();
    if(hairSeam>=0){
      const n=geometry.attributes.normal.array;
      for(let j=0;j<=20;j++){
        const a=(hairSeam+j*113)*3,b=a+112*3;
        const x=n[a]+n[b], y=n[a+1]+n[b+1], z=n[a+2]+n[b+2];
        const r=1/(Math.hypot(x,y,z)||1);
        n[a]=n[b]=x*r;n[a+1]=n[b+1]=y*r;n[a+2]=n[b+2]=z*r;
      }
    }
    geometry.computeBoundingSphere();
    face.geometry.dispose();face.geometry=geometry;applied=f;blinks=moving;lastBlink=0;
    // Only the lower neck and the first contact row are animated.
    neckRest={count:neckRings*ringSize,n:ringSize,weights,positions:pos.slice(0,3*neckRings*ringSize)};
    lastNeck.set(0,0,0,0);
    if(bendNeck(geometry))geometry.attributes.position.needsUpdate=true;
    return {...f};
  }
  pivot.setFace=setFace;pivot.animateFace=animate;setFace();return pivot;
}

function makeBinocular(T,B,torso){
  const frame=new T.Group();frame.name='Binocular rig';torso.add(frame);
  const b=B(),{loft,cord,oval,box}=b,body=0x313330,rim=0x252928,ring=0x5d6866;
  const axial=(rows,col,side,n=22)=>loft(rows,col,n,0,p=>{
    const py=p[1];p[0]+=side;p[1]=p[2];p[2]=-py;
  });
  for(const side of [-.032,.032]){
    axial([[-.061,.017,.017],[-.053,.02,.020],[-.039,.019,.019],[-.034,.02,.020],
      [-.02,.023,.021],[.007,.025,.023],[.036,.024,.023],
      [.061,.027,.026],[.077,.0268,.0265],[.081,.0255,.0255]],
      [rim,rim,body,ring,body,body,body,body,rim,rim],side);
    axial([[.069,.0255,.0255],[.078,.027,.027],[.084,.026,.026],
      [.085,.022,.022],[.083,.020,.020]], [body,body,rim,ring,rim],side);
    axial([[.0838,.020,.020],[.087,.019,.019],[.089,.014,.014],[.0898,.003,.003]],
      [0x14292f,0x1e4455,0x316375,0x5c847e],side,20);
    axial([[-.066,.014,.014],[-.064,.018,.018],[-.052,.0184,.0184]],rim,side,20);
    axial([[-.067,.012,.012],[-.068,.007,.007],[-.0685,.002,.002]],0x1e4455,side,18);
    for(let i=-2;i<=2;i++){
      const xx=side+i*.0046,hy=.0225-Math.abs(i)*.0014;
      cord([[xx,hy,-.034],[xx,hy+.001,-.022],[xx,hy,-.006]],.00075,rim,5);
    }
    cord([[side,.019,-.064],[side,.011,-.038]],.0022,0x91a9a7,5);
  }
  box(0,0,.005,.059,.025,.038,body,.5);
  box(0,.001,-.029,.058,.022,.032,rim,.5);
  axial([[-.030,.011,.011],[-.025,.014,.014],[.011,.014,.014],[.016,.011,.011]],rim,0,18);
  for(let i=0;i<16;i++){
    const a=TAU*i/16,x=Math.sin(a)*.014,y=Math.cos(a)*.014;
    cord([[x,y,.023],[x,y,-.009]],.00095,body,4);
  }
  oval(0,.006,.028,.008,.008,.005,ring,10,6);
  const mesh=b.finish('Compact 8×32 field binoculars',frame);
  mesh.raycast=()=>{};
  frame.visible=false;
  return frame;
}

function fabricMaterial(T){
  // Linear, tileable fabric and tanned-hide atlas: no extra asset download.
  const n=512,a=new Uint8Array(n*n*4);
  const hash=(x,y,k=0)=>{
    let v=Math.imul(x+113,0x4f1bbcdc)^Math.imul(y+541,0x6b373a1d)^Math.imul(k+23,0x1b873593);
    v=Math.imul(v^(v>>>15),0x85ebca6b);return ((v^(v>>>16))>>>8)/0xffffff;
  };
  function noise(x,y,size,k){
    const mask=n/size-1,ix=Math.floor(x/size),iy=Math.floor(y/size);
    const fx=smooth(x/size-ix),fy=smooth(y/size-iy);
    return mix(mix(hash(ix&mask,iy&mask,k),hash((ix+1)&mask,iy&mask,k),fx),
      mix(hash(ix&mask,(iy+1)&mask,k),hash((ix+1)&mask,(iy+1)&mask,k),fx),fy);
  }
  const wave=[.13,.69,.96,.69],minor=[.52,.65,.47,.39,.31,.36,.52,.58];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=(x+y*n)*4,f=hash(x,y),fade=noise(x,y,32,2);
    const isWarp=((x^y)&4)===0,dye=noise(x,y,8,4);
    const warp=wave[x&3]*minor[y&7],weft=wave[y&3]*minor[x&7];
    const threads=isWarp?warp*.91+weft*.23:weft*.91+warp*.23;
    const rip=Math.max(wave[x&3]*Number((x&31)<4),wave[y&3]*Number((y&31)<4));
    const leather=noise(x,y,4,7)*.61+noise(x+13,y+7,8,8)*.27+.12*fade;
    const pores=smooth((hash(x,y,3)-.921)/.076)*(.49+.51*leather);
    const knots=noise(x,y,16,27)*(.12+.18*threads), fleck=hash(x,y,9)>.960?.034:0;
    a[k]=255*sat(.844+.031*dye+.063*fade+.082*threads+.042*rip+.028*knots+.011*f+fleck);
    a[k+1]=255*sat(.27+.48*threads+.140*rip+.078*f+.072*dye+knots*.16);
    a[k+2]=255*sat(.275+.53*leather-.164*pores+.09*f);
    a[k+3]=255*sat(.849+.132*leather+.057*fade-.09*pores);
  }
  const map=new T.DataTexture(a,n,n,T.RGBAFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.anisotropy=4;map.needsUpdate=true;
  const detail={value:1};
  const material=new T.MeshStandardMaterial({vertexColors:true,map,roughness:.85,metalness:.01});
  material.userData.detail=detail;
  material.onBeforeCompile=s=>{
    s.uniforms.uTailor=detail;
    s.vertexShader=s.vertexShader
      .replace('#include <common>','#include <common>\nattribute vec4 surfaceResponse;\nvarying vec4 vSurf;\nvarying vec3 vClothPoint,vClothNormal;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvSurf=surfaceResponse;vClothPoint=position;vClothNormal=normal;');
    s.fragmentShader=s.fragmentShader
      .replace('#include <common>','#include <common>\nvarying vec4 vSurf;\nvarying vec3 vClothPoint,vClothNormal;\nuniform float uTailor;')
      .replace('#include <map_fragment>',`
        float hide=smoothstep(.13,.94,vSurf.w);
        vec4 swatch;
        if(uTailor>.5){
          vec3 stitchPoint=vClothPoint*mix(7.65,5.55,hide);
          vec3 stitchWeight=abs(vClothNormal);
          stitchWeight*=stitchWeight;
          stitchWeight*=stitchWeight;
          stitchWeight/=max(stitchWeight.x+stitchWeight.y+stitchWeight.z,1.e-5);
          // Upright warp on sleeves and pant legs; crossed yarn over caps.
          swatch=stitchWeight.x*texture2D(map,stitchPoint.zy+vec2(.37,.74))
                +stitchWeight.y*texture2D(map,stitchPoint.xz+vec2(.79,.27))
                +stitchWeight.z*texture2D(map,stitchPoint.xy);
        }else swatch=texture2D(map,vMapUv);
        float grain=mix(swatch.g,swatch.b,hide);
        float dye=mix(swatch.r,swatch.a,hide);
        diffuseColor.rgb*=mix(1.0,dye,min(vSurf.z,1.));
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor = clamp(vSurf.x+(grain-.5)*mix(.13,.24,hide)*vSurf.z,.07,.96);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor = vSurf.y;')
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        if(uTailor>.5){
          vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
          vec3 t1=cross(sy,normal),t2=cross(normal,sx);
          float area=dot(sx,t1)*faceDirection;
          vec2 dh=vec2(dFdx(grain),dFdy(grain))*vSurf.z*mix(.00028,.00046,hide)*mix(.82,1.0,smoothstep(1.,2.,uTailor));
          normal=normalize(max(abs(area),1e-10)*normal-sign(area)*(t1*dh.x+t2*dh.y));
        }
      `);
  };
  return material;
}
function contactShadows(T,parent){
  const a=new Uint8Array(64*64*4);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const i=(x+y*64)*4,dist=((x-31.5)**2+(y-31.5)**2)/(31.5*31.5);
    a[i]=a[i+1]=a[i+2]=255;a[i+3]=Math.round(255*Math.pow(sat(1-dist),2.1));
  }
  const map=new T.DataTexture(a,64,64,T.RGBAFormat);
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  const g=new T.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);
  const mk=(w,h,opacity)=>{
    const mat=new T.MeshBasicMaterial({map,color:0x16191b,transparent:true,opacity,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    const m=new T.Mesh(g,mat);m.scale.set(w,1,h);m.name='Contact';parent.add(m);return m;
  };
  return [mk(.86,.79,.24),mk(.22,.43,.53),mk(.22,.43,.53)];
}

/** Attach a metric, independently animated hiker to an existing Three scene. */
export async function createAvatar(T,scene){
  const fabric=fabricMaterial(T), B=()=>meshBuilder(T,fabric);
  const group=new T.Group(), pelvis=new T.Group(), torso=new T.Group(), gear=new T.Group();
  group.name='Alpine hiker';pelvis.name='Pelvis';torso.name='Spine';gear.name='Outer layers';
  group.add(pelvis);pelvis.add(torso);torso.add(gear);
  const sides=[-1,1], head=makeHead(T,B,gear), binoculars=makeBinocular(T,B,torso);
  // Independent slots: the rig, face, camera, world and material stay alive.
  const anchor=parent=>{const g=new T.Group();parent.add(g);return g;};
  const shellRoot=anchor(gear),packRoot=anchor(gear),armRoot=anchor(torso),
    proxyRoot=anchor(torso),pantsRoot=anchor(pelvis),hemRoot=anchor(pelvis);
  const proxyMaterial=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false});
  const tailored=palette=>()=>meshBuilder(T,fabric,palette);
  let legs,arms,hem,pack,shadowBody,outfit={};
  function clearGarment(root){
    root.traverse(o=>{o.geometry?.dispose();o.skeleton?.dispose();});
    root.clear();
  }
  function rebuildHem(style,hasPack){
    // A foreshortened inner shell joins the visible arms and legs when looking
    // down. The camera is never inside the collar or the back of the head.
    const apron=tailored(coats[style])(), low=style===3?C.shoulder:C.shell, belt=hasPack?C.strap:low;
    apron.loft([[-.005,.185,.135,.009,0,.72],[.008,.198,.141,.011,0,.71],[.028,.192,.138,.012,0,.77],
      [.07,.184,.134,.024],[.084,.186,.133,.027],[.121,.18,.127,.04],
      [.201,.17,.115,.068],[.32,.182,.104,.09],[.439,.207,.099,.11],[.515,.203,.095,.122]],
      [C.seam,C.shoulder,low,low,belt,belt,low,C.shell,C.shell,C.shoulder],20,.026);
    apron.cord([[0,.002,-.133],[0,.073,-.113],[0,.123,-.09],[0,.20,-.051],
      [0,.324,-.018],[0,.44,.006],[0,.51,.02]],.006,C.zip);
    if(hasPack)apron.box(0,.093,-.107,.064,.039,.018,C.buckle);
    if(hasPack)apron.box(0,.093,-.118,.032,.021,.006,C.webbing);
    hem=apron.finish('First person jacket front',hemRoot);
    hem.castShadow=false;
  }
  function rebuildProxy(style){
    // The player's silhouette must still be anatomically complete on the trail
    // in first person. A single inexpensive proxy only writes to the shadow map.
    const silhouette=B();
    silhouette.loft([[.005,.178,.12],[.31,.184,.135],[.49,.209,.133],[.56,.139,.116],
      [.6,.079,.079],[.69,.078,.095],[.8,.083,.104],[.856,.042,.049]],C.strap,10);
    silhouette.oval(0,.764,-.119,.078,.011,.069,C.strap,8,4);
    if(style!==3)silhouette.loft([[.02,.139,.083,.222],[.16,.167,.118,.219],[.49,.17,.104,.22],
      [style===1?.68:style===2?.49:.572,style===1?.22:.142,.092,.211]],C.strap,8);
    shadowBody=silhouette.finish('First person silhouette',proxyRoot,proxyMaterial);
    shadowBody.receiveShadow=false;shadowBody.position.z=-.103;shadowBody.raycast=()=>{};
  }
  function setOutfit(input={}){
    const next={};
    for(const key of ['jacket','pants','boots','pack']){
      const v=input?.[key];
      next[key]=Number.isInteger(v)&&v>=0&&v<=3?v:(outfit[key]??0);
    }
    const coat=next.jacket!==outfit.jacket, lower=next.pants!==outfit.pants, luggage=next.pack!==outfit.pack;
    if(coat){
      clearGarment(shellRoot);clearGarment(armRoot);
      const J=tailored(coats[next.jacket]);
      makeShell(T,J,shellRoot,next.jacket);
      arms=sides.map((s,i)=>{
        const a=makeArm(T,J,s,armRoot,next.jacket);
        if(arms)for(const part of ['upper','elbow','wrist'])a[part].quaternion.copy(arms[i][part].quaternion);
        return a;
      });
    }
    if(lower){
      clearGarment(pantsRoot);
      const P=tailored(legDyes[next.pants]);
      legs=sides.map((s,i)=>{
        const l=makeLeg(T,P,s,pantsRoot,next.pants), old=legs?.[i];
        l.anchor=old?.anchor??new T.Vector2();l.orientation=old?.orientation??new T.Quaternion();
        if(old){
          for(const part of ['thigh','shin','foot'])l[part].quaternion.copy(old[part].quaternion);
          for(const prop of ['anklePitch','roll','turn','terrainY','stance','printPlant'])l[prop]=old[prop];
        }
        return l;
      });
      const seat=P();
      seat.loft([[-.104,.094,.065,.025],[-.079,.158,.099,.018],
        [-.048,.181,.121,.013],[.015,.175,.117,.01],[.064,.16,.11,.005]],C.pant,18,.02);
      seat.finish('Seat',pantsRoot);
    }
    if(lower||next.boots!==outfit.boots){
      const S=tailored(leathers[next.boots]);
      for(const l of legs){clearGarment(l.foot);makeBoot(S,l.side,l.foot,next.boots);}
    }
    if(luggage){
      clearGarment(packRoot);clearGarment(proxyRoot);
      const bag=makePack(T,tailored(packDyes[next.pack]),packRoot,next.pack);
      if(pack){bag.rotation.copy(pack.rotation);bag.position.copy(pack.position);}
      pack=bag;
      rebuildProxy(next.pack);
    }
    if(coat||luggage){clearGarment(hemRoot);rebuildHem(next.jacket,next.pack!==3);}
    outfit=next;
    hem.visible=shadowBody.visible=!gear.visible;
    return {...outfit};
  }
  setOutfit();
  const shade=contactShadows(T,group);
  const down=new T.Vector3(0,-1,0),d=new T.Vector3(),bend=new T.Vector3(),upLeg=new T.Vector3(),lowLeg=new T.Vector3();
  const lowerQ=new T.Quaternion(),shoeQ=new T.Quaternion(),shoeRot=new T.Euler(0,0,0,'YXZ');
  const soleNormal=new T.Vector3(),hand=new T.Vector3(),handGoal=new T.Vector3(),tip=new T.Vector3(),
    propGoal=new T.Vector3(),restProp=new T.Vector3(.014,.385,-.278);
  const hipTwist=new T.Quaternion(),elbowSolver=new T.Quaternion(),palmQ=new T.Quaternion(),handQ=new T.Quaternion(),
    mountQ=new T.Quaternion().setFromEuler(new T.Euler(-.33,-.09,.12,'YXZ'));
  const euler=new T.Euler(0,0,0,'YXZ');
  const upperArm=.319,forearm=.246;
  const clothFlex=q=>smooth(3.92*(1-Math.abs(q.w)));
  const maxLen=upperLen+lowerLen-.002,axes=[new T.Vector2(),new T.Vector2()];
  let phase=0,gait=0,jog=0,time=0,air=0,landing=0,wasGrounded=true;
  let oldX=NaN,oldZ=NaN,oldYaw=0,sway=0,lean=0,dirX=0,dirZ=-1,optics=0,packTilt=0,carrySpeed=0;
  scene.add(group);
  function update(dt,state){
    const {x=0,y=0,z=0,yaw=0,grounded=true,height}=state;
    const firstPerson=state.renderFirstPerson??state.firstPerson??false;
    gear.visible=!firstPerson;hem.visible=shadowBody.visible=firstPerson;
    group.position.set(x,y,z);group.rotation.y=yaw;
    dt=clamp(dt||0,0,.12);
    const reset=!Number.isFinite(oldX)||Math.hypot(x-oldX,z-oldZ)>1.8;
    const ease=rate=>reset?1:1-Math.exp(-rate*dt);
    const cos=Math.cos(yaw),sin=Math.sin(yaw);
    const vx=state.vx??(dt&&!reset?(x-oldX)/dt:0),vz=state.vz??(dt&&!reset?(z-oldZ)/dt:0);
    const vel=Math.hypot(vx,vz),speed=Math.max(0,state.speed??vel);
    if(vel>.013){
      dirX=mix(dirX,(cos*vx-sin*vz)/vel,ease(24));
      dirZ=mix(dirZ,(sin*vx+cos*vz)/vel,ease(24));
    }else if(reset){dirX=0;dirZ=-1;}
    time+=dt;
    const grade=clamp(state.slope||0,-1,1);
    const opticTarget=state.binocular?1:0;
    optics=Number.isFinite(state.binocularBlend)?sat(state.binocularBlend):
      mix(optics,opticTarget,ease(opticTarget?9:13));
    if(optics<.002)optics=0;
    const acceleration=clamp((speed-carrySpeed)/Math.max(.016,dt),-8,8);
    carrySpeed=mix(carrySpeed,speed,ease(20));
    packTilt=mix(packTilt,acceleration*.005,ease(9));
    const dash=smooth((speed-1.85)/2.8);
    gait=mix(gait,smooth(speed/1.53),ease(13));jog=mix(jog,dash,ease(12));
    air=mix(air,grounded?0:1,ease(grounded?22:12));
    if(!wasGrounded&&grounded&&!reset)landing=.068;
    landing*=Math.exp(-13*dt);
    const turning=Math.sin(yaw-oldYaw)/Math.max(.016,dt);
    sway=mix(sway,clamp(turning,-2.4,2.4)*.032*gait,ease(7));
    lean=mix(lean,.028+gait*(.038+jog*.13+grade*.22),ease(9));
    oldX=x;oldZ=z;oldYaw=yaw;wasGrounded=grounded;
    phase=Number.isFinite(state.stride)?state.stride:
      (phase+(grounded?speed*dt*TAU/(1.56+.94*dash):0))%TAU;
    const sinP=Math.sin(phase),cosP=Math.cos(phase),bob=Math.cos(phase*2);
    const breath=Math.sin(time*2.18);
    const hipX=.026*gait*cosP*(1-.61*jog),hipZ=.012*gait;
    let hipY=mix(.963+.003*breath,.913-.041*jog+(.027+.015*jog)*bob,gait)-landing;
    const duty=.54-.176*jog,span=(1.56+.94*jog)*duty;
    const length=span*gait/Math.sqrt(1+grade*grade);
    // Keep the downhill foot closer to the centre of mass. This avoids a
    // straight-legged lurch when the next foothold is substantially lower.
    const stepBias=clamp(grade*.48,-.32,.32)-.019*(1-jog);
    const terrain=(wx,wz)=>{
      const yy=height?height(wx,wz):y;
      return Number.isFinite(yy)?clamp(yy-y,-.4,.4):0;
    };
    let avgPitch=0,avgRoll=0;
    // Each stance foot retains a world-space anchor for heel strike -> toe off.
    // Swing trajectories lift more on steep approaches, shortening the reach.
    for(let i=0;i<legs.length;i++){
      const l=legs[i],s=l.side;
      const u=(phase/TAU+i*.5+duty*.5+1)%1;
      const plant=u<duty;
      const struck=plant&&l.printPlant===false&&grounded&&speed>.57&&!reset;
      l.printPlant=plant&&grounded;
      const q=sat((u-duty)/(1-duty));
      const lift=plant?0:Math.pow(Math.sin(q*Math.PI),1.25);
      const travel=plant?.5-u/duty:smooth(q)-.5-(1-duty)/duty*q*(1-q)*(1-2*q);
      const a=(travel+stepBias)*length;
      let px=s*.103+dirX*a*.71, pz=.006+dirZ*a;
      // Sidesteps lift the trailing foot clear of the planted leg.
      if(Math.abs(dirX)>.5){
        px=s*Math.max(.068,s*px);
        pz+=s*dirX*gait*.083;
      }
      px=mix(px,s*.122,air);pz=mix(pz,s*.158+.085,air);
      let wx=x+cos*px+sin*pz,wz=z-sin*px+cos*pz;
      if(plant&&gait>.67&&grounded){
        if(!l.stance||reset||l.anchor.distanceToSquared(axes[i].set(wx,wz))>.0324)
          l.anchor.set(wx,wz);
        const hold=smooth((gait-.67)/.33)*smooth((duty-u)/.07);
        wx=mix(wx,l.anchor.x,hold);wz=mix(wz,l.anchor.y,hold);
        px=cos*(wx-x)-sin*(wz-z);pz=sin*(wx-x)+cos*(wz-z);
        l.stance=true;
      }else l.stance=false;
      if(!plant||!grounded||reset)l.soilDepth=0;
      if(struck)l.soilDepth=state.onFootContact?.(wx-.031*sin,wz-.031*cos,yaw-s*.058,s,jog)||0;
      const fore=terrain(wx-.142*sin,wz-.142*cos),rear=terrain(wx+.071*sin,wz+.071*cos);
      const right=terrain(wx+.061*cos,wz-.061*sin),left=terrain(wx-.061*cos,wz+.061*sin);
      const base=(right+left)*.50, pitch=clamp(Math.atan2(fore-rear,.213),-.62,.62);
      const roll=clamp(Math.atan2(right-left,.122),-.47,.47);
      l.terrainY=base;
      l.anklePitch=mix(l.anklePitch,pitch,ease(30));
      l.roll=mix(l.roll,roll,ease(30));avgPitch+=l.anklePitch*.5;avgRoll+=l.roll*.5;
      const off=.29+.40*jog,heel=.166+.063*jog;
      const flex=plant?
        heel*(1-smooth(u/(.18*duty)))-off*smooth((u/duty-.72)/.28):
        -off*(1-smooth((q-.29)/.53))+heel*smooth((q-.70)/.30);
      l.turn=gait*flex*(1-air)-air*.31;
      // Find the supporting tread in the boot's local frame, accounting for
      // the slope under the sole as well as heel and toe rotation. Simply
      // adding a vertical offset caused the outside tread to sink on banks.
      l.orientation.setFromEuler(shoeRot.set(l.anklePitch*(1-air)+l.turn,-s*.058,l.roll*(1-air),'YXZ'));
      soleNormal.set(Math.tan(roll)*(1-air),-1,-Math.tan(pitch)*(1-air))
        .applyQuaternion(shoeQ.copy(l.orientation).invert());
      const {x:nx,y:ny,z:nz}=soleNormal;
      const footHeight=Math.abs(nx)*.0495+Math.max(
        -.097*ny+.0715*nz, -.097*ny-.1255*nz, -.093*ny-.1685*nz, -.064*ny-.21*nz);
      const footRise=Math.max(0,footHeight-ankle);
      const raise=gait*lift*(.142+.113*jog+.064*Math.abs(grade))*(1+.20*Math.cos(q*Math.PI));
      // Load builds from heel strike, then releases before swing. Only the
      // sole IK moves into the yielding substrate; full-map physics stays put.
      const load=plant?smooth(u/(.31*duty))*(1-smooth((u/duty-.77)/.23)):0;
      const floor=(base-(l.soilDepth||0)*load)*(1-air);
      l.goal.set(px,floor+footHeight+mix(raise,s===1?.116:.23,air),pz);
      const horizontal2=(px-(hipX+s*.093))**2+(pz-hipZ)**2;
      const reach=l.goal.y+Math.sqrt(Math.max(.09,maxLen*maxLen-horizontal2));
      const kneeSoftness=.038;
      hipY=Math.min(hipY,reach)-Math.max(0,kneeSoftness-Math.abs(hipY-reach))**2/(4*kneeSoftness);
      const contact=shade[i+1];
      contact.rotation.set(l.anklePitch,-s*.055,l.roll,'YXZ');
      contact.position.set(px,base+.012+.05*Math.sin(l.anklePitch),pz-.05);
      contact.material.opacity=.5*(1-air)*(1-sat((raise+footRise)*4));
    }
    shade[0].position.y=.016+terrain(x,z);
    shade[0].rotation.set(avgPitch,0,avgRoll,'YXZ');
    shade[0].material.opacity=.25*(1-air*.84);
    pelvis.position.set(hipX,clamp(hipY,.711,.977),hipZ);
    // Closed-form two-bone IK. Project the knee's pole onto the plane
    // perpendicular to hip->ankle, preserving a forward-facing knee on slopes.
    for(const l of legs){
      l.hip.copy(pelvis.position).add(l.skin.position);
      d.subVectors(l.goal,l.hip);
      const dist=clamp(d.length(),.18,maxLen);
      d.normalize();
      bend.set(l.side*.065,0,-1);
      bend.addScaledVector(d,-bend.dot(d)).normalize();
      const along=(upperLen*upperLen-lowerLen*lowerLen+dist*dist)/(2*dist);
      upLeg.copy(d).multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,upperLen*upperLen-along*along)));
      lowLeg.copy(d).multiplyScalar(dist).sub(upLeg);
      l.thigh.quaternion.setFromUnitVectors(down,upLeg.normalize());
      lowerQ.setFromUnitVectors(down,lowLeg.normalize());
      l.shin.quaternion.copy(l.thigh.quaternion).invert().multiply(lowerQ);
      l.foot.quaternion.copy(lowerQ).invert().multiply(l.orientation);
      l.skin.morphTargetInfluences[0]=clothFlex(l.shin.quaternion);
    }
    const raised=smooth((optics-.27)/.73),ready=smooth(optics/.27);
    const twist=-(.104+.056*jog)*sinP*gait*(1-.79*raised);
    torso.rotation.set(-lean-.012*breath-landing*.6-.030*raised,twist,.021*gait*cosP+sway,'YXZ');
    torso.position.set(0,.0024*breath,firstPerson?.103:0);
    pack.rotation.set(.016*gait*Math.sin(phase*2-.46)+packTilt,-twist*.26-.23*sway,-.015*gait*sinP);
    pack.position.y=.012*gait*Math.cos(phase*2-.57);
    const pan=(state.viewYaw??yaw)-yaw;
    const eyePitch=state.pitch??state.viewPitch??0;
    head.rotation.set(lean+mix(clamp(eyePitch*.54,-.48,.35),clamp(eyePitch*.93,-.53,.46),raised)-.048,
      clamp(Math.atan2(Math.sin(pan),Math.cos(pan))*mix(.55,.81,raised),-.93,.93)-twist*.79,-sway*.71,'YXZ');
    if(!firstPerson)head.animateFace(time,dt,pan-head.rotation.y,eyePitch-head.rotation.x);
    // Lead the hands to the chest, then bring the eyecups to the face.
    // The physical prop is not rendered from inside its view cone.
    binoculars.visible=!firstPerson&&optics>.245;
    if(ready>.0001){
      propGoal.set(0,.160,-.185).applyQuaternion(head.quaternion).add(head.position);
      propGoal.y+=.0013*breath;
      binoculars.position.copy(restProp).lerp(propGoal,raised);
      binoculars.quaternion.copy(mountQ).slerp(head.quaternion,raised);
    }
    for(const l of arms){
      const s=l.s, stroke=-s*Math.sin(phase-.10)*gait;
      l.upper.rotation.set(-.112-.215*jog+stroke*(.326+.292*jog),
        s*.09,s*(.119+.057*jog+.49*air+.043*stroke),'ZXY');
      l.elbow.rotation.set(.304+.103*gait+.728*jog+.174*stroke+.121*air,0,-s*(.09+jog*.15));
      l.wrist.rotation.set(.012+.072*stroke,s*.03,-s*.046);
      if(ready<=.0001){
        l.skin.morphTargetInfluences[0]=clothFlex(l.elbow.quaternion);
        continue;
      }
      // A forearm solver makes the hand stay on the lens barrel as it rises.
      // First-person hands remain an eyelid-width outside the small field stop.
      const spread=firstPerson?mix(.074,.133,raised):.061, zEye=firstPerson?-.055*raised:0;
      handGoal.set(s*spread,-.013,-.012+zEye).applyQuaternion(binoculars.quaternion).add(binoculars.position);
      palmQ.copy(binoculars.quaternion).multiply(handQ.setFromEuler(euler.set(1.45,-s*.10,-s*.46,'YXZ')));
      handGoal.add(tip.set(0,.083,0).applyQuaternion(palmQ));
      hand.copy(down).multiplyScalar(forearm).applyQuaternion(l.elbow.quaternion)
        .addScaledVector(down,upperArm).applyQuaternion(l.upper.quaternion).add(l.skin.position)
        .lerp(handGoal,ready);
      handQ.copy(l.upper.quaternion).multiply(l.elbow.quaternion).multiply(l.wrist.quaternion).slerp(palmQ,ready);
      d.subVectors(hand,l.skin.position);
      const distance=clamp(d.length(),.096,upperArm+forearm-.003);
      d.normalize();
      bend.set(s*.70,-.91,-.30).addScaledVector(d,-(s*.70*d.x-.91*d.y-.30*d.z)).normalize();
      const a=(upperArm*upperArm-forearm*forearm+distance*distance)/(2*distance);
      upLeg.copy(d).multiplyScalar(a).addScaledVector(bend,Math.sqrt(Math.max(0,upperArm*upperArm-a*a)));
      lowLeg.copy(d).multiplyScalar(distance).sub(upLeg);
      hipTwist.setFromUnitVectors(down,upLeg.normalize());
      elbowSolver.setFromUnitVectors(down,lowLeg.normalize());
      l.upper.quaternion.copy(hipTwist);
      l.elbow.quaternion.copy(hipTwist).invert().multiply(elbowSolver);
      l.wrist.quaternion.copy(elbowSolver).invert().multiply(handQ);
      l.skin.morphTargetInfluences[0]=clothFlex(l.elbow.quaternion);
    }
  }
  function dispose(){
    group.removeFromParent();
    const resources=new Set();
    group.traverse(o=>{
      if(o.geometry)resources.add(o.geometry);
      if(o.skeleton)resources.add(o.skeleton);
      if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map);}
    });
    for(const r of resources)r.dispose();
  }
  function setQuality(level){
    const i=level==='ultra'?2:level==='low'?0:1;
    const detail=fabric.userData.detail;
    if(detail.value===i)return;
    detail.value=i;
    fabric.map.anisotropy=[1,4,12][i];fabric.map.needsUpdate=true;
  }
  return {group,setFace:head.setFace,update,dispose,setQuality,setOutfit};
}

