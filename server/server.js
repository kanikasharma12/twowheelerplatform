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
const BrandingSetting = require("./models/BrandingSetting");
const AuditLog = require("./models/AuditLog");
const { protect, adminOnly } = require("./middleware/authMiddleware");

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
app.get("/api/settings/branding", async (req, res) => {
  try {
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.set("Pragma", "no-cache");
    res.set("Expires", "0");
    const doc = await BrandingSetting.findOne({ key: "branding" }).lean();
    const defaults = BrandingSetting.BRANDING_DEFAULTS;
    res.json({
      success: true,
      branding: {
        primaryColor: doc?.primaryColor || defaults.primaryColor,
        secondaryColor: doc?.secondaryColor || defaults.secondaryColor,
        successColor: doc?.successColor || defaults.successColor,
        warningColor: doc?.warningColor || defaults.warningColor,
        dangerColor: doc?.dangerColor || defaults.dangerColor,
        logoUrl: doc?.logoUrl || "",
        faviconUrl: doc?.faviconUrl || "",
        sidebarStyle: doc?.sidebarStyle || defaults.sidebarStyle,
        loginBackground: doc?.loginBackground || defaults.loginBackground,
        footerText: doc?.footerText || defaults.footerText,
        updatedAt: doc?.updatedAt || null,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.put("/api/settings/branding", protect, adminOnly, async (req, res) => {
  try {
    const defaults = BrandingSetting.BRANDING_DEFAULTS;
    const body = req.body || {};
    const hexRe = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
    const colorFields = [
      "primaryColor",
      "secondaryColor",
      "successColor",
      "warningColor",
      "dangerColor",
    ];
    const updates = {};

    for (const field of colorFields) {
      if (body[field] !== undefined) {
        const val = String(body[field] || "").trim();
        if (!hexRe.test(val)) {
          return res.status(400).json({
            success: false,
            message: `${field} must be a valid hex color (e.g. #16a34a).`,
          });
        }
        updates[field] = val;
      }
    }

    if (body.sidebarStyle !== undefined) {
      const style = String(body.sidebarStyle).trim();
      if (!["default", "compact", "minimal"].includes(style)) {
        return res.status(400).json({ success: false, message: "Invalid sidebarStyle." });
      }
      updates.sidebarStyle = style;
    }

    if (body.loginBackground !== undefined) {
      const bg = String(body.loginBackground).trim();
      if (!["gradient", "solid", "image"].includes(bg)) {
        return res.status(400).json({ success: false, message: "Invalid loginBackground." });
      }
      updates.loginBackground = bg;
    }

    if (body.logoUrl !== undefined) {
      updates.logoUrl = body.logoUrl === null ? "" : String(body.logoUrl).trim();
    }
    if (body.faviconUrl !== undefined) {
      updates.faviconUrl = body.faviconUrl === null ? "" : String(body.faviconUrl).trim();
    }
    if (body.footerText !== undefined) {
      const text = String(body.footerText || "").trim();
      updates.footerText = text || defaults.footerText;
    }

    updates.updatedBy = req.user?.name || req.user?.email || "Admin";

    const doc = await BrandingSetting.findOneAndUpdate(
      { key: "branding" },
      { $set: updates, $setOnInsert: { key: "branding" } },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    await AuditLog.create({
      actor: req.user?.name || req.user?.email || "Admin",
      actorRole: req.user?.role || "admin",
      category: "Settings",
      action: "Updated platform branding",
      targetId: "branding",
      details: `Primary: ${doc.primaryColor}, Sidebar: ${doc.sidebarStyle}`,
    }).catch(() => {});

    return res.json({
      success: true,
      message: "Branding settings saved.",
      branding: {
        primaryColor: doc.primaryColor || defaults.primaryColor,
        secondaryColor: doc.secondaryColor || defaults.secondaryColor,
        successColor: doc.successColor || defaults.successColor,
        warningColor: doc.warningColor || defaults.warningColor,
        dangerColor: doc.dangerColor || defaults.dangerColor,
        logoUrl: doc.logoUrl || "",
        faviconUrl: doc.faviconUrl || "",
        sidebarStyle: doc.sidebarStyle || defaults.sidebarStyle,
        loginBackground: doc.loginBackground || defaults.loginBackground,
        footerText: doc.footerText || defaults.footerText,
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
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