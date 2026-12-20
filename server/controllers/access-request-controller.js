const validator = require("validator");
const APP_CONFIG = require("../config/config.js");
const sendEmail = require("../services/email.js");
const ServerError = require("../utils/app-error.js");
const countryRegionData = require("country-region-data");

exports.createAccessRequest = async (req, res, next) => {
	const { name, email, organization, country, state, request } = req.body || {};
	const trimmedName = typeof name === "string" ? name.trim() : "";
	const trimmedEmail = typeof email === "string" ? email.trim() : "";
	const trimmedOrganization = typeof organization === "string" ? organization.trim() : "";
	const countryCode = typeof country === "string" ? country.trim().toUpperCase() : "";
	const trimmedState = typeof state === "string" ? state.trim() : "";
	const trimmedRequest = typeof request === "string" ? request.trim() : "";

	if (!trimmedName || trimmedName.length > 100) {
		return next(new ServerError("Please enter a name of 1 to 100 characters.", 400, "createAccessRequest"));
	}

	if (!validator.isEmail(trimmedEmail) || trimmedEmail.length > 254) {
		return next(new ServerError("Please enter a valid email address.", 400, "createAccessRequest"));
	}

	if (trimmedOrganization.length > 100) {
		return next(new ServerError("Organization must be 100 characters or fewer.", 400, "createAccessRequest"));
	}

	const selectedCountry = countryRegionData.countryTuples.find((item) => item[1] === countryCode);
	if (!selectedCountry) {
		return next(new ServerError("Please select a valid country.", 400, "createAccessRequest"));
	}

	const countryRegions = countryRegionData[countryCode][2];
	const selectedState = countryRegions.find((region) => region[0] === trimmedState);
	if (!selectedState && !(countryRegions.length === 0 && trimmedState === "Not listed")) {
		return next(new ServerError("Please select a valid state or province for the selected country.", 400, "createAccessRequest"));
	}

	if (!trimmedRequest || trimmedRequest.length > 1000) {
		return next(new ServerError("Please enter a request of 1 to 1,000 characters.", 400, "createAccessRequest"));
	}

	if (!APP_CONFIG.emails.accessRequestRecipient) {
		return next(new ServerError("Access requests are not configured. Please contact the team directly.", 503, "createAccessRequest"));
	}

	try {
		await sendEmail({
			emailAddr: APP_CONFIG.emails.accessRequestRecipient,
			emailSubject: "New dashboard access request",
			emailText: [
				"A user requested credentials for the AVG Dashboard.",
				"",
				`Name: ${trimmedName}`,
				`Email: ${trimmedEmail}`,
				`Organization: ${trimmedOrganization || "Not provided"}`,
				`Country: ${selectedCountry[0]}`,
				`State / Province: ${selectedState ? selectedState[0] : "Not listed"}`,
				"",
				"Request:",
				trimmedRequest,
			].join("\n"),
		});
	} catch (emailError) {
		console.error(`Access request email failed: ${emailError.message}`);
		return next(new ServerError("We could not send your request right now. Please try again later.", 500, "createAccessRequest"));
	}

	return res.status(200).json({
		status: "success",
		message: "Your request has been sent to the team.",
	});
};

exports.getStatesForCountry = (req, res, next) => {
	const countryCode = typeof req.params.countryCode === "string"
		? req.params.countryCode.trim().toUpperCase()
		: "";
	const country = countryRegionData.countryTuples.find((item) => item[1] === countryCode);

	if (!country) {
		return next(new ServerError("Please select a valid country.", 404, "getStatesForCountry"));
	}

	return res.status(200).json({
		status: "success",
		data: countryRegionData[countryCode][2].map((region) => region[0]).sort((a, b) => a.localeCompare(b)),
	});
};
