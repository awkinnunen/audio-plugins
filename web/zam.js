// Adapt the MOD crossover strip to the actual browser panel width.
const rail=$('.za-rail')
const ticks=[...rail.querySelectorAll('small')]
const handles=rail.querySelectorAll('.za-handle')
handles.forEach(handle=>handle.setAttribute('aria-orientation','horizontal'))
// Keep the MOD port placeholders, but expose only one slider per crossover.
surface.querySelectorAll('.za-fallback').forEach(el=>{el.hidden=true;el.inert=true})
function fitScale(){
  if(!rail.clientWidth)return
  data.updateCross()
  // Keep the factory marks and end stops. Trim secondary labels on narrow screens.
  const occupied=[]
  for(const i of [0,11,3,7,5,1,9,2,4,6,8,10]){
    const tick=ticks[i]
    tick.hidden=false
    const box=tick.getBoundingClientRect()
    tick.hidden=occupied.some(r=>r.left<box.right+6&&box.left<r.right+6)
    if(!tick.hidden)occupied.push(box)
  }
}
new ResizeObserver(fitScale).observe(rail)
fitScale()
