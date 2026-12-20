function OledDisplay({ x = 0, y = 0 }) {
  return (
    <div className="a oled" style={{ position: 'absolute', left: x, top: y }}>
      <canvas id="oled" width="256" height="80" />
    </div>
  )
}

export default OledDisplay
