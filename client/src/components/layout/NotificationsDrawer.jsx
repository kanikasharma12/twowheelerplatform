/**
 * Clean notifications drawer/dropdown displaying booking & payment confirmations,
 * pickup reminders, ride-ending reminders, overdue alerts, and deposit/refund updates (NTF-01 to NTF-05).
 */
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";

const BADGE_STYLES = {
  confirmation: { bg: "#dcfce7", color: "#166534", label: "Confirmed" },
  pickup_reminder: { bg: "#e0f2fe", color: "#075985", label: "Pickup Reminder" },
  ending_reminder: { bg: "#fef3c7", color: "#92400e", label: "Ending Soon" },
  overdue: { bg: "#fee2e2", color: "#991b1b", label: "Overdue Alert" },
  deposit: { bg: "#f3e8ff", color: "#6b21a8", label: "Deposit & Refund" },
};

export default function NotificationsDrawer({ isOpen, onClose }) {
  const navigate = useNavigate();
  const { isCustomerLoggedIn } = useAuth();
  const {
    notifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useBooking();

  if (!isOpen) return null;

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: "absolute",
        top: "calc(100% + 0.5rem)",
        right: 0,
        width: "min(380px, 92vw)",
        maxHeight: "420px",
        overflowY: "auto",
        backgroundColor: "#ffffff",
        border: "1px solid #cbd5e1",
        borderRadius: "12px",
        boxShadow: "0 16px 32px rgba(15, 23, 42, 0.16)",
        padding: "0.9rem",
        zIndex: 130,
        textAlign: "left",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          paddingBottom: "0.6rem",
          borderBottom: "1px solid #e2e8f0",
          marginBottom: "0.65rem",
        }}
      >
        <strong style={{ fontSize: "0.95rem", color: "#0f172a" }}>
          Notifications ({isCustomerLoggedIn ? unreadNotificationCount : 0} unread)
        </strong>

        <div style={{ display: "flex", gap: "0.45rem" }}>
          {isCustomerLoggedIn && unreadNotificationCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              style={{
                padding: "0.25rem 0.55rem",
                borderRadius: "6px",
                border: "1px solid #cbd5e1",
                backgroundColor: "#f8fafc",
                color: "#16A34A",
                fontSize: "0.75rem",
                fontWeight: "600",
                cursor: "pointer",
              }}
            >
              Mark all read
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "0.25rem 0.55rem",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
              backgroundColor: "#ffffff",
              color: "#475569",
              fontSize: "0.75rem",
              cursor: "pointer",
            }}
          >
            Close
          </button>
        </div>
      </div>

      {!isCustomerLoggedIn ? (
        <div style={{ padding: "0.9rem 0.25rem", display: "flex", flexDirection: "column", gap: "0.65rem" }}>
          <p style={{ margin: 0, fontSize: "0.84rem", color: "#475569", lineHeight: 1.45 }}>
            Sign in to view your ride alerts, pickup reminders, and deposit updates.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate("/login");
            }}
            style={{
              alignSelf: "flex-start",
              padding: "0.42rem 0.85rem",
              borderRadius: "8px",
              border: "none",
              backgroundColor: "#16a34a",
              color: "#ffffff",
              fontSize: "0.8rem",
              fontWeight: "700",
              cursor: "pointer",
            }}
          >
            Sign In →
          </button>
        </div>
      ) : notifications.length === 0 ? (
        <p style={{ margin: "0.75rem 0", fontSize: "0.84rem", color: "#64748b" }}>
          No notifications yet.
        </p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem" }}>
          {notifications.map((item) => {
            const style = BADGE_STYLES[item.type] || BADGE_STYLES.confirmation;
            return (
              <div
                key={item.id}
                onClick={() => {
                  markNotificationRead(item.id);
                  onClose();
                  navigate("/my-rides");
                }}
                style={{
                  padding: "0.65rem 0.75rem",
                  borderRadius: "8px",
                  border: `1px solid ${item.read ? "#e2e8f0" : "#bbf7d0"}`,
                  backgroundColor: item.read ? "#ffffff" : "#f0fdf4",
                  cursor: "pointer",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", marginBottom: "0.25rem" }}>
                  <span
                    style={{
                      fontSize: "0.7rem",
                      fontWeight: "700",
                      padding: "0.14rem 0.45rem",
                      borderRadius: "999px",
                      backgroundColor: style.bg,
                      color: style.color,
                    }}
                  >
                    {style.label}
                  </span>
                  <span style={{ fontSize: "0.72rem", color: "#64748b" }}>{item.timestamp}</span>
                </div>
                <div style={{ fontSize: "0.84rem", fontWeight: "700", color: "#0f172a" }}>
                  {item.title}
                </div>
                <p style={{ margin: "0.2rem 0 0", fontSize: "0.79rem", color: "#475569", lineHeight: 1.4 }}>
                  {item.message}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
