const QRCode = require("qrcode");

// Turns a ticket code into a PNG image, returned as a "data URL" text such as
// "data:image/png;base64,iVBOR...". The frontend can show it with <img src="...">.
async function ticketQrDataUrl(code) {
  return QRCode.toDataURL(code, {
    errorCorrectionLevel: "M",
    margin: 2,
    width: 320,
  });
}

module.exports = { ticketQrDataUrl };