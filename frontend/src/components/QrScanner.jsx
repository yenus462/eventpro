import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import Alert from "./Alert";
import "./QrScanner.css";

// Camera scanner. Calls onScan(text) every time a QR code is read.
// The camera only works on https:// pages or on localhost, and needs the visitor's permission.
function QrScanner({ onScan }) {
  const [running, setRunning] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const scannerRef = useRef(null);
  const onScanRef = useRef(onScan);

  // Always call the latest onScan without restarting the camera
  useEffect(() => {
    onScanRef.current = onScan;
  });

  // Turn the camera off when the page is left
  useEffect(() => {
    return () => {
      const scanner = scannerRef.current;
      if (scanner) {
        scannerRef.current = null;
        scanner
          .stop()
          .then(() => scanner.clear())
          .catch(() => {
            /* the camera was already stopped */
          });
      }
    };
  }, []);

  const start = async () => {
    if (scannerRef.current) return;
    setError("");
    setStarting(true);
    try {
      const scanner = new Html5Qrcode("qr-reader");
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (text) => onScanRef.current(text),
        () => {
          /* no QR code in this frame: ignore */
        }
      );
      setRunning(true);
    } catch (err) {
      scannerRef.current = null;
      const detail = err && err.message ? err.message : String(err);
      setError("Could not start the camera. Allow camera access in your browser, or use the code box below. (" + detail + ")");
    } finally {
      setStarting(false);
    }
  };

  const stop = async () => {
    const scanner = scannerRef.current;
    if (!scanner) return;
    scannerRef.current = null;
    try {
      await scanner.stop();
      scanner.clear();
    } catch {
      /* the camera was already stopped */
    }
    setRunning(false);
  };

  return (
    <div>
      <div id="qr-reader" className="qr-box" />

      {!running && <p className="qr-hint">The camera is off. Press the button to start scanning.</p>}

      <Alert type="error" message={error} />

      <div className="qr-actions">
        {!running ? (
          <button type="button" className="btn btn-primary btn-small" onClick={start} disabled={starting}>
            {starting ? "Starting camera..." : "Start camera"}
          </button>
        ) : (
          <button type="button" className="btn btn-outline btn-small" onClick={stop}>
            Stop camera
          </button>
        )}
      </div>
    </div>
  );
}

export default QrScanner;