const mongoose = require("mongoose");

const BRANDING_DEFAULTS = {
  primaryColor: "#16a34a",
  secondaryColor: "#0f172a",
  successColor: "#16a34a",
  warningColor: "#d97706",
  dangerColor: "#dc2626",
  logoUrl: "",
  faviconUrl: "",
  sidebarStyle: "default",
  loginBackground: "gradient",
  footerText: "© 2026 Powered by Vibrantick Infotech Solutions | All rights reserved.",
};

const brandingSettingSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: "branding",
      unique: true,
    },
    primaryColor: {
      type: String,
      default: BRANDING_DEFAULTS.primaryColor,
      trim: true,
    },
    secondaryColor: {
      type: String,
      default: BRANDING_DEFAULTS.secondaryColor,
      trim: true,
    },
    successColor: {
      type: String,
      default: BRANDING_DEFAULTS.successColor,
      trim: true,
    },
    warningColor: {
      type: String,
      default: BRANDING_DEFAULTS.warningColor,
      trim: true,
    },
    dangerColor: {
      type: String,
      default: BRANDING_DEFAULTS.dangerColor,
      trim: true,
    },
    logoUrl: {
      type: String,
      default: BRANDING_DEFAULTS.logoUrl,
    },
    faviconUrl: {
      type: String,
      default: BRANDING_DEFAULTS.faviconUrl,
    },
    sidebarStyle: {
      type: String,
      enum: ["default", "compact", "minimal"],
      default: BRANDING_DEFAULTS.sidebarStyle,
    },
    loginBackground: {
      type: String,
      enum: ["gradient", "solid", "image"],
      default: BRANDING_DEFAULTS.loginBackground,
    },
    footerText: {
      type: String,
      default: BRANDING_DEFAULTS.footerText,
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

const BrandingSetting = mongoose.model("BrandingSetting", brandingSettingSchema);
BrandingSetting.BRANDING_DEFAULTS = BRANDING_DEFAULTS;

module.exports = BrandingSetting;
