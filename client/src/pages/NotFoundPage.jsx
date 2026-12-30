import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <section
      style={{
        minHeight: "calc(100vh - 180px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "3rem 1.25rem",
        background: "linear-gradient(180deg, #f3faf6 0%, #ffffff 100%)",
      }}
    >
      <div
        style={{
          maxWidth: "480px",
          width: "100%",
          background: "#ffffff",
          border: "1px solid #d1e7dd",
          borderRadius: "16px",
          padding: "2.25rem 1.75rem",
          textAlign: "center",
          boxShadow: "0 12px 32px rgba(15, 23, 42, 0.06)",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "0.35rem 0.85rem",
            borderRadius: "999px",
            background: "#dcfce7",
            color: "#15803d",
            fontWeight: 700,
            fontSize: "0.8rem",
            letterSpacing: "0.06em",
            marginBottom: "1rem",
          }}
        >
          404 ERROR
        </div>
        <h1
          style={{
            margin: "0 0 0.6rem",
            fontSize: "1.75rem",
            fontWeight: 800,
            color: "#0f172a",
          }}
        >
          Page Not Found
        </h1>
        <p
          style={{
            margin: "0 0 1.75rem",
            color: "#475569",
            fontSize: "0.96rem",
            lineHeight: 1.55,
          }}
        >
          The page you are looking for does not exist or may have been moved.
          Let&apos;s get you back on the road.
        </p>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.75rem",
            justifyContent: "center",
          }}
        >
          <Link
            to="/"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0.65rem 1.25rem",
              borderRadius: "10px",
              background: "#16a34a",
              color: "#ffffff",
              fontWeight: 600,
              fontSize: "0.92rem",
              textDecoration: "none",
            }}
          >
            Back to Home
          </Link>
          <Link
            to="/vehicles"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0.65rem 1.25rem",
              borderRadius: "10px",
              background: "#f8fafc",
              color: "#0f172a",
              border: "1px solid #cbd5e1",
              fontWeight: 600,
              fontSize: "0.92rem",
              textDecoration: "none",
            }}
          >
            Browse Vehicles
          </Link>
        </div>
      </div>
    </section>
  );
}
