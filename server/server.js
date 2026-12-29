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
const couponRoutes = require("./routes/couponRoutes");
const contactRoutes = require("./routes/contactRoutes");
const { seedVehiclesIfEmpty } = require("./seedVehicles");
const { ensureAdminExists } = require("./seedAdmin");
const Settings = require("./models/Settings");

const app = express();
app.set("trust proxy", 1);

const configuredOrigins = [
  process.env.CLIENT_URL,
  process.env.DASHBOARD_URL,
  ...(process.env.CORS_ORIGIN || "").split(","),
  ...(process.env.CORS_ORIGINS || "").split(","),
]
  .map((origin) => (origin || "").trim().replace(/\/+$/, ""))
  .filter(Boolean);

const defaultAllowedOrigins = [
  "https://dashboard-vb-0c1b.vercel.app",
  "https://dashboard-tawny-three-60.vercel.app",
  "https://twowheelerplatformwp.vercel.app",
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
];

const allowedOrigins = new Set([...defaultAllowedOrigins, ...configuredOrigins]);

const corsOptions = {
  origin(origin, callback) {
    if (!origin) {
      return callback(null, true);
    }
    const normalized = origin.replace(/\/+$/, "");
    if (allowedOrigins.has(normalized)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
  optionsSuccessStatus: 204,
};

// Middleware
app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));
app.use(express.json({ limit: "10mb" }));

// Routes
app.get("/", (req, res) => {
  res.json({ success: true, message: "MotoRide Backend Server is running!" });
});
app.get("/api/health", (req, res) => {
  res.json({ success: true, status: "ok" });
});
app.get("/api/settings/public", async (req, res) => {
  try {
    const doc = await Settings.findOne({ key: "platform" }).lean();
    res.json({
      success: true,
      settings: {
        brandName: doc?.brandName || "MotoRide",
        tagline: doc?.tagline || "Two-Wheeler Rentals Across India",
        supportPhone: doc?.supportPhone || "+91 98765 43210",
        supportEmail: doc?.supportEmail || "ops-support@motoride.in",
        operatingHours: doc?.operatingHours || "06:00 AM – 11:00 PM IST",
        hubAddress: doc?.hubAddress || "SCO 123, Green Park, Mohali",
        primaryHubCity: doc?.primaryHubCity || "Chandigarh",
        maintenanceNotice: doc?.maintenanceNotice || "",
        requireKycBeforeRide: doc?.requireKycBeforeRide ?? true,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});
app.use("/api/auth", authRoutes);
app.use("/api/vehicles", vehicleRoutes);
app.use("/api/admin", adminUserRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/coupons", couponRoutes);
app.use("/api/contact", contactRoutes);

app.use((req, res) => {
  res.status(404).json({ success: false, message: "Route not found" });
});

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
  if (!process.env.JWT_SECRET) {
    throw new Error("Set JWT_SECRET in server/.env.");
  }

  await mongoose.connect(mongoUri);
  console.log("MongoDB connected successfully");
  await seedVehiclesIfEmpty();
  await ensureAdminExists();
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(async (error) => {
  console.error("Server startup failed:", error.message);
  await mongoose.disconnect();
  process.exitCode = 1;
});