// // Server-side helpers used to present connection messages and read environment configuration.
// const chalk = require("./utils/chalk-messages.js");
// const mongoose = require("mongoose");
// const appConfig = require("./config/config.js");

// /**
//  * Connect the application to the configured MongoDB Atlas database.
//  *
//  * The connection string is stored in the application configuration with a
//  * `<PASSWORD>` placeholder. This function replaces that placeholder with the
//  * database password loaded from the environment before Mongoose connects.
//  *
//  * Connection and configuration errors are logged and terminate the process
//  * because the application cannot operate without its database.
//  *
//  * @async
//  * @function DB_CONNECT
//  * @returns {Promise<void>} Resolves after Mongoose connection setup is initiated.
//  */
// async function DB_CONNECT() {
// 	try {
// 		// Display the attempted connection stage using the application's logger theme.
// 		console.log(chalk.working("Connecting to the remote MongoDB Atlas DB..."));

// 		// Credentials and connection details should remain in environment configuration.
// 		// The URL is kept as a template so the real password is not stored in source code.
// 		console.log(appConfig.databasePassword);
// 		console.log(appConfig.databaseURL);

// 		// Insert the password into the MongoDB Atlas URL at runtime.
// 		const database = appConfig.databaseURL.replace(
// 			`<PASSWORD>`,
// 			appConfig.databasePassword
// 		);

// 		// Start the asynchronous Mongoose connection.
// 		mongoose
// 			.connect(database, {
// 				// These options handle MongoDB driver compatibility and connection behavior.
// 				// useNewUrlParser, useCreateIndex, and useFindAndModify are deprecated in
// 				// modern Mongoose/MongoDB driver versions and are therefore not enabled.
// 				// useUnifiedTopology: true,
// 			})
// 			.then((_connectionObject) => {
// 				// The returned connection object is intentionally not logged because it
// 				// can expose database metadata and credentials.
// 				console.log(
// 					chalk.connected("YOU CONNECTED TO THE ATLAS DATABASE SUCCESSFULLY ")
// 				);
// 			})
// 			.catch((_err) => {
// 				// A connection failure is fatal for this server process.
// 				console.log(
// 					chalk.fail(
// 						"ERROR CONNECTING TO THE REMOTE DATABASE. CHECK YOUR INTERNET CONNECTION. "
// 					)
// 				);
// 				console.log(chalk.fail(`${_err.message}`));

// 				// Stop the server rather than leaving it running without a database.
// 				process.exit();
// 			});
// 	} catch (dbConnectErr) {
// 		// Catch synchronous configuration or URL construction errors.
// 		console.log(chalk.fail(`dbConnectErr: ${dbConnectErr.message}`));
// 		process.exit();
// 	}
// }

// // Export the function for use as the application's database-startup routine.
// module.exports = DB_CONNECT;


// Server-side helpers used to present connection messages and read environment configuration.
const chalk = require("./utils/chalk-messages.js");
const mongoose = require("mongoose");
const appConfig = require("./config/config.js");

/**
 * Connect the application to the configured MongoDB Atlas database.
 *
 * The connection string is stored in the application configuration with a
 * `<PASSWORD>` placeholder. This function replaces that placeholder with the
 * database password loaded from the environment before Mongoose connects.
 *
 * Connection and configuration errors are logged and terminate the process
 * because the application cannot operate without its database.
 *
 * @async
 * @function DB_CONNECT
 * @returns {Promise<void>} Resolves after the database connection succeeds.
 */
async function DB_CONNECT() {
	try {
		// Display the attempted connection stage using the application's logger theme.
		console.log(chalk.working("Connecting to the remote MongoDB Atlas DB..."));

		if (!appConfig.databaseURL) {
			throw new Error("databaseURL is missing from the application configuration.");
		}

		if (!appConfig.databasePassword) {
			throw new Error("databasePassword is missing from the application configuration.");
		}

		// Insert the password into the MongoDB Atlas URL at runtime.
		// Never log this value or the completed connection string.
		const database = appConfig.databaseURL.replace(
			`<PASSWORD>`,
			encodeURIComponent(appConfig.databasePassword)
		);

		// Mongoose 9 uses the current MongoDB Node.js driver behavior by default.
		// Legacy options such as useUnifiedTopology are no longer supported.
		await mongoose.connect(database);

		console.log(
			chalk.connected("YOU CONNECTED TO THE ATLAS DATABASE SUCCESSFULLY ")
		);
	} catch (dbConnectErr) {
		// Connection/configuration errors are fatal because the server needs MongoDB.
		console.log(
			chalk.fail(
				"ERROR CONNECTING TO THE REMOTE DATABASE. CHECK YOUR CONNECTION AND CONFIGURATION. "
			)
		);
		console.log(chalk.fail(`${dbConnectErr.message}`));
		process.exit(1);
	}
}

// Export the function for use as the application's database-startup routine.
module.exports = DB_CONNECT;
