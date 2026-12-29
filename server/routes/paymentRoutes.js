const express = require("express");
const crypto = require("crypto");
const mongoose = require("mongoose");
const Razorpay = require("razorpay");
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const Coupon = require("../models/Coupon");
const { protect, adminOnly } = require("../middleware/authMiddleware");

const router = express.Router();

const getRazorpayInstance = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    const err = new Error("Razorpay payment gateway is not configured on the server.");
    err.statusCode = 503;
    throw err;
  }
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
};

// 1. Create Razorpay Order (Rental + Held Security Deposit)
router.post("/create-order", protect, async (req, res) => {
  try {
    const { paymentId } = req.body;
    if (!paymentId || !mongoose.Types.ObjectId.isValid(paymentId)) {
      return res.status(400).json({ success: false, message: "A valid paymentId is required" });
    }

    const payment = await Payment.findById(paymentId);
    if (!payment) {
      return res.status(404).json({ success: false, message: "Payment record not found" });
    }
    if (String(payment.userId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "Payment does not belong to this user" });
    }
    if (["paid", "refunded"].includes(payment.status)) {
      return res.status(409).json({
        success: false,
        message: "Payment has already been completed for this booking.",
      });
    }

    const booking = await Booking.findById(payment.bookingId).select("status");
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking record not found" });
    }
    if (booking.status !== "pending_payment") {
      return res.status(409).json({
        success: false,
        message: `Cannot create a payment order because this booking is already ${booking.status}.`,
      });
    }

    const totalRupees =
      Number(payment.rentalAmount) + Number(payment.securityDeposit?.heldAmount || 0);
    if (!Number.isFinite(totalRupees) || totalRupees <= 0) {
      return res.status(400).json({
        success: false,
        message: "Payment amount must be greater than zero.",
      });
    }
    const amountInPaise = Math.round(totalRupees * 100);

    const razorpay = getRazorpayInstance();
    const order = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: `rcpt_${payment._id}`,
    });

    payment.razorpayOrderId = order.id;
    await payment.save();

    res.json({
      success: true,
      order,
      keyId: process.env.RAZORPAY_KEY_ID,
      paymentId: payment._id,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 2. Verify Razorpay Payment Signature
router.post("/verify", protect, async (req, res) => {
  try {
    const { paymentId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (
      [paymentId, razorpay_order_id, razorpay_payment_id, razorpay_signature].some(
        (value) => typeof value !== "string" || !value.trim()
      ) ||
      !mongoose.Types.ObjectId.isValid(paymentId) ||
      !/^[a-f\d]{64}$/i.test(razorpay_signature)
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid paymentId and Razorpay payment details are required",
      });
    }

    const payment = await Payment.findById(paymentId);
    if (!payment) {
      return res.status(404).json({ success: false, message: "Payment record not found" });
    }
    if (String(payment.userId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "Payment does not belong to this user" });
    }
    if (payment.status === "refunded") {
      return res.status(409).json({
        success: false,
        message: "This payment has already been refunded and cannot be verified again.",
      });
    }
    if (payment.razorpayOrderId !== razorpay_order_id) {
      return res.status(400).json({ success: false, message: "Razorpay order does not match payment" });
    }

    const generatedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");
    const expectedSignature = Buffer.from(generatedSignature, "hex");
    const receivedSignature = Buffer.from(razorpay_signature, "hex");

    if (
      expectedSignature.length !== receivedSignature.length ||
      !crypto.timingSafeEqual(expectedSignature, receivedSignature)
    ) {
      return res.status(400).json({ success: false, message: "Invalid payment signature" });
    }

    if (payment.status === "paid" && payment.razorpayPaymentId === razorpay_payment_id) {
      const existingBooking = await Booking.findById(payment.bookingId);
      return res.json({
        success: true,
        message: "Payment already verified",
        payment,
        booking: existingBooking,
      });
    }
    if (payment.status === "paid") {
      return res.status(409).json({
        success: false,
        message: "Payment has already been completed for this booking.",
      });
    }

    const verifyWithGuard = async (session = null) => {
      const findOpts = session ? { session } : undefined;
      const lockedBooking = await Booking.findById(payment.bookingId, null, findOpts);
      if (!lockedBooking) {
        const err = new Error("Booking record not found");
        err.statusCode = 404;
        throw err;
      }
      if (!["pending_payment", "confirmed"].includes(lockedBooking.status)) {
        const err = new Error("Booking is no longer awaiting payment");
        err.statusCode = 409;
        throw err;
      }

      const overlappingConfirmed = await Booking.findOne(
        {
          _id: { $ne: lockedBooking._id },
          vehicle: lockedBooking.vehicle,
          status: { $in: ["confirmed", "active"] },
          pickupAt: { $lt: lockedBooking.dropAt },
          dropAt: { $gt: lockedBooking.pickupAt },
        },
        "_id",
        findOpts
      );

      if (overlappingConfirmed) {
        const err = new Error(
          "This vehicle was just confirmed for an overlapping time slot by another booking. Please contact support for a refund or pick another slot."
        );
        err.statusCode = 409;
        throw err;
      }

      payment.razorpayPaymentId = razorpay_payment_id;
      payment.status = "paid";
      await payment.save(session ? { session } : undefined);

      lockedBooking.status = "confirmed";
      await lockedBooking.save(session ? { session } : undefined);

      return { payment, booking: lockedBooking };
    };

    let verifiedResult;
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        verifiedResult = await verifyWithGuard(session);
      });
    } catch (txErr) {
      if (txErr.statusCode) {
        return res.status(txErr.statusCode).json({ success: false, message: txErr.message });
      }
      if (txErr.code === 20 || /replica set|mongos|Transaction numbers/i.test(txErr.message || "")) {
        try {
          verifiedResult = await verifyWithGuard(null);
        } catch (fallbackErr) {
          if (fallbackErr.statusCode) {
            return res
              .status(fallbackErr.statusCode)
              .json({ success: false, message: fallbackErr.message });
          }
          throw fallbackErr;
        }
      } else {
        throw txErr;
      }
    } finally {
      await session.endSession();
    }

    res.json({
      success: true,
      message: "Payment verified",
      payment: verifiedResult.payment,
      booking: verifiedResult.booking,
    });
    if (verifiedResult?.booking?.couponCode) {
      Coupon.findOneAndUpdate(
        { code: verifiedResult.booking.couponCode },
        { $inc: { usageCount: 1 } }
      ).catch(() => {});
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 3. Admin: Get all payments
router.get("/", protect, adminOnly, async (req, res) => {
  try {
    const payments = await Payment.find()
      .populate("bookingId", "pickupAt dropAt status hub")
      .populate("userId", "name email phone")
      .sort({ createdAt: -1 });
    res.json({ success: true, payments });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 4. Admin: Refund via Razorpay (if paid online) + update payment record
router.post("/:id/refund", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid payment ID" });
    }
    const { amount, note } = req.body;
    const payment = await Payment.findById(req.params.id);
    if (!payment) {
      return res.status(404).json({ success: false, message: "Payment not found" });
    }

    if (payment.status !== "paid") {
      return res.status(409).json({
        success: false,
        message: "Only paid transactions with a remaining refundable balance can be refunded.",
      });
    }

    const paidRental = Number(payment.rentalAmount || 0);
    const alreadyRefunded = Number(payment.refundedAmount || 0);
    const remainingRefundable = Math.max(0, paidRental - alreadyRefunded);
    if (remainingRefundable <= 0) {
      return res.status(409).json({
        success: false,
        message: "This payment has already been fully refunded.",
      });
    }

    const refundRupees =
      amount === undefined || amount === null || amount === ""
        ? remainingRefundable
        : Number(amount);

    if (!Number.isFinite(refundRupees) || refundRupees <= 0) {
      return res.status(400).json({
        success: false,
        message: "Refund amount must be a positive number.",
      });
    }
    if (refundRupees > remainingRefundable) {
      return res.status(400).json({
        success: false,
        message: `Refund amount (₹${refundRupees}) exceeds the remaining refundable balance of ₹${remainingRefundable}.`,
      });
    }

    // Atomically reserve the refund amount before calling Razorpay to prevent concurrent double-refunds
    const updatedPayment = await Payment.findOneAndUpdate(
      {
        _id: req.params.id,
        status: "paid",
        $expr: {
          $lte: [
            { $add: [{ $ifNull: ["$refundedAmount", 0] }, refundRupees] },
            "$rentalAmount",
          ],
        },
      },
      [
        {
          $set: {
            refundedAmount: { $add: [{ $ifNull: ["$refundedAmount", 0] }, refundRupees] },
            status: {
              $cond: [
                { $gte: [{ $add: [{ $ifNull: ["$refundedAmount", 0] }, refundRupees] }, "$rentalAmount"] },
                "refunded",
                "paid",
              ],
            },
            ...(note ? { note: String(note).trim() } : {}),
          },
        },
      ],
      { new: true }
    );

    if (!updatedPayment) {
      return res.status(409).json({
        success: false,
        message: "Refund could not be processed (concurrent refund or insufficient remaining balance).",
      });
    }

    if (updatedPayment.razorpayPaymentId && refundRupees > 0) {
      try {
        const razorpay = getRazorpayInstance();
        await razorpay.payments.refund(updatedPayment.razorpayPaymentId, {
          amount: Math.round(refundRupees * 100),
        });
      } catch (rzpErr) {
        await Payment.findByIdAndUpdate(req.params.id, {
          $inc: { refundedAmount: -refundRupees },
          $set: { status: "paid" },
        }).catch(() => {});
        return res.status(400).json({ success: false, message: rzpErr.message });
      }
    }

    res.json({ success: true, message: "Refund processed", payment: updatedPayment });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// 5. Admin: Settle Security Deposit (Late fee / Damage deduction + Balance release)
router.patch("/:id/settle-deposit", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid payment ID" });
    }
    const { lateFeeDeducted = 0, damageFeeDeducted = 0, note = "" } = req.body;
    const lateFeeNum = Number(lateFeeDeducted);
    const damageFeeNum = Number(damageFeeDeducted);
    if (
      !Number.isFinite(lateFeeNum) ||
      lateFeeNum < 0 ||
      !Number.isFinite(damageFeeNum) ||
      damageFeeNum < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Late fee and damage deductions must be non-negative numbers.",
      });
    }
    const payment = await Payment.findById(req.params.id);
    if (!payment) {
      return res.status(404).json({ success: false, message: "Payment not found" });
    }
    if (payment.status !== "paid") {
      return res.status(409).json({
        success: false,
        message: "Security deposit can only be settled on paid bookings.",
      });
    }

    const held = Number(payment.securityDeposit.heldAmount || 0);
    const totalDeduction = lateFeeNum + damageFeeNum;
    const releasedAmount = Math.max(0, held - totalDeduction);

    payment.securityDeposit.lateFeeDeducted = lateFeeNum;
    payment.securityDeposit.damageFeeDeducted = damageFeeNum;
    payment.securityDeposit.releasedAmount = releasedAmount;
    payment.securityDeposit.status = releasedAmount === held ? "settled" : "partially_released";
    if (note) payment.note = note;

    await payment.save();
    if (payment.bookingId) {
      await Booking.findByIdAndUpdate(payment.bookingId, {
        $set: {
          depositRefund: {
            status: "refunded",
            amount: releasedAmount,
            updatedAt: new Date(),
          },
        },
      }).catch(() => {});
    }
    res.json({ success: true, message: "Security deposit settled", payment });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// 6. Admin: Manually update payment status (Pending / Paid / Failed / Refunded)
router.patch("/:id/status", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid payment ID" });
    }
    const rawStatus = String(req.body?.status || "").trim().toLowerCase();
    const ALLOWED_PAYMENT_STATUSES = ["pending", "paid", "failed", "refunded"];
    if (!ALLOWED_PAYMENT_STATUSES.includes(rawStatus)) {
      return res.status(400).json({ success: false, message: "Unsupported payment status." });
    }

    const payment = await Payment.findById(req.params.id);
    if (!payment) {
      return res.status(404).json({ success: false, message: "Payment not found" });
    }

    payment.status = rawStatus;
    if (req.body?.note !== undefined && String(req.body.note).trim()) {
      payment.note = String(req.body.note).trim();
    }

    await payment.save();
    if (payment.bookingId) {
      const booking = await Booking.findById(payment.bookingId);
      if (booking) {
        if (rawStatus === "paid" && booking.status === "pending_payment") {
          booking.status = "confirmed";
          await booking.save();
        } else if (rawStatus === "refunded" && ["pending_payment", "confirmed"].includes(booking.status)) {
          booking.status = "cancelled";
          await booking.save();
        }
      }
    }
    res.json({ success: true, message: "Payment status updated", payment });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

module.exports = router;