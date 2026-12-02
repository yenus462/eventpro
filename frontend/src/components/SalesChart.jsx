import { useState } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { CURRENCY } from "../lib/format";
import "../pages/Dashboard.css";

// rows: [{ day: "2026-12-01", orders, tickets, revenueCents }]
function SalesChart({ rows }) {
  const [metric, setMetric] = useState("revenue");

  const data = rows.map((r) => ({
    day: r.day.slice(5),
    fullDay: r.day,
    revenue: r.revenueCents / 100,
    tickets: r.tickets,
  }));
  const hasSales = rows.some((r) => r.orders > 0);

  const formatValue = (value) =>
    metric === "revenue"
      ? CURRENCY + " " + Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : String(value);

  return (
    <div>
      <div className="dash-actions" style={{ marginBottom: 12 }}>
        <button
          type="button"
          className={metric === "revenue" ? "tab tab-active" : "tab"}
          onClick={() => setMetric("revenue")}
        >
          Revenue
        </button>
        <button
          type="button"
          className={metric === "tickets" ? "tab tab-active" : "tab"}
          onClick={() => setMetric("tickets")}
        >
          Tickets
        </button>
      </div>

      {!hasSales && <p className="chart-empty">No sales in this period yet.</p>}

      <div className="chart-box" role="img" aria-label={"Daily " + metric + " chart"}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="day" tick={{ fontSize: 12 }} interval="preserveStartEnd" />
            <YAxis allowDecimals={false} tick={{ fontSize: 12 }} width={52} />
            <Tooltip
              formatter={(value) => [formatValue(value), metric === "revenue" ? "Revenue" : "Tickets"]}
              labelFormatter={(label, payload) => (payload && payload[0] ? payload[0].payload.fullDay : label)}
            />
            <Bar dataKey={metric} fill="#4f46e5" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default SalesChart;