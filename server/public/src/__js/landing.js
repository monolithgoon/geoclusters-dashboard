`use strict`;
import { login, logout } from "./auth/login-controller.js";

/** DOM ELEMENTS */
// const mapBox = document.getElementById("map");
const loginForm = document.querySelector(".form--login");
// const logoutBtn = document.querySelector(".nav__el--logout");
// const userDataForm = document.querySelector(".form-user-data");
// const userPasswordForm = document.querySelector(".form-user-password");
// const inputs = loginForm.querySelectorAll("input[type='text']");
const inputs = loginForm.querySelectorAll("input[type='password']");
const passwordInput = inputs[inputs.length - 1];
const loginEmailInput = document.getElementById("login_email_input");
const loginPasswordInput = document.getElementById("login_password_input");
const togglePasswordVisibilityBtn = document.getElementById("toggle_password_visibility_btn");
const loginNextBtn = document.getElementById("login_next_btn");
const loginBackBtn = document.getElementById("login_back_btn");
const loginSubmitBtn = document.getElementById("login_submit_btn");
const loginSubmitBtnTxt = document.getElementById("login_submit_btn_txt");
const appActivityIndEl = document.querySelector(`.app-activity-indicator`);
const accessRequestCard = document.getElementById("access-request-card");
const accessRequestForm = document.getElementById("access_request_form");
const accessRequestCountrySelect = document.getElementById("access_request_country");
const accessRequestStateSelect = document.getElementById("access_request_state");
const accessRequestStatus = document.getElementById("access_request_status");
const accessRequestSubmitBtn = document.getElementById("access_request_submit_btn");
const forgotPasswordCard = document.getElementById("forgot-password-card");
const forgotPasswordForm = document.getElementById("forgot_password_form");
const forgotPasswordStatus = document.getElementById("forgot_password_status");
const forgotPasswordSubmitBtn = document.getElementById("forgot_password_submit_btn");
let accessRequestStatesRequestId = 0;

// REMOVE
// // VALUES
// if (mapBox) {
// 	const locations = JSON.parse(
// 		document.getElementById("map").dataset.locations
// 	);
// 	console.log({locations})
// 	displayMap(locations);
// };

/** HANDLERS */

// A helper function to show/hide an element
const toggleDisplay = (element, isShown) => {
  document.getElementById(element).style.display = isShown ? 'block' : 'none';
};

// Event listener callback for login `next` button click 
const handleLoginNextBtnClick = (e) => {
  e.preventDefault();
  toggleDisplay("account_question", false);
  toggleDisplay("password_question", true);
  toggleDisplay("email_form_group", false);
  e.target.style.display = "none";
  toggleDisplay("password_form_group", true);
  document.getElementById("login_password_input").focus();
  toggleDisplay("login_back_btn", true);
  toggleDisplay("login_submit_btn", true);
};

// Event listener callback for login `back` button click
const handleLoginBackBtnClick = (e) => {
  e.preventDefault();
  toggleDisplay("account_question", true);
  toggleDisplay("password_question", false);
  toggleDisplay("email_form_group", true);
  e.target.style.display = "none";
  toggleDisplay("password_form_group", false);
  loginNextBtn.disabled = false;
  toggleDisplay("login_next_btn", true);
  toggleDisplay("login_submit_btn", false);
};

const handlePasswordVisibilityToggle = () => {
  const isPasswordVisible = loginPasswordInput.type === "text";
  loginPasswordInput.type = isPasswordVisible ? "password" : "text";
  togglePasswordVisibilityBtn.textContent = isPasswordVisible ? "Show" : "Hide";
  togglePasswordVisibilityBtn.setAttribute("aria-label", `${isPasswordVisible ? "Show" : "Hide"} password`);
  togglePasswordVisibilityBtn.setAttribute("aria-pressed", String(!isPasswordVisible));
};

// Re-style some form elements while awaiting auth.
const awaitAuthentication = () => {

	// Disable password input field
	loginPasswordInput.disabled = true;
	
	// Remove the text inside the login submit button
	loginSubmitBtnTxt.innerText = ``;

	// Remove the background color of the login submit button
	loginSubmitBtn.style.backgroundColor = `transparent`;

	// Remove the border of the login submit button
	loginSubmitBtn.style.border = `none`;

	// Add the classes to show the spinner activity indicator
	appActivityIndEl.classList.add(`spinner-border`, `text-dark`, `spinner-border-sm`);
};

// Handle form submission
const handleFormSubmit = async (evt) => {

	evt.preventDefault();

	const email = document.getElementById("login_email_input").value;
	const password = document.getElementById("login_password_input").value;

	// DISABLE THE SUBMIT BUTTON BY DEFAULT
	loginSubmitBtn.disabled = true;

	if (!(await login(email, password))) {
		// LOGIN FAIL
		loginPasswordInput.disabled = false; // re-enable the password input
		loginPasswordInput.focus();
		loginPasswordInput.value = ``; // vacate the password input
		loginSubmitBtn.style.backgroundColor = `#0d6efd`;
		loginSubmitBtn.style.color = `#fff`;
		loginSubmitBtn.style.border = `1px solid #0d6efd`;
		loginSubmitBtnTxt.innerText = `Submit`;
		appActivityIndEl.classList.remove(`spinner-border`, `text-dark`, `spinner-border-sm`);
	} else {
		// LOGIN SUCCESS
		loginSubmitBtn.disabled = true;
		loginSubmitBtn.style.backgroundColor = `lightgrey`;
		loginSubmitBtn.style.color = `#333`;
		loginSubmitBtn.style.border = `1px solid lightgrey`;
		loginSubmitBtnTxt.innerText = `Please Wait`;
		appActivityIndEl.classList.remove(`spinner-border`, `text-dark`, `spinner-border-sm`);
	}
};

// Handle enter key on last form input
const handlePasswordInputEnter = (evt) => {
	if (evt.keyCode === 13) {
		evt.preventDefault();
		const form = evt.target.form;
		awaitAuthentication();
		handleFormSubmit(evt);
	}
};

/* USER AUTH. EVENT(S) DELEGATION */

// 1. USER LOGIN => EMAIL + PASSWORD SUBMIT
if (loginNextBtn) loginNextBtn.addEventListener('click', handleLoginNextBtnClick);
if (loginBackBtn) loginBackBtn.addEventListener('click', handleLoginBackBtnClick);
if (togglePasswordVisibilityBtn) togglePasswordVisibilityBtn.addEventListener("click", handlePasswordVisibilityToggle);
if (loginSubmitBtn) loginSubmitBtn.addEventListener("click", awaitAuthentication);
if (loginForm) loginForm.addEventListener("submit", handleFormSubmit);
if (loginPasswordInput) loginPasswordInput.addEventListener("keydown", handlePasswordInputEnter);

const landingDrawerTriggers = Array.from(document.querySelectorAll(".landing-drawer-trigger"));
const landingDrawers = Array.from(document.querySelectorAll(".landing-drawer"));
let activeLandingDrawerTrigger = null;

const closeLandingDrawer = () => {
  landingDrawers.forEach((drawer) => {
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    drawer.inert = true;
  });
  landingDrawerTriggers.forEach((trigger) => trigger.setAttribute("aria-expanded", "false"));

  if (activeLandingDrawerTrigger) activeLandingDrawerTrigger.focus();
  activeLandingDrawerTrigger = null;
};

const openLandingDrawer = (drawer, trigger) => {
  landingDrawers.forEach((openDrawer) => {
    const isOpen = openDrawer === drawer;
    openDrawer.classList.toggle("is-open", isOpen);
    openDrawer.setAttribute("aria-hidden", String(!isOpen));
    openDrawer.inert = !isOpen;
  });
  landingDrawerTriggers.forEach((drawerTrigger) => {
    drawerTrigger.setAttribute("aria-expanded", String(drawerTrigger.getAttribute("aria-controls") === drawer.id));
  });
  if (!trigger.closest(".landing-drawer") || !activeLandingDrawerTrigger) {
    activeLandingDrawerTrigger = trigger;
  }
  const focusTarget = drawer.querySelector("[data-drawer-autofocus], [data-drawer-close]");
  if (focusTarget) focusTarget.focus();
};

landingDrawerTriggers.forEach((trigger) => {
  trigger.addEventListener("click", (evt) => {
    evt.preventDefault();
    const drawer = document.getElementById(trigger.getAttribute("aria-controls"));
    if (!drawer) return;

    if (drawer.classList.contains("is-open")) {
      closeLandingDrawer();
      return;
    }

    openLandingDrawer(drawer, trigger);
  });
});

landingDrawers.forEach((drawer) => {
  drawer.querySelectorAll("[data-drawer-close]").forEach((closeButton) => {
    closeButton.addEventListener("click", closeLandingDrawer);
  });
});

document.addEventListener("keydown", (evt) => {
  if (evt.key === "Escape" && landingDrawers.some((drawer) => drawer.classList.contains("is-open"))) {
    closeLandingDrawer();
  }
});

const handleForgotPasswordSubmit = async (evt) => {
  evt.preventDefault();
  forgotPasswordSubmitBtn.disabled = true;
  forgotPasswordSubmitBtn.textContent = "Sending...";
  forgotPasswordStatus.textContent = "";
  forgotPasswordStatus.classList.remove("is-error", "is-success");

  const formData = new FormData(forgotPasswordForm);

  try {
    const response = await fetch("/api/v1/users/forgotPassword", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_email: formData.get("user_email") }),
    });
    const responseText = await response.text();
    let result;

    try {
      result = JSON.parse(responseText);
    } catch {
      result = { message: responseText };
    }

    const responseMessage = result && typeof result.message === "string" ? result.message : "";

    if (!response.ok) {
      throw new Error(responseMessage || "We could not send the reset link. Please try again.");
    }

    forgotPasswordForm.reset();
    forgotPasswordStatus.textContent = responseMessage || "A password reset link was sent to your email address.";
    forgotPasswordStatus.classList.add("is-success");
  } catch (requestError) {
    forgotPasswordStatus.textContent = requestError.message || "We could not send the reset link. Please try again.";
    forgotPasswordStatus.classList.add("is-error");
  } finally {
    forgotPasswordSubmitBtn.disabled = false;
    forgotPasswordSubmitBtn.textContent = "Send reset link";
  }
};

const handleAccessRequestSubmit = async (evt) => {
  evt.preventDefault();
  accessRequestSubmitBtn.disabled = true;
  accessRequestSubmitBtn.textContent = "Sending...";
  accessRequestStatus.textContent = "";
  accessRequestStatus.classList.remove("is-error", "is-success");

  const formData = new FormData(accessRequestForm);

  try {
    const response = await fetch("/api/v1/access-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        email: formData.get("email"),
        organization: formData.get("organization"),
        country: formData.get("country"),
        state: formData.get("state"),
        request: formData.get("request"),
      }),
    });
    const responseText = await response.text();
    let result;

    try {
      result = JSON.parse(responseText);
    } catch {
      result = { message: responseText };
    }

    const responseMessage = result && typeof result.message === "string" ? result.message : "";

    if (!response.ok) {
      throw new Error(responseMessage || "We could not send your request. Please try again.");
    }

    accessRequestForm.reset();
    accessRequestStatus.textContent = responseMessage || "Your request has been sent to the team.";
    accessRequestStatus.classList.add("is-success");
  } catch (requestError) {
    accessRequestStatus.textContent = requestError.message || "We could not send your request. Please try again.";
    accessRequestStatus.classList.add("is-error");
  } finally {
    accessRequestSubmitBtn.disabled = false;
    accessRequestSubmitBtn.textContent = "Send request";
  }
};

const handleAccessRequestCountryChange = async () => {
  const requestId = ++accessRequestStatesRequestId;
  const countryCode = accessRequestCountrySelect.value;
  accessRequestStateSelect.replaceChildren(new Option("Loading states / provinces...", ""));
  accessRequestStateSelect.disabled = true;
  accessRequestStatus.textContent = "";
  accessRequestStatus.classList.remove("is-error", "is-success");

  try {
    const response = await fetch(`/locations/states/${encodeURIComponent(countryCode)}`);
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Could not load states or provinces.");
    }

    if (requestId !== accessRequestStatesRequestId) return;

    accessRequestStateSelect.replaceChildren(new Option("Select state / province", ""));
    if (result.data.length === 0) {
      accessRequestStateSelect.add(new Option("Not listed", "Not listed"));
    } else {
      result.data.forEach((state) => accessRequestStateSelect.add(new Option(state, state)));
    }
    accessRequestStateSelect.disabled = false;
  } catch (requestError) {
    if (requestId !== accessRequestStatesRequestId) return;
    accessRequestStateSelect.replaceChildren(new Option("Could not load states / provinces", ""));
    accessRequestStatus.textContent = requestError.message || "Could not load states or provinces.";
    accessRequestStatus.classList.add("is-error");
  }
};

if (forgotPasswordCard && forgotPasswordForm) {
  forgotPasswordForm.addEventListener("submit", handleForgotPasswordSubmit);
}

if (accessRequestCard && accessRequestForm) {
  accessRequestForm.addEventListener("submit", handleAccessRequestSubmit);
  accessRequestCountrySelect.addEventListener("change", handleAccessRequestCountryChange);
}

// REMOVE
// if (loginForm) {
// 	loginForm.addEventListener("submit", async (e) => {
// 		e.preventDefault();

// 		const email = document.getElementById("login_email_input").value;
// 		const password = document.getElementById("login_password_input").value;
// 		const loginSubmitBtn = document.getElementById(`login_submit_btn`);
// 		const loginSubmitBtnTxt = document.getElementById(`login_submit_btn_txt`);
// 		const appActivityIndEl = document.querySelector(`.app-activity-indicator`);
// 		const loginPasswordInput = document.getElementById("login_password_input");

// 		// DISABLE THE SUBMIT BUTTON BY DEFAULT
// 		loginSubmitBtn.disabled = true;

// 		if (!(await login(email, password))) {
// 			// LOGIN FAIL
// 			loginPasswordInput.value = ``; // vacate the password input
// 			loginSubmitBtn.style.backgroundColor = `#0d6efd`;
// 			loginSubmitBtn.style.color = `#fff`;
// 			loginSubmitBtn.style.border = `1px solid #0d6efd`;
// 			loginSubmitBtnTxt.innerText = `Submit`;
// 			appActivityIndEl.classList.remove(`spinner-border`, `text-dark`, `spinner-border-sm`);
// 		} else {
// 			// LOGIN SUCCESS
// 			loginSubmitBtn.disabled = true;
// 			loginSubmitBtn.style.backgroundColor = `lightgrey`;
// 			loginSubmitBtn.style.color = `#333`;
// 			loginSubmitBtn.style.border = `1px solid lightgrey`;
// 			loginSubmitBtnTxt.innerText = `Please Wait`;
// 			appActivityIndEl.classList.remove(`spinner-border`, `text-dark`, `spinner-border-sm`);
// 		}
// 	});
// }

// REMOVE
// 2. USER LOGOUT
// if (logoutBtn) logoutBtn.addEventListener("click", logout);

// 3. USER NAME + EMAIL REGISTRATION
// TODO
// if (userDataForm) {
// userDataForm.addEventListener("submit", (e) => {
// 	e.preventDefault();
// 	const email = document.getElementById("email").value;
// 	const name = document.getElementById("name").value;
// 	updateSettings({ name, email }, "data");
// });
// };

// 4. USER PASSWORD REGISTRATION
// TODO
// if (userPasswordForm) {
// 	userPasswordForm.addEventListener("submit", async (e) => {
// 		e.preventDefault();
// 		document.querySelector(".btn--save-password").innerHTML = "Updating...";
// 		document.querySelector(".btn--save-password").disabled = true;
// 		const passwordCurrent = document.getElementById("password-current").value;
// 		const password = document.getElementById("password").value;
// 		const passwordConfirm = document.getElementById("password-confirm").value;
// 		await updateSettings(
// 			{ passwordCurrent, password, passwordConfirm },
// 			"password"
// 		);

// 		document.querySelector(".btn--save-password").innerHTML = "Save Password";
// 		document.querySelector(".btn--save-password").disabled = false;

// 		document.getElementById("password-current").value = "";
// 		document.getElementById("password").value = "";
// 		document.getElementById("password-confirm").value = "";
// 	});
// };
