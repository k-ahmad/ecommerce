import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell } from "lucide-react";
import { fetchNotifications, markAllRead } from "../data/notificationStore";
import { formatOrderDate } from "../data/orderStore";

// Customer and admin inbox: order updates, payment checks, replies, new orders
export default function Notifications() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    fetchNotifications()
      .then(async (result) => {
        setItems(result.items);
        if (result.unread > 0) {
          await markAllRead();
          window.dispatchEvent(new Event("notificationsRead"));
        }
      })
      .catch((err) => {
        if (err.status === 401) navigate("/login");
        else setError(err.message);
      })
      .finally(() => setLoading(false));
  }, [navigate]);

  return (
    <div className="notifications-page">
      <h1>
        <Bell size={26} /> Notifications
      </h1>

      {loading && <p>Loading...</p>}
      {error && <p className="order-request-error">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p className="admin-empty">No notifications yet. Order updates will appear here.</p>
      )}

      <div className="notification-list">
        {items.map((item) => (
          <button
            type="button"
            key={item.id}
            className={`notification-item ${item.read ? "" : "unread"}`}
            onClick={() => item.to && navigate(item.to.replace(/^\/admin\/.*/, "/admin"))}
          >
            <strong>{item.title}</strong>
            <span>{item.body}</span>
            <small>{formatOrderDate(item.created_at)}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
