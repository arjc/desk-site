import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { devicePositions, devMode } from './positionConstants.js'
import { mobileDevicePositions } from './mobilePositionConstants.js'
import { copyTextToClipboard } from './copyTextToClipboard.js'
import LightingSystem from './components/LightingSystem.jsx'
import { stickyNotes } from './stickyNoteConstants.js'
import { getSmallViewportHeight } from './smallViewport.js'
import backgroundImage from './assets/bg.png'
import nightBackgroundImage from './assets/bgnight.png'
import './App.css'

const Jakaimpk = lazy(() => import('./device/jakaimpk/App.jsx'))
const Watch = lazy(() => import('./device/watch/App.jsx'))
const BusinessCard = lazy(() => import('./components/BusinessCard.jsx'))
const StickyNote = lazy(() => import('./components/StickyNote.jsx'))

const STICKY_NOTES = stickyNotes
const STICKY_NOTE_IDS = new Set(STICKY_NOTES.map(({ id }) => id))
const DEVICES = [
  { id: 'mpk', label: 'JAKAI MPK' },
  { id: 'watch', label: 'Watch' },
  { id: 'businessCard', label: 'Business card' },
  ...STICKY_NOTES.map(({ id }, index) => ({ id, label: `Sticky note ${index + 1}` })),
]

const PROFILE_CANVAS = {
  desktop: { width: 1126, height: 768 },
  mobile: { width: 390, height: 844 },
}
const DEVICE_WIDTHS = {
  mpk: 870,
  watch: 480,
  businessCard: 360,
  ...Object.fromEntries(STICKY_NOTES.map(({ id, desktop }) => [id, desktop.size])),
}
const MOBILE_AUTO_ZOOM = 2
const INITIAL_DEVICE_PIXEL_RATIO = window.devicePixelRatio || 1
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const getActiveProfile = () =>
  window.innerWidth * ((window.devicePixelRatio || 1) / INITIAL_DEVICE_PIXEL_RATIO) <= 760
    ? 'mobile'
    : 'desktop'

function SceneReady({ onReady }) {
  useEffect(() => {
    let secondFrame
    const firstFrame = requestAnimationFrame(() => {
      secondFrame = requestAnimationFrame(onReady)
    })
    return () => {
      cancelAnimationFrame(firstFrame)
      cancelAnimationFrame(secondFrame)
    }
  }, [onReady])

  return null
}

function cloneProfilePositions(positions, profile) {
  return {
    mpk: { ...positions.mpk },
    watch: { ...positions.watch },
    businessCard: { ...positions.businessCard },
    ...Object.fromEntries(
      STICKY_NOTES.map((note) => [
        note.id,
        {
          ...note[profile],
          color: note.color,
          seed: note.seed,
          folds: note.folds,
          tears: note.tears,
        },
      ]),
    ),
  }
}

function clonePositions() {
  return {
    desktop: cloneProfilePositions(devicePositions, 'desktop'),
    mobile: cloneProfilePositions(mobileDevicePositions, 'mobile'),
  }
}

function App() {
  const [profiles, setProfiles] = useState(clonePositions)
  const [activeProfile, setActiveProfile] = useState(getActiveProfile)
  const [viewport, setViewport] = useState(() => ({
    width: window.innerWidth,
    height: getSmallViewportHeight(),
  }))
  const [mobileCamera, setMobileCamera] = useState({ scale: 1, x: 0, y: 0 })
  const [autoZooming, setAutoZooming] = useState(false)
  const [sceneComponentsReady, setSceneComponentsReady] = useState(false)
  const [assetsReady, setAssetsReady] = useState(false)
  const [loadingState, setLoadingState] = useState('loading')
  const [loadingError, setLoadingError] = useState('')
  const [editing, setEditing] = useState(false)
  const [controlsOpen, setControlsOpen] = useState(true)
  const [copyStatus, setCopyStatus] = useState('')
  const [isNight, setIsNight] = useState(false)
  const stageRef = useRef(null)
  const sceneRef = useRef(null)
  const draggingDevice = useRef(null)
  const mobileCameraRef = useRef(mobileCamera)
  const pinchRef = useRef(null)
  const layouts = profiles[activeProfile]
  const sceneCanvas = PROFILE_CANVAS[activeProfile]
  const markSceneComponentsReady = useCallback(() => {
    setSceneComponentsReady(true)
  }, [])
  const fitScale = Math.min(
    viewport.width / sceneCanvas.width,
    viewport.height / sceneCanvas.height,
  )
  const sceneScale = fitScale
  const sceneStageHeight =
    activeProfile === 'mobile'
      ? Math.max(viewport.height, viewport.height * mobileCamera.scale + mobileCamera.y)
      : viewport.height

  useEffect(() => {
    const handleResize = () => {
      setActiveProfile(getActiveProfile())
      setViewport({ width: window.innerWidth, height: getSmallViewportHeight() })
    }
    window.addEventListener('resize', handleResize)
    window.visualViewport?.addEventListener('resize', handleResize)
    return () => {
      window.removeEventListener('resize', handleResize)
      window.visualViewport?.removeEventListener('resize', handleResize)
    }
  }, [])

  useEffect(() => {
    if (activeProfile !== 'mobile' || loadingState !== 'hidden') return undefined

    let timer
    const frame = requestAnimationFrame(() => {
      const stage = stageRef.current
      if (!stage) return

      const scale = MOBILE_AUTO_ZOOM
      const next = {
        scale,
        x: (stage.clientWidth * (1 - scale)) / 2,
        y: 0,
      }
      mobileCameraRef.current = next
      setAutoZooming(true)
      setMobileCamera(next)
      timer = window.setTimeout(() => setAutoZooming(false), 1300)
    })

    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [activeProfile, loadingState])

  useEffect(() => {
    let cancelled = false
    const loadImage = (src) =>
      new Promise((resolve, reject) => {
        const image = new Image()
        image.onload = () => {
          if (typeof image.decode === 'function') {
            image.decode().then(resolve, reject)
          } else {
            resolve()
          }
        }
        image.onerror = () => reject(new Error(`Unable to load scene image: ${src}`))
        image.src = src
      })

    Promise.all([loadImage(backgroundImage), loadImage(nightBackgroundImage)])
      .then(() => {
        if (!cancelled) setAssetsReady(true)
      })
      .catch((error) => {
        console.error('Unable to load the scene images:', error)
        if (!cancelled) setLoadingError('Unable to load the page. Please refresh.')
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!sceneComponentsReady || !assetsReady || loadingError) return undefined

    let timer
    const frame = requestAnimationFrame(() => {
      const loader = document.getElementById('initial-loading-screen')
      loader?.classList.add('is-fading')
      timer = window.setTimeout(() => {
        loader?.remove()
        setLoadingState('hidden')
      }, 600)
    })
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [assetsReady, loadingError, sceneComponentsReady])

  useEffect(() => {
    if (!loadingError) return
    const loader = document.getElementById('initial-loading-screen')
    if (loader) loader.textContent = loadingError
  }, [loadingError])

  useEffect(() => {
    const stage = stageRef.current
    if (activeProfile !== 'mobile' || !stage) return undefined

    const getTouchGeometry = (touches) => {
      const first = touches[0]
      const second = touches[1]
      const rect = stage.getBoundingClientRect()
      const x = (first.clientX + second.clientX) / 2 - rect.left
      const y = (first.clientY + second.clientY) / 2 - rect.top
      return {
        x,
        y,
        distance: Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY),
      }
    }

    const startPinch = (event) => {
      if (event.touches.length !== 2) return
      event.preventDefault()
      const current = mobileCameraRef.current
      const geometry = getTouchGeometry(event.touches)
      pinchRef.current = {
        distance: Math.max(geometry.distance, 1),
        scale: current.scale,
        focusX: (geometry.x - current.x) / current.scale,
        focusY: (geometry.y - current.y) / current.scale,
      }
    }

    const movePinch = (event) => {
      const pinch = pinchRef.current
      if (!pinch || event.touches.length < 2) return
      event.preventDefault()

      const geometry = getTouchGeometry(event.touches)
      const scale = clamp(pinch.scale * geometry.distance / pinch.distance, 1, 4)
      const width = stage.clientWidth
      const x = clamp(geometry.x - pinch.focusX * scale, width * (1 - scale), 0)
      const y = clamp(
        geometry.y - pinch.focusY * scale,
        viewport.height * (1 - scale),
        0,
      )
      const next = { scale, x, y }
      mobileCameraRef.current = next
      setMobileCamera(next)
    }

    const endPinch = (event) => {
      if (event.touches.length < 2) pinchRef.current = null
    }

    const pinchWheel = (event) => {
      if (!event.ctrlKey) return
      event.preventDefault()

      const current = mobileCameraRef.current
      const rect = stage.getBoundingClientRect()
      const x = event.clientX - rect.left
      const y = event.clientY - rect.top
      const scale = clamp(current.scale * Math.exp(-event.deltaY * 0.002), 1, 4)
      const next = {
        scale,
        x: clamp(x - ((x - current.x) / current.scale) * scale, stage.clientWidth * (1 - scale), 0),
        y: clamp(y - ((y - current.y) / current.scale) * scale, viewport.height * (1 - scale), 0),
      }
      mobileCameraRef.current = next
      setMobileCamera(next)
    }

    stage.addEventListener('touchstart', startPinch, { passive: false })
    stage.addEventListener('touchmove', movePinch, { passive: false })
    stage.addEventListener('touchend', endPinch)
    stage.addEventListener('touchcancel', endPinch)
    stage.addEventListener('wheel', pinchWheel, { passive: false })

    return () => {
      stage.removeEventListener('touchstart', startPinch)
      stage.removeEventListener('touchmove', movePinch)
      stage.removeEventListener('touchend', endPinch)
      stage.removeEventListener('touchcancel', endPinch)
      stage.removeEventListener('wheel', pinchWheel)
    }
  }, [activeProfile, viewport.height])

  useEffect(() => {
    document.body.dataset.night = String(isNight)
    document.body.dataset.profile = activeProfile
    document.documentElement.dataset.profile = activeProfile
    return () => {
      delete document.body.dataset.night
      delete document.body.dataset.profile
      delete document.documentElement.dataset.profile
    }
  }, [isNight, activeProfile])

  useEffect(() => {
    const moveDevice = (event) => {
      const drag = draggingDevice.current
      const scene = sceneRef.current
      if (!drag || !scene) return

      const bounds = scene.getBoundingClientRect()
      if (!bounds.width || !bounds.height) return
      const canvas = PROFILE_CANVAS[drag.profile]
      const scale = bounds.width / canvas.width

      setProfiles((current) => ({
        ...current,
        [drag.profile]: {
          ...current[drag.profile],
          [drag.device]: {
            ...current[drag.profile][drag.device],
            x: clamp((event.clientX - drag.offsetX - bounds.left) / scale, 0, canvas.width),
            y: clamp((event.clientY - drag.offsetY - bounds.top) / scale, 0, canvas.height),
          },
        },
      }))
    }
    const stopDrag = () => {
      draggingDevice.current = null
    }

    window.addEventListener('pointermove', moveDevice)
    window.addEventListener('pointerup', stopDrag)
    window.addEventListener('pointercancel', stopDrag)
    return () => {
      window.removeEventListener('pointermove', moveDevice)
      window.removeEventListener('pointerup', stopDrag)
      window.removeEventListener('pointercancel', stopDrag)
    }
  }, [])

  const updateLayout = (device, key, value) => {
    setCopyStatus('')
    const nextValue = key === 'visible' ? value : Number(value)
    const updateProfile = (current, profile) => ({
      ...current[profile],
      [device]: {
        ...current[profile][device],
        [key]: nextValue,
      },
    })

    setProfiles((current) => {
      if (STICKY_NOTE_IDS.has(device) && (key === 'folds' || key === 'tears')) {
        return {
          desktop: updateProfile(current, 'desktop'),
          mobile: updateProfile(current, 'mobile'),
        }
      }

      return {
        ...current,
        [activeProfile]: updateProfile(current, activeProfile),
      }
    })
  }

  const startDrag = (device, event) => {
    event.preventDefault()
    event.stopPropagation()
    setCopyStatus('')
    const bounds = sceneRef.current?.getBoundingClientRect()
    if (!bounds) return
    const scale = bounds.width / PROFILE_CANVAS[activeProfile].width

    const centerX = bounds.left + layouts[device].x * scale
    const centerY = bounds.top + layouts[device].y * scale
    draggingDevice.current = {
      device,
      profile: activeProfile,
      offsetX: event.clientX - centerX,
      offsetY: event.clientY - centerY,
    }
  }

  const resetLayout = () => {
    setProfiles(clonePositions())
    setCopyStatus('')
  }

  const copyConstants = async (profile) => {
    const positions = Object.fromEntries(
      Object.entries(profiles[profile]).filter(([id]) => !STICKY_NOTE_IDS.has(id)),
    )
    const contents =
      profile === 'desktop'
        ? `// x/y and size are measured in the 1126x768 desktop scene canvas.\nexport const devMode = true\n\nexport const devicePositions = ${JSON.stringify(positions, null, 2)}\n`
        : `// x/y and size are measured in the 390x844 mobile scene canvas.\nexport const mobileDevicePositions = ${JSON.stringify(positions, null, 2)}\n`
    const destination =
      profile === 'desktop' ? 'src/positionConstants.js' : 'src/mobilePositionConstants.js'

    try {
      await copyTextToClipboard(contents)
      setCopyStatus(
        `${profile === 'desktop' ? 'Desktop' : 'Mobile'} constants copied. Paste over ${destination}.${profile === 'desktop' ? ' Set devMode to false when done.' : ''}`,
      )
    } catch (error) {
      console.error(`Unable to copy the ${profile} device positions:`, error)
      setCopyStatus('Copy failed. Allow clipboard access and try again.')
    }
  }

  const copyStickyNoteConstants = async () => {
    const noteLayouts = STICKY_NOTES.map(({ id, text, color, seed }) => {
      const toPlacement = (layout) => ({
        visible: layout.visible,
        x: layout.x,
        y: layout.y,
        size: layout.size,
        rotation: layout.rotation,
      })
      return {
        id,
        text,
        color,
        seed,
        folds: profiles.desktop[id].folds,
        tears: profiles.desktop[id].tears,
        desktop: toPlacement(profiles.desktop[id]),
        mobile: toPlacement(profiles.mobile[id]),
      }
    })
    const contents = `export const stickyNotes = ${JSON.stringify(noteLayouts, null, 2)}\n`

    try {
      await copyTextToClipboard(contents)
      setCopyStatus('Sticky note settings copied. Paste over src/stickyNoteConstants.js.')
    } catch (error) {
      console.error('Unable to copy sticky note settings:', error)
      setCopyStatus('Copy failed. Allow clipboard access and try again.')
    }
  }

  const sceneContent = (
    <>
      <LightingSystem
        isNight={isNight}
        onToggleNight={() => setIsNight((night) => !night)}
        profile={activeProfile}
      />
      <Suspense fallback={null}>
        <div
          className="scene-canvas"
          ref={sceneRef}
          style={{
            '--scene-width': `${sceneCanvas.width}px`,
            '--scene-height': `${sceneCanvas.height}px`,
            '--scene-scale': sceneScale,
          }}
        >
          {layouts.mpk.visible && (
            <Jakaimpk
              embedded
              editing={devMode && editing}
              layout={layouts.mpk}
              onDragStart={(event) => startDrag('mpk', event)}
            />
          )}
          {layouts.watch.visible && (
            <Watch
              embedded
              editing={devMode && editing}
              layout={layouts.watch}
              onDragStart={(event) => startDrag('watch', event)}
            />
          )}
          {layouts.businessCard.visible && (
            <BusinessCard
              layout={layouts.businessCard}
              editing={devMode && editing}
              onDragStart={(event) => startDrag('businessCard', event)}
            />
          )}
          {STICKY_NOTES.map(({ id, text }) => {
            const layout = layouts[id]
            return layout.visible && (
              <StickyNote
                key={id}
                layout={layout}
                editing={devMode && editing}
                onDragStart={(event) => startDrag(id, event)}
                text={text}
                color={layout.color}
                seed={layout.seed}
                folds={layout.folds}
                tears={layout.tears}
              />
            )
          })}
          <SceneReady onReady={markSceneComponentsReady} />
        </div>
      </Suspense>
    </>
  )

  return (
    <>
      <main
        ref={stageRef}
        className={`main-stage${activeProfile === 'mobile' ? ' main-stage--mobile' : ''}${autoZooming ? ' is-auto-zooming' : ''}`}
        style={{
          '--scene-stage-height': `${sceneStageHeight}px`,
        }}
      >
        {activeProfile === 'mobile' ? (
          <div
            className={`mobile-scene${autoZooming ? ' is-auto-zooming' : ''}`}
            style={{
              '--mobile-camera-scale': mobileCamera.scale,
              '--mobile-camera-x': `${mobileCamera.x}px`,
              '--mobile-camera-y': `${mobileCamera.y}px`,
            }}
          >
            {sceneContent}
          </div>
        ) : sceneContent}

        {devMode && (
          <section className="layout-editor" aria-label="Device layout editor">
            <div className="layout-editor__actions">
              <button
                type="button"
                className="layout-editor__toggle"
                aria-expanded={editing}
                onClick={() => setEditing((current) => !current)}
              >
                {editing ? 'Done editing' : 'Edit device layout'}
              </button>
              <button
                type="button"
                className="layout-editor__copy"
                onClick={() => copyConstants('desktop')}
              >
                desktop
              </button>
              <button
                type="button"
                className="layout-editor__copy"
                onClick={() => copyConstants('mobile')}
              >
                mobile
              </button>
              <button
                type="button"
                className="layout-editor__copy"
                onClick={copyStickyNoteConstants}
              >
                Copy sticky notes
              </button>
              {editing && (
                <button
                  type="button"
                  className="layout-editor__toggle"
                  aria-expanded={controlsOpen}
                  onClick={() => setControlsOpen((current) => !current)}
                >
                  {controlsOpen ? 'Hide controls' : 'Show controls'}
                </button>
              )}
            </div>

            {copyStatus && (
              <p className="layout-editor__status" aria-live="polite">
                {copyStatus}
              </p>
            )}

            {editing && controlsOpen && (
              <div className="layout-editor__panel">
                <p className="layout-editor__help">
                  Editing {activeProfile} positions. Hide controls to drag devices by their handles.
                </p>
                {DEVICES.map(({ id, label }) => {
                  const canvas = PROFILE_CANVAS[activeProfile]
                  const controls = [
                    { key: 'x', label: 'Position X', min: 0, max: canvas.width, suffix: 'px' },
                    { key: 'y', label: 'Position Y', min: 0, max: canvas.height, suffix: 'px' },
                    {
                      key: 'size',
                      label: 'Width',
                      min: Math.round(DEVICE_WIDTHS[id] * 0.1),
                      max: Math.round(DEVICE_WIDTHS[id] * 1.6),
                      suffix: 'px',
                    },
                    { key: 'rotation', label: 'Rotation', min: -180, max: 180, suffix: '°' },
                    ...(id.startsWith('stickyNote')
                      ? [
                          { key: 'folds', label: 'Folds', min: 0, max: 8, suffix: '' },
                          { key: 'tears', label: 'Tear lines', min: 0, max: 5, suffix: '' },
                        ]
                      : []),
                  ]

                  return (
                    <fieldset className="layout-device" key={id}>
                      <legend>{label}</legend>
                      <label className="layout-visibility">
                        <input
                          type="checkbox"
                          checked={layouts[id].visible}
                          onChange={(event) => updateLayout(id, 'visible', event.target.checked)}
                        />
                        <span>{`Show on ${activeProfile}`}</span>
                      </label>
                      {controls.map(({ key, label: controlLabel, min, max, suffix }) => (
                        <label className="layout-control" key={key}>
                          <span>{controlLabel}</span>
                          <input
                            type="range"
                            min={min}
                            max={max}
                            step="1"
                            value={layouts[id][key]}
                            onChange={(event) => updateLayout(id, key, event.target.value)}
                          />
                          <output>{`${key === 'rotation' ? layouts[id][key] : layouts[id][key].toFixed(1)}${suffix}`}</output>
                        </label>
                      ))}
                    </fieldset>
                  )
                })}
                <button type="button" className="layout-editor__reset" onClick={resetLayout}>
                  Reset to constants
                </button>
              </div>
            )}
          </section>
        )}
      </main>
    </>
  )
}

export default App