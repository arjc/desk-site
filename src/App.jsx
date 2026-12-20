import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { devicePositions, devMode } from './positionConstants.js'
import { mobileDevicePositions } from './mobilePositionConstants.js'
import { copyTextToClipboard } from './copyTextToClipboard.js'
import LightingSystem from './components/LightingSystem.jsx'
import './App.css'

const Jakaimpk = lazy(() => import('./device/jakaimpk/App.jsx'))
const Watch = lazy(() => import('./device/watch/App.jsx'))
const BusinessCard = lazy(() => import('./components/BusinessCard.jsx'))

const DEVICES = [
  { id: 'mpk', label: 'JAKAI MPK' },
  { id: 'watch', label: 'Watch' },
  { id: 'businessCard', label: 'Business card' },
]

const PROFILE_CANVAS = {
  desktop: { width: 1126, height: 768 },
  mobile: { width: 390, height: 844 },
}
const DEVICE_WIDTHS = { mpk: 870, watch: 480, businessCard: 360 }
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const getActiveProfile = () =>
  window.matchMedia('(max-width: 760px)').matches ? 'mobile' : 'desktop'

function clonePositions() {
  return {
    desktop: {
      mpk: { ...devicePositions.mpk },
      watch: { ...devicePositions.watch },
      businessCard: { ...devicePositions.businessCard },
    },
    mobile: {
      mpk: { ...mobileDevicePositions.mpk },
      watch: { ...mobileDevicePositions.watch },
      businessCard: { ...mobileDevicePositions.businessCard },
    },
  }
}

function App() {
  const [profiles, setProfiles] = useState(clonePositions)
  const [activeProfile, setActiveProfile] = useState(getActiveProfile)
  const [editing, setEditing] = useState(false)
  const [controlsOpen, setControlsOpen] = useState(true)
  const [copyStatus, setCopyStatus] = useState('')
  const [isNight, setIsNight] = useState(false)
  const stageRef = useRef(null)
  const draggingDevice = useRef(null)
  const layouts = profiles[activeProfile]

  useEffect(() => {
    const handleResize = () => setActiveProfile(getActiveProfile())
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    document.body.dataset.night = String(isNight)
    return () => {
      delete document.body.dataset.night
    }
  }, [isNight])

  useEffect(() => {
    const moveDevice = (event) => {
      const drag = draggingDevice.current
      const stage = stageRef.current
      if (!drag || !stage) return

      const bounds = stage.getBoundingClientRect()
      if (!bounds.width || !bounds.height) return
      const canvas = PROFILE_CANVAS[drag.profile]

      setProfiles((current) => ({
        ...current,
        [drag.profile]: {
          ...current[drag.profile],
          [drag.device]: {
            ...current[drag.profile][drag.device],
            x: clamp(event.clientX - drag.offsetX - bounds.left, 0, canvas.width),
            y: clamp(event.clientY - drag.offsetY - bounds.top, 0, canvas.height),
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
    setProfiles((current) => ({
      ...current,
      [activeProfile]: {
        ...current[activeProfile],
        [device]: { ...current[activeProfile][device], [key]: nextValue },
      },
    }))
  }

  const startDrag = (device, event) => {
    event.preventDefault()
    event.stopPropagation()
    setCopyStatus('')
    const bounds = stageRef.current?.getBoundingClientRect()
    if (!bounds) return

    const centerX = bounds.left + layouts[device].x
    const centerY = bounds.top + layouts[device].y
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
    const contents =
      profile === 'desktop'
        ? `// x/y are fixed CSS pixels; size is the unrotated rendered width in CSS pixels.\nexport const devMode = true\n\nexport const devicePositions = ${JSON.stringify(profiles.desktop, null, 2)}\n`
        : `// x/y are fixed CSS pixels; size is the unrotated rendered width in CSS pixels.\nexport const mobileDevicePositions = ${JSON.stringify(profiles.mobile, null, 2)}\n`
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

  return (
    <>
      <LightingSystem
        isNight={isNight}
        onToggleNight={() => setIsNight((night) => !night)}
        profile={activeProfile}
      />
      <main className="main-stage" ref={stageRef}>
        {layouts.mpk.visible && (
          <Suspense fallback={null}>
            <Jakaimpk
              embedded
              editing={devMode && editing}
              layout={layouts.mpk}
              onDragStart={(event) => startDrag('mpk', event)}
            />
          </Suspense>
        )}
        {layouts.watch.visible && (
          <Suspense fallback={null}>
            <Watch
              embedded
              editing={devMode && editing}
              layout={layouts.watch}
              onDragStart={(event) => startDrag('watch', event)}
            />
          </Suspense>
        )}
        {layouts.businessCard.visible && (
          <Suspense fallback={null}>
            <BusinessCard
              layout={layouts.businessCard}
              editing={devMode && editing}
              onDragStart={(event) => startDrag('businessCard', event)}
            />
          </Suspense>
        )}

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
                Copy desktop
              </button>
              <button
                type="button"
                className="layout-editor__copy"
                onClick={() => copyConstants('mobile')}
              >
                Copy mobile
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