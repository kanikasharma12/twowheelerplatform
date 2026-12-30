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
  const { staffUser, users, usersLoading, refreshUsers, reviewUserKyc } = useAuth();
  const { rides, addAuditLog } = useBooking();
  const location = useLocation();
  const navigate = useNavigate();

  const [selectedUserId, setSelectedUserId] = useState(
    () => location.state?.selectedUserId || ""
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [kycFilter, setKycFilter] = useState("all");
  const [reviewNotes, setReviewNotes] = useState({});
  const [kycError, setKycError] = useState("");
  const [kycSuccess, setKycSuccess] = useState("");
  const [isDecisionSaving, setIsDecisionSaving] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const incomingSelectedId = location.state?.selectedUserId;
  const effectiveSelectedId = incomingSelectedId || selectedUserId;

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

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedRecords = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, safePage, pageSize]);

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
    if (isDecisionSaving) return;
    setKycError("");
    setKycSuccess("");
    if (nextStatus === "verified" && !rider.dlReady) {
      setKycError("Cannot approve KYC while driving licence is pending or missing.");
      return;
    }
    const trimmedNote = reviewNotes[rider.userId]?.trim() || "";
    if (nextStatus === "rejected" && !trimmedNote) {
      setSelectedUserId(rider.userId);
      setKycError("Please provide a rejection reason before rejecting KYC.");
      return;
    }
    const note =
      trimmedNote ||
      (nextStatus === "unblock"
        ? `User unblocked by ${activeRole.toUpperCase()}.`
        : `KYC marked ${nextStatus.toUpperCase()} by ${activeRole.toUpperCase()}.`);
    setIsDecisionSaving(true);
    const result = await reviewUserKyc(rider.userId, nextStatus, note);
    setIsDecisionSaving(false);
    if (result && !result.ok) {
      setKycError(result.error || "Failed to update KYC.");
      return;
    }
    const actionLabel =
      nextStatus === "verified"
        ? "approved"
        : nextStatus === "rejected"
        ? "rejected"
        : nextStatus === "blocked"
        ? "blocked"
        : nextStatus === "unblock"
        ? "unblocked"
        : `marked ${nextStatus}`;
    setKycSuccess(`${rider.customerName}: KYC ${actionLabel} successfully.`);
    addAuditLog(activeRole, `KYC_${nextStatus.toUpperCase()}`, rider.userId, `${rider.customerName}: ${note}`);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.15rem" }}>
      {kycError && <div className="mra-error" role="alert">{kycError}</div>}
      {kycSuccess && <div className="mra-success" role="status">{kycSuccess}</div>}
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
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search name, phone, DL, booking, bike..."
                className="mr-adm-search-input"
              />
            </div>

            <select
              aria-label="Filter riders by KYC status"
              value={kycFilter}
              onChange={(e) => {
                setKycFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="mr-adm-filter-select"
            >
              <option value="all">All KYC Status</option>
              <option value="verified">Verified</option>
              <option value="pending">Pending</option>
              <option value="rejected">Rejected</option>
            </select>

            <button
              type="button"
              onClick={() => refreshUsers?.()}
              disabled={usersLoading}
              className="mr-adm-btn-secondary"
              style={{ height: "38px", padding: "0 0.8rem", fontSize: "0.82rem" }}
            >
              {usersLoading ? "Refreshing..." : "Refresh"}
            </button>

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

        <div className="mr-adm-table-wrap mr-adm-table-wrap--kyc">
          <table className="mr-adm-table mr-adm-table--kyc">
            <thead>
              <tr>
                <th>CUSTOMER</th>
                <th>EMAIL</th>
                <th>DRIVING LICENSE</th>
                <th>KYC STATUS</th>
                <th>VEHICLE &amp; BOOKING</th>
                <th style={{ textAlign: "center" }}>ACTIONS</th>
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
                pagedRecords.map((rider) => {
                  const badge = getKycMeta(rider.kycStatusKey);
                  const dlMeta = getLicenseExpiryMeta(rider.licenseExpiry);
                  const tone = getAvatarTone(rider.customerName);
                  const isSelected = selectedRider?.userId === rider.userId;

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
                      <td className="mr-adm-email-cell">{rider.email}</td>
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
                      <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                        <div className="mr-adm-actions-cell mr-adm-actions-cell--center">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedUserId(rider.userId);
                              if (incomingSelectedId) {
                                navigate("/users", { replace: true });
                              }
                            }}
                            className="mr-adm-icon-btn mr-adm-icon-btn--view"
                            data-tooltip="View Details"
                            title="View Details"
                            aria-label={`View Details for ${rider.customerName}`}
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                          </button>

                          {rider.kycStatusKey === "pending" && rider.dlReady && (
                            <>
                              <button
                                type="button"
                                disabled={isDecisionSaving}
                                onClick={() => handleDecision(rider, "verified")}
                                className="mr-adm-icon-btn mr-adm-icon-btn--view"
                                data-tooltip="Approve KYC"
                                title="Approve KYC"
                                aria-label={`Approve KYC for ${rider.customerName}`}
                              >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                              </button>
                              <button
                                type="button"
                                disabled={isDecisionSaving}
                                onClick={() => handleDecision(rider, "rejected")}
                                className="mr-adm-icon-btn"
                                style={{
                                  borderColor: "#fecaca",
                                  backgroundColor: "#fef2f2",
                                  color: "#b91c1c",
                                }}
                                data-tooltip="Reject KYC"
                                title="Reject KYC"
                                aria-label={`Reject KYC for ${rider.customerName}`}
                              >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <line x1="18" y1="6" x2="6" y2="18" />
                                  <line x1="6" y1="6" x2="18" y2="18" />
                                </svg>
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => navigate("/bookings")}
                            className="mr-adm-icon-btn mr-adm-icon-btn--history"
                            data-tooltip="Ride History"
                            title="Ride History"
                            aria-label={`Ride History for ${rider.customerName}`}
                          >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <circle cx="12" cy="12" r="10" />
                              <polyline points="12 6 12 12 16 14" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filteredRecords.length > 0 && (
          <div className="mra-pricing-pagination">
            <div style={{ display: "inline-flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
              <span className="mra-muted" style={{ fontSize: "0.78rem", whiteSpace: "nowrap" }}>
                Showing {(safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, filteredRecords.length)} of {filteredRecords.length} riders
              </span>
              <select
                className="mr-adm-filter-select mra-footer-page-select"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                aria-label="Rows per page"
                title="Rows per page"
              >
                {[10, 25, 50].map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </div>
            <div className="mra-actions">
              <button
                type="button"
                className="mr-adm-btn-secondary"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "#334155", whiteSpace: "nowrap" }}>
                Page {safePage} of {totalPages}
              </span>
              <button
                type="button"
                className="mr-adm-btn-secondary"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        )}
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
              {kycError && (
                <div className="mra-error" role="alert" style={{ marginBottom: "0.75rem" }}>
                  {kycError}
                </div>
              )}
              {kycSuccess && (
                <div className="mra-success" role="status" style={{ marginBottom: "0.75rem" }}>
                  {kycSuccess}
                </div>
              )}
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
                  {(selectedRider.dlFrontImage || selectedRider.dlBackImage) && (
                    <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.45rem", flexWrap: "wrap" }}>
                      {selectedRider.dlFrontImage && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewImage({
                              src: selectedRider.dlFrontImage,
                              label: `DL Front — ${selectedRider.customerName}`,
                            })
                          }
                          title="Preview DL Front Image"
                          style={{
                            display: "inline-block",
                            padding: 0,
                            border: "none",
                            background: "transparent",
                            cursor: "zoom-in",
                          }}
                        >
                          <img
                            src={selectedRider.dlFrontImage}
                            alt="DL Front"
                            style={{
                              width: "84px",
                              height: "54px",
                              objectFit: "cover",
                              borderRadius: "6px",
                              border: "1px solid #cbd5e1",
                              display: "block",
                            }}
                          />
                        </button>
                      )}
                      {selectedRider.dlBackImage && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewImage({
                              src: selectedRider.dlBackImage,
                              label: `DL Back — ${selectedRider.customerName}`,
                            })
                          }
                          title="Preview DL Back Image"
                          style={{
                            display: "inline-block",
                            padding: 0,
                            border: "none",
                            background: "transparent",
                            cursor: "zoom-in",
                          }}
                        >
                          <img
                            src={selectedRider.dlBackImage}
                            alt="DL Back"
                            style={{
                              width: "84px",
                              height: "54px",
                              objectFit: "cover",
                              borderRadius: "6px",
                              border: "1px solid #cbd5e1",
                              display: "block",
                            }}
                          />
                        </button>
                      )}
                    </div>
                  )}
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

              {selectedRider.kycStatusKey !== "verified" && !selectedRider.dlReady && (
                <div
                  style={{
                    padding: "0.65rem 0.85rem",
                    borderRadius: "8px",
                    backgroundColor: "#fffbeb",
                    border: "1px solid #fde68a",
                    color: "#92400e",
                    fontSize: "0.8rem",
                    marginBottom: "0.75rem",
                  }}
                >
                  Driving licence not submitted yet — <strong>Approve KYC</strong> unlocks once the rider submits their DL number and photos.
                </div>
              )}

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

              <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontSize: "0.82rem", color: "#334155" }}>
                Review / Rejection / Block Reason
                <input
                  type="text"
                  value={reviewNotes[selectedRider.userId] || ""}
                  onChange={(e) =>
                    setReviewNotes((p) => ({ ...p, [selectedRider.userId]: e.target.value }))
                  }
                  placeholder="e.g. DL verified against DigiLocker or Blurry DL back photo"
                  style={{ height: "42px", padding: "0 0.75rem", borderRadius: "8px", border: "1px solid #cbd5e1", fontSize: "0.84rem" }}
                />
              </label>
            </div>

            <div
              className="mr-adm-modal-foot"
              style={{
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "0.75rem",
                borderTop: "1px solid #e2e8f0",
                paddingTop: "0.95rem",
                marginTop: "0.25rem",
              }}
            >
              <div style={{ display: "flex", gap: "0.55rem", flexWrap: "wrap", alignItems: "center" }}>
                <button
                  type="button"
                  disabled={isDecisionSaving || selectedRider.kycStatusKey === "verified" || !selectedRider.dlReady}
                  title={
                    !selectedRider.dlReady
                      ? "Driving licence must be submitted before KYC can be verified"
                      : undefined
                  }
                  onClick={() => handleDecision(selectedRider, "verified")}
                  style={{
                    height: "38px",
                    padding: "0 0.95rem",
                    borderRadius: "8px",
                    border: "none",
                    backgroundColor:
                      selectedRider.kycStatusKey === "verified" || !selectedRider.dlReady
                        ? "#94a3b8"
                        : "#16A34A",
                    color: "#ffffff",
                    fontWeight: "600",
                    cursor:
                      isDecisionSaving || selectedRider.kycStatusKey === "verified" || !selectedRider.dlReady
                        ? "not-allowed"
                        : "pointer",
                    fontSize: "0.82rem",
                    opacity:
                      isDecisionSaving || selectedRider.kycStatusKey === "verified" || !selectedRider.dlReady ? 0.85 : 1,
                  }}
                >
                  {isDecisionSaving
                    ? "Saving..."
                    : selectedRider.kycStatusKey === "verified"
                    ? "KYC Verified"
                    : !selectedRider.dlReady
                    ? "Pending DL"
                    : "Approve KYC"}
                </button>
                <button
                  type="button"
                  disabled={isDecisionSaving}
                  onClick={() => handleDecision(selectedRider, "rejected")}
                  style={{
                    height: "38px",
                    padding: "0 0.95rem",
                    borderRadius: "8px",
                    border: "1px solid #fecaca",
                    backgroundColor: "#fff5f5",
                    color: "#b91c1c",
                    fontWeight: "600",
                    cursor: isDecisionSaving ? "wait" : "pointer",
                    fontSize: "0.82rem",
                  }}
                >
                  Reject KYC
                </button>
                <button
                  type="button"
                  disabled={isDecisionSaving}
                  onClick={() =>
                    handleDecision(
                      selectedRider,
                      selectedRider.kycStatusKey === "blocked" ? "unblock" : "blocked"
                    )
                  }
                  style={{
                    height: "38px",
                    padding: "0 0.95rem",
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

              <button type="button" className="mr-adm-btn-secondary" onClick={closeRiderModal}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {previewImage && (
        <div
          className="mr-adm-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={previewImage.label}
          onClick={() => setPreviewImage(null)}
          style={{ zIndex: 80 }}
        >
          <div
            className="mr-adm-modal"
            style={{ maxWidth: "720px", width: "100%", padding: "1rem" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mr-adm-modal-head" style={{ marginBottom: "0.75rem" }}>
              <h3 style={{ margin: 0, fontSize: "1rem" }}>{previewImage.label}</h3>
              <button
                type="button"
                className="mr-adm-modal-close"
                aria-label="Close image preview"
                onClick={() => setPreviewImage(null)}
              >
                ×
              </button>
            </div>
            <img
              src={previewImage.src}
              alt={previewImage.label}
              style={{
                width: "100%",
                maxHeight: "70vh",
                objectFit: "contain",
                borderRadius: "8px",
                backgroundColor: "#f8fafc",
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
