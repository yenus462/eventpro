import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

// When the visitor moves to another page: scroll to the top and move keyboard focus to the
// main content. Only the path counts, so changing a filter on the same page does not jump.
function RouteEffects() {
  const { pathname } = useLocation();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    const main = document.getElementById("main-content");
    if (main) main.focus({ preventScroll: true });
  }, [pathname]);

  return null;
}

export default RouteEffects;