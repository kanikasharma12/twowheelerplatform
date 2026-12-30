const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    vehicle: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Vehicle",
      required: true,
    },
    hub: {
      type: String,
      required: true,
      trim: true,
    },
    pickupAt: {
      type: Date,
      required: true,
    },
    dropAt: {
      type: Date,
      required: true,
    },
    rentalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    securityDepositAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    couponCode: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    status: {
      type: String,
      enum: ["pending_payment", "confirmed", "active", "overdue", "completed", "cancelled"],
      default: "pending_payment",
    },
    preRideChecklist: {
      items: { type: [String], default: [] },
      photos: { type: [String], default: [] },
      notes: { type: String, default: "", trim: true },
      submittedAt: { type: Date },
    },
    extensionRequest: {
      requestedDropAt: { type: Date },
      extraHours: { type: Number, default: 0 },
      extraCost: { type: Number, default: 0 },
      status: {
        type: String,
        enum: ["none", "pending", "approved", "rejected"],
        default: "none",
      },
      requestedAt: { type: Date },
      reviewedAt: { type: Date },
    },
    depositRefund: {
      status: {
        type: String,
        enum: ["held", "processing", "refunded"],
        default: "held",
      },
      amount: { type: Number, default: 0 },
      updatedAt: { type: Date },
    },
    handoverInspection: {
      condition: { type: String, default: "" },
      notes: { type: String, default: "" },
      completedAt: { type: Date },
    },
    returnInspection: {
      condition: { type: String, default: "" },
      notes: { type: String, default: "" },
      completedAt: { type: Date },
    },
    adminNote: {
      type: String,
      default: "",
      trim: true,
    },
    bookingHistory: {
      type: [
        {
          action: { type: String, required: true, trim: true },
          details: { type: String, default: "", trim: true },
          reason: { type: String, default: "", trim: true },
          changedBy: { type: String, default: "Admin", trim: true },
          adjustmentAmount: { type: Number, default: 0 },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Booking", bookingSchema);