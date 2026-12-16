import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";

const PRICE_FIELDS = [
  ["hourlyRate", "Hourly rate", 20],
  ["dailyRate", "Daily rate", 100],
  ["lateFeePerHour", "Late fee / hour", 20],
  ["gracePeriodMinutes", "Grace period (mins)", 0],
  ["securityDeposit", "Security deposit", 0],
];

export default function AdminPricingTab() {
  const { staffUser } = useAuth();
  const { vehicles, updateVehiclePricing } = useBooking();
  const [drafts, setDrafts] = useState({});
  const [savedVehicleId, setSavedVehicleId] = useState("");
  const [error, setError] = useState("");
  const actorRole = staffUser?.role || "admin";

  const getDraft = (vehicle) => drafts[vehicle.id] || {
    hourlyRate: vehicle.hourlyRate,
    dailyRate: vehicle.dailyRate ?? Math.round((599 * vehicle.hourlyRate) / 49),
    lateFeePerHour: vehicle.lateFeePerHour ?? Math.round(vehicle.hourlyRate * 1.5),
    gracePeriodMinutes: vehicle.gracePeriodMinutes ?? 15,
    securityDeposit: vehicle.securityDeposit ?? 1500,
  };

  const updateField = (vehicle, field, value) => {
    setDrafts((current) => ({
      ...current,
      [vehicle.id]: { ...getDraft(vehicle), [field]: Number(value) },
    }));
  };

  const savePricing = async (vehicle) => {
    setError("");
    const result = await updateVehiclePricing(vehicle.id, getDraft(vehicle), actorRole);
    if (!result?.ok) {
      setError(result?.error || "Failed to save pricing.");
      return;
    }
    setSavedVehicleId(vehicle.id);
    window.setTimeout(() => setSavedVehicleId(""), 1800);
  };

  return (
    <section className="mr-adm-panel mra-pricing-panel">
      <div className="mra-panel-heading">
        <div>
          <h2 className="mr-adm-panel-title">Vehicle pricing rules</h2>
          <p className="mr-adm-table-sub">Set hourly and daily rates, late return fees, grace periods, and refundable deposits.</p>
        </div>
      </div>
      {error && <p className="mra-error" role="alert">{error}</p>}
      <div className="mra-pricing-grid">
        {vehicles.filter((vehicle) => !vehicle.retired).map((vehicle) => {
          const draft = getDraft(vehicle);
          return (
            <article className="mra-pricing-card" key={vehicle.id}>
              <div className="mra-panel-heading">
                <div>
                  <h3>{vehicle.name}</h3>
                  <span className="mra-muted">{vehicle.id} · {vehicle.hubName}</span>
                </div>
              </div>
              <div className="mra-form-grid">
                {PRICE_FIELDS.map(([key, label, min]) => (
                  <label className="mra-field" key={key}>
                    <span>{label}</span>
                    <input
                      type="number"
                      min={min}
                      value={draft[key]}
                      onChange={(event) => updateField(vehicle, key, event.target.value)}
                    />
                  </label>
                ))}
              </div>
              <div className="mra-pricing-footer">
                <span className="mra-muted">Updates apply to future bookings.</span>
                <button type="button" className="mr-adm-btn-primary" onClick={() => savePricing(vehicle)}>
                  {savedVehicleId === vehicle.id ? "Saved" : "Save pricing"}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
