import { useSyncExternalStore } from "react";
import "./OfflineBanner.css";

function subscribe(callback) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

const getOnline = () => navigator.onLine;

// A bar at the top that appears when the internet connection is lost
function OfflineBanner() {
  const online = useSyncExternalStore(subscribe, getOnline, () => true);

  if (online) return null;

  return (
    <div className="offline-banner" role="alert">
      You are offline. Some pages may not load until your connection is back.
    </div>
  );
}

export default OfflineBanner;