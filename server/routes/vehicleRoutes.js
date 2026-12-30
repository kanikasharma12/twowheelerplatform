const express = require("express");
const mongoose = require("mongoose");
const Vehicle = require("../models/Vehicle");
const Booking = require("../models/Booking");
const { protect, adminOnly } = require("../middleware/authMiddleware");

const router = express.Router();

const ALLOWED_VEHICLE_FIELDS = [
  "name",
  "brand",
  "registrationNumber",
  "category",
  "fuelType",
  "transmission",
  "hub",
  "pricing",
  "kmLimitPerDay",
  "gracePeriodMinutes",
  "includedPerks",
  "images",
  "documents",
  "status",
  "maintenanceNotes",
  "fuelPolicy",
];

function pickVehiclePayload(body = {}) {
  const payload = {};
  for (const key of ALLOWED_VEHICLE_FIELDS) {
    if (body[key] !== undefined) {
      payload[key] = body[key];
    }
  }
  return payload;
}

function isValidImageUrl(value) {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith("/") || trimmed.startsWith("./")) return true;
  if (/^data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+$/.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function validateVehicleImages(images) {
  if (images === undefined) return null;
  if (!Array.isArray(images)) return "Images must be an array of valid URLs.";
  for (const img of images) {
    if (!isValidImageUrl(img)) {
      return "Please provide a valid image URL (http://, https://, /path, or image data URL).";
    }
  }
  return null;
}

function formatVehicleSaveError(error) {
  if (error?.code === 11000 || String(error?.message || "").includes("E11000")) {
    return { status: 409, message: "Registration number already exists." };
  }
  return { status: 400, message: error?.message || "Could not save vehicle." };
}

// Public: Get active/non-retired vehicles (with optional filters)
router.get("/", async (req, res) => {
  try {
    const { category, hub, status, fuelType } = req.query;
    const filter = {};

    const cleanStatus = typeof status === "string" ? status.trim().toLowerCase() : "";
    if (cleanStatus && cleanStatus !== "retired") {
      filter.status = cleanStatus;
    } else {
      filter.status = { $ne: "retired" };
    }

    if (typeof category === "string" && category.trim() && category !== "All") {
      filter.category = category.trim();
    }
    if (typeof hub === "string" && hub.trim() && hub !== "All") {
      filter.hub = hub.trim();
    }
    if (typeof fuelType === "string" && fuelType.trim() && fuelType !== "All") {
      filter.fuelType = fuelType.trim();
    }

    const vehicles = await Vehicle.find(filter).sort({ createdAt: -1 });
    res.json({ success: true, count: vehicles.length, vehicles });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Get all vehicles including retired
router.get("/all", protect, adminOnly, async (req, res) => {
  try {
    const vehicles = await Vehicle.find().sort({ createdAt: -1 });
    res.json({ success: true, count: vehicles.length, vehicles });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Public: Get one active vehicle by MongoDB ID
router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid vehicle ID" });
    }

    const vehicle = await Vehicle.findOne({
      _id: req.params.id,
      status: { $ne: "retired" },
    });
    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }
    res.json({ success: true, vehicle });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Add new vehicle
router.post("/", protect, adminOnly, async (req, res) => {
  try {
    const payload = pickVehiclePayload(req.body);
    const imageError = validateVehicleImages(payload.images);
    if (imageError) {
      return res.status(400).json({ success: false, message: imageError });
    }
    const vehicle = await Vehicle.create(payload);
    res.status(201).json({ success: true, message: "Vehicle added", vehicle });
  } catch (error) {
    const { status, message } = formatVehicleSaveError(error);
    res.status(status).json({ success: false, message });
  }
});

// Admin: Update vehicle details, status, documents, or pricing
router.put("/:id", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid vehicle ID" });
    }
    const existing = await Vehicle.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }
    const payload = pickVehiclePayload(req.body);
    const imageError = validateVehicleImages(payload.images);
    if (imageError) {
      return res.status(400).json({ success: false, message: imageError });
    }
    if (payload.pricing && typeof payload.pricing === "object") {
      payload.pricing = {
        ...(existing.pricing?.toObject ? existing.pricing.toObject() : existing.pricing || {}),
        ...payload.pricing,
      };
    }
    const vehicle = await Vehicle.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true,
    });
    res.json({ success: true, message: "Vehicle updated", vehicle });
  } catch (error) {
    const { status, message } = formatVehicleSaveError(error);
    res.status(status).json({ success: false, message });
  }
});

// Admin: Retire vehicle (soft retire instead of deleting history)
router.patch("/:id/retire", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid vehicle ID" });
    }
    const vehicle = await Vehicle.findByIdAndUpdate(
      req.params.id,
      { status: "retired" },
      { new: true }
    );
    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }
    res.json({ success: true, message: "Vehicle retired", vehicle });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Delete vehicle (only if no bookings reference it)
router.delete("/:id", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid vehicle ID" });
    }

    const bookingCount = await Booking.countDocuments({ vehicle: req.params.id });
    if (bookingCount > 0) {
      return res.status(409).json({
        success: false,
        message: "Vehicle has existing bookings and cannot be deleted. Use Retire instead.",
      });
    }

    const vehicle = await Vehicle.findByIdAndDelete(req.params.id);
    if (!vehicle) {
      return res.status(404).json({ success: false, message: "Vehicle not found" });
    }

    res.json({ success: true, message: "Vehicle deleted", vehicleId: req.params.id });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;