import PositionedLabel from './PositionedLabel.jsx'

function RotaryKnob({ index, x, y, size = 52 }) {
  return (
    <>
      <PositionedLabel
        text={`K${index + 1}`}
        x={x - 38}
        y={y - 38}
        width={52}
        style={{ textAlign: 'left' }}
      />
      <div
        className="a kn"
        data-i={index}
        role="slider"
        aria-label={`Knob ${index + 1}`}
        style={{ left: x - size / 1.5, top: y - size / 1.5, width: size, height: size }}
      >
        <div className="kr">
          <div className="kg" />
          <div className="kc" />
          <div className="ki" />
        </div>
      </div>
    </>
  )
}

export default RotaryKnob
