import './BusinessCard.css'

const CARD_DETAILS = {
  name: 'Arjun M Liji',
  role: 'Founder & CEO',
  phone: 'arjcwo@gmail.com',
  company: 'JackHammer',
  specialty: 'Cloud infrastructure',
  address: 'Pullikillam W, Chembumukku, Kakkanad W, Kochi, KL',
  pin: '682021',
}

function BusinessCard({ layout, editing = false, onDragStart }) {
  return (
    <div
      className="business-card-layer"
      style={{
        left: `${layout.x}px`,
        top: `${layout.y}px`,
        transform: `translate(-50%, -50%) rotate(${layout.rotation}deg) scale(${layout.size / 360})`,
      }}
    >
      {editing && (
        <button type="button" className="device-drag-handle" onPointerDown={onDragStart}>
          Move card
        </button>
      )}
      <article className="business-card" aria-label={`Business card for ${CARD_DETAILS.name}`}>
        <p className="business-card__phone business-card__ink">{CARD_DETAILS.phone}</p>
        <div className="business-card__company">
          <p className="business-card__company-name business-card__ink">{CARD_DETAILS.company}</p>
          <p className="business-card__specialty business-card__ink">{CARD_DETAILS.specialty}</p>
        </div>
        <div className="business-card__identity">
          <h2 className="business-card__name business-card__ink">{CARD_DETAILS.name}</h2>
          <p className="business-card__role business-card__ink">{CARD_DETAILS.role}</p>
        </div>
        <p className="business-card__address business-card__ink">
          {CARD_DETAILS.address} <span>· PIN {CARD_DETAILS.pin}</span>
        </p>
      </article>
    </div>
  )
}

export default BusinessCard
