const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema(
  {
    actorRole: { type: String, default: "admin", trim: true },
    action: { type: String, required: true, trim: true },
    targetId: { type: String, default: "", trim: true },
    details: { type: String, default: "", trim: true },
    category: { type: String, default: "System", trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("AuditLog", auditLogSchema);
