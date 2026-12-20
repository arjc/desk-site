import DrumPad from './DrumPad.jsx'
import InstrumentButton from './InstrumentButton.jsx'
import Joystick from './Joystick.jsx'
import Keyboard from './Keyboard.jsx'
import OledDisplay from './OledDisplay.jsx'
import PositionedLabel from './PositionedLabel.jsx'
import RotaryKnob from './RotaryKnob.jsx'

let fuckingOffset = 15, fuckingGap = 5;

let leftyoff = - 30;

const BUTTONS = [
  { id: 'arp', label: 'ON / OFF', x: 40, y: leftyoff + 124, width: 40, height: 26 },
  { id: 'tap', label: 'TAP TEMPO', x: 93, y: leftyoff + 124, width: 40, height: 26 },

  { id: 'om', label: 'OCT −', x: 40, y: leftyoff + 156 + 2, width: 40, height: 26 },
  { id: 'op', label: 'OCT +', x: 93, y: leftyoff + 156 + 2, width: 40, height: 26 },
  { id: 'psel', label: 'PROG', x: 40, y: leftyoff + 188 + 2, width: 40, height: 26 },
  { id: 'cc', label: 'CC', x: 93, y: leftyoff + 188 + 2  , width: 40, height: 26 },

  { id: 'rep', label: 'REP', x: 680 + fuckingOffset, y: 40, width: 32, height: 20 },
  { id: 'full', label: 'FULL', x: 716 + fuckingOffset + fuckingGap * 1, y: 40, width: 32, height: 20 },
  { id: 'l16', label: 'LOCK', x: 752 + fuckingOffset + fuckingGap * 2, y: 40, width: 32, height: 20 },
  { id: 'bank', label: 'BANK', x: 788 + fuckingOffset + fuckingGap * 3, y: 40, width: 32, height: 20 },
]

const PADS = Array.from({ length: 8 }, (_, index) => ({
  index,
  x: 160 + (index % 4) * 92,
  y: index < 4 ? 120 : 21,
  color: ['#ff2a1a', '#ffffff', '#ff2a1a', '#ffffff', '#ffffff', '#ff2a1a', '#ffffff', '#ff2a1a'][index],
}))

const KNOBS = Array.from({ length: 8 }, (_, index) => ({
  index,
  x: 570 + (index % 4) * 82,
  y: index < 4 ? 136 : 200,
}))

function Instrument({ layout, editing = false, onDragStart }) {
  return (
    <div
      id="stage"
      className={editing ? 'is-editing' : ''}
      style={
        layout
          ? {
              left: `${layout.x}px`,
              top: `${layout.y}px`,
              transform: `translate(-50%, -50%) rotate(${layout.rotation}deg) scale(${layout.size / 870})`,
              transformOrigin: 'center center',
              pointerEvents: editing ? 'none' : 'auto',
            }
          : undefined
      }
    >
      {editing && (
        <button type="button" className="device-drag-handle" onPointerDown={onDragStart}>
          Move MPK
        </button>
      )}
      <div id="wrap">
        <div id="unit">
          <div className="a panel" />
          <div className="a bed" />
          <div className="a rail" style={{ left: 0 }} />
          <div className="a rail" style={{ left: 863 }} />

          <Joystick x={65} y={15} />
          <PositionedLabel text="ARPEGGIATOR" x={35} y={80} width={106} fontSize={6.5} />
          <PositionedLabel text="PAD CONTROLS" x={705} y={23} width={134} fontSize={6.5} />
          <OledDisplay x={529} y={15} />

          <div className="a logo" style={{ left: 44, top: 210 + 0x3, font: '700 17px Arial', transform: 'scaleX(1.7)', transformOrigin: 'left center' }}>
            JAKAI
          </div>
          <div className="a logo" style={{ left: 44, top: 230 + 0x3, font: '900 5.5px Arial', letterSpacing: 3.55, color: '#bbb', marginTop: -3 }}>
            PROFESSIONAL
          </div>
          <div className="a logo" style={{ left: 159, top: 205, font: '700 33px Arial', letterSpacing: -0.5 }}>
            MPK<span style={{ fontWeight: 300, fontStyle: 'italic' }}> mini</span>{' '}
            <span style={{ font: '700 9px Arial', background: '#d6191d', padding: '2px 4px', borderRadius: 2, verticalAlign: 6, letterSpacing: 0.5 }}>
              MK3
            </span>
          </div>

          <div className="a" aria-hidden="true" style={{ left: 34, top: 90.5, width: 105, height: 34, boxSizing: 'border-box', border: '1px solid #777', borderRadius: 3, pointerEvents: 'none' }} />
          <div className="a" aria-hidden="true" style={{ left: 80, top: 106.5, width: 13, height: 1, background: '#777', pointerEvents: 'none' }} />
          {BUTTONS.map((button) => <InstrumentButton key={button.id} {...button} />)}
          {PADS.map((pad) => <DrumPad key={pad.index} {...pad} />)}
          {KNOBS.map((knob) => <RotaryKnob key={knob.index} {...knob} />)}
          <Keyboard />
        </div>
      </div>  
    </div>
  )
}

export default Instrument
