export const TOUR_PACKAGES = [
  {
    slug: "manali-trip",
    title: "Manali Trip",
    durationLabel: "3 Days / 2 Nights",
    durationPrice: "3 Days • ₹2,999",
    durationDays: 3,
    durationHours: 72,
    price: 2999,
    categoryKey: "Cruiser",
    route: "Chandigarh → Bilaspur → Mandi → Manali",
    distance: "~310 km each way",
    difficulty: "Moderate",
    bestSeason: "Mar – Jun, Sep – Nov",
    image:
      "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=900&q=80",
    summary:
      "Cruise through pine-lined Himalayan highways from Chandigarh to Manali with a pre-inspected cruiser or touring motorcycle.",
    highlights: [
      "Day 1: Chandigarh pickup, ride via Bilaspur & Sundernagar Lake to Mandi",
      "Day 2: Scenic Beas River valley ride into Manali, Solang Valley & Atal Tunnel loop",
      "Day 3: Morning local exploration and smooth return ride to Chandigarh hub",
    ],
    inclusions: [
      "1 ISI-certified helmet & bungee luggage cords",
      "Pre-ride mountain brake, tyre & chain inspection",
      "24/7 highway roadside assistance",
      "150 km/day base allowance (flexible extra km)",
    ],
  },
  {
    slug: "spiti-valley-tour",
    title: "Spiti Valley Tour",
    durationLabel: "5 Days / 4 Nights",
    durationPrice: "5 Days • ₹5,999",
    durationDays: 5,
    durationHours: 120,
    price: 5999,
    categoryKey: "Touring",
    route: "Chandigarh → Shimla → Narkanda → Tabo → Kaza",
    distance: "~430 km each way",
    difficulty: "Challenging",
    bestSeason: "May – Oct",
    image:
      "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80",
    summary:
      "Conquer high-altitude desert passes, ancient monasteries, and dramatic cliffside roads across the Spiti circuit.",
    highlights: [
      "Day 1: Chandigarh pickup and ride up to Narkanda apple orchards",
      "Day 2: Kinnaur valley gorges toward Chitkul / Kalpa",
      "Day 3: Enter Spiti via Nako Lake & Tabo Monastery",
      "Day 4: Kaza, Key Monastery, Kibber & Hikkim high-altitude loop",
      "Day 5: Return descent toward Chandigarh hub",
    ],
    inclusions: [
      "2 ISI-certified helmets & toolkit pouch",
      "High-altitude carb/FI & brake pad check before dispatch",
      "24/7 emergency breakdown & recovery support",
      "Route map & hub check-in guidance",
    ],
  },
  {
    slug: "leh-ladakh-ride",
    title: "Leh Ladakh Ride",
    durationLabel: "7 Days / 6 Nights",
    durationPrice: "7 Days • ₹8,999",
    durationDays: 7,
    durationHours: 168,
    price: 8999,
    categoryKey: "Touring",
    route: "Chandigarh → Manali → Jispa → Sarchu → Leh → Pangong",
    distance: "~1,020 km circuit",
    difficulty: "Expedition",
    bestSeason: "Jun – Sep",
    image:
      "https://commons.wikimedia.org/wiki/Special:FilePath/Ladakh_motorcycling.jpg?width=1100",
    summary:
      "The bucket-list Himalayan motorcycle expedition across Baralacha La, Tanglang La, Khardung La, and Pangong Tso.",
    highlights: [
      "Days 1–2: Chandigarh to Manali & Jispa via Atal Tunnel",
      "Day 3: Cross Baralacha La & Gata Loops into Leh plateau",
      "Day 4: Acclimatization & Sham Valley / Magnetic Hill ride",
      "Day 5: Khardung La pass to Nubra Valley dunes",
      "Days 6–7: Pangong Lake & return journey",
    ],
    inclusions: [
      "Expedition-prepped motorcycle with carrier mount",
      "ISI-certified helmet, puncture kit & spare lever pack",
      "24/7 MotoRide expedition support desk",
      "Flexible hub return & extension options",
    ],
  },
];

export function getTourPackageBySlug(slug) {
  return TOUR_PACKAGES.find((pkg) => pkg.slug === slug) || null;
}
