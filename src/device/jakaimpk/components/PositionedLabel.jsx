function PositionedLabel({ text, x, y, width, fontSize = 7, className = '', style = {} }) {
  return (
    <div
      className={`lbl ${className}`}
      style={{ left: x, top: y, width, fontSize, ...style }}
    >
      {text}
    </div>
  )
}

export default PositionedLabel
