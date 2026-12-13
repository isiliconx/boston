// Viewport CSS dimensions stay fixed. Interactive frames respect adaptive
// resolution; shutter frames use the full budget for the selected quality.
// The same limits apply to a 4K display, a narrow phone and HiDPI screens.
export function drawingSize(cssWidth,cssHeight,density,quality,resolution=1,shutter=false){
 const w=Math.max(1,cssWidth),h=Math.max(1,cssHeight);
 const cap=quality==='high'?3300000:quality==='low'?790000:1900000;
 const limit=quality==='high'?1.85:quality==='low'?1:1.36;
 const adaptive=Math.min(density,limit)*resolution;
 const r=Math.min(shutter?limit:adaptive,Math.sqrt(cap/(w*h)));
 return {w,h,r,width:Math.max(1,Math.floor(w*r)),height:Math.max(1,Math.floor(h*r))};
}
