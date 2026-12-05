// Light and dark mode. Loaded in <head> so the page never flashes the wrong colors.
const root = document.documentElement;

// Browser storage can be blocked, so both helpers fail quietly.
function readSavedTheme() {
  try {
    return localStorage.getItem("vault-theme");
  } catch {
    return null;
  }
}

function saveTheme(theme) {
  try {
    localStorage.setItem("vault-theme", theme);
  } catch {
    // The theme still changes; it just won't be remembered.
  }
}

// Use the saved choice. Dark is the default.
root.dataset.theme = readSavedTheme() || "dark";

// The button exists only after the page has loaded.
document.addEventListener("DOMContentLoaded", () => {
  const button = document.getElementById("theme-button");
  if (!button) return; // the login page has no theme button

  function updateButton() {
    const isDark = root.dataset.theme === "dark";
    button.title = isDark ? "Switch to light mode" : "Switch to dark mode";
    button.setAttribute("aria-label", button.title);
  }

  button.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    saveTheme(root.dataset.theme);
    updateButton();
  });

  updateButton();
});
