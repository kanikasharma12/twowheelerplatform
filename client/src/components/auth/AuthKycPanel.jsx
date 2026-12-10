/**
- Sign-in, registration, profile/emergency contact, and KYC verification panel.
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function AuthKycPanel() {
  const {
    user,
    isCustomerLoggedIn,
    logoutUser,
    updateProfile,
    submitKycVerification,
    resetKyc,
  } = useAuth();

  const isVerified = user.kycStatus === "verified";

  const [kycForm, setKycForm] = useState({
    name: user.name || "",
    email: user.email || "",
    drivingLicenceNo: user.drivingLicenceNo || "",
    kycMethod: user.kycMethod || "DigiLocker / Offline Mask",
    emergencyContactName: user.emergencyContactName || "",
    emergencyContactPhone: user.emergencyContactPhone || "",
    dlFrontFile: user.dlFrontFile || "dl-front.jpg",
    dlBackFile: user.dlBackFile || "dl-back.jpg",
    selfieMatched: Boolean(user.selfieMatched),
  });
  const [kycMsg, setKycMsg] = useState("");

  useEffect(() => {
    setKycForm({
      name: user.name || "",
      email: user.email || "",
      drivingLicenceNo: user.drivingLicenceNo || "",
      kycMethod: user.kycMethod || "DigiLocker / Offline Mask",
      emergencyContactName: user.emergencyContactName || "",
      emergencyContactPhone: user.emergencyContactPhone || "",
      dlFrontFile: user.dlFrontFile || "dl-front.jpg",
      dlBackFile: user.dlBackFile || "dl-back.jpg",
      selfieMatched: Boolean(user.selfieMatched),
    });
  }, [user]);

  const handleKycSubmit = (e) => {
    e.preventDefault();
    if (!kycForm.name.trim() || !kycForm.drivingLicenceNo.trim()) {
      setKycMsg("Name and Driving Licence number are required.");
      return;
    }
    submitKycVerification(kycForm);
    setKycMsg("One-time KYC saved and marked as VERIFIED.");
  };

  const handleEmergencySave = (e) => {
    e.preventDefault();
    updateProfile({
      emergencyContactName: kycForm.emergencyContactName.trim(),
      emergencyContactPhone: kycForm.emergencyContactPhone.trim(),
    });
    setKycMsg("Emergency contact updated.");
  };

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
        gap: "1.25rem",
        alignItems: "start",
      }}
    >
      {/* Left Card: Customer Account Summary */}
      <div
        style={{
          padding: "1.15rem",
          borderRadius: "10px",
          border: "1px solid #e2e8f0",
          backgroundColor: "#ffffff",
          display: "flex",
          flexDirection: "column",
          gap: "0.65rem",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <h2 style={{ margin: 0, fontSize: "1.05rem", color: "#0f172a" }}>
            1. Rider Profile
          </h2>
          <span
            style={{
              fontSize: "0.75rem",
              fontWeight: "700",
              padding: "0.2rem 0.55rem",
              borderRadius: "999px",
              backgroundColor: isVerified ? "#dcfce7" : "#fef3c7",
              color: isVerified ? "#166534" : "#92400e",
            }}
          >
            KYC: {(user.kycStatus || "pending").toUpperCase()}
          </span>
        </div>

        <p style={{ margin: 0, fontSize: "0.88rem", color: "#334155" }}>
          <strong>Name:</strong> {user.name}
        </p>
        <p style={{ margin: 0, fontSize: "0.88rem", color: "#334155" }}>
          <strong>Mobile:</strong> {user.phone}
        </p>
        <p style={{ margin: 0, fontSize: "0.88rem", color: "#334155" }}>
          <strong>Email:</strong> {user.email || "Not added"}
        </p>
        <p style={{ margin: 0, fontSize: "0.88rem", color: "#334155" }}>
          <strong>Driving Licence:</strong> {user.drivingLicenceNo || "Pending"}
        </p>

        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", marginTop: "0.35rem" }}>
          {isCustomerLoggedIn ? (
            <button
              type="button"
              onClick={logoutUser}
              style={{
                padding: "0.45rem 0.85rem",
                borderRadius: "6px",
                border: "1px solid #cbd5e1",
                backgroundColor: "#f8fafc",
                color: "#334155",
                fontWeight: "600",
                cursor: "pointer",
                fontSize: "0.84rem",
              }}
            >
              Sign Out
            </button>
          ) : (
            <Link
              to="/login"
              style={{
                textDecoration: "none",
                padding: "0.45rem 0.85rem",
                borderRadius: "6px",
                backgroundColor: "#16A34A",
                color: "#ffffff",
                fontWeight: "600",
                fontSize: "0.84rem",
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
          padding: "1.15rem",
          borderRadius: "10px",
          border: "1px solid #e2e8f0",
          backgroundColor: "#ffffff",
          display: "flex",
          flexDirection: "column",
          gap: "0.7rem",
        }}
      >
        <h2 style={{ margin: 0, fontSize: "1.05rem", color: "#0f172a" }}>
          2. One-Time KYC & Emergency Contact
        </h2>

        {isVerified ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            <div
              style={{
                padding: "0.8rem 0.9rem",
                borderRadius: "8px",
                backgroundColor: "#f0fdf4",
                border: "1px solid #bbf7d0",
                color: "#166534",
                fontSize: "0.86rem",
              }}
            >
              <strong>One-Time KYC Completed:</strong> Your KYC is verified and persisted. You do not need to re-submit KYC for future bookings or checkout.
            </div>

            <form onSubmit={handleEmergencySave} style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem" }}>
                <input
                  type="text"
                  value={kycForm.emergencyContactName}
                  onChange={(e) => setKycForm((p) => ({ ...p, emergencyContactName: e.target.value }))}
                  placeholder="Emergency Contact Name"
                  style={{ padding: "0.45rem 0.6rem", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
                />
                <input
                  type="tel"
                  value={kycForm.emergencyContactPhone}
                  onChange={(e) => setKycForm((p) => ({ ...p, emergencyContactPhone: e.target.value }))}
                  placeholder="Emergency Contact Phone"
                  style={{ padding: "0.45rem 0.6rem", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
                />
              </div>

              <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                <button
                  type="submit"
                  style={{
                    padding: "0.48rem 0.9rem",
                    borderRadius: "6px",
                    border: "none",
                    backgroundColor: "#16A34A",
                    color: "#ffffff",
                    fontWeight: "600",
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
                    setKycMsg("KYC status reset to PENDING for testing.");
                  }}
                  style={{
                    padding: "0.48rem 0.85rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#f8fafc",
                    color: "#334155",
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
          <form
            onSubmit={handleKycSubmit}
            style={{ display: "flex", flexDirection: "column", gap: "0.65rem" }}
          >
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem" }}>
              <input
                type="text"
                value={kycForm.name}
                onChange={(e) => setKycForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Full Name *"
                style={{ padding: "0.45rem 0.6rem", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
              />
              <input
                type="email"
                value={kycForm.email}
                onChange={(e) => setKycForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="Email Address"
                style={{ padding: "0.45rem 0.6rem", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem" }}>
              <input
                type="text"
                value={kycForm.drivingLicenceNo}
                onChange={(e) => setKycForm((p) => ({ ...p, drivingLicenceNo: e.target.value }))}
                placeholder="Driving Licence No. *"
                style={{ padding: "0.45rem 0.6rem", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
              />
              <select
                value={kycForm.kycMethod}
                onChange={(e) => setKycForm((p) => ({ ...p, kycMethod: e.target.value }))}
                style={{ padding: "0.45rem 0.6rem", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
              >
                <option value="DigiLocker / Offline Mask">DigiLocker / Masked ID</option>
                <option value="DL + Offline Aadhaar">DL + Offline Aadhaar</option>
              </select>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem" }}>
              <input
                type="text"
                value={kycForm.emergencyContactName}
                onChange={(e) => setKycForm((p) => ({ ...p, emergencyContactName: e.target.value }))}
                placeholder="Emergency Contact Name"
                style={{ padding: "0.45rem 0.6rem", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
              />
              <input
                type="tel"
                value={kycForm.emergencyContactPhone}
                onChange={(e) => setKycForm((p) => ({ ...p, emergencyContactPhone: e.target.value }))}
                placeholder="Emergency Contact Phone"
                style={{ padding: "0.45rem 0.6rem", borderRadius: "6px", border: "1px solid #cbd5e1", fontSize: "0.85rem" }}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.6rem", fontSize: "0.8rem" }}>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", color: "#475569" }}>
                DL Front Image
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    setKycForm((p) => ({
                      ...p,
                      dlFrontFile: e.target.files?.[0]?.name || p.dlFrontFile,
                    }))
                  }
                />
              </label>
              <label style={{ display: "flex", flexDirection: "column", gap: "0.25rem", color: "#475569" }}>
                DL Back Image
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    setKycForm((p) => ({
                      ...p,
                      dlBackFile: e.target.files?.[0]?.name || p.dlBackFile,
                    }))
                  }
                />
              </label>
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.84rem", color: "#334155" }}>
              <input
                type="checkbox"
                checked={kycForm.selfieMatched}
                onChange={(e) => setKycForm((p) => ({ ...p, selfieMatched: e.target.checked }))}
              />
              Selfie checked against driving licence photo
            </label>

            <button
              type="submit"
              style={{
                padding: "0.52rem 0.95rem",
                borderRadius: "6px",
                border: "none",
                backgroundColor: "#16A34A",
                color: "#ffffff",
                fontWeight: "600",
                cursor: "pointer",
                fontSize: "0.85rem",
              }}
            >
              Submit One-Time KYC
            </button>
          </form>
        )}

        {kycMsg && (
          <p style={{ margin: "0.2rem 0 0", fontSize: "0.82rem", color: "#15803d" }}>{kycMsg}</p>
        )}
      </div>
    </div>
  );
}