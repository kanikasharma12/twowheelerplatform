const mongoose = require("mongoose");

const ticketMessageSchema = new mongoose.Schema(
  {
    author: { type: String, default: "Admin", trim: true },
    role: { type: String, default: "admin", trim: true },
    text: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const supportTicketSchema = new mongoose.Schema(
  {
    rideId: { type: String, default: "GENERAL", trim: true },
    customerName: { type: String, default: "Customer", trim: true },
    category: { type: String, default: "General query", trim: true },
    subject: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["Open", "In Progress", "Resolved"],
      default: "Open",
    },
    priority: {
      type: String,
      enum: ["High", "Normal", "Low"],
      default: "Normal",
    },
    messages: { type: [ticketMessageSchema], default: [] },
    resolutionNote: { type: String, default: "", trim: true },
    refundAdjustment: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model("SupportTicket", supportTicketSchema);
