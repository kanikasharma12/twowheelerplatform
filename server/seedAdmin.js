require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");

async function seedAdmin() {
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error("Set MONGODB_URI (or MONGO_URI) in server/.env.");
  }

  const email = (process.env.ADMIN_EMAIL || "admin@motoride.in").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "Admin@123";
  const name = process.env.ADMIN_NAME || "MotoRide Admin";
  const phone = process.env.ADMIN_PHONE || "+91 98000 00001";

  await mongoose.connect(mongoUri);

  try {
    const existing = await User.findOne({ email });
    if (existing) {
      if (existing.role !== "admin") {
        existing.role = "admin";
        existing.kycStatus = "verified";
        await existing.save();
        console.log(`Updated existing user (${email}) to role="admin".`);
      } else {
        console.log(`Admin user (${email}) already exists. No changes made.`);
      }
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await User.create({
      name,
      email,
      phone,
      password: hashedPassword,
      role: "admin",
      kycStatus: "verified",
    });

    console.log(`Admin user created: ${email}`);
  } finally {
    await mongoose.disconnect();
  }
}

seedAdmin().catch((error) => {
  console.error("Failed to seed admin:", error.message);
  process.exitCode = 1;
});
