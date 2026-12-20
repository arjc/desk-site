import PositionedLabel from './PositionedLabel.jsx'

function RotaryKnob({ index, x, y, size = 52 }) {
  const ticks = Array.from({ length: 11 }, (_, tick) => {
    const angle = (-135 + 27 * tick) * Math.PI / 180
    return {
      tick,
      transform: `translate(${Math.sin(angle) * 35}px,${-Math.cos(angle) * 35}px)`,
    }
  })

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
        {/* {ticks.map(({ tick, transform }) => (
          <div
            className="kt"
            key={tick}
            style={{ margin: '-1px 0 0 -1px', transform }}
          />
        ))} */}
        <div className="kr">
          <div className="kg" />
          <div className="kc" />
          {/* <div className="ki" /> */}
        </div>
      </div>
    </>
  )
}

export default RotaryKnob
