const loginForm = document.getElementById("adminLoginForm");
const emailInput = document.getElementById("adminEmail");
const passwordInput = document.getElementById("adminPassword");
const loginButton = document.getElementById("adminLoginButton");
const loginMessage = document.getElementById("adminLoginMessage");
const togglePasswordButton = document.getElementById(
  "togglePasswordButton"
);

function showLoginMessage(message, type) {
  if (!loginMessage) {
    return;
  }

  loginMessage.textContent = message;

  loginMessage.className =
    "admin-form-message " + (type || "error");
}

function clearLoginMessage() {
  if (!loginMessage) {
    return;
  }

  loginMessage.textContent = "";
  loginMessage.className = "admin-form-message";
}

function setLoginLoading(isLoading) {
  if (!loginButton) {
    return;
  }

  loginButton.disabled = isLoading;
  loginButton.textContent = isLoading
    ? "Signing in..."
    : "Sign In";
}

async function checkExistingAdminSession() {
  try {
    const sessionResult =
      await window.supabaseClient.auth.getSession();

    if (sessionResult.error) {
      console.error(
        "Session check failed:",
        sessionResult.error
      );

      return;
    }

    const session = sessionResult.data.session;

    if (!session || !session.user) {
      return;
    }

    const profileResult =
      await window.supabaseClient
        .from("admin_profiles")
        .select("user_id, role")
        .eq("user_id", session.user.id)
        .maybeSingle();

    if (profileResult.error) {
      console.error(
        "Admin profile check failed:",
        profileResult.error
      );

      return;
    }

    if (profileResult.data) {
      window.location.replace("dashboard.html");
    }
  } catch (error) {
    console.error(
      "Unexpected session error:",
      error
    );
  }
}

async function handleAdminLogin(event) {
  event.preventDefault();

  clearLoginMessage();

  if (!emailInput || !passwordInput) {
    showLoginMessage(
      "Login form could not be loaded."
    );

    return;
  }

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showLoginMessage(
      "Please enter both your email address and password."
    );

    return;
  }

  if (!emailInput.checkValidity()) {
    showLoginMessage(
      "Please enter a valid email address."
    );

    return;
  }

  setLoginLoading(true);

  try {
    const signInResult =
      await window.supabaseClient.auth.signInWithPassword({
        email: email,
        password: password
      });

    if (signInResult.error) {
      showLoginMessage(
        signInResult.error.message ||
        "Unable to sign in."
      );

      return;
    }

    const user = signInResult.data.user;

    if (!user) {
      showLoginMessage(
        "The account could not be verified."
      );

      return;
    }

    const profileResult =
      await window.supabaseClient
        .from("admin_profiles")
        .select("user_id, full_name, role")
        .eq("user_id", user.id)
        .maybeSingle();

    if (profileResult.error) {
      await window.supabaseClient.auth.signOut();

      console.error(
        "Admin profile check failed:",
        profileResult.error
      );

      showLoginMessage(
        "The administrator profile could not be checked."
      );

      return;
    }

    if (!profileResult.data) {
      await window.supabaseClient.auth.signOut();

      showLoginMessage(
        "This account does not have administrator permission."
      );

      return;
    }

    showLoginMessage(
      "Login successful. Opening dashboard...",
      "success"
    );

    window.location.replace("dashboard.html");
  } catch (error) {
    console.error(
      "Unexpected login error:",
      error
    );

    showLoginMessage(
      "An unexpected error occurred. Please try again."
    );
  } finally {
    setLoginLoading(false);
  }
}

function togglePasswordVisibility() {
  if (!passwordInput || !togglePasswordButton) {
    return;
  }

  const passwordIsHidden =
    passwordInput.type === "password";

  passwordInput.type = passwordIsHidden
    ? "text"
    : "password";

  togglePasswordButton.textContent =
    passwordIsHidden ? "Hide" : "Show";

  togglePasswordButton.setAttribute(
    "aria-label",
    passwordIsHidden
      ? "Hide password"
      : "Show password"
  );
}

if (loginForm) {
  loginForm.addEventListener(
    "submit",
    handleAdminLogin
  );
}

if (togglePasswordButton) {
  togglePasswordButton.addEventListener(
    "click",
    togglePasswordVisibility
  );
}

checkExistingAdminSession();