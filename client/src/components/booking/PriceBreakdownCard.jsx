/**
 * Fare and security deposit breakdown card for checkout (PAY-01, BKG-02).
 */
export default function PriceBreakdownCard({ summary = {}, durationHours = 3, helmetCount = 0 }) {
  const baseRental = summary.baseRental ?? summary.baseFare ?? 0;
  const helmetFare = summary.helmetFare ?? 0;
  const convenienceFee = summary.convenienceFee ?? 29;
  const gstAmount = summary.gstAmount ?? 0;
  const discount = summary.discount ?? 0;
  const securityDeposit = summary.securityDeposit ?? 1500;
  const totalPayable =
    summary.totalPayable ??
    Math.max(0, baseRental + helmetFare + convenienceFee - discount) + gstAmount + securityDeposit;

  return (
    <div
      style={{
        padding: "1.15rem",
        borderRadius: "10px",
        border: "1px solid #e2e8f0",
        backgroundColor: "#ffffff",
      }}
    >
      <h2 style={{ margin: "0 0 0.85rem", fontSize: "1.1rem", color: "#0f172a" }}>
        Fare & Deposit Breakdown
      </h2>

      <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem", fontSize: "0.88rem", color: "#334155" }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span>
            Tiered Base Rental ({durationHours}h
            {summary.effectivePerHour ? ` @ Rs.${summary.effectivePerHour}/hr` : ""})
          </span>
          <span>Rs. {baseRental}</span>
        </div>

        {helmetFare > 0 && (
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Helmet Add-on ({helmetCount})</span>
            <span>Rs. {helmetFare}</span>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span>Convenience Fee</span>
          <span>Rs. {convenienceFee}</span>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span>GST (18%)</span>
          <span>Rs. {gstAmount}</span>
        </div>

        {discount > 0 && (
          <div style={{ display: "flex", justifyContent: "space-between", color: "#15803d" }}>
            <span>Coupon Discount</span>
            <span>- Rs. {discount}</span>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span>Refundable Security Deposit</span>
          <span>Rs. {securityDeposit}</span>
        </div>

        <div
          style={{
            borderTop: "1px solid #e2e8f0",
            paddingTop: "0.65rem",
            marginTop: "0.25rem",
            display: "flex",
            justifyContent: "space-between",
            fontSize: "1rem",
            fontWeight: "700",
            color: "#16A34A",
          }}
        >
          <span>Total Payable</span>
          <span>Rs. {totalPayable}</span>
        </div>
      </div>
    </div>
  );
}
