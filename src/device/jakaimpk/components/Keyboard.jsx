import PositionedLabel from './PositionedLabel.jsx'

const WHITE_KEYS = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24]
const BLACK_KEYS = [
  [0, 1],
  [1, 3],
  [3, 6],
  [4, 8],
  [5, 10],
  [7, 13],
  [8, 15],
  [10, 18],
  [11, 20],
  [12, 22],
]
const KEY_LABELS = ['CC', 'PROG', 'CH', '', 'OCT', 'TIME DIV', 'SWING', 'TEMPO', '', 'LATCH']

function Keyboard({ x = 36, y = 262, whiteKeyWidth = 52, spacing = 53 }) {
  return (
    <>
      {WHITE_KEYS.map((semitone, index) => (
        <div key={semitone}>
          <div
            className="wk"
            data-s={semitone}
            style={{ left: x + index * spacing, top: y, width: whiteKeyWidth }}
          />
          {KEY_LABELS[index] && (
            <PositionedLabel
              text={KEY_LABELS[index]}
              x={x + index * spacing}
              y={246}
              width={whiteKeyWidth}
              fontSize={5.5}
              style={{ color: '#888' }}
            />
          )}
        </div>
      ))}
      {BLACK_KEYS.map(([whiteIndex, semitone]) => (
        <div
          className="bk"
          data-s={semitone}
          key={semitone}
          style={{ left: x + (whiteIndex + 1) * spacing - 15 - 0.5, top: y }}
        />
      ))}
    </>
  )
}

export default Keyboard
