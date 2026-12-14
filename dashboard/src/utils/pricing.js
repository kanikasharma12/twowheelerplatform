/**
 * Booking and vehicle rental pricing helpers.
 * Implements PRD Section 5.1 tiered hourly/daily rates (1h to 24h),
 * Section 5.2 grace period (15 min) + per-hour late return penalty,
 * ride extension pricing, and final bill / deposit settlement (RID-06, BR-09).
 */

export const GRACE_PERIOD_MINUTES = 15;

export const STANDARD_PRICING_TIERS = [
  { hours: 1, price: 49, perHour: 49 },
  { hours: 2, price: 89, perHour: 44.5 },
  { hours: 3, price: 129, perHour: 43 },
  { hours: 4, price: 169, perHour: 42.3 },
  { hours: 6, price: 229, perHour: 38.2 },
  { hours: 8, price: 299, perHour: 37.4 },
  { hours: 12, price: 399, perHour: 33.3 },
  { hours: 24, price: 599, perHour: 25.0 },
];

const BASE_ANCHOR_HOURLY_RATE = 49;

function interpolateStandardSub24Price(hours, customDailyAnchor = null) {
  if (hours <= 0) return 0;

  const tiers = STANDARD_PRICING_TIERS.map((tier) =>
    tier.hours === 24 && customDailyAnchor != null
      ? { ...tier, price: customDailyAnchor }
      : tier
  );

  const exact = tiers.find((t) => t.hours === hours);
  if (exact) return exact.price;

  for (let i = 0; i < tiers.length - 1; i += 1) {
    const lower = tiers[i];
    const upper = tiers[i + 1];
    if (hours > lower.hours && hours < upper.hours) {
      const ratio = (hours - lower.hours) / (upper.hours - lower.hours);
      return Math.round(lower.price + ratio * (upper.price - lower.price));
    }
  }

  return tiers[tiers.length - 1].price;
}

/**
 * Calculates tiered base rental price for a vehicle and duration (min 1 hour, BR-01).
 * Supports PRD Section 5.1 slabs (1h, 2h, 3h, 4h, 6h, 8h, 12h, 24h),
 * per-vehicle admin-configured tieredRates, and scaled rates for vehicles with custom hourlyRate.
 */
export function calculateBaseRental(vehicle, durationHours = 1) {
  const hours = Math.max(1, Math.round(Number(durationHours) || 1));

  if (vehicle?.tieredRates && vehicle.tieredRates[hours] != null) {
    return Math.round(Number(vehicle.tieredRates[hours]));
  }

  const hourlyRate = Math.max(1, Number(vehicle?.hourlyRate ?? vehicle?.pricePerHour ?? 49));
  const scale = hourlyRate / BASE_ANCHOR_HOURLY_RATE;

  const getSub24 = (subHours) => {
    if (subHours <= 0) return 0;
    if (subHours === 24 && vehicle?.dailyRate != null) {
      return Number(vehicle.dailyRate);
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

/**
 * Returns effective per-hour rate and savings compared to flat 1-hour pricing.
 */
export function getTieredRateComparison(vehicle, durationHours = 1) {
  const hours = Math.max(1, Math.round(Number(durationHours) || 1));
  const hourlyRate = Math.max(1, Number(vehicle?.hourlyRate ?? vehicle?.pricePerHour ?? 49));
  const tieredTotal = calculateBaseRental(vehicle, hours);
  const flatTotal = hourlyRate * hours;
  const effectivePerHour = Number((tieredTotal / hours).toFixed(1));
  const savings = Math.max(0, flatTotal - tieredTotal);

  return {
    hours,
    hourlyRate,
    tieredTotal,
    flatTotal,
    effectivePerHour,
    savings,
  };
}

export function calculateBookingPricing(input, hoursArg, helmetsArg, couponArg, couponsListArg) {
  const isObj =
    input && typeof input === "object" && !Array.isArray(input) && "vehicle" in input;
  const vehicle = isObj ? input.vehicle : input;
  const durationHours = Math.max(1, Number(isObj ? input.durationHours : hoursArg) || 1);
  const helmetCount = Math.max(0, Number(isObj ? input.helmetCount : helmetsArg) || 0);
  const couponCode = String(isObj ? input.couponCode : couponArg || "")
    .trim()
    .toUpperCase();
  const couponsList = isObj ? input.coupons : couponsListArg;
  const bookingDate = isObj ? input.pickupDate || "" : "";

  const baseRental = calculateBaseRental(vehicle, durationHours);
  const helmetFare = helmetCount * 25;
  const subtotalBeforeCoupon = baseRental + helmetFare;

  let discount = 0;
  if (couponCode) {
    if (Array.isArray(couponsList)) {
      const matched = couponsList.find(
        (c) => String(c.code || "").trim().toUpperCase() === couponCode && c.active !== false
      );
      const withinValidity =
        matched &&
        (!matched.validFrom || !bookingDate || bookingDate >= matched.validFrom) &&
        (!matched.validUntil || !bookingDate || bookingDate <= matched.validUntil);
      if (matched && withinValidity && subtotalBeforeCoupon >= Number(matched.minBookingValue || 0)) {
        if (matched.discountType === "flat") {
          discount = Math.min(subtotalBeforeCoupon, Number(matched.value || 0));
        } else {
          const pct = Math.round((subtotalBeforeCoupon * Number(matched.value || 0)) / 100);
          discount =
            matched.maxDiscount != null
              ? Math.min(pct, Number(matched.maxDiscount))
              : pct;
        }
      }
    } else if (couponCode === "RIDE10") {
      discount = Math.round(subtotalBeforeCoupon * 0.1);
    } else if (couponCode === "FIRST50") {
      discount = Math.min(50, subtotalBeforeCoupon);
    }
  }

  const convenienceFee = 29;
  const taxableAmount = Math.max(0, baseRental + helmetFare + convenienceFee - discount);
  const gstAmount = Math.round(taxableAmount * 0.18);
  const securityDeposit = Number(vehicle?.securityDeposit ?? 1500);
  const totalPayable = taxableAmount + gstAmount + securityDeposit;

  return {
    baseFare: baseRental,
    baseRental,
    helmetFare,
    convenienceFee,
    gstAmount,
    discount,
    securityDeposit,
    totalPayable,
    effectivePerHour: Number((baseRental / durationHours).toFixed(1)),
  };
}

export function calculateBookingSummary(input, hoursArg, helmetsArg, couponArg, couponsListArg) {
  const summary = calculateBookingPricing(input, hoursArg, helmetsArg, couponArg, couponsListArg);
  return {
    ...summary,
    subtotal: Math.max(0, summary.baseRental + summary.helmetFare - summary.discount),
  };
}

/**
 * Computes additional cost for extending an active ride by extendHours (PRD 5.2, RID-04).
 */
export function calculateExtensionPricing({ vehicle, currentDurationHours = 1, extendHours = 1 }) {
  const currHours = Math.max(1, Number(currentDurationHours) || 1);
  const addHours = Math.max(1, Number(extendHours) || 1);
  const newDurationHours = currHours + addHours;

  const beforeBase = calculateBaseRental(vehicle, currHours);
  const afterBase = calculateBaseRental(vehicle, newDurationHours);
  const extraBaseRental = Math.max(
    Math.round(Number(vehicle?.hourlyRate ?? 49) * 0.6),
    afterBase - beforeBase
  );
  const gstAmount = Math.round(extraBaseRental * 0.18);
  const totalExtensionPayable = extraBaseRental + gstAmount;

  return {
    extendHours: addHours,
    newDurationHours,
    extraBaseRental,
    gstAmount,
    totalExtensionPayable,
  };
}

/**
 * Calculates late return fee with configurable grace period (default 15 mins, PRD 5.2).
 * After grace period, late fees apply per hour or part-hour at a higher configurable rate.
 */
export function calculateLateReturnFee({
  vehicle,
  overdueMinutes = 0,
  graceMinutes,
  lateRatePerHour,
}) {
  const mins = Math.max(0, Math.round(Number(overdueMinutes) || 0));
  const grace = Math.max(
    0,
    Number(graceMinutes ?? vehicle?.gracePeriodMinutes ?? GRACE_PERIOD_MINUTES)
  );
  const normalHourly = Number(vehicle?.hourlyRate ?? vehicle?.pricePerHour ?? 49);
  const penaltyRate = Math.max(
    normalHourly,
    Number(lateRatePerHour ?? vehicle?.lateFeePerHour ?? Math.round(normalHourly * 1.5))
  );

  if (mins === 0) {
    return {
      overdueMinutes: 0,
      graceMinutes: grace,
      withinGracePeriod: false,
      billableLateMinutes: 0,
      lateHours: 0,
      lateRatePerHour: penaltyRate,
      lateFee: 0,
    };
  }

  if (mins <= grace) {
    return {
      overdueMinutes: mins,
      graceMinutes: grace,
      withinGracePeriod: true,
      billableLateMinutes: 0,
      lateHours: 0,
      lateRatePerHour: penaltyRate,
      lateFee: 0,
    };
  }

  const billableLateMinutes = mins - grace;
  const lateHours = Math.ceil(billableLateMinutes / 60);
  const lateFee = lateHours * penaltyRate;

  return {
    overdueMinutes: mins,
    graceMinutes: grace,
    withinGracePeriod: false,
    billableLateMinutes,
    lateHours,
    lateRatePerHour: penaltyRate,
    lateFee,
  };
}

/**
 * Calculates final ride bill including extensions, late fees, and refundable deposit settlement (RID-06, BR-09).
 */
export function calculateFinalRideBill(
  ride,
  { overdueMinutes, damageDeduction } = {}
) {
  const vehicle = ride?.vehicle || {};
  const depositHeld = Number(ride?.securityDeposit ?? vehicle.securityDeposit ?? 1500);
  const extensionCharges = Number(ride?.extensionCharges ?? 0);
  const originalRentalPaid = Math.max(0, Number(ride?.totalPaid ?? 0) - depositHeld - extensionCharges);

  const effectiveOverdueMinutes =
    overdueMinutes != null ? Number(overdueMinutes) : Number(ride?.overdueMinutes ?? 0);

  const lateBreakdown = calculateLateReturnFee({
    vehicle,
    overdueMinutes: effectiveOverdueMinutes,
  });

  const damageAmount = Math.max(
    0,
    Number(damageDeduction != null ? damageDeduction : ride?.damageDeduction ?? 0)
  );
  const totalExtraCharges = lateBreakdown.lateFee + damageAmount;
  const depositDeducted = Math.min(depositHeld, totalExtraCharges);
  const depositRefundable = Math.max(0, depositHeld - depositDeducted);
  const balanceDue = Math.max(0, totalExtraCharges - depositHeld);

  let depositStatus = "Refunded";
  if (depositDeducted > 0 && depositRefundable > 0) {
    depositStatus = "Partially Refunded";
  } else if (depositDeducted > 0 && depositRefundable === 0) {
    depositStatus = "Deducted";
  }

  return {
    originalRentalPaid,
    extensionCharges,
    lateBreakdown,
    lateFee: lateBreakdown.lateFee,
    damageDeduction: damageAmount,
    totalExtraCharges,
    depositHeld,
    depositDeducted,
    depositRefundable,
    balanceDue,
    depositStatus,
    finalTotalCharge: originalRentalPaid + extensionCharges + totalExtraCharges,
  };
}

export default calculateBookingPricing;
