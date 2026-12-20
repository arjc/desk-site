import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { devicePositions, devMode } from './positionConstants.js'
import { mobileDevicePositions } from './mobilePositionConstants.js'
import './App.css'

const Jakaimpk = lazy(() => import('./device/jakaimpk/App.jsx'))
const Watch = lazy(() => import('./device/watch/App.jsx'))
const BusinessCard = lazy(() => import('./components/BusinessCard.jsx'))

const DEVICES = [
  { id: 'mpk', label: 'JAKAI MPK' },
  { id: 'watch', label: 'Watch' },
  { id: 'businessCard', label: 'Business card' },
]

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
  const stageRef = useRef(null)
  const draggingDevice = useRef(null)
  const layouts = profiles[activeProfile]

  useEffect(() => {
    const handleResize = () => setActiveProfile(getActiveProfile())
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  useEffect(() => {
    const moveDevice = (event) => {
      const drag = draggingDevice.current
      const stage = stageRef.current
      if (!drag || !stage) return

      const bounds = stage.getBoundingClientRect()
      if (!bounds.width || !bounds.height) return

      setProfiles((current) => ({
        ...current,
        [drag.profile]: {
          ...current[drag.profile],
          [drag.device]: {
            ...current[drag.profile][drag.device],
            x: clamp(
              ((event.clientX - drag.offsetX - bounds.left) / bounds.width) * 100,
              0,
              100,
            ),
            y: clamp(
              ((event.clientY - drag.offsetY - bounds.top) / bounds.height) * 100,
              0,
              100,
            ),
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

    const centerX = bounds.left + (bounds.width * layouts[device].x) / 100
    const centerY = bounds.top + (bounds.height * layouts[device].y) / 100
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
        ? `export const devMode = true\n\nexport const devicePositions = ${JSON.stringify(profiles.desktop, null, 2)}\n`
        : `export const mobileDevicePositions = ${JSON.stringify(profiles.mobile, null, 2)}\n`
    const destination =
      profile === 'desktop' ? 'src/positionConstants.js' : 'src/mobilePositionConstants.js'

    try {
      await navigator.clipboard.writeText(contents)
      setCopyStatus(
        `${profile === 'desktop' ? 'Desktop' : 'Mobile'} constants copied. Paste over ${destination}.${profile === 'desktop' ? ' Set devMode to false when done.' : ''}`,
      )
    } catch (error) {
      console.error(`Unable to copy the ${profile} device positions:`, error)
      setCopyStatus('Copy failed. Allow clipboard access and try again.')
    }
  }

  return (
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
              {DEVICES.map(({ id, label }) => (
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
                  {[
                    { key: 'x', label: 'Position X', min: 0, max: 100, suffix: '%' },
                    { key: 'y', label: 'Position Y', min: 0, max: 100, suffix: '%' },
                    { key: 'size', label: 'Size', min: 25, max: 160, suffix: '%' },
                    { key: 'rotation', label: 'Rotation', min: -180, max: 180, suffix: '°' },
                  ].map(({ key, label: controlLabel, min, max, suffix }) => (
                    <label className="layout-control" key={key}>
                      <span>{controlLabel}</span>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={key === 'x' || key === 'y' ? 0.1 : 1}
                        value={layouts[id][key]}
                        onChange={(event) => updateLayout(id, key, event.target.value)}
                      />
                      <output>{`${key === 'x' || key === 'y' ? layouts[id][key].toFixed(1) : layouts[id][key]}${suffix}`}</output>
                    </label>
                  ))}
                </fieldset>
              ))}
              <button type="button" className="layout-editor__reset" onClick={resetLayout}>
                Reset to constants
              </button>
            </div>
          )}
        </section>
      )}
    </main>
  )
}

export default App
