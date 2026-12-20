import PositionedLabel from './PositionedLabel.jsx'

function InstrumentButton({ id, label, x, y, width, height, caption }) {
  return (
    <>
      <a
        className="a btn"
        data-k={id}
        aria-label={caption || label}
        role="button"
        style={{ left: x, top: y, width, height }}
      >
        <span data-text={label}>{label}</span>
        <div className="L" />
      </a>
      {caption && (
        <PositionedLabel
          text={caption}
          x={x - 4}
          y={y + 24}
          width={width + 8}
          fontSize={5.5}
          style={{ whiteSpace: 'normal', lineHeight: 1.1 }}
        />
      )}
    </>
  )
}

export default InstrumentButton
