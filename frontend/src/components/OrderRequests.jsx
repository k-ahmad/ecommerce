import { useEffect, useState } from "react";
import { LifeBuoy } from "lucide-react";
import {
  createOrderRequest,
  fetchOrderRequests,
  formatOrderDate,
} from "../data/orderStore";

// Return / complaint requests for one order (customer side)
export default function OrderRequests({ order }) {
  const [requests, setRequests] = useState([]);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState("Complaint");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const cancelled = order.status === "Cancelled";
  const canReturn = order.status === "Delivered";

  useEffect(() => {
    let alive = true;
    fetchOrderRequests(order.id)
      .then((rows) => alive && setRequests(rows))
      .catch(() => alive && setRequests([]));
    return () => {
      alive = false;
    };
  }, [order.id]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const saved = await createOrderRequest(order.id, { type, message });
      setRequests((current) => [saved, ...current]);
      setMessage("");
      setOpen(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (cancelled && requests.length === 0) return null;

  return (
    <div className="order-requests">
      <div className="order-requests-head">
        <strong>
          <LifeBuoy size={16} /> Return / Complaint
        </strong>

        {!cancelled && !open && (
          <button type="button" className="secondary-btn" onClick={() => setOpen(true)}>
            Need help?
          </button>
        )}
      </div>

      {open && (
        <form className="order-request-form" onSubmit={submit}>
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="Complaint">Complaint</option>
            {canReturn && <option value="Return">Return</option>}
          </select>

          <textarea
            rows="3"
            required
            minLength={5}
            maxLength={1000}
            placeholder="Tell us what went wrong..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />

          {!canReturn && (
            <small>Returns can be requested after the order is delivered.</small>
          )}
          {error && <p className="order-request-error">{error}</p>}

          <div>
            <button type="submit" className="primary-btn" disabled={busy}>
              {busy ? "Sending..." : "Submit"}
            </button>
            <button type="button" className="secondary-btn" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {requests.map((item) => (
        <div className="order-request-item" key={item.id}>
          <div>
            <strong>{item.type}</strong>
            <span className={`request-status ${item.status.replace(" ", "-").toLowerCase()}`}>
              {item.status}
            </span>
            <small>{formatOrderDate(item.created_at)}</small>
          </div>
          <p>{item.message}</p>
          {item.reply && (
            <p className="request-reply">
              <b>Store reply:</b> {item.reply}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
