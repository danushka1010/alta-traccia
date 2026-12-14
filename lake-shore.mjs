// Lakeshore geometry from OpenStreetMap relation 3173990 (© contributors, ODbL).
export const outer=[[-2632.61,2987.97],[-2647.25,3014.81],[-2654.35,3023.54],[-2699.6,3087.47],[-2710.46,3108.79],[-2713.97,3118.65],[-2708.05,3151.39],[-2705.19,3183.75],[-2705.42,3216.25],[-2704.5,3239.74],[-2689.53,3246.99],[-2676.18,3246.31],[-2661.63,3239.53],[-2650.63,3223.63],[-2630.68,3155.55],[-2619.23,3120.53],[-2605.39,3083.63],[-2580.77,3042.05],[-2578.39,3011.5],[-2591.23,2998.05],[-2606.74,2985.77]];
export const inner=[[-2623.02,3045.48],[-2619.41,3040.02],[-2616.57,3041.65],[-2608.04,3036.95],[-2602.68,3024.5],[-2599.94,3023.96],[-2593.7,3029.09],[-2590.97,3034.88],[-2591.3,3043.4],[-2592.72,3044.49],[-2592.17,3046.79],[-2595.24,3049.73],[-2594.25,3050.93],[-2599.39,3057.7],[-2603.23,3060.0],[-2606.18,3068.63],[-2609.35,3062.95],[-2620.51,3056.5],[-2624.34,3052.36],[-2620.61,3049.84]];
export const lakeY=1866;
export function inRing(x,z,ring){
 let c=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[i],[d,e]=ring[j];
  if((b>z)!==(e>z)&&x<(d-a)*(z-b)/(e-b)+a)c=!c;
 }return c;
}
export function inLake(x,z){
 if(x<-2780||x>-2490||z<2940||z>3290)return false;
 return inRing(x,z,outer)&&!inRing(x,z,inner);
}
export function lakeDistance(x,z){
 if(x<-2840||x>-2430||z<2880||z>3350)return 1000;
 let best=1e6;
 for(const ring of [outer,inner])for(let i=0,j=ring.length-1;i<ring.length;j=i++){
   const [a,b]=ring[j],[c,d]=ring[i],vx=c-a,vz=d-b;
   const t=Math.max(0,Math.min(1,((x-a)*vx+(z-b)*vz)/(vx*vx+vz*vz||1)));
   best=Math.min(best,(x-a-vx*t)**2+(z-b-vz*t)**2);
 }
 return Math.sqrt(best)*(inLake(x,z)?-1:1);
}
