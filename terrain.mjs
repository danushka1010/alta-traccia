// DOL3 • world units in metres; centre 46.623 N 12.300 E, north = -Z.
// Source Copernicus DEM GLO-30, N46 E012. Regional DSM with reconstructed
// summit walls, hand graded Via 101 and Lago d'Antorno; not a navigation aid.
import {inLake, lakeY} from './lake-shore.mjs';

const credit='produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. © OpenStreetMap contributors, ODbL. Poly Haven, CC0.';
const stations=[
  [-307,1200,'Rifugio Auronzo'], [580,1040,'Cappella degli Alpini'],
  [928,528,'Rifugio Lavaredo'], [875,57,'Forcella Lavaredo'], [808,-1545,'Rifugio Locatelli']
];
const N=16, V=17, P=289, R=12288, SIDE=1536;
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));

function makeDistance(trail){
  // Chunk bounds make exact nearest-polyline distance cheap in and beyond the corridor.
  const chunks=[];
  for(let i=0;i<trail.length-1;i+=32){
    const end=Math.min(i+32,trail.length-1);
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
    for(let j=i;j<=end;j++){const p=trail[j];x0=Math.min(x0,p.x);z0=Math.min(z0,p.z);x1=Math.max(x1,p.x);z1=Math.max(z1,p.z);}
    chunks.push({i,end,x0,x1,z0,z1});
  }
  const dx=new Float32Array(trail.length),dz=new Float32Array(trail.length),inv=new Float32Array(trail.length);
  for(let i=0;i<trail.length-1;i++){
    dx[i]=trail[i+1].x-trail[i].x;dz[i]=trail[i+1].z-trail[i].z;
    inv[i]=1/Math.max(1e-10,dx[i]**2+dz[i]**2);
  }
  return (x,z)=>{
    let best=Infinity;
    for(const c of chunks){
      const q=x-trail[c.i].x,r=z-trail[c.i].z;
      best=Math.min(best,q*q+r*r);
    }
    for(const c of chunks){
      const a=Math.max(0,c.x0-x,x-c.x1),b=Math.max(0,c.z0-z,z-c.z1);
      if(a*a+b*b>=best)continue;
      for(let j=c.i;j<c.end;j++){
        const q=x-trail[j].x,r=z-trail[j].z,t=clamp((q*dx[j]+r*dz[j])*inv[j],0,1);
        const u=q-t*dx[j],v=r-t*dz[j];best=Math.min(best,u*u+v*v);
      }
    }
    return Math.sqrt(best);
  };
}

export function decodeTerrain(buffer,region){
  const header=new Uint32Array(buffer,0,4);
  if(header[0]!==0x334c4f44 || header[3]!==header[1]*P) throw new Error('Неверный формат карты рельефа');
  const [,count,points,vertices]=header;
  const route=new Float32Array(buffer,16,points*3);
  const patch=new Int16Array(buffer,16+points*12,count*4);
  const heights=new Float32Array(buffer,patch.byteOffset+patch.byteLength,vertices);
  const data=new Uint8Array(buffer,heights.byteOffset+heights.byteLength,vertices*4);
  const packedTrail=Array.from({length:points},(_,i)=>({x:route[3*i],z:route[3*i+1],y:route[3*i+2]}));
  const lookup=new Uint16Array(SIDE*SIDE);
  for(let p=0;p<count;p++){
    const i=(patch[4*p]+R)>>4,j=(patch[4*p+1]+R)>>4,w=patch[4*p+2]>>4;
    for(let z=j;z<j+w;z++)lookup.fill(p,z*SIDE+i,z*SIDE+i+w);
  }
  // Barycentric interpolation, same diagonal as the rendered triangles.
  function height(x,z){
    x=clamp(x,-R,R-1e-6);z=clamp(z,-R,R-1e-6);
    const p=lookup[((z+R)>>4)*SIDE+((x+R)>>4)], stride=patch[4*p+3];
    const u=(x-patch[4*p])/stride,v=(z-patch[4*p+1])/stride;
    const i=Math.min(15,u|0),j=Math.min(15,v|0),a=u-i,b=v-j,k=p*P+j*V+i;
    return a+b<=1 ? heights[k]*(1-a-b)+heights[k+1]*a+heights[k+V]*b :
      heights[k+V+1]*(a+b-1)+heights[k+V]*(1-a)+heights[k+1]*(1-b);
  }
  function swardFloor(x,z,reach){
    // Distant seed heads should not hang in air when a low-quality tile's
    // diagonal is simplified. Query a conservative floor over the reachable
    // LODs; the terrain, collisions and nearby vegetation are not changed.
    const y=height(x,z);
    const a=clamp(x,-R,R-1e-6),b=clamp(z,-R,R-1e-6);
    const p=lookup[((b+R)>>4)*SIDE+((a+R)>>4)],step=patch[p*4+3];
    const v=Math.max(0,reach-83)/step;
    const count=v<31?0:v<95?1:v<320?2:3;
    if(!count)return y;
    const u=clamp((a-patch[p*4])/step,0,16-1e-9),q=clamp((b-patch[p*4+1])/step,0,16-1e-9);
    const cell=(q|0)*16+(u|0),base=p*P;
    let floor=y;
    for(let n=1;n<=count;n++){
      const refs=swardTriangles(n)[cell];
      for(let i=0;i<refs.length;i+=9){
        const dx=u-refs[i+3],dz=q-refs[i+4];
        const k=refs[i+5]*dx+refs[i+6]*dz,l=refs[i+7]*dx+refs[i+8]*dz,j=1-k-l;
        if(k< -1e-7||l< -1e-7||j< -1e-7)continue;
        floor=Math.min(floor,heights[base+refs[i]]*k+heights[base+refs[i+1]]*l+heights[base+refs[i+2]]*j);
        break;
      }
    }
    return floor;
  }
  const waypoints=(region?.stations||stations).map(([x,z,name,short])=>({x,z,name,short,y:height(x,z)}));
  const start={...waypoints[0]};
  const approach=region?.id==='limides'&&region.approach?.length>1
    ?region.approach.map(([x,z])=>({x,z,y:height(x,z)})):null;
  const trail=approach||packedTrail;
  const packedDistance=makeDistance(packedTrail),approachDistance=approach&&makeDistance(approach);
  const pathDistance=approachDistance?(x,z)=>Math.min(approachDistance(x,z),packedDistance(x,z)):packedDistance;
  const world={height,swardFloor,start,waypoints,trail,route:trail,credit,pathDistance,
    region,bounds:region?.bounds||{minX:-4096,maxX:4096,minZ:-4096,maxZ:4096},waterLevel:(x,z)=>inLake(x,z)?lakeY:null,isWater:inLake};
  Object.defineProperty(world,'meshData',{value:{count,patch,heights,data}});
  return world;
}

// Poly Haven, CC0, remapped in shader: grass_path_2, rocky_trail,
// marble_cliff_06, cliff_side, aerial_rocks_01. No online texture services.
// Project the crags vertically; the hiking surface uses horizontal coordinates.
// Mipmaps and differential shading keep scree stable in long, oblique shots.
const terrainUniforms=`
varying vec3 dolPos;
varying vec3 dolN;
varying vec3 dolBed;
uniform float dolUltra;
uniform float dolWinter;
uniform float dolOptics;
#define DOL_BOOT_SLOTS 12
uniform float dolBootClock;
uniform int dolBootCount;
uniform vec4 dolBootBounds;
uniform vec4 dolBootPosition[DOL_BOOT_SLOTS],dolBootProfile[DOL_BOOT_SLOTS];
uniform sampler2D dolNoise;
uniform sampler2D dolMeadow;
uniform sampler2D dolTurfN;
uniform sampler2D dolScree;
uniform sampler2D dolScreeN;
uniform sampler2D dolStone;
uniform sampler2D dolStoneN;
uniform sampler2D dolStrata;
uniform sampler2D dolAlpine;
#ifdef DOL_APPROACH
uniform sampler2D dolApproachMask;
uniform vec4 dolApproachRect;
#endif
`;
const terrainLensFiltering=`
  // Optical filtering uses the real footprint of a texel in this frame.
  // Derivatives come from the world varying before any material branches;
  // implicit gradients inside a cliff/grass branch can sparkle at grazing
  // angles when neighbouring fragments take different branches.
  vec4 dolOpticSample(sampler2D bitmap,vec2 uv,vec2 dx,vec2 dy){
    float a=max(dot(dx,dx),dot(dy,dy));
    float narrow=1.-clamp(abs(dx.x*dy.y-dx.y*dy.x)/max(a,1e-12),0.,1.);
    float settle=1.065+.22*narrow;
    return textureGrad(bitmap,uv,dx*settle,dy*settle);
  }
  #define DOL_PHOTO(map,uv,dx,dy) (dolOptics>1.10?dolOpticSample(map,uv,dx,dy):texture2D(map,uv))
`;
const terrainShade=`
  vec3 gN = normalize(dolN);
  vec3 gP = dolPos;
  float gDist = length(cameraPosition - gP);
  // Optical enlargement resolves the same texture at a greater distance.
  // Do not sharpen mips artificially: recover detail only where pixels pick it up.
  float gProjectedDist = gDist / clamp(dolOptics,1.,12.);
  float gNear = 1.0-smoothstep(38.0,140.0,gProjectedDist);
  vec2 gGround = gP.xz;
  vec3 gBroad = texture2D(dolNoise,gGround*(1.0/32768.0)).rgb-.50;
  vec3 gFine = texture2D(dolNoise,gGround*(1.0/4608.0)).rgb-.50;
  vec3 gSeed = texture2D(dolNoise,gGround*(1.0/440.0)).rgb-.50;
  float gPatch = gBroad.r+.58*gFine.g+.33*gSeed.r;
  // The DEM's continuous tread mask falls off over 3 m on either side.
  // Drift the verge without shifting the walkable surface or its centre line.
  float gTrailBase=dolBed.y;
#ifdef DOL_APPROACH
  vec2 treadUV=(gGround-dolApproachRect.xy)*dolApproachRect.zw;
  if(all(greaterThan(treadUV,vec2(0.)))&&all(lessThan(treadUV,vec2(1.)))){
    gTrailBase=max(gTrailBase,texture2D(dolApproachMask,treadUV).r);
  }
#endif
  float gWalk = gTrailBase + .139*gSeed.g + .054*gSeed.b;
  float gTrail = smoothstep(.315,.636,gWalk);
  float gAlpine = smoothstep(2245.0,2520.0,gP.y+103.0*gPatch);
  float gCover = (1.0-smoothstep(2350.0,2540.0,gP.y+167.0*gPatch))
    * smoothstep(.686,.913,gN.y+.115*gPatch);
  float gBeach = smoothstep(.17,.82,dolBed.z + .22*gSeed.x + .116*gSeed.z);
  vec3 gPX=dFdx(gP),gPY=dFdy(gP);
  float gOblique = length(abs(gPX.xz)+abs(gPY.xz));
  float gMicro = 1.-smoothstep(.017,.20,gOblique);
  vec2 gM = mat2(.818,.575,-.575,.818)*gGround*1.17+gSeed.rg*.11;
  float gTurf = gCover*(1.0-gTrail)*(1.0-gBeach);
  // Narrow erosion runnels and longer stone fans break up the treeline.
  vec2 gRunnelUV= vec2(gP.x*.87+gP.z*.34,gP.z*.87-gP.x*.34);
  float gErode=texture2D(dolNoise,gRunnelUV*vec2(.00036,.000098)+gFine.rb*.008).r;
  float gTalus=smoothstep(.286,.735,1.-gN.y)*smoothstep(2260.,2530.,gP.y+190.*gPatch);
  gTurf*=1.-smoothstep(.48,.73,gErode)*(.26+.65*gTalus);
  float gWall = (1.0-smoothstep(.455,.842,gN.y+.092*gFine.r))*(1.0-gTrail);
  vec3 gNorm = vec3(0.0);
  vec3 gCol = vec3(0.0);
  vec3 gFacet = normalize(cross(gPX,gPY));
  vec2 gAxis=vec2(.858,.514),gCrossAxis=vec2(-.514,.858);
  float gBedY=gP.y+dot(gGround,vec2(.054,.030))+gBroad.g*7.1+gFine.r*2.2;
  float gStrike=dot(gGround,gAxis)-.057*gBedY+gBroad.b*13.7+gFine.g*2.9;
  vec2 gOutcrop=vec2(gStrike,gBedY);
  vec2 gBendDX=vec2(gPX.z,gPX.y+dot(gPX.xz,vec2(.054,.030)));
  vec2 gBendDY=vec2(gPY.z,gPY.y+dot(gPY.xz,vec2(.054,.030)));
  vec2 gOutDX=vec2(dot(gPX.xz,gAxis)-.057*gBendDX.y,gBendDX.y);
  vec2 gOutDY=vec2(dot(gPY.xz,gAxis)-.057*gBendDY.y,gBendDY.y);
  vec3 gLensSpur=vec3(0.);
  vec2 gLensFaultD=vec2(0.);
  if(dolOptics>1.10){
    vec2 scale=vec2(.000155,.000032);
    gLensSpur=dolOpticSample(dolNoise,gOutcrop*scale,gOutDX*scale,gOutDY*scale).rgb-.5;
    float fissure=gLensSpur.r+.34*gSeed.r+.11*gFine.b;
    gLensFaultD=vec2(dFdx(fissure),dFdy(fissure));
  }
  if(gWall<.999){
    // Vegetation broken by worn bare ground. The macro material rotates in
    // world space, independently of the 2–5 metre photographic detail.
    vec2 gUv = gGround + .12*gSeed.rg;
    vec2 gWalkUV = mat2(.896,.444,-.444,.896)*gUv*.294;
    vec2 gMeadowUV = gUv*.199;
    mat2 gWalkRotation=mat2(.896,.444,-.444,.896)*.294;
    vec2 gWalkDX=gWalkRotation*gPX.xz,gWalkDY=gWalkRotation*gPY.xz;
    vec2 gMeadowDX=gPX.xz*.199,gMeadowDY=gPY.xz*.199;
    vec3 gRock = DOL_PHOTO(dolScree,gWalkUV,gWalkDX,gWalkDY).rgb;
    vec3 gGrass = DOL_PHOTO(dolMeadow,gMeadowUV,gMeadowDX,gMeadowDY).rgb;
    vec2 gWarp=gFine.zy*13.8+gBroad.xz*37.2;
    vec3 gMacroA = texture2D(dolAlpine,(mat2(.622,-.783,.783,.622)*gGround+gWarp)*.0153).rgb;
    vec3 gMacroB = texture2D(dolAlpine,(mat2(.946,.323,-.323,.946)*gGround-gWarp)*.00612).rgb;
    vec3 gMacro = mix(gMacroA,gMacroB,.46+.61*gFine.g);
    float gDetail = 1.0-smoothstep(18.0,91.0,gProjectedDist);
    vec3 gMeadowSource=gGrass;
    gGrass=mix(vec3(.562,.512,.401)*(1.+.14*gSeed.z+.09*gFine.x+.17*(gMacro.r-.48)),gGrass,.09+.91*gDetail);
    float gFleck = clamp(.74*gRock.g+.26*gRock.b,0.,1.)-.48;
    float gSalt = gMacro.r-.48;
    // Buff crushed limestone on the worn strip, silvery larger grit outside.
    vec3 gGrit = gRock*gRock*mix(vec3(1.01,1.24,1.52),vec3(1.38,1.35,1.29),gTrail);
    gGrit *= (1.0+(.95-.57*gTrail)*gSalt+.15*gFine.g+.12*gSeed.b);
    float gGreener = clamp(.80-gAlpine*.61+gFine.x*.47+gSeed.z*.32,0.,1.);
    vec3 gLeaf = mix(vec3(.67,.62,.325),vec3(.335,.568,.234),gGreener);
    vec3 gGrassCol = gGrass*gGrass*gLeaf;
    gGrassCol *= (1.0+1.04*gSalt+.36*gBroad.x+.19*gFine.r+.21*gSeed.g);
    // Area-filtered dense meadow replaces distant vertical strips. Carry the
    // resolved photo + medium and macro textures through the transition;
    // no additional samples and no screen-space noise or moving grass cards.
    float gFan=smoothstep(49.,124.,gDist);
    float gHorizon=1.-.36*smoothstep(645.,1100.,gDist);
    float gBankGuard=(1.-smoothstep(.07,.39,dolBed.z))*(1.-gBeach);
    float gTreadGuard=1.-smoothstep(.035,.46,gTrailBase);
    float gMeadowBody=smoothstep(.135,.57,gCover)*gTreadGuard*gBankGuard;
    float gTurfOpt=gFan*gHorizon*gMeadowBody;
    // Short dark valleys between clumps and smaller bright blade tips.
    float gClump=smoothstep(.31,.67,gMacroA.g*.81+gMacroB.r*.26+.11*gFine.g);
    float gTip=smoothstep(.36,.68,.62*gMeadowSource.g+.31*gMacroB.g+.125*gSeed.r);
    float gFootprint=1.-smoothstep(1.4,7.2,gOblique);
    vec3 gMass=mix(vec3(.054,.069,.021),vec3(.154,.178,.044),gClump);
    gMass+=vec3(.053,.065,.012)*gFootprint*gTip;
    gMass*=mix(vec3(1.04,.965,.84),vec3(.73,1.07,.89),gGreener);
    gGrassCol=mix(gGrassCol,gMass,gTurfOpt*.76);
    // Grass is a continuous low carpet where supported; leave genuinely
    // bare limestone, trampled route, wet margins and snow to their layers.
    gTurf=mix(gTurf,max(gTurf,.89*gMeadowBody),gTurfOpt*.91);
    float gPale = smoothstep(.12,.31,gMacro.b-gMacro.r*.57);
    gTurf *= clamp(1.05 + .18*gSeed.x - .18*gPale + .14*gFleck,0.0,1.0);
    // Small colonies of dwarf pine at distance; rendered trees take over nearby.
    float gForest = (1.-smoothstep(1810.,2200.,gP.y+82.*gPatch))*smoothstep(180.,720.,gDist);
    gGrassCol *= mix(vec3(1.),vec3(.38,.54,.60),gForest*smoothstep(-.32,.16,gBroad.g+.84*gFine.r+1.4*gSalt));
    gCol = mix(gGrit,gGrassCol,gTurf);
    // Powder rubbed into the centre, angular pale chips at the margins.
    // All stone, soil and moisture cues reuse the world-locked texture reads.
    float gPacked=0., gRim=0.;
    if(gTrailBase>.015){
      float gWear=gWalk+.24*gFleck+.17*(gGrass.g-.50);
      gPacked=smoothstep(.492,.83,gWear);
      gRim=smoothstep(.195,.43,gWear)*(1.-smoothstep(.47,.707,gWear));
      float gQuartz=smoothstep(-.047,.106,gRock.b-.735*gRock.r+.36*gFleck);
      float gOchre=smoothstep(-.30,.27,gSeed.b+gFine.g*.61+gSalt*.43);
      vec3 gClay=mix(vec3(.337,.237,.156),vec3(.441,.372,.284),gOchre);
      gCol=mix(gCol,gClay*(1.+.70*gFleck+.47*gSalt),gPacked*(.77-.37*gQuartz));
      gCol*=1.+gRim*(vec3(.65,.78,.87)*gQuartz-vec3(.31,.295,.271));
    }
    if(gBeach>.0){
      // Damp waterline, a loose belt of washed gravel, then peat and sedge.
      float gWet=1.-smoothstep(.095,.35,gP.y-1866.+.15*gSeed.g+.34*gFleck);
      float gLime=smoothstep(.005,.168,gFleck+.51*(gRock.b-.698*gRock.r));
      vec3 gBank=mix(vec3(.254,.175,.101),vec3(.425,.381,.313),gLime);
      gBank*=1.+1.49*gFleck+.61*gSalt+.26*gSeed.z;
      gBank*=mix(vec3(1.),vec3(.529,.577,.61),gWet);
      gCol=mix(gCol,gBank,gBeach);
    }
    // Irregular metre-scale patches plus fine grit on the Ultra preset.
    if(dolUltra>.5 && gMicro>.001){
      vec3 gGrain=texture2D(dolScree,gM+vec2(.21,.43)).rgb;
      vec3 gFiber=texture2D(dolMeadow,gM*.87-gSeed.gb*.21).rgb;
      float gCrumb=clamp((mix(gGrain.g,gFiber.g,gTurf)-.50)*1.17,-.41,.37);
      gCol*=1.+gMicro*gCrumb*(.80-.49*gTurf);
    }
    if(gNear>.0){
      vec2 gSandN = DOL_PHOTO(dolScreeN,gWalkUV,gWalkDX,gWalkDY).rg*2.-1.;
      gSandN = mat2(.896,-.444,.444,.896)*gSandN;
      vec2 gGrassN = DOL_PHOTO(dolTurfN,gMeadowUV,gMeadowDX,gMeadowDY).rg*2.-1.;
      // Flatten the compacted limestone and retain relief along its sides.
      gSandN*=1.-.61*gPacked+.26*gRim;
      gNorm.xz = mix(gSandN,gGrassN,gTurf)*gNear*.71;
      if(dolUltra>.5 && gMicro>.001){
        vec2 gMicroN=texture2D(dolScreeN,gM+vec2(.21,.43)).rg*2.-1.;
        gNorm.xz+=mat2(.818,-.575,.575,.818)*gMicroN*gMicro*gNear*(.40-.27*gTurf);
      }
      float gSand = texture2D(dolScree,gWalkUV*3.32+vec2(.21,.51)).g-.50;
      gCol*=1.+gNear*gPacked*gSand*.51;
      gCol *= (1.0+gNear*(gSand*.91-.04)*(.99-.61*gTurf));
    }
  }
  if(gWall>.001){
    // Limestone: tilt the bedding gently across the massif. Keep the long
    // strata and fracture field independent of the normal projection blend:
    // the same joint crosses a corner without stretching as the mesh changes.
    float gPlane=smoothstep(.245,.755,abs(gN.x)/(abs(gN.x)+abs(gN.z)+.001));
    // Attenuate side-on projections rather than smearing a crack along a spur.
    float gUpright=smoothstep(.12,.57,abs(dot(gN.xz,gCrossAxis)));
    float gAcrossBed=smoothstep(.12,.46,abs(dot(gN.xz,gAxis)));
    vec3 gSpur=dolOptics>1.10?gLensSpur:texture2D(dolNoise,gOutcrop*vec2(.000155,.000032)).rgb-.5;
    vec2 gBedding=vec2(dot(gGround,gCrossAxis),gBedY);
    float gBand=(texture2D(dolStrata,gBedding*vec2(.0068,.0083)+gBroad.gb*.11).g-.324)*gAcrossBed;
    // The long exposure is still visible across the valley. Fine white
    // inclusions and limestone relief resolve on approach or through optics.
    float gSlab=(DOL_PHOTO(dolStone,gOutcrop*vec2(.0058,.0027)+gSpur.gb*.084,gOutDX*vec2(.0058,.0027),gOutDY*vec2(.0058,.0027)).g-.482)*gUpright;
    vec2 gX=vec2(gP.z+gFine.g*4.7+gBroad.b*17.,gBedY)*vec2(.037,.028);
    vec2 gZ=vec2(gP.x+gFine.b*4.7+gBroad.r*17.,gBedY)*vec2(.034,.026);
    vec2 gZX=vec2(gPX.x,gBendDX.y)*vec2(.034,.026),gZY=vec2(gPY.x,gBendDY.y)*vec2(.034,.026);
    vec2 gXX=gBendDX*vec2(.037,.028),gXY=gBendDY*vec2(.037,.028);
    vec3 gFace=mix(DOL_PHOTO(dolStone,gZ,gZX,gZY).rgb,DOL_PHOTO(dolStone,gX,gXX,gXY).rgb,gPlane);
    float gHard=dot(gFace,vec3(.23,.56,.21))-.482;
    float gExpose=smoothstep(-.24,.26,gSpur.g+.42*gFine.b+.17*gBroad.x);
    // Vertical clefts split the shelves into uneven buttresses; break the
    // edges on the smaller joint network and filter out sub-pixel cracks.
    float gFault=gSpur.r+.34*gSpur.b+.11*gFine.g;
    vec2 gFaultD=dolOptics>1.10?gLensFaultD:vec2(dFdx(gFault),dFdy(gFault));
    float gBlur=min(.21,.5*(abs(gFaultD.x)+abs(gFaultD.y)));
    float gFissure=gFault+.107*gSlab+.046*gHard;
    float gCleft=(1.-smoothstep(.009,.076+gBlur,abs(gFissure)))
      *(.24+.76*gExpose)*(1.-smoothstep(.026,.17,gBlur))*gUpright;
    float gShelf=smoothstep(-.018,.127,gBand+.13*gSlab);
    float gShade=smoothstep(.035,.23,-gSlab-.62*gBand+.10*gSpur.r);
    float gQuartz=smoothstep(.065,.217,gHard+.46*gSlab);
    float gBleach=clamp(.52+.55*gBroad.b+.49*gSpur.b+.27*gFine.r+.29*gSlab,0.,1.);
    vec3 gCliff=mix(vec3(.147,.169,.208),vec3(.389,.372,.353),gBleach);
    gCliff+=vec3(.072,.024,-.024)*smoothstep(.12,.39,gBroad.x+.44*gFine.y+.28*gSlab);
    gCliff*=clamp(.926+1.35*gHard+1.07*gSlab+.81*gBand+.39*gSpur.g+
                  .11*gQuartz-.55*gCleft-.25*gShade,.16,1.94);
    vec2 gFaceNX=DOL_PHOTO(dolStoneN,gX,gXX,gXY).rg*2.-1.;
    vec2 gFaceNZ=DOL_PHOTO(dolStoneN,gZ,gZX,gZY).rg*2.-1.;
    vec3 gRidge=mix(vec3(gFaceNZ.x*sign(gN.z),gFaceNZ.y,0.),vec3(0.,gFaceNX.y,-gFaceNX.x*sign(gN.x)),gPlane);
    if(dolUltra>.5){
      vec2 gMx=mat2(.986,.169,-.169,.986)*gX*2.93+gFine.gb*.093;
      vec2 gMz=mat2(.972,-.235,.235,.972)*gZ*3.12-gFine.rg*.107;
      float gCliffDetail=1.-smoothstep(.13,.68,.108*length(abs(gPX)+abs(gPY)));
      if(gCliffDetail>.001){
        mat2 gMouseX=mat2(.986,.169,-.169,.986)*2.93,gMouseZ=mat2(.972,-.235,.235,.972)*3.12;
        vec3 gChip=mix(DOL_PHOTO(dolStone,gMz,gMouseZ*gZX,gMouseZ*gZY).rgb,
          DOL_PHOTO(dolStone,gMx,gMouseX*gXX,gMouseX*gXY).rgb,gPlane);
        vec2 gChipN=mix(DOL_PHOTO(dolStoneN,gMz,gMouseZ*gZX,gMouseZ*gZY).rg,
          DOL_PHOTO(dolStoneN,gMx,gMouseX*gXX,gMouseX*gXY).rg,gPlane)*2.-1.;
        gCliff*=1.+gCliffDetail*(gChip.g-.482)*.52;
        gRidge+=vec3(gChipN.x*gN.z,gChipN.y,-gChipN.x*gN.x)*gCliffDetail*.37;
      }
    }
    // Opposite lips of a cleft turn in opposite directions in the sunlight.
    vec3 gAcross=vec3(gN.z,0.,-gN.x);
    vec2 gDx=vec2(dot(gPX,gAcross),dot(gPY,gAcross));
    float gLip=clamp(72.*dot(gFaultD,gDx)/(.00001+dot(gDx,gDx)),-1.,1.);
    gRidge-=gAcross*(.58*gLip*gCleft*clamp(30.*gFissure,-1.,1.)+.43*gSpur.g+.26*gSlab);
    gRidge.y+=.165*(gShelf-.73*gShade);
    // Dislodge small pale chips into the scree without moving a path or
    // hardening the boundary where the ground-only material takes over.
    float gChipEdge=clamp(2.17*gSlab+1.29*gHard+.81*gSeed.r-.62*gFine.b+.46*gAlpine,-.96,.96);
    float gOutcropMix=gWall+gWall*(1.-gWall)*gChipEdge;
    vec3 gCut=gFacet*sign(dot(gN,gFacet));
    gN=normalize(mix(gN,gCut,(.151+.183*gExpose)*gOutcropMix));
    gNorm=mix(gNorm,gRidge*.86,gOutcropMix);
    gCol=mix(gCol,gCliff,gOutcropMix);
  }
  // Seasonal high shaded pockets. Avoid snow where the route was graded.
  float gSnow = smoothstep(2755.,3030.,gP.y+158.*gBroad.r+82.*gFine.x+29.*gSeed.y)
    *smoothstep(.58,.94,gN.y)*smoothstep(-.80,.28,gN.x-gN.z*.65);
  gCol=mix(gCol,vec3(.68,.73,.76),gSnow);
  // Continuous winter mantle. Gravity and exposure set the snowline,
  // never a binary test against the small, repeating ground-grain map.
  if(dolWinter>.0){
    // Aspect matters in shade: north is -Z, easterly lee slopes hold drifts.
    // Retention is governed by the interpolated DEM, not a changing LOD facet.
    vec3 wN=normalize(dolN);
    float wLee=.24*wN.x-.97*wN.z;
    float wCold=smoothstep(1440.,2500.,gP.y);
    float wBase=smoothstep(1190.,1700.,gP.y+118.*wLee+72.*gBroad.r);
    // 3 x 16 m wind-sculpted flutes on a longer 11 x 40 m drift pattern.
    // Their amplitude can fray a melting edge but cannot punch holes in flats.
    vec2 wUv=gRunnelUV*vec2(.00128,.000245)+gFine.xz*.0036;
    vec3 wRipple=texture2D(dolNoise,wUv).rgb-.5;
    float wDrift=.048*(gErode-.5)+.032*gBroad.g+.025*gFine.r+.018*wRipple.b;
    float wLoad=wN.y-.842+.146*wCold+.078*wLee+wDrift;
    float wAA=min(.068,.53*fwidth(wLoad));
    float wHold=smoothstep(-.066-wAA,.066+wAA,wLoad);
    // Keep rock walls visible even at elevation; a light rim settles on
    // projecting horizontal bedding, not the entire vertical cliff.
    float wCap=smoothstep(.37,.66,wN.y);
    float wShelf=smoothstep(.07,.28,gNorm.y)*gWall*wCap*.41;
    // dolBed.z is a local bank mask, valid at both lakes' own elevations.
    float wDry=1.-smoothstep(.23,.91,dolBed.z);
    float wCatch=wBase*wDry;
    float wCover=max(wHold*wCap,wShelf)*wCatch;
    float wMelt=(1.-wCover)*smoothstep(-.18,.00,wLoad)*wCap*wBase;
    float wLuma=dot(gCol,vec3(.26,.63,.11));
    vec3 wStraw=mix(vec3(.99,.73,.56),vec3(1.32,.90,.47),.5+gFine.b);
    vec3 wEarth=mix(gCol*vec3(1.055,1.012,.987),
      wStraw*wLuma,clamp(1.12*gTurf*(1.-gWall),0.,1.));
    wEarth*=1.-.31*wMelt;
    // The trodden centre is denser, darker and slightly granular. The rims
    // retain their powder so footprints remain legible on and off the trail.
    float wPress=smoothstep(.35,.84,gWalk+.052*gSeed.y);
    float wRim=gTrail*(1.-wPress);
    float wGrain=clamp(wLuma-.25,-.2,.31);
    vec3 wCrystals=texture2D(dolNoise,gM*.236+vec2(.08,.41)).rgb-.5;
    vec3 wPowder=vec3(.766,.813,.875)*
      (1.+.082*wRipple.b+.054*gFine.g+.066*(gErode-.5)+.084*wCrystals.b*gNear+.08*wRim);
    vec3 wPacked=vec3(.384,.419,.451)*(1.+.51*wGrain+.093*gSeed.z+.18*wCrystals.b*gNear);
    wPowder=mix(wPowder,mix(wPacked,gCol,.113),wPress);
    gCol=mix(gCol,mix(wEarth,wPowder,wCover),dolWinter);
    // World-locked microfacets perturb the actual lighting normal. Texture
    // mipmaps filter the crystals at grazing angles and in lake reflections.
    vec3 wNormal=gNorm*(.115+.29*wPress);
    wNormal.xz+=mat2(.87,.34,-.34,.87)*
      (wRipple.rg*vec2(.037,.011)+wCrystals.rg*gNear*(.083+.033*wPress));
    gNorm=mix(gNorm,wNormal,dolWinter*wCover);
  }
  // Sub-grid sole relief: the metre-scale DEM is not retessellated. These
  // compact, oriented hollows alter the lit normal and the compressed surface
  // together. A cheap spatial gate skips the work outside recent steps.
  if(dolBootCount>0&&gDist<15.&&gGround.x>=dolBootBounds.x&&gGround.x<=dolBootBounds.z&&
      gGround.y>=dolBootBounds.y&&gGround.y<=dolBootBounds.w){
    float aa=min(.39,.10+gOblique*3.25);
    vec2 pressGrad=vec2(0.);
    float pressBase=0.,pressLip=0.,pressSnow=0.;
    for(int j=0;j<DOL_BOOT_SLOTS;j++){
      if(j>=dolBootCount)break;
      vec4 b=dolBootPosition[j],p=dolBootProfile[j];
      vec2 d=gGround-b.xy;
      if(dot(d,d)>.082)continue;
      float age=max(0.,dolBootClock-p.x);
      if(age>=p.z)continue;
      float load=(.28+.72*smoothstep(.005,.14,age))*
        (1.-.30*smoothstep(.38,2.1,age))*(1.-smoothstep(p.z*.50,p.z,age));
      vec2 right=b.zw,forward=vec2(right.y,-right.x);
      vec2 uv=vec2(dot(right,d),dot(forward,d));
      vec2 toe=(uv-vec2(p.w*.013,.115))/vec2(.096,.136);
      vec2 heel=(uv+vec2(p.w*.009,.053))/vec2(.071,.100);
      float a=dot(toe,toe),h=dot(heel,heel);
      float shape=min(a,h);
      float edge=1.-smoothstep(.72-aa,1.24+aa,shape);
      float rim=smoothstep(.69-aa,1.10,shape)*(1.-smoothstep(1.10,1.54+aa,shape));
      vec2 grad=a<h?toe/vec2(.096,.136):heel/vec2(.071,.100);
      float trench=1.-smoothstep(.23,.95,shape);
      // Orient the inward-facing rim and soften it as its width becomes
      // subpixel. Most terrain never enters this material branch.
      float pressure=p.y*load;
      pressGrad-=2.15*pressure*(right*grad.x+forward*grad.y)*(edge-trench)*(1.-aa)*(1.-aa);
      pressBase=max(pressBase,edge*pressure);
      pressLip=max(pressLip,rim*pressure);
      pressSnow=max(pressSnow,edge*pressure*smoothstep(.030,.039,p.y));
    }
    float softGround=1.-smoothstep(.32,.70,gWall);
    gNorm.xz+=pressGrad*softGround;
    gCol*=1.-clamp(pressBase*(5.2+.7*dolWinter)+pressLip*2.2,0.,.34)*softGround;
    gCol+=vec3(.32,.31,.28)*pressLip*(.92+3.15*dolWinter)*softGround;
    gCol=mix(gCol,gCol*vec3(.81,.91,1.04),clamp(pressSnow*8.*dolWinter*softGround,0.,.31));
  }
  diffuseColor.rgb = max(vec3(.005),gCol*dolBed.x);
`;
const terrainNormal=`
  vec3 gDeflect = gNorm - dot(gN,gNorm)*gN;
  normal = normalize(mat3(viewMatrix)*(gN+gDeflect));
`;

// Paint a narrow trail on the existing ground (including its winter response)
// rather than overlay floating geometry or modify the Copernicus height pack.
function paintApproach(T,points){
  const cell=.47,margin=4.2;
  let loX=Infinity,loZ=Infinity,hiX=-Infinity,hiZ=-Infinity;
  for(const [x,z] of points){loX=Math.min(loX,x);hiX=Math.max(hiX,x);loZ=Math.min(loZ,z);hiZ=Math.max(hiZ,z);}
  loX-=margin;loZ-=margin;hiX+=margin;hiZ+=margin;
  const nx=Math.ceil((hiX-loX)/cell),nz=Math.ceil((hiZ-loZ)/cell),img=new Uint8Array(nx*nz),fringe=2.01;
  let s=0;
  for(let i=1;i<points.length;i++){
    const [ax,az]=points[i-1],[bx,bz]=points[i],dx=bx-ax,dz=bz-az;
    const dd=dx*dx+dz*dz,seg=Math.sqrt(dd);
    if(dd<1e-8)continue;
    const x0=clamp(Math.floor((Math.min(ax,bx)-loX-fringe)/cell),0,nx-1);
    const x1=clamp(Math.ceil((Math.max(ax,bx)-loX+fringe)/cell),0,nx-1);
    const z0=clamp(Math.floor((Math.min(az,bz)-loZ-fringe)/cell),0,nz-1);
    const z1=clamp(Math.ceil((Math.max(az,bz)-loZ+fringe)/cell),0,nz-1);
    for(let j=z0;j<=z1;j++)for(let k=x0;k<=x1;k++){
      const dx0=loX+cell*(k+.5)-ax,dz0=loZ+cell*(j+.5)-az;
      const q=clamp((dx0*dx+dz0*dz)/dd,0,1),u=s+seg*q;
      const r=Math.hypot(dx0-q*dx,dz0-q*dz);
      const inner=.678+.13*Math.sin(u*.097)+.088*Math.sin(.442*u);
      const outer=1.51+.178*Math.sin(u*.07+.8)+.08*Math.sin(.53*u+.5);
      const b=clamp((r-inner)/(outer-inner),0,1);
      img[j*nx+k]=Math.max(img[j*nx+k],Math.round(255*(1-b*b*(3-2*b))));
    }
    s+=seg;
  }
  const map=new T.DataTexture(img,nx,nz,T.RedFormat);
  map.name='Limides · compacted dolomite footpath';map.colorSpace=T.NoColorSpace;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
  return {map,rect:new T.Vector4(loX,loZ,1/(nx*cell),1/(nz*cell))};
}

async function makeMaterial(T,winter,snowNoise,region,bootPressure){
  const m=new T.MeshLambertMaterial({color:0xc5baa5});
  if(typeof document==='undefined')return m;
  const names=['meadow','turf-n','scree','scree-n','dolostone','dolostone-n','strata','alpine'];
  const keys=['dolMeadow','dolTurfN','dolScree','dolScreeN','dolStone','dolStoneN','dolStrata','dolAlpine'];
  const textures={dolUltra:{value:0},dolOptics:{value:1}},loader=new T.TextureLoader();
  const list=await Promise.all(names.map(async (name,i)=>{
    const url=new URL('./terrain-data-'+name+'.webp',import.meta.url);
    const tex=await loader.loadAsync(url.href);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.colorSpace=T.NoColorSpace;
    tex.anisotropy=i===0||i===2?8:4;
    tex.minFilter=T.LinearMipmapLinearFilter;
    tex.magFilter=T.LinearFilter;
    return tex;
  }));
  for(let i=0;i<keys.length;i++)textures[keys[i]]={value:list[i]};
  let state=0x2192dfc1;
  const noise=new Uint8Array(256*256*4);
  for(let k=0;k<noise.length;k++)noise[k]=(state=(Math.imul(state,1664525)+1013904223)>>>0)>>>24;
  const grain=new T.DataTexture(noise,256,256,T.RGBAFormat);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter;
  grain.generateMipmaps=true;grain.needsUpdate=true;
  snowNoise.value=grain;
  textures.dolNoise=snowNoise; textures.dolWinter=winter;
  const approach=region?.id==='limides'&&region.approach?.length>1?paintApproach(T,region.approach):null;
  if(approach){
    textures.dolApproachMask={value:approach.map};textures.dolApproachRect={value:approach.rect};
  }
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,textures,bootPressure);
    s.vertexShader='attribute vec3 bedrock; varying vec3 dolPos; varying vec3 dolN; varying vec3 dolBed;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n dolPos=position; dolN=normal; dolBed=bedrock;');
    s.fragmentShader=(approach?'#define DOL_APPROACH 1\n':'')+terrainUniforms+terrainLensFiltering+s.fragmentShader
      .replace('#include <color_fragment>',terrainShade)
      .replace('#include <normal_fragment_maps>',terrainNormal);
  };
  m.customProgramCacheKey=()=> 'boot-relief8:' + 'eco8-dense-meadow'+(approach?':limides-approach':'');
  m.userData.optical=power=>{textures.dolOptics.value=power;};
  m.userData.ultra=(mode,cap)=>{
    textures.dolUltra.value=mode==='ultra'?1:0;
    for(let i=0;i<list.length;i++){
      const tex=list[i],samples=mode==='ultra'?cap:mode==='low'?2:i===0||i===2?8:4;
      if(tex.anisotropy!==samples){tex.anisotropy=samples;tex.needsUpdate=true;}
    }
  };
  m.addEventListener('dispose',()=>{for(const t of list)t.dispose();grain.dispose();approach?.map.dispose();});
  return m;
}
// All resolution levels retain the *entire* outer row of every tile. A fan
// stitches the lower-density interior to the same edge vertices, avoiding
// cracks and eliminating the need for skirts. No CPU vertex uploads in motion.
function topology(step){
  const t=[];
  for(let z=0;z<N;z+=step)for(let x=0;x<N;x+=step){
    const a=z*V+x,b=a+V*step,c=a+step,d=b+step;
    if(step===1|| (x>0&&z>0&&x+step<N&&z+step<N)){
      t.push(a,b,c,c,b,d);continue;
    }
    const mid=a+((V+1)*step>>1);
    const edge=(lo,hi,stride,outer)=>{
      if(!outer){t.push(mid,lo,hi);return;}
      for(let i=lo;i!==hi;i+=stride)t.push(mid,i,i+stride);
    };
    edge(a,b,V,x===0);
    edge(b,d,1,z+step===N);
    edge(d,c,-V,x+step===N);
    edge(c,a,-1,z===0);
  }
  return Uint16Array.from(t);
}
const swardTriangleCache=[];
function swardTriangles(n){
  if(swardTriangleCache[n])return swardTriangleCache[n];
  const table=Array.from({length:256},()=>[]);
  const ids=topology(1<<n);
  for(let i=0;i<ids.length;i+=3){
    const ia=ids[i],ib=ids[i+1],ic=ids[i+2];
    const a=ia%V,b=ib%V,c=ic%V,d=ia/V|0,e=ib/V|0,f=ic/V|0;
    const det=(a-c)*(e-f)-(b-c)*(d-f);
    if(!det)continue;
    for(let z=Math.min(d,e,f);z<Math.max(d,e,f);z++)
    for(let x=Math.min(a,b,c);x<Math.max(a,b,c);x++){
      table[z*16+x].push(ia,ib,ic,c,f,(e-f)/det,(c-b)/det,(f-d)/det,(a-c)/det);
    }
  }
  return swardTriangleCache[n]=table;
}
function adaptiveDetail(T,world,batches,patch,material){
  const levels=[1,2,4,8].map(topology);
  let oldX=Infinity,oldZ=Infinity,low=false,ultra=false;
  const stats=world.stats={triangles:0};
  function update(x,z,force=false){
    // Check distance every few paces, not every draw. Both the central walking
    // surface and the 30 m around the narrow shoreline retain full precision.
    if(!force&&(x-oldX)**2+(z-oldZ)**2<24*24)return;
    oldX=x;oldZ=z;
    let rendered=0;
    for(const batch of batches){
      const {p,end,geo,lods}=batch;
      let changed=false;
      for(let k=p;k<end;k++){
        const w=patch[4*k+2],step=w/16;
        const cx=patch[4*k]+w*.5,cz=patch[4*k+1]+w*.5;
        const r=Math.max(0,Math.abs(cx-x)-w*.5)**2+Math.max(0,Math.abs(cz-z)-w*.5)**2;
        const d=Math.sqrt(r);
        const visible=Math.max(0,d-(low?83:ultra?330:188))/step;
        let q=low?(visible<31?0:visible<95?1:visible<320?2:3)
          :ultra?(visible<191?0:visible<551?1:visible<980?2:3):(visible<120?0:visible<395?1:visible<750?2:3);
        if(!world.region&&Math.abs(cx-38)<706 && Math.abs(cz-465)<295)q=Math.min(q,low?2:0);
        if(!world.region&&Math.abs(cx+2646)<119&&Math.abs(cz-3115)<185&&d<580)q=Math.min(q,d<220?0:1);
        const lakeView=world.region?.start;
        if(lakeView&&Math.hypot(cx-lakeView.x,cz-lakeView.z)<115)q=Math.min(q,1);
        if(opticActive)q=Math.min(q,opticLods[k]);
        if(lods[k-p]!==q){lods[k-p]=q;changed=true;}
      }
      if(changed){
        let at=0;
        const out=geo.index.array;
        for(let k=p;k<end;k++){
          const order=levels[lods[k-p]],base=(k-p)*P;
          for(let i=0;i<order.length;i++)out[at++]=base+order[i];
        }
        geo.setDrawRange(0,at);
        geo.index.clearUpdateRanges();
        geo.index.addUpdateRange(0,at);
        geo.index.needsUpdate=true;
      }
      rendered+=geo.drawRange.count/3;
    }
    stats.triangles=rendered;
  }
  // Optics retain the source DEM facets in a buffered wedge around the
  // viewed ridge. Unlike changing global distance, a turn cannot rebuild
  // unrelated triangles, and putting the scope away restores the same LOD.
  const opticLods=new Uint8Array(world.meshData.count).fill(3);
  let opticActive=false, optic, viewTier=0, viewFov=0, viewAspect=0;
  world.updateOptics=(camera,power=1)=>{
    if(!camera?.isPerspectiveCamera||!Number.isFinite(power)||power<=1.20){
      if(opticActive){
        opticActive=false;opticLods.fill(3);update(oldX,oldZ,true);
        material.userData.optical?.(1);
      }
      return;
    }
    material.userData.optical?.(power);
    if(!optic){
      const {heights}=world.meshData;
      const mirrorY=world.region?.height??1866;
      const boxes=Array.from({length:opticLods.length},(_,k)=>{
        let lo=Infinity,hi=-Infinity;
        for(let n=k*P;n<(k+1)*P;n++){const y=heights[n];lo=Math.min(lo,y);hi=Math.max(hi,y);}
        const [x,z,w]=patch.subarray(k*4,k*4+3);
        const box=new T.Box3(new T.Vector3(x,lo,z),new T.Vector3(x+w,hi,z+w)).expandByScalar(4.1);
        const mirror=box.clone(),plane=2*(mirrorY+.055);
        mirror.min.y=plane-box.max.y;mirror.max.y=plane-box.min.y;
        return {box,mirror};
      });
      optic={boxes,near:new T.Frustum(),hold:new T.Frustum(),proj:new T.Matrix4(),vp:new T.Matrix4(),
        pos:new T.Vector3(),turn:new T.Quaternion(),mirrorY,
        center:world.region?.center??{x:-2648,z:3118}};
    }
    const {boxes,near,hold,proj,vp,pos,turn,mirrorY,center}=optic;
    const tier=power>=15.5?20:power>=10.5?14:power>=7?10:power>=4.5?6:4;
    if(opticActive&&tier===viewTier&&Math.abs(camera.fov-viewFov)<.60&&Math.abs(camera.aspect-viewAspect)<.015&&
       pos.distanceToSquared(camera.position)<3.6**2&&Math.abs(turn.dot(camera.quaternion))>.99990)return;
    camera.updateMatrixWorld();
    pos.copy(camera.position);turn.copy(camera.quaternion);
    const x=pos.x,y=pos.y,z=pos.z;
    const preserve=opticActive&&tier>=viewTier&&Number.isFinite(viewFov);
    const reflected=!low&&y>mirrorY+.05&&Math.hypot(x-center.x,z-center.z)<1604;
    function fill(frustum,pad){
      proj.copy(camera.projectionMatrix);
      const e=proj.elements;
      e[0]=1/Math.tan(Math.min(1.54,Math.atan(1/e[0])+pad));
      e[5]=1/Math.tan(Math.min(1.54,Math.atan(1/e[5])+pad));
      frustum.setFromProjectionMatrix(vp.multiplyMatrices(proj,camera.matrixWorldInverse));
    }
    fill(near,.056);fill(hold,.103);
    const threshold=low?101:ultra?240:176;
    let dirty=false;
    for(let k=0;k<boxes.length;k++){
      const {box,mirror}=boxes[k];
      let next=3;
      if(near.intersectsBox(box)||(reflected&&near.intersectsBox(mirror))){
        const edge=patch[k*4+2];
        const mx=patch[k*4]+edge*.5,mz=patch[k*4+1]+edge*.5;
        const h=Math.hypot(Math.max(0,Math.abs(x-mx)-edge*.5),Math.max(0,Math.abs(z-mz)-edge*.5),
          Math.max(0,box.min.y-y,y-box.max.y));
        const p=(h+42)/(patch[k*4+3]*tier);
        next=p<threshold?0:p<threshold*2.45?1:p<threshold*5.6?2:3;
      }
      // Brief turns near the edge of the lens should not alternate between
      // levels. The hold cone is larger than both the lens and update deadband.
      if(preserve&&opticLods[k]<next&&
         (hold.intersectsBox(box)||(reflected&&hold.intersectsBox(mirror))))next=opticLods[k];
      if(opticLods[k]!==next){opticLods[k]=next;dirty=true;}
    }
    viewTier=tier;viewFov=camera.fov;viewAspect=camera.aspect;opticActive=true;
    if(dirty)update(oldX,oldZ,true);
  };
  world.setQuality=(q,cap=16)=>{
    const next=q==='low'||q==='lite', nextUltra=q==='ultra';
    if(next!==low||nextUltra!==ultra){
      low=next;ultra=nextUltra;viewFov=Infinity;material.userData.ultra?.(ultra?'ultra':low?'low':'high',Math.max(1,Number(cap)||16));
      update(oldX,oldZ,true);
    }
  };
  world.update=update;
  update(world.start.x,world.start.z,true);
}
function buildMesh(T,world,material){
  const {count,patch,heights,data}=world.meshData;
  const extent=world.region?.rect||[-2826,2900,-2466,3330],waterY=world.region?.height??1866;
  const group=new T.Group();group.name='Dolomiti · Tre Cime';
  const cell=p=>{
    const w=Math.max(512,patch[p*4+2]);
    return w*4096+(Math.floor(patch[p*4]/w)+32)*64+(Math.floor(patch[p*4+1]/w)+32);
  };
  const batches=[];
  for(let p=0;p<count;){
    const key=cell(p);
    let end=p+1;
    while(end<count && cell(end)===key && end-p<220)end++;
    const size=(end-p)*P;
    const pos=new Float32Array(size*3), normals=new Int16Array(size*3), fields=new Uint8Array(size*3);
    const idx=new Uint16Array((end-p)*N*N*6);
    for(let m=p;m<end;m++){
      const x=patch[m*4],z=patch[m*4+1],step=patch[m*4+3],base=(m-p)*P;
      for(let j=0;j<V;j++)for(let i=0;i<V;i++){
        const k=j*V+i,at=m*P+k,o=(base+k)*3,y=heights[at];
        pos[o]=x+i*step;pos[o+1]=y;pos[o+2]=z+j*step;
        const nx=data[4*at]-127,nz=data[4*at+1]-127,ny=Math.max(0,127-Math.abs(nx)-Math.abs(nz)),s=32767/Math.sqrt(nx*nx+ny*ny+nz*nz);
        normals[o]=nx*s;normals[o+1]=ny*s;normals[o+2]=nz*s;
        fields[o]=world.region?Math.round(252-.23*data[4*at+2]):data[4*at+2];fields[o+1]=data[4*at+3];
        fields[o+2]=(Math.abs(pos[o]+2646)<100&&Math.abs(pos[o+2]-3115)<165)
          ?255*clamp((lakeY+.82-y)/.82,0,1):0;
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(pos,3));
    geo.setAttribute('normal',new T.BufferAttribute(normals,3,true));
    geo.setAttribute('bedrock',new T.BufferAttribute(fields,3,true));
    geo.setIndex(new T.BufferAttribute(idx,1).setUsage(T.DynamicDrawUsage));
    batches.push({p,end,geo,lods:new Uint8Array(end-p).fill(255)});
    geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,material);
    mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;mesh.name='Alpine bedrock · '+key;
    group.add(mesh);p=end;
  }
  adaptiveDetail(T,world,batches,patch,material);
  return group;
}
// Terrain batches are static and contain no vertex displacement. Clip
// their boxes in addition to Three's sphere test: a long hillside can
// have a sphere inside the view even when the entire ground is outside.
function installPatchCulling(T,scene,group){
  const patches=group.children.map(mesh=>{
    mesh.geometry.computeBoundingBox();
    const local=mesh.geometry.boundingBox.clone().expandByScalar(.25);
    return {mesh,local,box:local.clone(),matrix:new T.Matrix4()};
  });
  const projection=new T.Matrix4(),frustum=new T.Frustum(),stack=[];
  const before=scene.onBeforeRender,after=scene.onAfterRender;
  let depth=0;
  scene.onBeforeRender=function(renderer,context,camera,target){
    before.call(this,renderer,context,camera,target);
    const level=depth++,saved=stack[level]??(stack[level]=new Uint8Array(patches.length));
    const source=stack[0];
    const valid=!!camera&&!camera.isArrayCamera&&
       projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements.every(Number.isFinite);
    if(valid)frustum.setFromProjectionMatrix(projection,renderer.coordinateSystem,camera.reversedDepth);
    for(let i=0;i<patches.length;i++){
      const entry=patches[i],mesh=entry.mesh;
      saved[i]=mesh.visible;
      // A planar reflection re-enters scene.render() via its actual oblique
      // camera. Use the original visibility rather than the main pass mask.
      if(!source[i]){mesh.visible=false;continue;}
      if(!valid||mesh.castShadow||!mesh.frustumCulled||mesh.children.length){mesh.visible=true;continue;}
      if(!entry.matrix.equals(mesh.matrixWorld)){
        entry.matrix.copy(mesh.matrixWorld);
        entry.box.copy(entry.local).applyMatrix4(entry.matrix);
      }
      mesh.visible=frustum.intersectsBox(entry.box);
    }
  };
  scene.onAfterRender=function(renderer,context,camera){
    if(depth>0){
      const saved=stack[--depth];
      for(let i=0;i<patches.length;i++)patches[i].mesh.visible=!!saved[i];
    }
    after.call(this,renderer,context,camera);
  };
}

export async function createTerrain(THREE,scene,region){
  const url=new URL('./terrain-data.bin',import.meta.url);
  const winter={value:0},snowNoise={value:null};
  const bootPressure=THREE&&scene?{
    dolBootClock:{value:0},dolBootCount:{value:0},dolBootBounds:{value:new THREE.Vector4()},
    dolBootPosition:{value:new Float32Array(12*4)},dolBootProfile:{value:new Float32Array(12*4)}
  }:null;
  const material=THREE&&scene?makeMaterial(THREE,winter,snowNoise,region,bootPressure):null;
  let buffer;
  if(region?.files){
    const files=region.files.map(name=>new URL('./'+name,import.meta.url));
    let parts;
    if(url.protocol==='file:'&&typeof process!=='undefined'&&process.versions?.node){
      const read=(await import('node:fs/promises')).readFile;
      parts=await Promise.all(files.map(path=>read(path)));
    }else parts=await Promise.all(files.map(async path=>{
      const res=await fetch(path);
      if(!res.ok)throw Error('Не загрузились высоты Лимидеса: '+res.status);
      return res.arrayBuffer();
    }));
    const inflated=new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'));
    buffer=await new Response(inflated).arrayBuffer();
  }else if(url.protocol==='file:' && typeof process!=='undefined' && process.versions?.node){
    const bytes=await (await import('node:fs/promises')).readFile(url);
    buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
  }else{
    const res=await fetch(url);
    if(!res.ok)throw new Error('Карта высот не загрузилась: '+res.status);
    buffer=await res.arrayBuffer();
  }
  const world=decodeTerrain(buffer,region);
  world.winter=winter;world.snowNoise=snowNoise;world.bootPressure=bootPressure;
  world.setWinter=active=>{winter.value=active?1:0;};
  if(THREE && scene){world.group=buildMesh(THREE,world,await material);scene.add(world.group);installPatchCulling(THREE,scene,world.group);}
  return world;
}
