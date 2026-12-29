/**
 * Authoritative server-side booking pricing helpers.
 * Mirrors client/src/utils/pricing.js so server and client stay 100% aligned
 * while preventing any client-supplied price or discount tampering.
 */

const STANDARD_DAILY_RATE = 499;
const BASE_ANCHOR_HOURLY_RATE = 49;
const HELMET_FEE_PER_UNIT = 25;
const CONVENIENCE_FEE = 29;
const GST_RATE = 0.18;

const STANDARD_PRICING_TIERS = [
  { hours: 1, price: 49 },
  { hours: 2, price: 89 },
  { hours: 3, price: 129 },
  { hours: 4, price: 169 },
  { hours: 6, price: 229 },
  { hours: 8, price: 299 },
  { hours: 12, price: 399 },
  { hours: 24, price: STANDARD_DAILY_RATE },
];

function interpolateStandardSub24Price(hours) {
  if (hours <= 0) return 0;
  const exact = STANDARD_PRICING_TIERS.find((t) => t.hours === hours);
  if (exact) return exact.price;

  for (let i = 0; i < STANDARD_PRICING_TIERS.length - 1; i += 1) {
    const lower = STANDARD_PRICING_TIERS[i];
    const upper = STANDARD_PRICING_TIERS[i + 1];
    if (hours > lower.hours && hours < upper.hours) {
      const ratio = (hours - lower.hours) / (upper.hours - lower.hours);
      return Math.round(lower.price + ratio * (upper.price - lower.price));
    }
  }
  return STANDARD_PRICING_TIERS[STANDARD_PRICING_TIERS.length - 1].price;
}

function calculateBaseRental(vehicle, durationHours = 1) {
  const hours = Math.max(1, Math.round(Number(durationHours) || 1));
  const hourlyRate = Math.max(1, Number(vehicle?.pricing?.hourly ?? 49));
  const dailyRate = vehicle?.pricing?.daily != null ? Number(vehicle.pricing.daily) : null;
  const scale = hourlyRate / BASE_ANCHOR_HOURLY_RATE;

  const getSub24 = (subHours) => {
    if (subHours <= 0) return 0;
    if (subHours === 24 && dailyRate != null && Number.isFinite(dailyRate)) {
      return dailyRate;
    }
    const baseSub = interpolateStandardSub24Price(subHours);
    return Math.round(baseSub * scale);
  };

  if (hours <= 24) {
    return getSub24(hours);
  }

  const fullDays = Math.floor(hours / 24);
  const remainderHours = hours % 24;
  return fullDays * getSub24(24) + (remainderHours > 0 ? getSub24(remainderHours) : 0);
}

function validateAndComputeCouponDiscount(coupon, subtotalBeforeCoupon) {
  if (!coupon || coupon.active === false) {
    return { valid: false, message: "Coupon code is invalid or inactive." };
  }

  const now = new Date();
  if (coupon.validFrom) {
    const fromDate = new Date(coupon.validFrom);
    if (!Number.isNaN(fromDate.getTime()) && now < fromDate) {
      return { valid: false, message: `Coupon ${coupon.code} is not active yet.` };
    }
  }
  if (coupon.validUntil) {
    const untilDate = new Date(coupon.validUntil);
    if (!Number.isNaN(untilDate.getTime())) {
      untilDate.setHours(23, 59, 59, 999);
      if (now > untilDate) {
        return { valid: false, message: `Coupon ${coupon.code} has expired.` };
      }
    }
  }

  const minBookingValue = Math.max(0, Number(coupon.minBookingValue || 0));
  if (subtotalBeforeCoupon < minBookingValue) {
    return {
      valid: false,
      message: `Minimum booking value of ₹${minBookingValue} is required for coupon ${coupon.code}.`,
    };
  }

  let discount = 0;
  if (coupon.discountType === "flat") {
    discount = Math.min(subtotalBeforeCoupon, Math.max(0, Number(coupon.value || 0)));
  } else {
    const pct = Math.round((subtotalBeforeCoupon * Math.max(0, Number(coupon.value || 0))) / 100);
    discount =
      coupon.maxDiscount != null && Number.isFinite(Number(coupon.maxDiscount))
        ? Math.min(pct, Math.max(0, Number(coupon.maxDiscount)))
        : pct;
  }

  return { valid: true, discount: Math.max(0, Math.round(discount)) };
}

function calculateServerBookingPricing({ vehicle, pickupDate, dropDate, helmetCount = 0, coupon = null }) {
  const rawHours = (dropDate.getTime() - pickupDate.getTime()) / (1000 * 60 * 60);
  const durationHours = Math.max(1, Math.round(rawHours));
  const cleanHelmets = Math.max(0, Math.min(4, Math.round(Number(helmetCount) || 0)));

  const baseRental = calculateBaseRental(vehicle, durationHours);
  const helmetFare = cleanHelmets * HELMET_FEE_PER_UNIT;
  const subtotalBeforeCoupon = baseRental + helmetFare;

  let discount = 0;
  if (coupon) {
    const couponCheck = validateAndComputeCouponDiscount(coupon, subtotalBeforeCoupon);
    if (!couponCheck.valid) {
      return { ok: false, message: couponCheck.message };
    }
    discount = couponCheck.discount;
  }

  const taxableAmount = Math.max(0, baseRental + helmetFare + CONVENIENCE_FEE - discount);
  const gstAmount = Math.round(taxableAmount * GST_RATE);
  const rentalAmount = taxableAmount + gstAmount;
  const securityDepositAmount = Math.max(0, Number(vehicle?.pricing?.securityDeposit ?? 1000));
  const totalAmount = rentalAmount + securityDepositAmount;

  return {
    ok: true,
    durationHours,
    helmetCount: cleanHelmets,
    baseRental,
    helmetFare,
    convenienceFee: CONVENIENCE_FEE,
    discount,
    taxableAmount,
    gstAmount,
    rentalAmount,
    securityDepositAmount,
    totalAmount,
  };
}

module.exports = {
  calculateBaseRental,
  validateAndComputeCouponDiscount,
  calculateServerBookingPricing,
};
