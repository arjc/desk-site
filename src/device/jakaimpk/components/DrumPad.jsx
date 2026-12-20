import PositionedLabel from './PositionedLabel.jsx'

function DrumPad({ index, x, y, size = 82, color }) {
  return (
    <>
      <PositionedLabel text={`PAD ${index + 1}`} x={x - 29} y={y - 14} width={size} />
      <div
        className="a pad"
        data-i={index}
        role="button"
        aria-label={`Pad ${index + 1}`}
        style={{ left: x, top: y, width: size, height: size, '--pad-color': color }}
      >
        <div className="L rim" />
        <div className="L fill" />
      </div>
    </>
  )
}

export default DrumPad
