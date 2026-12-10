/**
 * Hero search and quick booking bar component for MotoRide Two-Wheelers.
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { HUB_LOCATIONS, useBooking } from "../../context/BookingContext";
import { PRICING_SLABS } from "../../data/mockVehicles";
import { clampNotPastDate, getTodayLocalDateStr } from "../../utils/dateUtils";

export default function HeroSearchBar() {
  const navigate = useNavigate();
  const booking = useBooking() || {};
  const todayDate = getTodayLocalDateStr();

  const hubs = Array.isArray(booking.hubs) && booking.hubs.length > 0 ? booking.hubs : HUB_LOCATIONS;
  const activeHub = booking.selectedHub || booking.activeHub || booking.hub || hubs[0];

  const [hubId, setHubId] = useState(activeHub?.id || hubs[0]?.id || "HUB-01");
  const [pickupDate, setPickupDate] = useState(
    () => clampNotPastDate(booking.pickupDate, todayDate) || todayDate
  );
  const [pickupTime, setPickupTime] = useState(booking.pickupTime || "10:00");
  const [duration, setDuration] = useState(booking.durationHours || 3);

  const handleSearch = (e) => {
    e.preventDefault();
    const chosenHub = hubs.find((h) => h.id === hubId) || hubs[0];

    if (chosenHub?.id) {
      booking.setSelectedHubId?.(chosenHub.id);
      booking.selectHub?.(chosenHub.id);
    }
    booking.setPickupDate?.(pickupDate);
    booking.setPickupTime?.(pickupTime);
    if (duration) {
      booking.setDurationHours?.(Number(duration));
    }

    navigate("/vehicles");
  };

  return (
    <form onSubmit={handleSearch} className="home-search-form">
      <label className="home-search-label">
        Pickup Hub
        <select
          value={hubId || activeHub?.id || ""}
          onChange={(e) => setHubId(e.target.value)}
          className="home-search-control"
        >
          {hubs.map((hub) => (
            <option key={hub.id} value={hub.id}>
              {hub.name} ({hub.distanceKm} km)
            </option>
          ))}
        </select>
      </label>

      <label className="home-search-label">
        Pickup Date
        <input
          type="date"
          min={todayDate}
          value={pickupDate}
          onChange={(e) =>
            setPickupDate(e.target.value ? clampNotPastDate(e.target.value, todayDate) : todayDate)
          }
          className="home-search-control"
        />
      </label>

      <label className="home-search-label">
        Pickup Time
        <input
          type="time"
          value={pickupTime}
          onChange={(e) => setPickupTime(e.target.value)}
          className="home-search-control"
        />
      </label>

      <label className="home-search-label">
        Duration (Hours)
        <select
          value={duration}
          onChange={(e) => setDuration(Number(e.target.value))}
          className="home-search-control"
        >
          {PRICING_SLABS.map((slab) => (
            <option key={slab.hours} value={slab.hours}>
              {slab.hours} {slab.hours === 1 ? "Hour" : "Hours"}
            </option>
          ))}
        </select>
      </label>

      <button type="submit" className="home-search-btn">
        Search Bikes →
      </button>
    </form>
  );
}
