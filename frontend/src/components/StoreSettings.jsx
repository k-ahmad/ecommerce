import { useEffect, useState } from "react";
import { saveStoreSettings } from "../data/notificationStore";
import { getStore, loadStore, setStore } from "../data/storeInfo";

// Admin: delivery fee and contact details used across the website and the app
export default function StoreSettings() {
  const [form, setForm] = useState(() => ({ ...getStore() }));
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadStore().then(() => setForm({ ...getStore() }));
  }, []);

  function change(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function save() {
    setSaving(true);
    setMessage("");
    try {
      const saved = await saveStoreSettings({
        ...form,
        deliveryFee: Number(form.deliveryFee),
        freeDeliveryAbove: Number(form.freeDeliveryAbove),
      });
      setStore(saved);
      setForm({ ...saved });
      setMessage("Saved. The website and the app will use these values.");
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-orders">
      <div className="admin-section-heading">
        <div>
          <h2>Store Settings</h2>
          <p>Delivery charges and contact details for customers.</p>
        </div>
      </div>

      <div className="store-settings-grid">
        <label>
          Delivery fee (Rs.)
          <input type="number" min="0" value={form.deliveryFee} onChange={(e) => change("deliveryFee", e.target.value)} />
        </label>
        <label>
          Free delivery above (Rs.)
          <input type="number" min="0" value={form.freeDeliveryAbove} onChange={(e) => change("freeDeliveryAbove", e.target.value)} />
        </label>
        <label>
          WhatsApp number (with country code)
          <input value={form.whatsapp} placeholder="923001234567" onChange={(e) => change("whatsapp", e.target.value)} />
        </label>
        <label>
          Phone number
          <input value={form.phone} placeholder="+923001234567" onChange={(e) => change("phone", e.target.value)} />
        </label>
        <label>
          Support email
          <input type="email" value={form.email} onChange={(e) => change("email", e.target.value)} />
        </label>
      </div>

      {message && <p className="payment-settings-message">{message}</p>}

      <button type="button" className="primary-btn" onClick={save} disabled={saving}>
        {saving ? "Saving..." : "Save Store Settings"}
      </button>
    </div>
  );
}
