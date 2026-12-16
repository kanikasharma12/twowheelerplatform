const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const authRoutes = require("./routes/authRoutes");
const vehicleRoutes = require("./routes/vehicleRoutes");
const adminUserRoutes = require("./routes/adminUserRoutes");
const adminRoutes = require("./routes/adminRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const { seedVehiclesIfEmpty } = require("./seedVehicles");

const app = express();

const configuredOrigins = [
  process.env.CLIENT_URL,
  process.env.DASHBOARD_URL,
  ...(process.env.CORS_ORIGINS || "").split(","),
]
  .map((origin) => (origin || "").trim().replace(/\/+$/, ""))
  .filter(Boolean);

const localDevOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
];

const allowedOrigins = new Set([...localDevOrigins, ...configuredOrigins]);

// Middleware
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || configuredOrigins.length === 0) {
        return callback(null, true);
      }
      const normalized = origin.replace(/\/+$/, "");
      if (allowedOrigins.has(normalized)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "10mb" }));

// Routes
app.get("/", (req, res) => {
  res.json({ success: true, message: "MotoRide Backend Server is running!" });
});
app.get("/api/health", (req, res) => {
  res.json({ success: true, status: "ok" });
});
app.use("/api/auth", authRoutes);
app.use("/api/vehicles", vehicleRoutes);
app.use("/api/admin", adminUserRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/bookings", bookingRoutes);

app.use((err, req, res, next) => {
  if (!err) return next();
  const statusCode = err.message?.includes("CORS") ? 403 : err.status || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal server error",
  });
});

const PORT = process.env.PORT || 5000;
const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;

async function startServer() {
  if (!mongoUri) {
    throw new Error("Set MONGODB_URI (or MONGO_URI) in server/.env.");
  }

  await mongoose.connect(mongoUri);
  console.log("MongoDB connected successfully");
  await seedVehiclesIfEmpty();
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(async (error) => {
  console.error("Server startup failed:", error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
});