const express = require("express");
const ContactMessage = require("../models/ContactMessage");

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const phone = String(req.body?.phone || "").trim();
    const inquiryType = String(req.body?.inquiryType || "Rentals").trim();
    const message = String(req.body?.message || "").trim();

    if (!name || !email || !email.includes("@") || !message) {
      return res.status(400).json({
        success: false,
        message: "Please enter your name, a valid email address, and your message.",
      });
    }

    const saved = await ContactMessage.create({
      type: "contact",
      name,
      email,
      phone,
      inquiryType,
      message,
    });

    return res.status(201).json({
      success: true,
      message: "Thank you! Your message has been sent — our MotoRide support team will reply shortly.",
      inquiryId: saved._id,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.post("/newsletter", async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email || !email.includes("@")) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    const existing = await ContactMessage.findOne({ type: "newsletter", email });
    if (existing) {
      return res.json({
        success: true,
        message: "You're already subscribed to MotoRide updates!",
      });
    }

    await ContactMessage.create({
      type: "newsletter",
      email,
      message: "Newsletter subscription",
    });

    return res.status(201).json({
      success: true,
      message: "Subscribed! We'll send bike & trip updates soon.",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
