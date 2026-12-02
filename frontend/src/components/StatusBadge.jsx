// A small coloured label for event, order and ticket statuses
const MAP = {
  DRAFT: { label: "Draft", tone: "muted" },
  PUBLISHED: { label: "Published", tone: "good" },
  CANCELLED: { label: "Cancelled", tone: "bad" },
  PAID: { label: "Paid", tone: "good" },
  VALID: { label: "Valid", tone: "good" },
  USED: { label: "Used", tone: "muted" },
  EXPIRED: { label: "Expired", tone: "muted" },
};

function StatusBadge({ status }) {
  const item = MAP[status] || { label: status, tone: "muted" };
  return <span className={"badge badge-" + item.tone}>{item.label}</span>;
}

export default StatusBadge;