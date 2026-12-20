import { useEffect } from 'react'
import Instrument from './components/Instrument.jsx'
import cowbellUrl from './assets/FL 808 Cowbell.wav'
import './App.css'

function App({ embedded = false, editing = false, layout, onDragStart }) {
  const Root = embedded ? 'div' : 'main'

  useEffect(() => {
    const unit = document.getElementById('unit')
    const stage = document.getElementById('stage')
    const wrap = document.getElementById('wrap')
    const cleanups = []
    let active = true
    let animationFrame
    let scale = 1
    let fullscreenRequested = false
    const timeouts = new Set()
    const intervals = new Set()

    const setManagedTimeout = (callback, delay) => {
      const timer = setTimeout(() => {
        timeouts.delete(timer)
        if (active) callback()
      }, delay)
      timeouts.add(timer)
      return timer
    }
    const clearManagedTimeout = (timer) => {
      clearTimeout(timer)
      timeouts.delete(timer)
    }
    const setManagedInterval = (callback, delay) => {
      const timer = setInterval(() => {
        if (active) callback()
      }, delay)
      intervals.add(timer)
      return timer
    }
    const clearManagedInterval = (timer) => {
      clearInterval(timer)
      intervals.delete(timer)
    }

    const listen = (target, event, handler, options) => {
      target.addEventListener(event, handler, options)
      cleanups.push(() => target.removeEventListener(event, handler, options))
    }
    const resize = () => {
      const rotated =
        !embedded && matchMedia('(pointer: coarse) and (orientation: portrait)').matches
      const width = rotated ? 494 : 870
      const height = rotated ? 870 : 494
      const maxScale = embedded ? 0.68 : 1.6
      const padding = embedded ? 48 : 24
      const mobileProfile = embedded && matchMedia('(max-width: 760px)').matches
      scale = embedded && !mobileProfile
        ? maxScale
        : Math.min(maxScale, (innerWidth - padding) / width, (innerHeight - padding) / height)
      wrap.style.left = '50%'
      wrap.style.top = '50%'
      wrap.style.transform = rotated
        ? `translate(-50%, -50%) rotate(90deg) scale(${scale})`
        : `translate(-50%, -50%) scale(${scale})`
      wrap.style.transformOrigin = 'center'
      stage.style.width = `${width * scale}px`
      stage.style.height = `${height * scale}px`
      document.getElementById('hint').style.top = `calc(50% + ${height * scale / 2 + 18}px)`
    }
    listen(window, 'resize', resize)
    if (screen.orientation) listen(screen.orientation, 'change', resize)
    resize()

    const requestMobileFullscreen = () => {
      if (!matchMedia('(pointer: coarse)').matches || document.fullscreenElement || fullscreenRequested) return
      const requestFullscreen = document.documentElement.requestFullscreen
      if (!requestFullscreen) return
      fullscreenRequested = true
      requestFullscreen.call(document.documentElement).then(() => {
        const orientation = screen.orientation
        if (orientation?.lock) {
          orientation.lock('landscape').catch((error) => {
            console.warn('Unable to lock screen orientation:', error)
          })
        }
      }).catch((error) => {
        fullscreenRequested = false
        console.warn('Unable to enter fullscreen:', error)
      })
    }
    listen(document, 'fullscreenchange', () => {
      fullscreenRequested = Boolean(document.fullscreenElement)
      resize()
    })

    const leds = []
    const initializeLed = (element) => {
      element._lv = 0
      element._cur = 0
      element._f = 60 * (7 + Math.floor(Math.random() * 2)) + 1.5 + Math.random() * 5.5
      element._d = 0.55 + Math.random() * 0.25
      element._o = Math.random()
      element._flicker = true
      element._triggerOnly = false
      leds.push(element)
      return element
    }
    const state = {
      oct: 0,
      bank: 0,
      prog: 0,
      arp: 0,
      latch: 0,
      bpm: 120,
      rep: 0,
      full: 0,
      l16: 0,
      psel: 0,
      cc: 0,
      scr: null,
    }
    const knobValues = [90, 30, 4, 30, 20, 40, 30, 100]
    const knobNames = ['CUTOFF', 'RESONANCE', 'ATTACK', 'RELEASE', 'DETUNE', 'REVERB', 'DELAY', 'VOLUME']
    const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
    const noteName = (note) => `${noteNames[note % 12]}${Math.floor(note / 12) - 1}`
    const showScreen = (title, subtitle, bar, bipolar) => {
      state.scr = { title, subtitle, bar, bipolar, until: performance.now() + 1700 }
    }

    let audio
    let bus
    let master
    let reverbSend
    let delaySend
    let delay
    let noiseBuffer
    let cowbellBufferPromise
    let cowbellLoadErrorReported = false
    const liveNotes = []
    const initAudio = () => {
      if (audio) return
      audio = new (window.AudioContext || window.webkitAudioContext)()
      master = audio.createGain()
      const compressor = audio.createDynamicsCompressor()
      bus = audio.createGain()
      const convolver = audio.createConvolver()
      const length = audio.sampleRate * 2
      const impulse = audio.createBuffer(2, length, audio.sampleRate)
      for (let channel = 0; channel < 2; channel += 1) {
        const data = impulse.getChannelData(channel)
        for (let i = 0; i < length; i += 1) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2.6
        }
      }
      convolver.buffer = impulse
      reverbSend = audio.createGain()
      delaySend = audio.createGain()
      delay = audio.createDelay(1.5)
      const feedback = audio.createGain()
      feedback.gain.value = 0.42
      bus.connect(master)
      bus.connect(reverbSend)
      reverbSend.connect(convolver)
      convolver.connect(master)
      bus.connect(delaySend)
      delaySend.connect(delay)
      delay.connect(feedback)
      feedback.connect(delay)
      delay.connect(master)
      master.connect(compressor)
      compressor.connect(audio.destination)
      noiseBuffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
      const noise = noiseBuffer.getChannelData(0)
      for (let i = 0; i < noise.length; i += 1) noise[i] = Math.random() * 2 - 1
      cowbellBufferPromise = fetch(cowbellUrl)
        .then((response) => {
          if (!response.ok) throw new Error(`Cowbell sample request failed: ${response.status}`)
          return response.arrayBuffer()
        })
        .then((buffer) => audio.decodeAudioData(buffer))
      applyKnobs()
    }
    const applyKnobs = () => {
      if (!audio) return
      master.gain.value = (knobValues[7] / 127) * 1.1
      reverbSend.gain.value = (knobValues[5] / 127) * 0.9
      delaySend.gain.value = (knobValues[6] / 127) * 0.8
      delay.delayTime.value = (60 / state.bpm) * 0.75
    }
    const cutoff = () => 80 * 2 ** ((knobValues[0] / 127) * 7.6)
    const programs = [
      ['sawtooth', 'square', 0, 0.7],
      ['square', 'square', 1, 0.3],
      ['sawtooth', 'sawtooth', 0, 0.8],
      ['triangle', 'sine', 1, 0.6],
      ['sine', 'sine', 1, 1],
      ['sawtooth', 'square', -1, 0.6],
      ['sawtooth', 'sawtooth', 1, 0.7],
      ['sine', 'triangle', 2, 0.4],
    ]
    let pitchBend = 0
    let modulation = 0
    const noteOn = (note, velocity) => {
      initAudio()
      audio.resume()
      const frequency = 440 * 2 ** ((note - 69) / 12)
      const [waveA, waveB, octave, sustain] = programs[state.prog]
      const time = audio.currentTime
      const gain = audio.createGain()
      const filter = audio.createBiquadFilter()
      const oscillatorA = audio.createOscillator()
      const oscillatorB = audio.createOscillator()
      oscillatorA.type = waveA
      oscillatorB.type = waveB
      oscillatorA.frequency.value = frequency
      oscillatorB.frequency.value = frequency * 2 ** octave
      filter.type = 'lowpass'
      filter.frequency.value = cutoff()
      filter.Q.value = (knobValues[1] / 127) * 18
      const peak = 0.2 * (velocity / 127) ** 1.3
      const attack = 0.003 + (knobValues[2] / 127) ** 2 * 2
      gain.gain.setValueAtTime(0, time)
      gain.gain.linearRampToValueAtTime(peak, time + attack)
      gain.gain.setTargetAtTime(peak * sustain, time + attack, 0.25)
      oscillatorA.connect(filter)
      oscillatorB.connect(filter)
      filter.connect(gain)
      gain.connect(bus)
      oscillatorA.start(time)
      oscillatorB.start(time)
      const noteVoice = { oscillatorA, oscillatorB, gain, filter }
      liveNotes.push(noteVoice)
      if (liveNotes.length > 20) releaseNote(liveNotes[0], 0.03)
      return noteVoice
    }
    const releaseNote = (voice, release) => {
      if (voice.dead) return
      voice.dead = true
      const time = audio.currentTime
      const duration = release ?? 0.05 + (knobValues[3] / 127) ** 2 * 3
      voice.gain.gain.cancelScheduledValues(time)
      voice.gain.gain.setValueAtTime(voice.gain.gain.value, time)
      voice.gain.gain.setTargetAtTime(0, time, duration / 4)
      voice.oscillatorA.stop(time + duration * 1.6 + 0.1)
      voice.oscillatorB.stop(time + duration * 1.6 + 0.1)
      const index = liveNotes.indexOf(voice)
      if (index >= 0) liveNotes.splice(index, 1)
      setManagedTimeout(() => voice.gain.disconnect(), (duration * 1.6 + 0.2) * 1000)
    }
    const drum = (index, bank, velocity) => {
      initAudio()
      audio.resume()
      const time = audio.currentTime
      const level = (velocity / 127) ** 1.2
      const bankScale = bank ? 0.78 : 1
      const durationScale = bank ? 1.5 : 1
      const envelope = (gain, peak, duration) => {
        gain.gain.setValueAtTime(peak, time)
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration)
      }
      const oscillator = (wave, start, end, duration, peak) => {
        const source = audio.createOscillator()
        const gain = audio.createGain()
        source.type = wave
        source.frequency.setValueAtTime(start, time)
        if (end) source.frequency.exponentialRampToValueAtTime(end, time + duration * 0.6)
        envelope(gain, peak * level, duration)
        source.connect(gain)
        gain.connect(bus)
        source.start(time)
        source.stop(time + duration + 0.05)
      }
      const noise = (type, frequency, q, duration, peak, offset = 0, loop = false) => {
        const source = audio.createBufferSource()
        const filter = audio.createBiquadFilter()
        const gain = audio.createGain()
        source.buffer = noiseBuffer
        source.loop = loop
        filter.type = type
        filter.frequency.value = frequency
        filter.Q.value = q
        gain.gain.setValueAtTime(peak * level, time + offset)
        gain.gain.exponentialRampToValueAtTime(0.001, time + offset + duration)
        source.connect(filter)
        filter.connect(gain)
        gain.connect(bus)
        source.start(time + offset)
        source.stop(time + offset + duration + 0.05)
      }
      const playCowbell = () => {
        cowbellBufferPromise.then((buffer) => {
          if (!active) return
          const source = audio.createBufferSource()
          const gain = audio.createGain()
          source.buffer = buffer
          gain.gain.value = level * 0.8
          source.connect(gain)
          gain.connect(bus)
          source.start()
        }).catch((error) => {
          if (!cowbellLoadErrorReported) {
            cowbellLoadErrorReported = true
            console.error('Unable to load FL 808 Cowbell sample:', error)
          }
        })
      }
      switch (index) {
        case 0: oscillator('sine', 160 * bankScale, 42 * bankScale, 0.5 * durationScale, 1.1); break
        case 1: noise('highpass', 1200 * bankScale, 0.7, 0.2 * durationScale, 0.7); oscillator('triangle', 200 * bankScale, 120, 0.12, 0.6); break
        case 2: noise('highpass', 7000 * bankScale, 0.7, 0.05 * durationScale, 0.45); break
        case 3: noise('highpass', 6500 * bankScale, 0.7, 0.35 * durationScale, 0.4); break
        case 4:
          for (let i = 0; i < 3; i += 1) noise('bandpass', 1500 * bankScale, 1.2, 0.02, 0.9, i * 0.012)
          noise('bandpass', 1500 * bankScale, 1.2, 0.18 * durationScale, 0.8, 0.036)
          break
        case 5: oscillator('sine', 240 * bankScale, 100 * bankScale, 0.35 * durationScale, 0.9); break
        case 6: playCowbell(); break
        case 7:
          noise('highpass', 6500 * bankScale, 0.7, 2.6 * durationScale, 0.55, 0, true)
          noise('bandpass', 4800 * bankScale, 8, 2.3 * durationScale, 0.16, 0, true)
          noise('bandpass', 7300 * bankScale, 12, 2.6 * durationScale, 0.12, 0, true)
          noise('bandpass', 9200 * bankScale, 10, 2.1 * durationScale, 0.1, 0, true)
          break
        default: break
      }
    }

    const canvas = document.getElementById('oled')
    const context = canvas.getContext('2d')
    const drawScreen = (time) => {
      context.globalAlpha = 1
      context.fillStyle = '#02060a'
      context.fillRect(0, 0, 256, 80)
      context.fillStyle = '#e8f1ff'
      context.textBaseline = 'middle'
      const flicker = (time * 0.001 * 483.7) % 1
      context.globalAlpha = flicker < 0.8 ? 1 : 0.88
      const screen = state.scr && performance.now() < state.scr.until ? state.scr : null
      if (screen) {
        context.font = '22px DotGothic16,monospace'
        context.fillText(screen.title, 8, 16)
        context.font = '19px DotGothic16,monospace'
        context.fillText(screen.subtitle || '', 8, 42)
        if (screen.bar != null) {
          for (let i = 0; i < 40; i += 1) {
            const x = 8 + i * 6
            const fraction = i / 39
            let on = screen.bipolar
              ? screen.bar >= 0.5 ? fraction >= 0.5 && fraction <= screen.bar : fraction <= 0.5 && fraction >= screen.bar
              : fraction <= screen.bar
            if (screen.bipolar && Math.abs(fraction - 0.5) < 0.013) on = true
            context.globalAlpha = on ? 1 : 0.18
            context.fillRect(x, 62, 4, 10)
          }
        }
      } else {
        context.font = '19px DotGothic16,monospace'
        context.fillText(`PROG ${state.prog + 1}   BANK ${'AB'[state.bank]}`, 8, 14)
        context.fillText(`OCT ${state.oct > 0 ? '+' : ''}${state.oct}   CH 1`, 8, 40)
        context.fillText(`ARP ${state.arp ? state.latch ? 'LATCH' : 'ON' : 'OFF'}  ${state.bpm}`, 8, 66)
        if (state.rep || state.full || state.l16) {
          context.font = '11px DotGothic16,monospace'
          context.fillText(`${state.rep ? 'NR ' : ''}${state.full ? 'FL ' : ''}${state.l16 ? '16L' : ''}`, 170, 66)
        }
      }
    }

    const buttonElements = {}
    unit.querySelectorAll('.btn').forEach((element) => {
      element._led = initializeLed(element.querySelector('.L'))
      buttonElements[element.dataset.k] = element
    })
    const pads = Array.from(unit.querySelectorAll('.pad'))
    pads.forEach((element) => {
      element._rim = initializeLed(element.querySelector('.rim'))
      element._fill = initializeLed(element.querySelector('.fill'))
      element._rim._flicker = false
      element._fill._flicker = false
      element._rim._triggerOnly = true
      element._fill._triggerOnly = true
    })
    const knobs = Array.from(unit.querySelectorAll('.kn'))
    knobs.forEach((element) => {
      element._ring = element.querySelector('.kr')
    })
    const drawKnob = (index) => {
      knobs[index]._ring.style.transform = `rotate(${(knobValues[index] / 127) * 270 - 135}deg)`
    }
    knobs.forEach((_, index) => drawKnob(index))
    const keyElements = {}
    unit.querySelectorAll('.wk, .bk').forEach((element) => {
      keyElements[element.dataset.s] = element
    })
    const joystick = document.getElementById('jc')
    const joystickWell = document.getElementById('jw')
    const joystickShadow = document.getElementById('jsh')
    const joystickLed = initializeLed(joystickWell.querySelector('.L'))
    joystickLed._flicker = false
    joystickLed._triggerOnly = true

    const activeNotes = {}
    const heldNotes = new Set()
    let arpTimer = 0
    let arpIndex = 0
    let lastPad = 0
    let notesDown = 0
    const keyOn = (id, semitone, velocity) => {
      if (activeNotes[id]) return
      const note = 48 + semitone + state.oct * 12
      keyElements[semitone].classList.add('on')
      if (state.arp) {
        if (state.latch && !notesDown) heldNotes.clear()
        heldNotes.add(note)
        activeNotes[id] = { semitone, note }
      } else activeNotes[id] = { semitone, note, voice: noteOn(note, velocity) }
      notesDown += 1
      showScreen(noteName(note), `NOTE ${note}  VEL ${velocity}`, velocity / 127)
    }
    const keyOff = (id) => {
      const note = activeNotes[id]
      if (!note) return
      delete activeNotes[id]
      notesDown -= 1
      keyElements[note.semitone].classList.remove('on')
      if (note.voice) releaseNote(note.voice)
      else if (!state.latch) heldNotes.delete(note.note)
    }
    const arpStep = () => {
      clearManagedTimeout(arpTimer)
      if (!state.arp) return
      const notes = [...heldNotes].sort((a, b) => a - b)
      if (notes.length) {
        const sequence = [...notes, ...notes.map((note) => note + 12)]
        const voice = noteOn(sequence[arpIndex++ % sequence.length], 100)
        setManagedTimeout(() => releaseNote(voice, 0.08), (60000 / state.bpm / 2) * 0.7)
        buttonElements.arp._led._lv = 1
      }
      arpTimer = setManagedTimeout(arpStep, 60000 / state.bpm / 2)
    }
    const pointers = {}
    const keyAt = (x, y) => {
      const element = document.elementFromPoint(x, y)
      return element?.dataset?.s !== undefined && (element.classList.contains('wk') || element.classList.contains('bk')) ? element : null
    }
    const velocityAt = (element, y) => {
      const rect = element.getBoundingClientRect()
      return Math.round(Math.min(127, Math.max(30, 35 + ((y - rect.top) / rect.height) * 100)))
    }
    listen(document, 'pointerdown', (event) => {
      requestMobileFullscreen()
      initAudio()
      audio.resume()
      const key = keyAt(event.clientX, event.clientY)
      if (key) {
        pointers[event.pointerId] = { type: 'key', semitone: +key.dataset.s }
        keyOn(`p${event.pointerId}`, +key.dataset.s, velocityAt(key, event.clientY))
      }
    })
    listen(document, 'pointermove', (event) => {
      const pointer = pointers[event.pointerId]
      if (pointer?.type === 'key') {
        const key = keyAt(event.clientX, event.clientY)
        if (key && +key.dataset.s !== pointer.semitone) {
          keyOff(`p${event.pointerId}`)
          pointer.semitone = +key.dataset.s
          keyOn(`p${event.pointerId}`, pointer.semitone, velocityAt(key, event.clientY))
        }
      }
    })
    const pointerUp = (event) => {
      const pointer = pointers[event.pointerId]
      if (pointer?.type === 'key') keyOff(`p${event.pointerId}`)
      delete pointers[event.pointerId]
    }
    listen(document, 'pointerup', pointerUp)
    listen(document, 'pointercancel', pointerUp)

    const computerKeys = {
      KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8,
      KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16, Quote: 17,
    }
    const padRepeats = []
    const padDown = (index, clientX, clientY, keyboard) => {
      pads[index].classList.add('d')
      pads[index]._rim._lv = 1
      pads[index]._fill._lv = 1
      pads[index]._rim.style.setProperty('--p', '1')
      pads[index]._fill.style.setProperty('--p', '1')
      let velocity = 127
      if (!state.full && !keyboard && clientX) {
        const rect = pads[index].getBoundingClientRect()
        const distance = Math.hypot(clientX - rect.left - rect.width / 2, clientY - rect.top - rect.height / 2) / (rect.width / 2)
        velocity = Math.round(Math.max(40, 127 - distance * 70))
      } else if (!state.full) velocity = 105
      hitPad(index, velocity)
      if (state.rep && !state.psel) {
        padRepeats[index] = setManagedInterval(() => hitPad(index, velocity), 60000 / state.bpm / 2)
      }
    }
    const padUp = (index) => {
      pads[index].classList.remove('d')
      pads[index]._rim._lv = 0
      pads[index]._fill._lv = 0
      pads[index]._rim._cur = 0
      pads[index]._fill._cur = 0
      pads[index]._rim.style.setProperty('--p', '0')
      pads[index]._fill.style.setProperty('--p', '0')
      clearManagedInterval(padRepeats[index])
      delete padRepeats[index]
    }
    const hitPad = (index, velocity) => {
      if (state.psel) {
        state.prog = index
        state.psel = 0
        showScreen(`PROGRAM ${index + 1}`, ['SAW LEAD', 'SQR PLUCK', 'WARM PAD', 'E.PIANO', 'ORGAN', 'SUB BASS', 'STRINGS', 'BELLS'][index])
        return
      }
      let drumIndex = index
      if (state.l16) {
        velocity = Math.round(((index + 1) / 8) * 127)
        drumIndex = lastPad
      } else lastPad = index
      drum(drumIndex, state.bank, velocity)
      pads[index]._fill._lv = Math.max(0.5, velocity / 127)
      showScreen(`PAD ${drumIndex + 1}  BANK ${'AB'[state.bank]}`, `NOTE ${(state.bank ? 44 : 36) + drumIndex}  VEL ${velocity}`, velocity / 127)
    }
    const octave = (direction) => {
      state.oct = Math.max(-3, Math.min(3, state.oct + direction))
      showScreen('OCTAVE', `${state.oct > 0 ? '+' : ''}${state.oct}`)
    }
    listen(window, 'keydown', (event) => {
      if (event.repeat || event.metaKey || event.ctrlKey) return
      const code = event.code
      if (code in computerKeys) {
        const semitone = computerKeys[code]
        if (semitone <= 24) keyOn(`c${code}`, semitone, 100)
      } else if (/^Digit[1-8]$/.test(code)) padDown(+code[5] - 1, 0, 0, true)
      else if (code === 'KeyZ') octave(-1)
      else if (code === 'KeyX') octave(1)
    })
    listen(window, 'keyup', (event) => {
      if (event.code in computerKeys) keyOff(`c${event.code}`)
      else if (/^Digit[1-8]$/.test(event.code)) padUp(+event.code[5] - 1)
    })
    pads.forEach((pad, index) => {
      listen(pad, 'pointerdown', (event) => {
        event.preventDefault()
        padDown(index, event.clientX, event.clientY)
      })
      ;['pointerup', 'pointerleave', 'pointercancel'].forEach((event) => listen(pad, event, () => padUp(index)))
    })

    let taps = []
    const actions = {
      arp() {
        state.arp ^= 1
        if (state.arp) {
          arpIndex = 0
          arpStep()
        } else {
          clearManagedTimeout(arpTimer)
          heldNotes.clear()
        }
        showScreen('ARPEGGIATOR', `${state.arp ? 'ON' : 'OFF'}  ${state.bpm} BPM`)
      },
      arpLatch() {
        state.latch ^= 1
        if (state.latch && !state.arp) {
          state.arp = 1
          arpStep()
        }
        showScreen('ARP LATCH', state.latch ? 'ON' : 'OFF')
      },
      tap() {
        const now = performance.now()
        taps = taps.filter((tap) => now - tap < 2200)
        taps.push(now)
        if (taps.length > 1) {
          const interval = (taps[taps.length - 1] - taps[0]) / (taps.length - 1)
          state.bpm = Math.round(Math.max(40, Math.min(240, 60000 / interval)))
          applyKnobs()
        }
        showScreen('TAP TEMPO', `${state.bpm} BPM`, (state.bpm - 40) / 200)
      },
      om() { octave(-1) },
      op() { octave(1) },
      psel() {
        state.psel ^= 1
        showScreen('PROG SELECT', state.psel ? 'HIT PAD 1-8' : 'OFF')
      },
      cc() {
        state.cc ^= 1
        showScreen('CC MODE', state.cc ? 'ON: SHOWS CC NO.' : 'OFF')
      },
      rep() {
        state.rep ^= 1
        showScreen('NOTE REPEAT', state.rep ? 'ON  1/8' : 'OFF')
      },
      full() {
        state.full ^= 1
        showScreen('FULL LEVEL', state.full ? 'ON' : 'OFF')
      },
      l16() {
        state.l16 ^= 1
        showScreen('16 LEVELS', state.l16 ? 'ON' : 'OFF')
      },
      bank() {
        state.bank ^= 1
        unit.style.setProperty('--lc', state.bank ? '#ffa31a' : '#ff2a1a')
        showScreen('PAD BANK', `BANK ${'AB'[state.bank]}`)
      },
    }
    Object.entries(buttonElements).forEach(([key, button]) => {
      let holdTimer
      let wasLongPress = false
      const pointerDown = (event) => {
        event.preventDefault()
        button.classList.add('d')
        button._held = true
        wasLongPress = false
        if (key === 'arp') holdTimer = setManagedTimeout(() => {
          wasLongPress = true
          actions.arpLatch()
        }, 650)
      }
      const pointerRelease = (event) => {
        if (!button._held) return
        button._held = false
        button.classList.remove('d')
        clearManagedTimeout(holdTimer)
        if (!wasLongPress && event.type === 'pointerup') actions[key]()
      }
      listen(button, 'pointerdown', pointerDown)
      ;['pointerup', 'pointerleave', 'pointercancel'].forEach((event) => listen(button, event, pointerRelease))
    })
    const setKnob = (index, value) => {
      knobValues[index] = Math.max(0, Math.min(127, Math.round(value)))
      drawKnob(index)
      applyKnobs()
      showScreen(`K${index + 1} ${state.cc ? `CC ${70 + index}` : knobNames[index]}`, `${state.cc ? `${knobNames[index]}  ` : ''}${knobValues[index]}`, knobValues[index] / 127)
    }
    knobs.forEach((knob, index) => {
      let startY
      let startValue
      let dragging = false
      listen(knob, 'pointerdown', (event) => {
        event.preventDefault()
        knob.setPointerCapture(event.pointerId)
        dragging = true
        startY = event.clientY
        startValue = knobValues[index]
      })
      listen(knob, 'pointermove', (event) => {
        if (dragging) setKnob(index, startValue + ((startY - event.clientY) / scale) * 0.85)
      })
      ;['pointerup', 'pointercancel'].forEach((event) => listen(knob, event, () => { dragging = false }))
      listen(knob, 'wheel', (event) => {
        event.preventDefault()
        setKnob(index, knobValues[index] + (event.deltaY < 0 ? 3 : -3))
      }, { passive: false })
    })

    let joystickX = 0
    let joystickY = 0
    let joystickDragging = false
    let joystickAxis = null
    const joystickRadius = 22
    listen(joystick, 'pointerdown', (event) => {
      event.preventDefault()
      joystick.setPointerCapture(event.pointerId)
      joystickDragging = true
      joystickAxis = null
      joystickLed._lv = 1
      joystickLed._cur = 1
      joystickLed.style.setProperty('--p', '1')
      joystick.style.cursor = 'grabbing'
    })
    listen(joystick, 'pointermove', (event) => {
      if (!joystickDragging) return
      const rect = joystickWell.getBoundingClientRect()
      let dx = (event.clientX - rect.left - rect.width / 2) / scale
      let dy = (event.clientY - rect.top - rect.height / 2) / scale
      if (!joystickAxis) {
        if (Math.hypot(dx, dy) < 3) return
        joystickAxis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'
      }
      if (joystickAxis === 'x') {
        joystickX = Math.max(-joystickRadius, Math.min(joystickRadius, dx))
        joystickY = 0
      } else {
        joystickX = 0
        joystickY = Math.max(-joystickRadius, Math.min(joystickRadius, dy))
      }
    })
    ;['pointerup', 'pointercancel'].forEach((event) => listen(joystick, event, () => {
      joystickDragging = false
      joystickAxis = null
      joystickLed._lv = 0
      joystickLed._cur = 0
      joystickLed.style.setProperty('--p', '0')
      joystick.style.cursor = 'grab'
    }))

    let lastJoystickScreen = 0
    const animationLoop = (time) => {
      if (!active) return
      animationFrame = requestAnimationFrame(animationLoop)
      if (!joystickDragging) {
        joystickX *= 0.8
        joystickY *= 0.8
        if (Math.abs(joystickX) < 0.15) joystickX = 0
        if (Math.abs(joystickY) < 0.15) joystickY = 0
      }
      joystick.style.transform = `translate(${joystickX}px,${joystickY}px) scale(${1 + Math.hypot(joystickX, joystickY) * 0.004})`
      joystickShadow.style.transform = `translate(${joystickX * 0.7 + 3}px,${joystickY * 0.7 + 6}px)`
      const nextPitch = joystickX / joystickRadius
      const nextModulation = -joystickY / joystickRadius
      if (nextPitch !== pitchBend || nextModulation !== modulation) {
        const pitchIsDominant = Math.abs(nextPitch) >= Math.abs(nextModulation)
        pitchBend = nextPitch
        modulation = nextModulation
        if (time - lastJoystickScreen > 40 && (pitchBend || modulation || joystickDragging)) {
          lastJoystickScreen = time
          if (pitchIsDominant) showScreen('PITCH BEND', `${pitchBend >= 0 ? '+' : ''}${(pitchBend * 2).toFixed(2)} ST`, (pitchBend + 1) / 2, true)
          else showScreen(`MOD ${modulation >= 0 ? 'VIBRATO' : 'FILTER'}`, `${Math.round(Math.abs(modulation) * 127)}`, Math.abs(modulation))
        }
      }
      if (audio) {
        const vibrato = modulation > 0 ? Math.sin(time * 0.001 * 2 * Math.PI * 5.5) * modulation * 45 : 0
        const filterWave = modulation < 0 ? 2 ** (Math.sin(time * 0.001 * 2 * Math.PI * 3) * -modulation * 2.2) : 1
        const frequency = cutoff()
        const resonance = (knobValues[1] / 127) * 18
        const detune = (knobValues[4] / 127) * 30
        liveNotes.forEach((voice) => {
          voice.oscillatorA.detune.value = pitchBend * 200 + vibrato
          voice.oscillatorB.detune.value = pitchBend * 200 + vibrato + detune
          voice.filter.frequency.value = frequency * filterWave
          voice.filter.Q.value = resonance
        })
      }
      const beat = ((time * state.bpm / 60000) % 1) < 0.14
      Object.entries(buttonElements).forEach(([key, button]) => {
        const held = button._held ? 1 : 0
        let level
        if (key === 'arp') level = state.arp ? 1 : 0.22
        else if (key === 'tap') level = beat ? 1 : 0.22
        else if (key === 'om') level = state.oct < 0 ? 0.9 : 0.22
        else if (key === 'op') level = state.oct > 0 ? 0.9 : 0.22
        else if (key === 'bank') level = state.bank ? 0.95 : 0.22
        else level = state[key] ? 1 : 0.22
        if (key === 'arp' && state.latch && ((time / 300) | 0) % 2) level = 0.55
        button._led._lv = Math.max(held, level, key === 'arp' ? button._led._lv * 0.85 : 0)
      })
      leds.forEach((led) => {
        if (led._triggerOnly) return
        led._cur += (led._lv - led._cur) * 0.35
        const phase = ((time * 0.001 * led._f) + led._o) % 1
        const pwm = led._flicker === false || phase < led._d ? 1 : 0.3
        const intensity = led._cur * pwm
        led.style.setProperty('--p', intensity.toFixed(2))
        if (led.parentElement.classList.contains('btn')) {
          led.parentElement.querySelector('span').style.setProperty('--glow-opacity', (intensity * 0.28).toFixed(2))
        }
      })
      drawScreen(time)
    }
    showScreen('JAKAI PRO', 'MPK mini mk3')
    animationFrame = requestAnimationFrame(animationLoop)

    return () => {
      active = false
      cancelAnimationFrame(animationFrame)
      timeouts.forEach(clearTimeout)
      intervals.forEach(clearInterval)
      cleanups.reverse().forEach((cleanup) => cleanup())
      if (audio) audio.close()
    }
  }, [embedded])

  return (
    <Root
      className={`${embedded ? 'jakaimpk-overlay' : 'relative min-h-screen'}${editing ? ' is-editing' : ''}`}
    >
      <Instrument
        layout={embedded ? layout : undefined}
        editing={embedded && editing}
        onDragStart={onDragStart}
      />
      <a
        className="watermark"
        href="https://github.com/arjc"
        target="_blank"
        rel="noreferrer"
      >
        arjun liji 2026
      </a>
      <div id="hint" className="text-center font-mono!">
        <div className="text-xl">
          Tap the keys and pads. Drag the the knobs and joystick. Laptop keyboard: A-L Natural, Q-P Accedentals, 1-8 pad, Z & X octave shift. Hold ARP ON/OFF to latch arpeggiator.
        </div>
        <div className="text-lg text-center font-sans">
          Open source under MIT; Inspied by AKAI MPK. A design by <a href="https://www.github.com/arjc"><u>Arjun</u></a>
        </div>
      </div>

    </Root>
  )
}

export default App
