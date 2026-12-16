/**
 * Digital Tax / Rental Invoice modal for viewing and printing/saving PDF invoices
 * from real MongoDB bookings & Razorpay payment records (and legacy demo rides).
 */
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";
import { calculateFinalRideBill } from "../../utils/pricing";

function formatInvoiceDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export default function InvoiceModal() {
  const { user } = useAuth();
  const { activeInvoiceRide, setActiveInvoiceRide } = useBooking();

  if (!activeInvoiceRide) return null;

  const isBackendBooking = Boolean(activeInvoiceRide._id);
  const bookingId = String(activeInvoiceRide._id || activeInvoiceRide.id || "");
  const invoiceNo = `INV-${bookingId.slice(-6).toUpperCase()}`;

  const customerName = activeInvoiceRide.customer?.name || activeInvoiceRide.customerName || user?.name || "Customer";
  const customerEmail = activeInvoiceRide.customer?.email || activeInvoiceRide.customerEmail || user?.email || "—";
  const customerPhone = activeInvoiceRide.customer?.phone || activeInvoiceRide.customerPhone || user?.phone || "—";

  const vehicleName = activeInvoiceRide.vehicle?.name || "Two-Wheeler";
  const regNumber = activeInvoiceRide.vehicle?.registrationNumber || "—";
  const category = activeInvoiceRide.vehicle?.category || "—";
  const hubName = activeInvoiceRide.hub || activeInvoiceRide.hubName || "—";

  const pickupDisplay = isBackendBooking
    ? formatInvoiceDate(activeInvoiceRide.pickupAt)
    : `${activeInvoiceRide.pickupDate || ""} ${activeInvoiceRide.pickupTime || ""}`.trim() || "—";
  const dropDisplay = isBackendBooking
    ? formatInvoiceDate(activeInvoiceRide.dropAt)
    : formatInvoiceDate(activeInvoiceRide.endTimeIso);

  const durationHours = isBackendBooking
    ? Math.max(
        1,
        Math.round(
          (new Date(activeInvoiceRide.dropAt).getTime() - new Date(activeInvoiceRide.pickupAt).getTime()) /
            (1000 * 60 * 60)
        ) || 1
      )
    : activeInvoiceRide.durationHours || 1;

  const payment = activeInvoiceRide.payment || null;
  const rentalAmount = isBackendBooking
    ? Number(payment?.rentalAmount ?? activeInvoiceRide.rentalAmount ?? 0)
    : Number(
        (
          activeInvoiceRide.finalBill ||
          calculateFinalRideBill(activeInvoiceRide, {
            overdueMinutes: activeInvoiceRide.overdueMinutes || 0,
            damageDeduction: activeInvoiceRide.damageDeduction || 0,
          })
        ).originalRentalPaid || 0
      );
  const securityDeposit = isBackendBooking
    ? Number(payment?.securityDeposit?.heldAmount ?? activeInvoiceRide.securityDepositAmount ?? 0)
    : Number(activeInvoiceRide.securityDeposit || 0);
  const totalPaid = isBackendBooking
    ? Number(activeInvoiceRide.totalAmount ?? rentalAmount + securityDeposit)
    : Number(activeInvoiceRide.totalPaid || rentalAmount + securityDeposit);

  const depositStatus = isBackendBooking
    ? activeInvoiceRide.depositRefund?.status || payment?.securityDeposit?.status || "held"
    : activeInvoiceRide.depositStatus || "Held";
  const paymentStatus = isBackendBooking
    ? payment?.status || "paid"
    : activeInvoiceRide.paymentStatus || "Paid";

  return (
    <>
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #motoride-invoice-print,
          #motoride-invoice-print * {
            visibility: visible !important;
          }
          #motoride-invoice-print {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            max-height: none !important;
            box-shadow: none !important;
            border: none !important;
            padding: 20px !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>
      <div
        role="dialog"
        aria-modal="true"
        style={{
          position: "fixed",
          inset: 0,
          backgroundColor: "rgba(15, 23, 42, 0.5)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "1rem",
          zIndex: 60,
        }}
      >
        <div
          id="motoride-invoice-print"
          style={{
            width: "100%",
            maxWidth: "600px",
            backgroundColor: "#ffffff",
            borderRadius: "14px",
            border: "1px solid #e2e8f0",
            padding: "1.6rem",
            boxShadow: "0 20px 45px rgba(15, 23, 42, 0.2)",
            maxHeight: "90vh",
            overflowY: "auto",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "1rem", marginBottom: "1rem" }}>
            <div>
              <div style={{ fontSize: "1.15rem", fontWeight: "800", color: "#0f172a" }}>
                Moto<span style={{ color: "#16A34A" }}>Ride</span> Rental Invoice
              </div>
              <div style={{ fontSize: "0.8rem", color: "#64748b", marginTop: "0.2rem" }}>
                Invoice <strong>{invoiceNo}</strong> · Booking Ref: <span style={{ fontFamily: "monospace" }}>{bookingId}</span>
              </div>
              <div style={{ fontSize: "0.78rem", color: "#64748b", marginTop: "0.15rem" }}>
                Issued: {formatInvoiceDate(activeInvoiceRide.createdAt)} · Status:{" "}
                <strong style={{ textTransform: "capitalize", color: "#0f172a" }}>
                  {String(activeInvoiceRide.status || "").replace(/_/g, " ")}
                </strong>
              </div>
            </div>
            <button
              type="button"
              className="no-print"
              onClick={() => setActiveInvoiceRide(null)}
              style={{
                border: "1px solid #cbd5e1",
                backgroundColor: "#f8fafc",
                borderRadius: "8px",
                padding: "0.35rem 0.7rem",
                cursor: "pointer",
                fontSize: "0.82rem",
                fontWeight: "600",
              }}
            >
              Close
            </button>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "0.85rem",
              padding: "0.85rem",
              borderRadius: "10px",
              backgroundColor: "#f8fafc",
              border: "1px solid #e2e8f0",
              fontSize: "0.82rem",
              marginBottom: "1rem",
            }}
          >
            <div>
              <div style={{ fontWeight: "700", color: "#0f172a", marginBottom: "0.25rem" }}>Billed To</div>
              <div>{customerName}</div>
              <div style={{ color: "#475569" }}>{customerEmail}</div>
              <div style={{ color: "#475569" }}>{customerPhone}</div>
            </div>
            <div>
              <div style={{ fontWeight: "700", color: "#0f172a", marginBottom: "0.25rem" }}>Vehicle &amp; Hub</div>
              <div><strong>{vehicleName}</strong> ({category})</div>
              <div style={{ color: "#475569", fontFamily: "monospace" }}>Reg: {regNumber}</div>
              <div style={{ color: "#475569" }}>Hub: {hubName}</div>
            </div>
          </div>

          <div
            style={{
              borderTop: "1px solid #e2e8f0",
              borderBottom: "1px solid #e2e8f0",
              padding: "0.85rem 0",
              fontSize: "0.86rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.45rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#475569" }}>Pickup Time</span>
              <span>{pickupDisplay}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#475569" }}>Return Time</span>
              <span>{dropDisplay}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#475569" }}>Rental Duration</span>
              <span>{durationHours} hour(s)</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.25rem" }}>
              <span style={{ color: "#475569" }}>Rental Charges (incl. applicable taxes)</span>
              <span>₹{rentalAmount.toLocaleString("en-IN")}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#475569" }}>
                Refundable Security Deposit (<span style={{ textTransform: "capitalize" }}>{String(depositStatus).replace(/_/g, " ")}</span>)
              </span>
              <span>₹{securityDeposit.toLocaleString("en-IN")}</span>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "1rem",
                marginTop: "0.35rem",
                paddingTop: "0.55rem",
                borderTop: "1px dashed #cbd5e1",
                color: "#0f172a",
              }}
            >
              <strong>Total Paid</strong>
              <strong>₹{totalPaid.toLocaleString("en-IN")}</strong>
            </div>
          </div>

          <div style={{ marginTop: "0.85rem", fontSize: "0.78rem", color: "#475569", display: "flex", flexDirection: "column", gap: "0.2rem" }}>
            <div>
              <strong>Payment Status:</strong>{" "}
              <span style={{ textTransform: "capitalize", color: "#15803d", fontWeight: "700" }}>{paymentStatus}</span>
            </div>
            {payment?.razorpayPaymentId && (
              <div>
                <strong>Razorpay Payment ID:</strong>{" "}
                <span style={{ fontFamily: "monospace" }}>{payment.razorpayPaymentId}</span>
              </div>
            )}
            {payment?.razorpayOrderId && (
              <div>
                <strong>Razorpay Order ID:</strong>{" "}
                <span style={{ fontFamily: "monospace" }}>{payment.razorpayOrderId}</span>
              </div>
            )}
          </div>

          <div className="no-print" style={{ display: "flex", justifyContent: "flex-end", gap: "0.6rem", marginTop: "1.15rem" }}>
            <button
              type="button"
              onClick={() => window.print()}
              style={{
                padding: "0.5rem 1.05rem",
                borderRadius: "8px",
                border: "none",
                backgroundColor: "#16A34A",
                color: "#ffffff",
                fontWeight: "700",
                cursor: "pointer",
                fontSize: "0.86rem",
              }}
            >
              Print / Save as PDF
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
