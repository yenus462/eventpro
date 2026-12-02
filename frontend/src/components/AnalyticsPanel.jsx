import { useCallback, useState } from "react";
import { useFetch } from "../hooks/useFetch";
import { fetchEventAnalytics } from "../api/organizer";
import { formatPrice } from "../lib/format";
import { percent } from "../lib/formHelpers";
import PageState from "./PageState";
import SalesChart from "./SalesChart";
import "../pages/Dashboard.css";

function AnalyticsPanel({ eventId }) {
  const [days, setDays] = useState(30);
  const request = useCallback(() => fetchEventAnalytics(eventId, days), [eventId, days]);
  const { data, loading, error, reload } = useFetch(request);

  return (
    <div>
      <div className="toolbar">
        <div className="field">
          <label htmlFor="an-days">Period</label>
          <select id="an-days" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </div>
      </div>

      <PageState loading={loading} error={error} onRetry={reload} />

      {data && (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-number">{formatPrice(data.summary.revenueCents)}</div>
              <div className="stat-label">Revenue</div>
              <div className="stat-note">{data.summary.paidOrders} paid orders</div>
            </div>
            <div className="stat-card">
              <div className="stat-number">
                {data.summary.ticketsSold} / {data.summary.capacity}
              </div>
              <div className="stat-label">Tickets sold</div>
              <div className="stat-note">{percent(data.summary.sellThroughRate)} sold</div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{formatPrice(data.summary.averageOrderCents)}</div>
              <div className="stat-label">Average order</div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{data.summary.cancelledOrders}</div>
              <div className="stat-label">Cancelled orders</div>
              <div className="stat-note">Refunded {formatPrice(data.summary.refundedCents)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{data.summary.checkedIn}</div>
              <div className="stat-label">Checked in</div>
              <div className="stat-note">{percent(data.summary.attendanceRate)} attendance</div>
            </div>
          </div>

          <div className="panel">
            <h2 style={{ marginBottom: 12 }}>Sales over time</h2>
            <SalesChart rows={data.salesByDay} />
          </div>

          <div className="panel">
            <h2 style={{ marginBottom: 12 }}>By ticket type</h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Price</th>
                    <th>Sold</th>
                    <th>Remaining</th>
                    <th>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {data.ticketTypes.map((t) => (
                    <tr key={t.id}>
                      <td>{t.name}</td>
                      <td>{formatPrice(t.priceCents)}</td>
                      <td>
                        {t.sold} / {t.capacity}
                        <div className="progress" aria-hidden="true">
                          <span style={{ width: Math.min(100, t.soldRate * 100) + "%" }} />
                        </div>
                      </td>
                      <td>{t.remaining}</td>
                      <td>{formatPrice(t.revenueCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default AnalyticsPanel;