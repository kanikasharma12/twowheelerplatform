/**
 * Displays the active 10-minute slot hold countdown timer
 * with an action to restart the hold if it expires.
 */
import { useBooking } from "../../context/BookingContext";

export default function SlotHoldTimer({ vehicle }) {
  const { holdSecondsLeft, isHoldingSlot, startSlotHold } = useBooking();

  const minutes = String(Math.floor(holdSecondsLeft / 60)).padStart(2, "0");
  const seconds = String(holdSecondsLeft % 60).padStart(2, "0");

  return (
    <div
      style={{
        padding: "0.9rem 1.1rem",
        borderRadius: "8px",
        border: `1px solid ${holdSecondsLeft > 0 ? "#bbf7d0" : "#fecaca"}`,
        backgroundColor: holdSecondsLeft > 0 ? "#f0fdf4" : "#fef2f2",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "0.75rem",
      }}
    >
      <div>
        <strong style={{ color: holdSecondsLeft > 0 ? "#15803d" : "#991b1b", fontSize: "0.92rem" }}>
          {holdSecondsLeft > 0
            ? `Slot Held: ${minutes}:${seconds}`
            : "Slot Hold Expired"}
        </strong>
        <p style={{ margin: "0.2rem 0 0", fontSize: "0.82rem", color: "#475569" }}>
          {isHoldingSlot && holdSecondsLeft > 0
            ? "Complete payment before the hold window ends to lock this vehicle."
            : "Restart the 10-minute slot hold to reserve this vehicle."}
        </p>
      </div>

      {holdSecondsLeft === 0 && (
        <button
          type="button"
          onClick={() => startSlotHold(vehicle)}
          style={{
            padding: "0.45rem 0.8rem",
            borderRadius: "6px",
            border: "none",
            backgroundColor: "#16A34A",
            color: "#ffffff",
            fontWeight: "600",
            cursor: "pointer",
            fontSize: "0.82rem",
          }}
        >
          Hold Slot Again
        </button>
      )}
    </div>
  );
}