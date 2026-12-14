(function () {
  try {
    var session = JSON.parse(localStorage.getItem("inventoryPrototypeSession") || "null");
    var state = JSON.parse(localStorage.getItem("inventoryPrototypeData") || "null");
    if (!session || !state) return;

    var users = Array.isArray(state.users) ? state.users : [];
    var user = users.find(function (u) {
      return u && u.id === session.userId;
    });
    if (!user && session.demoAccount === "adminTM") {
      user = { id: "admin-tm", name: "Admin Name", role: "Owner", businessIds: ["townmart"] };
    }
    if (!user) return;

    var businesses = state.businesses || {};
    var savedBizId = localStorage.getItem("inventoryActiveBusiness") || "";
    var userBizIds = Array.isArray(user.businessIds) && user.businessIds.length
      ? user.businessIds
      : ["townmart"];
    var activeBizId =
      (savedBizId && businesses[savedBizId] && (user.role === "Admin" || userBizIds.indexOf(savedBizId) !== -1))
        ? savedBizId
        : (businesses[userBizIds[0]] ? userBizIds[0] : Object.keys(businesses)[0]);
    var activeBiz = activeBizId ? businesses[activeBizId] : null;

    var accent = activeBiz && /^#[0-9a-f]{6}$/i.test(activeBiz.accent || "")
      ? activeBiz.accent
      : "#e77c1f";
    document.documentElement.style.setProperty("--brand-accent", accent);

    var bizType = String((activeBiz && (activeBiz.businessType || (activeBiz.preferences && activeBiz.preferences.businessType))) || "Store").toLowerCase();
    var isMenuBiz = bizType === "coffee shop" || bizType === "coffee_shop" || bizType === "foods" || bizType === "food";
    document.querySelectorAll('a[href="products.html"]').forEach(function (link) {
      link.textContent = isMenuBiz ? "Products" : "On Display";
    });
    if (isMenuBiz) {
      ["openDashboardAddProductButton", "emptyAddProductButton", "openStaffProductButton", "staffEmptyAddProductButton"].forEach(function (id) {
        var btn = document.getElementById(id);
        if (!btn) return;
        var sp = btn.querySelector("span");
        if (sp) sp.textContent = "Add Items";
      });
    }

    var isAdminOrOwner = user.role === "Admin" || user.role === "Owner";

    var checkoutAdminNav = document.getElementById("checkoutAdminNavigation");
    if (checkoutAdminNav) {
      checkoutAdminNav.hidden = !isAdminOrOwner;
      var checkoutStaffNav = document.getElementById("checkoutStaffNavigation") || checkoutAdminNav.previousElementSibling;
      if (checkoutStaffNav) checkoutStaffNav.hidden = isAdminOrOwner;
    }

    var productsOwnerLink = document.getElementById("productsOwnerPanelNavLink");
    if (productsOwnerLink) productsOwnerLink.hidden = !isAdminOrOwner;
    var productsStaffReq = document.getElementById("productsStaffRequestNavLink");
    if (productsStaffReq) productsStaffReq.hidden = isAdminOrOwner;
    var productsStaffSet = document.getElementById("productsStaffSettingsNavLink");
    if (productsStaffSet) productsStaffSet.hidden = isAdminOrOwner;
    if (!isAdminOrOwner) {
      document.querySelectorAll('a[href="dashboard.html"]').forEach(function (link) {
        link.href = "StaffDashboard.html";
      });
      document.querySelectorAll('a[href="admin-panel.html"]').forEach(function (link) {
        link.hidden = true;
      });
      document.querySelectorAll(".profile-link").forEach(function (link) {
        link.href = "StaffSettings.html";
      });
    }

    var bizName = (activeBiz && activeBiz.name) || "Town Mart";
    var getInitials = function (text) {
      var parts = String(text || "T").trim().split(/\s+/).filter(Boolean);
      if (!parts.length) return "T";
      return parts.length === 1
        ? parts[0].slice(0, 1).toUpperCase()
        : (parts[0][0] + parts[1][0]).toUpperCase();
    };

    var overrides = {};
    try {
      overrides = JSON.parse(localStorage.getItem("townMartProfileOverrides") || "{}") || {};
    } catch (e) {}
    var profileKey = String(user.uid || user.id || user.email || user.username || "").trim().toLowerCase();
    var localOverride = (profileKey && overrides[profileKey]) || {};
    var displayName = localOverride.name || user.name || user.username || "Account";
    var displayPhoto = Object.prototype.hasOwnProperty.call(localOverride, "photo")
      ? localOverride.photo
      : (user.photo || "");

    var headerName = document.getElementById("headerProfileName");
    if (headerName) headerName.textContent = displayName;
    var headerBiz = document.getElementById("headerBusinessName");
    if (headerBiz) headerBiz.textContent = bizName;
    var sidebarName = document.getElementById("panelSidebarName");
    if (sidebarName) sidebarName.textContent = displayName;

    ["headerAvatar", "panelSidebarAvatar"].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      if (displayPhoto) {
        el.innerHTML = "";
        var img = document.createElement("img");
        img.src = displayPhoto;
        img.alt = displayName;
        el.appendChild(img);
      } else {
        el.textContent = getInitials(displayName);
      }
    });

    var slot = document.getElementById("workspaceSwitcherSlot");
    if (slot && (isAdminOrOwner || userBizIds.length > 1) && activeBiz) {
      var wrapper = document.createElement("div");
      wrapper.className = "workspace-switcher";
      var trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "workspace-switcher-trigger";
      trigger.setAttribute("aria-haspopup", "listbox");
      trigger.setAttribute("aria-expanded", "false");
      trigger.setAttribute("aria-label", "Switch store workspace");

      var dot = document.createElement("span");
      dot.className = "workspace-switcher-dot";
      dot.style.backgroundColor = accent;
      if (activeBiz.photo) {
        var bImg = document.createElement("img");
        bImg.src = activeBiz.photo;
        bImg.alt = "";
        dot.appendChild(bImg);
      } else {
        dot.textContent = getInitials(bizName);
      }

      var label = document.createElement("span");
      label.className = "workspace-switcher-label";
      label.textContent = bizName;

      var chevron = document.createElement("span");
      chevron.className = "workspace-switcher-chevron";
      chevron.setAttribute("aria-hidden", "true");
      chevron.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7.5L10 12.5L15 7.5"/></svg>';

      trigger.append(dot, label, chevron);
      wrapper.appendChild(trigger);
      slot.replaceChildren(wrapper);
    }
  } catch (error) {
    /* non-fatal synchronous header pre-hydration */
  }
})();
