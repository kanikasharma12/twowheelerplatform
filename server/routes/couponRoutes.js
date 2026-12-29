const express = require("express");
const Coupon = require("../models/Coupon");

const router = express.Router();

function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isCouponWithinDates(coupon, today = getTodayStr()) {
  if (coupon.validFrom && coupon.validFrom > today) return { ok: false, reason: "Coupon is not active yet." };
  if (coupon.validUntil && coupon.validUntil < today) return { ok: false, reason: "Coupon has expired." };
  return { ok: true };
}

router.get("/active", async (req, res) => {
  try {
    if (typeof Coupon.ensureSeeded === "function") {
      await Coupon.ensureSeeded();
    }
    const today = getTodayStr();
    const allActive = await Coupon.find({ active: true }).sort({ createdAt: -1 }).lean();
    const coupons = allActive.filter((c) => isCouponWithinDates(c, today).ok);
    res.json({ success: true, coupons });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post("/validate", async (req, res) => {
  try {
    if (typeof Coupon.ensureSeeded === "function") {
      await Coupon.ensureSeeded();
    }
    const cleanCode = String(req.body?.code || "").trim().toUpperCase();
    const bookingAmount = Math.max(0, Number(req.body?.bookingAmount || 0));

    if (!cleanCode) {
      return res.status(400).json({ success: false, message: "Coupon code is required." });
    }

    const coupon = await Coupon.findOne({ code: cleanCode }).lean();
    if (!coupon) {
      return res.status(404).json({ success: false, message: `Invalid coupon "${cleanCode}".` });
    }
    if (!coupon.active) {
      return res.status(400).json({ success: false, message: `Coupon "${cleanCode}" is currently paused.` });
    }

    const dateCheck = isCouponWithinDates(coupon);
    if (!dateCheck.ok) {
      return res.status(400).json({ success: false, message: dateCheck.reason });
    }

    const minVal = Number(coupon.minBookingValue || 0);
    if (bookingAmount > 0 && bookingAmount < minVal) {
      return res.status(400).json({
        success: false,
        message: `Minimum booking amount of ₹${minVal} required for "${cleanCode}".`,
      });
    }

    let discountAmount = 0;
    if (coupon.discountType === "flat") {
      discountAmount = Number(coupon.value || 0);
    } else {
      discountAmount = Math.round((bookingAmount * Number(coupon.value || 0)) / 100);
      if (coupon.maxDiscount != null && Number(coupon.maxDiscount) > 0) {
        discountAmount = Math.min(discountAmount, Number(coupon.maxDiscount));
      }
    }
    if (bookingAmount > 0) {
      discountAmount = Math.min(discountAmount, bookingAmount);
    }

    return res.json({
      success: true,
      coupon,
      discountAmount,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
