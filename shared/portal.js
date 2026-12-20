import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { auth } from "/shared/firebase-config.js";

const signup = document.getElementById("signup-form");
const form = signup || document.getElementById("login-form");
const submit = form.querySelector("button");
const status = document.getElementById("error-msg");
const email = document.getElementById("email");
const password = document.getElementById("password");
const params = new URLSearchParams(location.search);
const requested = params.get("redirect") || "";
// Only return to a known quest page. Never navigate to a supplied origin.
const destination = requested === "/parents.html" || /^\/Mr_Hush\/(intro|round[1-3])\/(index\.html)?$/.test(requested)
  ? requested : "/Mr_Hush/intro/index.html";
const other = document.getElementById(signup ? "login-link" : "setup-link");
other.href = (signup ? "/login.html" : "/set-password.html") +
  "?redirect=" + encodeURIComponent(destination);

function message(text, error = false) {
  status.style.color = error ? "" : "inherit";
  status.textContent = text;
}

function report(error) {
  if (error.code === "auth/too-many-requests") {
    message("Please wait a few minutes before trying again.", true);
  } else if (error.code === "auth/network-request-failed") {
    message("Check your connection and try again.", true);
  } else if (signup) {
    message("Unable to create an account. Check your details or try signing in.", true);
  } else {
    message("Unable to sign in. Check your email and password or reset your password.", true);
  }
}

if (params.has("verify")) message("Sign in to confirm your email address.");
if (params.has("retry")) message("We couldn't check your access. Please sign in again.", true);

async function verify(user) {
  // Firebase handles the link on its own domain. The link also works on another device.
  const check = document.createElement("button");
  check.type = "button";
  check.className = submit.className;
  check.textContent = "I verified my email ↗";
  const resend = document.createElement("button");
  resend.type = "button";
  resend.className = "portal-action";
  resend.textContent = "Resend verification email";
  form.hidden = true;
  document.getElementById("reset-password")?.setAttribute("hidden", "");
  form.after(check, resend);
  async function send() {
    resend.disabled = true;
    message("Sending verification email…");
    try {
      const response = await fetch("/quest-verify", {
        method: "POST",
        headers: { Authorization: "Bearer " + await user.getIdToken() },
      });
      if (!response.ok) throw new Error("Delivery failed");
      message("Open the link in your email, then return here and confirm. Check spam if it hasn't arrived.");
    } catch {
      message("If you already have a link, use it. Otherwise wait a minute and resend.", true);
    }
    setTimeout(() => { resend.disabled = false; }, 60000);
  }
  resend.addEventListener("click", send);
  check.addEventListener("click", async () => {
    check.disabled = true;
    try {
      await user.reload();
      if (auth.currentUser?.uid !== user.uid) return location.reload();
      if (!user.emailVerified) return message("Please open the verification link first.", true);
      await user.getIdToken(true);
      location.replace(destination);
    } catch {
      message("Could not confirm your email. Please sign in again.", true);
    } finally {
      check.disabled = false;
    }
  });
  await send();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (submit.disabled || form.hidden) return;
  if (signup && password.value !== document.getElementById("confirm-password").value) {
    return message("Passwords do not match.", true);
  }
  submit.disabled = true;
  message("");
  try {
    const authenticate = signup ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
    const { user } = await authenticate(auth, email.value.trim().toLowerCase(), password.value);
    form.reset();
    if (!user.emailVerified) return await verify(user);
    location.replace(destination);
  } catch (error) {
    report(error);
  } finally {
    submit.disabled = false;
  }
});

const reset = document.getElementById("reset-password");
reset?.addEventListener("click", async () => {
  if (!email.reportValidity()) return;
  reset.disabled = true;
  try {
    const response = await fetch("/quest-reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.value.trim().toLowerCase() }),
    });
    if (!response.ok) throw new Error("Request failed");
  } catch (error) {
    return message("Unable to request a reset. Please try again later.", true);
  } finally {
    setTimeout(() => { reset.disabled = false; }, 60000);
  }
  message("If the account exists, check your email for a password reset link.");
});
