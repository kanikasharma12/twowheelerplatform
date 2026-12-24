const express = require("express");
const User = require("../models/User");
const { protect, adminOnly } = require("../middleware/authMiddleware");

const router = express.Router();

// Admin: List all customers
router.get("/users", protect, adminOnly, async (req, res) => {
  try {
    const { kycStatus, search } = req.query;
    const filter = { role: "customer" };

    if (kycStatus && kycStatus !== "All") {
      filter.kycStatus = kycStatus.toLowerCase();
    }

    if (search && search.trim()) {
      const q = search.trim();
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

    const updateData = {
      kycStatus,
      kycRejectionReason: kycStatus === "rejected" ? rejectionReason || "Documents unclear" : "",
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
    const { isBlocked } = req.body;
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isBlocked: Boolean(isBlocked) },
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