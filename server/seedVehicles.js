require("dotenv").config();
const mongoose = require("mongoose");
const Vehicle = require("./models/Vehicle");

const SAMPLE_VEHICLES = [
  {
    name: "Honda Activa 6G",
    brand: "Honda",
    registrationNumber: "CH01MR0101",
    category: "Scooter",
    fuelType: "Petrol",
    transmission: "Automatic",
    hub: "Sector 17 Plaza Hub",
    pricing: { slot3h: 129, hourly: 49, daily: 499, securityDeposit: 1000, lateFeePerHour: 75 },
    images: ["https://commons.wikimedia.org/wiki/Special:FilePath/OLA_S1_Pro_Gen_1_Electric_Scooter.jpg?width=800"],
    status: "available",
  },
  {
    name: "TVS Jupiter 125",
    brand: "TVS",
    registrationNumber: "CH01MR0102",
    category: "Scooter",
    fuelType: "Petrol",
    transmission: "Automatic",
    hub: "IT Park Express Stand",
    pricing: { slot3h: 159, hourly: 59, daily: 549, securityDeposit: 1000, lateFeePerHour: 80 },
    images: ["https://commons.wikimedia.org/wiki/Special:FilePath/Vespa_elettrica.jpg?width=800"],
    status: "available",
  },
  {
    name: "Ather 450X",
    brand: "Ather",
    registrationNumber: "CH01MR0105",
    category: "Electric",
    fuelType: "Electric",
    transmission: "Automatic",
    hub: "Elante Mall Mobility Hub",
    pricing: { slot3h: 219, hourly: 79, daily: 699, securityDeposit: 1500, lateFeePerHour: 90 },
    images: ["https://commons.wikimedia.org/wiki/Special:FilePath/OLA_S1_Pro_Gen_1_Electric_Scooter.jpg?width=800"],
    status: "available",
  },
  {
    name: "Bajaj Pulsar 220F",
    brand: "Bajaj",
    registrationNumber: "CH01MR0110",
    category: "Commuter",
    fuelType: "Petrol",
    transmission: "Manual",
    hub: "IT Park Express Stand",
    pricing: { slot3h: 249, hourly: 89, daily: 749, securityDeposit: 1800, lateFeePerHour: 140 },
    images: ["https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=900&q=80"],
    status: "available",
  },
  {
    name: "Royal Enfield Classic 350",
    brand: "Royal Enfield",
    registrationNumber: "CH01MR0108",
    category: "Cruiser",
    fuelType: "Petrol",
    transmission: "Manual",
    hub: "Railway Station Pickup Point",
    pricing: { slot3h: 279, hourly: 99, daily: 799, securityDeposit: 2000, lateFeePerHour: 150 },
    images: ["https://images.unsplash.com/photo-1558981359-219d6364c9c8?auto=format&fit=crop&w=900&q=80"],
    status: "maintenance",
  },
  {
    name: "Yamaha R15 V4",
    brand: "Yamaha",
    registrationNumber: "CH01MR0109",
    category: "Sports",
    fuelType: "Petrol",
    transmission: "Manual",
    hub: "Elante Mall Mobility Hub",
    pricing: { slot3h: 299, hourly: 115, daily: 899, securityDeposit: 2200, lateFeePerHour: 160 },
    images: ["https://images.unsplash.com/photo-1558980394-4c7c9299fe96?auto=format&fit=crop&w=900&q=80"],
    status: "available",
  },
  {
    name: "KTM Duke 390",
    brand: "KTM",
    registrationNumber: "CH01MR0107",
    category: "Sports",
    fuelType: "Petrol",
    transmission: "Manual",
    hub: "Sector 17 Plaza Hub",
    pricing: { slot3h: 329, hourly: 129, daily: 999, securityDeposit: 2500, lateFeePerHour: 180 },
    images: ["https://images.unsplash.com/photo-1558980664-10e7170b5df9?auto=format&fit=crop&w=900&q=80"],
    status: "available",
  },
  {
    name: "Royal Enfield Himalayan 450",
    brand: "Royal Enfield",
    registrationNumber: "CH01MR0111",
    category: "Touring",
    fuelType: "Petrol",
    transmission: "Manual",
    hub: "Sector 17 Plaza Hub",
    pricing: { slot3h: 399, hourly: 169, daily: 1299, securityDeposit: 3000, lateFeePerHour: 200 },
    images: ["https://commons.wikimedia.org/wiki/Special:FilePath/Ladakh_motorcycling.jpg?width=1000"],
    status: "available",
  },
].map((vehicle) => ({
  ...vehicle,
  documents: {
    rcNumber: vehicle.registrationNumber,
    insuranceExpiry: new Date("2027-12-31T00:00:00.000Z"),
    pucExpiry: new Date("2027-06-30T00:00:00.000Z"),
  },
}));

async function seedVehiclesIfEmpty() {
  await Vehicle.init();
  const existingCount = await Vehicle.countDocuments();
  if (existingCount > 0) {
    console.log(`Vehicle collection already has ${existingCount} records; no changes made.`);
    return { seededCount: 0, existingCount };
  }

  try {
    const inserted = await Vehicle.insertMany(SAMPLE_VEHICLES);
    console.log(`Seeded ${inserted.length} sample vehicles with MongoDB IDs.`);
    return { seededCount: inserted.length, existingCount: 0 };
  } catch (error) {
    if (error.code === 11000) {
      const currentCount = await Vehicle.countDocuments();
      if (currentCount > 0) {
        console.log(`Vehicle collection was seeded by another process; found ${currentCount} records.`);
        return { seededCount: 0, existingCount: currentCount };
      }
    }
    throw error;
  }
}

async function runSeedCommand() {
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error("Set MONGODB_URI (or MONGO_URI) in server/.env before seeding.");
  }

  await mongoose.connect(mongoUri);
  try {
    await seedVehiclesIfEmpty();
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  runSeedCommand().catch((error) => {
    console.error("Could not seed sample vehicles:", error.message);
    process.exitCode = 1;
  });
}

module.exports = { seedVehiclesIfEmpty };
