import { useState } from "react";
import "./EventImage.css";

// Shows the event's picture, or a coloured block with the category letter when there is none
function EventImage({ event, className = "" }) {
  const [failed, setFailed] = useState(false);

  if (event.imageUrl && !failed) {
    return (
      <img
        className={"event-image " + className}
        src={event.imageUrl}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    );
  }

  const letter = (event.category && event.category.name ? event.category.name[0] : "E").toUpperCase();
  return (
    <div className={"event-image event-image-fallback tone-" + (event.id % 4) + " " + className} aria-hidden="true">
      {letter}
    </div>
  );
}

export default EventImage;