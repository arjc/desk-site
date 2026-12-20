import { useEffect, useRef, useState } from 'react'
import './App.css'

const WATCH_WIDTH = 480
const WATCH_HEIGHT = 1650
const CENTER_X = 240
const CENTER_Y = 825
const IST_OFFSET = 19_800_000
const DESKTOP_EMBEDDED_SCALE = 0.24

const getScale = (embedded = false, rotation = 0) => {
  if (embedded && window.innerWidth > 760) return DESKTOP_EMBEDDED_SCALE

  const radians = (rotation * Math.PI) / 180
  const rotatedWidth =
    Math.abs(WATCH_WIDTH * Math.cos(radians)) + Math.abs(WATCH_HEIGHT * Math.sin(radians))
  const rotatedHeight =
    Math.abs(WATCH_WIDTH * Math.sin(radians)) + Math.abs(WATCH_HEIGHT * Math.cos(radians))
  const maxScale = embedded
    ? Math.min(
        window.innerWidth <= 760 ? 0.5 : 0.62,
        (window.innerHeight * 0.56) / rotatedHeight,
      )
    : 1.5
  const widthPadding = embedded ? 32 : 16
  const heightPadding = embedded ? 48 : 130
  return Math.min(
    maxScale,
    (window.innerWidth - widthPadding) / rotatedWidth,
    (window.innerHeight - heightPadding) / rotatedHeight,
  )
}

const point = (angle, radius, x = 175, y = 175) => [
  (x + Math.sin((angle * Math.PI) / 180) * radius).toFixed(2),
  (y - Math.cos((angle * Math.PI) / 180) * radius).toFixed(2),
]

function createFaceMarkup() {
  let markup =
    '<defs><radialGradient id="subg" cx="50%" cy="45%"><stop offset="0" stop-color="#0d6b57"/><stop offset="1" stop-color="#064034"/></radialGradient><linearGradient id="sil" x1="0" x2="1"><stop offset="0" stop-color="#8b9196"/><stop offset=".5" stop-color="#f1f4f5"/><stop offset="1" stop-color="#7d8388"/></linearGradient></defs>'

  for (let i = 0; i < 60; i++) {
    const [x1, y1] = point(i * 6, 172)
    const [x2, y2] = point(i * 6, i % 5 ? 165.5 : 159.5)
    markup += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#f1f5f3" stroke-width="${i % 5 ? 0.9 : 1.7}" opacity=".92"/>`
  }

  for (let i = 0; i < 12; i++) {
    markup += `<g transform="translate(175,175) rotate(${i * 30})" style="filter:drop-shadow(0 2px 1.5px rgba(0,0,0,.7))"><rect x="-4.6" y="-146" width="9.2" height="29" rx="1" fill="url(#sil)" stroke="#2a3a36" stroke-width=".4"/><rect x="-1.9" y="-143" width="3.8" height="23" fill="#c6f5d6"/></g>`
  }

  markup +=
    '<text x="175" y="119" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="15" letter-spacing="2.2" fill="#f3f6f4">TIMEX</text>'

  function subdial(cx, cy, type) {
    let result = `<circle cx="${cx}" cy="${cy}" r="40" fill="url(#subg)" stroke="#031c16" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="39" fill="none" stroke="rgba(255,255,255,.08)"/>`
    const count = { h: 24, w: 7, d: 31 }[type]

    for (let i = 0; i < count; i++) {
      const angle = (i * 360) / count
      const [x1, y1] = point(angle, 37, cx, cy)
      const [x2, y2] = point(angle, type === 'w' ? 31 : 33.5, cx, cy)
      result += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#d9d3a0" stroke-width=".8"/>`
    }

    const label = (angle, radius, text) => {
      const [x, y] = point(angle, radius, cx, cy)
      return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-family="Arial" font-size="${type === 'd' ? 8.6 : 10}" fill="#e8e2b0">${text}</text>`
    }

    if (type === 'h') {
      ;[
        [0, '24'],
        [90, '6'],
        [180, '12'],
        [270, '18'],
      ].forEach(([angle, text]) => {
        result += label(angle, 25, text)
      })
    }
    if (type === 'w') {
      ;['S', 'M', 'T', 'W', 'Th', 'F', 'S'].forEach((text, index) => {
        result += label((index * 360) / 7, 24.5, text)
      })
    }
    if (type === 'd') {
      for (let number = 5; number <= 30; number += 5) {
        result += label((number * 360) / 31, 26, String(number).padStart(2, '0'))
      }
    }
    return result
  }

  markup += subdial(103, 175, 'h') + subdial(247, 175, 'w') + subdial(175, 247, 'd')

  const subdialHand = (id, x, y) =>
    `<g transform="translate(${x},${y})"><g id="${id}" style="filter:drop-shadow(0 1.5px 1px rgba(0,0,0,.6))"><line x1="0" y1="8" x2="0" y2="-33" stroke="#eef3f2" stroke-width="1.5"/><circle r="3" fill="#0a0a0a" stroke="#b5b9bd" stroke-width=".7"/></g></g>`

  markup +=
    subdialHand('n24', 103, 175) +
    subdialHand('nwd', 247, 175) +
    subdialHand('ndt', 175, 247)
  markup += `<g transform="translate(175,175)"><g id="hh" style="filter:drop-shadow(0 3px 2px rgba(0,0,0,.6))"><rect x="-5.5" y="-72" width="11" height="86" rx="1.2" fill="url(#sil)" stroke="#1b2724" stroke-width=".5"/><rect x="-2.6" y="-68" width="5.2" height="70" fill="#c9f7da"/></g>
<g id="mh" style="filter:drop-shadow(0 3px 2px rgba(0,0,0,.6))"><rect x="-4.6" y="-122" width="9.2" height="136" rx="1.2" fill="url(#sil)" stroke="#1b2724" stroke-width=".5"/><rect x="-2" y="-117" width="4" height="118" fill="#c9f7da"/></g>
<g id="sh" style="filter:drop-shadow(0 4px 2px rgba(0,0,0,.55))"><line x1="0" y1="0" x2="0" y2="-150" stroke="#e4eaea" stroke-width="1.3"/><line x1="0" y1="0" x2="0" y2="28" stroke="#d8352e" stroke-width="2.6"/><circle r="3.2" fill="#e4eaea"/></g>
<circle r="7.5" fill="#111" stroke="#555" stroke-width="1"/><circle r="3" cx="-1.5" cy="-1.8" fill="#4a4d52"/></g>`

  return markup
}

function App({ embedded = false, editing = false, layout, onDragStart }) {
  const Root = embedded ? 'div' : 'main'
  const deviceLayout = layout || { x: 83, y: 38, size: 100, rotation: 0 }
  const [scale, setScale] = useState(() => getScale(embedded, deviceLayout.rotation))
  const watchRef = useRef(null)
  const crownRef = useRef(null)
  const faceRef = useRef(null)
  const weekdayButtonRef = useRef(null)
  const dateButtonRef = useRef(null)

  useEffect(() => {
    const fit = () => setScale(getScale(embedded, deviceLayout.rotation))
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [embedded, deviceLayout.rotation])

  useEffect(() => {
    const watch = watchRef.current
    const crown = crownRef.current
    const face = faceRef.current
    if (!watch || !crown || !face) return

    const controller = new AbortController()
    const { signal } = controller
    const eventOptions = { signal }
    face.innerHTML = createFaceMarkup()

    function createPusher(angle, ref) {
      const wrapper = document.createElement('div')
      wrapper.className = 'pusher-position'
      wrapper.style.cssText = `left:${CENTER_X}px;top:${CENTER_Y}px;transform:rotate(${angle}deg)`
      const button = document.createElement('div')
      button.className = 'pusher-button'
      wrapper.appendChild(button)
      watch.appendChild(wrapper)
      ref.current = button
      return button
    }

    const weekdayButtonElement = createPusher(-31, weekdayButtonRef)
    const dateButtonElement = createPusher(31, dateButtonRef)
    const istTime = { value: Date.now() + IST_OFFSET, reference: Date.now(), out: false }
    let crownPosition = 0
    let down = false
    let lastY = 0
    let moved = 0
    let dragAccumulator = 0
    let wheelAccumulator = 0
    let weekdaySteps = 0
    let dateSteps = 0
    let weekdayHeld = false
    let dateTimeout
    let dateRepeat
    let secondCurrent = 0
    let secondTarget = 0
    let secondVelocity = 0
    let lastSecond = null
    let animationFrame
    const hands = {
      h: { current: 0, speed: 0.5, element: face.querySelector('#hh') },
      m: { current: 0, speed: 0.5, element: face.querySelector('#mh') },
      n24: { current: 0, speed: 0.25, element: face.querySelector('#n24') },
      wd: { current: 0, speed: 0.18, element: face.querySelector('#nwd') },
      dt: { current: 0, speed: 0.25, element: face.querySelector('#ndt') },
    }
    const getWatchTime = () =>
      istTime.out ? istTime.value : istTime.value + (Date.now() - istTime.reference)
    const setPulledOut = (value) => {
      if (value === istTime.out) return
      if (value) {
        istTime.value = getWatchTime()
        istTime.out = true
      } else {
        istTime.reference = Date.now()
        istTime.out = false
      }
      crown.classList.toggle('out', value)
    }
    const adjustTime = (minutes) => {
      if (!istTime.out) return
      istTime.value += minutes * 60_000
      crownPosition += minutes * 3
      crown.style.backgroundPositionY = `${crownPosition}px`
    }
    const crownPointerDown = (event) => {
      event.preventDefault()
      crown.setPointerCapture(event.pointerId)
      down = true
      lastY = event.clientY
      moved = 0
      dragAccumulator = 0
    }
    const crownPointerMove = (event) => {
      if (!down) return
      const deltaY = event.clientY - lastY
      lastY = event.clientY
      moved += Math.abs(deltaY)
      if (istTime.out) {
        dragAccumulator += deltaY
        while (Math.abs(dragAccumulator) >= 7) {
          const direction = Math.sign(dragAccumulator)
          adjustTime(direction)
          dragAccumulator -= direction * 7
        }
      }
    }
    const crownPointerUp = () => {
      if (down && moved < 4) setPulledOut(!istTime.out)
      down = false
    }
    const wheel = (event) => {
      if (!istTime.out) return
      event.preventDefault()
      wheelAccumulator += event.deltaY
      while (Math.abs(wheelAccumulator) >= 30) {
        const direction = Math.sign(wheelAccumulator)
        adjustTime(direction)
        wheelAccumulator -= direction * 30
      }
    }
    const keydown = (event) => {
      if (!istTime.out) return
      if (event.key === 'ArrowUp' || event.key === 'ArrowRight') adjustTime(1)
      if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') adjustTime(-1)
    }

    crown.addEventListener('pointerdown', crownPointerDown, eventOptions)
    crown.addEventListener('pointermove', crownPointerMove, eventOptions)
    crown.addEventListener('pointerup', crownPointerUp, eventOptions)
    crown.addEventListener('pointercancel', crownPointerUp, eventOptions)
    window.addEventListener('wheel', wheel, { ...eventOptions, passive: false })
    window.addEventListener('keydown', keydown, eventOptions)

    function addPusherEvents(button, onPress, onRelease) {
      button.addEventListener(
        'pointerdown',
        (event) => {
          event.preventDefault()
          button.setPointerCapture(event.pointerId)
          button.classList.add('pressed')
          onPress()
        },
        eventOptions,
      )
      const release = () => {
        if (!button.classList.contains('pressed')) return
        button.classList.remove('pressed')
        onRelease()
      }
      button.addEventListener('pointerup', release, eventOptions)
      button.addEventListener('pointercancel', release, eventOptions)
      button.addEventListener('lostpointercapture', release, eventOptions)
    }

    addPusherEvents(
      weekdayButtonElement,
      () => {
        weekdayHeld = true
      },
      () => {
        if (weekdayHeld) {
          weekdayHeld = false
          weekdaySteps++
        }
      },
    )
    addPusherEvents(
      dateButtonElement,
      () => {
        dateSteps++
        dateTimeout = setTimeout(() => {
          dateRepeat = setInterval(() => dateSteps++, 120)
        }, 450)
      },
      () => {
        clearTimeout(dateTimeout)
        clearInterval(dateRepeat)
      },
    )

    const nearestAngle = (current, target) =>
      current + ((((target - current) % 360) + 540) % 360 - 180)

    function frame() {
      animationFrame = requestAnimationFrame(frame)
      const time = getWatchTime()
      const date = new Date(time)
      const hour = date.getUTCHours()
      const minute = date.getUTCMinutes()
      const second = date.getUTCSeconds()
      const frameSecond = Math.floor(time / 1000)
      const weekday = (Math.floor(time / 86_400_000) + 4) % 7
      const day = date.getUTCDate()
      const rawAngles = {
        h: (((hour % 12) + minute / 60 + second / 3600) * 30),
        m: (minute + second / 60) * 6,
        n24: (hour + minute / 60) * 15,
        wd: (((weekday + weekdaySteps) % 7) + (weekdayHeld ? 0.9 : 0)) * (360 / 7),
        dt: ((day + dateSteps) % 31) * (360 / 31),
      }

      if (lastSecond === null) {
        lastSecond = frameSecond
        secondCurrent = secondTarget = second * 6
        Object.keys(hands).forEach((key) => {
          hands[key].current = rawAngles[key]
        })
      } else {
        const difference = frameSecond - lastSecond
        lastSecond = frameSecond
        if (difference > 0 && difference < 4) {
          secondTarget += difference * 6
        } else if (difference) {
          secondTarget = nearestAngle(secondCurrent, second * 6)
          secondCurrent = secondTarget
          secondVelocity = 0
        }
      }
      secondVelocity = (secondVelocity + (secondTarget - secondCurrent) * 0.3) * 0.56
      secondCurrent += secondVelocity
      hands.wd.speed = weekdayHeld ? 0.045 : 0.17

      Object.keys(hands).forEach((key) => {
        const hand = hands[key]
        hand.current += (nearestAngle(hand.current, rawAngles[key]) - hand.current) * hand.speed
        hand.element.setAttribute('transform', `rotate(${hand.current.toFixed(2)})`)
      })
      face.querySelector('#sh').setAttribute('transform', `rotate(${secondCurrent.toFixed(2)})`)
    }

    animationFrame = requestAnimationFrame(frame)
    return () => {
      controller.abort()
      cancelAnimationFrame(animationFrame)
      clearTimeout(dateTimeout)
      clearInterval(dateRepeat)
      weekdayButtonElement.parentElement.remove()
      dateButtonElement.parentElement.remove()
    }
  }, [])

  return (
    <Root
      className={`flex min-h-screen w-full flex-col items-center justify-center overflow-x-hidden bg-watch font-[Arial,Helvetica,sans-serif] select-none${embedded ? ' watch-overlay' : ''}${editing ? ' is-editing' : ''}`}
      style={
        embedded
          ? {
              position: 'absolute',
              left: `${deviceLayout.x}%`,
              top: `${deviceLayout.y}%`,
              right: 'auto',
              transform: `translate(-50%, -50%) rotate(${deviceLayout.rotation}deg) scale(${deviceLayout.size / 100})`,
              transformOrigin: 'center center',
              overflow: 'visible',
              width: `${WATCH_WIDTH * scale}px`,
              minHeight: 0,
            }
          : undefined
      }
    >
      {editing && (
        <button type="button" className="device-drag-handle" onPointerDown={onDragStart}>
          Move watch
        </button>
      )}
      <div
        className="relative"
        style={{ width: `${WATCH_WIDTH * scale}px`, height: `${WATCH_HEIGHT * scale}px` }}
      >
        <div
          ref={watchRef}
          className="watch-art absolute left-0 top-0 h-[1650px] w-[480px] origin-top-left"
          style={{ transform: `scale(${scale})` }}
        >
          <div className="strap strap-top absolute left-[160px] top-0 z-[2] h-[655px] w-[160px] rounded-t-[14px]">
            <div className="strap-flap strap-flap-top" />
          </div>
          <div className="lug absolute left-[142px] top-[617px] z-[1] h-[62px] w-[196px] rounded-[10px]" />
          <div className="lug absolute left-[142px] top-[1005px] z-[1] h-[62px] w-[196px] rounded-[10px]" />
          <div className="strap strap-bottom absolute left-[160px] top-[995px] z-[2] h-[655px] w-[160px] rounded-b-[14px]">
            <div className="tab absolute left-[-5px] top-[430px] z-[2] h-[48px] w-[170px] rounded-[7px]">
              <span className="tab-hinge" />
              <span className="tab-latch" />
            </div>
            <div className="strap-endcap strap-endcap-bottom" />
          </div>
          <div ref={crownRef} className="crown absolute left-[410px] top-[807px] z-[2] h-[36px] w-[40px] cursor-pointer rounded-[4px_10px_10px_4px] transition-transform duration-[160ms] [touch-action:none]" />
          <div className="watch-case absolute left-[54px] top-[639px] z-[3] h-[372px] w-[372px] rounded-full">
            <div className="bezel absolute inset-[11px] rounded-full" />
            <div className="flange absolute inset-[18px] rounded-full border-[3px] border-[#8e949a]" />
            <div className="watch-face absolute left-[21px] top-[21px] h-[330px] w-[330px] overflow-hidden rounded-full">
              <div className="dial-ring" />
              <div className="dial-disc" />
              <svg ref={faceRef} className="face-svg" viewBox="0 0 350 350" />
              <div className="glass" />
            </div>
          </div>
        </div>
      </div>
    </Root>
  )
}

export default App
