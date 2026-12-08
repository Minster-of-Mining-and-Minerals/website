const express = require("express");
const router = express.Router();
const { getDashboardOverview } = require("../../controllers/system/dashboardOverviewController");
const { authenticateToken, checkPermission } = require("../../middlewares/authMiddleware");

// Everything the dashboard page shows, for ?range=7|30|90 days
router.get(
  "/overview",
  authenticateToken,
  checkPermission("dashboard", "view"),
  getDashboardOverview
);

module.exports = router;
