const mongoose = require("mongoose");

const SETTINGS_DEFAULTS = {
  // Hub & Location
  hubAddress: "SCO 123, Green Park, Mohali",
  primaryHubCity: "Chandigarh",
  hubState: "Punjab",
  hubPostalCode: "160055",
  hubCountry: "India",
  hubLat: "",
  hubLng: "",

  // General (Platform)
  brandName: "MotoRide",
  tagline: "Two-Wheeler Rentals Across India",
  brandLogo: "",
  supportEmail: "ops-support@motoride.in",
  supportPhone: "+91 98765 43210",
  websiteUrl: "https://twowheelerplatformwp.vercel.app",
  operatingHours: "06:00 AM – 11:00 PM IST",
  timezone: "Asia/Kolkata",
  currency: "INR",
  dateFormat: "dd/MM/yyyy",
  financialYearStart: "April",

  // Rental & KYC
  defaultHourlyRate: 49,
  defaultDailyRate: 499,
  defaultSecurityDeposit: 1000,
  defaultLateFeePerHour: 75,
  gracePeriodMinutes: 15,
  gstPercentage: 5,
  escalationEmail: "escalations@motoride.in",
  requireKycBeforeRide: true,
  allowInstantBooking: true,
  emailOtpEnabled: true,
  whatsappNotificationsEnabled: false,
  whatsappSenderNote: "",
  maintenanceNotice: "",
};

const settingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "platform",
      unique: true,
    },
    hubAddress: {
      type: String,
      default: SETTINGS_DEFAULTS.hubAddress,
      trim: true,
    },
    primaryHubCity: {
      type: String,
      default: SETTINGS_DEFAULTS.primaryHubCity,
      trim: true,
    },
    hubState: {
      type: String,
      default: SETTINGS_DEFAULTS.hubState,
      trim: true,
    },
    hubPostalCode: {
      type: String,
      default: SETTINGS_DEFAULTS.hubPostalCode,
      trim: true,
    },
    hubCountry: {
      type: String,
      default: SETTINGS_DEFAULTS.hubCountry,
      trim: true,
    },
    hubLat: {
      type: String,
      default: SETTINGS_DEFAULTS.hubLat,
      trim: true,
    },
    hubLng: {
      type: String,
      default: SETTINGS_DEFAULTS.hubLng,
      trim: true,
    },
    brandName: {
      type: String,
      default: SETTINGS_DEFAULTS.brandName,
      trim: true,
    },
    tagline: {
      type: String,
      default: SETTINGS_DEFAULTS.tagline,
      trim: true,
    },
    brandLogo: {
      type: String,
      default: SETTINGS_DEFAULTS.brandLogo,
    },
    supportEmail: {
      type: String,
      default: SETTINGS_DEFAULTS.supportEmail,
      trim: true,
    },
    supportPhone: {
      type: String,
      default: SETTINGS_DEFAULTS.supportPhone,
      trim: true,
    },
    websiteUrl: {
      type: String,
      default: SETTINGS_DEFAULTS.websiteUrl,
      trim: true,
    },
    operatingHours: {
      type: String,
      default: SETTINGS_DEFAULTS.operatingHours,
      trim: true,
    },
    timezone: {
      type: String,
      enum: ["Asia/Kolkata", "UTC", "Asia/Dubai"],
      default: SETTINGS_DEFAULTS.timezone,
    },
    currency: {
      type: String,
      enum: ["INR", "USD"],
      default: SETTINGS_DEFAULTS.currency,
    },
    dateFormat: {
      type: String,
      enum: ["dd/MM/yyyy", "MM/dd/yyyy", "yyyy-MM-dd"],
      default: SETTINGS_DEFAULTS.dateFormat,
    },
    financialYearStart: {
      type: String,
      enum: ["April", "January"],
      default: SETTINGS_DEFAULTS.financialYearStart,
    },
    defaultHourlyRate: {
      type: Number,
      default: SETTINGS_DEFAULTS.defaultHourlyRate,
      min: 1,
    },
    defaultDailyRate: {
      type: Number,
      default: SETTINGS_DEFAULTS.defaultDailyRate,
      min: 1,
    },
    defaultSecurityDeposit: {
      type: Number,
      default: SETTINGS_DEFAULTS.defaultSecurityDeposit,
      min: 0,
    },
    defaultLateFeePerHour: {
      type: Number,
      default: SETTINGS_DEFAULTS.defaultLateFeePerHour,
      min: 0,
    },
    gracePeriodMinutes: {
      type: Number,
      default: SETTINGS_DEFAULTS.gracePeriodMinutes,
      min: 0,
    },
    gstPercentage: {
      type: Number,
      default: SETTINGS_DEFAULTS.gstPercentage,
      min: 0,
      max: 28,
    },
    escalationEmail: {
      type: String,
      default: SETTINGS_DEFAULTS.escalationEmail,
      trim: true,
    },
    requireKycBeforeRide: {
      type: Boolean,
      default: SETTINGS_DEFAULTS.requireKycBeforeRide,
    },
    allowInstantBooking: {
      type: Boolean,
      default: SETTINGS_DEFAULTS.allowInstantBooking,
    },
    emailOtpEnabled: {
      type: Boolean,
      default: SETTINGS_DEFAULTS.emailOtpEnabled,
    },
    whatsappNotificationsEnabled: {
      type: Boolean,
      default: SETTINGS_DEFAULTS.whatsappNotificationsEnabled,
    },
    whatsappSenderNote: {
      type: String,
      default: SETTINGS_DEFAULTS.whatsappSenderNote,
      trim: true,
    },
    maintenanceNotice: {
      type: String,
      default: SETTINGS_DEFAULTS.maintenanceNotice,
      trim: true,
    },
    updatedBy: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

const Settings = mongoose.model("Settings", settingsSchema);
Settings.SETTINGS_DEFAULTS = SETTINGS_DEFAULTS;

module.exports = Settings;
