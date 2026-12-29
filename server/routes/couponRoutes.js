const express = require("express");
const Coupon = require("../models/Coupon");
const { validateAndComputeCouponDiscount } = require("../utils/pricing");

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
    await Coupon.ensureDefaultCoupons();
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
    await Coupon.ensureDefaultCoupons();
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

    const check = validateAndComputeCouponDiscount(coupon, bookingAmount);
    if (!check.valid) {
      return res.status(400).json({ success: false, message: check.message });
    }

    return res.json({
      success: true,
      coupon,
      discountAmount: check.discount,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
