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
