`use strict`;
const express = require("express");
const router = express.Router();
const viewsController = require("../controllers/view-controller.js");
const dataController = require("../controllers/data-controller.js");
const authController = require("../controllers/auth-controller.js");

router.get("/", 
	dataController.getCachedClustersSummary,
	viewsController.renderLandingPage
);

router.get(["/docs", "/docs/", "/docs.html"], viewsController.renderDocsIndex);
router.get("/landing",
	dataController.getCachedClustersSummary,
	viewsController.renderLandingPage
	);

router.get(
	["/docs/feature-backlog", "/docs/feature-backlog.html"],
	viewsController.renderFeatureBacklog
);
router.get(
	["/docs/issue-backlog", "/docs/issue-backlog.html"],
	viewsController.renderIssueBacklog
);
router.get(["/docs/git", "/docs/git.html"], viewsController.renderGitCheatSheet);
router.get("/readme", viewsController.renderReadme);
router.get(["/docs/decisions", "/docs/decisions.html"], viewsController.renderDecisions);
router.get(
	[
		"/docs/diagrams/:diagramGroup(frontend|backend)",
		"/docs/diagrams/:diagramGroup(frontend|backend).html",
	],
	viewsController.renderDiagrams
);

router.get(
	[
		"/features",
		"/docs/features",
		"/feature-backlog",
		"/feature-backlog.html",
		"/featuers",
		"/feaures",
	],
	(_req, res) => res.redirect(301, "/docs/feature-backlog")
);
router.get(
	[
		"/issue-backlog",
		"/issue-backlog.html",
		"/issues-backlog",
		"/issues-backlog.html",
		"/issues",
		"/issues.html",
		"/docs/issues",
	],
	(_req, res) => res.redirect(301, "/docs/issue-backlog")
);
router.get(
	["/readme.html"],
	(_req, res) => res.redirect(301, "/readme")
);
router.get(
	["/decisions", "/docs/decisions", "/docs/decisions.html"],
	(_req, res) => res.redirect(301, "/docs/decisions")
);
router.get(
	["/diagrams", "/docs/diagrams", "/docs/diagrams.html"],
	(_req, res) => res.redirect(302, "/docs/diagrams/frontend.html")
);
	
	// affixes the currently logged-in user to res.locals
	router.use(authController.isLoggedIn);
	
	router.route("/dashboard")
	.get(
		authController.protectRoute,
		authController.restrictTo(`manager`, `admin`),
		dataController.getCachedClustersData,
		viewsController.renderAVGDashboard
	);

module.exports = router;