const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
export const toyStart={x:307,y:322};
export const returnSpot={x:240,y:305};

// Keep throws inside the playable rug and clear of the bowl and party table.
export function landingPoint(pt){
  const x=clamp(Number.isFinite(pt?.x)?pt.x:toyStart.x,153,328),
    y=clamp(Number.isFinite(pt?.y)?pt.y:toyStart.y,257,358);
  if(Math.abs(x-174)<24&&Math.abs(y-321)<19)return {x,y:y<321?301:341};
  return {x,y};
}
export function ballFlight(start,end){
  const span=Math.hypot(end.x-start.x,end.y-start.y);
  return {start,end,duration:.36+Math.min(.38,span/450),height:15+Math.min(32,span*.22)};
}
// Same trajectory for aiming, the first arc and two progressively smaller hops.
export function ballAt(flight,fraction){
  const {start,end,height}=flight;
  const u=clamp(fraction,0,1);
  const a=u<.65?u/.65:u<.88?(u-.65)/.23:(u-.88)/.12;
  const h=height*(u<.65?1:u<.88?.27:.08);
  const f=u*(1.55-.55*u);
  return {x:start.x+(end.x-start.x)*f,y:start.y+(end.y-start.y)*f,lift:Math.max(0,4*h*a*(1-a))};
}
