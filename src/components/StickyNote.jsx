import { useEffect, useId, useMemo, useRef } from 'react'
import { windState } from '../windState.js'
import './StickyNote.css'

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

const rng = (seed) => {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function buildNote(seed, foldCount, tearCount) {
  const random = rng(seed * 7919 + 13)
  const range = (min, max) => min + random() * (max - min)

  let remainingFolds = Math.round(clamp(foldCount, 0, 8))
  let dogEar = null
  if (remainingFolds >= 2 && random() < 0.55) {
    dogEar = { corner: random() < 0.5 ? 'bl' : 'br', size: range(38, 50) }
    remainingFolds -= 1
  }

  const creases = []
  for (let i = 0; i < remainingFolds; i++) {
    let crease
    for (let attempt = 0; attempt < 6; attempt++) {
      const kind = Math.floor(random() * 3)
      if (kind === 0) {
        const y = range(130, 320)
        crease = { x1: -5, y1: y, x2: 405, y2: clamp(y + range(-35, 35), 115, 335) }
      } else if (kind === 1) {
        const x = range(70, 330)
        crease = { x1: x, y1: range(110, 210), x2: clamp(x + range(-28, 28), 40, 360), y2: 405 }
      } else {
        const left = random() < 0.5
        crease = {
          x1: left ? -5 : 405,
          y1: range(150, 320),
          x2: range(80, 320),
          y2: 405,
        }
      }
      if (Math.hypot(crease.x2 - crease.x1, crease.y2 - crease.y1) > 110) break
    }
    crease.w = range(0.35, 0.9)
    creases.push(crease)
  }

  const spans = { right: [], bottom: [], left: [] }
  const edges = ['bottom', 'bottom', 'right', 'left']
  for (let i = 0; i < clamp(Math.round(tearCount), 0, 5); i++) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const edge = edges[Math.floor(random() * edges.length)]
      const length = range(0.07, 0.32)
      const start = range(0.16, 0.84 - length)
      const end = start + length
      if (spans[edge].some((span) => start < span.end + 0.04 && end > span.start - 0.04)) continue
      spans[edge].push({
        start,
        end,
        depth: length < 0.12 ? range(7, 13) : range(11, 28),
      })
      break
    }
  }

  const tearLines = []
  const edgePoints = (edge, from, to) => {
    const count = Math.max(10, Math.round(Math.abs(to - from) / 3))
    const noise = Array.from({ length: count + 1 }, () => random())
    const points = []
    for (let i = 0; i <= count; i++) {
      const progress = i / count
      const along = from + (to - from) * progress
      let depth = 0
      for (const span of spans[edge]) {
        if (progress < span.start || progress > span.end) continue
        const spanProgress = (progress - span.start) / (span.end - span.start)
        depth = Math.max(
          depth,
          span.depth * Math.pow(Math.sin(Math.PI * spanProgress), 0.55) * (0.72 + 0.56 * noise[i]),
        )
      }
      depth += noise[(i * 5) % (count + 1)] * 0.7
      points.push(
        edge === 'right'
          ? [+(399.5 - depth).toFixed(1), +along.toFixed(1)]
          : edge === 'bottom'
            ? [+along.toFixed(1), +(399.5 - depth).toFixed(1)]
            : [+(0.5 + depth).toFixed(1), +along.toFixed(1)],
      )
    }
    for (const span of spans[edge]) {
      const segment = points.filter((_, index) => index / count >= span.start && index / count <= span.end)
      if (segment.length > 2) {
        tearLines.push(segment.map(([x, y], index) => `${index ? 'L' : 'M'}${x},${y}`).join(' '))
      }
    }
    return points
  }

  const bottomRight = dogEar?.corner === 'br' ? dogEar.size : 0
  const bottomLeft = dogEar?.corner === 'bl' ? dogEar.size : 0
  const outlinePoints = [
    ...edgePoints('right', 0, 400 - bottomRight),
    ...edgePoints('bottom', 400 - bottomRight, bottomLeft),
    ...edgePoints('left', 400 - bottomLeft, 3),
  ]
  const outline = `M2,3 L399,0 ${outlinePoints.map(([x, y]) => `L${x},${y}`).join(' ')} Z`
  let flap = null
  if (dogEar) {
    const size = dogEar.size
    flap = dogEar.corner === 'br'
      ? { a: [399.5, 400 - size], b: [400 - size, 399.5], c: [400 - size, 400 - size], sx: -2.5, sy: -3.5 }
      : { a: [0.5, 400 - size], b: [size, 399.5], c: [size, 400 - size], sx: 2.5, sy: -3.5 }
  }

  return { outline, tearLines, creases, flap }
}

function Crease({ c, i, u, rf }) {
  const len = Math.hypot(c.x2 - c.x1, c.y2 - c.y1)
  const ang = (Math.atan2(c.y2 - c.y1, c.x2 - c.x1) * 180) / Math.PI
  const mx = (c.x1 + c.x2) / 2
  const my = (c.y1 + c.y2) / 2
  const h = len / 2
  return (
    <g transform={`translate(${mx} ${my}) rotate(${ang})`} mask={rf(`m${i}`)}>
      <mask id={u(`m${i}`)} maskUnits="userSpaceOnUse" x={-h} y={-80} width={len} height={160}>
        <rect x={-h} y={-80} width={len} height={160} fill={rf('endfade')} />
      </mask>
      <rect x={-h} y={0} width={len} height={34 * c.w} fill={rf('shade')} />
      <rect x={-h} y={-26 * c.w} width={len} height={26 * c.w} fill={rf('hilite')} />
      <line x1={-h} x2={h} y1={0} y2={0} stroke="#5c4c00" strokeOpacity={0.14 + 0.26 * c.w} strokeWidth={1.1} />
      <line x1={-h} x2={h} y1={1.6} y2={1.6} stroke="#fffbd0" strokeOpacity={0.25 + 0.35 * c.w} strokeWidth={1} />
    </g>
  )
}

function StickyNote({
  layout,
  editing = false,
  onDragStart,
  text,
  color = layout?.color ?? '#f2e61e',
  seed = layout?.seed ?? 7,
  folds = layout?.folds ?? 3,
  tears = layout?.tears ?? 2,
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const u = (n) => `${uid}-${n}`
  const ref = (n) => `url(#${u(n)})`
  const swayRef = useRef(null)
  const svgRef = useRef(null)
  const configRef = useRef({})

  useEffect(() => {
    configRef.current = {
      size: layout?.size ?? 240,
      rotation: layout?.rotation ?? 0,
    }
  }, [layout?.rotation, layout?.size])

  const note = useMemo(() => buildNote(seed, folds, tears), [seed, folds, tears])

  // Keep the cast shadows pointing the same way on screen whatever the note's rotation.
  const k = (layout?.size ?? 240) / 240
  const a = (-(layout?.rotation ?? 0) * Math.PI) / 180
  const spin = (x, y) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]
  const [s1x, s1y] = spin(1.2 * k, 2 * k)
  const [s2x, s2y] = spin(5 * k, 9 * k)
  const [s3x, s3y] = spin(14 * k, 22 * k)
  const shadow =
    `drop-shadow(${s1x}px ${s1y}px ${1.2 * k}px rgba(40,25,0,.55)) ` +
    `drop-shadow(${s2x}px ${s2y}px ${7 * k}px rgba(40,25,0,.34)) ` +
    `drop-shadow(${s3x}px ${s3y}px ${18 * k}px rgba(40,25,0,.18))`

  useEffect(() => {
    const sway = swayRef.current
    const svg = svgRef.current
    if (!sway || !svg) return undefined

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const phase = Math.random() * Math.PI * 2
    const motion = { lift: 0, liftVelocity: 0, swing: 0, swingVelocity: 0 }
    let elapsed = 0
    let last = performance.now()
    let frameId
    let shadowKey = ''

    const applyShadow = (lift) => {
      const { size, rotation } = configRef.current
      const scale = size / 240
      const angle = (-rotation * Math.PI) / 180
      const rotate = (x, y) => [
        x * Math.cos(angle) - y * Math.sin(angle),
        x * Math.sin(angle) + y * Math.cos(angle),
      ]
      const offset = 1 + 2.2 * lift
      const blur = 1 + 1.5 * lift
      const opacity = 1 - 0.28 * Math.min(lift, 1)
      const [x1, y1] = rotate(1.2 * scale * offset, 2 * scale * offset)
      const [x2, y2] = rotate(5 * scale * offset, 9 * scale * offset)
      const [x3, y3] = rotate(14 * scale * offset, 22 * scale * offset)
      const nextShadow =
        `brightness(${(1 + 0.09 * lift).toFixed(3)}) ` +
        `drop-shadow(${x1.toFixed(1)}px ${y1.toFixed(1)}px ${(1.2 * scale * blur).toFixed(1)}px rgba(40,25,0,${(0.55 * opacity).toFixed(2)})) ` +
        `drop-shadow(${x2.toFixed(1)}px ${y2.toFixed(1)}px ${(7 * scale * blur).toFixed(1)}px rgba(40,25,0,${(0.34 * opacity).toFixed(2)})) ` +
        `drop-shadow(${x3.toFixed(1)}px ${y3.toFixed(1)}px ${(18 * scale * blur).toFixed(1)}px rgba(40,25,0,${(0.18 * opacity).toFixed(2)}))`
      const key = `${size}|${rotation}|${lift.toFixed(2)}`
      if (key !== shadowKey) {
        shadowKey = key
        svg.style.filter = nextShadow
      }
    }

    applyShadow(0)
    if (reduceMotion) return undefined

    const animate = (now) => {
      frameId = requestAnimationFrame(animate)
      const delta = Math.min(0.05, (now - last) / 1000)
      last = now
      elapsed += delta

      const windIsFresh = now - windState.stamp < 400
      const wind = windIsFresh
        ? windState.value
        : 0.05 * Math.sin(elapsed * 0.8 + phase)
      const windAmount = Math.abs(wind)
      const liftTarget = clamp(windAmount * 0.95, 0, 1.2)
      motion.liftVelocity += (-26 * (motion.lift - liftTarget) - 5 * motion.liftVelocity) * delta
      motion.lift += motion.liftVelocity * delta
      motion.swingVelocity += (-18 * (motion.swing - wind * 2.4) - 3.2 * motion.swingVelocity) * delta
      motion.swing += motion.swingVelocity * delta

      const flutter = Math.pow(windAmount, 1.3) * (
        0.6 * Math.sin(elapsed * 13 + phase) +
        0.4 * Math.sin(elapsed * 21.7 + phase * 2)
      )
      const lift = Math.max(0, motion.lift)
      const rotationX = lift * 17 + flutter * 3.5
      const rotationZ = motion.swing * 1.1
      const skew = motion.swing * 0.6 + flutter * 1.4
      sway.style.transform =
        `perspective(${(configRef.current.size * 4).toFixed(0)}px) rotateX(${rotationX.toFixed(2)}deg) ` +
        `rotateZ(${rotationZ.toFixed(2)}deg) skewX(${skew.toFixed(2)}deg)`
      applyShadow(lift)
    }

    frameId = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frameId)
  }, [])

  return (
    <div
      className={`sticky-note${editing ? ' is-editing' : ''}`}
      style={{
        '--note': color,
        left: layout.x,
        top: layout.y,
        width: layout.size,
        transform: `translate(-50%, -50%) rotate(${layout.rotation}deg)`,
      }}
    >
      {editing && (
        <button type="button" className="device-drag-handle" onPointerDown={onDragStart}>
          Sticky note
        </button>
      )}

      <div className="sticky-note__paper sticky-note__sway" ref={swayRef}>
        <svg ref={svgRef} viewBox="0 0 400 400" className="sticky-note__svg" style={{ filter: shadow }} aria-hidden="true">
          <defs>
            <clipPath id={u('clip')}>
              <path d={note.outline} />
            </clipPath>

            <linearGradient id={u('paper')} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" style={{ stopColor: 'var(--note-hi)' }} />
              <stop offset=".55" style={{ stopColor: 'var(--note)' }} />
              <stop offset="1" style={{ stopColor: 'var(--note-lo)' }} />
            </linearGradient>
            <radialGradient id={u('sheen')} cx=".28" cy=".2" r=".8">
              <stop offset="0" stopColor="#fff" stopOpacity=".3" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={u('strip')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity=".2" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={u('shade')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#4a3c00" stopOpacity=".3" />
              <stop offset="1" stopColor="#4a3c00" stopOpacity="0" />
            </linearGradient>
            <linearGradient id={u('hilite')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fffde0" stopOpacity="0" />
              <stop offset="1" stopColor="#fffde0" stopOpacity=".3" />
            </linearGradient>
            <linearGradient id={u('endfade')} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#000" />
              <stop offset=".14" stopColor="#fff" />
              <stop offset=".86" stopColor="#fff" />
              <stop offset="1" stopColor="#000" />
            </linearGradient>
            {note.flap && (
              <linearGradient
                id={u('flap')}
                gradientUnits="userSpaceOnUse"
                x1={(note.flap.a[0] + note.flap.b[0]) / 2}
                y1={(note.flap.a[1] + note.flap.b[1]) / 2}
                x2={note.flap.c[0]}
                y2={note.flap.c[1]}
              >
                <stop offset="0" stopColor="#fffbc4" />
                <stop offset="1" style={{ stopColor: 'var(--note-hi)' }} />
              </linearGradient>
            )}

            <filter id={u('grain')} filterUnits="userSpaceOnUse" x="0" y="0" width="400" height="400">
              <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed={seed} />
              <feColorMatrix type="matrix" values=".33 .33 .33 0 0  .33 .33 .33 0 0  .33 .33 .33 0 0  0 0 0 0 1" />
            </filter>
            <filter id={u('fibre')} filterUnits="userSpaceOnUse" x="0" y="0" width="400" height="400">
              <feTurbulence type="fractalNoise" baseFrequency=".012 .55" numOctaves="2" seed={seed + 3} />
              <feColorMatrix type="matrix" values=".33 .33 .33 0 0  .33 .33 .33 0 0  .33 .33 .33 0 0  0 0 0 0 1" />
            </filter>
            <filter id={u('blotch')} filterUnits="userSpaceOnUse" x="0" y="0" width="400" height="400">
              <feTurbulence type="fractalNoise" baseFrequency=".008 .011" numOctaves="4" seed={seed + 9} />
              <feColorMatrix type="matrix" values=".33 .33 .33 0 0  .33 .33 .33 0 0  .33 .33 .33 0 0  0 0 0 0 1" />
              <feComponentTransfer>
                <feFuncR type="linear" slope="2.2" intercept="-.6" />
                <feFuncG type="linear" slope="2.2" intercept="-.6" />
                <feFuncB type="linear" slope="2.2" intercept="-.6" />
              </feComponentTransfer>
            </filter>
            <filter id={u('wobble')} x="-10%" y="-10%" width="120%" height="120%">
              <feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed={seed + 5} result="w" />
              <feDisplacementMap in="SourceGraphic" in2="w" scale="4" xChannelSelector="R" yChannelSelector="G" />
            </filter>
            <filter id={u('fuzz')} x="-5%" y="-5%" width="110%" height="110%">
              <feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed={seed + 1} result="f" />
              <feDisplacementMap in="SourceGraphic" in2="f" scale="3.2" xChannelSelector="R" yChannelSelector="G" />
              <feGaussianBlur stdDeviation=".35" />
            </filter>
            <filter id={u('soft')} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" />
            </filter>
          </defs>

          {/* Paper body */}
          <g clipPath={ref('clip')}>
            <rect width="400" height="400" fill={ref('paper')} />
            <rect width="400" height="400" filter={ref('blotch')} style={{ mixBlendMode: 'soft-light' }} opacity=".55" />
            <rect width="400" height="400" filter={ref('fibre')} style={{ mixBlendMode: 'soft-light' }} opacity=".35" />
            <rect width="400" height="400" filter={ref('grain')} style={{ mixBlendMode: 'soft-light' }} opacity=".4" />
            <rect width="400" height="400" fill={ref('sheen')} />

            {/* Folds and creases */}
            <g filter={ref('wobble')}>
              {note.creases.map((c, i) => (
                <Crease key={i} c={c} i={i} u={u} rf={ref} />
              ))}
            </g>

            {/* Adhesive strip along the top edge */}
            <rect width="400" height="27" fill={ref('strip')} />
            <line x1="0" x2="400" y1="27" y2="27" stroke="#6a5600" strokeOpacity=".2" strokeWidth="1" />
            <line x1="0" x2="400" y1="28.2" y2="28.2" stroke="#fffbd0" strokeOpacity=".4" strokeWidth="1" />
            <circle cx="150" cy="9" r=".9" fill="#6a5a10" opacity=".6" />
            <circle cx="262" cy="13" r=".8" fill="#6a5a10" opacity=".5" />

            {note.tearLines.map((path, index) => (
              <g key={index}>
                <path d={path} fill="none" stroke="#fffbe6" strokeOpacity=".8" strokeWidth="3.4" filter={ref('fuzz')} />
                <path d={path} fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="11" filter={ref('soft')} />
              </g>
            ))}
          </g>

          {note.tearLines.map((path, index) => (
            <path key={index} d={path} fill="none" stroke="#fffdf0" strokeOpacity=".75" strokeWidth="1.8" filter={ref('fuzz')} />
          ))}

          {/* Edge definition */}
          <path d={note.outline} fill="none" stroke="rgba(110,85,0,.28)" strokeWidth=".8" />
          {note.flap && (
            <g>
              <polygon
                points={[note.flap.a, note.flap.b, note.flap.c]
                  .map(([x, y]) => `${x + note.flap.sx},${y + note.flap.sy}`)
                  .join(' ')}
                fill="rgba(50,35,0,.4)"
                filter={ref('soft')}
              />
              <polygon
                points={[note.flap.a, note.flap.b, note.flap.c].map((point) => point.join(',')).join(' ')}
                fill={ref('flap')}
              />
              <polygon
                points={[note.flap.a, note.flap.b, note.flap.c].map((point) => point.join(',')).join(' ')}
                fill={ref('sheen')}
              />
              <line
                x1={note.flap.a[0]}
                y1={note.flap.a[1]}
                x2={note.flap.b[0]}
                y2={note.flap.b[1]}
                stroke="#5c4c00"
                strokeOpacity=".3"
                strokeWidth="1"
              />
            </g>
          )}
        </svg>

        {text ? <div className="sticky-note__text" aria-hidden="true">{text}</div> : null}
      </div>
    </div>
  )
}

export default StickyNote