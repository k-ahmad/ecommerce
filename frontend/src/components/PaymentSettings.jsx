import { useEffect, useState } from "react";
import { fetchPaymentSettings, savePaymentSettings } from "../data/paymentStore";

// Admin: accounts customers can pay to (Easypaisa, JazzCash, bank)
export default function PaymentSettings() {
  const [methods, setMethods] = useState([]);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchPaymentSettings()
      .then((result) => setMethods(result.methods))
      .catch((err) => setMessage(err.message));
  }, []);

  function change(key, field, value) {
    setMethods((current) =>
      current.map((m) => (m.key === key ? { ...m, [field]: value } : m))
    );
  }

  async function save() {
    setSaving(true);
    setMessage("");
    try {
      const result = await savePaymentSettings(methods);
      setMethods(result.methods);
      setMessage("Saved. Customers will see the enabled methods at checkout.");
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
          <h2>Payment Methods</h2>
          <p>Cash on Delivery is always on. Fill in your accounts to accept transfers.</p>
        </div>
      </div>

      <div className="payment-settings-grid">
        {methods.map((m) => (
          <div className="payment-settings-card" key={m.key}>
            <label className="payment-settings-toggle">
              <input
                type="checkbox"
                checked={m.enabled}
                onChange={(e) => change(m.key, "enabled", e.target.checked)}
              />
              <strong>{m.label}</strong>
            </label>

            <input
              placeholder="Account title (name)"
              value={m.accountTitle}
              onChange={(e) => change(m.key, "accountTitle", e.target.value)}
            />
            <input
              placeholder={m.key === "bank" ? "Account number / IBAN" : "Mobile account number"}
              value={m.accountNumber}
              onChange={(e) => change(m.key, "accountNumber", e.target.value)}
            />
            <input
              placeholder={m.key === "bank" ? "Bank name and branch (optional)" : "Extra note (optional)"}
              value={m.instructions}
              onChange={(e) => change(m.key, "instructions", e.target.value)}
            />
          </div>
        ))}
      </div>

      {message && <p className="payment-settings-message">{message}</p>}

      <button type="button" className="admin-save-btn" onClick={save} disabled={saving}>
        {saving ? "Saving..." : "Save Payment Methods"}
      </button>
    </div>
  );
}
