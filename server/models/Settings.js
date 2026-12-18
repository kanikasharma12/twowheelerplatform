const mongoose = require("mongoose");

const settingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "platform",
      unique: true,
    },
    brandName: {
      type: String,
      default: "MotoRide",
      trim: true,
    },
    tagline: {
      type: String,
      default: "Two-Wheeler Rentals Across India",
      trim: true,
    },
    primaryHubCity: {
      type: String,
      default: "Chandigarh",
      trim: true,
    },
    defaultHourlyRate: {
      type: Number,
      default: 49,
      min: 1,
    },
    defaultDailyRate: {
      type: Number,
      default: 499,
      min: 1,
    },
    defaultSecurityDeposit: {
      type: Number,
      default: 1000,
      min: 0,
    },
    defaultLateFeePerHour: {
      type: Number,
      default: 75,
      min: 0,
    },
    gracePeriodMinutes: {
      type: Number,
      default: 15,
      min: 0,
    },
    gstPercentage: {
      type: Number,
      default: 5,
      min: 0,
      max: 28,
    },
    supportEmail: {
      type: String,
      default: "ops-support@motoride.in",
      trim: true,
    },
    supportPhone: {
      type: String,
      default: "+91 98765 43210",
      trim: true,
    },
    operatingHours: {
      type: String,
      default: "06:00 AM – 11:00 PM IST",
      trim: true,
    },
    requireKycBeforeRide: {
      type: Boolean,
      default: true,
    },
    allowInstantBooking: {
      type: Boolean,
      default: true,
    },
    maintenanceNotice: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Settings", settingsSchema);
