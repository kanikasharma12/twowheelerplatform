/**
 * Displays a live countdown timer for an active ride (RID-03), triggers ending-soon
 * notification (NTF-03), and exposes quick extension trigger when available (RID-04, BR-08).
 */
import { useEffect, useRef, useState } from "react";

export default function ActiveRideTimer({
  initialSeconds,
  status,
  onExtend,
  canExtend = true,
  extendBlockedReason = "",
  onEndingSoon,
}) {
  const [prevInitial, setPrevInitial] = useState(initialSeconds);
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const warnedRef = useRef(false);

  if (initialSeconds !== prevInitial) {
    setPrevInitial(initialSeconds);
    setSecondsLeft(initialSeconds);
  }

  useEffect(() => {
    if (initialSeconds > 900) {
      warnedRef.current = false;
    }
  }, [initialSeconds]);

  useEffect(() => {
    if (status !== "Active") return undefined;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [status]);

  useEffect(() => {
    if (status === "Active" && secondsLeft > 0 && secondsLeft <= 900 && !warnedRef.current) {
      warnedRef.current = true;
      onEndingSoon?.(Math.max(1, Math.ceil(secondsLeft / 60)));
    }
  }, [status, secondsLeft, onEndingSoon]);

  const hrs = String(Math.floor(secondsLeft / 3600)).padStart(2, "0");
  const mins = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  if (status !== "Active") {
    return (
      <span style={{ fontSize: "0.85rem", color: status === "Overdue" ? "#b91c1c" : "#64748b" }}>
        Status: <strong>{status}</strong>
      </span>
    );
  }

  const isEndingSoon = secondsLeft <= 900;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.65rem", flexWrap: "wrap" }}>
      <span
        style={{
          padding: "0.3rem 0.65rem",
          borderRadius: "6px",
          backgroundColor: isEndingSoon ? "#fef3c7" : "#ecfdf5",
          color: isEndingSoon ? "#92400e" : "#047857",
          fontWeight: "700",
          fontSize: "0.88rem",
        }}
      >
        Time Left: {hrs}:{mins}:{secs}
      </span>

      {typeof onExtend === "function" && (
        <button
          type="button"
          title={canExtend ? "Extend ride by 1 hour" : extendBlockedReason}
          onClick={() => onExtend(1)}
          style={{
            padding: "0.3rem 0.65rem",
            borderRadius: "6px",
            border: `1px solid ${canExtend ? "#cbd5e1" : "#fecaca"}`,
            backgroundColor: canExtend ? "#ffffff" : "#fef2f2",
            color: canExtend ? "#0f172a" : "#991b1b",
            fontSize: "0.8rem",
            fontWeight: "600",
            cursor: "pointer",
          }}
        >
          {canExtend ? "+1h Extend" : "Extend Blocked"}
        </button>
      )}
    </div>
  );
}
