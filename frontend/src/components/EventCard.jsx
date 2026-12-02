import { Link } from "react-router-dom";
import EventImage from "./EventImage";
import Icon from "./Icons";
import { formatDate, formatTime, formatPrice } from "../lib/format";
import "./EventCard.css";

// One event in a grid. The whole card is a link to the details page.
function EventCard({ event }) {
  const price =
    event.minPriceCents === null
      ? "No tickets yet"
      : event.minPriceCents === 0
        ? "Free"
        : "From " + formatPrice(event.minPriceCents);

  return (
    <Link to={"/events/" + event.id} className="ecard">
      <div className="ecard-media">
        <EventImage event={event} />
        <span className="badge ecard-category">{event.category.name}</span>
        {event.soldOut && <span className="badge badge-bad ecard-soldout">Sold out</span>}
      </div>

      <div className="ecard-body">
        <p className="ecard-date">
          <Icon name="calendar" size={16} />
          {formatDate(event.startsAt)} at {formatTime(event.startsAt)}
        </p>
        <h3>{event.title}</h3>
        <p className="ecard-place">
          <Icon name="pin" size={16} />
          {event.venue}, {event.city}
        </p>
        <p className="ecard-price">{price}</p>
      </div>
    </Link>
  );
}

export default EventCard;