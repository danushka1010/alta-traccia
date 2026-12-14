export const MIN_SCOPE=4, MAX_SCOPE=20;

// Terrain-only range estimate for the hiking binoculars. No object hit claims.
export function estimateTerrainDistance(origin,direction,ground,maxDistance=10000){
  if(!origin||!direction||typeof ground!=='function')return null;
  const {x,y,z}=origin,d=direction;
  if(![x,y,z,d.x,d.y,d.z,maxDistance].every(Number.isFinite)||maxDistance<1)return null;
  const metric=Math.hypot(d.x,d.y,d.z);
  if(metric<1e-9)return null;
  const nx=d.x/metric,ny=d.y/metric,nz=d.z/metric;
  let last=0;
  const clearance=t=>{
    const h=ground(x+nx*t,z+nz*t);
    return Number.isFinite(h)?y+ny*t-h:Infinity;
  };
  for(let t=.65;t<=maxDistance;t=Math.min(maxDistance,t+Math.max(.65, Math.min(28,t*.037)))){
    if(clearance(t)<0){
      let lo=last,hi=t;
      for(let j=0;j<9;j++){const mid=(lo+hi)*.5;if(clearance(mid)<0)hi=mid;else lo=mid;}
      return (hi+lo)*.5;
    }
    last=t;if(t===maxDistance)break;
  }
  return null;
}

// A single even-odd fill leaves actual empty pixels inside the lenses.
// The path is bounded to the CSS viewport, avoiding oversized SVG mask rasters.
export function binocularFrame(width,height){
  const w=Math.max(1,Number(width)||1),h=Math.max(1,Number(height)||1);
  const x=w*.5,y=h*.5,r=Math.min(w*.265,h*.402);
  const halfSpan=r*.588,vertical=Math.sqrt(r*r-halfSpan*halfSpan);
  const top=y-vertical,bottom=y+vertical;
  const k=n=>String(Math.round(n*1000)/1000);
  const outline='M'+k(x)+' '+k(top)+' A'+k(r)+' '+k(r)+' 0 1 0 '+k(x)+' '+k(bottom)+
    ' A'+k(r)+' '+k(r)+' 0 1 0 '+k(x)+' '+k(top)+'Z';
  const plate='M0 0H'+k(w)+'V'+k(h)+'H0Z '+outline;
  return {width:w,height:h,x,y,r,outline,plate};
}
