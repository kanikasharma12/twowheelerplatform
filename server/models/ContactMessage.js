const mongoose = require("mongoose");

const contactMessageSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["contact", "newsletter"],
      default: "contact",
    },
    name: {
      type: String,
      default: "",
      trim: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      default: "",
      trim: true,
    },
    inquiryType: {
      type: String,
      default: "Rentals",
      trim: true,
    },
    message: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("ContactMessage", contactMessageSchema);
