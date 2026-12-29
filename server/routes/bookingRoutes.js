const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();
const Booking = require("../models/Booking");
const Payment = require("../models/Payment");
const Vehicle = require("../models/Vehicle");
const Coupon = require("../models/Coupon");
const Settings = require("../models/Settings");
const { calculateServerBookingPricing } = require("../utils/pricing");
const { protect } = require("../middleware/authMiddleware");

// Nayi booking + Payment record banana
router.post("/", protect, async (req, res) => {
  try {
    const {
      vehicleId,
      hub,
      pickupAt,
      dropAt,
      helmetCount = 0,
      couponCode = "",
    } = req.body;

    const userId = req.user?._id || req.user?.id;

    if (req.user?.isBlocked) {
      return res.status(403).json({
        success: false,
        message: "Your account is currently blocked. Please contact MotoRide support before booking.",
      });
    }

    const platformSettings =
      (await Settings.findOne({ key: "platform" }).select("requireKycBeforeRide").lean()) ||
      Settings.SETTINGS_DEFAULTS;
    if (platformSettings?.requireKycBeforeRide !== false && req.user?.kycStatus !== "verified") {
      return res.status(403).json({
        success: false,
        code: "KYC_REQUIRED",
        message:
          "KYC verification is required before booking. Please upload your Driving Licence in Profile/KYC and wait for admin approval.",
      });
    }

    if (
      typeof vehicleId !== "string" ||
      !/^[a-f\d]{24}$/i.test(vehicleId) ||
      !hub ||
      !pickupAt ||
      !dropAt
    ) {
      return res.status(400).json({
        success: false,
        message: "A MongoDB vehicleId, hub, pickupAt, and dropAt are required",
      });
    }

    const pickupDate = new Date(pickupAt);
    const dropDate = new Date(dropAt);
    if (
      Number.isNaN(pickupDate.getTime()) ||
      Number.isNaN(dropDate.getTime()) ||
      dropDate <= pickupDate
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid pickup and later drop-off time are required",
      });
    }
    if (pickupDate.getTime() < Date.now() - 15 * 60 * 1000) {
      return res.status(400).json({
        success: false,
        message: "Pickup date/time cannot be in the past",
      });
    }

    const vehicle = await Vehicle.findById(vehicleId);
    if (!vehicle) {
      return res.status(404).json({
        success: false,
        message: "Vehicle not found",
      });
    }
    if (vehicle.status !== "available") {
      return res.status(409).json({
        success: false,
        message: `Vehicle is not bookable while its status is ${vehicle.status}`,
      });
    }

    const cleanCouponCode = String(couponCode || "").trim().toUpperCase();
    let matchedCoupon = null;
    if (cleanCouponCode) {
      await Coupon.ensureDefaultCoupons();
      matchedCoupon = await Coupon.findOne({ code: cleanCouponCode }).lean();
      if (!matchedCoupon) {
        return res.status(400).json({
          success: false,
          message: `Coupon code "${cleanCouponCode}" is invalid.`,
        });
      }
    }

    const serverPricing = calculateServerBookingPricing({
      vehicle,
      pickupDate,
      dropDate,
      helmetCount,
      coupon: matchedCoupon,
    });
    if (!serverPricing.ok) {
      return res.status(400).json({
        success: false,
        message: serverPricing.message,
      });
    }

    const cleanRental = serverPricing.rentalAmount;
    const cleanDeposit = serverPricing.securityDepositAmount;
    const totalAmount = serverPricing.totalAmount;
    const pendingHoldCutoff = new Date(Date.now() - 15 * 60 * 1000);
    const overlapQuery = {
      vehicle: vehicleId,
      pickupAt: { $lt: dropDate },
      dropAt: { $gt: pickupDate },
      $or: [
        { status: { $in: ["confirmed", "active"] } },
        { status: "pending_payment", createdAt: { $gte: pendingHoldCutoff } },
      ],
    };

    const createBookingWithGuard = async (session = null) => {
      const findOpts = session ? { session } : undefined;
      const conflictingBooking = await Booking.findOne(overlapQuery, "_id status pickupAt dropAt", findOpts);
      if (conflictingBooking) {
        const conflictErr = new Error(
          "This vehicle is already booked for the selected date/time slot. Please choose another time or vehicle."
        );
        conflictErr.statusCode = 409;
        throw conflictErr;
      }

      const [createdBooking] = await Booking.create(
        [
          {
            user: userId,
            vehicle: vehicleId,
            hub,
            pickupAt: pickupDate,
            dropAt: dropDate,
            rentalAmount: cleanRental,
            securityDepositAmount: cleanDeposit,
            totalAmount,
            couponCode: cleanCouponCode,
            status: "pending_payment",
          },
        ],
        session ? { session } : undefined
      );

      if (!session) {
        const raceConflict = await Booking.findOne({
          ...overlapQuery,
          _id: { $ne: createdBooking._id },
          createdAt: { $lte: createdBooking.createdAt },
        }).select("_id");
        if (raceConflict && String(raceConflict._id) < String(createdBooking._id)) {
          await Booking.findByIdAndDelete(createdBooking._id);
          const conflictErr = new Error(
            "This vehicle is already booked for the selected date/time slot. Please choose another time or vehicle."
          );
          conflictErr.statusCode = 409;
          throw conflictErr;
        }
      }

      let createdPayment;
      try {
        const [paymentDoc] = await Payment.create(
          [
            {
              bookingId: createdBooking._id,
              userId: userId,
              rentalAmount: cleanRental,
              securityDeposit: {
                heldAmount: cleanDeposit,
                releasedAmount: 0,
                lateFeeDeducted: 0,
                damageFeeDeducted: 0,
                status: "held",
              },
              status: "pending",
            },
          ],
          session ? { session } : undefined
        );
        createdPayment = paymentDoc;
      } catch (paymentErr) {
        if (!session) {
          await Booking.findByIdAndDelete(createdBooking._id).catch(() => {});
        }
        throw paymentErr;
      }

      return { booking: createdBooking, payment: createdPayment };
    };

    let booking;
    let payment;
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const result = await createBookingWithGuard(session);
        booking = result.booking;
        payment = result.payment;
      });
    } catch (txErr) {
      if (txErr.statusCode === 409) {
        return res.status(409).json({ success: false, message: txErr.message });
      }
      if (txErr.code === 20 || /replica set|mongos|Transaction numbers/i.test(txErr.message || "")) {
        try {
          const fallbackResult = await createBookingWithGuard(null);
          booking = fallbackResult.booking;
          payment = fallbackResult.payment;
        } catch (fallbackErr) {
          if (fallbackErr.statusCode === 409) {
            return res.status(409).json({ success: false, message: fallbackErr.message });
          }
          throw fallbackErr;
        }
      } else {
        throw txErr;
      }
    } finally {
      await session.endSession();
    }

    res.status(201).json({
      success: true,
      booking,
      payment,
      paymentId: payment._id,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
});

// Logged-in user ki apni bookings dekhna
router.get("/my", protect, async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const bookings = await Booking.find({ user: userId })
      .populate("vehicle")
      .sort({ createdAt: -1 });
    const payments = await Payment.find({ userId })
      .select("bookingId status razorpayOrderId razorpayPaymentId rentalAmount refundedAmount securityDeposit")
      .lean();
    const paymentsByBookingId = new Map(
      payments.map((payment) => [String(payment.bookingId), payment])
    );

    res.json({
      success: true,
      bookings: bookings.map((booking) => ({
        ...booking.toObject(),
        payment: paymentsByBookingId.get(String(booking._id)) || null,
      })),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Customer: Submit pre-ride inspection checklist & photos
router.patch("/:id/pre-ride-checklist", protect, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid booking ID" });
    }

    const booking = await Booking.findById(req.params.id).populate("vehicle");
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }
    const userId = req.user?._id || req.user?.id;
    if (String(booking.user) !== String(userId)) {
      return res.status(403).json({ success: false, message: "Not authorized to update this booking" });
    }
    if (!["confirmed", "active"].includes(booking.status)) {
      return res.status(409).json({
        success: false,
        message: "Pre-ride checklist can only be submitted for confirmed or active bookings",
      });
    }

    const items = Array.isArray(req.body?.items)
      ? req.body.items.map((x) => String(x || "").trim()).filter(Boolean)
      : [];
    const photos = Array.isArray(req.body?.photos)
      ? req.body.photos.map((x) => String(x || "").trim()).filter(Boolean)
      : [];
    const notes = typeof req.body?.notes === "string" ? req.body.notes.trim() : "";

    if (items.length === 0 && photos.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Select at least one checklist item or attach an inspection photo",
      });
    }

    booking.preRideChecklist = {
      items,
      photos,
      notes,
      submittedAt: new Date(),
    };
    await booking.save();

    const payment = await Payment.findOne({ bookingId: booking._id })
      .select("bookingId status razorpayOrderId razorpayPaymentId rentalAmount refundedAmount securityDeposit")
      .lean();

    res.json({
      success: true,
      message: "Pre-ride checklist saved",
      booking: {
        ...booking.toObject(),
        payment: payment || null,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Customer: Request a ride extension
router.patch("/:id/extend", protect, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid booking ID" });
    }

    const booking = await Booking.findById(req.params.id).populate("vehicle");
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }
    const userId = req.user?._id || req.user?.id;
    if (String(booking.user) !== String(userId)) {
      return res.status(403).json({ success: false, message: "Not authorized to extend this booking" });
    }
    if (!["confirmed", "active"].includes(booking.status)) {
      return res.status(409).json({
        success: false,
        message: "Only confirmed or active rides can be extended",
      });
    }

    const requestedDropAt = new Date(req.body?.requestedDropAt);
    const currentDrop = new Date(booking.dropAt);
    if (Number.isNaN(requestedDropAt.getTime()) || requestedDropAt <= currentDrop) {
      return res.status(400).json({
        success: false,
        message: "New return date/time must be after the current return time",
      });
    }

    const overlappingExtension = await Booking.findOne({
      _id: { $ne: booking._id },
      vehicle: booking.vehicle?._id || booking.vehicle,
      status: { $in: ["confirmed", "active"] },
      pickupAt: { $lt: requestedDropAt },
      dropAt: { $gt: currentDrop },
    }).select("_id");
    if (overlappingExtension) {
      return res.status(409).json({
        success: false,
        message: "Cannot extend ride: this vehicle is already booked for the requested extension slot.",
      });
    }

    const extraHours = Math.max(
      1,
      Math.ceil((requestedDropAt.getTime() - currentDrop.getTime()) / (1000 * 60 * 60))
    );
    const hourlyRate = Number(booking.vehicle?.pricing?.hourly || 50);
    const extraCost = Math.round(extraHours * hourlyRate);

    booking.extensionRequest = {
      requestedDropAt,
      extraHours,
      extraCost,
      status: "pending",
      requestedAt: new Date(),
      reviewedAt: undefined,
    };
    await booking.save();

    const payment = await Payment.findOne({ bookingId: booking._id })
      .select("bookingId status razorpayOrderId razorpayPaymentId rentalAmount refundedAmount securityDeposit")
      .lean();

    res.json({
      success: true,
      message: "Ride extension request submitted",
      booking: {
        ...booking.toObject(),
        payment: payment || null,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Customer: Get single booking detail
router.get("/:id", protect, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid booking ID" });
    }
    const booking = await Booking.findById(req.params.id).populate("vehicle").lean();
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }
    const userId = req.user?._id || req.user?.id;
    if (String(booking.user) !== String(userId) && req.user?.role !== "admin") {
      return res.status(403).json({ success: false, message: "Not authorized to view this booking" });
    }
    const payment = await Payment.findOne({ bookingId: booking._id })
      .select("bookingId status razorpayOrderId razorpayPaymentId rentalAmount refundedAmount securityDeposit")
      .lean();
    return res.json({
      success: true,
      booking: {
        ...booking,
        payment: payment || null,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

// Customer: Cancel booking before pickup
router.patch("/:id/cancel", protect, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid booking ID" });
    }
    const booking = await Booking.findById(req.params.id).populate("vehicle");
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }
    const userId = req.user?._id || req.user?.id;
    if (String(booking.user) !== String(userId) && req.user?.role !== "admin") {
      return res.status(403).json({ success: false, message: "Not authorized to cancel this booking" });
    }
    if (["active", "completed", "cancelled"].includes(booking.status)) {
      return res.status(409).json({
        success: false,
        message: `Cannot cancel a booking that is already ${booking.status}.`,
      });
    }

    booking.status = "cancelled";
    await booking.save();

    const payment = await Payment.findOne({ bookingId: booking._id });
    if (payment) {
      if (payment.status === "paid") {
        const rentalToRefund = Math.max(0, Number(payment.rentalAmount || 0) - Number(payment.refundedAmount || 0));
        const depositToRefund = Math.max(
          0,
          Number(payment.securityDeposit?.heldAmount || 0) -
            Number(payment.securityDeposit?.releasedAmount || 0)
        );
        const totalToRefund = rentalToRefund + depositToRefund;
        let razorpayRefunded = false;
        if (
          payment.razorpayPaymentId &&
          totalToRefund > 0 &&
          process.env.RAZORPAY_KEY_ID &&
          process.env.RAZORPAY_KEY_SECRET
        ) {
          try {
            const Razorpay = require("razorpay");
            const razorpay = new Razorpay({
              key_id: process.env.RAZORPAY_KEY_ID,
              key_secret: process.env.RAZORPAY_KEY_SECRET,
            });
            await razorpay.payments.refund(payment.razorpayPaymentId, {
              amount: Math.round(totalToRefund * 100),
            });
            razorpayRefunded = true;
          } catch {
            razorpayRefunded = false;
          }
        }
        if (razorpayRefunded) {
          payment.status = "refunded";
          payment.refundedAmount = Number(payment.rentalAmount || 0);
          payment.note = "Rental and security deposit refunded automatically on customer cancellation.";
          if (payment.securityDeposit) {
            payment.securityDeposit.releasedAmount = Number(payment.securityDeposit.heldAmount || 0);
            payment.securityDeposit.status = "settled";
          }
        } else {
          // Keep status as "paid" so Admin can process/verify the refund via POST /api/payments/:id/refund
          payment.note = "Cancellation refund pending admin review.";
        }
      } else if (payment.securityDeposit) {
        payment.securityDeposit.status = "settled";
      }
      await payment.save();
    }

    return res.json({
      success: true,
      message: "Booking cancelled successfully.",
      booking: {
        ...booking.toObject(),
        payment: payment ? payment.toObject() : null,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;