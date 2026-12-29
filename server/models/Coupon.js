const mongoose = require("mongoose");

const DEFAULT_COUPONS = [
  {
    code: "NY2027",
    discountType: "flat",
    value: 100,
    maxDiscount: 100,
    minBookingValue: 0,
    validFrom: "",
    validUntil: "",
    usageCount: 0,
    active: true,
    description: "Flat Rs. 100 off New Year rides",
  },
  {
    code: "RIDE10",
    discountType: "percent",
    value: 10,
    maxDiscount: 500,
    minBookingValue: 0,
    validFrom: "",
    validUntil: "",
    usageCount: 0,
    active: true,
    description: "10% off rental + helmets",
  },
  {
    code: "FIRST50",
    discountType: "flat",
    value: 50,
    maxDiscount: 50,
    minBookingValue: 0,
    validFrom: "",
    validUntil: "",
    usageCount: 0,
    active: true,
    description: "Flat Rs. 50 off",
  },
];

const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    discountType: {
      type: String,
      enum: ["percent", "flat"],
      default: "percent",
    },
    value: {
      type: Number,
      required: true,
      min: 0.01,
    },
    maxDiscount: {
      type: Number,
      default: null,
      min: 0,
    },
    minBookingValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    validFrom: {
      type: String,
      default: "",
      trim: true,
    },
    validUntil: {
      type: String,
      default: "",
      trim: true,
    },
    usageCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    active: {
      type: Boolean,
      default: true,
    },
    description: {
      type: String,
      default: "Promotional offer",
      trim: true,
    },
  },
  { timestamps: true }
);

couponSchema.statics.ensureDefaultCoupons = async function ensureDefaultCoupons() {
  const count = await this.countDocuments();
  if (count === 0) {
    await this.insertMany(DEFAULT_COUPONS);
  }
};

const Coupon = mongoose.model("Coupon", couponSchema);
Coupon.DEFAULT_COUPONS = DEFAULT_COUPONS;

module.exports = Coupon;
