/* ==========================================================================
   TownMart & Tagpuan — Page-Specific Overhaul Controllers (js/overhaul-pages.js)
   - Login: 2 Workspace Widget Buttons -> Transforming Unified Single Login Form
   - Dashboard: Burger Category Drawer, Pack/Dozen + Supplier Price Comparison,
     Dairy FIFO, Soft-Delete Resting Phase (Trash)
   - Products (Tagpuan): Ingredient Costing & Suggested Selling Price Calculator
   - Checkout: Hold, Packing, Void, Refund + Offline Queue Support
   - History: Data Table + Tactile 3D Rocker Switch (History vs Transactions)
   - Owner Panel: Donezo KPI Strip, Sales Chart Amount Badges, Staff Sales
     Performance Report, Staff Granular Permissions, Database Access & 24h Backup
   ========================================================================== */
(function () {
  "use strict";

  const ov = () => window.TownMartOverhaul || {};
  const esc = (s) => (ov().escapeHtml ? ov().escapeHtml(s) : String(s || ""));
  const peso = (cents) =>
    "₱" +
    (Number(cents || 0) / 100).toLocaleString("en-PH", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  function isTagpuanWorkspace() {
    return document.body.dataset.workspaceTheme === "tagpuan";
  }

  /* ========================================================================
     1. UNIFIED WORKSPACE LOGIN (index.html)
     ======================================================================== */
  function initWorkspaceLogin() {
    const picker = document.getElementById("workspacePickerView");
    const formWrap = document.getElementById("workspaceLoginFormWrap");
    if (!picker || !formWrap) return;

    const banner = document.getElementById("activeWorkspaceBanner");
    const bannerLogo = document.getElementById("activeWorkspaceLogo");
    const bannerTitle = document.getElementById("activeWorkspaceTitle");
    const bannerSub = document.getElementById("activeWorkspaceSub");
    const switchBtn = document.getElementById("switchWorkspaceButton");
    const hiddenWorkspace = document.getElementById("selectedWorkspaceInput");
    const submitLabel = document.getElementById("loginSubmitLabel");
    const heading = document.getElementById("loginHeading");
    const intro = document.querySelector(".login-intro");
    const emailInput = document.getElementById("loginEmail");
    const artLogo = document.querySelector(".login-art-copy .townmart-login-logo");
    const artEyebrow = document.querySelector(".login-art-copy .eyebrow");
    const artSubcopy = document.querySelector(".login-art-copy .login-art-subcopy");

    const WORKSPACES = {
      townmart: {
        id: "townmart",
        title: "Town Mart",
        eyebrow: "TOWN MART",
        artSub: "Everything your store needs, all in one place.",
        sub: "Retail & Grocery Inventory Workspace",
        logo: "assets/townmart-app-icon-512.png?v=townmart-logo-20261209",
        cta: "SIGN IN TO TOWN MART",
        theme: "townmart",
      },
      tagpuan: {
        id: "tagpuan",
        title: "Tagpuan",
        eyebrow: "TAGPUAN",
        artSub: "Coffee shop inventory & recipes, all in one place.",
        sub: "Coffee Shop & Cafe Recipe Workspace",
        logo: "assets/tagpuan-logo.jpg",
        cta: "SIGN IN TO TAGPUAN",
        theme: "tagpuan",
      },
    };

    function syncArtBranding(ws) {
      if (artLogo) {
        artLogo.src = ws.logo;
        artLogo.alt = ws.title + " logo";
      }
      if (artEyebrow) artEyebrow.textContent = ws.eyebrow;
      if (artSubcopy) artSubcopy.textContent = ws.artSub;
      document.title = ws.title + " | Login";
    }

    function selectWorkspace(key) {
      const ws = WORKSPACES[key] || WORKSPACES.townmart;
      if (hiddenWorkspace) hiddenWorkspace.value = ws.id;
      window.__selectedLoginWorkspace = ws.id;
      document.body.dataset.workspaceTheme = ws.theme;
      syncArtBranding(ws);

      if (banner) {
        banner.classList.remove("is-townmart", "is-tagpuan");
        banner.classList.add("is-" + ws.id);
      }
      if (bannerLogo) {
        bannerLogo.src = ws.logo;
        bannerLogo.alt = ws.title + " logo";
      }
      if (bannerTitle) bannerTitle.textContent = ws.title + " Workspace";
      if (bannerSub) bannerSub.textContent = ws.sub;
      if (heading) heading.textContent = "Log in to " + ws.title;
      if (intro) intro.textContent = "Enter your account email and password to continue.";
      if (submitLabel) submitLabel.textContent = ws.cta;

      picker.hidden = true;
      formWrap.hidden = false;
      setTimeout(() => emailInput?.focus(), 60);
    }

    function showPicker() {
      picker.hidden = false;
      formWrap.hidden = true;
      window.__selectedLoginWorkspace = "";
      if (hiddenWorkspace) hiddenWorkspace.value = "";
      document.body.dataset.workspaceTheme = "townmart";
      syncArtBranding(WORKSPACES.townmart);
      if (heading) heading.textContent = "Choose Workspace";
      if (intro) intro.textContent = "Select which workspace you want to access.";
      const err = document.getElementById("loginError");
      if (err) err.hidden = true;
    }

    picker.querySelectorAll("[data-workspace]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        selectWorkspace(btn.dataset.workspace);
      });
    });

    switchBtn?.addEventListener("click", showPicker);
  }

  /* ========================================================================
     2. DASHBOARD: BURGER CATEGORY DRAWER, PACK/DOZEN + SUPPLIER, TRASH
     ======================================================================== */
  /* Reusable Burger Category Drawer across Dashboard, Staff Dashboard, On Display & Checkout */
  function attachBurgerCategoryDrawer(shortcutsEl, options) {
    const opts = options || {};
    if (!shortcutsEl || shortcutsEl.dataset.ovBurgerAttached === "1") return;
    shortcutsEl.dataset.ovBurgerAttached = "1";

    const uid = shortcutsEl.id || "cat";
    const bar = document.createElement("div");
    bar.id = "ovBurgerBar_" + uid;
    bar.className = "burger-category-bar";
    bar.innerHTML =
      '<div style="display:flex;align-items:center;gap:0.55rem;flex-wrap:wrap;">' +
      '  <button type="button" class="burger-cat-trigger" id="ovBurgerToggle_' + uid + '" aria-expanded="false" aria-controls="ovBurgerDrawer_' + uid + '">' +
      '    <span class="burger-lines" aria-hidden="true"><i></i><i></i><i></i></span>' +
      '    <span id="ovBurgerLabel_' + uid + '">Categories</span>' +
      "  </button>" +
      '  <button type="button" class="button button-soft button-xs" id="ovBurgerReset_' + uid + '" hidden>Show All</button>' +
      "</div>" +
      (opts.showTrash
        ? '<div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">' +
          '  <button type="button" class="button button-soft button-xs" id="ovOpenTrashButton" data-require-perm="canRemoveProduct">🗑 Resting Phase (Trash)</button>' +
          "</div>"
        : "");

    const drawer = document.createElement("div");
    drawer.id = "ovBurgerDrawer_" + uid;
    drawer.className = "burger-cat-drawer";
    drawer.hidden = true;

    shortcutsEl.parentNode.insertBefore(bar, shortcutsEl);
    shortcutsEl.parentNode.insertBefore(drawer, shortcutsEl);
    shortcutsEl.style.display = "none";

    const toggleBtn = document.getElementById("ovBurgerToggle_" + uid);
    const resetBtn = document.getElementById("ovBurgerReset_" + uid);
    const labelEl = document.getElementById("ovBurgerLabel_" + uid);

    function parseButtonLabelAndCount(btn) {
      let count = null;
      let name = "";
      const countChild = btn.querySelector(".category-count, .shortcut-count, .count-badge, span:last-child");
      if (countChild && btn.children.length >= 2 && /^\d+$/.test((countChild.textContent || "").trim())) {
        count = Number(countChild.textContent.trim());
        const clone = btn.cloneNode(true);
        const last = clone.querySelector(".category-count, .shortcut-count, .count-badge, span:last-child");
        if (last) last.remove();
        name = (clone.textContent || "").trim();
      } else {
        const raw = (btn.dataset.category || btn.textContent || "").trim();
        const m = raw.match(/^(.+?)\s*(?:\((\d+)\)|(\d+))$/);
        if (m) {
          name = m[1].trim();
          count = Number(m[2] || m[3]);
        } else {
          name = raw;
        }
      }
      return { name, count };
    }

    function populateBurgerCategories() {
      const buttons = Array.from(shortcutsEl.querySelectorAll("button")).filter(
        (b) => !b.classList.contains("add-category-shortcut") && !/^\+\s*add/i.test((b.textContent || "").trim())
      );

      const entries = buttons
        .map(function (b) {
          const parsed = parseButtonLabelAndCount(b);
          return {
            el: b,
            name: parsed.name,
            count: parsed.count !== null ? parsed.count : 0,
            active: b.classList.contains("active"),
          };
        })
        .filter((c) => c.name);

      if (!entries.length) {
        drawer.innerHTML = '<p class="form-note" style="margin:0;">No categories available yet.</p>';
        return;
      }

      drawer.innerHTML = "";
      entries.forEach(function (cat) {
        const group = document.createElement("div");
        group.className = "burger-cat-group" + (cat.active ? " is-selected" : "");
        group.setAttribute("role", "button");
        group.setAttribute("tabindex", "0");
        group.innerHTML =
          '<div class="burger-cat-group-head">' +
          "  <span>" + esc(cat.name) + "</span>" +
          '  <span class="burger-cat-count-circle">' + Number(cat.count || 0) + "</span>" +
          "</div>";

        const activateGroup = function () {
          if (cat.el) cat.el.click();
          const isAll = /^all(\s+categories)?$/i.test(cat.name);
          labelEl.textContent = isAll ? "Categories" : "Category: " + cat.name;
          resetBtn.hidden = isAll;
          drawer.hidden = true;
          toggleBtn.setAttribute("aria-expanded", "false");
        };
        group.addEventListener("click", activateGroup);
        group.addEventListener("keydown", function (ev) {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            activateGroup();
          }
        });
        drawer.appendChild(group);
      });
    }

    toggleBtn.addEventListener("click", function () {
      const opening = drawer.hidden;
      drawer.hidden = !opening;
      toggleBtn.setAttribute("aria-expanded", String(opening));
      if (opening) populateBurgerCategories();
    });

    resetBtn.addEventListener("click", function () {
      const allBtn = Array.from(shortcutsEl.querySelectorAll("button")).find((b) =>
        /^all/i.test((b.textContent || "").trim()) || b.dataset.category === ""
      );
      if (allBtn) allBtn.click();
      labelEl.textContent = "Categories";
      resetBtn.hidden = true;
      drawer.hidden = true;
      toggleBtn.setAttribute("aria-expanded", "false");
    });

    if (opts.showTrash) {
      document.getElementById("ovOpenTrashButton")?.addEventListener("click", openTrashDialog);
    }
  }

  function initDashboardOverhaul() {
    if (document.body.dataset.page !== "inventory" && document.body.dataset.page !== "staff-dashboard") return;

    // 2A. Burger-style Collapsible Category Drawer
    const shortcutsEl = document.getElementById("dashboardCategoryShortcuts") || document.getElementById("staffCategoryShortcuts");
    if (shortcutsEl) attachBurgerCategoryDrawer(shortcutsEl, { showTrash: true });

    // 2A-2. Table Header Row above Dashboard Product Table
    const invGrid = document.getElementById("inventoryGrid") || document.getElementById("staffProductGrid");
    if (invGrid && !document.getElementById("ovInvTableHead")) {
      const head = document.createElement("div");
      head.id = "ovInvTableHead";
      head.className = "ov-inv-table-head";
      head.innerHTML =
        "<span>Code</span><span>Product &amp; Category</span><span>Stock &amp; Expiry</span><span>Price</span><span style='text-align:center;'>Actions</span>";
      invGrid.parentNode.insertBefore(head, invGrid);
    }

    // 2A-3. Dashboard Sales Overview Chart (#dashboardSalesChart) — Clear Peso Value Badges
    const dashChart = document.getElementById("dashboardSalesChart");
    if (dashChart) {
      const decorateDashChart = function () {
        dashChart.querySelectorAll(".dashboard-sales-bar-item").forEach(function (col) {
          if (col.querySelector(".dash-bar-amount")) return;
          const bar = col.querySelector(".dashboard-sales-bar");
          if (!bar) return;
          const title = bar.getAttribute("title") || "";
          const match = title.match(/·\s*(.+)$/);
          const amountStr = match ? match[1].trim() : "₱0";
          const isZero = /^₱0(\.00)?$/.test(amountStr);
          if (isZero) bar.classList.add("is-empty-bar");

          const badge = document.createElement("span");
          badge.className = "dash-bar-amount" + (isZero ? " is-zero" : "");
          badge.textContent = amountStr.replace(/\.00$/, "");
          col.prepend(badge);
        });
      };
      new MutationObserver(decorateDashChart).observe(dashChart, { childList: true });
      decorateDashChart();
    }

    // 2B. Pack / Sachet & Per-Dozen Conversion + Supplier Price Comparison + Dairy FIFO
    enhanceProductAndRestockModals();
  }

  function enhanceProductAndRestockModals() {
    // Inject Pack/Dozen + Supplier + Dairy FIFO fields into #productDialog
    const productFormFields = document.querySelector("#productDialog .form-fields");
    if (productFormFields && !document.getElementById("ovPackDozenBox")) {
      const box = document.createElement("div");
      box.id = "ovPackDozenBox";
      box.className = "pack-conversion-box";
      box.innerHTML =
        '<label class="special-check-label" for="ovIsPackProductCheck">' +
        '  <input type="checkbox" id="ovIsPackProductCheck" name="isPackProduct" />' +
        '  <span>Pack / Sachet / Dozen product (sell individual items inside pack)</span>' +
        "</label>" +
        '<div id="ovPackDetailsWrap" class="pack-details-wrap" hidden>' +
        '  <div class="form-pair">' +
        '    <label class="form-field" for="ovPurchaseUnitType">Bought by' +
        '      <select id="ovPurchaseUnitType" name="purchaseUnitType">' +
        '        <option value="pack">Per Pack (e.g. Pancit Canton / Sachet pack)</option>' +
        '        <option value="dozen">Per Dozen (12 pcs / sachets)</option>' +
        '        <option value="piece">Per Piece</option>' +
        "      </select>" +
        "    </label>" +
        '    <label class="form-field" for="ovItemsPerPackInput">Items per pack / dozen' +
        '      <input id="ovItemsPerPackInput" name="itemsPerPack" type="number" min="1" max="1000" step="1" value="12" />' +
        "    </label>" +
        "  </div>" +
        '  <div class="form-pair">' +
        '    <label class="form-field" for="ovPackCostInput">Cost per Pack / Dozen (PHP)' +
        '      <input id="ovPackCostInput" name="packCost" type="number" min="0" step="0.01" placeholder="e.g. 150.00" />' +
        "    </label>" +
        '    <label class="form-field" for="ovSupplierNameInput">Where bought / Supplier' +
        '      <input id="ovSupplierNameInput" name="supplierName" type="text" maxlength="80" placeholder="e.g. Puregold / S&R / Public Market" />' +
        "    </label>" +
        "  </div>" +
        '  <div class="pack-conversion-calc">' +
        '    <div class="pack-calc-tile"><small>Cost / Piece</small><strong id="ovCalcPerPiece">₱0.00</strong></div>' +
        '    <div class="pack-calc-tile"><small>Cost / Pack</small><strong id="ovCalcPerPack">₱0.00</strong></div>' +
        '    <div class="pack-calc-tile"><small>Cost / Dozen (12)</small><strong id="ovCalcPerDozen">₱0.00</strong></div>' +
        "  </div>" +
        "</div>" +
        '<label class="special-check-label" for="ovIsDairyCheck">' +
        '  <input type="checkbox" id="ovIsDairyCheck" name="isDairy" />' +
        '  <span>Dairy item (Auto FIFO — deducts oldest / earliest-expiring batch first)</span>' +
        "</label>";

      const expiryField = document.getElementById("productExpiryField");
      if (expiryField && expiryField.parentElement) {
        expiryField.parentElement.after(box);
      } else {
        productFormFields.appendChild(box);
      }

      const check = document.getElementById("ovIsPackProductCheck");
      const wrap = document.getElementById("ovPackDetailsWrap");
      const unitType = document.getElementById("ovPurchaseUnitType");
      const perPack = document.getElementById("ovItemsPerPackInput");
      const packCost = document.getElementById("ovPackCostInput");
      const catSelect = document.getElementById("productCategoryInput");
      const dairyCheck = document.getElementById("ovIsDairyCheck");

      function recalcPackCosts() {
        const items = Math.max(1, Number(perPack.value) || 1);
        const cost = Math.max(0, Number(packCost.value) || 0);
        const mode = unitType.value;
        let pieceCost = 0;
        let calcPack = 0;
        let calcDozen = 0;
        if (mode === "dozen") {
          pieceCost = cost / 12;
          calcDozen = cost;
          calcPack = pieceCost * items;
        } else if (mode === "piece") {
          pieceCost = cost;
          calcPack = cost * items;
          calcDozen = cost * 12;
        } else {
          pieceCost = cost / items;
          calcPack = cost;
          calcDozen = pieceCost * 12;
        }
        document.getElementById("ovCalcPerPiece").textContent = peso(Math.round(pieceCost * 100));
        document.getElementById("ovCalcPerPack").textContent = peso(Math.round(calcPack * 100));
        document.getElementById("ovCalcPerDozen").textContent = peso(Math.round(calcDozen * 100));
      }

      check.addEventListener("change", () => {
        wrap.hidden = !check.checked;
        if (check.checked) recalcPackCosts();
      });
      unitType.addEventListener("change", () => {
        if (unitType.value === "dozen") perPack.value = "12";
        recalcPackCosts();
      });
      perPack.addEventListener("input", recalcPackCosts);
      packCost.addEventListener("input", recalcPackCosts);

      catSelect?.addEventListener("change", function () {
        if (/dairy|milk/i.test(catSelect.value || "")) {
          dairyCheck.checked = true;
        }
      });
    }

    // Enhance #inventoryAddStockDialog ("Update Stock / Delivery" with Supplier & Price Comparison)
    const addStockForm = document.getElementById("inventoryAddStockForm");
    if (addStockForm && !document.getElementById("ovRestockSupplierWrap")) {
      const heading = document.getElementById("inventoryAddStockHeading");
      if (heading) heading.textContent = "Update Product Stock";
      const submitBtn = document.getElementById("saveInventoryAddStockButton");
      if (submitBtn) submitBtn.textContent = "Update Stock";

      const wrap = document.createElement("div");
      wrap.id = "ovRestockSupplierWrap";
      wrap.className = "pack-conversion-box";
      wrap.innerHTML =
        '<div class="form-pair">' +
        '  <label class="form-field" for="ovRestockUnitMode">Stock Unit' +
        '    <select id="ovRestockUnitMode">' +
        '      <option value="piece">Per Piece / Unit</option>' +
        '      <option value="pack">Per Pack / Sachet Bundle</option>' +
        '      <option value="dozen">Per Dozen (12 pcs)</option>' +
        "    </select>" +
        "  </label>" +
        '  <label class="form-field" for="ovRestockPackSize">Items per Pack' +
        '    <input id="ovRestockPackSize" type="number" min="1" step="1" value="12" />' +
        "  </label>" +
        "</div>" +
        '<div class="form-pair">' +
        '  <label class="form-field" for="ovRestockSupplier">Where bought (Supplier)' +
        '    <input id="ovRestockSupplier" type="text" maxlength="80" placeholder="Store / Supplier name" />' +
        "  </label>" +
        '  <label class="form-field" for="ovRestockCost">Purchase Cost (PHP)' +
        '    <input id="ovRestockCost" type="number" min="0" step="0.01" placeholder="Cost per unit/pack" />' +
        "  </label>" +
        "</div>" +
        '<div id="ovSupplierPriceCompare" class="supplier-compare-box" hidden></div>';

      const expiryField = document.getElementById("inventoryAddStockExpiryField");
      if (expiryField) expiryField.after(wrap);
      else addStockForm.appendChild(wrap);

      const unitModeEl = document.getElementById("ovRestockUnitMode");
      const packSizeEl = document.getElementById("ovRestockPackSize");
      const supplierEl = document.getElementById("ovRestockSupplier");
      const costEl = document.getElementById("ovRestockCost");
      const compareBox = document.getElementById("ovSupplierPriceCompare");

      let cachedPurchases = [];
      let cachedCheapest = null;

      function syncRestockUnitFields() {
        if (!unitModeEl || !packSizeEl) return;
        if (unitModeEl.value === "dozen") {
          packSizeEl.value = "12";
          packSizeEl.disabled = false;
        } else if (unitModeEl.value === "piece") {
          packSizeEl.disabled = true;
        } else {
          packSizeEl.disabled = false;
        }
        renderSupplierComparison();
      }

      function renderSupplierComparison() {
        if (!compareBox) return;
        const enteredCost = Math.max(0, Number(costEl?.value || 0));
        const mode = unitModeEl?.value || "piece";
        const packSize = Math.max(1, Number(packSizeEl?.value || 12));
        const perPieceEntered =
          enteredCost > 0
            ? mode === "dozen"
              ? enteredCost / 12
              : mode === "pack"
                ? enteredCost / packSize
                : enteredCost
            : 0;

        const parts = [];
        if (perPieceEntered > 0) {
          parts.push(
            '<div class="supplier-compare-row">' +
              "<span>This delivery cost / piece</span>" +
              "<strong>" + peso(Math.round(perPieceEntered * 100)) + "</strong>" +
              "</div>"
          );
        }
        const bestCentsVal = Number(cachedCheapest?.unitCostCents || cachedCheapest?.costPerUnitCents || 0);
        if (cachedCheapest && bestCentsVal > 0) {
          const bestCents = bestCentsVal;
          let diffBadge = "";
          if (perPieceEntered > 0) {
            const diffCents = Math.round(perPieceEntered * 100) - bestCents;
            if (diffCents < 0) diffBadge = ' <span class="ov-badge is-green">Cheaper by ' + peso(Math.abs(diffCents)) + "/pc</span>";
            else if (diffCents > 0) diffBadge = ' <span class="ov-badge is-amber">+' + peso(diffCents) + "/pc vs best</span>";
            else diffBadge = ' <span class="ov-badge is-blue">Matches best price</span>';
          }
          parts.push(
            '<div class="supplier-compare-row is-best">' +
              "<span>Best recorded: " + esc(cachedCheapest.supplierName || "Supplier") + diffBadge + "</span>" +
              "<span>" + peso(bestCents) + "/pc</span>" +
              "</div>"
          );
        }
        if (cachedPurchases.length) {
          parts.push(
            cachedPurchases
              .slice(0, 3)
              .map(function (p) {
                const when = p.purchasedAt ? new Date(p.purchasedAt).toLocaleDateString() : "";
                return (
                  '<div class="supplier-compare-row">' +
                  "<span>" + esc(p.supplierName || "Unknown supplier") + (when ? " · " + esc(when) : "") + "</span>" +
                  "<span>" + peso(p.costPerUnitCents || p.unitCostCents || 0) + "/pc</span>" +
                  "</div>"
                );
              })
              .join("")
          );
        }
        if (!parts.length) {
          compareBox.hidden = true;
          compareBox.innerHTML = "";
        } else {
          compareBox.hidden = false;
          compareBox.innerHTML = parts.join("");
        }
      }

      unitModeEl?.addEventListener("change", syncRestockUnitFields);
      packSizeEl?.addEventListener("input", renderSupplierComparison);
      costEl?.addEventListener("input", renderSupplierComparison);

      window.addEventListener("townmart:open-restock", async function (ev) {
        const product = ev.detail?.product;
        cachedPurchases = [];
        cachedCheapest = null;
        if (unitModeEl) unitModeEl.value = product?.purchaseUnitType || (product?.isPackProduct ? "pack" : "piece");
        if (packSizeEl) packSizeEl.value = String(product?.itemsPerPack || 12);
        if (supplierEl) supplierEl.value = product?.supplierName || "";
        if (costEl) costEl.value = "";
        syncRestockUnitFields();
        if (!product?.id || typeof window.getProductPurchases !== "function") return;
        if (compareBox) {
          compareBox.hidden = false;
          compareBox.innerHTML = "<span>Checking supplier price history…</span>";
        }
        try {
          const res = await window.getProductPurchases(product.id);
          cachedPurchases = Array.isArray(res?.purchases) ? res.purchases : [];
          cachedCheapest = res?.bestSupplier || res?.cheapestSupplier || null;
          renderSupplierComparison();
        } catch (_e) {
          renderSupplierComparison();
        }
      });
    }
  }

  /* Soft-Delete Resting Phase (Trash) Modal */
  async function openTrashDialog() {
    let dlg = document.getElementById("ovTrashDialog");
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.id = "ovTrashDialog";
      dlg.className = "app-dialog";
      dlg.style.maxWidth = "680px";
      dlg.style.width = "94vw";
      dlg.innerHTML =
        '<div class="dialog-form">' +
        '  <div class="dialog-heading">' +
        '    <div><p class="eyebrow">RESTING PHASE (30-DAY RECOVERY)</p><h2>Deleted Products &amp; Undo</h2></div>' +
        '    <button type="button" class="dialog-close" id="ovCloseTrashDialog" aria-label="Close">×</button>' +
        "  </div>" +
        '  <div style="display:flex;align-items:center;justify-content:space-between;gap:0.6rem;flex-wrap:wrap;margin-bottom:0.5rem;">' +
        '    <p class="form-note" style="margin:0;">Deleted products rest here for 30 days before permanent removal.</p>' +
        '    <button type="button" class="button button-soft button-xs" id="ovTrashOpenUndoBtn">↺ Recent Actions Undo</button>' +
        "  </div>" +
        '  <div id="ovTrashList" style="display:flex;flex-direction:column;gap:0.55rem;max-height:55vh;overflow-y:auto;"></div>' +
        "</div>";
      document.body.appendChild(dlg);
      dlg.querySelector("#ovCloseTrashDialog").addEventListener("click", () => dlg.close());
      dlg.querySelector("#ovTrashOpenUndoBtn").addEventListener("click", () => {
        dlg.close();
        ov().openRecentActionsDialog?.();
      });
    }
    const list = dlg.querySelector("#ovTrashList");
    list.innerHTML = '<p class="form-note">Loading resting products…</p>';
    dlg.showModal();

    try {
      const items = typeof window.listTrashProducts === "function" ? await window.listTrashProducts() : [];
      if (!items.length) {
        list.innerHTML = '<p class="form-note">No deleted products in the resting phase.</p>';
        return;
      }
      list.innerHTML = items
        .map(function (p) {
          const restUntil = p.restUntil ? new Date(p.restUntil).toLocaleDateString() : "30 days";
          return (
            '<div class="held-order-card">' +
            "  <div>" +
            "    <strong>" + esc(p.name) + "</strong>" +
            '    <div style="font-size:0.76rem;color:var(--ov-muted);">' +
            esc(p.category || "Uncategorized") + " · Stock: " + Number(p.quantity || 0) + " · Auto-purge: " + esc(restUntil) +
            "    </div>" +
            "  </div>" +
            '  <div class="held-order-actions">' +
            '    <button type="button" class="button button-primary button-xs" data-restore-id="' + esc(p.id) + '">↺ Restore</button>' +
            '    <button type="button" class="button button-danger button-xs" data-perm-delete-id="' + esc(p.id) + '">Delete Forever</button>' +
            "  </div>" +
            "</div>"
          );
        })
        .join("");

      list.querySelectorAll("[data-restore-id]").forEach(function (btn) {
        btn.addEventListener("click", async function () {
          btn.disabled = true;
          try {
            await window.restoreTrashProduct(btn.dataset.restoreId);
            ov().showToast?.("Product restored to active inventory.");
            openTrashDialog();
            window.dispatchEvent(new CustomEvent("townmart-data-synced"));
          } catch (err) {
            ov().showToast?.(err.message || "Restore failed.");
            btn.disabled = false;
          }
        });
      });

      list.querySelectorAll("[data-perm-delete-id]").forEach(function (btn) {
        btn.addEventListener("click", async function () {
          const ok = await ov().showConfirmDialog?.({
            eyebrow: "PERMANENT DELETE",
            title: "Delete product forever?",
            message: "This product will be permanently removed and cannot be recovered.",
            confirmLabel: "Delete Forever",
            danger: true,
          });
          if (!ok) return;
          btn.disabled = true;
          try {
            await window.permanentDeleteProduct(btn.dataset.permDeleteId);
            ov().showToast?.("Product permanently deleted.");
            openTrashDialog();
          } catch (err) {
            ov().showToast?.(err.message || "Delete failed.");
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      list.innerHTML = '<p class="form-note">Could not load resting products: ' + esc(err.message || "") + "</p>";
    }
  }

  /* ========================================================================
     3. TAGPUAN INGREDIENT COSTING & SUGGESTED PRICING (products.html)
     ======================================================================== */
  function initTagpuanCosting() {
    const recipeSection = document.getElementById("menuRecipeSection");
    if (!recipeSection || document.getElementById("ovTagpuanCostingCard")) return;

    const card = document.createElement("div");
    card.id = "ovTagpuanCostingCard";
    card.className = "costing-summary-card";
    card.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">' +
      '  <strong style="font-size:0.88rem;">☕ Ingredient Cost &amp; Suggested Pricing</strong>' +
      '  <span class="ov-badge is-amber">Dairy FIFO Active</span>' +
      "</div>" +
      '<div id="ovCostingBreakdown" style="display:flex;flex-direction:column;gap:0.25rem;font-size:0.8rem;color:var(--ov-muted);">' +
      "  Add ingredients above to see per-ingredient cost and suggested customer price." +
      "</div>" +
      '<div class="costing-suggested-price">' +
      '  <span>Total Ingredient Cost: <b id="ovTotalIngredientCost">₱0.00</b></span>' +
      '  <span>Suggested Price (55% margin): <b id="ovSuggestedSellPrice">₱0.00</b></span>' +
      "</div>";

    const leftPhotoCol = document.querySelector("#menuProductDialog .photo-column");
    const sizesContainer = document.getElementById("menuSizesContainer");
    if (leftPhotoCol) leftPhotoCol.appendChild(card);
    else if (sizesContainer) sizesContainer.after(card);
    else recipeSection.appendChild(card);

    let cachedItems = [];
    async function loadInventoryForCosting() {
      const bizId = window.auth?.activeBusinessId || localStorage.getItem("inventoryActiveBusiness") || "";
      if (!bizId || typeof window.loadProductsFromFirestore !== "function") return;
      try {
        cachedItems = await window.loadProductsFromFirestore(bizId);
      } catch (_e) {}
    }

    function convertRecipeAmount(amount, fromUnit, toUnit) {
      const f = String(fromUnit || "").toLowerCase();
      const t = String(toUnit || "").toLowerCase();
      if (!f || !t || f === t) return amount;
      const massG = { g: 1, kg: 1000, oz: 28.35, tbsp: 15, tsp: 5, cup: 120, shot: 18 };
      const volMl = { ml: 1, l: 1000, oz: 29.57, tbsp: 15, tsp: 5, cup: 240, shot: 30, pump: 10 };
      if (massG[f] && massG[t]) return (amount * massG[f]) / massG[t];
      if (volMl[f] && volMl[t]) return (amount * volMl[f]) / volMl[t];
      return amount;
    }

    function computeRecipeCost() {
      const breakdown = document.getElementById("ovCostingBreakdown");
      const totalEl = document.getElementById("ovTotalIngredientCost");
      const suggestedEl = document.getElementById("ovSuggestedSellPrice");
      if (!breakdown || !sizesContainer) return;

      const rows = Array.from(sizesContainer.querySelectorAll(".menu-ingredient-row, .recipe-ingredient-row"));
      if (!rows.length) {
        breakdown.innerHTML = "Add ingredients above to calculate exact recipe cost and suggested selling price.";
        totalEl.textContent = "₱0.00";
        suggestedEl.textContent = "₱0.00";
        return;
      }

      let totalCost = 0;
      const lines = [];
      rows.forEach(function (row) {
        const sel = row.querySelector("select");
        const unitSel = row.querySelector(".menu-ing-unit-select, select[name*='unit']");
        const qtyInput = row.querySelector('input[type="number"]');
        const itemId = sel?.value || "";
        const amount = Number(qtyInput?.value || 0);
        if (!itemId || amount <= 0) return;

        const item = cachedItems.find((i) => String(i.id) === String(itemId));
        if (!item) return;

        const basePrice = Number(item.unitCostCents || item.priceCents || Math.round(Number(item.price || 0) * 100)) / 100;
        const unitAmount = Number(item.unitAmount || item.itemsPerPack || 1) || 1;
        const recipeUnit = unitSel?.value || item.measurementUnit || "";
        const convertedAmt = item.measurementUnit ? convertRecipeAmount(amount, recipeUnit, item.measurementUnit) : amount;
        const costPerMeasure = basePrice / unitAmount;
        const lineCost = costPerMeasure * convertedAmt;
        totalCost += lineCost;

        const isDairy = item.isDairy || /milk|cream|butter|cheese|dairy|yogurt|condensed|evap/i.test((item.name || "") + " " + (item.category || ""));
        lines.push(
          '<div class="costing-summary-row">' +
            "<span>" + esc(item.name) + " (" + amount + (recipeUnit ? " " + esc(recipeUnit) : "") + ")" + (isDairy ? ' <span class="ov-badge is-blue" style="font-size:0.65rem;">FIFO Dairy</span>' : "") + "</span>" +
            "<strong>" + peso(Math.round(lineCost * 100)) + "</strong>" +
            "</div>"
        );
      });

      breakdown.innerHTML = lines.length
        ? lines.join("")
        : "Select inventory ingredients with prices to see exact cost breakdown.";
      const totalCents = Math.round(totalCost * 100);
      const suggestedCents = totalCents > 0 ? Math.round((totalCents / 0.45) / 100) * 100 : 0; // ~55% gross margin rounded to nearest peso
      totalEl.textContent = peso(totalCents);
      suggestedEl.textContent = peso(suggestedCents);
    }

    sizesContainer?.addEventListener("input", computeRecipeCost);
    sizesContainer?.addEventListener("change", computeRecipeCost);
    if (sizesContainer) {
      new MutationObserver(() => setTimeout(computeRecipeCost, 0)).observe(sizesContainer, { childList: true, subtree: true });
    }
    document.getElementById("addMenuProductButton")?.addEventListener("click", () => {
      loadInventoryForCosting().then(computeRecipeCost);
    });
    document.getElementById("editMenuProductButton")?.addEventListener("click", () => {
      loadInventoryForCosting().then(computeRecipeCost);
    });
  }

  /* ========================================================================
     4. CHECKOUT: HOLD, PENDING, VOID, REFUND (checkout.html) — ALL MODALS
     ======================================================================== */
  function initCheckoutOverhaul() {
    if (document.body.dataset.page !== "checkout") return;
    const checkoutShortcuts = document.getElementById("checkoutCategoryShortcuts");
    if (checkoutShortcuts) attachBurgerCategoryDrawer(checkoutShortcuts, { showTrash: false });

    const checkoutGrid = document.getElementById("checkoutProductGrid");
    if (checkoutGrid && !document.getElementById("ovCheckoutTableHead")) {
      const head = document.createElement("div");
      head.id = "ovCheckoutTableHead";
      head.className = "ov-inv-table-head ov-checkout-table-head";
      head.innerHTML =
        "<span>Code</span><span>Product &amp; Category</span><span id='ovCheckoutStockColLabel'>Stock</span><span>Price</span><span style='text-align:center;'>Action</span>";
      checkoutGrid.parentNode.insertBefore(head, checkoutGrid);
    }

    const cartPanel = document.querySelector(".checkout-cart-panel");
    if (!cartPanel || document.getElementById("ovCheckoutOpsBar")) return;

    const opsBar = document.createElement("div");
    opsBar.id = "ovCheckoutOpsBar";
    opsBar.className = "checkout-ops-bar";
    opsBar.innerHTML =
      '<button type="button" class="button button-soft" id="ovHoldOrderBtn" data-require-perm="canCheckout">⏸ Hold Order</button>' +
      '<button type="button" class="button button-soft" id="ovPendingOrderBtn" data-require-perm="canCheckout">⏳ Mark Pending</button>' +
      '<button type="button" class="button button-danger" id="ovVoidCartBtn" data-require-perm="canCheckout">✕ Void</button>' +
      '<button type="button" class="button button-soft" id="ovRefundSaleBtn" data-require-perm="canCheckout">↩ Refund Sale</button>';

    const completeBtn = document.getElementById("completeCheckout");
    if (completeBtn) completeBtn.after(opsBar);
    else cartPanel.appendChild(opsBar);

    const heldPanel = document.createElement("div");
    heldPanel.id = "ovHeldOrdersPanel";
    heldPanel.className = "held-orders-panel";
    heldPanel.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">' +
      '  <strong style="font-size:0.86rem;">Held &amp; Pending Orders</strong>' +
      '  <button type="button" class="button button-soft button-xs" id="ovRefreshHeldBtn">Refresh</button>' +
      "</div>" +
      '<div id="ovHeldOrdersList"><p class="form-note" style="margin:0.4rem 0 0;">No held or pending orders.</p></div>';
    cartPanel.appendChild(heldPanel);

    function scrapeCurrentCart() {
      if (window.TownMartCheckoutBridge && typeof window.TownMartCheckoutBridge.getCartSnapshot === "function") {
        const snap = window.TownMartCheckoutBridge.getCartSnapshot();
        if (snap && Array.isArray(snap.items)) return snap;
      }
      const totalText = document.getElementById("checkoutTotal")?.textContent || "0";
      const totalNum = parseFloat(totalText.replace(/[^0-9.]/g, "")) || 0;
      const rows = Array.from(document.querySelectorAll("#checkoutCartItems > *")).filter(
        (el) => !el.classList.contains("checkout-cart-empty")
      );
      const items = rows.map(function (row) {
        const title = row.querySelector("strong, .cart-item-name, h3")?.textContent?.trim() || row.textContent?.trim().slice(0, 40) || "Item";
        const qtyInput = row.querySelector('input[type="number"]');
        const qty = Number(qtyInput?.value || 1) || 1;
        return { name: title, qty: qty };
      });
      return { items, totalCents: Math.round(totalNum * 100) };
    }

    async function renderHeldOrders() {
      const list = document.getElementById("ovHeldOrdersList");
      if (!list) return;
      try {
        const orders = typeof window.listHeldOrders === "function" ? await window.listHeldOrders() : [];
        const active = orders.filter((o) => ["HELD", "PENDING", "PACKING", "PACKED"].includes(o.status));
        if (!active.length) {
          list.innerHTML = '<p class="form-note" style="margin:0.4rem 0 0;">No held or pending orders.</p>';
          return;
        }
        list.innerHTML = active
          .map(function (o) {
            const displayStatus = o.status === "PACKING" ? "PENDING" : o.status;
            const badgeClass = displayStatus === "COMPLETED" ? "is-green" : displayStatus === "PENDING" ? "is-blue" : "is-amber";
            const itemsSummary = (o.items || []).map((i) => esc(i.name || i.nameSnapshot || "Item") + " ×" + (i.qty || 1)).join(", ");
            return (
              '<div class="held-order-card is-clickable" role="button" tabindex="0" data-resume-order-id="' + esc(o.id) + '" title="Click to load back into checkout">' +
              "  <div class=\"held-order-info\">" +
              '    <strong>' + esc(o.label || "Order") + '</strong> <span class="ov-badge ' + badgeClass + '">' + esc(displayStatus) + "</span>" +
              '    <div style="font-size:0.74rem;color:var(--ov-muted);">' + itemsSummary + " · " + peso(o.totalCents) + "</div>" +
              '    <div style="font-size:0.7rem;color:var(--ov-accent-strong);font-weight:600;margin-top:0.18rem;">↩ Click to resume into checkout</div>' +
              "  </div>" +
              '  <div class="held-order-actions">' +
              (displayStatus !== "PENDING" ? '<button type="button" class="button button-soft button-xs" data-order-status="PENDING" data-order-id="' + esc(o.id) + '">Pending</button>' : "") +
              '    <button type="button" class="button button-primary button-xs" data-order-status="COMPLETED" data-order-id="' + esc(o.id) + '">Done</button>' +
              '    <button type="button" class="button button-danger button-xs" data-order-status="VOIDED" data-order-id="' + esc(o.id) + '">Void</button>' +
              "  </div>" +
              "</div>"
            );
          })
          .join("");

        const activeById = new Map(active.map((o) => [String(o.id), o]));

        async function resumeHeldOrder(orderId) {
          const order = activeById.get(String(orderId));
          if (!order) return;
          const bridge = window.TownMartCheckoutBridge;
          if (!bridge || typeof bridge.restoreCartItems !== "function") {
            ov().showToast?.("Checkout cart is not ready yet.");
            return;
          }
          const restored = bridge.restoreCartItems(order.items || []);
          if (!restored) {
            ov().showToast?.("Could not restore items (products may be out of stock or removed).");
            return;
          }
          try {
            if (navigator.onLine && typeof window.updateHeldOrder === "function") {
              await window.updateHeldOrder(order.id, { status: "COMPLETED" });
            }
          } catch (_e) {}
          renderHeldOrders();
          ov().showToast?.('Loaded "' + (order.label || "Order") + '" into checkout — you can add more items or complete checkout.');
          document.getElementById("checkoutCartItems")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }

        list.querySelectorAll("[data-resume-order-id]").forEach(function (card) {
          card.addEventListener("click", function (ev) {
            if (ev.target.closest("button")) return;
            resumeHeldOrder(card.dataset.resumeOrderId);
          });
          card.addEventListener("keydown", function (ev) {
            if (ev.key === "Enter" || ev.key === " ") {
              ev.preventDefault();
              resumeHeldOrder(card.dataset.resumeOrderId);
            }
          });
        });

        list.querySelectorAll("[data-order-status]").forEach(function (btn) {
          btn.addEventListener("click", async function (ev) {
            ev.stopPropagation();
            const nextStatus = btn.dataset.orderStatus;
            let voidReason = "";
            if (nextStatus === "VOIDED") {
              voidReason = await ov().showInputModal?.({
                eyebrow: "VOID ORDER",
                title: "Void Pending / Held Order",
                label: "Reason for voiding",
                placeholder: "e.g. Customer cancelled order",
                confirmLabel: "Void Order",
                danger: true,
              });
              if (!voidReason) return;
            }
            try {
              await window.updateHeldOrder(btn.dataset.orderId, { status: nextStatus, voidReason });
              ov().showToast?.("Order marked as " + nextStatus + ".");
              renderHeldOrders();
            } catch (err) {
              ov().showToast?.(err.message || "Could not update order.");
            }
          });
        });
      } catch (_e) {
        list.innerHTML = '<p class="form-note" style="margin:0.4rem 0 0;">No held or pending orders yet.</p>';
      }
    }

    async function saveCartWithStatus(status) {
      const cart = scrapeCurrentCart();
      if (!cart.items.length) {
        ov().showToast?.("Add at least one item to the cart first.");
        return;
      }
      const isPending = status === "PENDING";
      const label = await ov().showInputModal?.({
        eyebrow: isPending ? "PENDING CHECKOUT" : "HOLD ORDER",
        title: isPending ? "Save as Pending Checkout" : "Hold Current Order",
        message: isPending
          ? "Mark these products as pending for checkout (e.g. awaiting customer pickup or payment)."
          : "Temporarily park this cart so you can serve the next customer.",
        label: "Order label / Customer name",
        placeholder: isPending ? "e.g. Table 3 / Juan" : "e.g. Basket #2",
        defaultValue: "Order " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        confirmLabel: isPending ? "Save Pending" : "Hold Order",
      });
      if (label === null) return;
      const finalLabel = label || "Order " + new Date().toLocaleTimeString();
      try {
        if (!navigator.onLine) {
          ov().enqueueOfflineOp?.("heldOrder", { label: finalLabel, status, items: cart.items, totalCents: cart.totalCents });
        } else {
          await window.saveHeldOrder({ label: finalLabel, status, items: cart.items, totalCents: cart.totalCents });
          ov().showToast?.("Order saved as " + status + ".");
        }
        document.getElementById("clearCheckout")?.click();
        renderHeldOrders();
      } catch (err) {
        ov().showToast?.(err.message || "Failed to save order.");
      }
    }

    document.getElementById("ovHoldOrderBtn")?.addEventListener("click", () => saveCartWithStatus("HELD"));
    document.getElementById("ovPendingOrderBtn")?.addEventListener("click", () => saveCartWithStatus("PENDING"));
    document.getElementById("ovVoidCartBtn")?.addEventListener("click", async () => {
      const cart = scrapeCurrentCart();
      if (!cart.items.length) {
        ov().showToast?.("Cart is already empty.");
        return;
      }
      const reason = await ov().showInputModal?.({
        eyebrow: "VOID CHECKOUT",
        title: "Void Current Cart",
        label: "Reason for voiding",
        placeholder: "e.g. Wrong item scanned / Customer changed mind",
        confirmLabel: "Void Cart",
        danger: true,
      });
      if (!reason) return;
      try {
        if (navigator.onLine && typeof window.saveHeldOrder === "function") {
          await window.saveHeldOrder({ label: "Voided Cart", status: "VOIDED", items: cart.items, totalCents: cart.totalCents, voidReason: reason });
        }
        document.getElementById("clearCheckout")?.click();
        ov().showToast?.("Checkout voided and logged.");
      } catch (err) {
        ov().showToast?.(err.message || "Could not record void.");
      }
    });

    document.getElementById("ovRefundSaleBtn")?.addEventListener("click", openRefundSaleDialog);
    document.getElementById("ovRefreshHeldBtn")?.addEventListener("click", renderHeldOrders);
    Promise.resolve(window.townMartAuthReady).then(renderHeldOrders);
  }

  async function openRefundSaleDialog() {
    let dlg = document.getElementById("ovRefundDialog");
    if (!dlg) {
      dlg = document.createElement("dialog");
      dlg.id = "ovRefundDialog";
      dlg.className = "app-dialog";
      dlg.style.maxWidth = "640px";
      dlg.style.width = "94vw";
      dlg.innerHTML =
        '<div class="dialog-form">' +
        '  <div class="dialog-heading">' +
        '    <div><p class="eyebrow">CHECKOUT REFUNDS</p><h2>Refund Completed Sale</h2></div>' +
        '    <button type="button" class="dialog-close" id="ovCloseRefundDialog" aria-label="Close">×</button>' +
        "  </div>" +
        '  <p class="form-note">Select a completed checkout below to issue a refund and optionally restock returned items.</p>' +
        '  <div id="ovRefundSalesList" style="display:flex;flex-direction:column;gap:0.55rem;max-height:55vh;overflow-y:auto;"></div>' +
        "</div>";
      document.body.appendChild(dlg);
      dlg.querySelector("#ovCloseRefundDialog").addEventListener("click", () => dlg.close());
    }
    const list = dlg.querySelector("#ovRefundSalesList");
    list.innerHTML = '<p class="form-note">Loading recent checkouts…</p>';
    dlg.showModal();

    try {
      const res = typeof window.apiRequest === "function" ? await window.apiRequest("/api/sales") : { sales: [] };
      const sales = (res.sales || []).slice().reverse().slice(0, 25);
      if (!sales.length) {
        list.innerHTML = '<p class="form-note">No completed checkouts found.</p>';
        return;
      }
      list.innerHTML = sales
        .map(function (s) {
          const itemsStr = (s.items || []).map((i) => esc(i.nameSnapshot || i.name || "Item") + " ×" + (i.qty || 1)).join(", ");
          const status = s.status || "COMPLETED";
          return (
            '<div class="held-order-card">' +
            "  <div>" +
            '    <strong>' + peso(s.totalCents) + '</strong> <span class="ov-badge ' + (status === "REFUNDED" ? "is-red" : "is-green") + '">' + esc(status) + "</span>" +
            '    <div style="font-size:0.75rem;color:var(--ov-muted);">' + itemsStr + " · " + new Date(s.timestamp).toLocaleString() + "</div>" +
            "  </div>" +
            (status === "REFUNDED" || status === "VOIDED"
              ? ""
              : '<button type="button" class="button button-danger button-xs" data-refund-sale-id="' + esc(s.id) + '" data-refund-cents="' + Number(s.totalCents || 0) + '">↩ Refund</button>') +
            "</div>"
          );
        })
        .join("");

      list.querySelectorAll("[data-refund-sale-id]").forEach(function (btn) {
        btn.addEventListener("click", async function () {
          const reason = await ov().showInputModal?.({
            eyebrow: "PROCESS REFUND",
            title: "Refund Completed Sale",
            label: "Reason for refund",
            placeholder: "e.g. Damaged item / Wrong product",
            confirmLabel: "Continue",
            danger: true,
          });
          if (!reason) return;
          const restock = await ov().showConfirmDialog?.({
            eyebrow: "RESTOCK ITEMS",
            title: "Return items to inventory?",
            message: "Choose 'Restock' to add the refunded quantities back into inventory stock.",
            confirmLabel: "Restock Items",
            cancelLabel: "Don't Restock",
          });
          btn.disabled = true;
          try {
            await window.refundSale(btn.dataset.refundSaleId, {
              reason: reason,
              restockItems: Boolean(restock),
              refundCents: Number(btn.dataset.refundCents || 0),
            });
            ov().showToast?.("Refund processed" + (restock ? " and items restocked." : "."));
            openRefundSaleDialog();
          } catch (err) {
            ov().showToast?.(err.message || "Refund failed.");
            btn.disabled = false;
          }
        });
      });
    } catch (err) {
      list.innerHTML = '<p class="form-note">Could not load sales: ' + esc(err.message || "") + "</p>";
    }
  }

  /* ========================================================================
     5. HISTORY TABLE + TACTILE 3D ROCKER SWITCH (history.html & admin-panel)
     ======================================================================== */
  function initHistoryOverhaul(containerId, listId) {
    const listEl = document.getElementById(listId);
    if (!listEl) return;
    const hostCard = listEl.closest(".history-card");
    if (!hostCard || hostCard.querySelector(".history-mode-bar")) return;

    const modeBar = document.createElement("div");
    modeBar.className = "history-mode-bar";
    modeBar.innerHTML =
      '<div class="history-mode-copy">' +
      '  <strong class="ov-history-mode-title">Inventory Activity Table</strong>' +
      '  <small class="ov-history-mode-sub">Switch to Transactions to inspect previous checkouts with highlighted products.</small>' +
      "</div>" +
      '<div style="display:flex;align-items:center;gap:0.85rem;flex-wrap:wrap;">' +
      '  <button type="button" class="button button-soft button-xs ov-history-undo-btn">↺ Undo Removed / Recent</button>' +
      '  <div class="rocker-switch-wrap">' +
      '    <span class="rocker-side-label is-active" data-rocker-mode="history">Activity</span>' +
      '    <button type="button" class="tactile-rocker" role="switch" aria-checked="false" aria-label="Switch between Activity History and Checkout Transactions">' +
      '      <span class="tactile-rocker-cap">' +
      '        <span class="tactile-rocker-half is-left" aria-hidden="true">○</span>' +
      '        <span class="tactile-rocker-half is-right" aria-hidden="true">—</span>' +
      "      </span>" +
      "    </button>" +
      '    <span class="rocker-side-label" data-rocker-mode="transactions">Transactions</span>' +
      "  </div>" +
      "</div>";

    listEl.parentNode.insertBefore(modeBar, listEl);
    modeBar.querySelector(".ov-history-undo-btn")?.addEventListener("click", () => {
      ov().openRecentActionsDialog?.();
    });

    const tableContainer = document.createElement("div");
    tableContainer.className = "ov-table-wrap";
    tableContainer.style.display = "none";
    listEl.parentNode.insertBefore(tableContainer, listEl);

    const rocker = modeBar.querySelector(".tactile-rocker");
    const leftLabel = modeBar.querySelector('[data-rocker-mode="history"]');
    const rightLabel = modeBar.querySelector('[data-rocker-mode="transactions"]');
    const titleEl = modeBar.querySelector(".ov-history-mode-title");
    const subEl = modeBar.querySelector(".ov-history-mode-sub");

    let mode = "history";

    async function renderActiveTable() {
      const isTx = mode === "transactions";
      rocker.setAttribute("aria-checked", String(isTx));
      leftLabel.classList.toggle("is-active", !isTx);
      rightLabel.classList.toggle("is-active", isTx);
      titleEl.textContent = isTx ? "Checkout Transactions" : "Inventory Activity Table";
      subEl.textContent = isTx
        ? "Previous checkouts with highlighted products, totals, and refund status."
        : "Normalized table of stock updates, edits, and store activity.";

      listEl.style.display = "none";
      const emptyEl = hostCard.querySelector(".empty-history");
      if (emptyEl) emptyEl.hidden = true;
      tableContainer.style.display = "block";
      tableContainer.innerHTML = '<p class="form-note" style="padding:1rem;">Loading records…</p>';

      try {
        if (isTx) {
          const res = typeof window.apiRequest === "function" ? await window.apiRequest("/api/sales") : { sales: [] };
          const sales = (res.sales || []).slice().reverse();
          if (!sales.length) {
            tableContainer.innerHTML = '<p class="form-note" style="padding:1rem;">No checkout transactions recorded yet.</p>';
            return;
          }
          tableContainer.innerHTML =
            '<table class="ov-data-table">' +
            "  <thead><tr><th>Date &amp; Time</th><th>Products Sold</th><th>Cashier / Staff</th><th>Status</th><th>Total</th></tr></thead>" +
            "  <tbody>" +
            sales
              .slice(0, 100)
              .map(function (s) {
                const pills = (s.items || [])
                  .map(
                    (it) =>
                      '<span class="tx-product-pill">' +
                      esc(it.nameSnapshot || it.name || "Product") +
                      " × " +
                      Number(it.qty || it.quantity || 1) +
                      "</span>"
                  )
                  .join("");
                const status = s.status || "COMPLETED";
                const badgeCls = status === "REFUNDED" || status === "VOIDED" ? "is-red" : status === "PACKING" ? "is-blue" : "is-green";
                return (
                  "<tr>" +
                  "  <td style='white-space:nowrap;'>" + esc(new Date(s.timestamp).toLocaleString()) + "</td>" +
                  '  <td><div class="tx-product-pills">' + (pills || '<span class="tx-product-pill">Checkout</span>') + "</div></td>" +
                  "  <td>" + esc(s.userName || "Staff") + "</td>" +
                  '  <td><span class="ov-badge ' + badgeCls + '">' + esc(status) + "</span></td>" +
                  "  <td><strong>" + peso(s.totalCents) + "</strong></td>" +
                  "</tr>"
                );
              })
              .join("") +
            "  </tbody>" +
            "</table>";
        } else {
          const filtersBox = hostCard.querySelector(".history-filters");
          const searchVal = (filtersBox?.querySelector('input[type="search"]')?.value || "").trim();
          const userVal = (filtersBox?.querySelector('select[id*="User"]')?.value || "").trim();
          const actionVal = (filtersBox?.querySelector('select[id*="Type"]')?.value || "").trim();
          const fromVal = (filtersBox?.querySelector('input[id*="DateFrom"]')?.value || "").trim();
          const toVal = (filtersBox?.querySelector('input[id*="DateTo"]')?.value || "").trim();
          const qs = new URLSearchParams({ limit: "120" });
          if (searchVal) qs.set("search", searchVal);
          if (userVal) qs.set("user", userVal);
          if (actionVal) qs.set("action", actionVal);
          if (fromVal) qs.set("from", fromVal);
          if (toVal) qs.set("to", toVal);

          const res = typeof window.apiRequest === "function" ? await window.apiRequest("/api/history?" + qs.toString()) : { entries: [] };
          const entries = (res.entries || []).slice().sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));
          if (!entries.length) {
            tableContainer.innerHTML = '<p class="form-note" style="padding:1rem;">No activity records match your filters.</p>';
            return;
          }
          tableContainer.innerHTML =
            '<table class="ov-data-table">' +
            "  <thead><tr><th>Date &amp; Time</th><th>Action</th><th>Details</th><th>User</th><th>Role</th></tr></thead>" +
            "  <tbody>" +
            entries
              .slice(0, 120)
              .map(function (e) {
                const act = String(e.action || "ACTIVITY").replace(/_/g, " ");
                const cls = /DELETE|VOID|REFUND|OUT/i.test(act) ? "is-red" : /ADD|IN|RESTORE|CHECKOUT/i.test(act) ? "is-green" : "is-blue";
                return (
                  "<tr>" +
                  "  <td style='white-space:nowrap;'>" + esc(new Date(e.timestamp || Date.now()).toLocaleString()) + "</td>" +
                  '  <td><span class="ov-badge ' + cls + '">' + esc(act) + "</span></td>" +
                  "  <td>" + esc(e.details || "") + "</td>" +
                  "  <td>" + esc(e.userName || e.actor || "User") + "</td>" +
                  "  <td>" + esc(e.role || "") + "</td>" +
                  "</tr>"
                );
              })
              .join("") +
            "  </tbody>" +
            "</table>";
        }
      } catch (err) {
        tableContainer.innerHTML = '<p class="form-note" style="padding:1rem;">Unable to load table: ' + esc(err.message || "") + "</p>";
      }
    }

    function setMode(next) {
      mode = next;
      renderActiveTable();
    }

    rocker.addEventListener("click", () => setMode(mode === "history" ? "transactions" : "history"));
    leftLabel.addEventListener("click", () => setMode("history"));
    rightLabel.addEventListener("click", () => setMode("transactions"));

    const filterInputs = hostCard.querySelectorAll(".history-filters input, .history-filters select");
    filterInputs.forEach((inp) => {
      inp.addEventListener("input", renderActiveTable);
      inp.addEventListener("change", renderActiveTable);
    });

    Promise.resolve(window.townMartAuthReady).then(renderActiveTable);
    window.addEventListener("townmart-data-synced", renderActiveTable);
  }

  /* ========================================================================
     6. OWNER PANEL: DONEZO KPI STRIP, SALES CHART LABELS, STAFF SALES REPORT,
        STAFF PERMISSIONS, DATABASE ACCESS & 24H CLOUD BACKUP
     ======================================================================== */
  function initOwnerPanelOverhaul() {
    if (document.body.dataset.page !== "panel") return;

    // 6A. Enhance Sales Chart bars with clear amount indicators
    const salesChart = document.getElementById("salesChart");
    if (salesChart) {
      const decorateChart = function () {
        salesChart.querySelectorAll(".sales-chart-column").forEach(function (col) {
          if (col.querySelector(".sales-bar-amount")) return;
          const bar = col.querySelector(".sales-chart-bar");
          if (!bar) return;
          const title = bar.getAttribute("title") || "";
          const match = title.match(/:\s*(.+)$/);
          const amountStr = match ? match[1].trim() : "₱0";
          const isZero = !bar.style.height || bar.style.height === "0px" || /^₱0(\.00)?$/.test(amountStr);
          if (isZero) bar.classList.add("is-empty-bar");

          const badge = document.createElement("span");
          badge.className = "sales-bar-amount" + (isZero ? " is-zero" : "");
          badge.textContent = amountStr.replace(/\.00$/, "");
          col.prepend(badge);
        });
      };
      const obs = new MutationObserver(decorateChart);
      obs.observe(salesChart, { childList: true });
      decorateChart();
    }

    // 6B. Donezo-style KPI Summary Strip & Staff Sales Performance Report
    const reportsView = document.getElementById("reportsView");
    if (reportsView && !document.getElementById("ovKpiStrip")) {
      const kpiStrip = document.createElement("div");
      kpiStrip.id = "ovKpiStrip";
      kpiStrip.className = "ov-kpi-strip";
      kpiStrip.innerHTML =
        '<div class="ov-kpi-card is-featured">' +
        '  <div class="ov-kpi-head"><span>Total Sales</span><span class="ov-kpi-arrow">↗</span></div>' +
        '  <div class="ov-kpi-value" id="ovKpiTotalSales">₱0.00</div>' +
        '  <div class="ov-kpi-sub" id="ovKpiSalesSub">Active workspace revenue</div>' +
        "</div>" +
        '<div class="ov-kpi-card">' +
        '  <div class="ov-kpi-head"><span>Total Orders</span><span class="ov-kpi-arrow">↗</span></div>' +
        '  <div class="ov-kpi-value" id="ovKpiTotalOrders">0</div>' +
        '  <div class="ov-kpi-sub">Completed checkouts</div>' +
        "</div>" +
        '<div class="ov-kpi-card">' +
        '  <div class="ov-kpi-head"><span>Active Products</span><span class="ov-kpi-arrow">↗</span></div>' +
        '  <div class="ov-kpi-value" id="ovKpiProducts">0</div>' +
        '  <div class="ov-kpi-sub">Tracked in inventory</div>' +
        "</div>" +
        '<div class="ov-kpi-card">' +
        '  <div class="ov-kpi-head"><span>Top Staff Seller</span><span class="ov-kpi-arrow">★</span></div>' +
        '  <div class="ov-kpi-value" id="ovKpiTopStaff" style="font-size:1.25rem;">—</div>' +
        '  <div class="ov-kpi-sub" id="ovKpiTopStaffSub">Units sold leader</div>' +
        "</div>";

      const reportTop = reportsView.querySelector(".report-page-top");
      if (reportTop) reportTop.after(kpiStrip);

      // Staff Sales Performance Report Section
      const staffSection = document.createElement("section");
      staffSection.id = "ovStaffSalesReport";
      staffSection.className = "sales-report-box staff-sales-report-box";
      staffSection.innerHTML =
        '<div class="daily-top-product-header">' +
        "  <div>" +
        '    <p class="eyebrow">TEAM PERFORMANCE</p>' +
        "    <h2>Staff Sales Performance Report</h2>" +
        '    <p class="business-summary-meta">Ranked by total products/units sold and checkout revenue per staff member.</p>' +
        "  </div>" +
        '  <label class="top-selling-filter" for="ovStaffSalesRange">Date range' +
        '    <select id="ovStaffSalesRange">' +
        '      <option value="day">Today</option>' +
        '      <option value="7">Last 7 days</option>' +
        '      <option value="30" selected>Last 30 days</option>' +
        '      <option value="all">All Time</option>' +
        "    </select>" +
        "  </label>" +
        "</div>" +
        '<div class="staff-sales-list" id="ovStaffSalesList"><p class="form-note">Loading staff performance…</p></div>';

      const summaryReport = document.getElementById("businessSummaryReport");
      if (summaryReport) summaryReport.before(staffSection);
      else reportsView.appendChild(staffSection);

      async function loadKpisAndStaffReport() {
        try {
          const range = document.getElementById("ovStaffSalesRange")?.value || "30";
          const [salesRes, prodRes, staffRes] = await Promise.all([
            window.apiRequest?.("/api/sales").catch(() => ({ sales: [] })),
            window.apiRequest?.("/api/products").catch(() => ({ products: [] })),
            window.getStaffSalesReport?.(range).catch(() => ({ staffSales: [] })),
          ]);
          const sales = salesRes?.sales || [];
          const products = prodRes?.products || [];
          const staffSales = (staffRes?.staffSales || []).filter((row) => {
            const r = String(row.role || "").trim().toLowerCase();
            return r === "staff" || r === "manager";
          });

          const activeSales = sales.filter((s) => String(s.status || "COMPLETED").toUpperCase() !== "VOIDED");
          const totalCents = activeSales.reduce((sum, s) => sum + Math.max(0, Number(s.totalCents || 0) - Number(s.refundedCents || 0)), 0);
          document.getElementById("ovKpiTotalSales").textContent = peso(totalCents);
          document.getElementById("ovKpiTotalOrders").textContent = String(activeSales.length);
          document.getElementById("ovKpiProducts").textContent = String(products.length);

          const leader = staffSales[0];
          document.getElementById("ovKpiTopStaff").textContent = leader ? leader.userName : "—";
          document.getElementById("ovKpiTopStaffSub").textContent = leader
            ? leader.unitsSold + " items · " + peso(leader.totalCents)
            : "No staff sales yet";

          const listEl = document.getElementById("ovStaffSalesList");
          if (!staffSales.length) {
            listEl.innerHTML = '<p class="form-note">No staff sales recorded for this date range yet.</p>';
            return;
          }
          const maxUnits = Math.max(1, ...staffSales.map((s) => Number(s.unitsSold || 0)));
          listEl.innerHTML = staffSales
            .map(function (row, idx) {
              const pct = Math.max(6, Math.round((Number(row.unitsSold || 0) / maxUnits) * 100));
              return (
                '<div class="staff-sales-row' + (idx === 0 ? " is-top" : "") + '">' +
                '  <span class="staff-sales-rank">#' + (idx + 1) + "</span>" +
                "  <div><strong>" + esc(row.userName || "Staff") + "</strong><br><small style='color:var(--ov-muted);'>" + esc(row.role || "Staff") + " · " + Number(row.orderCount || 0) + " orders</small></div>" +
                '  <div class="staff-sales-bar-track"><div class="staff-sales-bar-fill" style="width:' + pct + '%;"></div></div>' +
                '  <div class="staff-sales-metrics"><strong>' + Number(row.unitsSold || 0) + ' items</strong><small>' + peso(row.totalCents) + "</small></div>" +
                "</div>"
              );
            })
            .join("");
        } catch (_e) {}
      }

      document.getElementById("ovStaffSalesRange")?.addEventListener("change", loadKpisAndStaffReport);
      document.getElementById("refreshReportButton")?.addEventListener("click", loadKpisAndStaffReport);
      Promise.resolve(window.townMartAuthReady).then(loadKpisAndStaffReport);
    }

    // 6C. Database Access & 24h Cloud Backup Nav & View
    initDatabaseAccessView();

    // 6D. Panel History Table + Rocker Switch
    initHistoryOverhaul("historyView", "panelHistoryList");
  }

  function initDatabaseAccessView() {
    const nav = document.querySelector(".admin-nav");
    const main = document.querySelector(".admin-main");
    if (!nav || !main || document.getElementById("panelDatabaseNavButton")) return;

    const btn = document.createElement("button");
    btn.className = "admin-nav-button";
    btn.id = "panelDatabaseNavButton";
    btn.type = "button";
    btn.dataset.panelTarget = "databaseView";
    btn.innerHTML =
      '<span class="sidebar-nav-icon" aria-hidden="true">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>' +
      "</span>Database &amp; Backups";
    nav.appendChild(btn);

    const view = document.createElement("section");
    view.className = "admin-view";
    view.id = "databaseView";
    view.dataset.panelView = "";
    view.hidden = true;
    view.innerHTML =
      '<div class="admin-page-heading">' +
      "  <div>" +
      '    <p class="eyebrow">NORMALIZED D1 DATABASE &amp; AUTOMATION</p>' +
      "    <h1>Database Access &amp; 24h Cloud Backups</h1>" +
      "    <p>Inspect normalized tables, search records, and manage automated 24-hour cloud backups.</p>" +
      "  </div>" +
      '  <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">' +
      '    <button class="button button-primary" id="ovTriggerBackupBtn" type="button">☁ Run Cloud Backup Now</button>' +
      '    <button class="button button-soft" id="ovRefreshDbBtn" type="button">Refresh Tables</button>' +
      "  </div>" +
      "</div>" +
      '<section class="settings-card" style="margin-bottom:1rem;">' +
      '  <div class="settings-card-heading"><div><h2>Automated 24-Hour Cloud Backups</h2><p>Cloudflare Workers Cron runs every 24 hours at 00:00 UTC and stores snapshots safely in D1.</p></div></div>' +
      '  <div id="ovCloudBackupsList"><p class="form-note">Loading cloud backups…</p></div>' +
      "</section>" +
      '<section class="settings-card">' +
      '  <div class="settings-card-heading"><div><h2>Normalized Database Explorer</h2><p>Select any table below to inspect live records.</p></div></div>' +
      '  <div class="db-tables-grid" id="ovDbTablesGrid"><p class="form-note">Loading tables…</p></div>' +
      '  <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;margin-bottom:0.75rem;flex-wrap:wrap;">' +
      '    <strong id="ovDbActiveTableTitle">Select a table</strong>' +
      '    <input id="ovDbTableSearch" type="search" placeholder="Filter rows…" style="max-width:260px;" />' +
      "  </div>" +
      '  <div class="ov-table-wrap" id="ovDbTableRowsWrap"><p class="form-note" style="padding:1rem;">Click a table above to inspect its rows.</p></div>' +
      "</section>";
    main.appendChild(view);

    let activeTable = "";

    async function loadBackups() {
      const box = document.getElementById("ovCloudBackupsList");
      if (!box) return;
      try {
        const res = await window.listCloudBackups?.();
        const backups = Array.isArray(res) ? res : (res?.backups || []);
        if (!backups.length) {
          box.innerHTML = '<p class="form-note">No cloud backups yet. Click "Run Cloud Backup Now" to create your first snapshot.</p>';
          return;
        }
        box.innerHTML =
          '<div class="ov-table-wrap"><table class="ov-data-table"><thead><tr><th>Created</th><th>Trigger</th><th>Size</th><th>Action</th></tr></thead><tbody>' +
          backups
            .map(
              (b) =>
                "<tr>" +
                "<td>" + esc(new Date(b.createdAt).toLocaleString()) + "</td>" +
                '<td><span class="ov-badge ' + (b.triggerType === "SCHEDULED_24H" ? "is-green" : "is-blue") + '">' + esc(b.triggerType) + "</span></td>" +
                "<td>" + Math.max(1, Math.round(Number(b.sizeBytes || 0) / 1024)) + " KB</td>" +
                '<td><button type="button" class="button button-soft button-xs" data-download-backup="' + esc(b.id) + '">Download JSON</button></td>' +
                "</tr>"
            )
            .join("") +
          "</tbody></table></div>";

        box.querySelectorAll("[data-download-backup]").forEach(function (dlBtn) {
          dlBtn.addEventListener("click", async function () {
            try {
              const data = await window.downloadCloudBackup(dlBtn.dataset.downloadBackup);
              const blob = new Blob([JSON.stringify(data.snapshot || data, null, 2)], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = "townmart-backup-" + dlBtn.dataset.downloadBackup + ".json";
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            } catch (err) {
              ov().showToast?.(err.message || "Download failed.");
            }
          });
        });
      } catch (err) {
        box.innerHTML = '<p class="form-note">Could not load backups: ' + esc(err.message || "") + "</p>";
      }
    }

    async function loadTableRows(tableName) {
      activeTable = tableName;
      const title = document.getElementById("ovDbActiveTableTitle");
      const wrap = document.getElementById("ovDbTableRowsWrap");
      const search = document.getElementById("ovDbTableSearch")?.value || "";
      if (title) title.textContent = "Table: " + tableName;
      if (wrap) wrap.innerHTML = '<p class="form-note" style="padding:1rem;">Loading rows…</p>';

      document.querySelectorAll(".db-table-pill").forEach((p) => p.classList.toggle("is-active", p.dataset.table === tableName));

      try {
        const res = await window.queryDbTable?.(tableName, { limit: 50, search });
        const rows = res?.rows || [];
        if (!rows.length) {
          wrap.innerHTML = '<p class="form-note" style="padding:1rem;">No rows found in ' + esc(tableName) + ".</p>";
          return;
        }
        const cols = Object.keys(rows[0]).filter((c) => !/password_hash|token_hash|snapshot_json/i.test(c));
        wrap.innerHTML =
          '<table class="ov-data-table"><thead><tr>' +
          cols.map((c) => "<th>" + esc(c) + "</th>").join("") +
          "</tr></thead><tbody>" +
          rows
            .map(
              (r) =>
                "<tr>" +
                cols
                  .map((c) => {
                    const val = r[c];
                    const txt = val === null || val === undefined ? "—" : typeof val === "object" ? JSON.stringify(val) : String(val);
                    return "<td title='" + esc(txt) + "'>" + esc(txt.length > 72 ? txt.slice(0, 72) + "…" : txt) + "</td>";
                  })
                  .join("") +
                "</tr>"
            )
            .join("") +
          "</tbody></table>";
      } catch (err) {
        wrap.innerHTML = '<p class="form-note" style="padding:1rem;">Error loading table: ' + esc(err.message || "") + "</p>";
      }
    }

    async function loadDbTables() {
      const grid = document.getElementById("ovDbTablesGrid");
      if (!grid) return;
      try {
        const res = await window.listDbTables?.();
        const tables = Array.isArray(res) ? res : (res?.tables || []);
        if (!tables.length) {
          grid.innerHTML = '<p class="form-note">No tables accessible.</p>';
          return;
        }
        grid.innerHTML = tables
          .map(
            (t) =>
              '<button type="button" class="db-table-pill" data-table="' + esc(t.name) + '">' +
              "<strong>" + esc(t.name) + "</strong>" +
              "<small>" + Number(t.rowCount || 0) + " rows</small>" +
              "</button>"
          )
          .join("");
        grid.querySelectorAll(".db-table-pill").forEach((pill) => {
          pill.addEventListener("click", () => loadTableRows(pill.dataset.table));
        });
        if (!activeTable && tables[0]) loadTableRows(tables[0].name);
      } catch (err) {
        const msg = err?.status === 404
          ? "Database endpoint not found on the live API yet. Deploy the updated Cloudflare Worker (`wrangler deploy`) to activate live Database Explorer."
          : (err?.message || "Unable to access database.");
        grid.innerHTML = '<p class="form-note">' + esc(msg) + "</p>";
      }
    }

    btn.addEventListener("click", function () {
      document.querySelectorAll(".admin-nav-button").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll("[data-panel-view]").forEach((v) => {
        const active = v.id === "databaseView";
        v.hidden = !active;
        v.classList.toggle("active", active);
      });
      const sidebar = document.getElementById("panelSidebar");
      const backdrop = document.getElementById("panelSidebarBackdrop");
      const menuBtn = document.getElementById("panelMenuToggle");
      if (sidebar) sidebar.classList.remove("open");
      if (backdrop) backdrop.hidden = true;
      if (menuBtn) menuBtn.setAttribute("aria-expanded", "false");
      loadDbTables();
      loadBackups();
    });

    nav.addEventListener("click", function (ev) {
      const clickedBtn = ev.target.closest(".admin-nav-button");
      if (clickedBtn && clickedBtn !== btn) {
        btn.classList.remove("active");
        view.hidden = true;
        view.classList.remove("active");
      }
    });

    document.getElementById("ovRefreshDbBtn")?.addEventListener("click", () => {
      loadDbTables();
      loadBackups();
    });

    document.getElementById("ovTriggerBackupBtn")?.addEventListener("click", async function () {
      const triggerBtn = this;
      triggerBtn.disabled = true;
      triggerBtn.textContent = "Backing up…";
      try {
        await window.triggerCloudBackup?.();
        ov().showToast?.("Cloud backup created and saved.");
        loadBackups();
      } catch (err) {
        ov().showToast?.(err.message || "Backup failed.");
      } finally {
        triggerBtn.disabled = false;
        triggerBtn.textContent = "☁ Run Cloud Backup Now";
      }
    });

    document.getElementById("ovDbTableSearch")?.addEventListener("input", () => {
      if (activeTable) loadTableRows(activeTable);
    });
  }

  /* Daily Product Demand — Interactive Day Buttons (Mon–Sun) + Modal of ALL Products Sold That Day */
  function initDailyDemandDayButtons() {
    const section = document.getElementById("dailyTopProductSection");
    if (!section || document.getElementById("ovDailyDemandButtons")) return;

    const btnStrip = document.createElement("div");
    btnStrip.id = "ovDailyDemandButtons";
    btnStrip.className = "daily-demand-day-buttons";
    const listEl = document.getElementById("dailyTopProductList");
    if (listEl) listEl.before(btnStrip);
    else section.appendChild(btnStrip);

    function openDayProductsModal(dayInfo) {
      let dlg = document.getElementById("ovDayDemandModal");
      if (!dlg) {
        dlg = document.createElement("dialog");
        dlg.id = "ovDayDemandModal";
        dlg.className = "app-dialog";
        dlg.style.maxWidth = "640px";
        dlg.style.width = "94vw";
        dlg.innerHTML =
          '<div class="dialog-form">' +
          '  <div class="dialog-heading">' +
          '    <div><p class="eyebrow">DAILY PRODUCT BREAKDOWN</p><h2 id="ovDayDemandTitle">Products Sold</h2></div>' +
          '    <button type="button" class="dialog-close" id="ovCloseDayDemand" aria-label="Close">×</button>' +
          "  </div>" +
          '  <p class="form-note" id="ovDayDemandSub"></p>' +
          '  <div class="ov-table-wrap" id="ovDayDemandBody" style="max-height:55vh;overflow-y:auto;"></div>' +
          "</div>";
        document.body.appendChild(dlg);
        dlg.querySelector("#ovCloseDayDemand").addEventListener("click", () => dlg.close());
      }
      dlg.querySelector("#ovDayDemandTitle").textContent = dayInfo.weekday + " · " + dayInfo.dateLabel;
      dlg.querySelector("#ovDayDemandSub").textContent =
        dayInfo.totalUnits + " total units sold · " + peso(dayInfo.totalCents) + " across " + dayInfo.products.length + " product(s).";

      const body = dlg.querySelector("#ovDayDemandBody");
      if (!dayInfo.products.length) {
        body.innerHTML = '<p class="form-note" style="padding:1rem;">No products were sold on this day.</p>';
      } else {
        body.innerHTML =
          '<table class="ov-data-table"><thead><tr><th>#</th><th>Product</th><th>Units Sold</th><th>Share</th><th>Sales</th></tr></thead><tbody>' +
          dayInfo.products
            .map(function (p, idx) {
              const share = dayInfo.totalUnits > 0 ? Math.round((p.qty / dayInfo.totalUnits) * 100) : 0;
              return (
                "<tr>" +
                "<td><strong>#" + (idx + 1) + "</strong></td>" +
                "<td><strong>" + esc(p.name) + "</strong></td>" +
                "<td>" + p.qty + "</td>" +
                '<td><span class="ov-badge is-green">' + share + "%</span></td>" +
                "<td><strong>" + peso(p.cents) + "</strong></td>" +
                "</tr>"
              );
            })
            .join("") +
          "</tbody></table>";
      }
      dlg.showModal();
    }

    async function renderDayButtons() {
      const rangeDays = Math.min(14, Math.max(7, Number(document.getElementById("dailyShareRange")?.value || 7)));
      let sales = [];
      try {
        const res = await window.apiRequest?.("/api/sales");
        sales = (res?.sales || []).filter((s) => String(s.status || "COMPLETED").toUpperCase() !== "VOIDED");
      } catch (_e) {}

      const manilaDay = (d) =>
        new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(d));
      const todayStr = manilaDay(new Date());
      const baseDate = new Date(todayStr + "T00:00:00");

      const days = [];
      for (let i = rangeDays - 1; i >= 0; i--) {
        const dt = new Date(baseDate);
        dt.setDate(baseDate.getDate() - i);
        const key = manilaDay(dt);
        const weekday = new Intl.DateTimeFormat("en", { weekday: "short" }).format(dt);
        const dateLabel = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(dt);
        const prodMap = new Map();
        let totalUnits = 0;
        let totalCents = 0;

        sales.forEach(function (s) {
          if (manilaDay(s.timestamp || s.date || Date.now()) !== key) return;
          (s.items || []).forEach(function (it) {
            const name = it.nameSnapshot || it.name || "Product";
            const qty = Number(it.qty || it.quantity || 1);
            const cents = Number(it.subtotalCents || Math.round(Number(it.subtotal || 0) * 100));
            const cur = prodMap.get(name) || { name, qty: 0, cents: 0 };
            cur.qty += qty;
            cur.cents += cents;
            prodMap.set(name, cur);
            totalUnits += qty;
            totalCents += cents;
          });
        });

        const products = Array.from(prodMap.values()).sort((a, b) => b.qty - a.qty || b.cents - a.cents);
        days.push({ key, weekday, dateLabel, products, totalUnits, totalCents });
      }

      btnStrip.innerHTML = "";
      days.forEach(function (d) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "daily-day-btn";
        b.innerHTML =
          "<strong>" + esc(d.weekday) + "</strong>" +
          "<small>" + esc(d.dateLabel) + "</small>" +
          '<span class="day-sold-pill">' + d.totalUnits + " sold</span>";
        b.addEventListener("click", () => openDayProductsModal(d));
        btnStrip.appendChild(b);
      });
    }

    document.getElementById("dailyShareRange")?.addEventListener("change", renderDayButtons);
    document.getElementById("refreshReportButton")?.addEventListener("click", renderDayButtons);
    Promise.resolve(window.townMartAuthReady).then(renderDayButtons);
  }

  /* ========================================================================
     Bootstrap Page Controllers
     ======================================================================== */
  document.addEventListener("DOMContentLoaded", function () {
    initWorkspaceLogin();
    initDashboardOverhaul();
    const productShortcuts = document.getElementById("productCategoryShortcuts");
    if (productShortcuts) attachBurgerCategoryDrawer(productShortcuts, { showTrash: false });
    const displayGrid = document.getElementById("productCardGrid");
    if (displayGrid && !document.getElementById("ovDisplayTableHead")) {
      const head = document.createElement("div");
      head.id = "ovDisplayTableHead";
      head.className = "ov-inv-table-head ov-display-table-head";
      head.innerHTML =
        "<span>Code</span><span>Product &amp; Category</span><span id='ovDisplayStockColLabel'>Stock &amp; Expiry</span><span>Price</span><span style='text-align:center;'>Actions</span>";
      displayGrid.parentNode.insertBefore(head, displayGrid);
    }
    initTagpuanCosting();
    initCheckoutOverhaul();
    if (document.body.dataset.page === "history") {
      initHistoryOverhaul("history-card", "historyList");
    }
    initOwnerPanelOverhaul();
    initDailyDemandDayButtons();
  });
})();
