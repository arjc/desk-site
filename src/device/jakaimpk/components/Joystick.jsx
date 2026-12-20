function Joystick({ x, y }) {
  return (
    <div className="a jw" id="jw" style={{ position: 'absolute', left: x, top: y }}>
      <div className="L" />
      <div className="a jsh" id="jsh" />
      <div className="a jc" id="jc" />
    </div>
  )
}

export default Joystick
