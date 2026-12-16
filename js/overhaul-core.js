/* ==========================================================================
   TownMart & Tagpuan — Core Overhaul Runtime (js/overhaul-core.js)
   - Click-outside-modal-to-close on every <dialog>
   - Offline Mode + Automatic Sync Queue when WiFi/Data returns
   - Granular Staff Permissions enforcement
   - Workspace theme & Tagpuan logo branding sync
   - Recent Actions & One-Click Undo drawer
   ========================================================================== */
(function () {
  "use strict";

  const OFFLINE_QUEUE_KEY = "townMartOfflineQueueV1";
  const DEFAULT_PERMS = {
    canCheckout: true,
    canAddProduct: true,
    canEditProduct: true,
    canRemoveProduct: false,
    canRestock: true,
    canViewHistory: true,
    canRefund: false,
    canVoidHold: true,
  };

  /* ------------------------------------------------------------------------
     1. Click-outside-to-close for EVERY <dialog> modal
     ------------------------------------------------------------------------ */
  function attachBackdropCloseToDialog(dialog) {
    if (!dialog || dialog.dataset.ovBackdropBound === "1") return;
    dialog.dataset.ovBackdropBound = "1";
    let pointerDownOnBackdrop = false;

    function isPointInsideDialog(clientX, clientY) {
      const rect = dialog.getBoundingClientRect();
      return (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      );
    }

    dialog.addEventListener("pointerdown", function (event) {
      if (event.target !== dialog) {
        pointerDownOnBackdrop = false;
        return;
      }
      pointerDownOnBackdrop = !isPointInsideDialog(event.clientX, event.clientY);
    });

    dialog.addEventListener("pointercancel", function () {
      pointerDownOnBackdrop = false;
    });

    dialog.addEventListener("click", function (event) {
      const startedOnBackdrop = pointerDownOnBackdrop;
      pointerDownOnBackdrop = false;
      if (!startedOnBackdrop || event.target !== dialog) return;
      if (event.clientX === 0 && event.clientY === 0) return;
      if (!isPointInsideDialog(event.clientX, event.clientY)) {
        try {
          dialog.close("backdrop");
        } catch (_e) {
          dialog.removeAttribute("open");
        }
      }
    });
  }

  function initGlobalModalBackdropClose() {
    document.querySelectorAll("dialog").forEach(attachBackdropCloseToDialog);
    const observer = new MutationObserver(function (mutations) {
      mutations.forEach(function (m) {
        m.addedNodes.forEach(function (node) {
          if (node.nodeType !== 1) return;
          if (node.tagName === "DIALOG") attachBackdropCloseToDialog(node);
          else if (node.querySelectorAll) {
            node.querySelectorAll("dialog").forEach(attachBackdropCloseToDialog);
          }
        });
      });
    });
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  /* ------------------------------------------------------------------------
     2. Offline Mode + Auto-Sync Queue
     ------------------------------------------------------------------------ */
  function readQueue() {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_e) {
      return [];
    }
  }

  function writeQueue(queue) {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue || []));
    } catch (_e) {}
    updateStatusPill();
  }

  function enqueueOfflineOp(type, payload) {
    const queue = readQueue();
    const op = {
      clientOpId: "op-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8),
      type: type,
      payload: payload,
      timestamp: new Date().toISOString(),
    };
    queue.push(op);
    writeQueue(queue);
    showToast("Saved offline (" + queue.length + " pending). Will auto-sync when online.");
    return op;
  }

  let syncingNow = false;
  async function flushOfflineQueue(silent) {
    if (syncingNow || !navigator.onLine) return { synced: 0, remaining: readQueue().length };
    const queue = readQueue();
    if (!queue.length) return { synced: 0, remaining: 0 };
    if (typeof window.syncOfflineOperations !== "function") return { synced: 0, remaining: queue.length };

    syncingNow = true;
    updateStatusPill();
    try {
      const res = await window.syncOfflineOperations(queue);
      const results = Array.isArray(res?.results) ? res.results : [];
      const failedIds = new Set(results.filter((r) => !r.ok).map((r) => r.clientOpId));
      const remaining = queue.filter((op) => failedIds.has(op.clientOpId));
      const syncedCount = queue.length - remaining.length;
      writeQueue(remaining);
      if (syncedCount > 0 && !silent) {
        showToast("Synced " + syncedCount + " offline action(s) to cloud.");
        window.dispatchEvent(new CustomEvent("townmart-data-synced", { detail: { syncedCount } }));
      }
      return { synced: syncedCount, remaining: remaining.length };
    } catch (err) {
      if (!silent) showToast("Sync paused: " + (err.message || "Network unavailable"));
      return { synced: 0, remaining: queue.length };
    } finally {
      syncingNow = false;
      updateStatusPill();
    }
  }

  function showToast(msg) {
    const toast = document.getElementById("appToast");
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toast._ovTimer);
    toast._ovTimer = setTimeout(() => toast.classList.remove("show"), 3200);
  }

  function updateStatusPill() {
    const pill = document.getElementById("ovNetworkStatusPill");
    if (!pill) return;
    const queueLen = readQueue().length;
    pill.classList.remove("is-offline", "is-syncing");
    if (syncingNow) {
      pill.classList.add("is-syncing");
      pill.innerHTML = '<span class="ov-status-dot"></span><span>Syncing (' + queueLen + ')…</span>';
    } else if (!navigator.onLine) {
      pill.classList.add("is-offline");
      pill.innerHTML = '<span class="ov-status-dot"></span><span>Offline' + (queueLen ? " · " + queueLen + " queued" : "") + "</span>";
    } else if (queueLen > 0) {
      pill.classList.add("is-syncing");
      pill.innerHTML = '<span class="ov-status-dot"></span><span>Sync ' + queueLen + " pending</span>";
    } else {
      pill.innerHTML = '<span class="ov-status-dot"></span><span>Online</span>';
    }
  }

  function injectHeaderControls() {
    const slot = document.getElementById("workspaceSwitcherSlot");
    if (!slot) return;

    if (!document.getElementById("ovNetworkStatusPill")) {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.id = "ovNetworkStatusPill";
      pill.className = "ov-status-pill";
      pill.title = "Connection & offline sync status (click to sync now)";
      pill.addEventListener("click", function () {
        if (!navigator.onLine) {
          showToast("Offline mode active. Changes are queued locally.");
          return;
        }
        flushOfflineQueue(false);
      });
      slot.prepend(pill);
      updateStatusPill();
    }
  }

  /* ------------------------------------------------------------------------
     2B. Modal-Based Prompt & Confirm Helpers (Zero Browser Popups!)
     ------------------------------------------------------------------------ */
  function showInputModal(options) {
    const opts = options || {};
    return new Promise(function (resolve) {
      const dlg = document.createElement("dialog");
      dlg.className = "app-dialog";
      dlg.style.maxWidth = "440px";
      dlg.style.width = "92vw";
      dlg.innerHTML =
        '<form class="dialog-form">' +
        '  <div class="dialog-heading">' +
        '    <div><p class="eyebrow">' + escapeHtml(opts.eyebrow || "CONFIRM DETAILS") + "</p><h2>" + escapeHtml(opts.title || "Enter details") + "</h2></div>" +
        '    <button type="button" class="dialog-close" aria-label="Close">×</button>' +
        "  </div>" +
        (opts.message ? '<p class="form-note">' + escapeHtml(opts.message) + "</p>" : "") +
        '  <label class="form-field">' + escapeHtml(opts.label || "Details") +
        '    <input type="text" class="ov-modal-input" maxlength="160" placeholder="' + escapeHtml(opts.placeholder || "") + '" value="' + escapeHtml(opts.defaultValue || "") + '" ' + (opts.required !== false ? "required" : "") + " />" +
        "  </label>" +
        '  <div class="dialog-actions">' +
        '    <button type="button" class="button button-cancel ov-modal-cancel">Cancel</button>' +
        '    <button type="submit" class="button ' + (opts.danger ? "button-danger" : "button-primary") + '">' + escapeHtml(opts.confirmLabel || "Confirm") + "</button>" +
        "  </div>" +
        "</form>";
      document.body.appendChild(dlg);
      attachBackdropCloseToDialog(dlg);

      let settled = false;
      function finish(val) {
        if (settled) return;
        settled = true;
        try { if (dlg.open) dlg.close(); } catch (_e) {}
        dlg.remove();
        resolve(val);
      }

      const input = dlg.querySelector(".ov-modal-input");
      dlg.querySelector(".dialog-close").addEventListener("click", () => finish(null));
      dlg.querySelector(".ov-modal-cancel").addEventListener("click", () => finish(null));
      dlg.addEventListener("cancel", (e) => { e.preventDefault(); finish(null); });
      dlg.addEventListener("close", () => finish(null));
      dlg.querySelector("form").addEventListener("submit", function (e) {
        e.preventDefault();
        finish(String(input.value || "").trim());
      });

      dlg.showModal();
      setTimeout(() => { input.focus(); input.select(); }, 40);
    });
  }

  function showConfirmDialog(options) {
    const opts = options || {};
    return new Promise(function (resolve) {
      const dlg = document.createElement("dialog");
      dlg.className = "app-dialog";
      dlg.style.maxWidth = "440px";
      dlg.style.width = "92vw";
      dlg.innerHTML =
        '<div class="dialog-form">' +
        '  <div class="dialog-heading">' +
        '    <div><p class="eyebrow">' + escapeHtml(opts.eyebrow || "CONFIRM ACTION") + "</p><h2>" + escapeHtml(opts.title || "Are you sure?") + "</h2></div>" +
        '    <button type="button" class="dialog-close" aria-label="Close">×</button>' +
        "  </div>" +
        (opts.message ? '<p class="form-note">' + escapeHtml(opts.message) + "</p>" : "") +
        '  <div class="dialog-actions">' +
        '    <button type="button" class="button button-cancel ov-modal-cancel">' + escapeHtml(opts.cancelLabel || "Cancel") + "</button>" +
        '    <button type="button" class="button ' + (opts.danger ? "button-danger" : "button-primary") + ' ov-modal-confirm">' + escapeHtml(opts.confirmLabel || "Confirm") + "</button>" +
        "  </div>" +
        "</div>";
      document.body.appendChild(dlg);
      attachBackdropCloseToDialog(dlg);

      let settled = false;
      function finish(val) {
        if (settled) return;
        settled = true;
        try { if (dlg.open) dlg.close(); } catch (_e) {}
        dlg.remove();
        resolve(Boolean(val));
      }

      dlg.querySelector(".dialog-close").addEventListener("click", () => finish(false));
      dlg.querySelector(".ov-modal-cancel").addEventListener("click", () => finish(false));
      dlg.querySelector(".ov-modal-confirm").addEventListener("click", () => finish(true));
      dlg.addEventListener("cancel", (e) => { e.preventDefault(); finish(false); });
      dlg.addEventListener("close", () => finish(false));
      dlg.showModal();
    });
  }

  /* ------------------------------------------------------------------------
     3. Recent Actions & One-Click Undo Modal
     ------------------------------------------------------------------------ */
  function ensureRecentActionsDialog() {
    let dlg = document.getElementById("ovRecentActionsDialog");
    if (dlg) return dlg;
    dlg = document.createElement("dialog");
    dlg.id = "ovRecentActionsDialog";
    dlg.className = "app-dialog";
    dlg.style.maxWidth = "640px";
    dlg.style.width = "94vw";
    dlg.innerHTML =
      '<div class="dialog-form">' +
      '  <div class="dialog-heading">' +
      '    <div><p class="eyebrow">AUTOMATION &amp; SAFETY</p><h2>Recent Actions &amp; Undo</h2></div>' +
      '    <button type="button" class="dialog-close" id="ovCloseRecentActions" aria-label="Close">×</button>' +
      "  </div>" +
      '  <p class="form-note">Undo recent product edits, stock adjustments, or soft-deletions with one click.</p>' +
      '  <div id="ovRecentActionsList" style="display:flex;flex-direction:column;gap:0.55rem;max-height:55vh;overflow-y:auto;"></div>' +
      "</div>";
    document.body.appendChild(dlg);
    attachBackdropCloseToDialog(dlg);
    dlg.querySelector("#ovCloseRecentActions").addEventListener("click", () => dlg.close());
    return dlg;
  }

  async function openRecentActionsDialog() {
    const dlg = ensureRecentActionsDialog();
    const list = dlg.querySelector("#ovRecentActionsList");
    list.innerHTML = '<p class="form-note">Loading recent actions…</p>';
    dlg.showModal();
    try {
      const actions = typeof window.listRecentActions === "function" ? await window.listRecentActions() : [];
      if (!actions.length) {
        list.innerHTML = '<p class="form-note">No undoable recent actions recorded yet.</p>';
        return;
      }
      list.innerHTML = actions
        .map(function (a) {
          const when = a.createdAt ? new Date(a.createdAt).toLocaleString() : "";
          const undone = Boolean(a.undone);
          return (
            '<div class="held-order-card">' +
            '  <div>' +
            '    <strong>' + escapeHtml(a.summary || a.actionType) + "</strong>" +
            '    <div style="font-size:0.75rem;color:var(--ov-muted);">' +
            escapeHtml(a.userName || "User") + " · " + escapeHtml(when) +
            "    </div>" +
            "  </div>" +
            (undone
              ? '<span class="ov-badge is-blue">Undone</span>'
              : '<button type="button" class="button button-soft button-xs" data-undo-action="' +
                escapeHtml(a.id) +
                '">↺ Undo</button>') +
            "</div>"
          );
        })
        .join("");
      list.querySelectorAll("[data-undo-action]").forEach(function (btn) {
        btn.addEventListener("click", async function () {
          btn.disabled = true;
          btn.textContent = "Undoing…";
          try {
            await window.undoRecentAction(btn.dataset.undoAction);
            showToast("Action undone successfully.");
            openRecentActionsDialog();
            window.dispatchEvent(new CustomEvent("townmart-data-synced"));
          } catch (err) {
            showToast(err.message || "Could not undo this action.");
            btn.disabled = false;
            btn.textContent = "↺ Undo";
          }
        });
      });
    } catch (err) {
      list.innerHTML = '<p class="form-note">Unable to load recent actions: ' + escapeHtml(err.message || "") + "</p>";
    }
  }

  /* ------------------------------------------------------------------------
     4. Granular Staff Permissions Enforcement
     ------------------------------------------------------------------------ */
  const DEFAULT_MANAGER_PERMS = {
    canCheckout: true,
    canAddProduct: true,
    canEditProduct: true,
    canRemoveProduct: true,
    canRestock: true,
    canViewHistory: true,
    canRefund: true,
    canVoidHold: true,
  };

  function getCurrentPermissions() {
    const user = window.auth?.currentUser;
    if (!user) return { ...DEFAULT_PERMS };
    if (user.role === "Admin" || user.role === "Owner") {
      return { ...DEFAULT_MANAGER_PERMS };
    }
    const base = user.role === "Manager" ? DEFAULT_MANAGER_PERMS : DEFAULT_PERMS;
    const merged = { ...base, ...(user.permissions || {}) };
    // Everything inside Checkout (Hold, Pending, Void, Refund) is part of Checkout
    merged.canVoidHold = Boolean(merged.canCheckout);
    merged.canRefund = Boolean(merged.canCheckout);
    return merged;
  }

  function hasStaffPermission(key) {
    const perms = getCurrentPermissions();
    if (key === "canRefund" || key === "canVoidHold") return perms.canCheckout !== false;
    return perms[key] !== false;
  }

  function getLandingPageForUser(user) {
    if (!user) return "index.html";
    if (user.role === "Admin" || user.role === "Owner") return "dashboard.html";
    const base = user.role === "Manager" ? DEFAULT_MANAGER_PERMS : DEFAULT_PERMS;
    const perms = { ...base, ...(user.permissions || {}) };
    const hasInventoryAccess = Boolean(
      perms.canAddProduct || perms.canEditProduct || perms.canRemoveProduct || perms.canRestock
    );
    if (hasInventoryAccess) return "StaffDashboard.html";
    if (perms.canCheckout) return "checkout.html";
    if (perms.canViewHistory) return "history.html";
    return "StaffSettings.html";
  }

  function enforceStaffPermissionsOnPage() {
    const user = window.auth?.currentUser;
    if (!user || user.role === "Admin" || user.role === "Owner") return;
    const perms = getCurrentPermissions();
    const hasInventoryAccess = Boolean(
      perms.canAddProduct || perms.canEditProduct || perms.canRemoveProduct || perms.canRestock
    );

    const b = document.body;
    b.classList.toggle("perm-no-checkout", !perms.canCheckout);
    b.classList.toggle("perm-no-add", !perms.canAddProduct);
    b.classList.toggle("perm-no-edit", !perms.canEditProduct);
    b.classList.toggle("perm-no-remove", !perms.canRemoveProduct);
    b.classList.toggle("perm-no-restock", !perms.canRestock);
    b.classList.toggle("perm-no-history", !perms.canViewHistory);
    b.classList.toggle("perm-no-inventory", !hasInventoryAccess);

    if (!hasInventoryAccess) {
      document.querySelectorAll('a[href="StaffDashboard.html"], a[href="dashboard.html"], a[href="products.html"], a[href="StaffRequest.html"]').forEach((a) => (a.hidden = true));
    }
    if (!perms.canAddProduct) {
      ["openDashboardAddProductButton", "emptyAddProductButton", "openStaffProductButton", "addMenuProductButton"].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.hidden = true;
      });
    }
    if (!perms.canRemoveProduct) {
      ["removeProductButton", "removeSelectedProducts", "deleteMenuProductButton", "ovOpenTrashButton"].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.hidden = true;
      });
    }
    if (!perms.canCheckout) {
      document.querySelectorAll('a[href="checkout.html"]').forEach((a) => (a.hidden = true));
      const completeBtn = document.getElementById("completeCheckout");
      if (completeBtn) {
        completeBtn.disabled = true;
        completeBtn.title = "Checkout permission disabled by owner";
      }
    }
    if (!perms.canViewHistory) {
      document.querySelectorAll('a[href="history.html"]').forEach((a) => (a.hidden = true));
    }
    document.querySelectorAll("[data-require-perm]").forEach(function (el) {
      const perm = el.getAttribute("data-require-perm");
      if (perm && !hasStaffPermission(perm)) el.hidden = true;
    });

    // Page-level guard: redirect staff away from pages they don't have permission for
    const page = document.body.dataset.page || "";
    const landing = getLandingPageForUser(user);
    if ((page === "staff-dashboard" || page === "inventory" || page === "products" || page === "staff-request") && !hasInventoryAccess) {
      if (!location.pathname.endsWith(landing)) location.replace(landing);
      return;
    }
    if (page === "checkout" && !perms.canCheckout) {
      if (!location.pathname.endsWith(landing)) location.replace(landing);
      return;
    }
    if (page === "history" && !perms.canViewHistory) {
      if (!location.pathname.endsWith(landing)) location.replace(landing);
    }
  }

  /* ------------------------------------------------------------------------
     5. Workspace Theme & Tagpuan Logo Branding Sync
     ------------------------------------------------------------------------ */
  function syncWorkspaceTheme() {
    const user = window.auth?.currentUser;
    if (user?.role) {
      document.body.dataset.userRole = user.role;
      if (user.role !== "Admin" && user.role !== "Owner") {
        document.querySelectorAll(".workspace-switcher").forEach((el) => el.remove());
      }
    }
    const activeId = window.auth?.activeBusinessId || localStorage.getItem("inventoryActiveBusiness") || "";
    const businesses = window.auth?.businesses || [];
    const activeBiz = businesses.find((b) => String(b.id) === String(activeId));
    const bizName = (activeBiz?.name || document.getElementById("headerBusinessName")?.textContent || "").toLowerCase();
    const isTagpuan = bizName.includes("tagpuan") || String(activeId).toLowerCase().includes("tagpuan");
    document.body.dataset.workspaceTheme = isTagpuan ? "tagpuan" : "townmart";

    if (isTagpuan) {
      const brandSeal = document.querySelector(".admin-mobile-brand .brand-seal");
      if (brandSeal && !brandSeal.querySelector("img")) {
        brandSeal.innerHTML = '<img src="assets/tagpuan-logo.jpg" alt="Tagpuan" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;" />';
      }
    }
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ------------------------------------------------------------------------
     Bootstrap
     ------------------------------------------------------------------------ */
  window.TownMartOverhaul = {
    enqueueOfflineOp,
    flushOfflineQueue,
    readQueue,
    hasStaffPermission,
    getCurrentPermissions,
    getLandingPageForUser,
    enforceStaffPermissionsOnPage,
    syncWorkspaceTheme,
    openRecentActionsDialog,
    showInputModal,
    showConfirmDialog,
    showToast,
    escapeHtml,
    DEFAULT_PERMS,
    DEFAULT_MANAGER_PERMS,
  };

  window.addEventListener("online", function () {
    updateStatusPill();
    flushOfflineQueue(false);
  });
  window.addEventListener("offline", function () {
    updateStatusPill();
    showToast("You are offline. Changes will be saved locally and synced automatically.");
  });

  document.addEventListener("DOMContentLoaded", function () {
    initGlobalModalBackdropClose();
    injectHeaderControls();
    Promise.resolve(window.townMartAuthReady).then(function () {
      syncWorkspaceTheme();
      enforceStaffPermissionsOnPage();
      if (navigator.onLine && readQueue().length > 0) {
        flushOfflineQueue(true);
      }
    });
  });
})();
