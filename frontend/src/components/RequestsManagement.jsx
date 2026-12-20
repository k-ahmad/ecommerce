import { useEffect, useState } from "react";
import { fetchAllRequests, formatOrderDate, updateRequest } from "../data/orderStore";

const STATUSES = ["Open", "In Progress", "Resolved", "Rejected"];

// Admin: customer return / complaint requests
export default function RequestsManagement() {
  const [requests, setRequests] = useState([]);
  const [filter, setFilter] = useState("Open");
  const [replies, setReplies] = useState({});
  const [error, setError] = useState("");

  async function load() {
    try {
      setRequests(await fetchAllRequests(filter));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  async function save(item, status) {
    try {
      const reply = replies[item.id] ?? item.reply ?? "";
      const updated = await updateRequest(item.id, { status, reply });
      setRequests((current) =>
        filter === "All" || filter === updated.status
          ? current.map((r) => (r.id === updated.id ? updated : r))
          : current.filter((r) => r.id !== updated.id)
      );
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div className="admin-orders">
      <div className="admin-section-heading">
        <div>
          <h2>Returns &amp; Complaints</h2>
          <p>Requests sent by customers from their orders.</p>
        </div>

        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="All">All</option>
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>

      {error && <p className="order-request-error">{error}</p>}

      {requests.length === 0 ? (
        <p className="admin-empty">No requests in this list.</p>
      ) : (
        requests.map((item) => (
          <div className="order-request-item admin" key={item.id}>
            <div>
              <strong>{item.type}</strong>
              <span className={`request-status ${item.status.replace(" ", "-").toLowerCase()}`}>
                {item.status}
              </span>
              <small>
                {item.userName} · {item.email} · Order #{String(item.order_id).slice(-8)} ·{" "}
                {formatOrderDate(item.created_at)}
              </small>
            </div>
            <p>{item.message}</p>

            <textarea
              rows="2"
              placeholder="Reply to the customer (they see this on their order)"
              value={replies[item.id] ?? item.reply ?? ""}
              onChange={(e) => setReplies({ ...replies, [item.id]: e.target.value })}
            />

            <div className="request-actions">
              {STATUSES.filter((s) => s !== item.status).map((s) => (
                <button type="button" key={s} onClick={() => save(item, s)}>
                  Mark {s}
                </button>
              ))}
              <button type="button" onClick={() => save(item, item.status)}>
                Save reply
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
