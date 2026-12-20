// SPDX-License-Identifier: GPL-3.0-only
function(event,host){
  const {data,icon}=event
  if(event.type==='change'){
    data.draw[event.symbol]?.(event.value)
    return
  }
  const draw=data.draw={}
  const [toggle]=icon.find('.sf-footswitch')
  const led=toggle.querySelector('.sf-led')
  draw[':bypass']=off=>{
    led.classList.toggle('on',!off)
    led.classList.toggle('off',!!off)
    toggle.setAttribute('aria-pressed',String(!off))
    toggle.title=off?'Enable reverb':'Bypass reverb'
  }
  for(const knob of icon.find('.sf-dial')){
    const key=knob.getAttribute('mod-port-symbol')
    const {min,max}=cfg.ports.find(p=>p.key===key)
    const ring=knob.parentElement, label=ring.nextElementSibling
    const percent=['Mix','PitchMix','ModDepth','ModSource'].includes(key)
    const hz=key.startsWith('Freq')
    const unit=hz||key==='LFOSpeed'?' Hz':key==='PitchShift'?' st':key==='Mode'?'':' s'
    const step=percent ? .01 : key==='FreqHigh' ? 100 : hz ? 10 : .1
    let value,drag
    knob.tabIndex=0
    knob.setAttribute('role','slider')
    knob.setAttribute('aria-label',knob.title)
    knob.setAttribute('aria-orientation','vertical')
    knob.setAttribute('aria-valuemin',min)
    knob.setAttribute('aria-valuemax',max)
    draw[key]=v=>{
      value=v
      const angle=270*(v-min)/(max-min)
      ring.style.setProperty('--angle',angle+'deg')
      const sign=v>0&&(key==='PitchShift'||key==='Mode')?'+':''
      const text=percent?+(v*100).toFixed(1)+'%':sign+v.toFixed(hz?0:2)+unit
      label.textContent=text
      knob.setAttribute('aria-valuenow',v)
      knob.setAttribute('aria-valuetext',text)
    }
    function set(n){
      const v=Math.max(min,Math.min(max,+n.toFixed(hz?0:percent?3:2)))
      if(v===value)return
      draw[key](v)
      host.set_port_value(key,v)
    }
    ring.onpointerdown=e=>{
      if(e.button!==0||drag)return
      e.preventDefault()
      knob.focus({preventScroll:true})
      if(e.isTrusted)ring.setPointerCapture(e.pointerId)
      drag={id:e.pointerId,y:e.clientY,v:value}
    }
    ring.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return
      drag.v+=((drag.y-e.clientY)/(e.shiftKey?1800:180))*(max-min)
      drag.v=Math.max(min,Math.min(max,drag.v))
      drag.y=e.clientY
      set(drag.v)
    }
    ring.onpointerup=ring.onpointercancel=ring.onlostpointercapture=e=>{
      if(drag?.id===e.pointerId)drag=null
    }
    ring.ondblclick=()=>set(cfg.defaults[key])
    knob.onkeydown=e=>{
      if(e.key==='Home')set(cfg.defaults[key])
      else if(['ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(e.key))
        set(value+(/Up|Right/.test(e.key)?1:-1)*step*(e.shiftKey ? .1 : 1))
      else if(e.key==='PageUp'||e.key==='PageDown')set(value+(e.key==='PageUp'?10:-10)*step)
      else return
      e.preventDefault()
    }
  }
  for(const {symbol,value} of event.ports)draw[symbol](value)
}
