/**
 * Admin User & KYC Management tab for inspecting riders, reviewing DL/ID documents,
 * approving/rejecting/blocking KYC, and exporting structured customer records to CSV.
 */
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useBooking } from "../../context/BookingContext";
import {
  buildAdminCustomerRecords,
  exportCustomerRecordsCsv,
  filterCustomerRecords,
  getAvatarTone,
  getInitials,
  getKycMeta,
  getLicenseExpiryMeta,
} from "../../utils/adminCustomerUtils";

export default function AdminUsersKycTab() {
  const { staffUser, users, reviewUserKyc } = useAuth();
  const { rides, addAuditLog } = useBooking();
  const location = useLocation();
  const navigate = useNavigate();

  const [selectedUserId, setSelectedUserId] = useState(
    () => location.state?.selectedUserId || ""
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [kycFilter, setKycFilter] = useState("all");
  const [openMenuId, setOpenMenuId] = useState(null);
  const [reviewNotes, setReviewNotes] = useState({});
  const [kycError, setKycError] = useState("");

  const incomingSelectedId = location.state?.selectedUserId;
  const effectiveSelectedId = incomingSelectedId || selectedUserId;

  useEffect(() => {
    const closeMenu = () => setOpenMenuId(null);
    window.addEventListener("click", closeMenu);
    return () => window.removeEventListener("click", closeMenu);
  }, []);

  useEffect(() => {
    if (!effectiveSelectedId) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setSelectedUserId("");
        if (incomingSelectedId) {
          navigate("/users", { replace: true });
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [effectiveSelectedId, incomingSelectedId, navigate]);

  const activeRole = staffUser?.role || "admin";

  const customerRecords = useMemo(
    () => buildAdminCustomerRecords(users, rides),
    [users, rides]
  );

  const filteredRecords = useMemo(
    () => filterCustomerRecords(customerRecords, searchQuery, kycFilter),
    [customerRecords, searchQuery, kycFilter]
  );

  const selectedRider = effectiveSelectedId
    ? customerRecords.find((u) => u.userId === effectiveSelectedId) || null
    : null;

  const closeRiderModal = () => {
    setSelectedUserId("");
    if (incomingSelectedId) {
      navigate("/users", { replace: true });
    }
  };

  const handleDecision = async (rider, nextStatus) => {
    setKycError("");
    const note =
      reviewNotes[rider.userId]?.trim() ||
      `KYC marked ${nextStatus.toUpperCase()} by ${activeRole.toUpperCase()}.`;
    const result = await reviewUserKyc(rider.userId, nextStatus, note);
    if (result && !result.ok) {
      setKycError(result.error || "Failed to update KYC.");
      return;
    }
    addAuditLog(activeRole, `KYC_${nextStatus.toUpperCase()}`, rider.userId, `${rider.customerName}: ${note}`);
    setOpenMenuId(null);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.15rem" }}>
      {kycError && <div className="mra-error" role="alert">{kycError}</div>}
      {/* Registered Riders & KYC Queue */}
      <section className="mr-adm-panel" aria-label="Registered Riders and KYC Queue">
        <div className="mr-adm-table-head">
          <div>
            <h2 className="mr-adm-panel-title">
              Registered Riders &amp; KYC Queue ({filteredRecords.length})
            </h2>
            <p className="mr-adm-table-sub">
              Verify driving licences, expiry dates, and active vehicle assignments inside the admin portal.
            </p>
          </div>

          <div className="mr-adm-table-controls">
            <div className="mr-adm-search-wrap">
              <span className="mr-adm-search-ico" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, phone, DL, booking, bike..."
                className="mr-adm-search-input"
              />
            </div>

            <select
              aria-label="Filter riders by KYC status"
              value={kycFilter}
              onChange={(e) => setKycFilter(e.target.value)}
              className="mr-adm-filter-select"
            >
              <option value="all">All KYC Status</option>
              <option value="verified">Verified</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </select>

            <button
              type="button"
              onClick={() => exportCustomerRecordsCsv(filteredRecords, "motoride-kyc-riders.csv")}
              className="mr-adm-export-btn"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Export CSV
            </button>
          </div>
        </div>

        <div className="mr-adm-table-wrap">
          <table className="mr-adm-table">
            <thead>
              <tr>
                <th>CUSTOMER</th>
                <th>EMAIL</th>
                <th>DRIVING LICENSE</th>
                <th>KYC STATUS</th>
                <th>VEHICLE &amp; BOOKING</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={6} className="mr-adm-empty-row">
                    No riders match the current search or KYC filter.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rider) => {
                  const badge = getKycMeta(rider.kycStatusKey);
                  const dlMeta = getLicenseExpiryMeta(rider.licenseExpiry);
                  const tone = getAvatarTone(rider.customerName);
                  const isSelected = selectedRider?.userId === rider.userId;
                  const isMenuOpen = openMenuId === rider.userId;

                  return (
                    <tr
                      key={rider.userId}
                      style={{
                        backgroundColor: isSelected ? "#f0fdf4" : undefined,
                      }}
                    >
                      <td>
                        <div className="mr-adm-cust-cell">
                          <span
                            className="mr-adm-cust-avatar"
                            style={{
                              backgroundColor: tone.bg,
                              color: tone.color,
                              border: `1px solid ${tone.border}`,
                            }}
                            aria-hidden="true"
                          >
                            {getInitials(rider.customerName)}
                          </span>
                          <div>
                            <div className="mr-adm-cust-name">{rider.customerName}</div>
                            <div className="mr-adm-cust-phone">{rider.phone}</div>
                          </div>
                        </div>
                      </td>
                      <td>{rider.email}</td>
                      <td>
                        <div className="mr-adm-dl-no">{rider.drivingLicenceNo}</div>
                        <div className="mr-adm-dl-expiry-row">
                          <span>Exp: {dlMeta.formatted}</span>
                          {dlMeta.badgeText && (
                            <span
                              className={`mr-adm-exp-warn ${
                                dlMeta.status === "expired" ? "is-expired" : "is-expiring"
                              }`}
                            >
                              ⚠ {dlMeta.badgeText}
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className={`mr-adm-pill ${badge.pillClass}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td>
                        <span className="mr-adm-vehicle-tag">{rider.assignedVehicle}</span>
                        <div className="mr-adm-booking-id">
                          {rider.bookingId}{" "}
                          <span className="mr-adm-booking-slot">• {rider.rideSlot}</span>
                        </div>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div className="mr-adm-actions-cell">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedUserId(rider.userId);
                              if (incomingSelectedId) {
                                navigate("/users", { replace: true });
                              }
                            }}
                            className="mr-adm-view-btn"
                          >
                            View Details
                          </button>

                          <div
                            className="mr-adm-menu-wrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              aria-label={`Row actions for ${rider.customerName}`}
                              aria-expanded={isMenuOpen}
                              onClick={() =>
                                setOpenMenuId((prev) =>
                                  prev === rider.userId ? null : rider.userId
                                )
                              }
                              className="mr-adm-menu-btn"
                            >
                              ⋯
                            </button>

                            {isMenuOpen && (
                              <div className="mr-adm-row-menu" role="menu">
                                <button
                                  type="button"
                                  role="menuitem"
                                  disabled={rider.kycStatusKey === "verified"}
                                  onClick={() => handleDecision(rider, "verified")}
                                >
                                  {rider.kycStatusKey === "verified"
                                    ? "✓ KYC Verified"
                                    : "Approve KYC"}
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setSelectedUserId(rider.userId);
                                    setOpenMenuId(null);
                                  }}
                                >
                                  Inspect DL / Review
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    navigate("/bookings");
                                  }}
                                >
                                  View Ride History
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Selected Rider DL/ID Inspection Modal */}
      {selectedRider && (
        <div
          className="mr-adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`KYC and details for ${selectedRider.customerName}`}
          onClick={closeRiderModal}
        >
          <div
            className="mr-adm-modal"
            style={{
              maxWidth: "640px",
              width: "100%",
              maxHeight: "88vh",
              display: "flex",
              flexDirection: "column",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mr-adm-modal-head">
              <div className="mr-adm-cust-cell">
                <span
                  className="mr-adm-cust-avatar"
                  style={{
                    backgroundColor: getAvatarTone(selectedRider.customerName).bg,
                    color: getAvatarTone(selectedRider.customerName).color,
                    border: `1px solid ${getAvatarTone(selectedRider.customerName).border}`,
                  }}
                  aria-hidden="true"
                >
                  {getInitials(selectedRider.customerName)}
                </span>
                <div>
                  <h3 style={{ margin: 0 }}>
                    {selectedRider.customerName}
                  </h3>
                  <div className="mr-adm-cust-phone" style={{ marginTop: "0.15rem" }}>
                    {selectedRider.email} • {selectedRider.phone}
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <span className={`mr-adm-pill ${getKycMeta(selectedRider.kycStatusKey).pillClass}`}>
                  {getKycMeta(selectedRider.kycStatusKey).label}
                </span>
                <button
                  type="button"
                  onClick={closeRiderModal}
                  className="mr-adm-modal-close"
                  aria-label="Close user details modal"
                >
                  ×
                </button>
              </div>
            </div>

            <div style={{ overflowY: "auto", paddingRight: "0.25rem", margin: "0.75rem 0" }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                  gap: "0.75rem",
                  padding: "0.9rem",
                  borderRadius: "10px",
                  backgroundColor: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  fontSize: "0.82rem",
                  color: "#334155",
                  marginBottom: "0.9rem",
                }}
              >
                <div>
                  <div style={{ color: "#64748b", fontSize: "0.73rem" }}>Driving Licence &amp; Expiry</div>
                  <div className="mr-adm-dl-no">{selectedRider.drivingLicenceNo || "Not submitted"}</div>
                  <div className="mr-adm-dl-expiry-row">
                    <span>Exp: {getLicenseExpiryMeta(selectedRider.licenseExpiry).formatted}</span>
                    {getLicenseExpiryMeta(selectedRider.licenseExpiry).badgeText && (
                      <span
                        className={`mr-adm-exp-warn ${
                          getLicenseExpiryMeta(selectedRider.licenseExpiry).status === "expired"
                            ? "is-expired"
                            : "is-expiring"
                        }`}
                      >
                        ⚠ {getLicenseExpiryMeta(selectedRider.licenseExpiry).badgeText}
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  <div style={{ color: "#64748b", fontSize: "0.73rem" }}>KYC Route / Masked ID</div>
                  <strong>{selectedRider.kycMethod}</strong>
                  {selectedRider.maskedIdNo ? ` (${selectedRider.maskedIdNo})` : ""}
                </div>
                <div>
                  <div style={{ color: "#64748b", fontSize: "0.73rem" }}>DL Front / Back Files</div>
                  <strong>
                    {selectedRider.dlFrontFile || "Not uploaded"} / {selectedRider.dlBackFile || "Not uploaded"}
                  </strong>
                </div>
                <div>
                  <div style={{ color: "#64748b", fontSize: "0.73rem" }}>Assigned Bike &amp; Emergency</div>
                  <strong>
                    {selectedRider.assignedVehicle} ({selectedRider.bookingId})
                  </strong>
                  <div style={{ fontSize: "0.74rem", color: "#64748b" }}>
                    SOS: {selectedRider.emergencyContactName || "—"} ({selectedRider.emergencyContactPhone || "—"})
                  </div>
                </div>
              </div>

              {selectedRider.kycStatusKey === "verified" && (
                <div
                  style={{
                    padding: "0.65rem 0.85rem",
                    borderRadius: "8px",
                    backgroundColor: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    color: "#166534",
                    fontSize: "0.8rem",
                    marginBottom: "0.75rem",
                  }}
                >
                  One-time KYC is already Verified for this rider. Re-approval is locked unless the account is blocked or rejected.
                </div>
              )}

              {selectedRider.kycNote && (
                <div style={{ fontSize: "0.8rem", color: "#475569", marginBottom: "0.75rem" }}>
                  <strong>Last Note:</strong> {selectedRider.kycNote}
                </div>
              )}

              <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontSize: "0.82rem", color: "#334155", marginBottom: "0.85rem" }}>
                Review / Rejection / Block Reason
                <input
                  type="text"
                  value={reviewNotes[selectedRider.userId] || ""}
                  onChange={(e) =>
                    setReviewNotes((p) => ({ ...p, [selectedRider.userId]: e.target.value }))
                  }
                  placeholder="e.g. DL verified against DigiLocker or Blurry DL back photo"
                  style={{ padding: "0.5rem 0.7rem", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.84rem" }}
                />
              </label>

              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                <button
                  type="button"
                  disabled={selectedRider.kycStatusKey === "verified"}
                  onClick={() => handleDecision(selectedRider, "verified")}
                  style={{
                    padding: "0.48rem 0.9rem",
                    borderRadius: "8px",
                    border: "none",
                    backgroundColor: selectedRider.kycStatusKey === "verified" ? "#94a3b8" : "#16A34A",
                    color: "#ffffff",
                    fontWeight: "600",
                    cursor: selectedRider.kycStatusKey === "verified" ? "not-allowed" : "pointer",
                    fontSize: "0.82rem",
                  }}
                >
                  {selectedRider.kycStatusKey === "verified" ? "KYC Verified" : "Approve KYC"}
                </button>
                <button
                  type="button"
                  onClick={() => handleDecision(selectedRider, "rejected")}
                  style={{
                    padding: "0.48rem 0.9rem",
                    borderRadius: "8px",
                    border: "1px solid #fecaca",
                    backgroundColor: "#fff5f5",
                    color: "#b91c1c",
                    fontWeight: "600",
                    cursor: "pointer",
                    fontSize: "0.82rem",
                  }}
                >
                  Reject KYC
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleDecision(
                      selectedRider,
                      selectedRider.kycStatusKey === "blocked" ? "pending" : "blocked"
                    )
                  }
                  style={{
                    padding: "0.48rem 0.9rem",
                    borderRadius: "8px",
                    border: "none",
                    backgroundColor: selectedRider.kycStatusKey === "blocked" ? "#475569" : "#0f172a",
                    color: "#ffffff",
                    fontWeight: "600",
                    cursor: "pointer",
                    fontSize: "0.82rem",
                  }}
                >
                  {selectedRider.kycStatusKey === "blocked" ? "Unblock User" : "Block User"}
                </button>
              </div>
            </div>

            <div className="mr-adm-modal-foot">
              <button type="button" className="mr-adm-btn-secondary" onClick={closeRiderModal}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
