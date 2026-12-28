const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

const createToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });

const serializeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  drivingLicenseNumber: user.drivingLicenseNumber || "",
  emergencyContactName: user.emergencyContactName,
  emergencyContactPhone: user.emergencyContactPhone,
  role: user.role,
  kycStatus: user.isBlocked ? "blocked" : user.kycStatus,
  kycRejectionReason: user.kycRejectionReason || "",
  isBlocked: Boolean(user.isBlocked),
});

// 1. Register Customer or Admin
router.post("/register", async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      password,
      drivingLicenseNumber,
      emergencyContactName,
      emergencyContactPhone,
    } = req.body;
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

    if (
      ![name, normalizedEmail, phone, password].every(
        (value) => typeof value === "string" && value.trim()
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email, phone, and password are required",
      });
    }
    if (!normalizedEmail.includes("@") || password.trim().length < 4) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email and a password with at least 4 characters",
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ success: false, message: "Email already registered" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      password: hashedPassword,
      drivingLicenseNumber: drivingLicenseNumber || "",
      emergencyContactName: emergencyContactName || "",
      emergencyContactPhone: emergencyContactPhone || "",
      role: "customer",
    });

    res.status(201).json({
      success: true,
      message: "Account created successfully",
      token: createToken(user),
      user: serializeUser(user),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// 2. Login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (!normalizedEmail || typeof password !== "string" || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(400).json({ success: false, message: "Invalid email or password" });
    }

    if (user.isBlocked) {
      return res.status(403).json({ success: false, message: "Your account is blocked. Contact support." });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: "Invalid email or password" });
    }

    res.json({
      success: true,
      message: "Login successful",
      token: createToken(user),
      user: serializeUser(user),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.get("/me", protect, async (req, res) => {
  try {
    res.json({
      success: true,
      user: serializeUser(req.user),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.put("/kyc", protect, async (req, res) => {
  try {
    if (req.user.isBlocked) {
      return res.status(403).json({
        success: false,
        message: "Account is blocked. Please contact MotoRide support.",
      });
    }

    const {
      name,
      drivingLicenseNumber,
      drivingLicenceNo,
      emergencyContactName,
      emergencyContactPhone,
      emergencyOnly,
    } = req.body || {};

    const dlNumber = String(drivingLicenseNumber || drivingLicenceNo || "").trim();
    const isAlreadyVerified = req.user.kycStatus === "verified";

    if (!emergencyOnly && !dlNumber) {
      return res.status(400).json({
        success: false,
        message: "Driving Licence Number is required.",
      });
    }

    const updateFields = {};
    if (typeof name === "string" && name.trim()) {
      updateFields.name = name.trim();
    }
    if (typeof emergencyContactName === "string") {
      updateFields.emergencyContactName = emergencyContactName.trim();
    }
    if (typeof emergencyContactPhone === "string") {
      updateFields.emergencyContactPhone = emergencyContactPhone.trim();
    }

    if (!emergencyOnly && dlNumber) {
      updateFields.drivingLicenseNumber = dlNumber;
      if (!isAlreadyVerified || dlNumber !== (req.user.drivingLicenseNumber || "")) {
        updateFields.kycStatus = "pending";
        updateFields.kycRejectionReason = "";
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updateFields },
      { new: true, runValidators: true }
    ).select("-passwordHash");

    return res.json({
      success: true,
      message:
        updatedUser.kycStatus === "verified"
          ? "KYC details saved."
          : "KYC submitted for verification.",
      user: serializeUser(updatedUser),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;