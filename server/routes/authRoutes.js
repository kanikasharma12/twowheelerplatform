const express = require("express");
const crypto = require("crypto");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { protect } = require("../middleware/authMiddleware");
const { createRateLimiter } = require("../middleware/rateLimitMiddleware");

const router = express.Router();
const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Too many authentication attempts. Please try again in a few minutes.",
});

const createToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });

const serializeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  avatar: user.avatar || "",
  drivingLicenseNumber: user.drivingLicenseNumber || "",
  dlFrontFile: user.dlFrontFile || "",
  dlBackFile: user.dlBackFile || "",
  dlFrontImage: user.dlFrontImage || "",
  dlBackImage: user.dlBackImage || "",
  kycMethod: user.kycMethod || "DigiLocker / Offline Mask",
  selfieMatched: Boolean(user.selfieMatched),
  kycSubmittedAt: user.kycSubmittedAt || null,
  emergencyContactName: user.emergencyContactName,
  emergencyContactPhone: user.emergencyContactPhone,
  role: user.role,
  kycStatus: user.isBlocked ? "blocked" : user.kycStatus,
  kycRejectionReason: user.kycRejectionReason || "",
  isBlocked: Boolean(user.isBlocked),
  wishlist: Array.isArray(user.wishlist) ? user.wishlist.map((id) => String(id)) : [],
});

// 1. Register Customer or Admin
router.post("/register", authRateLimiter, async (req, res) => {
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
    if (!normalizedEmail.includes("@") || password.trim().length < 6) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email and a password with at least 6 characters",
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
    if (error?.code === 11000) {
      return res.status(409).json({ success: false, message: "Email already registered" });
    }
    res.status(500).json({ success: false, message: error.message });
  }
});

// 2. Login
router.post("/login", authRateLimiter, async (req, res) => {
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

const extractPhoneDigits = (value) => String(value || "").replace(/\D/g, "").slice(-10);

const findUserForOtp = async ({ phone, email }) => {
  if (email && String(email).trim()) {
    return User.findOne({ email: String(email).trim().toLowerCase(), role: "customer" });
  }
  const digits = extractPhoneDigits(phone);
  if (digits.length === 10) {
    const escaped = digits.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return User.findOne({
      role: "customer",
      phone: { $regex: `${escaped}$` },
    });
  }
  return null;
};

// 2b. Send OTP for Customer Login
router.post("/send-otp", authRateLimiter, async (req, res) => {
  try {
    const { phone, email } = req.body || {};
    const digits = extractPhoneDigits(phone);
    if (!email && digits.length !== 10) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit mobile number.",
      });
    }

    const user = await findUserForOtp({ phone, email });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "No customer account found for this mobile number. Please sign up first.",
      });
    }
    if (user.isBlocked) {
      return res.status(403).json({
        success: false,
        message: "Account is blocked. Please contact MotoRide support.",
      });
    }

    if (user.otpExpiresAt && user.otpExpiresAt.getTime() > Date.now()) {
      const lastSentAt = user.otpExpiresAt.getTime() - 10 * 60 * 1000;
      const elapsedMs = Date.now() - lastSentAt;
      if (elapsedMs < 60 * 1000) {
        const waitSec = Math.max(1, Math.ceil((60 * 1000 - elapsedMs) / 1000));
        return res.status(429).json({
          success: false,
          message: `Please wait ${waitSec}s before requesting another OTP.`,
        });
      }
    } else {
      user.otpAttempts = 0;
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    user.otpCodeHash = crypto.createHash("sha256").update(otp).digest("hex");
    user.otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    console.log(`[MotoRide OTP] ${user.phone || user.email} -> ${otp} (valid 10m)`);

    const includeDevOtp =
      process.env.NODE_ENV === "development" || process.env.ALLOW_DEV_TOKENS === "true";
    return res.json({
      success: true,
      message: "OTP sent to your registered mobile number.",
      ...(includeDevOtp ? { devOtp: otp } : {}),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// 2c. Verify OTP & Issue JWT Session
router.post("/verify-otp", authRateLimiter, async (req, res) => {
  try {
    const { phone, email, otp } = req.body || {};
    const cleanOtp = String(otp || "").trim();
    const digits = extractPhoneDigits(phone);

    if ((!email && digits.length !== 10) || !/^\d{4,6}$/.test(cleanOtp)) {
      return res.status(400).json({
        success: false,
        message: "Valid mobile number and 6-digit OTP are required.",
      });
    }

    const user = await findUserForOtp({ phone, email });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "No customer account found for this mobile number.",
      });
    }
    if (user.isBlocked) {
      return res.status(403).json({
        success: false,
        message: "Account is blocked. Please contact MotoRide support.",
      });
    }
    if (!user.otpCodeHash || !user.otpExpiresAt || user.otpExpiresAt <= new Date()) {
      return res.status(400).json({
        success: false,
        message: "OTP has expired or was not requested. Please request a new OTP.",
      });
    }
    if (Number(user.otpAttempts || 0) >= 5) {
      return res.status(429).json({
        success: false,
        message: "Too many failed OTP attempts. Please request a new OTP.",
      });
    }

    const candidateHash = crypto.createHash("sha256").update(cleanOtp).digest("hex");
    const expectedBuf = Buffer.from(user.otpCodeHash, "hex");
    const candidateBuf = Buffer.from(candidateHash, "hex");
    const isMatch =
      expectedBuf.length === candidateBuf.length &&
      crypto.timingSafeEqual(expectedBuf, candidateBuf);

    if (!isMatch) {
      user.otpAttempts = Number(user.otpAttempts || 0) + 1;
      await user.save();
      return res.status(401).json({
        success: false,
        message: "Invalid OTP. Please check and try again.",
      });
    }

    user.otpCodeHash = "";
    user.otpExpiresAt = null;
    user.otpAttempts = 0;
    await user.save();

    return res.json({
      success: true,
      message: "OTP login successful",
      token: createToken(user),
      user: serializeUser(user),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// 2d. Forgot Password — Generate Reset Token
router.post("/forgot-password", authRateLimiter, async (req, res) => {
  try {
    const normalizedEmail =
      typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";

    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    const user = await User.findOne({ email: normalizedEmail });
    let devResetToken;

    if (user && !user.isBlocked) {
      const resetToken = crypto.randomBytes(16).toString("hex");
      user.passwordResetTokenHash = crypto
        .createHash("sha256")
        .update(resetToken)
        .digest("hex");
      user.passwordResetExpiresAt = new Date(Date.now() + 20 * 60 * 1000);
      await user.save();

      console.log(
        `[MotoRide Password Reset] ${user.email} -> Token: ${resetToken} (valid 20m)`
      );
      if (process.env.NODE_ENV === "development" || process.env.ALLOW_DEV_TOKENS === "true") {
        devResetToken = resetToken;
      }
    }

    return res.json({
      success: true,
      message:
        "If an account exists for that email, a password reset token has been generated.",
      ...(devResetToken ? { devResetToken } : {}),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// 2e. Reset Password — Verify Token & Update Password
router.post("/reset-password", authRateLimiter, async (req, res) => {
  try {
    const rawToken = typeof req.body?.token === "string" ? req.body.token.trim() : "";
    const newPassword = typeof req.body?.password === "string" ? req.body.password : "";
    const confirmPassword =
      typeof req.body?.confirmPassword === "string" ? req.body.confirmPassword : "";

    if (!rawToken) {
      return res.status(400).json({
        success: false,
        message: "Password reset token is required.",
      });
    }
    if (newPassword.trim().length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters.",
      });
    }
    if (confirmPassword && newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Passwords do not match.",
      });
    }

    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired password reset token. Please request a new one.",
      });
    }
    if (user.isBlocked) {
      return res.status(403).json({
        success: false,
        message: "Account is blocked. Please contact MotoRide support.",
      });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.passwordResetTokenHash = "";
    user.passwordResetExpiresAt = null;
    user.otpCodeHash = "";
    user.otpExpiresAt = null;
    user.otpAttempts = 0;
    await user.save();

    return res.json({
      success: true,
      message: "Password reset successful. Please sign in with your new password.",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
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
      dlFrontFile,
      dlBackFile,
      dlFrontImage,
      dlBackImage,
      kycMethod,
      selfieMatched,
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

    const MAX_IMAGE_DATA_LEN = 3 * 1024 * 1024;
    if (
      (dlFrontImage && (typeof dlFrontImage !== "string" || !dlFrontImage.startsWith("data:image/") || dlFrontImage.length > MAX_IMAGE_DATA_LEN)) ||
      (dlBackImage && (typeof dlBackImage !== "string" || !dlBackImage.startsWith("data:image/") || dlBackImage.length > MAX_IMAGE_DATA_LEN))
    ) {
      return res.status(400).json({
        success: false,
        message: "Uploaded DL images must be valid image files under 2 MB.",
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
      if (typeof dlFrontFile === "string") updateFields.dlFrontFile = dlFrontFile.trim();
      if (typeof dlBackFile === "string") updateFields.dlBackFile = dlBackFile.trim();
      if (typeof dlFrontImage === "string" && dlFrontImage) updateFields.dlFrontImage = dlFrontImage;
      if (typeof dlBackImage === "string" && dlBackImage) updateFields.dlBackImage = dlBackImage;
      if (typeof kycMethod === "string" && kycMethod.trim()) updateFields.kycMethod = kycMethod.trim();
      if (typeof selfieMatched === "boolean") updateFields.selfieMatched = selfieMatched;
      updateFields.kycSubmittedAt = new Date();

      const dlChanged = dlNumber !== (req.user.drivingLicenseNumber || "");
      const imagesReuploaded = Boolean(dlFrontImage || dlBackImage);
      if (!isAlreadyVerified || dlChanged || imagesReuploaded) {
        updateFields.kycStatus = "pending";
        updateFields.kycRejectionReason = "";
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updateFields },
      { new: true, runValidators: true }
    ).select("-password");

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

router.get("/wishlist", protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("wishlist");
    const wishlist = Array.isArray(user?.wishlist)
      ? user.wishlist.map((id) => String(id))
      : [];
    return res.json({ success: true, wishlist });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

router.patch("/wishlist/:vehicleId", protect, async (req, res) => {
  try {
    const { vehicleId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(vehicleId)) {
      return res.status(400).json({ success: false, message: "Invalid vehicle ID" });
    }
    const user = await User.findById(req.user._id).select("wishlist");
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    const current = Array.isArray(user.wishlist) ? user.wishlist.map((id) => String(id)) : [];
    const exists = current.includes(String(vehicleId));
    user.wishlist = exists
      ? current.filter((id) => id !== String(vehicleId))
      : [...current, String(vehicleId)];
    await user.save();
    return res.json({
      success: true,
      saved: !exists,
      wishlist: user.wishlist.map((id) => String(id)),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;