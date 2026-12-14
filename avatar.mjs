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
  shell:0xd6471d,shoulder:0x9e3019,sleeve:0xe45324,seam:0x7f271c,trim:0xef703d,
  pack:0x315054,lid:0x426767,pocket:0x233d44,strap:0x222d32,
  webbing:0x354147,buckle:0x111b20,zip:0x202426,metal:0x818585,ivory:0xf8d99a,
  glove:0x282c2c,palm:0x343534,skin:0xc7825d,shade:0x8f553a,hair:0x372924,
};
function meshBuilder(T, fabric) {
  const p=[], c=[], f=[], cache=new Map();
  function v(x,y,z,clr,mul=1) {
    if(!cache.has(clr))cache.set(clr,new T.Color(clr));
    const col=cache.get(clr); c.push(col.r*mul,col.g*mul,col.b*mul);
    p.push(x,y,z); return p.length/3-1;
  }
  // Section format: [height, half-width, half-depth, z center, x center, roundness]
  // Lower powers let footwear and bags take a soft rectangular cross section.
  function loft(rows,colors,n=14,folds=0,sculpt=null) {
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
      f.push(first,first+i,first+i+1);
      f.push(previous,previous+i+1,previous+i);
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
  function zipper(x,y,z,scale=1) {
    box(x,y,z,.012*scale,.018*scale,.009*scale,C.metal);
    cord([[x,y,z-.003],[x+.003,y-.013*scale,z-.006],[x+.006,y-.025*scale,z-.006]],.003*scale,C.zip);
    box(x+.006,y-.028*scale,z-.006,.006*scale,.01*scale,.004*scale,C.ivory);
  }
  function finish(name,parent,material=fabric,skin=null) {
    const geo=new T.BufferGeometry(),uv=[];
    for(let i=0;i<p.length;i+=3)uv.push(p[i]*3.1+p[i+2]*1.85,p[i+1]*3.1-p[i+2]*1.23);
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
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
  return {loft,oval,box,cord,zipper,finish};
}

function makeBoot(B,side,parent) {
  const b=B(), {loft,cord,box}=b;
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
  // Tongue and loop.
  loft([[-.005,.028,.032,-.123],[.006,.030,.034,-.101],[.025,.028,.026,-.076],
        [.052,.027,.025,-.059],[.082,.03,.017,-.054]],C.toe,12);
  box(0,.060,-.078,.032,.012,.005,0xa65c30);
  cord([[-.017,.042,.064],[-.012,.077,.081],[.012,.077,.081],[.017,.042,.064]],.005,C.palm);
  for(const s of [-1,1]){
    cord([[s*.047,-.03,-.148],[s*.055,-.014,-.094],[s*.057,.01,-.052],[s*.054,.043,-.036],
          [s*.045,.055,.035],[s*.038,.029,.061]],.0025,0xb47a4c);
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
  return b.finish('Trek boot',parent);
}

function makeLeg(T,B,side,pelvis){
  const thigh=new T.Bone(),shin=new T.Bone(),foot=new T.Group();
  thigh.name='Hip';shin.name='Knee';foot.name='Ankle';
  const b=B(),{loft,cord,box}=b;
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
      const front=z<-.33;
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
  box(side*.084,-.245,.0,.018,.129,.115,0x33444f,.55);
  box(side*.092,-.198,.0,.012,.032,.112,0x2a3940,.52);
  cord([[side*.098,-.184,.041],[side*.098,-.184,-.039]],.003,C.zip);
  box(side*.098,-.193,-.039,.006,.022,.009,0xb1b9b7);
  // Belt hem above the boot.
  loft([[-.804,.067,.07],[-.792,.068,.068],[-.785,.066,.067]],C.webbing,12);
  box(side*.064,-.794,-.006,.007,.018,.02,0x5f6868);
  const skin=b.finish('Articulated trekking pants',pelvis,undefined,{first:thigh,second:shin,joint:-upperLen,width:.083});
  skin.position.set(side*.093,0,0);
  shin.add(foot);foot.position.y=-lowerLen;
  makeBoot(B,side,foot);
  return {thigh,shin,foot,side,skin,anchor:null,goal:new T.Vector3(),hip:new T.Vector3(),
    anklePitch:0, roll:0, turn:0, terrainY:0, stance:false};
}

function makeShell(T,B,parent){
  const b=B(),{loft,cord,box,zipper}=b;
  loft([[-.029,.184,.134,.004,0,.68],[-.018,.198,.142,.003,0,.69],[-.011,.199,.144,0,0,.69],
    [.010,.197,.144,0,0,.71],[.048,.191,.139,0,0,.8],[.073,.189,.138,.002],[.085,.17,.12],
    [.125,.164,.117],[.167,.18,.129],[.189,.174,.122],[.243,.17,.123],
    [.29,.18,.125],[.34,.19,.131,-.004],[.392,.196,.133,-.003],
    [.425,.20,.134,-.004],[.477,.203,.129,-.002],[.505,.205,.125],
    [.531,.193,.121,.002],[.547,.166,.106,.003],[.562,.132,.096,.01],
    [.578,.102,.091,.01],[.584,.092,.081,.008]],C.shell,22,.031,(p,i,j,a,x,z)=>{
    if(j>15&&Math.abs(x)>.35)p[3]=C.shoulder;
    if(j===0||j===1)p[3]=C.seam;
    if(j===3||j===9||j===16)p[4]*=.80;
    p[1]+=.005*Math.sin(a*3.1+2*j);
  });
  // Main waterproof zip and twin pocket zips.
  cord([[0,-.018,-.146],[0,.038,-.142],[0,.092,-.124],[0,.128,-.121],
    [0,.188,-.129],[0,.24,-.127],[0,.31,-.135],[0,.415,-.142],
    [0,.512,-.13],[0,.546,-.12],[0,.595,-.119],[0,.619,-.116]],.007,C.zip,8);
  zipper(0,.583,-.124);
  for(const s of [-1,1]){
    cord([[s*.142,.12,-.063],[s*.126,.18,-.091],[s*.111,.238,-.101],
      [s*.096,.293,-.111]],.005,C.seam);
    zipper(s*.097,.283,-.113,.72);
    cord([[s*.184,.347,-.041],[s*.18,.417,-.042],[s*.182,.467,-.049],
      [s*.176,.496,-.054],[s*.162,.534,-.071]],.003,C.trim);
  }
  cord([[-.074,.327,-.13],[-.072,.383,-.134],[-.072,.431,-.133]],.004,C.seam);
  zipper(-.073,.423,-.136,.66);
  // A discreet stitched ridgeline sign on the shell.
  cord([[.041,.407,-.14],[.051,.42,-.14],[.056,.414,-.14],[.062,.422,-.14],[.075,.405,-.14]],.0018,C.ivory,5);
  loft([[.514,.146,.109,.01],[.532,.164,.119,.026],[.566,.158,.116,.035],
    [.579,.139,.123,.033],[.603,.11,.096,.031],[.612,.087,.082,.019]],C.shoulder,18,.058);
  loft([[.543,.107,.114],[.572,.111,.114],[.589,.108,.114],[.603,.109,.113],
        [.618,.107,.113],[.623,.105,.111]],C.shell,20,.012);
  return b.finish('Weatherproof shell',parent);
}
function makeArm(T,B,s,parent){
  const upper=new T.Bone(),elbow=new T.Bone(), wrist=new T.Group();
  upper.name='Shoulder';elbow.name='Elbow';
  const b=B(),{loft,cord,box}=b;
  loft([[-.588,.042,.043],[-.571,.046,.047],[-.562,.049,.05],
    [-.543,.052,.056],[-.532,.054,.053],[-.509,.053,.054],[-.498,.05,.055],
    [-.466,.057,.059],[-.411,.061,.064],[-.385,.064,.067],[-.356,.06,.064],
    [-.337,.065,.069],[-.318,.065,.067],[-.30,.064,.067],[-.289,.061,.066],
    [-.265,.066,.071],[-.239,.062,.07],[-.166,.071,.076],[-.116,.075,.083],
    [-.063,.078,.085],[-.01,.08,.084],[.027,.074,.077],[.051,.061,.065],
    [.069,.043,.049],[.074,.015,.024]],C.sleeve,14,.045,(p,i,j,a,x,z)=>{
      if(j>=19||j<=2||(j>6&&j<14&&z>.27))p[3]=C.shoulder;
      if(j===4||j===9||j===13||j===15||j===20)p[4]*=.8;
      if(j>1&&j<19)p[1]+=.008*Math.sin(a*2+j*2.6);
    });
  loft([[-.598,.042,.044],[-.583,.047,.047],[-.562,.048,.049],[-.556,.046,.048]],C.strap,14);
  box(s*.047,-.578,-.004,.008,.016,.042,C.buckle);
  cord([[s*.077,-.045,.01],[s*.074,-.107,.01],[s*.069,-.169,.01],
    [s*.063,-.247,.012],[s*.063,-.288,.009]],.0023,C.seam);
  // Small woven reflective chevron on the sleeve and a stitched panel edge.
  cord([[s*.073,-.11,-.024],[s*.075,-.119,-.006],[s*.074,-.111,.012]],.0026,0xe3ba8d,5);
  cord([[s*.031,-.408,-.051],[s*.055,-.403,-.022],[s*.062,-.398,.01],
    [s*.05,-.401,.036],[s*.023,-.408,.054]],.0018,C.seam,5);
  const skin=b.finish('Softshell sleeve',parent,undefined,{first:upper,second:elbow,joint:-.319,width:.087});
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

function makePack(T,B,parent){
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
  const b=B(),{loft,cord,box,oval}=b;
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
    cord([[s*.127,.319,.334],[s*.142,.286,.339],[s*.146,.235,.337],
      [s*.144,.151,.335],[s*.132,.108,.331]],.0024,0x556e6b,6);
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
  b.finish('34 litre alpine pack',rig);
  return rig;
}

function makeHead(T,B,parent) {
  const pivot=new T.Group();pivot.position.set(0,.556,-.009);pivot.name='Look';parent.add(pivot);
  const b=B(),{loft,oval,cord,box}=b;
  loft([[-.067,.063,.073],[.022,.061,.069],[.087,.061,.065],[.117,.072,.073]],C.shade,16);
  // Sculpted jaw, cheeks, brow and cranial vault.
  loft([[.046,.021,.037,-.038],[.053,.043,.058,-.023],[.068,.057,.069,-.016],
    [.085,.062,.076,-.009],[.099,.067,.079,-.006],[.12,.069,.082,-.004],
    [.141,.073,.085,-.002],[.156,.076,.084],[.173,.076,.085],[.186,.075,.09],
    [.206,.076,.09],[.221,.075,.088],[.241,.069,.08],[.26,.052,.063],[.269,.022,.036]],
    C.skin,24,.004,(p,i,j,a,x,z)=>{
      if(j<4||z>-.05&&j>6)p[3]=j<4?0x80523d:C.hair;
      if(j>=4&&j<=6&&z<-.45)p[2]-=.008*Math.abs(Math.sin(a*2));
      if(j>=8&&j<10&&z<-.5)p[2]+=.004;
      if(j>=9&&j<13&&z>-.61)p[3]=C.hair;
      if(j>2&&j<6&&Math.abs(x)>.68)p[3]=0x683f30;
    });
  // The tapered back of the hairline meets the collar just behind the ears.
  loft([[.072,.052,.045,.042],[.091,.065,.058,.046],[.107,.074,.063,.043],
    [.125,.078,.065,.042],[.153,.079,.073,.032],[.18,.079,.077,.023],
    [.20,.077,.08,.015]],C.hair,20,.026,(p,i,j,a,x,z)=>{
      if(j<2)p[1]+=.019*Math.abs(x)+.003*Math.cos(a*8);
      if(j>1&&j<5)p[4]*=.88+.3*Math.sin(a*9);
    });
  // Buff covers the neck and lower jaw; the nose and upper cheeks remain visible.
  loft([[-.035,.07,.074],[-.017,.071,.074],[.001,.076,.075],
    [.015,.076,.076],[.026,.077,.079],[.042,.08,.082],
    [.062,.079,.085],[.076,.079,.092],[.099,.079,.097]],0x222e36,20,.032,(p,i,j,a,x,z)=>{
      if(j===6||j===4||j===2)p[3]=0x35454c;
      if(j===8)p[1]+=.012*(-z)+.002*Math.sin(a*2);
    });
  loft([[.108,.012,.014,-.081],[.115,.019,.017,-.089],[.124,.016,.017,-.094],
    [.138,.011,.018,-.087],[.159,.009,.015,-.083],[.177,.009,.012,-.08]],C.skin,10);
  for(const s of [-1,1]){
    oval(s*.017,.116,-.09,.008,.009,.012,0xae6f51,8,5);
    oval(s*.014,.111,-.099,.005,.002,.004,0x704232,8,4);
    oval(s*.074,.135,.001,.011,.025,.014,C.skin,12,7);
    oval(s*.081,.137,.002,.004,.017,.009,C.shade,10,7);
    cord([[s*.08,.145,-.011],[s*.082,.153,-.009],[s*.083,.157,.001],
      [s*.084,.149,.012],[s*.085,.136,.011],[s*.084,.126,.006]],.0027,0xd28b68,6);
    cord([[s*.073,.166,-.076],[s*.077,.171,-.03],[s*.079,.161,.008],[s*.074,.146,.026]],.004,C.zip,7);
    // Curved polarised lenses with a continuous rim and a reflected horizon.
    const lens=[-1,-.93,-.7,-.42,-.22,-.10,.12,.47,.72,.92,1],rim=[];
    loft(lens.map(t=>[.157+t*.022,.035*Math.sqrt(Math.max(.0001,1-t*t)),.004,-.096,s*.039]),
      [0x253133,0x273738,0x283e42,0x304349,0x3c5256,0x27383c,0x73989e,0x77a2af,0x618799,0x48646c,0x46565f],
      16,0,p=>{
        const q=(s*p[0]-.039)/.035;
        p[1]+=.0045*q;
        p[2]+=.013*q+.005*q*q;
      });
    for(let k=0;k<=24;k++){
      const t=TAU*k/24,q=Math.cos(t);
      rim.push([s*(.039+.035*q),.157+.022*Math.sin(t)+.0045*q,-.096+.013*q+.005*q*q]);
    }
    cord(rim,.0036,C.buckle,6);
    cord([[s*.052,.173,-.092],[s*.063,.17,-.088]],.0011,0xb9d7cc,5);
  }
  cord([[-.016,.163,-.09],[0,.17,-.098],[.016,.163,-.09]],.004,C.buckle);
  // Soft-shell brimmed hiking cap with contrasting sweatband.
  loft([[.189,.081,.097,-.001],[.201,.086,.10],[.219,.085,.10],
    [.245,.08,.093],[.263,.068,.082],[.279,.047,.057],[.286,.012,.012]],0x303d40,20,.014);
  loft([[.185,.082,.097],[.195,.086,.102],[.202,.085,.101]],0x1e282b,20);
  oval(0,.19,-.102,.088,.007,.081,0x283436,18,5);
  for(const s of [-1,1]){
    cord([[s*.064,.205,.066],[s*.052,.247,.064],[s*.031,.278,.041],[0,.287,0]],.0019,0x48565a);
  }
  oval(0,.286,.0,.009,.004,.009,C.strap,8,4);
  box(0,.229,-.096,.032,.019,.006,C.webbing);
  cord([[-.012,.227,-.10],[-.004,.235,-.10],[.001,.231,-.1],[.005,.236,-.10],[.012,.227,-.1]],.0016,C.ivory);
  b.finish('Hiker, trail cap and sunglasses',pivot);
  return pivot;
}

function fabricMaterial(T){
  // Sub-pixel alternating warp/weft, mipmapped so it stays quiet in motion.
  const n=128,a=new Uint8Array(n*n*4);
  let seed=65531;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    seed=Math.imul(seed,1664525)+1013904223|0;
    const u=(x+y*n)*4,v=228+((seed>>>27)*.65|0)+((x+y)&1?6:0);
    a[u]=a[u+1]=a[u+2]=v;a[u+3]=255;
  }
  const map=new T.DataTexture(a,n,n,T.RGBAFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return new T.MeshStandardMaterial({vertexColors:true,map,roughness:.84,metalness:.014});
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
  const sides=[-1,1],legs=sides.map(s=>makeLeg(T,B,s,pelvis));
  const seat=B();
  seat.loft([[-.104,.094,.065,.025],[-.079,.158,.099,.018],
    [-.048,.181,.121,.013],[.015,.175,.117,.01],[.064,.16,.11,.005]],C.pant,18,.02);
  seat.finish('Seat',pelvis);
  makeShell(T,B,gear);
  const arms=sides.map(s=>makeArm(T,B,s,torso)),pack=makePack(T,B,gear),head=makeHead(T,B,gear);
  // A foreshortened inner shell joins the visible arms and legs when looking
  // down. The camera is never inside the collar or the back of the head.
  const apron=B();
  apron.loft([[-.005,.185,.135,.009,0,.72],[.008,.198,.141,.011,0,.71],[.028,.192,.138,.012,0,.77],
    [.07,.184,.134,.024],[.084,.186,.133,.027],[.121,.18,.127,.04],
    [.201,.17,.115,.068],[.32,.182,.104,.09],[.439,.207,.099,.11],[.515,.203,.095,.122]],
    [C.seam,C.shoulder,C.shell,C.shell,C.strap,C.strap,C.shell,C.shell,C.shell,C.shoulder],20,.026);
  apron.cord([[0,.002,-.133],[0,.073,-.113],[0,.123,-.09],[0,.20,-.051],
    [0,.324,-.018],[0,.44,.006],[0,.51,.02]],.006,C.zip);
  apron.box(0,.093,-.107,.064,.039,.018,C.buckle);
  apron.box(0,.093,-.118,.032,.021,.006,C.webbing);
  const hem=apron.finish('First person jacket front',pelvis);
  hem.castShadow=false;
  // The player's silhouette must still be anatomically complete on the trail
  // in first person. A single inexpensive proxy only writes to the shadow map.
  const silhouette=B();
  silhouette.loft([[.005,.178,.12],[.31,.184,.135],[.49,.209,.133],[.56,.139,.116],
    [.6,.079,.079],[.69,.078,.095],[.8,.083,.104],[.856,.042,.049]],C.strap,10);
  silhouette.oval(0,.764,-.119,.078,.011,.069,C.strap,8,4);
  silhouette.loft([[.02,.139,.083,.222],[.16,.167,.118,.219],[.49,.17,.104,.22],
    [.572,.142,.092,.211]],C.strap,8);
  const shadowBody=silhouette.finish('First person silhouette',torso,
    new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}));
  shadowBody.receiveShadow=false;shadowBody.position.z=-.103;shadowBody.raycast=()=>{};
  const shade=contactShadows(T,group);
  const down=new T.Vector3(0,-1,0),d=new T.Vector3(),bend=new T.Vector3(),upLeg=new T.Vector3(),lowLeg=new T.Vector3();
  const lowerQ=new T.Quaternion(),shoeQ=new T.Quaternion(),shoeRot=new T.Euler(0,0,0,'YXZ');
  const soleNormal=new T.Vector3();
  const maxLen=upperLen+lowerLen-.002,axes=[new T.Vector2(),new T.Vector2()];
  let phase=0,gait=0,jog=0,time=0,air=0,landing=0,wasGrounded=true;
  let oldX=NaN,oldZ=NaN,oldYaw=0,sway=0,lean=0,dirX=0,dirZ=-1;
  for(const l of legs){l.anchor=new T.Vector2();l.orientation=new T.Quaternion();}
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
      const floor=base*(1-air);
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
    }
    const twist=-(.104+.056*jog)*sinP*gait;
    torso.rotation.set(-lean-.012*breath-landing*.6,twist,.021*gait*cosP+sway,'YXZ');
    torso.position.set(0,.0024*breath,firstPerson?.103:0);
    pack.rotation.set(.013*gait*Math.sin(phase*2-.46),-twist*.21,-.013*gait*sinP);
    pack.position.y=.011*gait*Math.cos(phase*2-.57);
    const pan=(state.viewYaw??yaw)-yaw;
    head.rotation.set(lean+clamp((state.pitch??state.viewPitch??0)*.54,-.48,.35)-.048,
      clamp(Math.atan2(Math.sin(pan),Math.cos(pan))*.55,-.93,.93)-twist*.79,-sway*.71,'YXZ');
    for(const l of arms){
      const s=l.s, stroke=-s*Math.sin(phase-.10)*gait;
      l.upper.rotation.set(-.112-.215*jog+stroke*(.326+.292*jog),
        s*.09,s*(.119+.057*jog+.49*air+.043*stroke),'ZXY');
      l.elbow.rotation.set(.304+.103*gait+.728*jog+.174*stroke+.121*air,0,-s*(.09+jog*.15));
      l.wrist.rotation.set(.012+.072*stroke,s*.03,-s*.046);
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
  return {group,update,dispose};
}
