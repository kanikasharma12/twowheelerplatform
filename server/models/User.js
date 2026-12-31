const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    avatar: {
      type: String,
      default: "",
      trim: true,
    },
    emergencyContactName: {
      type: String,
      default: "",
      trim: true,
    },
    emergencyContactPhone: {
      type: String,
      default: "",
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ["customer", "admin"],
      default: "customer",
    },
    kycStatus: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      default: "pending",
    },
    drivingLicenseNumber: {
      type: String,
      default: "",
    },
    dlFrontFile: {
      type: String,
      default: "",
    },
    dlBackFile: {
      type: String,
      default: "",
    },
    dlFrontImage: {
      type: String,
      default: "",
    },
    dlBackImage: {
      type: String,
      default: "",
    },
    kycMethod: {
      type: String,
      default: "DigiLocker / Offline Mask",
    },
    selfieMatched: {
      type: Boolean,
      default: false,
    },
    kycSubmittedAt: {
      type: Date,
      default: null,
    },
    kycRejectionReason: {
      type: String,
      default: "",
    },
    isBlocked: {
      type: Boolean,
      default: false,
    },
    otpCodeHash: {
      type: String,
      default: "",
    },
    otpExpiresAt: {
      type: Date,
      default: null,
    },
    otpAttempts: {
      type: Number,
      default: 0,
    },
    passwordResetTokenHash: {
      type: String,
      default: "",
    },
    passwordResetExpiresAt: {
      type: Date,
      default: null,
    },
    wishlist: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Vehicle",
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);