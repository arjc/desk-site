import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { copyTextToClipboard } from '../copyTextToClipboard.js'
import { lightingConstants, lightingDevMode } from '../lightingConstants.js'
import { mobileLightingConstants } from '../mobileLightingConstants.js'
import { getSmallViewportHeight } from '../smallViewport.js'
import { windState } from '../windState.js'
import './LightingSystem.css'

const LIGHTING_PROFILES = {
  desktop: lightingConstants,
  mobile: mobileLightingConstants,
}

// Natural size of the desk photo the page shows with background-size: cover.
// If your background image has a different aspect ratio, change these two numbers.
const IMAGE_SIZE = [1672, 941]

const GROUPS = [
  {
    title: 'Wind',
    settings: [
      ['windStrength', 'Gust strength', 0, 1.5, 0.01],
      ['gustEvery', 'Seconds between gusts', 2, 30, 0.5],
      ['windSpeed', 'Sway speed', 0.2, 2.5, 0.05],
    ],
  },
  {
    title: 'Light',
    settings: [
      ['intensity', 'Sunlight intensity', 0, 2.5, 0.01],
      ['softness', 'Edge blur', 0, 1.5, 0.01],
      ['shadow', 'Room shade between bars', 0, 0.8, 0.01],
      ['falloff', 'Fade with distance', 0, 1, 0.01],
    ],
  },
  {
    title: 'Blinds',
    settings: [
      ['count', 'Number of slats', 6, 40, 1],
      ['opening', 'Slat opening', 0.1, 0.9, 0.01],
      ['tilt', 'Light angle', -0.6, 0.6, 0.01],
      ['stretch', 'Perspective stretch', 0, 2.5, 0.01],
    ],
  },
  {
    title: 'Beam shape',
    settings: [
      ['beamStart', 'Opening size at window', 0.03, 0.8, 0.01],
      ['beamEnd', 'Beam spread at far end', 0.1, 1.2, 0.01],
      ['beamY', 'Beam height', 0.3, 0.7, 0.01],
      ['beamEdge', 'Beam edge softness', 0, 1.5, 0.01],
      ['fan', 'Bar fan-out', -0.8, 0.8, 0.01],
    ],
  },
  {
    title: 'Crop lines',
    settings: [
      ['cropT', 'Top line (% from top)', 0, 100, 0.5],
      ['angT', 'Top angle (°)', -30, 30, 0.1],
      ['cropB', 'Bottom line (% from bottom)', 0, 100, 0.5],
      ['angB', 'Bottom angle (°)', -30, 30, 0.1],
      ['cropL', 'Left line (% from left)', 0, 100, 0.5],
      ['angL', 'Left angle (°)', -30, 30, 0.1],
      ['cropR', 'Right line (% from right)', 0, 100, 0.5],
      ['angR', 'Right angle (°)', -30, 30, 0.1],
      ['cropSoft', 'Crop edge softness', 0, 10, 0.1],
    ],
  },
]

const VERTEX_SHADER = `
attribute vec2 p;
void main() {
  gl_Position = vec4(p, 0.0, 1.0);
}
`

const FRAGMENT_SHADER = `
precision highp float;
uniform vec2 R, I;
uniform float t, wind, count, open, soft, inten, shade, fall, tilt, stretch;
uniform float bStart, bEnd, bY, bEdge, fan, cFe, guides, enabled;
uniform vec4 cIn, cAng;
uniform vec3 col;

float h(float n) {
  return fract(sin(n * 127.1) * 43758.5453);
}

void main() {
  // 0.5 grey is neutral for the hard-light blend mode, so it leaves the page untouched.
  if (enabled < 0.5) {
    gl_FragColor = vec4(vec3(0.5), 1.0);
    return;
  }

  vec2 px = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y);
  // Map the effect onto the desk photo, which the page shows with background-size: cover.
  float sc = max(R.x / I.x, R.y / I.y);
  vec2 off = (R - I * sc) * 0.5;
  vec2 uv = (px - off) / (I * sc);
  float W = I.x * sc;
  float nx = clamp((px.x - off.x) / W, 0.0, 1.0);

  float s = max(stretch, 0.01);
  float es = exp(s * nx);
  float u = W * (es - 1.0) / (exp(s) - 1.0);
  float dsc = s * es / (exp(s) - 1.0);
  float xs = u + (px.y - R.y * 0.5) * tilt + (uv.y - bY) * I.y * sc * fan * nx;
  float pd = W / count;
  float k = floor(xs / pd);
  float lit = 0.0;

  for (int j = -2; j <= 2; j++) {
    float kk = k + float(j);
    float ph = h(kk);
    float sw = wind * (0.55 + 0.45 * sin(t * 1.7 + kk * 0.55)) * (0.7 + 0.6 * ph);
    float c = (kk + 0.5) * pd + sw * pd * 0.85;
    float hw = 0.5 * pd * clamp(open + sw * 0.32, 0.06, 0.96);
    float bl = pd * soft * (0.08 + 0.5 * nx) + 0.8 * dsc;
    lit = max(lit, 1.0 - smoothstep(hw - bl, hw + bl, abs(xs - c)));
  }

  float hf = mix(bStart, bEnd, pow(nx, 0.8));
  float ee = (0.02 + 0.14 * nx) * bEdge + 0.003;
  float env = 1.0 - smoothstep(hf - ee, hf + ee, abs(uv.y - bY));
  lit *= env * mix(1.0, exp(-nx * 2.4), fall);

  // Crop lines, measured in photo pixels.
  vec2 q = uv * I;
  vec2 ct = I * 0.5;
  float fe = max(cFe * I.y * 0.01, 0.5);
  float dT = (q.y - cIn.x * I.y - tan(cAng.x) * (q.x - ct.x)) * cos(cAng.x);
  float dB = (I.y - cIn.y * I.y + tan(cAng.y) * (q.x - ct.x) - q.y) * cos(cAng.y);
  float dL = (q.x - cIn.z * I.x - tan(cAng.z) * (q.y - ct.y)) * cos(cAng.z);
  float dR = (I.x - cIn.w * I.x + tan(cAng.w) * (q.y - ct.y) - q.x) * cos(cAng.w);
  float mask = smoothstep(0.0, fe, dT) * smoothstep(0.0, fe, dB)
    * smoothstep(0.0, fe, dL) * smoothstep(0.0, fe, dR);

  // Light multiplies the surface (a gain of 1 + intensity * lit in linear space),
  // shade multiplies it down. Hard-light encodes both around 0.5 grey:
  // above 0.5 it screens (brightens), below 0.5 it multiplies (darkens).
  vec3 lc = mix(vec3(1.0), col, 0.85);
  float gain = 1.0 + inten * 2.1 * lit;
  float up = clamp(0.4286 * (pow(gain, 1.0 / 2.2) - 1.0) + inten * lit * 0.03, 0.0, 0.95);
  float keep = max(1.0 - shade * (1.0 - lit) * mix(0.35, 1.0, env), 0.0);
  float down = 1.0 - pow(keep, 1.0 / 2.2);
  vec3 src = 0.5 + 0.5 * (up * lc - down);
  src = mix(vec3(0.5), src, mask);

  if (guides > 0.5) {
    float m = min(min(abs(dT), abs(dB)), min(abs(dL), abs(dR))) * sc;
    src = mix(src, vec3(0.55, 1.0, 1.0), (1.0 - smoothstep(0.6, 1.8, m)) * 0.9);
  }

  float grain = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  gl_FragColor = vec4(clamp(src + grain, 0.0, 1.0), 1.0);
}
`

function compileShader(gl, type, source) {
  const shader = gl.createShader(type)
  if (!shader) return null
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error('Unable to compile the lighting shader:', gl.getShaderInfoLog(shader))
    gl.deleteShader(shader)
    return null
  }
  return shader
}

function colorChannels(color) {
  return [1, 3, 5].map((index) => parseInt(color.slice(index, index + 2), 16) / 255)
}

function LightingSystem({ isNight, onToggleNight, profile }) {
  const [settingsByProfile, setSettingsByProfile] = useState(() => ({
    desktop: { ...lightingConstants },
    mobile: { ...mobileLightingConstants },
  }))
  const [collapsed, setCollapsed] = useState(!lightingDevMode)
  const [panelPosition, setPanelPosition] = useState(null)
  const [graphicsError, setGraphicsError] = useState('')
  const [copyStatus, setCopyStatus] = useState('')
  const settings = settingsByProfile[profile]
  const canvasRef = useRef(null)
  const panelRef = useRef(null)
  const settingsRef = useRef(settings)
  const isNightRef = useRef(isNight)
  const dragRef = useRef(null)
  const gustRef = useRef(() => {})

  useEffect(() => {
    settingsRef.current = settings
  }, [settings])

  useEffect(() => {
    isNightRef.current = isNight
  }, [isNight])

  useEffect(() => {
    const canvas = canvasRef.current
    const gl = canvas?.getContext('webgl', {
      alpha: false,
      antialias: false,
    })
    if (!gl) {
      setGraphicsError('Lighting effects are unavailable in this browser.')
      return undefined
    }

    const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER)
    const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER)
    if (!vertexShader || !fragmentShader) {
      setGraphicsError('Unable to start the lighting effects. Check the browser console.')
      return undefined
    }

    const program = gl.createProgram()
    if (!program) {
      setGraphicsError('Unable to start the lighting effects.')
      return undefined
    }
    gl.attachShader(program, vertexShader)
    gl.attachShader(program, fragmentShader)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('Unable to link the lighting program:', gl.getProgramInfoLog(program))
      setGraphicsError('Unable to start the lighting effects. Check the browser console.')
      gl.deleteProgram(program)
      return undefined
    }

    gl.useProgram(program)
    const buffer = gl.createBuffer()
    if (!buffer) {
      setGraphicsError('Unable to initialize the lighting effects.')
      gl.deleteProgram(program)
      return undefined
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    )
    const position = gl.getAttribLocation(program, 'p')
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
    const uniforms = Object.fromEntries(
      [
        'R', 'I', 't', 'wind', 'count', 'open', 'soft', 'inten', 'shade', 'fall',
        'tilt', 'stretch', 'bStart', 'bEnd', 'bY', 'bEdge', 'fan', 'cFe',
        'guides', 'enabled', 'cIn', 'cAng', 'col',
      ].map((name) => [name, gl.getUniformLocation(program, name)]),
    )

    gl.clearColor(0.5, 0.5, 0.5, 1)

    let frameId
    let last = performance.now()
    let time = 0
    let nextGust = 3
    let windPosition = 0
    let windVelocity = 0
    let drift = 0
    const kick = (strength) => {
      const direction = Math.random() < 0.5 ? -1 : 1
      windVelocity += direction * strength * settingsRef.current.windStrength * 1.6
    }
    gustRef.current = () => kick(1)

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      const width = profile === 'mobile' ? getSmallViewportHeight() : window.innerWidth
      const height = profile === 'mobile' ? window.innerWidth : getSmallViewportHeight()
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      gl.viewport(0, 0, canvas.width, canvas.height)
    }
    window.addEventListener('resize', resize)
    resize()

    const draw = (now) => {
      const delta = Math.min(0.05, (now - last) / 1000)
      last = now
      time += delta * settingsRef.current.windSpeed
      nextGust -= delta
      if (nextGust <= 0) {
        kick(0.5 + Math.random() * 0.9)
        nextGust = settingsRef.current.gustEvery * (0.5 + Math.random())
      }
      drift += (Math.random() - 0.5) * delta * 3
      drift *= 1 - delta * 0.8
      windVelocity += (
        -5 * windPosition
        - 1.3 * windVelocity
        + drift * 0.35 * settingsRef.current.windStrength
      ) * delta
      windPosition += windVelocity * delta
      const wind = Math.max(-1.4, Math.min(1.4, windPosition))
        + 0.04 * Math.sin(time * 0.7) * settingsRef.current.windStrength
      const values = settingsRef.current

      windState.value = wind
      windState.strength = values.windStrength
      windState.stamp = now

      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(uniforms.R, canvas.width, canvas.height)
      gl.uniform2f(uniforms.I, IMAGE_SIZE[0], IMAGE_SIZE[1])
      gl.uniform1f(uniforms.t, time)
      gl.uniform1f(uniforms.wind, wind)
      gl.uniform1f(uniforms.count, values.count)
      gl.uniform1f(uniforms.open, values.opening)
      gl.uniform1f(uniforms.soft, values.softness)
      gl.uniform1f(uniforms.inten, values.intensity)
      gl.uniform1f(uniforms.shade, values.shadow)
      gl.uniform1f(uniforms.fall, values.falloff)
      gl.uniform1f(uniforms.tilt, values.tilt)
      gl.uniform1f(uniforms.stretch, values.stretch)
      gl.uniform1f(uniforms.bStart, values.beamStart)
      gl.uniform1f(uniforms.bEnd, values.beamEnd)
      gl.uniform1f(uniforms.bY, values.beamY)
      gl.uniform1f(uniforms.bEdge, values.beamEdge)
      gl.uniform1f(uniforms.fan, values.fan)
      gl.uniform1f(uniforms.cFe, values.cropSoft)
      gl.uniform1f(uniforms.guides, lightingDevMode && values.guides ? 1 : 0)
      gl.uniform1f(uniforms.enabled, isNightRef.current ? 0 : 1)
      gl.uniform4f(
        uniforms.cIn,
        values.cropT / 100,
        values.cropB / 100,
        values.cropL / 100,
        values.cropR / 100,
      )
      const radians = Math.PI / 180
      gl.uniform4f(
        uniforms.cAng,
        values.angT * radians,
        values.angB * radians,
        values.angL * radians,
        values.angR * radians,
      )
      gl.uniform3fv(uniforms.col, colorChannels(values.col))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      frameId = requestAnimationFrame(draw)
    }
    frameId = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(frameId)
      window.removeEventListener('resize', resize)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      gl.deleteShader(vertexShader)
      gl.deleteShader(fragmentShader)
    }
  }, [profile])

  const updateSetting = (key, value) => {
    setSettingsByProfile((current) => {
      const next = { ...current[profile], [key]: value }
      settingsRef.current = next
      return { ...current, [profile]: next }
    })
  }

  const startPanelDrag = (event) => {
    if (event.button !== 0 || !panelRef.current) return
    const rect = panelRef.current.getBoundingClientRect()
    dragRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      left: rect.left,
      top: rect.top,
      moved: false,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const movePanel = (event) => {
    const drag = dragRef.current
    if (!drag) return
    const dx = event.clientX - drag.pointerX
    const dy = event.clientY - drag.pointerY
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 5) return
    drag.moved = true
    const panel = panelRef.current
    setPanelPosition({
      left: Math.max(0, Math.min(window.innerWidth - panel.offsetWidth, drag.left + dx)),
      top: Math.max(0, Math.min(getSmallViewportHeight() - 40, drag.top + dy)),
    })
  }

  const resetSettings = () => {
    const defaults = { ...LIGHTING_PROFILES[profile] }
    setSettingsByProfile((current) => ({ ...current, [profile]: defaults }))
    settingsRef.current = defaults
  }

  const copySettings = async (targetProfile) => {
    const contents =
      targetProfile === 'desktop'
        ? `export const lightingDevMode = true\n\nexport const lightingConstants = ${JSON.stringify(settingsByProfile.desktop, null, 2)}\n`
        : `export const mobileLightingConstants = ${JSON.stringify(settingsByProfile.mobile, null, 2)}\n`
    const filename =
      targetProfile === 'desktop' ? 'src/lightingConstants.js' : 'src/mobileLightingConstants.js'

    try {
      await copyTextToClipboard(contents)
      setCopyStatus(`${targetProfile} lighting constants copied. Paste over ${filename}.`)
    } catch (error) {
      console.error(`Unable to copy the ${targetProfile} lighting constants:`, error)
      setCopyStatus('Copy failed. Allow clipboard access and try again.')
    }
  }

  const lightingCanvas = (
    <canvas
      ref={canvasRef}
      className={`lighting-canvas${profile === 'mobile' ? ' lighting-canvas--mobile' : ''}`}
      aria-hidden="true"
    />
  )

  return (
    <>
      {profile === 'mobile' ? lightingCanvas : createPortal(lightingCanvas, document.body)}
      {lightingDevMode && createPortal(
        <aside
          ref={panelRef}
          className={`lighting-panel${collapsed ? ' is-collapsed' : ''}`}
          style={panelPosition || undefined}
          aria-label="Blinds and lighting controls"
        >
          <div className="lighting-panel__header">
            <div
              className="lighting-panel__drag"
              onPointerDown={startPanelDrag}
              onPointerMove={movePanel}
              onPointerUp={() => { dragRef.current = null }}
              onPointerCancel={() => { dragRef.current = null }}
            >
              <span aria-hidden="true">☀</span> Blinds &amp; Wind
            </div>
            <button
              type="button"
              className="lighting-panel__icon-button"
              aria-label={collapsed ? 'Expand lighting controls' : 'Collapse lighting controls'}
              aria-expanded={!collapsed}
              onClick={() => setCollapsed((value) => !value)}
            >
              {collapsed ? '+' : '−'}
            </button>
            <button
              type="button"
              className="lighting-panel__night"
              aria-pressed={isNight}
              onClick={onToggleNight}
            >
              {isNight ? 'Day' : 'Night'}
            </button>
          </div>

          {!collapsed && (
            <div className="lighting-panel__body">
              {GROUPS.map(({ title, settings: controls }) => (
                <section className="lighting-panel__group" key={title}>
                  <h2>{title}</h2>
                  {controls.map(([key, label, min, max, step]) => (
                    <label className="lighting-control" key={key}>
                      <span>{label}</span>
                      <output>{settings[key].toFixed(step < 1 ? 2 : 0)}</output>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={settings[key]}
                        disabled={isNight && key === 'intensity'}
                        onChange={(event) => updateSetting(key, Number(event.target.value))}
                      />
                    </label>
                  ))}
                </section>
              ))}

              <label className="lighting-color">
                <span>Light colour</span>
                <input
                  type="color"
                  value={settings.col}
                  onChange={(event) => updateSetting('col', event.target.value)}
                />
              </label>
              <label className="lighting-guides">
                <input
                  type="checkbox"
                  checked={settings.guides}
                  onChange={(event) => updateSetting('guides', event.target.checked)}
                />
                <span>Show crop guides</span>
              </label>
              <button type="button" className="lighting-panel__gust" onClick={() => gustRef.current()}>
                Send a gust
              </button>
              <button type="button" className="lighting-panel__reset" onClick={resetSettings}>
                Reset defaults
              </button>
              <div className="lighting-panel__copy-actions">
                <button type="button" onClick={() => copySettings('desktop')}>
                  Copy desktop
                </button>
                <button type="button" onClick={() => copySettings('mobile')}>
                  Copy mobile
                </button>
              </div>
              {copyStatus && <p className="lighting-panel__status" role="status">{copyStatus}</p>}
              {graphicsError && <p className="lighting-panel__error" role="status">{graphicsError}</p>}
            </div>
          )}
        </aside>,
        document.body,
      )}
    </>
  )
}

export default LightingSystem