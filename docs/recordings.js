// SPDX-License-Identifier: GPL-3.0-only
// One menu for the live demos. Only the selected recording is requested.
// The built-in recordings use the original offline decoder on their own panels.
(() => {
  'use strict'
  if (!/^https?:$/.test(location.protocol)) return
  const clips = [
    ['groove', 'Funky Groove · 49 s', 'funky-groove.mp3'],
    ['stereo', 'Stereo bass · 5 s', 'stereo-bass.wav'],
    ['double-tracker', 'Bright Pick · 4 s', 'double-tracker-dry.mp3'],
    ['overglint', 'Swansong · 9 s', 'overglint-dry.mp3'],
    ['deusva', 'Bass & pause · 11.5 s', 'noise.mp3'],
    ['zam', 'Bass · Mono · 5 s', 'bass.mp3'],
    ['fast', 'Bass arpeggio · 12 s', 'fast-dry.mp3'],
    ['stutter-bass', 'Stutter bass · 10 s', 'stutter-dry.mp3']
  ]
  function addTo(menu, embedded) {
    const choices = new Map()
    for (const [key, name, file] of clips) {
      if (embedded.includes(key)) continue
      choices.set(key, 'audio/' + file + '?v=4')
      menu.add(new Option(name, key))
    }
    return choices
  }
  async function decode(context, url) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 20000)
    try {
      const response = await fetch(url, {signal: controller.signal})
      if (!response.ok) throw Error()
      return await context.decodeAudioData(await response.arrayBuffer())
    } catch {
      throw Error('Could not load this recording. Check your connection or choose another sample.')
    } finally {
      clearTimeout(timer)
    }
  }
  window.demoRecordings = {addTo, decode}
  if (window === window.top) document.addEventListener('DOMContentLoaded', () => {
    const credits = document.createElement('a')
    credits.href = 'credits.html?v=5#recordings'
    credits.target = '_blank'
    credits.rel = 'noopener'
    credits.textContent = 'Recording credits'
    credits.style.cssText = 'display:block;width:fit-content;margin:14px auto;color:#a6c4df;font:13px system-ui'
    document.body.append(credits)
  })
})()
