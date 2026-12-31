const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const Vehicle = require("../models/Vehicle");
const User = require("../models/User");
const Settings = require("../models/Settings");
const Coupon = require("../models/Coupon");
const SupportTicket = require("../models/SupportTicket");
const AuditLog = require("../models/AuditLog");
const { protect, adminOnly } = require("../middleware/authMiddleware");

const router = express.Router();

const ALLOWED_BOOKING_STATUSES = [
  "pending_payment",
  "confirmed",
  "active",
  "overdue",
  "completed",
  "cancelled",
];

// Admin: Dashboard overview statistics
router.get("/stats", protect, adminOnly, async (req, res) => {
  try {
    const [
      totalVehicles,
      availableVehicles,
      totalBookings,
      activeBookings,
      confirmedBookings,
      totalCustomers,
      pendingKycUsers,
      paidPayments,
    ] = await Promise.all([
      Vehicle.countDocuments({ status: { $ne: "retired" } }),
      Vehicle.countDocuments({ status: "available" }),
      Booking.countDocuments(),
      Booking.countDocuments({ status: "active" }),
      Booking.countDocuments({ status: "confirmed" }),
      User.countDocuments({ role: "customer" }),
      User.countDocuments({ role: "customer", kycStatus: "pending" }),
      Payment.find({ status: "paid" }).select("rentalAmount refundedAmount").lean(),
    ]);

    const totalRevenue = paidPayments.reduce(
      (sum, p) => sum + Math.max(0, Number(p.rentalAmount || 0) - Number(p.refundedAmount || 0)),
      0
    );

    res.json({
      success: true,
      stats: {
        totalVehicles,
        availableVehicles,
        totalBookings,
        activeBookings,
        confirmedBookings,
        totalCustomers,
        pendingKycUsers,
        totalRevenue,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: List all bookings across all users with populated user, vehicle, and payment info
router.get("/bookings", protect, adminOnly, async (req, res) => {
  try {
    const { status, search } = req.query;
    const filter = {};

    if (status && status !== "All") {
      const normalizedStatus = String(status).trim().toLowerCase();
      if (ALLOWED_BOOKING_STATUSES.includes(normalizedStatus)) {
        filter.status = normalizedStatus;
      }
    }

    const bookings = await Booking.find(filter)
      .populate("user", "name email phone kycStatus")
      .populate("vehicle", "name brand registrationNumber hub category images pricing status")
      .sort({ createdAt: -1 });

    const bookingIds = bookings.map((b) => b._id);
    const payments = await Payment.find({ bookingId: { $in: bookingIds } })
      .select("bookingId status razorpayOrderId razorpayPaymentId rentalAmount refundedAmount securityDeposit")
      .lean();

    const paymentsByBookingId = new Map(
      payments.map((payment) => [String(payment.bookingId), payment])
    );

    let enriched = bookings.map((booking) => ({
      ...booking.toObject(),
      payment: paymentsByBookingId.get(String(booking._id)) || null,
    }));

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      enriched = enriched.filter((b) => {
        const idMatch = String(b._id).toLowerCase().includes(q);
        const userMatch =
          b.user?.name?.toLowerCase().includes(q) ||
          b.user?.email?.toLowerCase().includes(q) ||
          b.user?.phone?.toLowerCase().includes(q);
        const vehicleMatch =
          b.vehicle?.name?.toLowerCase().includes(q) ||
          b.vehicle?.registrationNumber?.toLowerCase().includes(q);
        const hubMatch = b.hub?.toLowerCase().includes(q);
        return idMatch || userMatch || vehicleMatch || hubMatch;
      });
    }

    res.json({ success: true, count: enriched.length, bookings: enriched });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Update booking status (Confirmed, Active, Completed, Cancelled)
router.patch("/bookings/:id/status", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid booking ID" });
    }

    const normalizedStatus = String(req.body?.status || "").trim().toLowerCase();
    if (!ALLOWED_BOOKING_STATUSES.includes(normalizedStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed: ${ALLOWED_BOOKING_STATUSES.join(", ")}`,
      });
    }

    if (["confirmed", "active"].includes(normalizedStatus)) {
      const existing = await Booking.findById(req.params.id).populate("user", "kycStatus");
      if (!existing) {
        return res.status(404).json({ success: false, message: "Booking not found" });
      }
      if (normalizedStatus === "active") {
        const platformSettings =
          (await Settings.findOne({ key: "platform" }).select("requireKycBeforeRide").lean()) ||
          Settings.SETTINGS_DEFAULTS;
        if (platformSettings?.requireKycBeforeRide !== false && existing.user?.kycStatus !== "verified") {
          return res.status(403).json({
            success: false,
            message: "Cannot start ride: Rider KYC is not verified.",
          });
        }
      }
      const overlapping = await Booking.findOne({
        _id: { $ne: existing._id },
        vehicle: existing.vehicle,
        status: { $in: ["confirmed", "active"] },
        pickupAt: { $lt: existing.dropAt },
        dropAt: { $gt: existing.pickupAt },
      }).select("_id");
      if (overlapping) {
        return res.status(409).json({
          success: false,
          message: "Cannot confirm or start ride: vehicle has an overlapping confirmed/active booking.",
        });
      }
    }

    const changedBy = req.user?.name || req.user?.email || "Admin";
    const statusReason = String(req.body?.reason || `Status updated to ${normalizedStatus}`).trim();
    const booking = await Booking.findByIdAndUpdate(
      req.params.id,
      {
        $set: { status: normalizedStatus },
        $push: {
          bookingHistory: {
            action: "STATUS_UPDATED",
            details: `Booking status changed to ${normalizedStatus}`,
            reason: statusReason,
            changedBy,
            adjustmentAmount: 0,
            createdAt: new Date(),
          },
        },
      },
      { new: true, runValidators: true }
    )
      .populate("user", "name email phone kycStatus")
      .populate("vehicle", "name brand registrationNumber hub category images pricing status");

    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    const payment = await Payment.findOne({ bookingId: booking._id })
      .select("bookingId status razorpayOrderId razorpayPaymentId rentalAmount refundedAmount securityDeposit")
      .lean();

    res.json({
      success: true,
      message: `Booking status updated to ${normalizedStatus}`,
      booking: {
        ...booking.toObject(),
        payment: payment || null,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Approve or Reject a customer's ride extension request
router.patch("/bookings/:id/extension", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid booking ID" });
    }

    const action = String(req.body?.action || "").trim().toLowerCase();
    if (!["approved", "rejected"].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Action must be 'approved' or 'rejected'",
      });
    }

    const booking = await Booking.findById(req.params.id)
      .populate("user", "name email phone kycStatus")
      .populate("vehicle", "name brand registrationNumber hub category images pricing status");

    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }
    if (!booking.extensionRequest || booking.extensionRequest.status !== "pending") {
      return res.status(409).json({
        success: false,
        message: "No pending extension request on this booking",
      });
    }

    booking.extensionRequest.status = action;
    booking.extensionRequest.reviewedAt = new Date();

    if (action === "approved" && booking.extensionRequest.requestedDropAt) {
      const overlapping = await Booking.findOne({
        _id: { $ne: booking._id },
        vehicle: booking.vehicle?._id || booking.vehicle,
        status: { $in: ["confirmed", "active"] },
        pickupAt: { $lt: booking.extensionRequest.requestedDropAt },
        dropAt: { $gt: booking.dropAt },
      }).select("_id");
      if (overlapping) {
        return res.status(409).json({
          success: false,
          message: "Cannot approve extension: vehicle has an overlapping confirmed/active booking.",
        });
      }
      booking.dropAt = booking.extensionRequest.requestedDropAt;
      const extraCost = Number(booking.extensionRequest.extraCost || 0);
      booking.rentalAmount = Number(booking.rentalAmount || 0) + extraCost;
      booking.totalAmount = Number(booking.totalAmount || 0) + extraCost;
      if (extraCost > 0) {
        await Payment.findOneAndUpdate(
          { bookingId: booking._id },
          { $inc: { rentalAmount: extraCost } }
        );
      }
    }

    booking.bookingHistory = Array.isArray(booking.bookingHistory) ? booking.bookingHistory : [];
    booking.bookingHistory.push({
      action: action === "approved" ? "EXTENSION_APPROVED" : "EXTENSION_REJECTED",
      details: `Ride extension ${action}`,
      reason: booking.extensionRequest?.reason || `Extension ${action} by admin`,
      changedBy: req.user?.name || req.user?.email || "Admin",
      adjustmentAmount: action === "approved" ? Number(booking.extensionRequest?.extraCost || 0) : 0,
      createdAt: new Date(),
    });

    await booking.save();

    const payment = await Payment.findOne({ bookingId: booking._id })
      .select("bookingId status razorpayOrderId razorpayPaymentId rentalAmount refundedAmount securityDeposit")
      .lean();

    res.json({
      success: true,
      message: `Extension request ${action}`,
      booking: {
        ...booking.toObject(),
        payment: payment || null,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Update security deposit refund status (held / processing / refunded)
router.patch("/bookings/:id/deposit-refund", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid booking ID" });
    }

    const status = String(req.body?.status || "").trim().toLowerCase();
    if (!["held", "processing", "refunded"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Deposit refund status must be held, processing, or refunded",
      });
    }

    const booking = await Booking.findById(req.params.id)
      .populate("user", "name email phone kycStatus")
      .populate("vehicle", "name brand registrationNumber hub category images pricing status");

    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    const maxDeposit = Math.max(0, Number(booking.securityDepositAmount || 0));
    const rawAmount =
      req.body?.amount !== undefined ? Number(req.body.amount) : maxDeposit;
    if (!Number.isFinite(rawAmount) || rawAmount < 0 || rawAmount > maxDeposit) {
      return res.status(400).json({
        success: false,
        message: `Deposit refund amount must be between ₹0 and ₹${maxDeposit}.`,
      });
    }

    booking.depositRefund = {
      status,
      amount: rawAmount,
      updatedAt: new Date(),
    };
    booking.bookingHistory = Array.isArray(booking.bookingHistory) ? booking.bookingHistory : [];
    booking.bookingHistory.push({
      action: "DEPOSIT_REFUND_UPDATED",
      details: `Deposit refund status set to ${status} (₹${rawAmount})`,
      reason: String(req.body?.reason || `Deposit ${status}`).trim(),
      changedBy: req.user?.name || req.user?.email || "Admin",
      adjustmentAmount: 0,
      createdAt: new Date(),
    });

    await booking.save();

    const payment = await Payment.findOne({ bookingId: booking._id });
    if (payment) {
      if (status === "refunded") {
        payment.securityDeposit.status = "settled";
        payment.securityDeposit.releasedAmount = booking.depositRefund.amount;
      } else if (status === "held") {
        payment.securityDeposit.status = "held";
      }
      await payment.save();
    }

    const leanPayment = await Payment.findOne({ bookingId: booking._id })
      .select("bookingId status razorpayOrderId razorpayPaymentId rentalAmount refundedAmount securityDeposit")
      .lean();

    res.json({
      success: true,
      message: `Deposit refund status updated to ${status}`,
      booking: {
        ...booking.toObject(),
        payment: leanPayment || null,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

const SETTINGS_GROUPS = {
  location: [
    "hubAddress",
    "primaryHubCity",
    "hubState",
    "hubPostalCode",
    "hubCountry",
    "hubLat",
    "hubLng",
  ],
  general: [
    "brandName",
    "tagline",
    "brandLogo",
    "supportEmail",
    "supportPhone",
    "websiteUrl",
    "operatingHours",
    "timezone",
    "currency",
    "dateFormat",
    "financialYearStart",
  ],
  rental: [
    "defaultHourlyRate",
    "defaultDailyRate",
    "defaultSecurityDeposit",
    "defaultLateFeePerHour",
    "gracePeriodMinutes",
    "gstPercentage",
    "escalationEmail",
    "requireKycBeforeRide",
    "allowInstantBooking",
    "emailOtpEnabled",
    "whatsappNotificationsEnabled",
    "whatsappSenderNote",
    "maintenanceNotice",
  ],
};

// Admin: Get platform settings
router.get("/settings", protect, adminOnly, async (req, res) => {
  try {
    let settings = await Settings.findOne({ key: "platform" });
    if (!settings) {
      settings = await Settings.create({ key: "platform" });
    }
    res.json({ success: true, settings });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Update platform settings (supports optional `group` + `data` or flat body)
router.put("/settings", protect, adminOnly, async (req, res) => {
  try {
    const body = req.body || {};
    const group = typeof body.group === "string" ? body.group : "";
    const payload = group && body.data && typeof body.data === "object" ? body.data : body;

    const allowedFields =
      group && SETTINGS_GROUPS[group]
        ? SETTINGS_GROUPS[group]
        : [
            ...SETTINGS_GROUPS.location,
            ...SETTINGS_GROUPS.general,
            ...SETTINGS_GROUPS.rental,
          ];

    const updates = {};
    for (const field of allowedFields) {
      if (payload[field] !== undefined) {
        updates[field] = payload[field];
      }
    }

    updates.updatedBy = req.user?.email || req.user?.name || "admin";

    const settings = await Settings.findOneAndUpdate(
      { key: "platform" },
      { $set: { key: "platform", ...updates } },
      { new: true, upsert: true, runValidators: true }
    );

    res.json({ success: true, message: "Settings saved", settings });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// Admin: Reset a settings group (or all groups) to defaults
router.post("/settings/reset", protect, adminOnly, async (req, res) => {
  try {
    const group = String(req.body?.group || "all").trim();
    const defaults = Settings.SETTINGS_DEFAULTS || {};
    const targetFields =
      group === "all"
        ? [
            ...SETTINGS_GROUPS.location,
            ...SETTINGS_GROUPS.general,
            ...SETTINGS_GROUPS.rental,
          ]
        : SETTINGS_GROUPS[group];

    if (!targetFields) {
      return res.status(400).json({ success: false, message: "Invalid settings group" });
    }

    const resetPatch = {};
    for (const field of targetFields) {
      if (defaults[field] !== undefined) {
        resetPatch[field] = defaults[field];
      }
    }
    resetPatch.updatedBy = req.user?.email || req.user?.name || "admin";

    const settings = await Settings.findOneAndUpdate(
      { key: "platform" },
      { $set: { key: "platform", ...resetPatch } },
      { new: true, upsert: true, runValidators: true }
    );

    res.json({ success: true, message: `Reset ${group} settings to defaults`, settings });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// Admin: Update current admin profile (name & phone; email & role remain read-only)
router.put("/account/profile", protect, adminOnly, async (req, res) => {
  try {
    const { name, phone, avatar } = req.body || {};
    const adminUser = await User.findById(req.user._id);
    if (!adminUser) {
      return res.status(404).json({ success: false, message: "Admin user not found" });
    }
    if (typeof name === "string" && name.trim()) {
      adminUser.name = name.trim();
    }
    if (typeof phone === "string" && phone.trim()) {
      adminUser.phone = phone.trim();
    }
    if (typeof avatar === "string") {
      adminUser.avatar = avatar.trim();
    }
    await adminUser.save();

    res.json({
      success: true,
      message: "Admin profile updated",
      user: {
        id: adminUser._id,
        name: adminUser.name,
        email: adminUser.email,
        phone: adminUser.phone,
        avatar: adminUser.avatar || "",
        role: adminUser.role,
      },
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// Admin: Change current admin password
router.put("/account/password", protect, adminOnly, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
      return res.status(400).json({ success: false, message: "Current and new password are required" });
    }
    if (newPassword.trim().length < 6) {
      return res.status(400).json({ success: false, message: "New password must be at least 6 characters" });
    }

    const adminUser = await User.findById(req.user._id);
    if (!adminUser) {
      return res.status(404).json({ success: false, message: "Admin user not found" });
    }
    const isMatch = await bcrypt.compare(currentPassword, adminUser.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: "Current password is incorrect" });
    }

    adminUser.password = await bcrypt.hash(newPassword.trim(), 10);
    await adminUser.save();

    res.json({ success: true, message: "Admin password updated successfully" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

function parseCouponPayload(body = {}, defaultActive = true) {
  const code = String(body.code || "").trim().toUpperCase();
  const discountType = body.discountType === "flat" ? "flat" : "percent";
  const value = Number(body.value);
  const minBookingValue = Number(body.minBookingValue || 0);
  const maxDiscount =
    body.maxDiscount === "" || body.maxDiscount === null || body.maxDiscount === undefined
      ? null
      : Number(body.maxDiscount);
  const validFrom = String(body.validFrom || "").trim();
  const validUntil = String(body.validUntil || "").trim();
  const description = String(body.description || "").trim() || "Promotional offer";
  const active = body.active !== undefined ? Boolean(body.active) : Boolean(defaultActive);

  if (!code) return { error: "Coupon code is required." };
  if (!Number.isFinite(value) || value <= 0) {
    return { error: "Discount value must be greater than zero." };
  }
  if (discountType === "percent" && value > 100) {
    return { error: "Percentage discounts cannot exceed 100%." };
  }
  if (validFrom && validUntil && validFrom > validUntil) {
    return { error: "The end date must be on or after the start date." };
  }
  if (!Number.isFinite(minBookingValue) || minBookingValue < 0) {
    return { error: "Minimum booking value must be a non-negative amount." };
  }
  if (maxDiscount !== null && (!Number.isFinite(maxDiscount) || maxDiscount < 0)) {
    return { error: "Maximum discount must be a non-negative amount." };
  }

  return {
    data: {
      code,
      discountType,
      value,
      maxDiscount,
      minBookingValue,
      validFrom,
      validUntil,
      description,
      active,
    },
  };
}

// Admin: List all coupons
router.get("/coupons", protect, adminOnly, async (req, res) => {
  try {
    await Coupon.ensureDefaultCoupons();
    const coupons = await Coupon.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, count: coupons.length, coupons });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Create coupon
router.post("/coupons", protect, adminOnly, async (req, res) => {
  try {
    const parsed = parseCouponPayload(req.body);
    if (parsed.error) {
      return res.status(400).json({ success: false, message: parsed.error });
    }

    const exists = await Coupon.findOne({ code: parsed.data.code });
    if (exists) {
      return res
        .status(409)
        .json({ success: false, message: `Coupon ${parsed.data.code} already exists.` });
    }

    const coupon = await Coupon.create(parsed.data);
    res.status(201).json({ success: true, message: `Coupon ${coupon.code} created.`, coupon });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// Admin: Update coupon
router.put("/coupons/:code", protect, adminOnly, async (req, res) => {
  try {
    const targetCode = String(req.params.code || "").trim().toUpperCase();
    const existing = await Coupon.findOne({ code: targetCode });
    if (!existing) {
      return res.status(404).json({ success: false, message: "Coupon not found." });
    }

    const parsed = parseCouponPayload(
      { ...req.body, code: req.body?.code || targetCode },
      existing.active
    );
    if (parsed.error) {
      return res.status(400).json({ success: false, message: parsed.error });
    }

    if (parsed.data.code !== targetCode) {
      const conflict = await Coupon.findOne({ code: parsed.data.code });
      if (conflict) {
        return res
          .status(409)
          .json({ success: false, message: `Coupon ${parsed.data.code} already exists.` });
      }
    }

    Object.assign(existing, parsed.data);
    await existing.save();
    res.json({ success: true, message: `Coupon ${existing.code} updated.`, coupon: existing });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// Admin: Toggle coupon active status
router.patch("/coupons/:code/toggle", protect, adminOnly, async (req, res) => {
  try {
    const targetCode = String(req.params.code || "").trim().toUpperCase();
    const coupon = await Coupon.findOne({ code: targetCode });
    if (!coupon) {
      return res.status(404).json({ success: false, message: "Coupon not found." });
    }
    coupon.active = !coupon.active;
    await coupon.save();
    res.json({ success: true, message: `Coupon ${coupon.code} updated.`, coupon });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Delete coupon
router.delete("/coupons/:code", protect, adminOnly, async (req, res) => {
  try {
    const targetCode = String(req.params.code || "").trim().toUpperCase();
    const deleted = await Coupon.findOneAndDelete({ code: targetCode });
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Coupon not found." });
    }
    res.json({ success: true, message: `Coupon ${targetCode} deleted.` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Full Booking Override
router.patch("/bookings/:id", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid booking ID." });
    }
    const booking = await Booking.findById(req.params.id).populate("user", "kycStatus");
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }

    const { hub, vehicleId, pickupAt, dropAt, status, adjustmentAmount, reason } = req.body || {};
    if (status === "active") {
      const platformSettings =
        (await Settings.findOne({ key: "platform" }).select("requireKycBeforeRide").lean()) ||
        Settings.SETTINGS_DEFAULTS;
      if (platformSettings?.requireKycBeforeRide !== false && booking.user?.kycStatus !== "verified") {
        return res.status(403).json({
          success: false,
          message: "Cannot start ride: Rider KYC is not verified.",
        });
      }
    }
    if (typeof hub === "string" && hub.trim()) booking.hub = hub.trim();
    if (vehicleId !== undefined && vehicleId !== null && vehicleId !== "") {
      if (!mongoose.Types.ObjectId.isValid(vehicleId)) {
        return res.status(400).json({ success: false, message: "Invalid vehicle ID." });
      }
      booking.vehicle = vehicleId;
    }
    if (pickupAt) {
      const p = new Date(pickupAt);
      if (!Number.isNaN(p.getTime())) booking.pickupAt = p;
    }
    if (dropAt) {
      const d = new Date(dropAt);
      if (!Number.isNaN(d.getTime())) booking.dropAt = d;
    }
    if (booking.dropAt <= booking.pickupAt) {
      return res.status(400).json({
        success: false,
        message: "Drop-off time must be after pickup time.",
      });
    }
    if (status && ALLOWED_BOOKING_STATUSES.includes(status)) {
      booking.status = status;
    }
    if (["confirmed", "active"].includes(booking.status)) {
      const overlapping = await Booking.findOne({
        _id: { $ne: booking._id },
        vehicle: booking.vehicle,
        status: { $in: ["confirmed", "active"] },
        pickupAt: { $lt: booking.dropAt },
        dropAt: { $gt: booking.pickupAt },
      }).select("_id");
      if (overlapping) {
        return res.status(409).json({
          success: false,
          message: "Selected vehicle already has an overlapping confirmed/active booking for this slot.",
        });
      }
    }
    if (adjustmentAmount !== undefined && Number.isFinite(Number(adjustmentAmount))) {
      booking.rentalAmount = Math.max(0, Number(booking.rentalAmount || 0) + Number(adjustmentAmount));
      booking.totalAmount = booking.rentalAmount + Number(booking.securityDepositAmount || 0);
      if (Number(adjustmentAmount) !== 0) {
        await Payment.findOneAndUpdate(
          { bookingId: booking._id },
          { $set: { rentalAmount: booking.rentalAmount } }
        ).catch(() => {});
      }
    }
    const cleanReason = typeof reason === "string" ? reason.trim() : "";
    if (cleanReason) {
      booking.adminNote = cleanReason;
    }

    booking.bookingHistory = Array.isArray(booking.bookingHistory) ? booking.bookingHistory : [];
    booking.bookingHistory.push({
      action: "ADMIN_OVERRIDE",
      details: `Updated booking (${booking.status}) · Hub: ${booking.hub}`,
      reason: cleanReason || "Manual admin override",
      changedBy: req.user?.name || req.user?.email || "Admin",
      adjustmentAmount: Number.isFinite(Number(adjustmentAmount)) ? Number(adjustmentAmount) : 0,
      createdAt: new Date(),
    });

    await booking.save();
    const populated = await Booking.findById(booking._id)
      .populate("user", "name email phone kycStatus")
      .populate("vehicle", "name brand registrationNumber hub category images pricing status");
    const payment = await Payment.findOne({ bookingId: booking._id })
      .select("bookingId status razorpayOrderId razorpayPaymentId rentalAmount refundedAmount securityDeposit")
      .lean();

    return res.json({
      success: true,
      booking: { ...populated.toObject(), payment: payment || null },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Save Fleet Handover / Return Inspection
router.patch("/bookings/:id/inspection", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid booking ID." });
    }
    const { inspectionType, condition, notes } = req.body || {};
    if (!["handover", "return"].includes(inspectionType)) {
      return res.status(400).json({ success: false, message: "Invalid inspection type." });
    }

    const field = inspectionType === "handover" ? "handoverInspection" : "returnInspection";
    const booking = await Booking.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          [field]: {
            condition: String(condition || "Passed").trim(),
            notes: String(notes || "").trim(),
            completedAt: new Date(),
          },
        },
      },
      { new: true }
    )
      .populate("user", "name email phone kycStatus")
      .populate("vehicle", "name registrationNumber category hub pricing");

    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found." });
    }
    const payment = await Payment.findOne({ bookingId: booking._id })
      .select("bookingId status razorpayOrderId razorpayPaymentId rentalAmount refundedAmount securityDeposit")
      .lean();

    return res.json({
      success: true,
      booking: { ...booking.toObject(), payment: payment || null },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Support Tickets CRUD
router.get("/support", protect, adminOnly, async (req, res) => {
  try {
    const tickets = await SupportTicket.find().sort({ createdAt: -1 }).lean();
    res.json({ success: true, tickets });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post("/support", protect, adminOnly, async (req, res) => {
  try {
    const subject = String(req.body?.subject || "").trim();
    if (!subject) {
      return res.status(400).json({ success: false, message: "Ticket subject is required." });
    }
    const description = String(req.body?.description || "").trim();
    const customerName = String(req.body?.customerName || "Customer").trim();
    const ticket = await SupportTicket.create({
      rideId: String(req.body?.rideId || "GENERAL").trim(),
      customerName,
      category: String(req.body?.category || "General Support").trim(),
      subject,
      description,
      priority: ["High", "Normal", "Low"].includes(req.body?.priority) ? req.body.priority : "Normal",
      messages: description
        ? [{ author: customerName, role: "customer", text: description, createdAt: new Date() }]
        : [],
    });
    return res.status(201).json({ success: true, ticket });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.patch("/support/:id/reply", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid ticket ID." });
    }
    const text = String(req.body?.text || "").trim();
    if (!text) {
      return res.status(400).json({ success: false, message: "Reply cannot be empty." });
    }
    const ticket = await SupportTicket.findById(req.params.id);
    if (!ticket) {
      return res.status(404).json({ success: false, message: "Support ticket not found." });
    }
    ticket.messages.push({
      author: req.user?.name || "Admin",
      role: req.user?.role || "admin",
      text,
      createdAt: new Date(),
    });
    if (ticket.status === "Open") ticket.status = "In Progress";
    await ticket.save();
    return res.json({ success: true, ticket });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.patch("/support/:id", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid ticket ID." });
    }
    const updates = {};
    if (["Open", "In Progress", "Resolved"].includes(req.body?.status)) {
      updates.status = req.body.status;
    }
    if (["High", "Normal", "Low"].includes(req.body?.priority)) {
      updates.priority = req.body.priority;
    }
    if (typeof req.body?.resolutionNote === "string") {
      updates.resolutionNote = req.body.resolutionNote.trim();
    }
    if (
      req.body?.refundAdjustment !== undefined &&
      req.body?.refundAdjustment !== null &&
      req.body?.refundAdjustment !== "" &&
      Number.isFinite(Number(req.body.refundAdjustment))
    ) {
      updates.refundAdjustment = Math.max(0, Number(req.body.refundAdjustment));
    }
    const ticket = await SupportTicket.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true }
    );
    if (!ticket) {
      return res.status(404).json({ success: false, message: "Support ticket not found." });
    }
    return res.json({ success: true, ticket });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Persistent Audit Logs
router.get("/audit-logs", protect, adminOnly, async (req, res) => {
  try {
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(200).lean();
    res.json({ success: true, logs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post("/audit-logs", protect, adminOnly, async (req, res) => {
  try {
    const action = String(req.body?.action || "").trim();
    if (!action) {
      return res.status(400).json({ success: false, message: "Action is required." });
    }
    const log = await AuditLog.create({
      actorRole: String(req.user?.role || "admin").trim(),
      action,
      targetId: String(req.body?.targetId || "").trim(),
      details: String(req.body?.details || "").trim(),
      category: String(req.body?.category || "System").trim(),
    });
    return res.status(201).json({ success: true, log });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
