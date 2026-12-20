const express = require("express");
const accessRequestController = require("../controllers/access-request-controller.js");

const router = express.Router();

router.post("/", accessRequestController.createAccessRequest);
router.get("/states/:countryCode", accessRequestController.getStatesForCountry);

module.exports = router;
