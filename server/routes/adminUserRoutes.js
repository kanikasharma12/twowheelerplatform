const express = require("express");
const mongoose = require("mongoose");
const User = require("../models/User");
const { protect, adminOnly } = require("../middleware/authMiddleware");

const router = express.Router();

const escapeRegex = (val) => String(val || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Admin: List all customers
router.get("/users", protect, adminOnly, async (req, res) => {
  try {
    const { kycStatus, search } = req.query;
    const filter = { role: "customer" };

    if (kycStatus && kycStatus !== "All") {
      const normalized = String(kycStatus).trim().toLowerCase();
      if (normalized === "blocked") {
        filter.isBlocked = true;
      } else {
        filter.kycStatus = normalized;
      }
    }

    if (search && search.trim()) {
      const q = escapeRegex(search.trim());
      filter.$or = [
        { name: { $regex: q, $options: "i" } },
        { email: { $regex: q, $options: "i" } },
        { phone: { $regex: q, $options: "i" } },
        { drivingLicenseNumber: { $regex: q, $options: "i" } },
      ];
    }

    const users = await User.find(filter).select("-password").sort({ createdAt: -1 });
    res.json({ success: true, count: users.length, users });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Approve or Reject KYC
router.patch("/users/:id/kyc", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }
    const { kycStatus, rejectionReason } = req.body;
    if (!["verified", "rejected", "pending"].includes(kycStatus)) {
      return res.status(400).json({ success: false, message: "Invalid KYC status" });
    }

    const existingUser = await User.findById(req.params.id).select("drivingLicenseNumber");
    if (!existingUser) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    if (kycStatus === "verified" && !String(existingUser.drivingLicenseNumber || "").trim()) {
      return res.status(400).json({
        success: false,
        message: "Cannot approve KYC while driving licence is pending or missing.",
      });
    }

    if (kycStatus === "rejected" && !String(rejectionReason || "").trim()) {
      return res.status(400).json({
        success: false,
        message: "Rejection reason is required when rejecting KYC.",
      });
    }

    const updateData = {
      kycStatus,
      kycRejectionReason: kycStatus === "rejected" ? String(rejectionReason).trim() : "",
    };

    const user = await User.findByIdAndUpdate(req.params.id, updateData, { new: true }).select(
      "-password"
    );

    res.json({ success: true, message: `KYC ${kycStatus}`, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admin: Block or Unblock User
router.patch("/users/:id/block", protect, adminOnly, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({ success: false, message: "Cannot block your own admin account" });
    }
    const { isBlocked } = req.body;
    if (typeof isBlocked !== "boolean") {
      return res.status(400).json({ success: false, message: "isBlocked must be a boolean" });
    }
    const target = await User.findById(req.params.id).select("role");
    if (!target) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    if (target.role === "admin" && isBlocked) {
      return res.status(400).json({ success: false, message: "Cannot block an admin account" });
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isBlocked },
      { new: true }
    ).select("-password");

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    res.json({
      success: true,
      message: user.isBlocked ? "User blocked" : "User unblocked",
      user,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;