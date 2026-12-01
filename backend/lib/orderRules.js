// Rule 5: an order can be cancelled until 24 hours before the event starts
const CANCEL_CUTOFF_HOURS = 24;

// True if the event starts more than 24 hours from now
function isBeforeCancelCutoff(startsAt, now = new Date()) {
  return startsAt.getTime() - now.getTime() > CANCEL_CUTOFF_HOURS * 60 * 60 * 1000;
}

module.exports = { CANCEL_CUTOFF_HOURS, isBeforeCancelCutoff };