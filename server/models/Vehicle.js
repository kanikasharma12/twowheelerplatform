const mongoose = require("mongoose");

const vehicleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    brand: {
      type: String,
      required: true,
      trim: true,
    },
    registrationNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ["Scooter", "Commuter", "Sports", "Cruiser", "Touring", "Electric"],
      default: "Scooter",
    },
    fuelType: {
      type: String,
      enum: ["Petrol", "Electric"],
      default: "Petrol",
    },
    transmission: {
      type: String,
      enum: ["Automatic", "Manual"],
      default: "Automatic",
    },
    hub: {
      type: String,
      required: true,
      trim: true,
    },
    pricing: {
      slot3h: { type: Number, default: 0 },
      hourly: { type: Number, required: true },
      daily: { type: Number, required: true },
      securityDeposit: { type: Number, default: 1000 },
      lateFeePerHour: { type: Number, default: 50 },
    },
    kmLimitPerDay: {
      type: Number,
      default: 150,
    },
    gracePeriodMinutes: {
      type: Number,
      default: 15,
      min: 0,
    },
    includedPerks: {
      type: [String],
      default: ["1 Free Helmet"],
    },
    images: {
      type: [String],
      default: [],
    },
    documents: {
      rcNumber: { type: String, default: "" },
      insuranceExpiry: { type: Date },
      pucExpiry: { type: Date },
    },
    status: {
      type: String,
      enum: ["available", "booked", "in_transit", "maintenance", "retired"],
      default: "available",
    },
    maintenanceNotes: {
      type: String,
      default: "",
      trim: true,
    },
    fuelPolicy: {
      type: String,
      default: "Same-to-same",
      trim: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Vehicle", vehicleSchema);