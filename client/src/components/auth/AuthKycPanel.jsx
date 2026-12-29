/**
 * Sign-in, registration, profile/emergency contact, and KYC verification panel.
 */
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

function DlUploadDropzone({ id, label, fileName, previewUrl, onFileSelected, onError }) {
  const [dragActive, setDragActive] = useState(false);

  const handleFiles = (files) => {
    const file = files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onError?.("Please select a valid image file (PNG, JPG, or WEBP).");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      onError?.(`${file.name} exceeds the 2 MB image limit.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      onFileSelected({
        fileName: file.name,
        dataUrl: typeof reader.result === "string" ? reader.result : "",
      });
    };
    reader.onerror = () => {
      onError?.(`Could not read ${file.name}.`);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.35rem" }}>
      <span style={{ fontSize: "0.8rem", fontWeight: "600", color: "#334155" }}>
        {label} <span style={{ color: "#dc2626" }}>*</span>
      </span>
      <label
        htmlFor={id}
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          handleFiles(e.dataTransfer?.files);
        }}
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "0.3rem",
          padding: "0.95rem 0.75rem",
          borderRadius: "10px",
          border: dragActive
            ? "1.5px dashed #16a34a"
            : fileName
            ? "1.5px solid #86efac"
            : "1.5px dashed #cbd5e1",
          backgroundColor: dragActive || fileName ? "#f0fdf4" : "#f8fafc",
          cursor: "pointer",
          textAlign: "center",
          transition: "border-color 0.15s ease, background-color 0.15s ease",
        }}
      >
        <input
          id={id}
          type="file"
          accept="image/*"
          onChange={(e) => handleFiles(e.target.files)}
          style={{ display: "none" }}
        />
        <span
          style={{
            fontSize: "0.8rem",
            fontWeight: "700",
            color: fileName ? "#15803d" : "#0f172a",
            wordBreak: "break-word",
          }}
        >
          {fileName ? `✓ ${fileName}` : "Click or drag image to upload"}
        </span>
        <span style={{ fontSize: "0.72rem", color: "#64748b" }}>
          {fileName ? "Click to replace file" : "PNG, JPG or WEBP (max 2 MB)"}
        </span>
        {previewUrl && (
          <img
            src={previewUrl}
            alt={label}
            style={{
              marginTop: "0.35rem",
              maxHeight: "72px",
              maxWidth: "100%",
              borderRadius: "6px",
              border: "1px solid #cbd5e1",
              objectFit: "cover",
            }}
          />
        )}
      </label>
    </div>
  );
}

const INPUT_STYLE = {
  height: "44px",
  padding: "0 0.85rem",
  borderRadius: "8px",
  border: "1px solid #cbd5e1",
  fontSize: "0.86rem",
  color: "#0f172a",
  backgroundColor: "#ffffff",
  width: "100%",
  boxSizing: "border-box",
};

export default function AuthKycPanel() {
  const location = useLocation();
  const returnTo = location.state?.from;
  const {
    user,
    isCustomerLoggedIn,
    logoutUser,
    updateProfile,
    submitKycVerification,
    resetKyc,
  } = useAuth();

  const isVerified = user.kycStatus === "verified";
  const isRejected = user.kycStatus === "rejected";
  const isBlocked = user.kycStatus === "blocked";
  const [isSavingKyc, setIsSavingKyc] = useState(false);

  const [kycForm, setKycForm] = useState({
    name: user.name || "",
    email: user.email || "",
    drivingLicenceNo: user.drivingLicenceNo || "",
    kycMethod: user.kycMethod || "DigiLocker / Offline Mask",
    emergencyContactName: user.emergencyContactName || "",
    emergencyContactPhone: user.emergencyContactPhone || "",
    dlFrontFile: user.dlFrontFile || "",
    dlBackFile: user.dlBackFile || "",
    dlFrontImage: user.dlFrontImage || "",
    dlBackImage: user.dlBackImage || "",
    selfieMatched: Boolean(user.selfieMatched),
  });
  const [kycFeedback, setKycFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    setKycForm({
      name: user.name || "",
      email: user.email || "",
      drivingLicenceNo: user.drivingLicenceNo || "",
      kycMethod: user.kycMethod || "DigiLocker / Offline Mask",
      emergencyContactName: user.emergencyContactName || "",
      emergencyContactPhone: user.emergencyContactPhone || "",
      dlFrontFile: user.dlFrontFile || "",
      dlBackFile: user.dlBackFile || "",
      dlFrontImage: user.dlFrontImage || "",
      dlBackImage: user.dlBackImage || "",
      selfieMatched: Boolean(user.selfieMatched),
    });
  }, [user]);

  const handleKycSubmit = async (e) => {
    e.preventDefault();
    if (isSavingKyc) return;
    if (isBlocked) {
      setKycFeedback({ type: "error", text: "Account is blocked. Please contact MotoRide support." });
      return;
    }
    if (!kycForm.name.trim()) {
      setKycFeedback({ type: "error", text: "Full Name is required." });
      return;
    }
    if (!kycForm.drivingLicenceNo.trim()) {
      setKycFeedback({ type: "error", text: "Driving Licence Number is required." });
      return;
    }
    if (!kycForm.dlFrontFile || !kycForm.dlBackFile) {
      setKycFeedback({
        type: "error",
        text: "Please upload both DL Front Image and DL Back Image before submitting.",
      });
      return;
    }
    setIsSavingKyc(true);
    setKycFeedback({ type: "", text: "" });
    const result = await submitKycVerification(kycForm);
    setIsSavingKyc(false);
    if (!result?.ok) {
      setKycFeedback({ type: "error", text: result?.error || "Failed to submit KYC." });
      return;
    }
    setKycFeedback({
      type: "success",
      text:
        result?.user?.kycStatus === "verified"
          ? "One-time KYC saved and verified."
          : "KYC submitted for admin review. Status will update automatically once approved.",
    });
  };

  const handleEmergencySave = async (e) => {
    e.preventDefault();
    if (isSavingKyc) return;
    setIsSavingKyc(true);
    const result = await submitKycVerification({
      ...kycForm,
      emergencyOnly: true,
    });
    setIsSavingKyc(false);
    if (!result?.ok) {
      updateProfile({
        emergencyContactName: kycForm.emergencyContactName.trim(),
        emergencyContactPhone: kycForm.emergencyContactPhone.trim(),
      });
    }
    setKycFeedback({ type: "success", text: "Emergency contact updated." });
  };

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))",
        gap: "24px",
        alignItems: "start",
      }}
    >
      {/* Left Card: Customer Account Summary */}
      <div
        className="mr-kyc-profile-card"
        style={{
          boxSizing: "border-box",
          padding: "1.5rem",
          borderRadius: "14px",
          border: "1px solid #e2e8f0",
          backgroundColor: "#ffffff",
          boxShadow: "0 10px 26px rgba(15, 23, 42, 0.04)",
          display: "flex",
          flexDirection: "column",
          gap: "0.95rem",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
          <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: "800", color: "#0f172a" }}>
            1. Rider Profile
          </h2>
          <span
            style={{
              fontSize: "0.74rem",
              fontWeight: "700",
              padding: "0.25rem 0.65rem",
              borderRadius: "999px",
              backgroundColor: isVerified ? "#dcfce7" : "#fef3c7",
              color: isVerified ? "#166534" : "#92400e",
            }}
          >
            KYC: {(user.kycStatus || "pending").toUpperCase()}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "0.55rem",
            padding: "0.9rem",
            borderRadius: "10px",
            backgroundColor: "#f8fafc",
            border: "1px solid #f1f5f9",
            fontSize: "0.88rem",
            color: "#334155",
          }}
        >
          <div><strong>Name:</strong> {user.name}</div>
          <div><strong>Mobile:</strong> {user.phone}</div>
          <div><strong>Email:</strong> {user.email || "Not added"}</div>
          <div><strong>Driving Licence:</strong> {user.drivingLicenceNo || "Pending"}</div>
        </div>

            <div
          style={{
            padding: "0.7rem 0.85rem",
            borderRadius: "10px",
            backgroundColor: isVerified ? "#f0fdf4" : isRejected || isBlocked ? "#fef2f2" : "#fffbeb",
            border: `1px solid ${isVerified ? "#bbf7d0" : isRejected || isBlocked ? "#fecaca" : "#fde68a"}`,
            color: isVerified ? "#166534" : isRejected || isBlocked ? "#991b1b" : "#92400e",
            fontSize: "0.8rem",
            lineHeight: 1.45,
            fontWeight: "500",
          }}
        >
          {isVerified
            ? "Your driving licence is verified. You are ready for express hub pickup."
            : isBlocked
            ? "Your account is blocked. Please contact MotoRide support."
            : isRejected
            ? `Your KYC was rejected${user.kycNote ? `: ${user.kycNote}` : ". Please re-submit your Driving Licence."}`
            : "Complete your one-time KYC on the right to unlock instant bike pickups."}
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
            padding: "0.85rem 0.9rem",
            borderRadius: "10px",
            backgroundColor: "#f8fafc",
            border: "1px solid #e2e8f0",
          }}
        >
          <span
            style={{
              fontSize: "0.78rem",
              fontWeight: "700",
              color: "#0f172a",
              textTransform: "uppercase",
              letterSpacing: "0.04em",
            }}
          >
            Before You Ride · KYC Checklist
          </span>
          <ul
            style={{
              margin: 0,
              padding: 0,
              listStyle: "none",
              display: "flex",
              flexDirection: "column",
              gap: "0.4rem",
              fontSize: "0.81rem",
              color: "#475569",
            }}
          >
            <li style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
              <span style={{ color: "#16a34a", fontWeight: "700" }}>✓</span>
              <span>Valid Driving Licence number required</span>
            </li>
            <li style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
              <span style={{ color: "#16a34a", fontWeight: "700" }}>✓</span>
              <span>Clear front &amp; back DL photos (no glare)</span>
            </li>
            <li style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
              <span style={{ color: "#16a34a", fontWeight: "700" }}>✓</span>
              <span>Quick one-time verification before pickup</span>
            </li>
          </ul>
        </div>

        {returnTo?.pathname && (
          <Link
            to={returnTo.pathname}
            state={returnTo.state}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0.55rem 0.9rem",
              borderRadius: "9px",
              border: "1px solid #bbf7d0",
              backgroundColor: "#f0fdf4",
              color: "#15803d",
              fontSize: "0.84rem",
              fontWeight: "700",
              textDecoration: "none",
            }}
          >
            ← Return to Checkout
          </Link>
        )}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.6rem",
            flexWrap: "wrap",
            borderTop: "1px solid #e2e8f0",
            paddingTop: "0.95rem",
            marginTop: "0.1rem",
          }}
        >
          {isCustomerLoggedIn ? (
            <button
              type="button"
              onClick={logoutUser}
              className="mr-kyc-signout-btn"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>Sign Out</span>
            </button>
          ) : (
            <Link
              to="/login"
              style={{
                textDecoration: "none",
                height: "38px",
                padding: "0 1rem",
                borderRadius: "8px",
                backgroundColor: "#16A34A",
                color: "#ffffff",
                fontWeight: "700",
                fontSize: "0.84rem",
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              Go to Customer Login
            </Link>
          )}
        </div>
      </div>

      {/* Right Card: One-Time KYC Status / Submission */}
      <div
        style={{
          boxSizing: "border-box",
          padding: "1.5rem",
          borderRadius: "14px",
          border: "1px solid #e2e8f0",
          backgroundColor: "#ffffff",
          boxShadow: "0 10px 26px rgba(15, 23, 42, 0.04)",
          display: "flex",
          flexDirection: "column",
          gap: "0.95rem",
        }}
      >
        <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: "800", color: "#0f172a" }}>
          2. One-Time KYC &amp; Emergency Contact
        </h2>

        {isVerified ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
            <div
              style={{
                padding: "0.85rem 1rem",
                borderRadius: "10px",
                backgroundColor: "#f0fdf4",
                border: "1px solid #bbf7d0",
                color: "#166534",
                fontSize: "0.86rem",
                lineHeight: 1.45,
              }}
            >
              <strong>One-Time KYC Completed:</strong> Your KYC is verified and persisted. You do not need to re-submit KYC for future bookings or checkout.
            </div>

            <form onSubmit={handleEmergencySave} style={{ display: "flex", flexDirection: "column", gap: "0.95rem" }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0.75rem" }}>
                <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontSize: "0.8rem", fontWeight: "600", color: "#334155" }}>
                  <span>Emergency Contact Name</span>
                  <input
                    type="text"
                    value={kycForm.emergencyContactName}
                    onChange={(e) => setKycForm((p) => ({ ...p, emergencyContactName: e.target.value }))}
                    placeholder="Contact person"
                    style={INPUT_STYLE}
                  />
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontSize: "0.8rem", fontWeight: "600", color: "#334155" }}>
                  <span>Emergency Contact Phone</span>
                  <input
                    type="tel"
                    value={kycForm.emergencyContactPhone}
                    onChange={(e) => setKycForm((p) => ({ ...p, emergencyContactPhone: e.target.value }))}
                    placeholder="+91 98765 00000"
                    style={INPUT_STYLE}
                  />
                </label>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: "0.65rem",
                  flexWrap: "wrap",
                  borderTop: "1px solid #e2e8f0",
                  paddingTop: "0.95rem",
                }}
              >
                <button
                  type="submit"
                  style={{
                    height: "38px",
                    padding: "0 1rem",
                    borderRadius: "8px",
                    border: "none",
                    backgroundColor: "#16A34A",
                    color: "#ffffff",
                    fontWeight: "700",
                    cursor: "pointer",
                    fontSize: "0.84rem",
                  }}
                >
                  Update Emergency Contact
                </button>

                <button
                  type="button"
                  onClick={() => {
                    resetKyc();
                    setKycFeedback({ type: "success", text: "KYC status reset to PENDING for testing." });
                  }}
                  style={{
                    height: "38px",
                    padding: "0 1rem",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#f8fafc",
                    color: "#334155",
                    fontWeight: "600",
                    fontSize: "0.83rem",
                    cursor: "pointer",
                  }}
                >
                  Reset KYC (Test)
                </button>
              </div>
            </form>
          </div>
        ) : (
          <form onSubmit={handleKycSubmit} style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0.75rem" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontSize: "0.8rem", fontWeight: "600", color: "#334155" }}>
                <span>Full Name <span style={{ color: "#dc2626" }}>*</span></span>
                <input
                  type="text"
                  required
                  value={kycForm.name}
                  onChange={(e) => setKycForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Enter full name"
                  style={INPUT_STYLE}
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontSize: "0.8rem", fontWeight: "600", color: "#334155" }}>
                <span>Email Address</span>
                <input
                  type="email"
                  value={kycForm.email}
                  onChange={(e) => setKycForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="rider@example.com"
                  style={INPUT_STYLE}
                />
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0.75rem" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontSize: "0.8rem", fontWeight: "600", color: "#334155" }}>
                <span>Driving Licence No. <span style={{ color: "#dc2626" }}>*</span></span>
                <input
                  type="text"
                  required
                  value={kycForm.drivingLicenceNo}
                  onChange={(e) => setKycForm((p) => ({ ...p, drivingLicenceNo: e.target.value }))}
                  placeholder="e.g. CH01 20230012345"
                  style={INPUT_STYLE}
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontSize: "0.8rem", fontWeight: "600", color: "#334155" }}>
                <span>Verification Method</span>
                <select
                  value={kycForm.kycMethod}
                  onChange={(e) => setKycForm((p) => ({ ...p, kycMethod: e.target.value }))}
                  style={INPUT_STYLE}
                >
                  <option value="DigiLocker / Offline Mask">DigiLocker / Masked ID</option>
                  <option value="DL + Offline Aadhaar">DL + Offline Aadhaar</option>
                </select>
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0.75rem" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontSize: "0.8rem", fontWeight: "600", color: "#334155" }}>
                <span>Emergency Contact Name</span>
                <input
                  type="text"
                  value={kycForm.emergencyContactName}
                  onChange={(e) => setKycForm((p) => ({ ...p, emergencyContactName: e.target.value }))}
                  placeholder="Contact person"
                  style={INPUT_STYLE}
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.3rem", fontSize: "0.8rem", fontWeight: "600", color: "#334155" }}>
                <span>Emergency Contact Phone</span>
                <input
                  type="tel"
                  value={kycForm.emergencyContactPhone}
                  onChange={(e) => setKycForm((p) => ({ ...p, emergencyContactPhone: e.target.value }))}
                  placeholder="+91 98765 00000"
                  style={INPUT_STYLE}
                />
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "0.75rem" }}>
              <DlUploadDropzone
                id="kyc-dl-front"
                label="DL Front Image"
                fileName={kycForm.dlFrontFile}
                previewUrl={kycForm.dlFrontImage}
                onError={(msg) => setKycFeedback({ type: "error", text: msg })}
                onFileSelected={({ fileName, dataUrl }) =>
                  setKycForm((p) => ({ ...p, dlFrontFile: fileName, dlFrontImage: dataUrl }))
                }
              />
              <DlUploadDropzone
                id="kyc-dl-back"
                label="DL Back Image"
                fileName={kycForm.dlBackFile}
                previewUrl={kycForm.dlBackImage}
                onError={(msg) => setKycFeedback({ type: "error", text: msg })}
                onFileSelected={({ fileName, dataUrl }) =>
                  setKycForm((p) => ({ ...p, dlBackFile: fileName, dlBackImage: dataUrl }))
                }
              />
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.84rem", color: "#334155", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={kycForm.selfieMatched}
                onChange={(e) => setKycForm((p) => ({ ...p, selfieMatched: e.target.checked }))}
              />
              Selfie checked against driving licence photo
            </label>

            <button
              type="submit"
              disabled={isSavingKyc}
              style={{
                height: "42px",
                padding: "0 1.15rem",
                borderRadius: "9px",
                border: "none",
                backgroundColor: isSavingKyc ? "#86efac" : "#16A34A",
                color: "#ffffff",
                fontWeight: "700",
                cursor: isSavingKyc ? "wait" : "pointer",
                fontSize: "0.88rem",
              }}
            >
              Submit One-Time KYC
            </button>
          </form>
        )}

        {kycFeedback.text && !(isVerified && kycFeedback.text === "One-time KYC saved and marked as VERIFIED.") && (
          <p
            role="status"
            style={{
              margin: 0,
              padding: "0.6rem 0.8rem",
              borderRadius: "8px",
              fontSize: "0.82rem",
              fontWeight: "600",
              backgroundColor: kycFeedback.type === "error" ? "#fef2f2" : "#f0fdf4",
              color: kycFeedback.type === "error" ? "#b91c1c" : "#15803d",
              border: `1px solid ${kycFeedback.type === "error" ? "#fecaca" : "#bbf7d0"}`,
            }}
          >
            {kycFeedback.text}
          </p>
        )}
      </div>
    </div>
  );
}
