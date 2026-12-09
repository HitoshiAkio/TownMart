(function () {
  "use strict";

  const button = document.getElementById("installAppButton");
  const help = document.getElementById("installAppHelp");
  if (!button || !help) return;

  const headingEl = document.getElementById("installAppHeading");
  const instructionsEl = document.getElementById("installAppInstructions");
  const actionsEl = help.querySelector(".dialog-actions");

  const ua = navigator.userAgent || "";
  const isIPad =
    /iPad/i.test(ua) ||
    (navigator.platform === "MacIntel" && Number(navigator.maxTouchPoints || 0) > 1);
  const isIPhone = /iPhone|iPod/i.test(ua);
  const isIOS = isIPad || isIPhone;
  const isSafari =
    isIOS &&
    /Safari/i.test(ua) &&
    !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|FBAN|FBAV|Instagram|Line/i.test(ua);
  const isStandalone =
    (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
    window.navigator.standalone === true;

  let installPrompt = null;

  function markInstalled() {
    installPrompt = null;
    button.textContent = "✓ App Installed";
    button.disabled = true;
  }

  if (isStandalone) {
    markInstalled();
  }

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    installPrompt = event;
  });

  window.addEventListener("appinstalled", markInstalled);

  function renderInstallInstructions() {
    if (!instructionsEl) return;
    const deviceLabel = isIPad ? "iPad" : isIPhone ? "iPhone" : "your device";
    if (headingEl) {
      headingEl.textContent = isIOS ? "Install Town Mart on " + deviceLabel : "Install the app";
    }

    if (isIOS) {
      const shareLocation = isIPad
        ? "in the top-right toolbar (next to the address bar)"
        : "at the bottom center of your screen";
      const browserTip = isSafari
        ? "Because Apple Safari on " + deviceLabel + " does not allow automatic one-tap web downloads, add Town Mart to your Home Screen in 3 quick taps:"
        : "On " + deviceLabel + ", open this page in Safari (or tap the browser Share icon) to install Town Mart as a full-screen app:";

      instructionsEl.innerHTML =
        '<p class="install-app-note">' + browserTip + "</p>" +
        '<ol class="install-steps-list">' +
          '<li class="install-step-item"><span class="install-step-num">1</span><span>Tap the <span class="install-step-badge">Share ⬆</span> icon ' + shareLocation + ".</span></li>" +
          '<li class="install-step-item"><span class="install-step-num">2</span><span>Scroll down the menu and tap <span class="install-step-badge">＋ Add to Home Screen</span>.</span></li>' +
          '<li class="install-step-item"><span class="install-step-num">3</span><span>Tap <span class="install-step-badge">Add</span> in the top-right corner. Town Mart will now open full-screen like a native app.</span></li>' +
        "</ol>";

      if (actionsEl && !document.getElementById("copyInstallLinkButton")) {
        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.id = "copyInstallLinkButton";
        copyBtn.className = "button button-soft";
        copyBtn.textContent = "Copy App Link";
        copyBtn.addEventListener("click", async function () {
          try {
            await navigator.clipboard.writeText(location.origin + location.pathname);
            copyBtn.textContent = "✓ Link Copied";
            window.setTimeout(function () {
              copyBtn.textContent = "Copy App Link";
            }, 2200);
          } catch (err) {
            window.prompt("Copy this link and open it in Safari:", location.origin + location.pathname);
          }
        });
        actionsEl.prepend(copyBtn);
      }
      return;
    }

    instructionsEl.innerHTML =
      '<p class="install-app-note">Use your browser menu and choose <strong>“Install app”</strong> or <strong>“Add to Home Screen”</strong> to keep Town Mart on your device.</p>';
  }

  button.addEventListener("click", async function () {
    if (isStandalone) {
      markInstalled();
      return;
    }
    if (installPrompt) {
      installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      installPrompt = null;
      if (choice && choice.outcome === "accepted") {
        markInstalled();
      }
      return;
    }
    renderInstallInstructions();
    help.showModal();
  });

  ["closeInstallAppHelp", "doneInstallAppHelp"].forEach(function (id) {
    document.getElementById(id)?.addEventListener("click", function () {
      help.close();
    });
  });

  if ("serviceWorker" in navigator && window.isSecureContext) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function (error) {
        console.warn("Town Mart app install support could not start:", error);
      });
    });
  }
})();
