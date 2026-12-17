(function () {
  "use strict";

  /* Firebase Authentication verifies accounts; Firestore rules are the
   * authoritative access boundary. Browser storage holds a UI cache only. */

  const keys = {
    inventory: "inventory",
    history: "history",
    profile: "townMartAdminProfile",
    accounts: "accounts",
    preferences: "preferences",
    sales: "sales",
  };
  const defaultProfile = { name: "Admin Name", email: "", photo: "" };
  const stateKey = "inventoryPrototypeData";
  const sessionKey = "inventoryPrototypeSession";
  const ownerUnlockKey = "inventoryOwnerUnlocked";
  const localDemoOwner = {
    id: "admin-tm",
    username: "adminTM",
    name: "Admin Name",
    email: "adminTM@gmail.com",
    role: "Owner",
    active: true,
    businessIds: ["townmart"],
  };
  let memoryState = null;
  let memorySession = null;
  let memoryBusinessId = "townmart";
  let memoryToast = "";
  let memoryOwnerUnlocked = 0;
  let remoteAccountMode = false;

  const accountThemeKey = "townMartThemeByAccount";

  const PRODUCT_CATEGORY_CATALOG = {
    "Dairy and Eggs": {
      "Milk & Cream": ["Fresh Milk", "Evaporated Milk", "Condensed Milk", "All-Purpose Cream", "Soy Milk"],
      "Eggs": ["White Eggs (Tray)", "Brown Eggs (Dozen)", "Salted Eggs", "Quail Eggs"],
      "Cheese & Butter": ["Cheddar Cheese", "Salted Butter", "Margarine", "Cream Cheese", "Yogurt"],
    },
    "Pasta": {
      "Dry Pasta": ["Spaghetti", "Elbow Macaroni", "Penne", "Fusilli", "Fettuccine", "Lasagna Sheets"],
      "Noodles": ["Instant Noodles", "Pancit Canton", "Rice Vermicelli (Bihon)", "Misua", "Egg Noodles"],
    },
    "Beverages": {
      "Water": ["Mineral Water 500ml", "Mineral Water 1L", "Distilled Water", "Sparkling Water"],
      "Coffee & Tea": ["Instant Coffee 3-in-1", "Ground Coffee", "Green Tea Bags", "Iced Tea Powder", "Chocolate Drink"],
      "Juices & Sodas": ["Orange Juice", "Apple Juice", "Cola Soft Drink", "Lemon-Lime Soda", "Energy Drink"],
    },
    "Coffee & Powders": {
      "Coffee Powder": [],
      "Matcha Powder": [],
      "Cocoa & Chocolate Powder": [],
      "Milk & Creamer Powder": [],
      "Tea & Chai Powder": [],
      "Flavoring Powder": [],
      "Other Powder": [],
    },
    "Condiments & Sauces": {
      "Cooking Sauces": ["Soy Sauce", "White Vinegar", "Cane Vinegar", "Fish Sauce (Patis)", "Oyster Sauce", "Worcestershire Sauce"],
      "Table Condiments": ["Tomato Ketchup", "Banana Ketchup", "Mayonnaise", "Hot Sauce", "Mustard", "Spaghetti Sauce", "Tomato Sauce"],
    },
    "Cooking Essentials": {
      "Oils & Fats": ["Vegetable Cooking Oil", "Canola Oil", "Olive Oil", "Palm Oil", "Sesame Oil"],
      "Grains & Staples": ["White Rice 5kg", "Brown Rice 2kg", "Iodized Salt", "White Sugar", "Ground Black Pepper", "Garlic Powder", "Bouillon Cubes"],
    },
    "Cleaning Supplies": {
      "Laundry Care": ["Laundry Detergent Powder", "Liquid Detergent", "Fabric Conditioner", "Bleach", "Bar Soap"],
      "Dishwashing": ["Dishwashing Liquid", "Dishwashing Paste", "Kitchen Sponge", "Scouring Pad"],
      "Surface & Floor": ["Floor Cleaner", "Disinfectant Spray", "Glass Cleaner", "Toilet Bowl Cleaner", "Trash Bags"],
    },
    "Baby Products": {
      "Diapers & Wipes": ["Baby Diapers (Small)", "Baby Diapers (Medium)", "Baby Diapers (Large)", "Unscented Baby Wipes"],
      "Baby Food & Formula": ["Infant Milk Formula", "Baby Cereal", "Fruit Puree Pouch"],
      "Baby Care": ["Baby Powder", "Baby Lotion", "Baby Shampoo", "Baby Wash", "Cotton Balls"],
    },
    "Baking Supplies": {
      "Flours & Mixes": ["All-Purpose Flour", "Cake Flour", "Bread Flour", "Pancake Mix", "Cornstarch"],
      "Leavening & Flavoring": ["Baking Powder", "Baking Soda", "Active Dry Yeast", "Vanilla Extract", "Cocoa Powder"],
      "Sweeteners & Add-ins": ["Brown Sugar", "Powdered Sugar", "Chocolate Chips", "Sprinkles", "Condensed Milk"],
    },
    "Health and Wellness": {
      "Vitamins & Supplements": ["Vitamin C Tablets", "Multivitamins", "Electrolyte Powder"],
      "Personal Hygiene": ["Rubbing Alcohol 70%", "Hand Sanitizer", "Face Masks", "Cotton Buds", "Facial Tissue", "Toothpaste", "Bath Soap"],
      "First Aid & Relief": ["Adhesive Bandages", "Antiseptic Solution", "Pain Relief Balm", "Gauze Pads"],
    },
    "Other": {
      "General Merchandise": ["AA Batteries", "LED Light Bulb", "Packaging Tape", "Plastic Cups", "Paper Plates", "Miscellaneous Item"],
    },
  };
  const MENU_INVENTORY_CATEGORY_CATALOG = {
    "Coffee & Powders": {
      "Coffee Beans & Grounds": [],
      "Matcha & Tea Powder": [],
      "Cocoa & Chocolate Powder": [],
      "Milk & Creamer Powder": [],
      "Flavoring Powder": [],
    },
    "Liquids & Milk": {
      "Fresh Milk": [],
      "Oat / Soy / Almond Milk": [],
      "Condensed / Evap Milk": [],
      "Heavy Cream & Whipping": [],
      "Fruit Puree & Juice": [],
      "Water & Ice": [],
    },
    "Syrups & Sauces": {
      "Coffee Syrups": [],
      "Chocolate & Caramel Sauce": [],
      "Sweeteners & Sugar Syrup": [],
      "Cooking & Savory Sauces": [],
    },
    "Dairy & Eggs": {
      "Eggs": [],
      "Butter & Cheese": [],
      "Yogurt & Cream": [],
    },
    "Fresh Produce & Meats": {
      "Fruits & Garnishes": [],
      "Vegetables": [],
      "Meats & Poultry": [],
    },
    "Bakery & Dry Goods": {
      "Bread & Pastries": [],
      "Pasta, Rice & Noodles": [],
      "Flour, Sugar & Dry Baking": [],
      "Toppings & Pearls": [],
    },
    "Soft Drinks & Bottled": {
      "Sodas & Soft Drinks": [],
      "Bottled Water & Tea": [],
      "Ready-to-Drink": [],
    },
    "Packaging & Cups": {
      "Cups & Lids": [],
      "Straws & Sleeves": [],
      "Takeout Boxes & Bags": [],
    },
    "Other": {
      "Miscellaneous Ingredient": [],
    },
  };
  const PRODUCT_CATEGORIES = Object.keys(PRODUCT_CATEGORY_CATALOG);

  function isOtherCategory(category) {
    return String(category || "").trim().toLowerCase() === "other";
  }
  function isDairyOrEggCategory(category) {
    const c = String(category || "").trim().toLowerCase();
    return c.includes("egg") || c.includes("dairy");
  }
  function isLiquidCategory(category) {
    const c = String(category || "").trim().toLowerCase();
    return c.includes("liquid") || c.includes("milk") || c.includes("syrup") || c.includes("sauce") || c.includes("juice") || c.includes("oil") || c.includes("cream");
  }
  function isPowderCategory(category) {
    const c = String(category || "").trim().toLowerCase();
    return c.includes("powder") || c.includes("coffee") || isLiquidCategory(category);
  }
  const DAMAGE_RECOMMENDED_ACTIONS = {
    "Broken": { recommended: "Dispose or return", defaultAction: "Dispose" },
    "Expired": { recommended: "Dispose", defaultAction: "Dispose" },
    "Defective": { recommended: "Repair or return", defaultAction: "Return" },
    "Scratched": { recommended: "Discount or repair", defaultAction: "Discount" },
    "Missing parts": { recommended: "Repair or return", defaultAction: "Return" },
    "Packaging damage": { recommended: "Repackage or discount", defaultAction: "Repackage" },
    "Water damage": { recommended: "Inspect or dispose", defaultAction: "Inspect" },
  };
  function getPowderCheckoutAmount(item) {
    if (item && Number(item.checkoutDeduction) > 0) return Number(item.checkoutDeduction);
    const prefs = read(keys.preferences, {});
    const val = Number(prefs.powderCheckoutAmount);
    return Number.isFinite(val) && val > 0 ? val : 5;
  }
  function formatDecimal(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return "0";
    return String(Math.round(n * 1000) / 1000);
  }
  function getEggCounts(item) {
    const perTray = Math.max(1, Math.floor(Number(item.eggsPerTray || 30)));
    const trays = Math.max(0, Math.floor(Number(item.quantity || 0)));
    const displayTrays = checkoutAvailableQuantity(item);
    const maxTotalEggs = trays * perTray;
    const rawTotal = item.totalEggs != null ? Math.max(0, Math.floor(Number(item.totalEggs))) : maxTotalEggs;
    const totalEggs = trays <= 0 ? 0 : (rawTotal > 0 ? Math.min(rawTotal, maxTotalEggs) : maxTotalEggs);
    const maxDisplayEggs = Math.min(totalEggs, displayTrays * perTray);
    const rawDisplay = item.displayEggs != null ? Math.max(0, Math.floor(Number(item.displayEggs))) : maxDisplayEggs;
    const displayEggs = displayTrays <= 0 ? 0 : (rawDisplay > 0 ? Math.min(rawDisplay, maxDisplayEggs) : maxDisplayEggs);
    return { perTray, trays, displayTrays, totalEggs, displayEggs };
  }
  function getEggPriceCents(item) {
    if (Number(item?.eggPriceCents || 0) > 0) return Number(item.eggPriceCents);
    if (Number(item?.eggPrice || 0) > 0) return Math.max(1, Math.round(Number(item.eggPrice) * 100));
    const baseCents = Number.isInteger(item?.priceCents) ? item.priceCents : Math.round(Number(item?.price || 0) * 100);
    const perTray = Math.max(1, Number(item?.eggsPerTray || 30));
    return Math.max(1, Math.round(baseCents / perTray));
  }
  function getPowderStats(item, forDisplay) {
    const unit = String(item.measurementUnit || "g");
    const unitAmount = Math.max(0.01, Number(item.unitAmount || 0));
    const stocks = forDisplay ? checkoutAvailableQuantity(item) : Math.max(0, Number(item.quantity || 0));
    const openRemRaw = item.remainingInOpenUnit != null ? Number(item.remainingInOpenUnit) : (stocks > 0 ? unitAmount : 0);
    const openRemaining = stocks > 0 ? (openRemRaw > 0 ? Math.min(unitAmount, openRemRaw) : unitAmount) : 0;
    const totalRemaining = stocks > 0 ? Math.round(((stocks - 1) * unitAmount + openRemaining) * 1000) / 1000 : 0;
    const serving = getPowderCheckoutAmount(item);
    return { unit, unitAmount, stocks, openRemaining, totalRemaining, serving };
  }
  function buildSpecialStockBadgeText(item, forDisplay) {
    if (item.isEggProduct) {
      const e = getEggCounts(item);
      const eggs = forDisplay ? e.displayEggs : e.totalEggs;
      const trays = forDisplay ? e.displayTrays : e.trays;
      return "🥚 " + eggs + " eggs (" + trays + (trays === 1 ? " tray" : " trays") + " · " + e.perTray + "/tray)";
    }
    if (item.isPowderProduct && Number(item.unitAmount || 0) > 0) {
      const p = getPowderStats(item, forDisplay);
      return "⚖ " + formatDecimal(p.openRemaining) + "/" + formatDecimal(p.unitAmount) + p.unit + " open · −" + formatDecimal(p.serving) + p.unit + "/use";
    }
    return "";
  }
  function buildSetAsideBadgeText(item) {
    const parts = [];
    if (Number(item.setAsideEggs || 0) > 0) parts.push(item.setAsideEggs + " eggs set aside");
    if (Number(item.setAsideAmount || 0) > 0) parts.push(formatDecimal(item.setAsideAmount) + (item.measurementUnit || "g") + " set aside");
    if (Number(item.setAsideQuantity || 0) > 0) parts.push(item.setAsideQuantity + " stock set aside");
    return parts.join(" · ");
  }

  function normalizeBusinessType(value) {
    const raw = String(value || "").trim().toLowerCase();
    if (raw === "coffee shop" || raw === "coffee_shop" || raw === "coffee" || raw === "cafe") return "Coffee Shop";
    if (raw === "foods" || raw === "food" || raw === "restaurant") return "Foods";
    return "Store";
  }
  function getBusinessType(business) {
    const biz = business || getActiveBusiness();
    return normalizeBusinessType(biz?.businessType || biz?.preferences?.businessType);
  }
  function isMenuBusiness(business) {
    const t = getBusinessType(business);
    return t === "Coffee Shop" || t === "Foods";
  }
  function getDefaultMenuCategories(businessType) {
    const t = normalizeBusinessType(businessType);
    if (t === "Coffee Shop") {
      return [
        { name: "Meal", needsIngredients: true },
        { name: "Snacks", needsIngredients: true },
        { name: "Soft Drinks", needsIngredients: false },
        { name: "Coffee", needsIngredients: true },
        { name: "Beverages", needsIngredients: true },
      ];
    }
    if (t === "Foods") {
      return [
        { name: "Meal", needsIngredients: true },
        { name: "Snacks", needsIngredients: true },
        { name: "Soft Drinks", needsIngredients: false },
        { name: "Beverages", needsIngredients: true },
        { name: "Desserts", needsIngredients: true },
      ];
    }
    return [];
  }
  function getMenuCategoriesForBusiness(business) {
    const biz = business || getActiveBusiness();
    const defaults = getDefaultMenuCategories(getBusinessType(biz));
    const custom = Array.isArray(biz?.preferences?.menuCategories) ? biz.preferences.menuCategories : [];
    const seen = new Set();
    const result = [];
    defaults.concat(custom).forEach(function (entry) {
      const name = String(entry?.name || "").trim();
      if (!name) return;
      const key = name.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      result.push({ name: name, needsIngredients: entry.needsIngredients !== false });
    });
    return result;
  }
  async function saveMenuCategoryForBusiness(name, needsIngredients) {
    const clean = String(name || "").trim().slice(0, 40);
    if (!clean) return { ok: false, error: "Enter a category name." };
    const biz = getActiveBusiness();
    if (!biz) return { ok: false, error: "No active business." };
    const existing = getMenuCategoriesForBusiness(biz);
    if (existing.some(function (c) { return c.name.toLowerCase() === clean.toLowerCase(); })) {
      return { ok: false, error: "That category already exists." };
    }
    const custom = Array.isArray(biz.preferences?.menuCategories) ? biz.preferences.menuCategories.slice() : [];
    const entry = { name: clean, needsIngredients: needsIngredients !== false };
    custom.push(entry);
    biz.preferences = { ...(biz.preferences || {}), menuCategories: custom };
    persistState();
    if (typeof window.saveBusinessPreferencesToFirestore === "function" && window.auth?.currentUser) {
      try { await window.saveBusinessPreferencesToFirestore(biz.id, { menuCategories: custom }); } catch (e) { console.warn(e); }
    }
    return { ok: true, category: entry };
  }
  const SCALE_UNITS_LOWER = ["g", "kg", "oz", "ml", "l", "cup", "tbsp", "tsp", "shot", "pump"];
  function convertMeasurementUnit(amount, fromUnit, toUnit) {
    const f = String(fromUnit || "").trim().toLowerCase();
    const t = String(toUnit || "").trim().toLowerCase();
    if (!f || !t || f === t) return amount;
    const massMap = { g: 1, kg: 1000, oz: 28.3495, cup: 120, tbsp: 15, tsp: 5, shot: 18, pump: 10 };
    const volMap = { ml: 1, l: 1000, oz: 29.5735, cup: 240, tbsp: 15, tsp: 5, shot: 30, pump: 10 };
    const isPureMass = (u) => u === "g" || u === "kg";
    if ((isPureMass(t) || isPureMass(f)) && f in massMap && t in massMap) {
      return (amount * massMap[f]) / massMap[t];
    }
    if (f in volMap && t in volMap) {
      return (amount * volMap[f]) / volMap[t];
    }
    if (f in massMap && t in massMap) {
      return (amount * massMap[f]) / massMap[t];
    }
    return amount;
  }
  function getIngredientUnitOptionsForItem(item) {
    if (!item) return [{ value: "pcs", label: "pcs", isInteger: true }];
    if (item.isEggProduct) {
      return [
        { value: "eggs", label: "eggs", isInteger: true },
        { value: "trays", label: "trays", isInteger: true },
      ];
    }
    if (item.isPowderProduct && Number(item.unitAmount || 0) > 0) {
      const u = String(item.measurementUnit || "g").trim();
      const ul = u.toLowerCase();
      const liquidList = [
        { value: "ml", label: "ml", isInteger: false },
        { value: "L", label: "L", isInteger: false },
        { value: "oz", label: "oz", isInteger: false },
        { value: "cup", label: "cup", isInteger: false },
        { value: "tbsp", label: "tbsp", isInteger: false },
        { value: "tsp", label: "tsp", isInteger: false },
        { value: "shot", label: "shot", isInteger: false },
        { value: "pump", label: "pump", isInteger: false },
      ];
      const dryList = [
        { value: "g", label: "g", isInteger: false },
        { value: "kg", label: "kg", isInteger: false },
        { value: "oz", label: "oz", isInteger: false },
        { value: "cup", label: "cup", isInteger: false },
        { value: "tbsp", label: "tbsp", isInteger: false },
        { value: "tsp", label: "tsp", isInteger: false },
        { value: "shot", label: "shot", isInteger: false },
      ];
      if (ul === "ml" || ul === "l") return liquidList;
      if (ul === "g" || ul === "kg") return dryList;
      const combined = [
        { value: u, label: u, isInteger: false },
        ...liquidList,
        { value: "g", label: "g", isInteger: false },
        { value: "kg", label: "kg", isInteger: false },
      ];
      const seen = new Set();
      return combined.filter(function (opt) {
        const key = opt.value.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
    return [{ value: "pcs", label: "pcs", isInteger: true }];
  }
  function evaluateSingleRecipeAvailability(ingredients, inventoryById) {
    if (!Array.isArray(ingredients) || !ingredients.length) {
      return { available: false, maxServings: 0, lackingIngredients: ["No ingredients configured"] };
    }
    let minServings = Infinity;
    const lacking = [];
    const details = [];
    ingredients.forEach(function (ing) {
      const item = inventoryById.get(String(ing.itemId || ""));
      const reqQty = Number(ing.quantity || 0);
      const unit = String(ing.unit || "pcs");
      if (!item) {
        minServings = 0;
        lacking.push((ing.itemName || "Item") + " (removed from Inventory)");
        details.push({ name: ing.itemName || "Item", req: formatDecimal(reqQty) + " " + unit, avail: "Missing", ok: false });
        return;
      }
      const stock = Math.max(0, Number(item.quantity || 0));
      const uLower = unit.toLowerCase();
      if (item.isPowderProduct && Number(item.unitAmount || 0) > 0 && SCALE_UNITS_LOWER.includes(uLower)) {
        const p = getPowderStats(item, false);
        const reqInItemUnit = convertMeasurementUnit(reqQty, unit, p.unit);
        const servings = reqInItemUnit > 0 ? Math.floor((p.totalRemaining + 0.0001) / reqInItemUnit) : 0;
        if (servings < minServings) minServings = servings;
        const ok = servings >= 1;
        if (!ok) lacking.push(item.name + " (" + formatDecimal(p.totalRemaining) + p.unit + " left)");
        details.push({ name: item.name, req: formatDecimal(reqQty) + " " + unit, avail: formatDecimal(p.totalRemaining) + " " + p.unit, ok: ok });
      } else if (item.isEggProduct && (uLower === "eggs" || uLower === "egg" || uLower === "trays" || uLower === "tray")) {
        const e = getEggCounts(item);
        const reqEggs = (uLower === "trays" || uLower === "tray") ? Math.ceil(reqQty * e.perTray) : Math.ceil(reqQty);
        const servings = reqEggs > 0 ? Math.floor(e.totalEggs / reqEggs) : 0;
        if (servings < minServings) minServings = servings;
        const ok = servings >= 1;
        if (!ok) lacking.push(item.name + " (" + e.totalEggs + " eggs left)");
        details.push({ name: item.name, req: formatDecimal(reqQty) + " " + unit, avail: e.totalEggs + " eggs", ok: ok });
      } else {
        const reqInt = Math.max(1, Math.ceil(reqQty));
        const servings = Math.floor(stock / reqInt);
        if (servings < minServings) minServings = servings;
        const ok = servings >= 1;
        if (!ok) lacking.push(item.name + " (" + stock + " left)");
        details.push({ name: item.name, req: reqInt + " pcs", avail: stock + " in stock", ok: ok });
      }
    });
    const maxServings = Number.isFinite(minServings) ? Math.max(0, minServings) : 0;
    return { available: maxServings >= 1, maxServings: maxServings, lackingIngredients: lacking, details: details };
  }
  function evaluateMenuProductAvailability(menuProduct, inventoryItems) {
    const items = Array.isArray(inventoryItems) ? inventoryItems : (getActiveBusiness()?.items || []);
    const byId = new Map(items.map(function (it) { return [String(it.id), it]; }));
    if (menuProduct.needsIngredients === false) {
      const linked = byId.get(String(menuProduct.linkedItemId || ""));
      const reqQty = Math.max(1, Number(menuProduct.linkedQty || 1));
      const stock = linked ? Math.max(0, Number(linked.quantity || 0)) : 0;
      const maxServings = linked ? Math.floor(stock / reqQty) : 0;
      const ok = maxServings >= 1;
      const lacking = ok ? [] : [(linked ? linked.name : (menuProduct.linkedItemName || "Linked item")) + " (" + stock + " left)"];
      return {
        available: ok,
        maxServings: maxServings,
        lackingIngredients: lacking,
        sizes: [],
      };
    }
    const sizes = (Array.isArray(menuProduct.sizes) ? menuProduct.sizes : []).map(function (size) {
      const check = evaluateSingleRecipeAvailability(size.ingredients || [], byId);
      return { size: size, ...check };
    });
    const anyAvailable = sizes.some(function (s) { return s.available; });
    const maxServings = sizes.reduce(function (m, s) { return Math.max(m, s.maxServings); }, 0);
    const lacking = anyAvailable ? [] : Array.from(new Set(sizes.flatMap(function (s) { return s.lackingIngredients; })));
    return { available: anyAvailable, maxServings: maxServings, lackingIngredients: lacking, sizes: sizes };
  }

  function showConfirmModal(options) {
    const opts = options || {};
    return new Promise(function (resolve) {
      const dialog = document.createElement("dialog");
      dialog.className = "app-dialog confirm-dialog townmart-confirm-modal";
      const content = document.createElement("div");
      content.className = "confirm-content";

      const icon = document.createElement("span");
      icon.className = "confirm-icon" + (opts.danger ? " is-danger" : "");
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = opts.danger ? "!" : "?";

      if (opts.eyebrow) {
        const eyebrow = document.createElement("p");
        eyebrow.className = "eyebrow";
        eyebrow.textContent = opts.eyebrow;
        content.appendChild(eyebrow);
      }

      const heading = document.createElement("h2");
      heading.textContent = opts.title || "Confirm action";

      const text = document.createElement("p");
      text.textContent = opts.message || "Are you sure you want to continue?";

      content.append(icon, heading, text);

      if (Array.isArray(opts.details) && opts.details.length) {
        const list = document.createElement("div");
        list.className = "confirm-details-box";
        opts.details.forEach(function (entry) {
          const row = document.createElement("div");
          row.className = "confirm-detail-row";
          const k = document.createElement("span");
          k.textContent = entry.label;
          const v = document.createElement("strong");
          v.textContent = entry.value;
          row.append(k, v);
          list.appendChild(row);
        });
        content.appendChild(list);
      }

      const actions = document.createElement("div");
      actions.className = "dialog-actions";

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "button button-cancel";
      cancelBtn.textContent = opts.cancelLabel || "Cancel";

      const confirmBtn = document.createElement("button");
      confirmBtn.type = "button";
      confirmBtn.className = "button " + (opts.danger ? "button-remove solid-remove" : "button-primary");
      confirmBtn.textContent = opts.confirmLabel || "Confirm";

      let settled = false;
      function finish(result) {
        if (settled) return;
        settled = true;
        dialog.close();
        dialog.remove();
        resolve(result);
      }

      cancelBtn.addEventListener("click", function () { finish(false); });
      confirmBtn.addEventListener("click", function () { finish(true); });
      dialog.addEventListener("cancel", function (e) { e.preventDefault(); finish(false); });
      dialog.addEventListener("close", function () { finish(false); });

      actions.append(cancelBtn, confirmBtn);
      content.appendChild(actions);
      dialog.appendChild(content);
      document.body.appendChild(dialog);
      dialog.showModal();
      confirmBtn.focus();
    });
  }

  function showPasswordConfirmModal(options) {
    return new Promise(function (resolve) {
      const opts = options || {};
      const dialog = document.createElement("dialog");
      dialog.className = "app-dialog townmart-confirm-modal";
      const form = document.createElement("form");
      form.className = "dialog-form";

      const head = document.createElement("div");
      head.className = "dialog-heading";
      const titleWrap = document.createElement("div");
      if (opts.eyebrow) {
        const eyebrow = document.createElement("p");
        eyebrow.className = "eyebrow";
        eyebrow.textContent = opts.eyebrow;
        titleWrap.appendChild(eyebrow);
      }
      const title = document.createElement("h2");
      title.textContent = opts.title || "Confirm with password";
      titleWrap.appendChild(title);
      head.appendChild(titleWrap);
      form.appendChild(head);

      if (opts.message) {
        const msg = document.createElement("p");
        msg.className = "confirm-modal-message";
        msg.textContent = opts.message;
        form.appendChild(msg);
      }

      const field = document.createElement("label");
      field.className = "form-field";
      field.textContent = opts.passwordLabel || "Owner password";
      const input = document.createElement("input");
      input.type = "password";
      input.autocomplete = "current-password";
      input.placeholder = "Enter your account password";
      input.required = true;
      field.appendChild(input);
      form.appendChild(field);

      const toggleLabel = document.createElement("label");
      toggleLabel.className = "password-toggle";
      const toggleBox = document.createElement("input");
      toggleBox.type = "checkbox";
      toggleBox.addEventListener("change", function () {
        input.type = toggleBox.checked ? "text" : "password";
      });
      toggleLabel.append(toggleBox, document.createTextNode(" Show password"));
      form.appendChild(toggleLabel);

      const errorEl = document.createElement("p");
      errorEl.className = "form-message";
      errorEl.setAttribute("role", "alert");
      form.appendChild(errorEl);

      const actions = document.createElement("div");
      actions.className = "dialog-actions";
      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "button button-soft";
      cancelBtn.textContent = opts.cancelLabel || "Cancel";
      const confirmBtn = document.createElement("button");
      confirmBtn.type = "submit";
      confirmBtn.className = "button " + (opts.danger === false ? "button-primary" : "button-danger");
      confirmBtn.textContent = opts.confirmLabel || "Confirm";

      let settled = false;
      function finish(val) {
        if (settled) return;
        settled = true;
        if (dialog.open) dialog.close();
        dialog.remove();
        resolve(val);
      }

      cancelBtn.addEventListener("click", function () { finish(null); });
      dialog.addEventListener("cancel", function (e) { e.preventDefault(); finish(null); });
      dialog.addEventListener("close", function () { finish(null); });
      form.addEventListener("submit", async function (e) {
        e.preventDefault();
        if (confirmBtn.disabled) return;
        const pw = input.value;
        errorEl.textContent = "";
        if (!pw) {
          errorEl.textContent = "Enter your password to continue.";
          input.focus();
          return;
        }
        if (typeof window.verifyOwnAccountPassword === "function" && window.townMartD1Ready) {
          confirmBtn.disabled = true;
          const prevLabel = confirmBtn.textContent;
          confirmBtn.textContent = "Verifying…";
          try {
            await window.verifyOwnAccountPassword(pw);
          } catch (err) {
            errorEl.textContent = err?.message || "Incorrect password.";
            confirmBtn.disabled = false;
            confirmBtn.textContent = prevLabel;
            input.focus();
            input.select();
            return;
          }
        }
        finish(pw);
      });

      actions.append(cancelBtn, confirmBtn);
      form.appendChild(actions);
      dialog.appendChild(form);
      document.body.appendChild(dialog);
      dialog.showModal();
      input.focus();
    });
  }

  function showProductReviewModal(product, isEdit) {
    return new Promise(function (resolve) {
      const dialog = document.createElement("dialog");
      dialog.className = "app-dialog product-review-dialog";
      const wrap = document.createElement("div");
      wrap.className = "dialog-form";

      const heading = document.createElement("div");
      heading.className = "dialog-heading";
      const hCopy = document.createElement("div");
      const eyebrow = document.createElement("p");
      eyebrow.className = "eyebrow";
      eyebrow.textContent = isEdit ? "REVIEW CHANGES" : "REVIEW PRODUCT DETAILS";
      const title = document.createElement("h2");
      title.textContent = isEdit ? "Confirm product update" : "Confirm new product";
      hCopy.append(eyebrow, title);
      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "dialog-close";
      closeBtn.setAttribute("aria-label", "Close");
      closeBtn.textContent = "×";
      heading.append(hCopy, closeBtn);

      const preview = document.createElement("div");
      preview.className = "review-product-card";
      const photoBox = document.createElement("div");
      photoBox.className = "review-product-photo";
      if (product.photo) {
        const img = document.createElement("img");
        img.src = product.photo;
        img.alt = product.name;
        photoBox.appendChild(img);
      } else {
        photoBox.textContent = "▱";
      }
      const details = document.createElement("div");
      details.className = "confirm-details-box";
      const rows = [
        { label: "Product name", value: product.name },
        { label: "Category", value: product.category + (product.subCategory ? " · " + product.subCategory : "") },
        { label: "Price", value: moneyCents(Math.round(Number(product.price || 0) * 100)) },
        { label: isEdit ? "Inventory quantity" : "Starting Inventory", value: product.quantity + " units" },
        { label: "Low stock reminder", value: "At or below " + product.lowStockThreshold + " units" },
        {
          label: "Expiry date",
          value: isOtherCategory(product.category)
            ? "No expiry (Other category)"
            : (product.expiryDate || "No expiry date set"),
        },
      ];
      if (product.hasDefect) {
        rows.push({
          label: "Broken / Defective",
          value: product.defectDescription ? "Yes — " + product.defectDescription : "Yes (marked defective)",
        });
      }
      rows.forEach(function (entry) {
        const r = document.createElement("div");
        r.className = "confirm-detail-row";
        const k = document.createElement("span");
        k.textContent = entry.label;
        const v = document.createElement("strong");
        v.textContent = entry.value;
        r.append(k, v);
        details.appendChild(r);
      });
      preview.append(photoBox, details);

      const note = document.createElement("p");
      note.className = "form-note";
      note.textContent = isEdit
        ? "Please review the updated details above before saving."
        : "Please review the product details above before adding to Inventory.";

      const actions = document.createElement("div");
      actions.className = "dialog-actions";
      const backBtn = document.createElement("button");
      backBtn.type = "button";
      backBtn.className = "button button-cancel";
      backBtn.textContent = "Go back";
      const confirmBtn = document.createElement("button");
      confirmBtn.type = "button";
      confirmBtn.className = "button button-primary";
      confirmBtn.textContent = isEdit ? "Confirm & Save" : "Confirm & Add Product";

      let settled = false;
      function finish(result) {
        if (settled) return;
        settled = true;
        dialog.close();
        dialog.remove();
        resolve(result);
      }

      closeBtn.addEventListener("click", function () { finish(false); });
      backBtn.addEventListener("click", function () { finish(false); });
      confirmBtn.addEventListener("click", function () { finish(true); });
      dialog.addEventListener("cancel", function (e) { e.preventDefault(); finish(false); });
      dialog.addEventListener("close", function () { finish(false); });

      actions.append(backBtn, confirmBtn);
      wrap.append(heading, preview, note, actions);
      dialog.appendChild(wrap);
      document.body.appendChild(dialog);
      dialog.showModal();
      confirmBtn.focus();
    });
  }

  function showCheckoutConfirmModal(lines, totalCents) {
    return new Promise(function (resolve) {
      const dialog = document.createElement("dialog");
      dialog.className = "app-dialog checkout-confirm-dialog";
      const wrap = document.createElement("div");
      wrap.className = "dialog-form";

      const heading = document.createElement("div");
      heading.className = "dialog-heading";
      const hCopy = document.createElement("div");
      const eyebrow = document.createElement("p");
      eyebrow.className = "eyebrow";
      eyebrow.textContent = "CHECKOUT CONFIRMATION";
      const title = document.createElement("h2");
      title.textContent = "Complete this sale?";
      hCopy.append(eyebrow, title);
      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "dialog-close";
      closeBtn.setAttribute("aria-label", "Close");
      closeBtn.textContent = "×";
      heading.append(hCopy, closeBtn);

      const list = document.createElement("div");
      list.className = "confirm-details-box checkout-confirm-list";
      let totalUnits = 0;
      lines.forEach(function (line) {
        totalUnits += line.quantity;
        const row = document.createElement("div");
        row.className = "confirm-detail-row";
        const k = document.createElement("span");
        k.textContent = line.name + " × " + line.quantity;
        const v = document.createElement("strong");
        v.textContent = moneyCents(line.lineTotalCents);
        row.append(k, v);
        list.appendChild(row);
      });

      const totalBar = document.createElement("div");
      totalBar.className = "checkout-confirm-total";
      const totalLabel = document.createElement("span");
      totalLabel.textContent = "Total (" + totalUnits + (totalUnits === 1 ? " item)" : " items)");
      const totalVal = document.createElement("strong");
      totalVal.textContent = moneyCents(totalCents);
      totalBar.append(totalLabel, totalVal);

      const note = document.createElement("p");
      note.className = "form-note";
      note.textContent = "Confirming records the sale in History & Sales Overview and deducts quantities from On Display stock.";

      const actions = document.createElement("div");
      actions.className = "dialog-actions";
      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "button button-cancel";
      cancelBtn.textContent = "Cancel";
      const confirmBtn = document.createElement("button");
      confirmBtn.type = "button";
      confirmBtn.className = "button button-primary";
      confirmBtn.textContent = "Confirm Checkout";

      let settled = false;
      function finish(result) {
        if (settled) return;
        settled = true;
        dialog.close();
        dialog.remove();
        resolve(result);
      }

      closeBtn.addEventListener("click", function () { finish(false); });
      cancelBtn.addEventListener("click", function () { finish(false); });
      confirmBtn.addEventListener("click", function () { finish(true); });
      dialog.addEventListener("cancel", function (e) { e.preventDefault(); finish(false); });
      dialog.addEventListener("close", function () { finish(false); });

      actions.append(cancelBtn, confirmBtn);
      wrap.append(heading, list, totalBar, note, actions);
      dialog.appendChild(wrap);
      document.body.appendChild(dialog);
      dialog.showModal();
      confirmBtn.focus();
    });
  }

  function getAllAvailableCategories() {
    const business = getActiveBusiness();
    const set = new Set(PRODUCT_CATEGORIES.filter(function (c) { return c !== "Other"; }));
    (business?.categories || []).forEach(function (entry) {
      const name = typeof entry === "string" ? entry.trim() : String(entry?.name || "").trim();
      if (name && name.toLowerCase() !== "other") set.add(name);
    });
    (business?.items || []).forEach(function (item) {
      const name = String(item?.category || "").trim();
      if (name && name.toLowerCase() !== "other") set.add(name);
    });
    const list = Array.from(set);
    list.push("Other");
    return list;
  }

  function syncCategorySelectOptions() {
    const categories = getAllAvailableCategories();
    ["productCategoryInput", "topSellingCategory"].forEach(function (id) {
      const select = document.getElementById(id);
      if (!select) return;
      const currentVal = select.value;
      const placeholder = select.options[0] ? select.options[0].textContent : "Choose category";
      select.replaceChildren();
      const defOpt = document.createElement("option");
      defOpt.value = "";
      defOpt.textContent = placeholder;
      select.appendChild(defOpt);
      categories.forEach(function (cat) {
        const opt = document.createElement("option");
        opt.value = cat;
        opt.textContent = cat;
        select.appendChild(opt);
      });
      if (currentVal && categories.includes(currentVal)) select.value = currentVal;
    });
  }

  function openAddCategoryModal(onAdded) {
    const dialog = document.createElement("dialog");
    dialog.className = "app-dialog";
    const form = document.createElement("form");
    form.className = "dialog-form";
    form.innerHTML =
      '<div class="dialog-heading"><div><p class="eyebrow">STORE CATEGORIES</p><h2>Add Category</h2></div><button class="dialog-close" type="button" aria-label="Close">×</button></div>' +
      '<p class="form-note">New categories immediately appear across Dashboard, On Display, Checkout, and Add Product.</p>' +
      '<label class="form-field">Category name<input type="text" name="categoryName" maxlength="40" placeholder="e.g. Frozen Goods, Snacks, Pet Supplies" required /></label>' +
      '<p class="form-message" role="alert"></p>' +
      '<div class="dialog-actions"><button class="button button-cancel" type="button">Cancel</button><button class="button button-primary" type="submit">Add Category</button></div>';
    const closeBtn = form.querySelector(".dialog-close");
    const cancelBtn = form.querySelector(".button-cancel");
    const input = form.querySelector('input[name="categoryName"]');
    const msg = form.querySelector(".form-message");
    const close = function () { dialog.close(); dialog.remove(); };
    closeBtn.addEventListener("click", close);
    cancelBtn.addEventListener("click", close);
    dialog.addEventListener("cancel", function (e) { e.preventDefault(); close(); });
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      const raw = (input.value || "").trim();
      if (raw.length < 2) {
        msg.textContent = "Enter a category name of at least 2 characters.";
        return;
      }
      const existing = getAllAvailableCategories();
      if (existing.some(function (c) { return c.toLowerCase() === raw.toLowerCase(); })) {
        msg.textContent = "That category already exists.";
        return;
      }
      const business = getActiveBusiness();
      if (!Array.isArray(business.categories)) business.categories = [];
      business.categories.push({ id: makeId(), businessId: business.id, name: raw });
      persistState();
      syncCategorySelectOptions();
      if (typeof window.saveBusinessToFirestore === "function") {
        window.saveBusinessToFirestore(business).catch(function () {});
      }
      appendAction("CATEGORY_ADDED", raw, getCurrentUser());
      close();
      notify('Category "' + raw + '" added.');
      window.dispatchEvent(new Event("townmart:categories-updated"));
      if (typeof onAdded === "function") onAdded(raw);
    });
    dialog.appendChild(form);
    document.body.appendChild(dialog);
    dialog.showModal();
    input.focus();
  }

  function renderCategoryShortcuts(container, selectedCategoryOrEl, onSelect, items, options) {
    if (!container) return;
    const opts = options || {};
    const allowAddCategory = Boolean(opts.allowAddCategory);
    const onlyPresentCategories = Boolean(opts.onlyPresentCategories);
    const isEl = selectedCategoryOrEl && typeof selectedCategoryOrEl === "object" && "value" in selectedCategoryOrEl;
    const current = isEl ? selectedCategoryOrEl.value : String(selectedCategoryOrEl || "");
    const counts = new Map();
    (items || []).forEach(function (item) {
      if (!item || !item.category) return;
      counts.set(item.category, (counts.get(item.category) || 0) + 1);
    });
    container.replaceChildren();
    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = "category-shortcut-btn" + (!current ? " active" : "");
    allBtn.setAttribute("aria-pressed", String(!current));
    allBtn.textContent = "All";
    if (items) {
      const badge = document.createElement("span");
      badge.className = "category-shortcut-count";
      badge.textContent = String(items.length);
      allBtn.appendChild(badge);
    }
    allBtn.addEventListener("click", function () {
      if (isEl) selectedCategoryOrEl.value = "";
      onSelect("");
    });
    container.appendChild(allBtn);

    const orderedCategories = [];
    const seenCategories = new Set();
    getAllAvailableCategories().forEach(function (cat) {
      if (!seenCategories.has(cat)) {
        seenCategories.add(cat);
        orderedCategories.push(cat);
      }
    });
    counts.forEach(function (_count, cat) {
      if (!seenCategories.has(cat)) {
        seenCategories.add(cat);
        orderedCategories.push(cat);
      }
    });

    orderedCategories.forEach(function (cat) {
      const count = counts.get(cat) || 0;
      const active = current === cat;
      if (onlyPresentCategories) {
        if (count < 1) return;
      } else if (items && count < 1 && !active) {
        return;
      }
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "category-shortcut-btn" + (active ? " active" : "");
      btn.setAttribute("aria-pressed", String(active));
      btn.textContent = cat;
      if (items) {
        const badge = document.createElement("span");
        badge.className = "category-shortcut-count";
        badge.textContent = String(count);
        btn.appendChild(badge);
      }
      btn.addEventListener("click", function () {
        if (isEl) selectedCategoryOrEl.value = cat;
        onSelect(cat);
      });
      container.appendChild(btn);
    });

    if (allowAddCategory && ["Admin", "Owner"].includes(getCurrentUser()?.role)) {
      const addCatBtn = document.createElement("button");
      addCatBtn.type = "button";
      addCatBtn.className = "category-shortcut-btn category-add-btn";
      addCatBtn.textContent = "+ Add Category";
      addCatBtn.addEventListener("click", function () {
        openAddCategoryModal(function (newCat) {
          if (isEl) selectedCategoryOrEl.value = newCat;
          onSelect(newCat);
        });
      });
      container.appendChild(addCatBtn);
    }
  }

  function renderPaginationBar(container, totalItems, currentPage, pageSize, onPageChange) {
    if (!container) return;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    if (totalItems <= pageSize) {
      container.hidden = true;
      container.replaceChildren();
      return;
    }
    container.hidden = false;
    container.replaceChildren();
    const safePage = Math.min(Math.max(1, currentPage), totalPages);
    const startIdx = (safePage - 1) * pageSize + 1;
    const endIdx = Math.min(totalItems, safePage * pageSize);

    const info = document.createElement("span");
    info.className = "pagination-info";
    info.textContent = "Showing " + startIdx + "–" + endIdx + " of " + totalItems;

    const controls = document.createElement("div");
    controls.className = "pagination-controls";

    const prev = document.createElement("button");
    prev.type = "button";
    prev.className = "button button-soft pagination-btn";
    prev.textContent = "‹ Prev";
    prev.disabled = safePage <= 1;
    prev.addEventListener("click", function () { onPageChange(safePage - 1); });
    controls.appendChild(prev);

    for (let p = 1; p <= totalPages; p++) {
      if (totalPages > 7 && p > 2 && p < totalPages - 1 && Math.abs(p - safePage) > 1) {
        if (p === 3 || p === totalPages - 2) {
          const dots = document.createElement("span");
          dots.className = "pagination-ellipsis";
          dots.textContent = "…";
          controls.appendChild(dots);
        }
        continue;
      }
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "button pagination-btn" + (p === safePage ? " button-primary is-current" : " button-soft");
      btn.textContent = String(p);
      btn.setAttribute("aria-current", p === safePage ? "page" : "false");
      btn.addEventListener("click", function () { onPageChange(p); });
      controls.appendChild(btn);
    }

    const next = document.createElement("button");
    next.type = "button";
    next.className = "button button-soft pagination-btn";
    next.textContent = "Next ›";
    next.disabled = safePage >= totalPages;
    next.addEventListener("click", function () { onPageChange(safePage + 1); });
    controls.appendChild(next);

    container.append(info, controls);
  }

  function populateSubCategoriesAndSuggestions(categoryVal, subSelect, datalist, chipsWrap, _nameInput, selectedSub) {
    const subs = (isMenuBusiness() && MENU_INVENTORY_CATEGORY_CATALOG[categoryVal])
      || PRODUCT_CATEGORY_CATALOG[categoryVal]
      || MENU_INVENTORY_CATEGORY_CATALOG[categoryVal]
      || null;
    if (subSelect) {
      subSelect.replaceChildren();
      const def = document.createElement("option");
      def.value = "";
      def.textContent = subs ? "Choose sub-category" : "Select a category first";
      subSelect.appendChild(def);
      if (subs) {
        Object.keys(subs).forEach(function (subName) {
          const opt = document.createElement("option");
          opt.value = subName;
          opt.textContent = subName;
          subSelect.appendChild(opt);
        });
        if (selectedSub && Object.prototype.hasOwnProperty.call(subs, selectedSub)) {
          subSelect.value = selectedSub;
        }
      }
    }
    if (datalist) datalist.replaceChildren();
    if (chipsWrap) {
      chipsWrap.replaceChildren();
      chipsWrap.hidden = true;
    }
  }

  function syncExpiryForCategory(categoryVal, expiryField, expiryInput, noExpiryNote) {
    const isOther = isOtherCategory(categoryVal);
    if (expiryField) expiryField.hidden = isOther;
    if (noExpiryNote) noExpiryNote.hidden = !isOther;
    if (expiryInput) {
      expiryInput.required = false;
      expiryInput.disabled = isOther;
      if (isOther) expiryInput.value = "";
    }
  }

  function appearanceScope() {
    if (document.body?.classList.contains("login-body")) return "";
    const user = getCurrentUser();
    if (user) return "account:" + String(user.uid || user.id);
    const page = location.pathname.split("/").pop().toLowerCase().replace(/\.html$/, "");
    return page === "owner"
      ? "team-admin-panel"
      : "";
  }

  function readAccountThemes() {
    try {
      const value = JSON.parse(localStorage.getItem(accountThemeKey) || "{}");
      return value && typeof value === "object" ? value : {};
    } catch (error) {
      return {};
    }
  }

  function applyAppearance(mode) {
    document.documentElement.dataset.theme = mode === "dark" ? "dark" : "light";
  }

  function setAppearance(mode) {
    const selected = mode === "dark" ? "dark" : "light";
    applyAppearance(selected);
    const themeToggle = document.getElementById("themeModeToggle");
    if (themeToggle) themeToggle.setAttribute("aria-checked", String(selected === "dark"));
    const scope = appearanceScope();
    if (!scope) return;
    try {
      const themes = readAccountThemes();
      themes[scope] = selected;
      localStorage.setItem(accountThemeKey, JSON.stringify(themes));
      localStorage.removeItem("townMartTheme");
    } catch (error) {
      /* keep the current page usable if storage is unavailable */
    }
  }

  function initializeAppearance() {
    const scope = appearanceScope();
    applyAppearance(scope ? readAccountThemes()[scope] : "light");
    try { localStorage.removeItem("townMartTheme"); } catch (error) { /* old shared setting is unused */ }
  }

  initializeAppearance();

  function readTabFallback() {
    try {
      const value = window.name || "";
      return value.startsWith("inventory-fallback:")
        ? JSON.parse(value.slice("inventory-fallback:".length))
        : null;
    } catch (error) {
      return null;
    }
  }

  function persistTabFallback() {
    try {
      window.name =
        "inventory-fallback:" +
        JSON.stringify({
          state: memoryState,
          session: memorySession,
          businessId: memoryBusinessId,
          toast: memoryToast,
        });
    } catch (error) {
      /* Keep this page usable when tab storage is unavailable too. */
    }
  }

  function seedData() {
    const businesses = {};
    (window.INVENTORY_MOCK_DATA.businesses || []).forEach(function (business) {
      businesses[business.id] = {
        ...business,
        categories: PRODUCT_CATEGORIES.map(function (name) {
          return {
            id: makeId(),
            businessId: business.id,
            name: name,
          };
        }),
        items: [],
        sales: [],
        stockMovements: [],
        history: [],
        requests: [],
        preferences: { compactCards: false, lowStockThreshold: 5 },
      };
      const names =
        business.id === "tagpuan"
          ? [
              { name: "Pandesal", price: 25 },
              { name: "Iced Latte", price: 120 },
              { name: "Rice 5kg", price: 285 },
            ]
          : [
              { name: "Iced Latte", price: 120 },
              { name: "Coffee Beans", price: 390 },
              { name: "Milk Tea", price: 95 },
            ];
      const weekdays = [2, 4, 6, 3, 5, 12, 8];
      for (let day = 27; day >= 0; day--) {
        const date = new Date();
        date.setDate(date.getDate() - day);
        date.setHours(9 + (day % 9), 15, 0, 0);
        const index = (date.getDay() + 6) % 7;
        const product = names[(day + index) % names.length];
        const qty = weekdays[index] + (day % 4);
        const totalCents = Math.round(product.price * 100) * qty;
        businesses[business.id].sales.push({
          id: makeId(),
          businessId: business.id,
          userId: "demo",
          userName: "Demo Sales",
          role: "Admin",
          timestamp: date.toISOString(),
          items: [
            {
              itemId: "demo-" + product.name,
              nameSnapshot: product.name,
              unitPriceCents: Math.round(product.price * 100),
              qty: qty,
              subtotalCents: totalCents,
            },
          ],
          totalCents: totalCents,
          demo: true,
        });
      }
    });
    return {
      version: 2,
      businesses: businesses,
      users: [],
      profile: { ...defaultProfile },
    };
  }

  function getState() {
    if (memoryState) return normalizeAccountRecords(memoryState);
    try {
      const stored = localStorage.getItem(stateKey);
      if (stored) {
        memoryState = JSON.parse(stored);
        if (memoryState.version !== 2) memoryState = migrateState(memoryState);
      } else {
        const tabFallback = readTabFallback();
        memoryState = tabFallback?.state || seedData();
        memorySession = tabFallback?.session || memorySession;
        memoryBusinessId = tabFallback?.businessId || memoryBusinessId;
        memoryToast = tabFallback?.toast || memoryToast;
        if (tabFallback?.state) return normalizeAccountRecords(memoryState);
        const legacyItems = safeParse(
          localStorage.getItem("townMartInventory"),
          [],
        );
        const legacyHistory = safeParse(
          localStorage.getItem("townMartHistory"),
          [],
        );
        const legacySales = safeParse(
          localStorage.getItem("townMartSales"),
          [],
        );
        const legacyAccounts = safeParse(
          localStorage.getItem("townMartAccounts"),
          [],
        );
        const legacyProfile = safeParse(
          localStorage.getItem("townMartAdminProfile"),
          null,
        );
        const legacyPreferences = safeParse(
          localStorage.getItem("townMartPreferences"),
          null,
        );
        const townmart = memoryState.businesses.townmart;
        if (townmart) {
          townmart.items = legacyItems.map(function (item) {
            return {
              ...item,
              businessId: "townmart",
              priceCents: Math.round(Number(item.price || 0) * 100),
            };
          });
          townmart.history = legacyHistory.map(function (entry) {
            return {
              ...entry,
              businessId: "townmart",
              userId: "admin-tm",
              userName: "Admin Name",
              role: "Admin",
              action:
                entry.type === "added" ? "STOCK_ADDED" : "PRODUCT_DELETED",
              details: entry.name || "Inventory updated",
              timestamp: entry.date || new Date().toISOString(),
            };
          });
          townmart.sales = townmart.sales.concat(
            legacySales.map(function (sale) {
              return {
                ...sale,
                businessId: "townmart",
                timestamp:
                  sale.timestamp ||
                  sale.date ||
                  sale.createdAt ||
                  new Date().toISOString(),
              };
            }),
          );
          townmart.requests = safeParse(
            localStorage.getItem("townMartRequests"),
            [],
          );
          if (legacyPreferences)
            townmart.preferences = {
              ...townmart.preferences,
              ...legacyPreferences,
            };
        }
        if (legacyProfile)
          memoryState.profile = { ...memoryState.profile, ...legacyProfile };
        memoryState.users = memoryState.users.concat(
          legacyAccounts.map(function (account) {
            return {
              ...account,
              username:
                account.username ||
                String(account.email || "staff").split("@")[0],
              password: account.password || "",
              role:
                account.role === "Admin"
                  ? "Admin"
                  : account.role === "Manager"
                    ? "Manager"
                    : "Staff",
              businessIds: account.businessIds || ["townmart"],
              active: false,
            };
          }),
        );
      }
    } catch (error) {
      const tabFallback = readTabFallback();
      memoryState = tabFallback?.state || seedData();
      memorySession = tabFallback?.session || memorySession;
      memoryBusinessId = tabFallback?.businessId || memoryBusinessId;
      memoryToast = tabFallback?.toast || memoryToast;
    }
    if (!memoryState || !memoryState.businesses) memoryState = seedData();
    return normalizeAccountRecords(memoryState);
  }

  function normalizeAccountRecords(state) {
    if (!Array.isArray(state.users)) state.users = [];
    const currentUsers = state.users;
    const cloudUsers = currentUsers.filter(function (account) { return Boolean(account && account.uid); });
    let changed = cloudUsers.length !== currentUsers.length;
    cloudUsers.forEach(function (account) {
      if (Object.prototype.hasOwnProperty.call(account, "password")) {
        delete account.password;
        changed = true;
      }
    });
    state.users = cloudUsers;
    if (changed) persistState();
    return state;
  }

  function safeParse(value, fallback) {
    try {
      return value ? JSON.parse(value) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function migrateState(oldState) {
    const next = seedData();
    if (oldState && Array.isArray(oldState.users)) next.users = oldState.users;
    return next;
  }

  function debounceFn(fn, waitMs) {
    let timer = null;
    return function () {
      const args = arguments;
      const ctx = this;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        timer = null;
        fn.apply(ctx, args);
      }, waitMs || 120);
    };
  }

  function buildLightweightStateCache(state) {
    if (!state || typeof state !== "object") return state;
    const slimBusinesses = {};
    Object.keys(state.businesses || {}).forEach(function (bid) {
      const b = state.businesses[bid];
      if (!b || typeof b !== "object") return;
      slimBusinesses[bid] = {
        ...b,
        photo: typeof b.photo === "string" && b.photo.length > 4000 ? "" : (b.photo || ""),
        items: (b.items || []).map(function (it) {
          return it && typeof it.photo === "string" && it.photo.length > 4000 ? { ...it, photo: "" } : it;
        }),
        menuProducts: (b.menuProducts || []).map(function (mp) {
          return mp && typeof mp.image === "string" && mp.image.length > 4000 ? { ...mp, image: "" } : mp;
        }),
        sales: (b.sales || []).slice(-100),
        history: (b.history || []).slice(-100),
      };
    });
    return { ...state, businesses: slimBusinesses };
  }

  let persistStateTimer = null;
  function flushPersistState() {
    if (persistStateTimer) {
      clearTimeout(persistStateTimer);
      persistStateTimer = null;
    }
    if (!memoryState) return true;
    try {
      const raw = JSON.stringify(memoryState);
      if (raw.length > 2600000) {
        localStorage.setItem(stateKey, JSON.stringify(buildLightweightStateCache(memoryState)));
      } else {
        localStorage.setItem(stateKey, raw);
      }
      return true;
    } catch (error) {
      try {
        localStorage.setItem(stateKey, JSON.stringify(buildLightweightStateCache(memoryState)));
        return true;
      } catch (innerError) {
        persistTabFallback();
        return true;
      }
    }
  }
  window.addEventListener("pagehide", flushPersistState);
  window.addEventListener("beforeunload", flushPersistState);

  function persistState() {
    if (persistStateTimer) clearTimeout(persistStateTimer);
    persistStateTimer = setTimeout(flushPersistState, 220);
    return true;
  }

  function activeBusinessId() {
    try {
      return (
        localStorage.getItem("inventoryActiveBusiness") || memoryBusinessId
      );
    } catch (error) {
      return readTabFallback()?.businessId || memoryBusinessId;
    }
  }

  function getActiveBusiness() {
    const state = getState();
    return (
      state.businesses[activeBusinessId()] ||
      state.businesses.townmart ||
      Object.values(state.businesses)[0]
    );
  }

  function readSession() {
    try {
      return JSON.parse(localStorage.getItem(sessionKey) || "null");
    } catch (error) {
      return memorySession || readTabFallback()?.session || null;
    }
  }

  function getCurrentUser() {
    const authUser = window.auth?.currentUser;
    const session = readSession();
    if (session?.demoAccount === "adminTM" && !window.townMartD1Ready) {
      return { ...localDemoOwner };
    }
    if (!authUser) return null;
    if (!session) return null;
    const user = getState().users.find(function (item) {
      return item.id === session.userId && item.uid === authUser.uid && item.active !== false;
    });
    if (!user) return null;
    if (!user.businessIds || !user.businessIds.length)
      user.businessIds = user.role === "Owner" ? [] : ["townmart"];
    if (user.role !== "Admin" && user.businessIds.length && !user.businessIds.includes(activeBusinessId())) {
      memoryBusinessId = user.businessIds[0];
      try {
        localStorage.setItem("inventoryActiveBusiness", memoryBusinessId);
      } catch (error) {
        persistTabFallback();
      }
    }
    return user;
  }

  const permissions = {
    Admin: ["*"],
    Owner: ["dashboard.view", "product.add", "product.edit", "product.delete", "product.publish", "checkout.create", "stock.add", "stock.adjust", "request.create", "business.add", "business.rename", "business.delete", "account.create", "account.manage"],
    Staff: [
      "dashboard.view",
      "product.add",
      "product.publish",
      "checkout.create",
      "stock.add",
      "request.create",
    ],
    Manager: [
      "dashboard.view",
      "product.add",
      "product.publish",
      "checkout.create",
      "stock.add",
      "request.create",
    ],
  };

  function can(role, action) {
    if (role === "Admin" || role === "Owner") {
      const rules = permissions[role] || [];
      return rules.includes("*") || rules.includes(action);
    }
    const permMap = {
      "checkout.create": "canCheckout",
      "product.add": "canAddProduct",
      "product.publish": "canAddProduct",
      "product.edit": "canEditProduct",
      "product.delete": "canRemoveProduct",
      "stock.add": "canRestock",
      "stock.adjust": "canRestock",
      "history.view": "canViewHistory",
      "sale.refund": "canRefund",
      "sale.void": "canVoidHold",
      "order.hold": "canVoidHold",
    };
    const permKey = permMap[action];
    if (permKey && window.TownMartOverhaul && typeof window.TownMartOverhaul.hasStaffPermission === "function") {
      return window.TownMartOverhaul.hasStaffPermission(permKey);
    }
    const rules = permissions[role] || [];
    return rules.includes("*") || rules.includes(action);
  }

  // Replace this browser-only data layer with API calls when a backend is available.
  function getItems(businessId) {
    const user = getCurrentUser();
    if (
      !user ||
      !can(user.role, "dashboard.view") ||
      (user.role !== "Admin" && !(user.businessIds || []).includes(businessId))
    )
      return [];
    return getState().businesses[businessId]?.items || [];
  }

  function recordStockMovement(itemId, quantity, direction, user) {
    const business = getActiveBusiness();
    const actor = user || getCurrentUser();
    business.stockMovements = business.stockMovements || [];
    business.stockMovements.push({
      id: makeId(),
      businessId: business.id,
      itemId: itemId,
      direction: direction,
      quantity: quantity,
      userId: actor.id,
      userName: actor.name || actor.username,
      role: actor.role,
      timestamp: new Date().toISOString(),
    });
  }

  function localDateString(date) {
    const value = date || new Date();
    return value.getFullYear() + "-" + String(value.getMonth() + 1).padStart(2, "0") + "-" + String(value.getDate()).padStart(2, "0");
  }

  function currentStockBatches(item) {
    const batches = Array.isArray(item.batches) ? item.batches : [];
    if (batches.length || Number(item.quantity || 0) < 1) return batches;
    // Older inventory has no known expiry; keep it visible as an undated batch.
    return [{ id: "legacy-" + item.id, quantity: Number(item.quantity || 0), expiryDate: "", receivedAt: item.createdAt || "" }];
  }

  function receiveStockBatch(item, quantity, expiryDate) {
    const now = new Date().toISOString();
    const batches = currentStockBatches(item).map(function (batch) { return { ...batch }; });
    batches.push({ id: makeId(), quantity: quantity, expiryDate: expiryDate || "", receivedAt: now });
    item.batches = batches;
    item.lastStockUpdateAt = now;
  }

  function consumeStockBatches(item, quantity) {
    let remaining = quantity;
    const batches = currentStockBatches(item).map(function (batch) { return { ...batch }; });
    batches.sort(function (a, b) {
      if (!a.expiryDate) return b.expiryDate ? 1 : 0;
      if (!b.expiryDate) return -1;
      return a.expiryDate.localeCompare(b.expiryDate);
    });
    batches.forEach(function (batch) {
      const used = Math.min(Number(batch.quantity || 0), remaining);
      batch.quantity = Number(batch.quantity || 0) - used;
      remaining -= used;
    });
    item.batches = batches.filter(function (batch) { return batch.quantity > 0; });
    item.lastStockUpdateAt = new Date().toISOString();
  }

  function batchExpirySummary(item) {
    return currentStockBatches(item).filter(function (batch) { return Number(batch.quantity || 0) > 0; })
      .sort(function (a, b) { return (a.expiryDate || "9999-12-31").localeCompare(b.expiryDate || "9999-12-31"); })[0] || null;
  }

  function daysUntilDate(dateString) {
    if (!dateString) return null;
    const today = localDateString();
    return Math.round((new Date(dateString + "T00:00:00") - new Date(today + "T00:00:00")) / 86400000);
  }

  function stockAgeDays(item) {
    const date = item.lastStockUpdateAt || item.createdAt;
    if (!date) return null;
    return Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 86400000));
  }

  function expiryLabel(item) {
    if (Number(item.quantity || 0) < 1) return "No expiry (no stock)";
    const batch = batchExpirySummary(item);
    if (!batch) return "No expiry (no stock)";
    if (!batch.expiryDate) return "Expiry not recorded";
    const days = daysUntilDate(batch.expiryDate);
    return days < 0
      ? "Expired " + batch.expiryDate + " (" + Math.abs(days) + "d ago)"
      : days === 0
        ? "Expires today · " + batch.expiryDate
        : "Next expiry: " + batch.expiryDate + " (in " + days + "d)";
  }

  function stockTrackingElement(item, options) {
    const opts = options || {};
    const allowRemoveExpired = Boolean(opts.allowRemoveExpired);
    const wrap = document.createElement("div");
    wrap.className = "stock-tracking";
    const headerRow = document.createElement("div");
    headerRow.className = "stock-tracking-header";
    const headerCopy = document.createElement("div");
    headerCopy.className = "stock-tracking-copy";
    const expiry = document.createElement("strong");
    expiry.className = "stock-expiry-label";
    expiry.textContent = expiryLabel(item);
    const age = document.createElement("span");
    const ageDays = stockAgeDays(item);
    age.textContent = ageDays == null ? "Stock age unavailable" : "Stock updated " + ageDays + "d ago";
    headerCopy.append(expiry, age);
    headerRow.appendChild(headerCopy);

    const batches = Number(item.quantity || 0) < 1
      ? []
      : currentStockBatches(item).filter(function (batch) { return Number(batch.quantity || 0) > 0; });
    const expiredBatches = batches.filter(function (batch) {
      return Boolean(batch.expiryDate) && daysUntilDate(batch.expiryDate) < 0;
    });
    const expiringBatches = batches.filter(function (batch) {
      const d = batch.expiryDate ? daysUntilDate(batch.expiryDate) : null;
      return d != null && d <= 14;
    });
    const hasBatchDefectFlags = batches.some(function (batch) { return Boolean(batch.hasDefect); });
    const defectiveBatches = batches.filter(function (batch) {
      return Boolean(batch.hasDefect) || (!hasBatchDefectFlags && Boolean(item.hasDefect) && batches.length === 1);
    });
    const totalExpiredUnits = expiredBatches.reduce(function (sum, b) { return sum + Number(b.quantity || 0); }, 0);

    if (allowRemoveExpired && expiredBatches.length > 0) {
      const removeAllBtn = document.createElement("button");
      removeAllBtn.type = "button";
      removeAllBtn.className = "button button-danger button-xs remove-expired-all-btn";
      removeAllBtn.textContent = "Remove All Expired (" + totalExpiredUnits + ")";
      removeAllBtn.addEventListener("click", async function () {
        if (removeAllBtn.disabled) return;
        const confirmFn = typeof showConfirmModal === "function" ? showConfirmModal : (typeof showTownMartConfirm === "function" ? showTownMartConfirm : null);
        const ok = confirmFn
          ? await confirmFn({
              eyebrow: "REMOVE EXPIRED STOCK",
              title: "Remove expired stock?",
              message: "This removes " + totalExpiredUnits + " expired unit(s) from " + item.name + ". The product stays in inventory with updated stock and no expiry if no stock remains.",
              confirmLabel: "Remove Expired",
              danger: true,
            })
          : window.confirm("Remove " + totalExpiredUnits + " expired unit(s) from " + item.name + "?");
        if (!ok) return;
        removeAllBtn.disabled = true;
        removeAllBtn.textContent = "Removing...";
        const result = await removeExpiredStockBatch(item.id, "", { allowExpiring: false });
        if (!result.ok) {
          removeAllBtn.disabled = false;
          removeAllBtn.textContent = "Remove All Expired (" + totalExpiredUnits + ")";
          notify(result.error || "Could not remove expired stock.");
          return;
        }
        notify("Removed " + result.removedQuantity + " expired unit(s) from " + item.name + ".");
        if (typeof opts.onUpdated === "function") opts.onUpdated(result.item, result.removedQuantity);
      });
      headerRow.appendChild(removeAllBtn);
    }

    wrap.appendChild(headerRow);
    if (batches.length) {
      const details = document.createElement("details");
      details.className = "stock-batch-details";
      if (allowRemoveExpired && (expiringBatches.length > 0 || defectiveBatches.length > 0)) details.open = true;
      const summary = document.createElement("summary");
      const summaryParts = [batches.length + (batches.length === 1 ? " stock batch" : " stock batches")];
      if (expiredBatches.length) summaryParts.push(expiredBatches.length + " expired");
      else if (expiringBatches.length) summaryParts.push(expiringBatches.length + " nearing expiry");
      if (defectiveBatches.length) summaryParts.push("⚠ " + defectiveBatches.length + " defective");
      summary.textContent = summaryParts.join(" · ");
      const list = document.createElement("ul");
      list.className = "stock-batch-list";
      batches.forEach(function (batch) {
        const line = document.createElement("li");
        const days = batch.expiryDate ? daysUntilDate(batch.expiryDate) : null;
        const isExpired = days != null && days < 0;
        const isExpiringSoon = days != null && days >= 0 && days <= 14;
        const isDefectiveBatch = Boolean(batch.hasDefect) || (!hasBatchDefectFlags && Boolean(item.hasDefect) && batches.length === 1);
        const batchDefectDesc = batch.defectDescription || (!hasBatchDefectFlags && item.hasDefect ? item.defectDescription : "");
        line.className =
          "stock-batch-row" +
          (isExpired ? " is-expired" : isExpiringSoon ? " is-expiring-soon" : "") +
          (isDefectiveBatch ? " is-defective-batch" : "");
        const copyWrap = document.createElement("div");
        copyWrap.className = "stock-batch-copy";
        const text = document.createElement("span");
        text.className = "stock-batch-text";
        text.textContent = batch.quantity + " units · " + (batch.expiryDate
          ? (isExpired
              ? "Expired " + batch.expiryDate + " (" + Math.abs(days) + "d ago)"
              : days === 0
                ? "Expires today · " + batch.expiryDate
                : "expires " + batch.expiryDate + (days <= 14 ? " (in " + days + "d)" : ""))
          : "expiry not recorded");
        copyWrap.appendChild(text);
        if (isDefectiveBatch) {
          const defectNote = document.createElement("span");
          defectNote.className = "stock-batch-defect-note";
          defectNote.textContent = batchDefectDesc
            ? "⚠ Defect: " + batchDefectDesc
            : "⚠ Marked as defective";
          copyWrap.appendChild(defectNote);
        }
        line.appendChild(copyWrap);
        if (allowRemoveExpired && (isExpired || isExpiringSoon)) {
          const removeBtn = document.createElement("button");
          removeBtn.type = "button";
          removeBtn.className = "button button-danger button-xs remove-expired-batch-btn";
          removeBtn.textContent = isExpired ? "Remove Expired" : "Remove Batch";
          removeBtn.setAttribute("aria-label", "Remove batch of " + batch.quantity + " units (" + batch.expiryDate + ")");
          removeBtn.addEventListener("click", async function () {
            if (removeBtn.disabled) return;
            const confirmFn = typeof showConfirmModal === "function" ? showConfirmModal : (typeof showTownMartConfirm === "function" ? showTownMartConfirm : null);
            const ok = confirmFn
              ? await confirmFn({
                  eyebrow: isExpired ? "REMOVE EXPIRED BATCH" : "REMOVE EXPIRING BATCH",
                  title: isExpired ? "Remove expired batch?" : "Remove expiring batch?",
                  message: "Remove " + batch.quantity + " unit(s) (" + (isExpired ? "expired " : "expiring ") + batch.expiryDate + ") from " + item.name + "? The product will stay in inventory with updated stock (and no expiry if 0 stock remains).",
                  confirmLabel: "Remove Batch",
                  danger: true,
                })
              : window.confirm("Remove " + batch.quantity + " unit(s) (" + batch.expiryDate + ") from " + item.name + "?");
            if (!ok) return;
            removeBtn.disabled = true;
            removeBtn.textContent = "Removing...";
            const result = await removeExpiredStockBatch(item.id, batch.id || "", { allowExpiring: true });
            if (!result.ok) {
              removeBtn.disabled = false;
              removeBtn.textContent = isExpired ? "Remove Expired" : "Remove Batch";
              notify(result.error || "Could not remove stock batch.");
              return;
            }
            notify("Removed " + result.removedQuantity + " unit(s) from " + item.name + ".");
            if (typeof opts.onUpdated === "function") opts.onUpdated(result.item, result.removedQuantity);
          });
          line.appendChild(removeBtn);
        }
        list.appendChild(line);
      });
      details.append(summary, list);
      wrap.appendChild(details);
    }
    return wrap;
  }

  function checkoutAvailableQuantity(item) {
    const total = Math.max(0, Number(item.quantity || 0));
    if (item.checkoutQuantity != null && Number.isInteger(Number(item.checkoutQuantity))) {
      return Math.min(total, Math.max(0, Number(item.checkoutQuantity)));
    }
    return item.catalogListed === false ? 0 : total;
  }

  async function addItem(item) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "product.add"))
      return { ok: false, error: "You don't have access to add products." };
    const business = getActiveBusiness();
    if (user.role !== "Admin" && !(user.businessIds || []).includes(business.id)) return { ok: false, error: "Choose or add a business in Settings before adding products." };
    const name = String(item.name || "").trim();
    const price = Number(item.price);
    const quantity = Number(item.quantity);
    if (
      !name ||
      !item.category ||
      !Number.isFinite(price) ||
      price < 0 ||
      price > 1000000 ||
      !Number.isInteger(quantity) ||
      quantity < 0 ||
      quantity > 100000 ||
      (quantity > 0 && item.expiryDate && daysUntilDate(item.expiryDate) < 0)
    )
      return {
        ok: false,
        error: "Check the product name, category, price, and stock amount.",
      };
    business.categories = business.categories || [];
    const items = business.items || [];
    if (
      items.some(function (existing) {
        return (
          existing.name.trim().toLowerCase() === item.name.trim().toLowerCase()
        );
      })
    )
      return { ok: false, error: "A product with this name already exists." };
    const barcode = String(item.barcode || "").trim();
    if (barcode && items.some(function (existing) {
      return [existing.barcode, existing.code, existing.sku].some(function (value) {
        return value && String(value).trim().toLowerCase() === barcode.toLowerCase();
      });
    })) return { ok: false, error: "This barcode is already assigned to another product." };
    const cleanExpiry = isOtherCategory(item.category) ? "" : (item.expiryDate || "");
    const lowStockLevel = Number.isInteger(Number(item.lowStockThreshold)) && Number(item.lowStockThreshold) >= 0
      ? Number(item.lowStockThreshold)
      : Number(read(keys.preferences, {}).lowStockThreshold ?? 5);
    const hasDefect = Boolean(item.hasDefect);
    const defectDescription = hasDefect ? String(item.defectDescription || "").trim().slice(0, 200) : "";
    const saved = {
      ...item,
      name: name,
      store: business.name,
      subCategory: String(item.subCategory || "").trim(),
      expiryDate: cleanExpiry,
      barcode: barcode,
      hasDefect: hasDefect,
      defectDescription: defectDescription,
      catalogListed: item.catalogListed !== false,
      checkoutQuantity: item.catalogListed === false ? 0 : quantity,
      id: makeId(),
      businessId: business.id,
      priceCents: Math.round(price * 100),
      createdAt: new Date().toISOString(),
      lastStockUpdateAt: quantity > 0 ? new Date().toISOString() : "",
      batches: quantity > 0 ? [{ id: makeId(), quantity: quantity, expiryDate: cleanExpiry, receivedAt: new Date().toISOString(), ...(hasDefect ? { hasDefect: true, defectDescription: defectDescription } : {}) }] : [],
      lowStockThreshold: lowStockLevel,
    };
    const createRemote = typeof window.createProductInFirestore === "function"
      ? window.createProductInFirestore
      : window.saveProductToFirestore;
    if (typeof createRemote === "function") {
      try {
        const remoteSaved = await createRemote(business.id, saved);
        if (remoteSaved && typeof remoteSaved === "object") {
          Object.assign(saved, remoteSaved, {
            subCategory: saved.subCategory || remoteSaved.subCategory || "",
            lowStockThreshold: saved.lowStockThreshold,
          });
        }
      } catch (error) {
        return { ok: false, error: error.message || "Could not save this product to shared inventory." };
      }
    }
    business.items = [saved].concat(items);
    if (quantity > 0) recordStockMovement(saved.id, quantity, "IN", user);
    if (
      !business.categories.some(function (category) {
        return category.name === item.category;
      })
    )
      business.categories.push({
        id: makeId(),
        businessId: business.id,
        name: item.category,
      });
    appendAction(
      "PRODUCT_ADDED",
      saved.name +
        " · " +
        saved.quantity +
        " units" +
        (quantity > 0 && cleanExpiry ? " · expires " + cleanExpiry : "") +
        (saved.hasDefect ? " · Defective" + (saved.defectDescription ? ": " + saved.defectDescription : "") : ""),
      user,
    );
    persistState();
    return { ok: true, item: saved };
  }

  async function addStock(itemId, quantity, expiryDate, lowStockThreshold) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "stock.add"))
      return { ok: false, error: "You don't have access to add stock." };
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100000)
      return { ok: false, error: "Enter a whole quantity from 1 to 100,000." };
    const business = getActiveBusiness();
    const item = business.items.find(function (entry) {
      return entry.id === itemId;
    });
    if (!item) return { ok: false, error: "Product could not be found." };
    const safeExpiry = isOtherCategory(item.category) ? "" : String(expiryDate || "");
    if (safeExpiry && daysUntilDate(safeExpiry) < 0) return { ok: false, error: "Enter a valid expiry date today or later." };
    const hasThreshold = lowStockThreshold !== undefined && lowStockThreshold !== "" && Number.isInteger(Number(lowStockThreshold)) && Number(lowStockThreshold) >= 0;
    const nextThreshold = hasThreshold ? Number(lowStockThreshold) : undefined;
    let sharedItem = null;
    if (!navigator.onLine && window.TownMartOverhaul && typeof window.TownMartOverhaul.enqueueOfflineOp === "function") {
      window.TownMartOverhaul.enqueueOfflineOp("stockMovement", {
        productId: itemId,
        direction: movement,
        quantity: quantity,
        expiryDate: safeExpiry,
        unitType: unitType,
        ...(nextThreshold !== undefined ? { lowStockThreshold: nextThreshold } : {}),
        ...(cleanReason ? { reason: cleanReason } : {}),
        ...(opts.supplierName ? { supplierName: opts.supplierName } : {}),
        ...(opts.purchaseUnitType ? { purchaseUnitType: opts.purchaseUnitType } : {}),
        ...(opts.itemsPerPack != null ? { itemsPerPack: opts.itemsPerPack } : {}),
        ...(opts.unitCostCents != null ? { unitCostCents: opts.unitCostCents } : {}),
      });
    } else if (typeof window.changeProductStockInFirestore === "function") {
      try {
        sharedItem = await window.changeProductStockInFirestore(business.id, itemId, quantity, {
          direction: "IN",
          expiryDate: safeExpiry,
          batchId: makeId(),
          ...(nextThreshold !== undefined ? { lowStockThreshold: nextThreshold } : {}),
        });
      } catch (error) {
        return { ok: false, error: error.message || "Stock update failed. Refresh and try again." };
      }
    }
    if (!sharedItem && Number(item.quantity || 0) + quantity > 100000)
      return { ok: false, error: "Stock cannot exceed 100,000 units." };
    item.quantity = sharedItem ? Number(sharedItem.quantity) : Number(item.quantity || 0) + quantity;
    if (nextThreshold !== undefined) item.lowStockThreshold = nextThreshold;
    if (sharedItem?.batches) { item.batches = sharedItem.batches; item.lastStockUpdateAt = sharedItem.lastStockUpdateAt; }
    else receiveStockBatch(item, quantity, safeExpiry);
    recordStockMovement(item.id, quantity, "IN", user);
    appendAction("STOCK_ADDED", item.name + " · " + quantity + " units" + (safeExpiry ? " · expires " + safeExpiry : ""), user);
    persistState();
    if (!sharedItem && typeof window.saveProductToFirestore === "function") {
      window.saveProductToFirestore(business.id, item).catch(function (err) {
        console.warn("Cloudflare product sync failed:", err);
      });
    }
    return { ok: true, item: item };
  }

  async function adjustStock(itemId, quantity, direction, expiryDate, lowStockThreshold, reason, extra) {
    const opts = extra || {};
    const unitType = String(opts.unitType || "stock").toLowerCase();
    const user = getCurrentUser();
    const movement = String(direction || "").toUpperCase();
    const cleanReason = String(reason || "").trim().slice(0, 160);
    if (!user || !can(user.role, "stock.add"))
      return { ok: false, error: "You don't have access to change stock." };
    const validQty = unitType === "scale"
      ? (Number.isFinite(quantity) && quantity > 0 && quantity <= 1000000)
      : (Number.isInteger(quantity) && quantity >= 1 && quantity <= 100000);
    if ((movement !== "IN" && movement !== "OUT") || !validQty)
      return { ok: false, error: unitType === "scale" ? "Enter a valid positive measurement amount." : "Enter a whole quantity from 1 to 100,000." };
    const business = getActiveBusiness();
    const item = (business.items || []).find(function (entry) { return entry.id === itemId; });
    if (!item) return { ok: false, error: "Product could not be found." };
    const safeExpiry = movement === "IN" && !isOtherCategory(item.category) ? String(expiryDate || "") : "";
    if (movement === "IN" && safeExpiry && daysUntilDate(safeExpiry) < 0) return { ok: false, error: "Enter a valid expiry date today or later." };
    const hasThreshold = movement === "IN" && lowStockThreshold !== undefined && lowStockThreshold !== "" && Number.isInteger(Number(lowStockThreshold)) && Number(lowStockThreshold) >= 0;
    const nextThreshold = hasThreshold ? Number(lowStockThreshold) : undefined;
    const delta = movement === "OUT" ? -quantity : quantity;
    let sharedItem = null;
    if (!navigator.onLine && window.TownMartOverhaul && typeof window.TownMartOverhaul.enqueueOfflineOp === "function") {
      window.TownMartOverhaul.enqueueOfflineOp("stockMovement", {
        productId: itemId,
        direction: movement,
        quantity: quantity,
        expiryDate: safeExpiry,
        unitType: unitType,
        ...(nextThreshold !== undefined ? { lowStockThreshold: nextThreshold } : {}),
        ...(cleanReason ? { reason: cleanReason } : {}),
        ...(opts.supplierName ? { supplierName: opts.supplierName } : {}),
        ...(opts.purchaseUnitType ? { purchaseUnitType: opts.purchaseUnitType } : {}),
        ...(opts.itemsPerPack != null ? { itemsPerPack: opts.itemsPerPack } : {}),
        ...(opts.unitCostCents != null ? { unitCostCents: opts.unitCostCents } : {}),
      });
    } else if (typeof window.changeProductStockInFirestore === "function") {
      try {
        sharedItem = await window.changeProductStockInFirestore(business.id, itemId, delta, {
          direction: movement,
          expiryDate: safeExpiry,
          batchId: makeId(),
          unitType: unitType,
          ...(nextThreshold !== undefined ? { lowStockThreshold: nextThreshold } : {}),
          ...(cleanReason ? { reason: cleanReason } : {}),
          ...(opts.defectType ? { defectType: opts.defectType } : {}),
          ...(opts.defectAction ? { defectAction: opts.defectAction } : {}),
          ...(opts.defectRecommendedAction ? { defectRecommendedAction: opts.defectRecommendedAction } : {}),
          ...(opts.defectDescription ? { defectDescription: opts.defectDescription } : {}),
          ...(opts.supplierName ? { supplierName: opts.supplierName } : {}),
          ...(opts.purchaseUnitType ? { purchaseUnitType: opts.purchaseUnitType } : {}),
          ...(opts.itemsPerPack != null ? { itemsPerPack: opts.itemsPerPack } : {}),
          ...(opts.unitCostCents != null ? { unitCostCents: opts.unitCostCents } : {}),
          ...(opts.packCostCents != null ? { packCostCents: opts.packCostCents } : {}),
          ...(opts.dozenCostCents != null ? { dozenCostCents: opts.dozenCostCents } : {}),
          ...(opts.costPerUnitCents != null ? { costPerUnitCents: opts.costPerUnitCents } : {}),
        });
      } catch (error) {
        return { ok: false, error: error.message || "Stock update failed. Refresh and try again." };
      }
    }
    const nextQuantity = sharedItem ? Number(sharedItem.quantity) : Number(item.quantity || 0) + delta;
    if (!sharedItem && nextQuantity < 0)
      return { ok: false, error: "There isn't enough stock for that quantity." };
    if (!sharedItem && nextQuantity > 100000)
      return { ok: false, error: "Stock cannot exceed 100,000 units." };
    const currentCheckoutQuantity = checkoutAvailableQuantity(item);
    item.quantity = nextQuantity;
    if (nextThreshold !== undefined) item.lowStockThreshold = nextThreshold;
    if (sharedItem) {
      ["totalEggs", "displayEggs", "remainingInOpenUnit", "setAsideQuantity", "setAsideEggs", "setAsideAmount", "hasDefect", "defectType", "defectAction", "defectRecommendedAction", "defectDescription"].forEach(function (k) {
        if (sharedItem[k] !== undefined) item[k] = sharedItem[k];
      });
    }
    if (sharedItem?.batches) { item.batches = sharedItem.batches; item.lastStockUpdateAt = sharedItem.lastStockUpdateAt; }
    else if (movement === "IN") receiveStockBatch(item, quantity, safeExpiry);
    else consumeStockBatches(item, quantity);
    item.checkoutQuantity = sharedItem && sharedItem.checkoutQuantity != null
      ? Number(sharedItem.checkoutQuantity)
      : Math.min(nextQuantity, currentCheckoutQuantity);
    if (item.quantity < 1) {
      item.batches = [];
      item.expiryDate = "";
    } else {
      const nextBatch = batchExpirySummary(item);
      item.expiryDate = nextBatch && nextBatch.expiryDate ? nextBatch.expiryDate : "";
    }
    if (item.checkoutQuantity < 1) item.catalogListed = false;
    recordStockMovement(item.id, quantity, movement, user);
    appendAction(movement === "OUT" ? "STOCK_DEDUCTED" : "STOCK_ADDED", item.name + " · " + quantity + " units" + (movement === "IN" && safeExpiry ? " · expires " + safeExpiry : "") + (cleanReason ? " · Reason: " + cleanReason : ""), user);
    persistState();
    if (!sharedItem && typeof window.saveProductToFirestore === "function") {
      window.saveProductToFirestore(business.id, item).catch(function (err) {
        console.warn("Cloudflare product sync failed:", err);
      });
    }
    return { ok: true, item: item };
  }

  async function removeExpiredStockBatch(itemId, batchId, options) {
    const opts = options || {};
    const allowExpiring = Boolean(opts.allowExpiring);
    const user = getCurrentUser();
    if (!user || !can(user.role, "stock.add"))
      return { ok: false, error: "You don't have access to remove expired stock." };
    const business = getActiveBusiness();
    const item = (business.items || []).find(function (entry) { return entry.id === itemId; });
    if (!item) return { ok: false, error: "Product could not be found." };
    const today = localDateString();
    const batches = currentStockBatches(item).filter(function (b) { return Number(b.quantity || 0) > 0; });
    const targets = batches.filter(function (b) {
      if (batchId) {
        if (String(b.id) !== String(batchId)) return false;
        return allowExpiring ? true : Boolean(b.expiryDate && daysUntilDate(b.expiryDate) < 0);
      }
      return Boolean(b.expiryDate && daysUntilDate(b.expiryDate) < 0);
    });
    if (!targets.length) return { ok: false, error: "No matching stock batches found to remove." };
    const removedLocal = targets.reduce(function (sum, b) { return sum + Number(b.quantity || 0); }, 0);
    let sharedItem = null;
    let removedQuantity = removedLocal;
    if (typeof window.removeExpiredStockBatchInFirestore === "function") {
      try {
        const res = await window.removeExpiredStockBatchInFirestore(business.id, itemId, batchId || "", today, {
          allowExpiring: allowExpiring,
          quantity: removedLocal,
        });
        sharedItem = res?.product || null;
        if (res?.removedQuantity != null) removedQuantity = Number(res.removedQuantity);
      } catch (error) {
        return { ok: false, error: error.message || "Could not remove expired stock. Refresh and try again." };
      }
    }
    if (sharedItem) {
      item.quantity = Number(sharedItem.quantity || 0);
      item.checkoutQuantity = Number(sharedItem.checkoutQuantity ?? Math.min(item.quantity, checkoutAvailableQuantity(item)));
      item.batches = (sharedItem.batches || []).filter(function (b) { return Number(b.quantity || 0) > 0; });
      item.lastStockUpdateAt = sharedItem.lastStockUpdateAt || new Date().toISOString();
      if (sharedItem.totalEggs !== undefined) item.totalEggs = Number(sharedItem.totalEggs);
      if (sharedItem.displayEggs !== undefined) item.displayEggs = Number(sharedItem.displayEggs);
      if (sharedItem.remainingInOpenUnit !== undefined) item.remainingInOpenUnit = Number(sharedItem.remainingInOpenUnit);
    } else {
      const targetIds = new Set(targets.map(function (b) { return String(b.id); }));
      const prevEggs = item.isEggProduct ? getEggCounts(item) : null;
      item.batches = batches.filter(function (b) { return !targetIds.has(String(b.id)); });
      item.quantity = Math.max(0, Number(item.quantity || 0) - removedLocal);
      item.checkoutQuantity = Math.min(item.quantity, checkoutAvailableQuantity(item));
      if (prevEggs) {
        item.totalEggs = item.quantity <= 0 ? 0 : Math.min(item.quantity * prevEggs.perTray, Math.max(0, prevEggs.totalEggs - removedLocal * prevEggs.perTray));
        item.displayEggs = item.checkoutQuantity <= 0 ? 0 : Math.min(item.totalEggs, item.checkoutQuantity * prevEggs.perTray, prevEggs.displayEggs);
      }
      if (item.isPowderProduct && item.quantity <= 0) {
        item.remainingInOpenUnit = 0;
      }
      item.lastStockUpdateAt = new Date().toISOString();
    }
    item.quantity = Math.max(0, Number(item.quantity || 0));
    if (item.quantity < 1) {
      item.batches = [];
      item.expiryDate = "";
    } else {
      const nextBatch = batchExpirySummary(item);
      item.expiryDate = nextBatch && nextBatch.expiryDate ? nextBatch.expiryDate : "";
    }
    if (item.checkoutQuantity < 1) item.catalogListed = false;
    recordStockMovement(item.id, removedQuantity, "OUT", user);
    appendAction("EXPIRED_STOCK_REMOVED", item.name + " · " + removedQuantity + " expired/expiring unit(s) removed", user);
    persistState();
    window.dispatchEvent(new Event("townmart:products-updated"));
    window.dispatchEvent(new Event("townmart:business-data-updated"));
    return { ok: true, item: item, removedQuantity: removedQuantity };
  }

  async function editItem(itemId, updates) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "product.edit"))
      return { ok: false, error: "You don't have access to edit products." };
    const business = getActiveBusiness();
    const name = String(updates.name || "").trim();
    const price = Number(updates.price);
    if (!name || !Number.isFinite(price) || price < 0 || price > 1000000)
      return { ok: false, error: "Enter a product name and valid price." };
    if (
      business.items.some(function (item) {
        return (
          item.id !== itemId &&
          item.name.trim().toLowerCase() === name.toLowerCase()
        );
      })
    )
      return { ok: false, error: "A product with this name already exists." };
    const item = business.items.find(function (entry) {
      return entry.id === itemId;
    });
    if (!item) return { ok: false, error: "Product could not be found." };
    const barcode = String(updates.barcode || "").trim();
    if (barcode && business.items.some(function (other) {
      return other.id !== itemId && [other.barcode, other.code, other.sku].some(function (value) {
        return value && String(value).trim().toLowerCase() === barcode.toLowerCase();
      });
    })) return { ok: false, error: "This barcode is already assigned to another product." };
    const nextCategory = updates.category || item.category;
    const nextExpiry = isOtherCategory(nextCategory) ? "" : (updates.expiryDate !== undefined ? updates.expiryDate : item.expiryDate);
    const nextLowStock = updates.lowStockThreshold !== undefined && Number.isInteger(Number(updates.lowStockThreshold)) && Number(updates.lowStockThreshold) >= 0
      ? Number(updates.lowStockThreshold)
      : Number(item.lowStockThreshold ?? 5);
    const nextHasDefect = updates.hasDefect !== undefined ? Boolean(updates.hasDefect) : Boolean(item.hasDefect);
    const nextDefectDescription = nextHasDefect
      ? String(updates.defectDescription !== undefined ? updates.defectDescription : (item.defectDescription || "")).trim().slice(0, 200)
      : "";
    const updated = Object.assign({}, item, updates, {
      name: name,
      store: business.name,
      subCategory: updates.subCategory !== undefined ? String(updates.subCategory || "").trim() : (item.subCategory || ""),
      expiryDate: nextExpiry,
      lowStockThreshold: nextLowStock,
      barcode: barcode,
      hasDefect: nextHasDefect,
      defectDescription: nextDefectDescription,
      price: price,
      priceCents: Math.round(price * 100),
      businessId: business.id,
    });
    if (typeof window.updateProductMetadataInFirestore === "function") {
      try {
        const shared = await window.updateProductMetadataInFirestore(business.id, updated);
        if (shared) {
          updated.quantity = Number(shared.quantity || 0);
          if (shared.checkoutQuantity != null) updated.checkoutQuantity = Number(shared.checkoutQuantity);
        }
      } catch (error) {
        return { ok: false, error: error.message || "Could not save this product to shared inventory." };
      }
    }
    Object.assign(item, updated);
    business.categories = business.categories || [];
    if (
      updates.category &&
      !business.categories.some(function (category) {
        return category.name === updates.category;
      })
    )
      business.categories.push({
        id: makeId(),
        businessId: business.id,
        name: updates.category,
      });
    appendAction("PRODUCT_EDITED", name, user);
    persistState();
    return { ok: true, item: item };
  }

  async function publishProductToCatalog(itemId) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "product.publish"))
      return { ok: false, error: "You don't have access to publish products." };
    const business = getActiveBusiness();
    const item = (business.items || []).find(function (entry) { return entry.id === itemId; });
    if (!item) return { ok: false, error: "Product could not be found." };
    if (item.catalogListed !== false) return { ok: true, item: item };
    const updated = {
      ...item,
      catalogListed: true,
      checkoutQuantity: Number(item.quantity || 0),
    };
    if (typeof window.updateProductMetadataInFirestore === "function") {
      try {
        await window.updateProductMetadataInFirestore(business.id, updated);
      } catch (error) {
        return { ok: false, error: error.message || "Could not publish this product." };
      }
    }
    Object.assign(item, updated);
    appendAction("PRODUCT_PUBLISHED", item.name + " added to checkout", user);
    persistState();
    return { ok: true, item: item };
  }

  async function moveCheckoutStockToInventory(itemId, quantity) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "product.edit"))
      return { ok: false, error: "You don't have access to move stock into inventory." };
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100000)
      return { ok: false, error: "Enter a whole quantity from 1 to 100,000." };
    const business = getActiveBusiness();
    const item = (business.items || []).find(function (entry) { return entry.id === itemId; });
    if (!item) return { ok: false, error: "Product could not be found." };
    let updated;
    if (typeof window.moveCatalogStockToInventoryInFirestore === "function") {
      try {
        updated = await window.moveCatalogStockToInventoryInFirestore(business.id, itemId, quantity);
      } catch (error) {
        return { ok: false, error: error.message || "Could not move stock. Refresh and try again." };
      }
    }
    if (!updated) {
      const available = checkoutAvailableQuantity(item);
      if (quantity > available)
        return { ok: false, error: "Only " + available + " units are available in Products." };
      const remaining = available - quantity;
      updated = { ...item, checkoutQuantity: remaining, catalogListed: remaining > 0 };
      if (item.isEggProduct) {
        const e = getEggCounts(item);
        updated.totalEggs = e.totalEggs;
        updated.displayEggs = remaining <= 0 ? 0 : Math.min(e.totalEggs, remaining * e.perTray, Math.max(0, e.displayEggs - quantity * e.perTray));
      }
    }
    Object.assign(item, updated);
    appendAction("MOVED_TO_INVENTORY", item.name + " · " + quantity + " units", user);
    persistState();
    return { ok: true, item: item, moved: quantity };
  }

  async function moveInventoryStockToProducts(itemId, quantity) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "product.edit"))
      return { ok: false, error: "You don't have access to move stock into Products." };
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100000)
      return { ok: false, error: "Enter a whole quantity from 1 to 100,000." };
    const business = getActiveBusiness();
    const item = (business.items || []).find(function (entry) { return entry.id === itemId; });
    if (!item) return { ok: false, error: "Product could not be found." };
    let updated;
    if (typeof window.moveInventoryStockToProductsInFirestore === "function") {
      try {
        updated = await window.moveInventoryStockToProductsInFirestore(business.id, itemId, quantity);
      } catch (error) {
        return { ok: false, error: error.message || "Could not move stock. Refresh and try again." };
      }
    }
    if (!updated) {
      const total = Math.max(0, Number(item.quantity || 0));
      const inProducts = checkoutAvailableQuantity(item);
      const inInventory = total - inProducts;
      if (quantity > inInventory)
        return { ok: false, error: "Only " + inInventory + " units are available in Inventory." };
      const nextDisplay = inProducts + quantity;
      updated = { ...item, checkoutQuantity: nextDisplay, catalogListed: true };
      if (item.isEggProduct) {
        const e = getEggCounts(item);
        updated.totalEggs = e.totalEggs;
        updated.displayEggs = Math.min(e.totalEggs, nextDisplay * e.perTray, e.displayEggs + quantity * e.perTray);
      }
    }
    Object.assign(item, updated);
    appendAction("MOVED_TO_PRODUCTS", item.name + " · " + quantity + " units", user);
    persistState();
    return { ok: true, item: item, moved: quantity };
  }

  async function removeItems(itemIds) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "product.delete"))
      return { ok: false, error: "You don't have access to remove products." };
    const business = getActiveBusiness();
    const removed = business.items.filter(function (item) {
      return itemIds.includes(item.id);
    });
    if (typeof window.deleteProductFromFirestore === "function") {
      try {
        for (const item of removed) await window.deleteProductFromFirestore(business.id, item.id);
      } catch (error) {
        return { ok: false, error: error.message || "Could not remove the product from shared inventory." };
      }
    }
    business.items = business.items.filter(function (item) {
      return !itemIds.includes(item.id);
    });
    removed.forEach(function (item) {
      appendAction("PRODUCT_DELETED", item.name, user);
    });
    persistState();
    return { ok: true, removed: removed };
  }

  async function createSale(cartLines) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "checkout.create"))
      return { ok: false, error: "You don't have access to checkout." };
    const business = getActiveBusiness();
    const items = business.items || [];
    const lines = [];
    for (const line of cartLines) {
      const item = items.find(function (entry) {
        return entry.id === line.id;
      });
      const qty = Number(line.quantity);
      if (!item || !Number.isInteger(qty) || qty < 1)
        return { ok: false, error: "Review the checkout quantities." };
      const available = checkoutAvailableQuantity(item);
      const sellUnit = String(line.sellUnit || "").toLowerCase();
      let maxAllowed = available;
      let unitPriceCents = Number.isInteger(item.priceCents)
        ? item.priceCents
        : Math.round(Number(item.price || 0) * 100);
      if (item.isEggProduct && sellUnit === "egg") {
        const eggCounts = getEggCounts(item);
        maxAllowed = eggCounts.displayEggs;
        unitPriceCents = getEggPriceCents(item);
      } else if (item.isPowderProduct && Number(item.unitAmount || 0) > 0 && sellUnit !== "stock") {
        const pStats = getPowderStats(item, true);
        if (pStats.serving > 0) {
          maxAllowed = Math.floor(pStats.totalRemaining / pStats.serving);
        }
      }
      if (qty > maxAllowed)
        return {
          ok: false,
          error:
            "Only " +
            maxAllowed +
            (sellUnit === "egg" ? " eggs" : sellUnit === "serving" ? " servings" : "") +
            " left of " +
            item.name +
            ".",
        };
      lines.push({
        item: item,
        qty: qty,
        sellUnit: sellUnit,
        unitPriceCents: unitPriceCents,
        subtotalCents: unitPriceCents * qty,
      });
    }
    if (!lines.length)
      return { ok: false, error: "Add a product to the checkout first." };
    const sale = {
      id: makeId(),
      businessId: business.id,
      userId: user.id,
      userName: user.name || user.username,
      role: user.role,
      timestamp: new Date().toISOString(),
      items: lines.map(function (line) {
        return {
          itemId: line.item.id,
          nameSnapshot: line.item.name,
          unitPriceSnapshot: line.unitPriceCents / 100,
          unitPriceCents: line.unitPriceCents,
          qty: line.qty,
          subtotal: line.subtotalCents / 100,
          subtotalCents: line.subtotalCents,
        };
      }),
      total:
        lines.reduce(function (sum, line) {
          return sum + line.subtotalCents;
        }, 0) / 100,
      totalCents: lines.reduce(function (sum, line) {
        return sum + line.subtotalCents;
      }, 0),
    };
    let sharedCommit = null;
    if (!navigator.onLine && window.TownMartOverhaul && typeof window.TownMartOverhaul.enqueueOfflineOp === "function") {
      window.TownMartOverhaul.enqueueOfflineOp("sale", {
        id: sale.id,
        items: cartLines.map(function (line) {
          return {
            itemId: line.id,
            qty: line.quantity,
            ...(line.sellUnit ? { sellUnit: line.sellUnit } : {}),
            ...(line.isMenuProduct ? { isMenuProduct: true, menuProductId: line.menuProductId || line.id, sizeId: line.sizeId || "" } : {}),
          };
        }),
      });
    } else if (typeof window.commitSaleToFirestore === "function") {
      try {
        sharedCommit = await window.commitSaleToFirestore(business.id, cartLines, sale);
        if (typeof window.loadProductsFromFirestore === "function") {
          const freshProducts = await window.loadProductsFromFirestore(business.id);
          if (Array.isArray(freshProducts) && freshProducts.length) {
            sharedCommit.products = freshProducts;
          }
        }
      } catch (error) {
        return { ok: false, error: error.message || "Checkout failed. Refresh inventory and try again." };
      }
    }
    business.items = items.map(function (item) {
      const remote = sharedCommit && sharedCommit.products.find(function (entry) { return entry.id === item.id; });
      const line = lines.find(function (entry) { return entry.item.id === item.id; });
      if (remote) return { ...item, ...remote };
      if (!line) return item;
      if (item.isEggProduct) {
        const itemLines = lines.filter(function (entry) { return entry.item.id === item.id; });
        const e = getEggCounts(item);
        let curTotal = e.totalEggs;
        let curDisp = e.displayEggs;
        let curTrays = e.trays;
        let curDispTrays = e.displayTrays;
        let totalTrayDeduct = 0;
        itemLines.forEach(function (entry) {
          if (entry.sellUnit === "egg") {
            curTotal = Math.max(0, curTotal - entry.qty);
            curDisp = Math.max(0, curDisp - entry.qty);
            const nextTrays = curTotal > 0 ? Math.ceil(curTotal / e.perTray) : 0;
            const nextDispTrays = curDisp > 0 ? Math.min(nextTrays, Math.ceil(curDisp / e.perTray)) : 0;
            totalTrayDeduct += Math.max(0, curTrays - nextTrays);
            curTrays = nextTrays;
            curDispTrays = nextDispTrays;
          } else {
            const eggOut = entry.qty * e.perTray;
            curTrays = Math.max(0, curTrays - entry.qty);
            curDispTrays = Math.max(0, curDispTrays - entry.qty);
            curTotal = curTrays <= 0 ? 0 : Math.min(curTrays * e.perTray, Math.max(0, curTotal - eggOut));
            curDisp = curDispTrays <= 0 ? 0 : Math.min(curTotal, curDispTrays * e.perTray, Math.max(0, curDisp - eggOut));
            totalTrayDeduct += entry.qty;
          }
        });
        const updated = {
          ...item,
          quantity: curTrays,
          checkoutQuantity: curDispTrays,
          catalogListed: curDispTrays > 0,
          totalEggs: curTotal,
          displayEggs: curDisp,
        };
        if (totalTrayDeduct > 0) consumeStockBatches(updated, totalTrayDeduct);
        return updated;
      }
      const updated = { ...item, quantity: Number(item.quantity) - line.qty,
        checkoutQuantity: checkoutAvailableQuantity(item) - line.qty,
        catalogListed: checkoutAvailableQuantity(item) - line.qty > 0 };
      consumeStockBatches(updated, line.qty);
      return updated;
    });
    lines.forEach(function (line) {
      recordStockMovement(line.item.id, line.qty, "OUT", user);
    });
    const committedSale = sharedCommit ? sharedCommit.sale : sale;
    business.sales = (business.sales || []).concat(committedSale);
    const checkoutHistory = appendAction(
      "CHECKOUT",
      committedSale.items
        .map(function (line) {
          return line.nameSnapshot + " × " + line.qty;
        })
        .join(", ") +
        " · " +
        moneyCents(committedSale.totalCents),
      user,
    );
    // Keep a direct link from the history row to its source sale so history
    // can recover checkout rows even if an older saved history snapshot is stale.
    const historyEntry = business.history.find(function (entry) {
      return entry.id === checkoutHistory;
    });
    if (historyEntry) historyEntry.saleId = sale.id;
    persistState();
    // Sync updated stock to Firestore.
    if (typeof window.saveProductToFirestore === "function") {
      lines.forEach(function (line) {
        const updatedItem = business.items.find(function (i) {
          return i.id === line.item.id;
        });
      if (updatedItem && !sharedCommit) {
          window.saveProductToFirestore(business.id, updatedItem).catch(function (err) {
            console.warn("Firestore stock sync failed:", err);
          });
        }
      });
    }
    return { ok: true, sale: committedSale };
  }

  async function createBusiness(name, accent, ownerUid, ownerAccount, photo, businessType, location) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "business.add"))
      return { ok: false, error: "You don't have access to add businesses." };
    const cleanBaseName = String(name || "").trim();
    const cleanLocation = String(location || "").trim().slice(0, 40);
    if (cleanBaseName.length < 2 || cleanBaseName.length > 40)
      return { ok: false, error: "Business names must be 2 to 40 characters." };
    const baseKey = cleanBaseName.toLowerCase();
    const matching = Object.values(getState().businesses || {}).filter(function (b) {
      const bBase = String(b.baseName || b.preferences?.baseName || b.name || "").trim().toLowerCase();
      const bName = String(b.name || "").trim().toLowerCase();
      return bBase === baseKey || bName === baseKey || bName.startsWith(baseKey + " (") || bName.startsWith(baseKey + " - branch ");
    });
    let branchNumber = 0;
    if (matching.length > 0) {
      const maxBranch = matching.reduce(function (m, b) {
        return Math.max(m, Number(b.branchNumber || b.preferences?.branchNumber || 0) || 0);
      }, 0);
      branchNumber = Math.max(matching.length, maxBranch + 1);
    }
    const cleanName = cleanLocation
      ? cleanBaseName + " (" + cleanLocation + ")"
      : (branchNumber > 0 ? cleanBaseName + " - Branch " + branchNumber : cleanBaseName);
    const id =
      cleanBaseName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") +
      "-" +
      makeId().slice(0, 6);
    const cleanType = normalizeBusinessType(businessType);
    const business = {
      id: id,
      name: cleanName,
      baseName: cleanBaseName,
      branchNumber: branchNumber,
      location: cleanLocation,
      businessType: cleanType,
      createdAt: new Date().toISOString(),
      accent: accent || "",
      photo: photo || "",
      categories: [],
      items: [],
      menuProducts: [],
      sales: [],
      stockMovements: [],
      history: [],
      requests: [],
      preferences: { compactCards: false, lowStockThreshold: 5, businessType: cleanType, baseName: cleanBaseName, branchNumber: branchNumber, location: cleanLocation },
      ownerUid: ownerUid || (user.role === "Owner" ? (user.uid || "") : ""),
    };
    let savedRemotely = false;
    if (typeof window.saveBusinessToFirestore === "function") {
      try {
        savedRemotely = Boolean(await window.saveBusinessToFirestore(business));
      } catch (error) {
        return { ok: false, error: error.message || "Could not sync this business with staff accounts." };
      }
    }
    if (user.role === "Owner" && !user.businessIds.includes(id)) {
      const businessIds = user.businessIds.concat(id);
      if (savedRemotely && user.uid && typeof window.updateAuthAccountProfile === "function") {
        try {
          await window.updateAuthAccountProfile(user.uid, { businessIds: businessIds });
        } catch (error) {
          return { ok: false, error: error.message || "Business was created, but account access could not be synced." };
        }
      }
      if (!user.businessIds.length) {
        memoryBusinessId = id;
        try { localStorage.setItem("inventoryActiveBusiness", id); } catch (error) { persistTabFallback(); }
      }
      user.businessIds = businessIds;
    }
    if (ownerAccount) {
      if (savedRemotely && ownerUid && typeof window.updateAuthAccountProfile === "function") {
        try { await window.updateAuthAccountProfile(ownerUid, { businessIds: [id] }); }
        catch (error) { return { ok: false, error: error.message || "Business owner profile could not be linked to the new business." }; }
      }
      ownerAccount.businessIds = [id];
    }
    getState().businesses[id] = business;
    appendAction("BUSINESS_ADDED", cleanName, user, id);
    persistState();
    return { ok: true, business: business };
  }

  async function renameBusiness(businessId, name, photo, accent, businessType, location) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "business.rename"))
      return {
        ok: false,
        error: "You don't have access to rename businesses.",
      };
    const business = getState().businesses[businessId];
    const cleanBaseName = String(name || "").trim();
    const cleanLocation = location !== undefined ? String(location || "").trim().slice(0, 40) : String(business?.location || business?.preferences?.location || "").trim();
    if (!business || cleanBaseName.length < 2 || cleanBaseName.length > 40)
      return { ok: false, error: "Business names must be 2 to 40 characters." };
    const branchNumber = Number(business.branchNumber || business.preferences?.branchNumber || 0) || 0;
    const cleanName = cleanLocation
      ? cleanBaseName + " (" + cleanLocation + ")"
      : (branchNumber > 0 && !/branch\s+\d+/i.test(cleanBaseName) ? cleanBaseName + " - Branch " + branchNumber : cleanBaseName);
    const cleanType = businessType ? normalizeBusinessType(businessType) : getBusinessType(business);
    const updated = {
      ...business,
      name: cleanName,
      baseName: cleanBaseName,
      branchNumber: branchNumber,
      location: cleanLocation,
      businessType: cleanType,
      preferences: { ...(business.preferences || {}), businessType: cleanType, baseName: cleanBaseName, branchNumber: branchNumber, location: cleanLocation },
      photo: photo == null ? (business.photo || "") : photo,
      accent: accent || business.accent || "",
    };
    if (typeof window.saveBusinessToFirestore === "function") {
      try {
        await window.saveBusinessToFirestore(updated);
      } catch (error) {
        return { ok: false, error: error.message || "Could not save this business profile." };
      }
    }
    business.name = cleanName;
    business.businessType = cleanType;
    business.preferences = { ...(business.preferences || {}), businessType: cleanType };
    business.photo = updated.photo;
    business.accent = updated.accent;
    (business.items || []).forEach(function (item) {
      item.store = cleanName;
    });
    appendAction("BUSINESS_RENAMED", cleanName, user, businessId);
    persistState();
    return { ok: true, business: business };
  }

  async function deleteBusiness(businessId, password) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "business.delete"))
      return { ok: false, error: "You don't have access to delete businesses." };
    const state = getState();
    const business = state.businesses[businessId];
    if (!business) return { ok: false, error: "Business not found." };
    if (user.role !== "Admin" && !(user.businessIds || []).includes(businessId))
      return { ok: false, error: "You do not have access to this business." };
    if (user.role !== "Admin" && (user.businessIds || []).length <= 1)
      return { ok: false, error: "You must keep at least one business assigned to your account." };
    if (typeof window.deleteBusinessFromFirestore !== "function")
      return { ok: false, error: "Cloudflare is unavailable. Reconnect before deleting this business." };
    try {
      await window.deleteBusinessFromFirestore(businessId, password);
    } catch (error) {
      return { ok: false, error: error.message || "Could not delete this business." };
    }
    delete state.businesses[businessId];
    state.users.forEach(function (account) {
      account.businessIds = (account.businessIds || []).filter(function (id) { return id !== businessId; });
      if (account.role !== "Admin" && !account.businessIds.length) account.active = false;
    });
    if (activeBusinessId() === businessId) {
      const permitted = user.role === "Admin"
        ? Object.keys(state.businesses)
        : (user.businessIds || []).filter(function (id) { return id !== businessId && state.businesses[id]; });
      memoryBusinessId = permitted[0] || Object.keys(state.businesses)[0] || "";
      try {
        if (memoryBusinessId) localStorage.setItem("inventoryActiveBusiness", memoryBusinessId);
        else localStorage.removeItem("inventoryActiveBusiness");
      } catch (error) { persistTabFallback(); }
    }
    persistState();
    return { ok: true, business: business };
  }

  /*
   * Creates the Firebase Auth user behind a new account and mirrors the
   * profile (username, role, businesses) into Firestore.
   *
   * localStorage only exists on the device that creates the account, so
   * without this a sign-in on another device would authenticate against
   * Firebase but find nobody to open a session for.
   *
   * Creation happens on a secondary Firebase app (see firebase.js) so the
   * owner/admin who is creating the account keeps their own session.
   *
   * Account creation requires a signed-in Firebase account so credentials
   * and profiles are persisted centrally, never as browser-only accounts.
   */
  async function provisionAuthAccount(profile) {
    const isStaffOrManager = ["Staff", "Manager"].includes(profile.role);
    if (window.townMartD1Ready && localStorage.getItem("townMartD1Session") && (isStaffOrManager || !sessionStorage.getItem("inventoryOwnerApiToken"))) {
      try {
        const created = await window.createAuthAccount(profile);
        return { ok: true, uid: created.uid || created.id || "" };
      } catch (error) {
        return { ok: false, error: error.message || "Could not save this account to Cloudflare D1." };
      }
    }
    const ownerConfig = window.INVENTORY_OWNER_CONFIG || {};
    const ownerToken = sessionStorage.getItem("inventoryOwnerApiToken") || "";
    if (ownerConfig.apiBaseUrl && ownerToken) {
      const route = profile.role === "Owner" ? "/api/owner/business-owners" : "/api/owner/admins";
      const response = await fetch(String(ownerConfig.apiBaseUrl).replace(/\/$/, "") + route, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer " + ownerToken },
        body: JSON.stringify({
          username: profile.username, name: profile.name, email: profile.email,
          password: profile.password, businessIds: profile.businessIds || [],
          businessName: profile.businessName || "",
        }),
      });
      const result = await response.json();
      if (!response.ok) return { ok: false, error: result.error || "Could not save this account to Cloudflare D1." };
      const created = result.account || result.admin;
      return { ok: true, uid: created?.id || created?.uid || "", business: result.business || null };
    }
    if (typeof window.createAuthAccount !== "function") {
      return { ok: false, error: "Firebase did not load, so a shared account cannot be created. Check the connection and reload." };
    }
    if (!window.auth?.currentUser) {
      return { ok: false, error: "Sign in with a Firebase Team Admin or Business Owner account before creating an account. Browser-only accounts are not supported." };
    }
    if (typeof window.getAuthAccountProfile !== "function" || typeof window.saveAuthAccountProfile !== "function") {
      return { ok: false, error: "Firebase account profiles are unavailable. Reload the page and try again." };
    }

    let creator;
    try { creator = await window.getAuthAccountProfile(window.auth.currentUser.uid); }
    catch (error) { return { ok: false, error: "Could not verify the signed-in Firebase account." }; }
    if (!creator || !["Admin", "Owner"].includes(creator.role)) {
      return { ok: false, error: "Sign in with an authorized Town Mart account before creating shared accounts." };
    }
    if (creator.role === "Owner" && (
      !["Staff", "Manager"].includes(profile.role) ||
      !(profile.businessIds || []).length ||
      (profile.businessIds || []).some(function (id) { return !(creator.businessIds || []).includes(id); })
    )) return { ok: false, error: "Business Owners can create Staff or Manager accounts for their own businesses only." };
    if (creator?.role === "Admin") {
      try {
        const existingEmail = typeof window.findAuthAccountProfile === "function"
          ? await window.findAuthAccountProfile(profile.email)
          : null;
        const existingUsername = typeof window.findAuthAccountProfileByUsername === "function"
          ? await window.findAuthAccountProfileByUsername(profile.username)
          : null;
        if (existingEmail || existingUsername) {
          return { ok: false, error: existingEmail ? "That email address is already registered." : "That username is already in use." };
        }
      } catch (error) {
        return { ok: false, error: "Could not check existing cloud accounts. Refresh the account list and try again." };
      }
    }

    let created;
    let newlyCreated = true;
    try {
      created = await window.createAuthAccount(profile.email, profile.password);
    } catch (error) {
      // If the Auth user already exists (e.g. created before Firestore was
      // set up), try to sign in to recover its UID and create the profile.
      if (
        creator?.role === "Admin" && error &&
        error.code === "auth/email-already-in-use" &&
        typeof window.signInAuthAccount === "function"
      ) {
        try {
          created = await window.signInAuthAccount(profile.email, profile.password);
          newlyCreated = false;
        } catch (signInError) {
          return { ok: false, error: describeAuthError(error) };
        }
      } else {
        return { ok: false, error: describeAuthError(error) };
      }
    }

    try {
      await window.saveAuthAccountProfile({ ...profile, uid: created.uid });
    } catch (error) {
      console.warn("Firebase Auth account created, but its Firestore profile could not be saved:", error);
      let cleanupMessage = "The existing Firebase account was kept. Ask a Firebase project administrator to repair its accounts/" + created.uid + " profile.";
      if (newlyCreated && typeof window.deleteAuthAccount === "function") {
        try {
          await window.deleteAuthAccount(profile.email, profile.password);
          cleanupMessage = "The incomplete Firebase Auth account was removed, so you can retry after fixing Firestore access.";
        } catch (cleanupError) {
          console.error("Could not remove the incomplete Firebase Auth account:", cleanupError);
          cleanupMessage = "Firebase could not remove the incomplete Auth account. Ask a project administrator to remove Auth user " + created.uid + " before retrying.";
        }
      }
      return { ok: false, error: "The account profile could not be saved to Firestore. " + cleanupMessage };
    }
    return { ok: true, uid: created.uid };
  }

  function describeAuthError(error) {
    const code = (error && error.code) || "";
    switch (code) {
      case "auth/email-already-in-use":
        return "That email address is already registered with Firebase.";
      case "auth/invalid-email":
        return "Enter a valid email address.";
      case "auth/weak-password":
        return "Password must be at least 8 characters.";
      case "auth/operation-not-allowed":
        return "Enable the Email/Password provider in the Firebase console (Authentication -> Sign-in method).";
      case "auth/network-request-failed":
        return "Could not reach Firebase. Check your connection and try again.";
      case "auth/unauthorized-domain":
        return "This domain is not authorized in the Firebase console (Authentication -> Settings -> Authorized domains).";
      case "permission-denied":
        return "Firestore denied this account write. Deploy firestore.rules and sign in with an authorized Team Admin or Business Owner account.";
      default:
        console.warn("Firebase account error:", error);
        return "Firebase could not create the account: " +
          ((error && error.message) || "unknown error");
    }
  }

  async function createStaffAccount(account) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "account.create"))
      return { ok: false, error: "You don't have access to create accounts." };
    // Team Admin accounts can only be created from the Team Panel.
    if (account.role === "Admin" || account.role === "Owner" && user.role !== "Admin")
      return {
        ok: false,
        error: "Team Admin accounts must be created from the Team Panel.",
      };
    const state = getState();
    if (!/^[^\s]{3,20}$/.test(String(account.username || "")))
      return {
        ok: false,
        error: "Username must be 3 to 20 characters with no spaces.",
      };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(account.email || "")))
      return { ok: false, error: "Enter a valid email address." };
    if (String(account.password || "").length < 8)
      return { ok: false, error: "Password must be at least 8 characters." };
    if (!String(account.name || "").trim())
      return { ok: false, error: "Enter the staff member's name." };
    if (
      state.users.some(function (entry) {
        return (
          (entry.username || "").toLowerCase() ===
          account.username.toLowerCase()
        );
      })
    )
      return { ok: false, error: "That username is already in use." };
    if (
      state.users.some(function (entry) {
        return (
          (entry.email || "").toLowerCase() === account.email.toLowerCase()
        );
      })
    )
      return { ok: false, error: "That email address is already in use." };
    if (user.role === "Owner" && (account.businessIds || []).some(function (id) {
      return !(user.businessIds || []).includes(id);
    })) return { ok: false, error: "You can only assign staff to your own businesses." };
    if (
      (account.role !== "Owner" && !account.businessIds.length) ||
      account.businessIds.some(function (id) {
        return !state.businesses[id];
      })
    )
      return {
        ok: false,
        error: "Assign this staff account to at least one business.",
      };
    const saved = {
      ...account,
      ownerUids: Array.from(new Set((account.businessIds || []).map(function (id) { return state.businesses[id]?.ownerUid || (user.role === "Owner" && (user.businessIds || []).includes(id) ? user.uid : ""); }).filter(Boolean))),
      name: account.name.trim(),
      id: makeId(),
      createdAt: new Date().toISOString(),
      role: ["Manager", "Owner"].includes(account.role) ? account.role : "Staff",
      active: true,
    };
    const provisioned = await provisionAuthAccount(saved);
    if (!provisioned.ok) return { ok: false, error: provisioned.error };
    saved.uid = provisioned.uid || "";
    delete saved.password;
    getState().users.push(saved);
    appendAction("ACCOUNT_CREATED", saved.username + " · " + saved.role, user);
    persistState();
    return { ok: true, account: saved };
  }

  async function updateStaffAccount(accountId, updates) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "account.manage"))
      return { ok: false, error: "You don't have access to manage accounts." };
    const manageableRoles = user.role === "Admin" ? ["Owner", "Staff", "Manager"] : ["Staff", "Manager"];
    const state = getState();
    const account = state.users.find(function (entry) {
      return entry.id === accountId && manageableRoles.includes(entry.role);
    });
    if (!account) return { ok: false, error: "Account could not be found." };
    if (
      user.role === "Owner" &&
      (!(account.businessIds || []).length ||
        !(account.businessIds || []).every(function (id) {
          return (user.businessIds || []).includes(id);
        }))
    )
      return { ok: false, error: "You can only manage staff assigned to your own businesses." };

    const username = String(updates.username || "").trim();
    const name = String(updates.name || "").trim();
    const email = String(updates.email || "").trim();
    const role = account.role === "Owner"
      ? "Owner"
      : updates.role === "Manager"
        ? "Manager"
        : "Staff";
    const businessIds = Array.from(
      new Set((updates.businessIds || []).map(String).filter(Boolean)),
    );

    if (!name) return { ok: false, error: "Enter the staff member's name." };
    if (!/^[^\s]{3,20}$/.test(username))
      return { ok: false, error: "Username must be 3 to 20 characters with no spaces." };
    if (username.toLowerCase() === "admintm")
      return { ok: false, error: "That username is reserved." };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return { ok: false, error: "Enter a valid email address." };
    if (
      state.users.some(function (entry) {
        return entry.id !== account.id && (entry.username || "").toLowerCase() === username.toLowerCase();
      })
    )
      return { ok: false, error: "That username is already in use." };
    if (
      state.users.some(function (entry) {
        return entry.id !== account.id && (entry.email || "").toLowerCase() === email.toLowerCase();
      })
    )
      return { ok: false, error: "That email address is already in use." };
    if (
      user.role === "Owner" &&
      businessIds.some(function (id) {
        return !(user.businessIds || []).includes(id);
      })
    )
      return { ok: false, error: "You can only assign staff to your own businesses." };
    if (
      !businessIds.length ||
      businessIds.some(function (id) {
        return !state.businesses[id];
      })
    )
      return { ok: false, error: "Assign this staff account to at least one business." };

    const remoteId = account.uid || account.id;
    const payload = {
      name: name,
      username: username,
      email: email,
      role: role,
      businessIds: businessIds,
      ...(updates.permissions ? { permissions: updates.permissions } : {}),
    };
    if (remoteId && typeof window.updateManagedAccount === "function") {
      try {
        const remoteUpdated = await window.updateManagedAccount(remoteId, payload);
        if (remoteUpdated && typeof remoteUpdated === "object") {
          Object.assign(payload, {
            name: remoteUpdated.name || payload.name,
            username: remoteUpdated.username || payload.username,
            email: remoteUpdated.email || payload.email,
            role: remoteUpdated.role || payload.role,
            businessIds: Array.isArray(remoteUpdated.businessIds) ? remoteUpdated.businessIds : payload.businessIds,
            ...(remoteUpdated.permissions ? { permissions: remoteUpdated.permissions } : {}),
          });
        }
      } catch (error) {
        return { ok: false, error: error.message || "Could not save changes to this account." };
      }
    } else if (account.uid && typeof window.updateAuthAccountProfile === "function") {
      try {
        await window.updateAuthAccountProfile(account.uid, payload);
      } catch (error) {
        return { ok: false, error: error.message || "Could not save changes to this account." };
      }
    }

    account.name = payload.name;
    account.username = payload.username;
    account.email = payload.email;
    account.role = payload.role;
    account.businessIds = payload.businessIds;
    if (payload.permissions) account.permissions = payload.permissions;
    account.ownerUids = Array.from(
      new Set(
        payload.businessIds
          .map(function (id) {
            return state.businesses[id]?.ownerUid || (user.role === "Owner" && (user.businessIds || []).includes(id) ? user.uid : "");
          })
          .filter(Boolean),
      ),
    );
    appendAction("ACCOUNT_UPDATED", account.username + " · " + account.role, user);
    persistState();
    return { ok: true, account: account };
  }

  async function setAccountActive(accountId, active) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "account.manage"))
      return { ok: false, error: "You don't have access to manage accounts." };
    const manageableRoles = user.role === "Admin" ? ["Owner", "Staff", "Manager"] : ["Staff", "Manager"];
    const account = getState().users.find(function (entry) {
      return entry.id === accountId && manageableRoles.includes(entry.role);
    });
    if (!account) return { ok: false, error: "Account could not be found." };
    if (user.role === "Owner" && (!(account.businessIds || []).length || !(account.businessIds || []).every(function (id) { return (user.businessIds || []).includes(id); })))
      return { ok: false, error: "You can only manage staff assigned to your own businesses." };
    if (account.uid && typeof window.updateAuthAccountProfile === "function") {
      try {
        await window.updateAuthAccountProfile(account.uid, { active: Boolean(active) });
      } catch (error) {
        return { ok: false, error: error.message || "Could not sync the account status." };
      }
    }
    account.active = Boolean(active);
    appendAction(
      active ? "ACCOUNT_ENABLED" : "ACCOUNT_DISABLED",
      account.username,
      user,
    );
    persistState();
    return { ok: true, account: account };
  }

  async function deleteStaffAccount(accountId, password) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "account.manage"))
      return { ok: false, error: "You don't have access to delete accounts." };
    const manageableRoles = user.role === "Admin" ? ["Owner", "Staff", "Manager"] : ["Staff", "Manager"];
    const state = getState();
    const account = state.users.find(function (entry) {
      return entry.id === accountId && manageableRoles.includes(entry.role);
    });
    if (!account) return { ok: false, error: "Account could not be found." };
    if (
      user.role === "Owner" &&
      (!(account.businessIds || []).length ||
        !(account.businessIds || []).every(function (id) {
          return (user.businessIds || []).includes(id);
        }))
    )
      return { ok: false, error: "You can only delete staff assigned to your own businesses." };
    const remoteId = account.uid || account.id;
    if (remoteId && typeof window.deleteAuthAccount === "function" && window.townMartD1Ready) {
      try {
        await window.deleteAuthAccount(remoteId, password);
      } catch (error) {
        return { ok: false, error: error.message || "Could not delete this staff account." };
      }
    }
    state.users = state.users.filter(function (entry) {
      return entry.id !== account.id;
    });
    appendAction("ACCOUNT_DELETED", (account.username || account.email) + " · " + account.role, user);
    persistState();
    return { ok: true };
  }

  async function resetStaffPassword(accountId, password) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "account.manage"))
      return { ok: false, error: "You don't have access to reset passwords." };
    if (String(password || "").length < 8)
      return { ok: false, error: "Password must be at least 8 characters." };
    const account = getState().users.find(function (entry) {
      return entry.id === accountId && ["Staff", "Manager"].includes(entry.role);
    });
    if (!account) return { ok: false, error: "Staff account could not be found." };
    if (user.role === "Owner" && (!(account.businessIds || []).length || !(account.businessIds || []).every(function (id) { return (user.businessIds || []).includes(id); })))
      return { ok: false, error: "You can only reset passwords for staff assigned to your own businesses." };
    if (window.townMartD1Ready && account.uid && typeof window.resetAuthAccountPassword === "function") {
      try { await window.resetAuthAccountPassword(account.uid, password); }
      catch (error) { return { ok: false, error: error.message || "Could not reset this password." }; }
    }
    account.password = password;
    appendAction("PASSWORD_RESET", account.username, user);
    persistState();
    return { ok: true };
  }

  /*
   * Team Panel: a separate area for creating and maintaining Team Admin and
   * customer accounts. Access requires the signed-in Team Admin role.
   */
  function ownerUnlocked() {
    const config = window.INVENTORY_OWNER_CONFIG || {};
    const localDemo = ["localhost", "127.0.0.1", "::1"].includes(location.hostname);
    if (!config.apiBaseUrl && !localDemo) return false;
    const maxAge = (Number(config.unlockMinutes) || 30) * 60 * 1000;
    try {
      const unlockedAt = Number(sessionStorage.getItem(ownerUnlockKey) || 0);
      return unlockedAt > 0 && Date.now() - unlockedAt < maxAge;
    } catch (error) {
      return memoryOwnerUnlocked > 0 && Date.now() - memoryOwnerUnlocked < maxAge;
    }
  }

  function markOwnerUnlocked() {
    memoryOwnerUnlocked = Date.now();
    try { sessionStorage.setItem(ownerUnlockKey, String(memoryOwnerUnlocked)); } catch (error) { /* use the in-memory fallback */ }
  }

  function lockOwnerConsole() {
    memoryOwnerUnlocked = 0;
    try { sessionStorage.removeItem(ownerUnlockKey); } catch (error) { /* use the in-memory fallback */ }
  }

  async function requestOwnerApi(path, method, body) {
    const config = window.INVENTORY_OWNER_CONFIG || {};
    const token = sessionStorage.getItem("inventoryOwnerApiToken") || "";
    const response = await fetch(String(config.apiBaseUrl || "").replace(/\/$/, "") + path, {
      method: method || "GET",
      headers: { authorization: "Bearer " + token, ...(body ? { "content-type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Cloudflare account request failed.");
    return result;
  }

  function ownerActor() {
    const user = getCurrentUser();
    const authUser = window.auth?.currentUser;
    return user || (authUser ? {
      id: authUser.uid,
      uid: authUser.uid,
      name: authUser.displayName || authUser.email || "Town Mart Team",
      role: "Admin",
    } : null);
  }

  function findAdminAccount(accountId) {
    return getState().users.find(function (entry) {
      return (entry.id === accountId || entry.uid === accountId) && entry.role === "Admin";
    });
  }

  async function createAdminAccount(account) {
    if (!ownerUnlocked())
      return { ok: false, error: "Sign in with a Team Admin account to use the Team Panel." };
    const state = getState();
    const username = String(account.username || "").trim();
    const name = String(account.name || "").trim();
    const email = String(account.email || "").trim();
    if (!/^[^\s]{3,20}$/.test(username))
      return {
        ok: false,
        error: "Username must be 3 to 20 characters with no spaces.",
      };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return { ok: false, error: "Enter a valid email address." };
    if (String(account.password || "").length < 8)
      return { ok: false, error: "Password must be at least 8 characters." };
    if (!name) return { ok: false, error: "Enter the admin's name." };
    if (
      state.users.some(function (entry) {
        return (
          (entry.username || "").toLowerCase() === username.toLowerCase()
        );
      })
    )
      return { ok: false, error: "That username is already in use." };
    if (
      state.users.some(function (entry) {
        return (entry.email || "").toLowerCase() === email.toLowerCase();
      })
    )
      return { ok: false, error: "That email address is already in use." };
    const saved = {
      ...account,
      username: username,
      name: name,
      email: email,
      // Team Admins have workspace-wide access and are not assigned to a
      // customer business. Business Owners manage their own businessIds.
      businessIds: [],
      id: makeId(),
      role: "Admin",
      active: true,
    };
    const provisioned = await provisionAuthAccount(saved);
    if (!provisioned.ok) return { ok: false, error: provisioned.error };
    saved.uid = provisioned.uid || "";
    delete saved.password;
    getState().users.push(saved);
    appendAction(
      "ADMIN_CREATED",
      saved.username + " · Admin",
      ownerActor(),
      undefined
    );
    persistState();
    return { ok: true, account: saved };
  }

  async function ownerSetAdminActive(accountId, active) {
    if (!ownerUnlocked())
      return { ok: false, error: "Sign in with a Team Admin account to use the Team Panel." };
    const account = findAdminAccount(accountId);
    const remoteAccount = account || { id: accountId, uid: accountId, role: "Admin" };
    const ownerApiConfig = window.INVENTORY_OWNER_CONFIG || {};
    const ownerApiToken = sessionStorage.getItem("inventoryOwnerApiToken") || "";
    if (!active) {
      let activeCount = getState().users.filter(function (entry) { return entry.role === "Admin" && entry.active !== false; }).length;
      if (ownerApiConfig.apiBaseUrl && ownerApiToken) {
        try { activeCount = (await requestOwnerApi("/api/owner/admins")).admins.filter(function (entry) { return entry.active !== false; }).length; }
        catch (error) { return { ok: false, error: "Could not verify the active Team Admin count." }; }
      } else if (window.auth?.currentUser && typeof window.listAdminAccounts === "function") {
        try { activeCount = (await window.listAdminAccounts()).filter(function (entry) { return entry.active !== false; }).length; }
        catch (error) { return { ok: false, error: "Could not verify the active Team Admin count." }; }
      }
      if (activeCount <= 1)
        return {
          ok: false,
          error: "At least one active admin account is required.",
        };
    }
    if (ownerApiConfig.apiBaseUrl && ownerApiToken) {
      try {
        const result = await requestOwnerApi("/api/owner/admins/" + encodeURIComponent(accountId), "PATCH", { active: Boolean(active) });
        return { ok: true, account: result.admin || { id: accountId, active: Boolean(active) } };
      } catch (error) { return { ok: false, error: error.message || "Could not update this Team Admin." }; }
    }
    if (!account && typeof window.updateAuthAccountProfile === "function") {
      try { await window.updateAuthAccountProfile(remoteAccount.uid, { active: Boolean(active) }); }
      catch (error) { return { ok: false, error: error.message || "Could not sync the admin status." }; }
      return { ok: true, account: { ...remoteAccount, active: Boolean(active) } };
    }
    if (!account) return { ok: false, error: "Admin account not found." };
    if (account.uid && typeof window.updateAuthAccountProfile === "function") {
      try { await window.updateAuthAccountProfile(account.uid, { active: Boolean(active) }); }
      catch (error) { return { ok: false, error: error.message || "Could not sync the admin status." }; }
    }
    account.active = Boolean(active);
    appendAction(
      active ? "ADMIN_ENABLED" : "ADMIN_DISABLED",
      account.username,
      ownerActor(),
      (account.businessIds || [])[0]
    );
    persistState();
    return { ok: true, account: account };
  }

  function ownerResetAdminPassword(accountId, password) {
    if (!ownerUnlocked())
      return { ok: false, error: "Sign in with a Team Admin account to use the Team Panel." };
    if (String(password || "").length < 8)
      return { ok: false, error: "Password must be at least 8 characters." };
    const account = findAdminAccount(accountId);
    if (!account) return { ok: false, error: "Admin account not found." };
    account.password = password;
    appendAction(
      "ADMIN_PASSWORD_RESET",
      account.username,
      ownerActor(),
      (account.businessIds || [])[0]
    );
    persistState();
    return { ok: true };
  }

  function moneyCents(cents) {
    return new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: "PHP",
      minimumFractionDigits: 2,
    }).format(Number(cents || 0) / 100);
  }
  function money(amount) {
    return moneyCents(Math.round(Number(amount || 0) * 100));
  }

  function formatDateManila(value) {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Manila",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(value));
  }

  function read(key, fallback) {
    const state = getState();
    const business = getActiveBusiness();
    const user = getCurrentUser();
    const businessScopedKeys = [
      keys.inventory,
      keys.history,
      keys.sales,
      keys.preferences,
      "townMartInventory",
      "townMartHistory",
      "townMartSales",
      "townMartRequests",
    ];
    if (
      businessScopedKeys.includes(key) &&
      (!user || (user.role !== "Admin" && !(user.businessIds || []).includes(business.id)))
    )
      return fallback;
    if (key === keys.accounts && (!user || !can(user.role, "account.manage")))
      return fallback;
    if (key === keys.inventory) return business.items || fallback;
    if (key === keys.history) return business.history || fallback;
    if (key === keys.sales) return business.sales || fallback;
    if (key === keys.preferences) return business.preferences || fallback;
    if (key === keys.accounts) {
      const currentUser = getCurrentUser();
      return state.users.filter(function (account) {
        if (!["Staff", "Manager"].includes(account.role)) return false;
        const assigned = account.businessIds || [];
        if (currentUser?.role === "Admin") return true;
        const owned = currentUser?.businessIds || [];
        return assigned.some(function (id) {
          return owned.includes(id);
        });
      });
    }
    if (key === "townMartSales") return business.sales || fallback;
    if (key === "townMartInventory") return business.items || fallback;
    if (key === "townMartHistory") return business.history || fallback;
    if (key === keys.profile) return state.profile || fallback;
    if (key === "townMartRequests") return business.requests || fallback;
    return fallback;
  }

  function write(key, value) {
    const state = getState();
    const business = getActiveBusiness();
    const user = getCurrentUser();
    if (
      [
        keys.inventory,
        keys.history,
        keys.sales,
        keys.preferences,
        "townMartInventory",
        "townMartHistory",
        "townMartSales",
      ].includes(key) &&
      (!user || (user.role !== "Admin" && !(user.businessIds || []).includes(business.id)))
    )
      return false;
    if (
      key === "townMartRequests" &&
      (!user || (!can(user.role, "request.create") && user.role !== "Admin"))
    )
      return false;
    if (key === keys.accounts && (!user || !can(user.role, "account.manage")))
      return false;
    if (key === keys.inventory || key === "townMartInventory")
      business.items = value;
    else if (key === keys.history || key === "townMartHistory")
      business.history = value;
    else if (key === keys.sales || key === "townMartSales")
      business.sales = value;
    else if (key === keys.preferences) business.preferences = value;
    else if (key === keys.accounts) {
      // Preserve Team Admin accounts created by the Team Panel.
      const admins = state.users.filter(function (entry) {
        return ["Admin", "Owner"].includes(entry.role);
      });
      state.users = admins.concat(value);
    } else if (key === keys.profile) state.profile = value;
    else if (key === "townMartRequests") business.requests = value;
    else return false;
    return persistState();
  }

  function notify(message) {
    const toast = document.getElementById("appToast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(notify.timer);
    notify.timer = window.setTimeout(function () {
      toast.classList.remove("show");
    }, 2600);
  }

  function notifyBrowser(title, body) {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const options = { body: body, icon: "assets/townmart-app-icon-192.png", badge: "assets/townmart-app-icon-192.png", tag: "townmart-alert" };
    if ("serviceWorker" in navigator) navigator.serviceWorker.ready.then(function (registration) {
      if (registration.showNotification) registration.showNotification(title, options);
      else new Notification(title, options);
    }).catch(function () { new Notification(title, options); });
    else new Notification(title, options);
  }

  function appendAction(action, details, user, businessId) {
    const actor = user || getCurrentUser() || ownerActor();
    if (!actor) return;
    const business =
      getState().businesses[businessId || activeBusinessId()] ||
      getActiveBusiness();
    business.history = business.history || [];
    const entry = {
      id: makeId(),
      businessId: business.id,
      userId: actor.id,
      userName: actor.name || actor.username,
      role: actor.role,
      action: action,
      details: details,
      timestamp: new Date().toISOString(),
    };
    business.history.unshift(entry);
    persistState();
    const serverLoggedActions = new Set([
      "PRODUCT_ADDED",
      "PRODUCT_EDITED",
      "PRODUCT_DELETED",
      "STOCK_ADDED",
      "STOCK_DEDUCTED",
      "MOVED_TO_PRODUCTS",
      "MOVED_TO_INVENTORY",
      "CHECKOUT",
      "ACCOUNT_CREATED",
      "ACCOUNT_UPDATED",
      "ACCOUNT_ENABLED",
      "ACCOUNT_DISABLED",
      "PASSWORD_RESET",
    ]);
    if (
      typeof window.saveHistoryToFirestore === "function" &&
      !(window.townMartD1Ready && serverLoggedActions.has(action))
    ) {
      window.saveHistoryToFirestore(business.id, entry).catch(function (error) {
        console.warn("Could not sync the activity entry across accounts:", error);
      });
    }
    return entry.id;
  }

  function initOwner() {
    const ownerShell = document.querySelector(".owner-shell");
    let ownerCreditFooter = ownerShell?.querySelector(".team-credit") || null;
    if (ownerShell && !ownerCreditFooter) {
      ownerCreditFooter = document.createElement("footer");
      ownerCreditFooter.className = "team-credit";
      const logo = document.createElement("img");
      logo.src = "assets/sleepydevs-coding-cat-logo.png";
      logo.alt = "";
      const label = document.createElement("span");
      label.textContent = "© 2026 SleepyDevs";
      ownerCreditFooter.append(logo, label);
      if (document.getElementById("ownerPinGate")) ownerCreditFooter.hidden = true;
      ownerShell.appendChild(ownerCreditFooter);
    }
    const ownerTheme = document.getElementById("ownerThemeModeInput");
    if (ownerTheme) {
      ownerTheme.value = document.documentElement.dataset.theme || "light";
      ownerTheme.addEventListener("change", function () { setAppearance(ownerTheme.value); });
    }
    const pinGate = document.getElementById("ownerPinGate");
    const pinForm = document.getElementById("ownerPinForm");
    const pinInput = document.getElementById("ownerPinInput");
    const pinError = document.getElementById("ownerPinError");
    const pinButton = document.getElementById("ownerPinButton");
    const ownerIntro = document.getElementById("ownerIntro");
    const gate = document.getElementById("ownerGate");
    const consoleSection = document.getElementById("ownerConsole");
    if (!gate || !consoleSection) return;
    const unlockForm = document.getElementById("ownerUnlockForm");
    const codeInput = document.getElementById("ownerAccessCode");
    const gateError = document.getElementById("ownerGateError");
    const unlockButton = document.getElementById("ownerUnlockButton");
    const config = window.INVENTORY_OWNER_CONFIG || {};
    const pinTokenKey = "inventoryOwnerPinToken";
    let pinVerified = !pinGate;
    async function ownerApi(path, method, body) {
      const token = sessionStorage.getItem("inventoryOwnerApiToken") || "";
      const response = await fetch(String(config.apiBaseUrl || "").replace(/\/$/, "") + path, {
        method: method || "GET",
        headers: { authorization: "Bearer " + token, ...(body ? { "content-type": "application/json" } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Cloudflare account request failed.");
      return result;
    }
    const adminForm = document.getElementById("ownerAdminForm");
    const adminError = document.getElementById("ownerAdminError");
    const saveButton = document.getElementById("ownerSaveAdminButton");
    const adminList = document.getElementById("ownerAdminList");
    const adminEmpty = document.getElementById("ownerAdminEmpty");
    const success = document.getElementById("ownerSuccessMessage");
    const managedForm = document.getElementById("teamBusinessOwnerForm");
    const managedError = document.getElementById("teamOwnerError");
    let managedAccountsCache = [];
    let managedAccountsLoaded = false;
    let failedAttempts = 0;
    let lockedUntil = 0;
    function setPinVerified(verified) {
      pinVerified = Boolean(verified);
      if (pinGate) pinGate.hidden = pinVerified;
      if (ownerIntro) ownerIntro.hidden = !pinVerified;
      if (ownerCreditFooter) ownerCreditFooter.hidden = !pinVerified;
      document.title = pinVerified ? "Town Mart | Admin Panel" : "Verification Required";
      if (!pinVerified) {
        gate.hidden = true;
        consoleSection.hidden = true;
        try { sessionStorage.removeItem(pinTokenKey); } catch (error) { /* ignore */ }
      }
    }
    function setUnlocked(unlocked) {
      if (!pinVerified) {
        setPinVerified(false);
        return;
      }
      gate.hidden = unlocked;
      consoleSection.hidden = !unlocked;
      if (unlocked) {
        markOwnerUnlocked();
        renderOwnerAdmins();
        renderManagedOwners();
      }
    }

    if (pinForm && pinInput && pinButton && pinError) {
      pinInput.addEventListener("input", function () {
        pinInput.value = pinInput.value.replace(/\D/g, "").slice(0, 6);
      });
      pinForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        const pin = String(pinInput.value || "").replace(/\D/g, "");
        if (pin.length !== 6) {
          pinError.textContent = "Enter a 6-digit numeric code.";
          pinError.hidden = false;
          pinInput.focus();
          return;
        }
        pinButton.disabled = true;
        pinError.hidden = true;
        try {
          if (!config.apiBaseUrl) {
            throw new Error("Verification service is not configured.");
          }
          const response = await fetch(String(config.apiBaseUrl).replace(/\/$/, "") + "/api/owner/verify-pin", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ pin: pin }),
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "Incorrect 6-digit code.");
          try { sessionStorage.setItem(pinTokenKey, result.pinToken || ""); } catch (error) { /* ignore */ }
          pinInput.value = "";
          pinError.hidden = true;
          setPinVerified(true);
          setUnlocked(false);
          codeInput.focus();
        } catch (error) {
          pinError.textContent = error.message || "Could not verify code.";
          pinError.hidden = false;
          pinInput.select();
        } finally {
          pinButton.disabled = false;
        }
      });
    }

    unlockForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (Date.now() < lockedUntil) {
        gateError.textContent = "Too many attempts. Try again in " + Math.ceil((lockedUntil - Date.now()) / 1000) + " seconds.";
        gateError.hidden = false;
        return;
      }
      unlockButton.disabled = true;
      gateError.hidden = true;
      try {
        if (config.apiBaseUrl) {
          const pinToken = sessionStorage.getItem(pinTokenKey) || "";
          const response = await fetch(String(config.apiBaseUrl).replace(/\/$/, "") + "/api/owner/login", {
            method: "POST",
            headers: {
              "content-type": "application/json",
              ...(pinToken ? { "x-owner-pin-token": pinToken } : {}),
            },
            body: JSON.stringify({ accessCode: codeInput.value, pinToken: pinToken }),
          });
          const result = await response.json();
          if (!response.ok) {
            if (response.status === 401 && /6-digit/i.test(String(result.error || ""))) {
              setPinVerified(false);
              if (pinError) {
                pinError.textContent = result.error;
                pinError.hidden = false;
              }
              pinInput?.focus();
              return;
            }
            throw new Error(result.error || "Could not unlock the Admin Panel.");
          }
          sessionStorage.setItem("inventoryOwnerApiToken", result.token || "");
        } else if (!["localhost", "127.0.0.1", "::1"].includes(location.hostname)) {
          throw new Error("Secure code verification is not configured. Set apiBaseUrl and OWNER_ACCESS_CODE on the Admin API.");
        } else if (!config.accessCode || codeInput.value !== String(config.accessCode)) {
          throw new Error("Incorrect Admin Panel access code.");
        }
        failedAttempts = 0;
        codeInput.value = "";
        gateError.hidden = true;
        setUnlocked(true);
      } catch (error) {
        failedAttempts++;
        gateError.textContent = error.message || "Could not unlock the Admin Panel.";
        if (failedAttempts >= 5) {
          failedAttempts = 0;
          lockedUntil = Date.now() + 60000;
          gateError.textContent = "Too many attempts. Locked for 60 seconds.";
        }
        gateError.hidden = false;
        codeInput.select();
      } finally { unlockButton.disabled = false; }
    });
    document.getElementById("ownerLockButton")?.addEventListener("click", async function () {
      const token = sessionStorage.getItem("inventoryOwnerApiToken") || "";
      const pinToken = sessionStorage.getItem(pinTokenKey) || "";
      if (config.apiBaseUrl && (token || pinToken)) {
        try {
          await fetch(String(config.apiBaseUrl).replace(/\/$/, "") + "/api/owner/logout", {
            method: "POST",
            headers: {
              ...(token ? { authorization: "Bearer " + token } : {}),
              ...(pinToken ? { "x-owner-pin-token": pinToken } : {}),
            },
          });
        } catch (error) { /* server session expires automatically */ }
      }
      lockOwnerConsole();
      try { sessionStorage.removeItem("inventoryOwnerApiToken"); } catch (error) { /* token expires on the server too */ }
      try { sessionStorage.removeItem(pinTokenKey); } catch (error) { /* token expires on the server too */ }
      setPinVerified(false);
      showSuccess("");
      if (pinInput) pinInput.focus();
      else codeInput.focus();
    });

    const views = ["ownerRegistrationView", "ownerMonitoringView", "ownerTeamView"];
    const tabs = ["ownerRegistrationTab", "ownerMonitoringTab", "ownerTeamTab"];
    function showOwnerView(viewId) {
      views.forEach(function (id) { const view = document.getElementById(id); if (view) view.hidden = id !== viewId; });
      tabs.forEach(function (id) {
        const tab = document.getElementById(id);
        if (!tab) return;
        const selected = tab.getAttribute("aria-controls") === viewId;
        tab.classList.toggle("active", selected);
        tab.setAttribute("aria-selected", String(selected));
      });
      if (viewId === "ownerMonitoringView") renderManagedOwners();
      try { sessionStorage.setItem("inventoryOwnerActiveView", viewId); } catch (error) { /* optional */ }
    }
    tabs.forEach(function (id) {
      document.getElementById(id)?.addEventListener("click", function () { showOwnerView(this.getAttribute("aria-controls")); });
    });
    document.getElementById("monitorSearch")?.addEventListener("input", renderManagedOwners);
    document.getElementById("monitorFilter")?.addEventListener("change", renderManagedOwners);

    async function renderOwnerAdmins() {
      const admins = getState().users.filter(function (entry) { return entry.role === "Admin"; });
      if (config.apiBaseUrl && sessionStorage.getItem("inventoryOwnerApiToken")) {
        try {
          const remote = await ownerApi("/api/owner/admins");
          remote.admins.forEach(function (entry) {
            entry.uid = entry.uid || entry.id;
            const local = admins.find(function (item) { return item.uid === entry.uid || item.id === entry.id; });
            if (local) Object.assign(local, entry); else admins.push(entry);
          });
        } catch (error) { adminError.textContent = error.message || "Could not load Team Admin accounts from D1."; adminError.hidden = false; }
      } else if (window.auth?.currentUser && typeof window.listManagedAccounts === "function") {
        try {
          const remote = await window.listManagedAccounts();
          remote.filter(function (entry) { return entry.role === "Admin"; }).forEach(function (entry) {
            const local = admins.find(function (item) { return item.uid === entry.uid || item.id === entry.uid; });
            if (local) Object.assign(local, entry);
            else admins.push({ ...entry, id: entry.uid });
          });
        } catch (error) { adminError.textContent = error.message || "Could not load Admin accounts from Firestore."; adminError.hidden = false; }
      }
      adminList.replaceChildren();
      adminEmpty.hidden = admins.length > 0;
      admins.forEach(function (account) {
        const row = document.createElement("article");
        row.className = "owner-admin-row";
        const identity = document.createElement("div");
        identity.className = "owner-admin-identity";
        const name = document.createElement("strong");
        name.textContent = account.name;
        const username = document.createElement("small");
        username.textContent = "@" + (account.username || "");
        const email = document.createElement("small");
        email.textContent = account.email || "";
        identity.append(name, username, email);

        const state = document.createElement("span");
        state.className =
          "account-role" + (account.active === false ? " is-disabled" : "");
        state.textContent = account.active === false ? "Disabled" : "Active";

        const wasActive = account.active !== false;
        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "button button-soft account-edit-button";
        editButton.textContent = "Edit";
        editButton.addEventListener("click", function () {
          openAccountDialog(account);
        });
        const stateButton = document.createElement("button");
        stateButton.type = "button";
        stateButton.className = "button button-soft";
        stateButton.textContent = wasActive ? "Disable" : "Enable";
        stateButton.addEventListener("click", async function () {
          stateButton.disabled = true;
          const result = await ownerSetAdminActive(account.id, !wasActive);
          stateButton.disabled = false;
          if (!result.ok) {
            adminError.textContent = result.error;
            adminError.hidden = false;
            return;
          }
          adminError.hidden = true;
          renderOwnerAdmins();
          showSuccess(wasActive ? "Admin disabled." : "Admin enabled.");
        });

        const resetButton = document.createElement("button");
        resetButton.type = "button";
        resetButton.className = "button button-soft";
        resetButton.textContent = account.uid ? "Send reset email" : "Reset password";
        resetButton.addEventListener("click", function () {
          if (config.apiBaseUrl && sessionStorage.getItem("inventoryOwnerApiToken")) {
            const nextPassword = window.prompt("Enter a new Team Admin password (at least 8 characters):");
            if (nextPassword === null) return;
            if (nextPassword.length < 8) { adminError.textContent = "Password must be at least 8 characters."; adminError.hidden = false; return; }
            const confirmPassword = window.prompt("Re-enter the new password to confirm:");
            if (confirmPassword === null) return;
            if (confirmPassword !== nextPassword) { adminError.textContent = "Passwords do not match."; adminError.hidden = false; return; }
            resetButton.disabled = true;
            ownerApi("/api/owner/admins/" + encodeURIComponent(account.id) + "/password-reset", "POST", { password: nextPassword })
              .then(function () { adminError.hidden = true; showSuccess("Admin password reset."); })
              .catch(function (error) { adminError.textContent = error.message || "Could not reset the admin password."; adminError.hidden = false; })
              .finally(function () { resetButton.disabled = false; });
            return;
          }
          if (account.uid && typeof window.sendAccountPasswordReset === "function") {
            resetButton.disabled = true;
            window.sendAccountPasswordReset(account.email).then(function () {
              showSuccess("Password reset email sent to " + account.email + ".");
            }).catch(function (error) {
              adminError.textContent = error.message || "Could not send a password reset email.";
              adminError.hidden = false;
            }).finally(function () { resetButton.disabled = false; });
            return;
          }
          const nextPassword = window.prompt(
            "Enter a new admin password (at least 8 characters):"
          );
          if (nextPassword === null) return;
          const result = ownerResetAdminPassword(account.id, nextPassword);
          if (!result.ok) {
            adminError.textContent = result.error;
            adminError.hidden = false;
            return;
          }
          adminError.hidden = true;
          showSuccess("Admin password reset.");
        });

        const actions = document.createElement("div");
        actions.className = "owner-admin-actions";
        actions.append(stateButton, resetButton);
        row.append(identity, state, actions);
        adminList.appendChild(row);
      });
    }

    async function renderManagedOwners(forceRefresh) {
      const list = document.getElementById("businessOwnerList");
      const empty = document.getElementById("businessOwnerEmpty");
      const notice = document.getElementById("teamAccountNotice");
      if (!list || !empty) return;
      let accounts = getState().users.slice();
      const ownerApiReady = Boolean(config.apiBaseUrl && sessionStorage.getItem("inventoryOwnerApiToken"));
      if (ownerApiReady && (!managedAccountsLoaded || forceRefresh)) {
        try {
          const remote = await ownerApi("/api/owner/accounts");
          const businessesResult = await ownerApi("/api/owner/businesses");
          businessesResult.businesses.forEach(function (business) {
            getState().businesses[business.id] = { ...(getState().businesses[business.id] || {}), ...business };
          });
          managedAccountsCache = (remote.accounts || []).map(function (entry) { return { ...entry, uid: entry.id, lastActiveAt: entry.lastActiveAt || null }; });
          managedAccountsLoaded = true;
          if (notice) notice.textContent = "Shared account register loaded from Cloudflare D1.";
        } catch (error) {
          if (notice) notice.textContent = "Cloudflare account list could not be loaded: " + (error.message || "check the connection");
        }
      } else if (window.auth?.currentUser && typeof window.listManagedAccounts === "function" && (!managedAccountsLoaded || forceRefresh)) {
        try {
          const remote = await window.listManagedAccounts();
          managedAccountsCache = remote;
          managedAccountsLoaded = true;
          if (typeof window.listBusinessesFromFirestore === "function") {
            const businesses = await window.listBusinessesFromFirestore();
            businesses.forEach(function (business) {
              const current = getState().businesses[business.id];
              if (current) current.name = business.name || current.name;
              else getState().businesses[business.id] = { id: business.id, name: business.name || business.id };
            });
          }
          if (notice) notice.textContent = "Shared account register loaded from Firebase.";
        } catch (error) {
          if (notice) notice.textContent = "Cloud account list could not be loaded: " + (error.message || "check Firestore access");
        }
      } else if (notice && managedAccountsLoaded) {
        notice.textContent = ownerApiReady ? "Shared account register loaded from Cloudflare D1." : "Shared account register loaded from Firebase.";
      } else if (notice) {
        notice.textContent = "Showing accounts saved on this device. Sign in with a Firebase Team Admin account to load the shared account register.";
      }
      if (managedAccountsLoaded) {
        managedAccountsCache.forEach(function (entry) {
          const local = accounts.find(function (item) { return item.uid === entry.uid || item.id === entry.uid; });
          if (local) Object.assign(local, entry);
          else accounts.push({ ...entry, id: entry.uid });
        });
      }
      managedAccountsCache = accounts;
      const dateValue = function (value) {
        if (!value) return null;
        if (typeof value.toDate === "function") return value.toDate();
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? null : date;
      };
      const activityAgeDays = function (account) {
        const last = dateValue(account.lastActiveAt);
        return last ? (Date.now() - last.getTime()) / 86400000 : null;
      };
      const inactiveWeek = accounts.filter(function (account) { const days = activityAgeDays(account); return days !== null && days >= 7; }).length;
      const inactiveFortnight = accounts.filter(function (account) { const days = activityAgeDays(account); return days !== null && days >= 14; }).length;
      document.getElementById("monitorTotalCount").textContent = String(accounts.length);
      document.getElementById("monitorInactiveWeekCount").textContent = String(inactiveWeek);
      document.getElementById("monitorInactiveFortnightCount").textContent = String(inactiveFortnight);
      document.getElementById("monitorNeverCount").textContent = String(accounts.filter(function (account) { return !account.lastActiveAt; }).length);
      const search = (document.getElementById("monitorSearch")?.value || "").trim().toLowerCase();
      const filter = document.getElementById("monitorFilter")?.value || "all";
      const visible = accounts.filter(function (account) {
        const days = activityAgeDays(account);
        const text = [account.name, account.username, account.email, account.role].join(" ").toLowerCase();
        if (search && !text.includes(search)) return false;
        if (filter === "week" && !(days !== null && days >= 7)) return false;
        if (filter === "fortnight" && !(days !== null && days >= 14)) return false;
        if (filter === "never" && days !== null) return false;
        return true;
      });
      list.replaceChildren();
      empty.hidden = visible.length > 0;
      visible.sort(function (a, b) { return String(a.name || a.username).localeCompare(String(b.name || b.username)); }).forEach(function (account) {
        const row = document.createElement("tr");
        const identity = document.createElement("td");
        const name = document.createElement("strong");
        name.textContent = account.name || account.username || "Unnamed account";
        const meta = document.createElement("small");
        meta.textContent = "@" + (account.username || "") + " · " + (account.email || "");
        identity.append(name, meta);
        const role = document.createElement("td");
        role.textContent = account.role || "Account";
        const accessCell = document.createElement("td");
        const businesses = (account.businessIds || []).map(function (id) { return getState().businesses[id]?.name || id; });
        accessCell.textContent = account.role === "Admin" ? "All businesses" : (businesses.join(", ") || "No business linked");
        const lastCell = document.createElement("td");
        const lastActive = dateValue(account.lastActiveAt);
        const lastText = document.createElement("span");
        const days = activityAgeDays(account);
        lastText.textContent = lastActive
          ? new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short" }).format(lastActive)
          : "No sign-in recorded";
        const relative = document.createElement("small");
        const created = dateValue(account.createdAt);
        const createdDays = created ? Math.floor((Date.now() - created.getTime()) / 86400000) : null;
        relative.textContent = days === null
          ? (createdDays === null ? "No activity recorded" : "Never signed in · account " + createdDays + " days old")
          : days < 1 ? "Active in the last day" : Math.floor(days) + " days ago";
        lastCell.append(lastText, relative);
        const status = document.createElement("td");
        const pill = document.createElement("span");
        const inactive = days !== null && days >= 7;
        pill.className = "account-role" + (account.active === false ? " is-disabled" : inactive ? " is-inactive" : "");
        pill.textContent = account.active === false ? "Disabled" : inactive ? (days >= 14 ? "Inactive 14+ days" : "Inactive 7+ days") : "Active";
        status.appendChild(pill);
        const actionsCell = document.createElement("td");
        if (account.role === "Owner") {
          const resetButton = document.createElement("button");
          resetButton.type = "button";
          resetButton.className = "button button-soft";
          resetButton.textContent = account.uid ? "Send reset email" : "Set new password";
          resetButton.addEventListener("click", async function () {
            if (config.apiBaseUrl && sessionStorage.getItem("inventoryOwnerApiToken")) {
              const nextPassword = window.prompt("Enter a new password for " + (account.name || account.username || "this business owner") + " (at least 8 characters):");
              if (nextPassword === null) return;
              if (nextPassword.length < 8) { if (notice) notice.textContent = "Passwords must be at least 8 characters."; return; }
              const confirmPassword = window.prompt("Re-enter the new password to confirm:");
              if (confirmPassword === null) return;
              if (confirmPassword !== nextPassword) { if (notice) notice.textContent = "Passwords do not match."; return; }
              resetButton.disabled = true;
              try {
                await ownerApi("/api/owner/accounts/" + encodeURIComponent(account.id) + "/password-reset", "POST", { password: nextPassword });
                showSuccess("Password updated for " + (account.name || account.username || "the business owner") + ".");
              } catch (error) { if (notice) notice.textContent = error.message || "Could not update the password."; }
              finally { resetButton.disabled = false; }
              return;
            }
            if (account.uid) {
              if (!window.confirm("Send a password reset email to " + (account.email || "this business owner") + "?")) return;
              resetButton.disabled = true;
              try {
                if (!window.auth?.currentUser || typeof window.getAuthAccountProfile !== "function") {
                  throw new Error("Sign in with a Team Admin account before resetting business owner passwords.");
                }
                const actor = await window.getAuthAccountProfile(window.auth.currentUser.uid);
                if (!actor || actor.role !== "Admin") throw new Error("Only a Team Admin can reset business owner passwords from this panel.");
                if (typeof window.sendAccountPasswordReset !== "function") throw new Error("Password reset is unavailable right now.");
                await window.sendAccountPasswordReset(account.email);
                showSuccess("Password reset email sent to " + account.email + ".");
              } catch (error) {
                if (notice) notice.textContent = error.message || "Could not send a password reset email.";
              } finally {
                resetButton.disabled = false;
              }
              return;
            }
            if (!window.confirm("Set a new password for " + (account.name || account.username || "this business owner") + "?")) return;
            const nextPassword = window.prompt("Enter a new password (at least 8 characters):");
            if (nextPassword === null) return;
            if (nextPassword.length < 8) {
              if (notice) notice.textContent = "Passwords must be at least 8 characters.";
              return;
            }
            const confirmPassword = window.prompt("Re-enter the new password to confirm:");
            if (confirmPassword === null) return;
            if (confirmPassword !== nextPassword) {
              if (notice) notice.textContent = "Passwords do not match.";
              return;
            }
            const localAccount = getState().users.find(function (item) {
              return item.uid === account.uid || item.id === account.id || (item.email && item.email.toLowerCase() === String(account.email || "").toLowerCase());
            });
            if (!localAccount) {
              if (notice) notice.textContent = "This demo account is no longer available on this device.";
              return;
            }
            localAccount.password = nextPassword;
            persistState();
            if (notice) notice.textContent = "Password updated for " + (account.name || account.username || "the business owner") + ".";
          });
          actionsCell.appendChild(resetButton);
        }
        if (account.role !== "Admin") {
          actionsCell.className = "owner-row-actions";
          const removeBtn = document.createElement("button");
          removeBtn.type = "button";
          removeBtn.className = "button button-remove";
          removeBtn.textContent = "Remove";
          removeBtn.addEventListener("click", function () {
            const dialog = document.createElement("dialog");
            dialog.className = "app-dialog";
            const formEl = document.createElement("form");
            formEl.className = "dialog-form";

            const head = document.createElement("div");
            head.className = "dialog-heading";
            const headCopy = document.createElement("div");
            const eyebrow = document.createElement("p");
            eyebrow.className = "eyebrow";
            eyebrow.textContent = "PERMANENT ACCOUNT REMOVAL";
            const title = document.createElement("h2");
            title.textContent = "Remove " + (account.name || account.username || "account") + "?";
            headCopy.append(eyebrow, title);
            const closeBtn = document.createElement("button");
            closeBtn.type = "button";
            closeBtn.className = "dialog-close";
            closeBtn.setAttribute("aria-label", "Close");
            closeBtn.textContent = "×";
            closeBtn.addEventListener("click", function () { dialog.close(); });
            head.append(headCopy, closeBtn);

            const warn = document.createElement("p");
            warn.className = "form-note";
            warn.textContent =
              "This permanently deletes @" +
              (account.username || "") +
              " (" +
              (account.email || "no email") +
              ") and signs them out of all sessions. Enter the Admin Panel access code to confirm.";

            const codeField = document.createElement("label");
            codeField.className = "form-field";
            codeField.textContent = "Admin Panel access code";
            const codeInput = document.createElement("input");
            codeInput.type = "password";
            codeInput.autocomplete = "current-password";
            codeInput.placeholder = "Enter access code";
            codeInput.required = true;
            codeField.appendChild(codeInput);

            const errEl = document.createElement("p");
            errEl.className = "form-message";
            errEl.setAttribute("role", "alert");

            const actions = document.createElement("div");
            actions.className = "dialog-actions";
            const cancelBtn = document.createElement("button");
            cancelBtn.type = "button";
            cancelBtn.className = "button button-cancel";
            cancelBtn.textContent = "Cancel";
            cancelBtn.addEventListener("click", function () { dialog.close(); });
            const confirmBtn = document.createElement("button");
            confirmBtn.type = "submit";
            confirmBtn.className = "button button-remove solid-remove";
            confirmBtn.textContent = "Remove Account";
            actions.append(cancelBtn, confirmBtn);

            formEl.append(head, warn, codeField, errEl, actions);
            formEl.addEventListener("submit", async function (ev) {
              ev.preventDefault();
              errEl.textContent = "";
              const accessCode = codeInput.value;
              if (!accessCode) {
                errEl.textContent = "Enter the Admin Panel access code.";
                codeInput.focus();
                return;
              }
              confirmBtn.disabled = true;
              confirmBtn.textContent = "Removing...";
              try {
                if (config.apiBaseUrl && sessionStorage.getItem("inventoryOwnerApiToken")) {
                  await ownerApi(
                    "/api/owner/accounts/" + encodeURIComponent(account.id || account.uid) + "/delete",
                    "POST",
                    { accessCode: accessCode },
                  );
                } else {
                  const localCode = String(config.accessCode || "");
                  if (localCode && accessCode !== localCode) {
                    throw new Error("Incorrect Admin Panel access code.");
                  }
                }
                const st = getState();
                st.users = (st.users || []).filter(function (u) {
                  return u.id !== account.id && u.uid !== account.uid;
                });
                managedAccountsCache = managedAccountsCache.filter(function (u) {
                  return u.id !== account.id && u.uid !== account.uid;
                });
                persistState();
                dialog.close();
                showSuccess("Removed account " + (account.name || account.username || "") + ".");
                renderManagedOwners(true);
              } catch (error) {
                errEl.textContent = error.message || "Could not remove this account.";
                confirmBtn.disabled = false;
                confirmBtn.textContent = "Remove Account";
              }
            });

            dialog.appendChild(formEl);
            document.body.appendChild(dialog);
            dialog.addEventListener("close", function () { dialog.remove(); });
            dialog.showModal();
            codeInput.focus();
          });
          actionsCell.appendChild(removeBtn);
        } else if (!actionsCell.childElementCount) {
          actionsCell.textContent = "—";
        }
        row.append(identity, role, accessCell, lastCell, status, actionsCell);
        list.appendChild(row);
      });
    }

    managedForm?.addEventListener("submit", async function (event) {
      event.preventDefault();
      const button = document.getElementById("teamOwnerCreateButton");
      if (button.disabled) return;
      const password = document.getElementById("teamOwnerPassword").value;
      const confirm = document.getElementById("teamOwnerConfirmPassword").value;
      const businessName = document.getElementById("teamOwnerBusinessName").value.trim();
      managedError.hidden = true;
      managedError.textContent = "";
      if (password !== confirm) managedError.textContent = "Passwords do not match.";
      else if (businessName.length < 2 || businessName.length > 40) managedError.textContent = "Business names must be 2 to 40 characters.";
      else if (Object.values(getState().businesses).some(function (business) { return business.name.toLowerCase() === businessName.toLowerCase(); })) managedError.textContent = "That business name is already in use.";
      if (managedError.textContent) { managedError.hidden = false; return; }
      const name = document.getElementById("teamOwnerName").value.trim();
      const username = document.getElementById("teamOwnerUsername").value.trim();
      const email = document.getElementById("teamOwnerEmail").value.trim().toLowerCase();
      if (!/^[^\s]{3,20}$/.test(username)) managedError.textContent = "Username must be 3 to 20 characters with no spaces.";
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) managedError.textContent = "Enter a valid email address.";
      else if (!name) managedError.textContent = "Enter the business owner's name.";
      else if (password.length < 8) managedError.textContent = "Password must be at least 8 characters.";
      else if (password !== confirm) managedError.textContent = "Passwords do not match.";
      else if (managedAccountsCache.some(function (account) { return String(account.username || "").toLowerCase() === username.toLowerCase(); })) managedError.textContent = "That username is already in use.";
      else if (managedAccountsCache.some(function (account) { return String(account.email || "").toLowerCase() === email; })) managedError.textContent = "That email address is already in use.";
      if (managedError.textContent) { managedError.hidden = false; return; }
      button.disabled = true;
      try {
        const account = {
          id: makeId(),
          username: username,
          name: name,
          email: email,
          password: password,
          role: "Owner",
          businessName: businessName,
          businessType: document.getElementById("teamOwnerBusinessType")?.value || "Store",
          active: true,
          createdAt: new Date().toISOString(),
          businessIds: [],
          lastActiveAt: null,
        };
        const provisioned = await provisionAuthAccount(account);
        if (!provisioned.ok) throw new Error(provisioned.error);
        account.uid = provisioned.uid || "";
        delete account.password;
        const businessId = provisioned.business?.id || (businessName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + makeId().slice(0, 6));
        const business = provisioned.business ? {
          ...provisioned.business,
          items: provisioned.business.items || [],
          sales: provisioned.business.sales || [],
          stockMovements: provisioned.business.stockMovements || [],
          history: provisioned.business.history || [],
          requests: provisioned.business.requests || [],
        } : {
          id: businessId,
          name: businessName,
          createdAt: new Date().toISOString(),
          accent: "",
          categories: [],
          items: [],
          sales: [],
          stockMovements: [],
          history: [],
          requests: [],
          preferences: { compactCards: false, lowStockThreshold: 5 },
          ownerUid: account.uid,
        };
        if (!provisioned.business && account.uid && window.auth?.currentUser) {
          await window.saveBusinessToFirestore(business);
          await window.updateAuthAccountProfile(account.uid, { businessIds: [businessId] });
        }
        account.businessIds = [businessId];
        getState().users.push(account);
        getState().businesses[businessId] = business;
        appendAction("ACCOUNT_CREATED", username + " · Business Owner", ownerActor(), businessId);
        persistState();
        managedForm.reset();
        managedError.hidden = true;
        showSuccess("Business Owner account and first business created.");
        managedAccountsLoaded = false;
        await renderManagedOwners(true);
      } catch (error) {
        managedError.textContent = error.message || "Could not create the Business Owner account.";
        managedError.hidden = false;
      } finally { button.disabled = false; }
    });
    document.getElementById("refreshManagedAccounts")?.addEventListener("click", async function () {
      await Promise.all([renderOwnerAdmins(), renderManagedOwners(true)]);
    });

    function showSuccess(message) {
      success.textContent = message;
      success.hidden = !message;
    }

    document
      .getElementById("ownerShowPassword")
      .addEventListener("change", function () {
        const type = this.checked ? "text" : "password";
        document.getElementById("ownerPasswordInput").type = type;
        document.getElementById("ownerConfirmPasswordInput").type = type;
      });

    document
      .getElementById("ownerGeneratePassword")
      .addEventListener("click", function () {
        const value = "Admin-" + Math.random().toString(36).slice(2, 10) + "!";
        document.getElementById("ownerPasswordInput").value = value;
        document.getElementById("ownerConfirmPasswordInput").value = value;
      });

    adminForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (saveButton.disabled) return;
      saveButton.disabled = true;
      adminError.hidden = true;
      showSuccess("");
      const password = document.getElementById("ownerPasswordInput").value;
      const confirm = document.getElementById("ownerConfirmPasswordInput")
        .value;
      if (password !== confirm) {
        adminError.textContent = "Passwords do not match.";
        adminError.hidden = false;
        saveButton.disabled = false;
        return;
      }
      const result = await createAdminAccount({
        name: document.getElementById("ownerNameInput").value,
        username: document.getElementById("ownerUsernameInput").value,
        email: document.getElementById("ownerEmailInput").value,
        password: password,
        businessIds: [],
      });
      saveButton.disabled = false;
      if (!result.ok) {
        adminError.textContent = result.error;
        adminError.hidden = false;
        return;
      }
      adminForm.reset();
      document.getElementById("ownerPasswordInput").type = "password";
      document.getElementById("ownerConfirmPasswordInput").type = "password";
      renderOwnerAdmins();
      showSuccess("Admin account created and saved to the shared account database: @" + result.account.username);
    });

    showOwnerView(sessionStorage.getItem("inventoryOwnerActiveView") || "ownerRegistrationView");
    function checkExistingOwnerSession() {
      if (ownerUnlocked() && config.apiBaseUrl) {
        const token = sessionStorage.getItem("inventoryOwnerApiToken") || "";
        if (!token) setUnlocked(false);
        else fetch(String(config.apiBaseUrl).replace(/\/$/, "") + "/api/owner/me", { headers: { authorization: "Bearer " + token } })
          .then(function (response) { if (!response.ok) throw new Error("Expired Admin Panel session"); return response.json(); })
          .then(function () { setUnlocked(true); })
          .catch(function () { lockOwnerConsole(); sessionStorage.removeItem("inventoryOwnerApiToken"); setUnlocked(false); });
      } else {
        setUnlocked(ownerUnlocked());
      }
    }
    if (pinGate && config.apiBaseUrl) {
      const existingPinToken = sessionStorage.getItem(pinTokenKey) || "";
      if (!existingPinToken) {
        setPinVerified(false);
      } else {
        fetch(String(config.apiBaseUrl).replace(/\/$/, "") + "/api/owner/verify-pin", {
          headers: { "x-owner-pin-token": existingPinToken },
        })
          .then(function (response) { if (!response.ok) throw new Error("Expired verification"); return response.json(); })
          .then(function () {
            setPinVerified(true);
            checkExistingOwnerSession();
          })
          .catch(function () {
            lockOwnerConsole();
            sessionStorage.removeItem("inventoryOwnerApiToken");
            setPinVerified(false);
          });
      }
    } else {
      setPinVerified(true);
      checkExistingOwnerSession();
    }
  }

  function initLogin() {
    const form = document.getElementById("loginForm");
    if (!form) return;
    getState(); // discard legacy browser-only account/password records
    const username = document.getElementById("loginEmail");
    const password = document.getElementById("loginPassword");
    const show = document.getElementById("loginShowPassword");
    const error = document.getElementById("loginError");
    const submit = document.getElementById("loginSubmitButton");
    const submitLabel = document.getElementById("loginSubmitLabel");
    const adminMode = document.getElementById("adminLoginModeButton");
    const staffMode = document.getElementById("staffLoginModeButton");
    const teamPortal = document.body.dataset.loginPortal === "team";
    const unifiedWorkspaceLogin = Boolean(document.getElementById("workspacePickerView"));
    let loginRole = teamPortal ? "Admin" : unifiedWorkspaceLogin ? "auto" : "Owner";
    function setLoginRole(role) {
      loginRole = role;
      if (unifiedWorkspaceLogin) {
        error.hidden = true;
        return;
      }
      const isStaff = role === "Staff";
      const isOwner = role === "Owner";
      const ownerMode = document.getElementById("ownerLoginModeButton");
      adminMode?.classList.toggle("active", role === "Admin");
      staffMode?.classList.toggle("active", isStaff);
      if (ownerMode) { ownerMode.classList.toggle("active", isOwner); ownerMode.setAttribute("aria-pressed", String(isOwner)); }
      adminMode?.setAttribute("aria-pressed", String(role === "Admin"));
      staffMode?.setAttribute("aria-pressed", String(isStaff));
      document.getElementById("loginHeading").textContent = isStaff
        ? "Staff sign in"
        : isOwner ? "Business owner sign in" : "Team Admin sign in";
      document.querySelector(".login-intro").textContent = isStaff
        ? "Sign in with the email and password assigned by your administrator."
        : isOwner ? "Sign in to manage your business and stores." : "Sign in to manage the Town Mart workspace.";
      const identifierLabel = document.querySelector('label[for="loginEmail"]');
      if (identifierLabel) identifierLabel.textContent = "Email address";
      username.placeholder = "Enter your account email";
      submitLabel.textContent = role === "Admin" ? "TEAM ADMIN LOGIN" : isStaff ? "STAFF LOGIN" : "BUSINESS OWNER LOGIN";
      error.hidden = true;
    }
    adminMode?.addEventListener("click", function () { setLoginRole("Admin"); });
    staffMode?.addEventListener("click", function () { setLoginRole("Staff"); });
    document.getElementById("ownerLoginModeButton")?.addEventListener("click", function () { setLoginRole("Owner"); });
    setLoginRole(loginRole);
    show.addEventListener("click", function () {
      const visible = password.type === "password";
      password.type = visible ? "text" : "password";
      show.setAttribute("aria-pressed", String(visible));
      show.setAttribute("aria-label", visible ? "Hide password" : "Show password");
    });

    const forgotLink = document.getElementById("forgotPasswordLink");
    const forgotDialog = document.getElementById("forgotPasswordDialog");
    const forgotForm = document.getElementById("forgotPasswordForm");
    const forgotMsg = document.getElementById("forgotPasswordMessage");
    const forgotSubmit = document.getElementById("submitForgotPasswordButton");
    const forgotVerifyFields = document.getElementById("forgotVerifyFields");
    const forgotSubtitle = document.getElementById("forgotPasswordSubtitle");
    const forgotResendBtn = document.getElementById("resendForgotCodeButton");
    const forgotEmailInput = document.getElementById("forgotEmailInput");
    const forgotCodeInput = document.getElementById("forgotCodeInput");
    const forgotNewPasswordInput = document.getElementById("forgotNewPasswordInput");
    const forgotConfirmPasswordInput = document.getElementById("forgotConfirmPasswordInput");
    if (forgotLink && forgotDialog && forgotForm) {
      let forgotStep = 1;
      let resendTimer = null;
      let resendRemaining = 0;

      function clearResendTimer() {
        if (resendTimer) {
          window.clearInterval(resendTimer);
          resendTimer = null;
        }
        resendRemaining = 0;
        if (forgotResendBtn) {
          forgotResendBtn.disabled = false;
          forgotResendBtn.textContent = "Resend code";
        }
      }

      function startResendCooldown(seconds) {
        clearResendTimer();
        resendRemaining = seconds;
        if (forgotResendBtn) {
          forgotResendBtn.disabled = true;
          forgotResendBtn.textContent = "Resend in " + resendRemaining + "s";
        }
        resendTimer = window.setInterval(function () {
          resendRemaining -= 1;
          if (resendRemaining <= 0) {
            clearResendTimer();
          } else if (forgotResendBtn) {
            forgotResendBtn.textContent = "Resend in " + resendRemaining + "s";
          }
        }, 1000);
      }

      function setForgotStep(step) {
        forgotStep = step;
        const isVerify = step === 2;
        if (forgotVerifyFields) forgotVerifyFields.hidden = !isVerify;
        if (forgotEmailInput) forgotEmailInput.readOnly = isVerify;
        if (forgotCodeInput) forgotCodeInput.required = isVerify;
        if (forgotNewPasswordInput) forgotNewPasswordInput.required = isVerify;
        if (forgotConfirmPasswordInput) forgotConfirmPasswordInput.required = isVerify;
        if (forgotSubmit) {
          forgotSubmit.textContent = isVerify ? "Verify & Reset Password" : "Send verification code";
        }
        if (forgotSubtitle) {
          forgotSubtitle.textContent = isVerify
            ? "Enter the 6-digit verification code sent to your email and choose a new password."
            : "Enter your account Gmail/email address and we will send a 6-digit verification code.";
        }
      }

      function closeForgotDialog() {
        clearResendTimer();
        forgotDialog.close();
      }

      forgotLink.addEventListener("click", function (event) {
        event.preventDefault();
        clearResendTimer();
        forgotForm.reset();
        setForgotStep(1);
        if (forgotMsg) forgotMsg.textContent = "";
        if (forgotEmailInput && username.value.includes("@")) forgotEmailInput.value = username.value.trim();
        forgotDialog.showModal();
        forgotEmailInput?.focus();
      });
      document.getElementById("closeForgotPasswordDialog")?.addEventListener("click", closeForgotDialog);
      document.getElementById("cancelForgotPasswordButton")?.addEventListener("click", closeForgotDialog);
      forgotCodeInput?.addEventListener("input", function () {
        forgotCodeInput.value = forgotCodeInput.value.replace(/\D/g, "").slice(0, 6);
      });

      async function requestResetCode(emailVal) {
        if (typeof window.requestPasswordResetCode !== "function") {
          throw new Error("Password reset service is unavailable. Reload and try again.");
        }
        const res = await window.requestPasswordResetCode(emailVal);
        setForgotStep(2);
        startResendCooldown(60);
        if (forgotMsg) {
          forgotMsg.textContent = res?.message || "If an active account exists for that email, a 6-digit verification code has been sent.";
        }
        forgotCodeInput?.focus();
      }

      forgotResendBtn?.addEventListener("click", async function () {
        const emailVal = (forgotEmailInput?.value || "").trim();
        if (!emailVal || resendRemaining > 0) return;
        if (forgotMsg) forgotMsg.textContent = "";
        forgotResendBtn.disabled = true;
        try {
          await requestResetCode(emailVal);
        } catch (err) {
          if (forgotMsg) forgotMsg.textContent = err.message || "Could not resend verification code.";
          forgotResendBtn.disabled = false;
        }
      });

      forgotForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (forgotMsg) forgotMsg.textContent = "";
        const emailVal = (forgotEmailInput?.value || "").trim();
        if (!emailVal || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
          if (forgotMsg) forgotMsg.textContent = "Enter a valid account email address.";
          return;
        }
        if (forgotStep === 1) {
          if (forgotSubmit) {
            forgotSubmit.disabled = true;
            forgotSubmit.textContent = "Sending code...";
          }
          try {
            await requestResetCode(emailVal);
          } catch (reqError) {
            if (forgotMsg) forgotMsg.textContent = reqError.message || "Could not send verification code.";
            setForgotStep(1);
          } finally {
            if (forgotSubmit) forgotSubmit.disabled = false;
          }
          return;
        }

        const codeVal = (forgotCodeInput?.value || "").trim();
        const nextPass = forgotNewPasswordInput?.value || "";
        const confirmPass = forgotConfirmPasswordInput?.value || "";
        if (!/^\d{6}$/.test(codeVal)) {
          if (forgotMsg) forgotMsg.textContent = "Enter the 6-digit verification code sent to your email.";
          forgotCodeInput?.focus();
          return;
        }
        if (nextPass.length < 8) {
          if (forgotMsg) forgotMsg.textContent = "New password must be at least 8 characters.";
          forgotNewPasswordInput?.focus();
          return;
        }
        if (nextPass !== confirmPass) {
          if (forgotMsg) forgotMsg.textContent = "Passwords do not match.";
          forgotConfirmPasswordInput?.focus();
          return;
        }
        if (forgotSubmit) {
          forgotSubmit.disabled = true;
          forgotSubmit.textContent = "Verifying...";
        }
        try {
          if (typeof window.verifyPasswordResetCode !== "function") {
            throw new Error("Password reset service is unavailable. Reload and try again.");
          }
          await window.verifyPasswordResetCode(emailVal, codeVal, nextPass);
          if (forgotMsg) forgotMsg.textContent = "Password updated! You can now sign in with your new password.";
          username.value = emailVal;
          password.value = "";
          clearResendTimer();
          window.setTimeout(function () {
            forgotDialog.close();
          }, 1200);
        } catch (resetError) {
          if (forgotMsg) forgotMsg.textContent = resetError.message || "Invalid or expired verification code.";
          if (forgotSubmit) forgotSubmit.textContent = "Verify & Reset Password";
        } finally {
          if (forgotSubmit) forgotSubmit.disabled = false;
        }
      });
    }
    const sessionUser = getCurrentUser();
    if (sessionUser) {
      const targetPage = window.TownMartOverhaul?.getLandingPageForUser
        ? window.TownMartOverhaul.getLandingPageForUser(sessionUser)
        : (["Admin", "Owner"].includes(sessionUser.role) ? "dashboard.html" : "StaffDashboard.html");
      location.replace(targetPage);
      return;
    }
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      submitLabel.textContent = "SIGNING IN...";
      error.hidden = true;
      if (
        !window.townMartD1Ready &&
        loginRole === "Owner" &&
        ["admintm", "admintm@gmail.com"].includes(username.value.trim().toLowerCase()) &&
        password.value === "adminadmin123"
      ) {
        memorySession = { userId: localDemoOwner.id, demoAccount: "adminTM", createdAt: new Date().toISOString() };
        memoryBusinessId = localDemoOwner.businessIds[0];
        try {
          localStorage.setItem(sessionKey, JSON.stringify(memorySession));
          localStorage.setItem("inventoryActiveBusiness", memoryBusinessId);
        } catch (storageError) {
          persistTabFallback();
        }
        appendAction("LOGIN", "Signed in to local demo", localDemoOwner);
        persistState();
        location.replace("dashboard.html");
        return;
      }
      if (
        window.auth &&
        typeof window.signInWithEmailAndPassword === "function"
      ) {
        const selectedWorkspace =
          document.getElementById("selectedWorkspaceInput")?.value ||
          window.__selectedLoginWorkspace ||
          "";
        window.signInWithEmailAndPassword(
          window.auth,
          username.value.trim(),
          password.value,
          loginRole,
          selectedWorkspace
        )
          .then(function (firebaseUser) {
            return loadRemoteAccount(firebaseUser).then(openSession);
          })
          .catch(function (signInError) {
            if (signInError && signInError.__profileLookupFailed) {
              console.warn("Account profile lookup failed:", signInError.cause || signInError);
              const detail =
                signInError.cause && signInError.cause.message
                  ? " (" + signInError.cause.message + ")"
                  : "";
              showLoginError(
                "Signed in, but the account profile could not be loaded" +
                  detail +
              ". Check your Cloudflare D1 connection and try again."
              );
              return;
            }
            const code = signInError && signInError.code;
            if (code === "auth/unauthorized-domain") {
              showLoginError("This site could not reach Cloudflare sign-in. Check your connection and try again.");
            } else if (code === "auth/network-request-failed") {
              showLoginError("Could not reach Cloudflare sign-in. Check your connection and try again.");
            } else if (code === "auth/operation-not-allowed") {
              showLoginError("Sign-in is not available right now. Contact a Town Mart Team Admin.");
            } else if ((signInError && (signInError.status === 403 || signInError.status === 429)) && signInError.message) {
              showLoginError(signInError.message);
            } else {
              showLoginError("Email/username or password is incorrect, or this account has not been created in Town Mart. Check the spelling and try again.");
            }
          });
        return;
      }
      showLoginError("Cloudflare sign-in could not start. Reload the page and try again.");
    });

    // Pulls the Firestore profile for a Firebase user that this device has
    // never seen. Returns the matched local record, or null when no account
    // exists for that email.
    function loadRemoteAccount(firebaseUser) {
      const email = String(firebaseUser.email || "").toLowerCase();
      if (typeof window.getAuthAccountProfile !== "function" && typeof window.findAuthAccountProfile !== "function")
        return Promise.resolve(null);
      const profileLookup = typeof window.getAuthAccountProfile === "function"
        ? window.getAuthAccountProfile(firebaseUser.uid)
        : window.findAuthAccountProfile(email);
      return profileLookup.then(async function (profile) {
          if (!profile) return null;
          remoteAccountMode = true;
          const state = getState();
          const businessIds = Array.isArray(profile.businessIds)
            ? profile.businessIds
            : profile.role === "Owner" ? [] : ["townmart"];
          let remoteBusinesses = [];
          if (typeof window.loadBusinessesFromFirestore === "function") {
            try {
              remoteBusinesses = await window.loadBusinessesFromFirestore(businessIds);
            } catch (error) {
              console.warn("Could not load shared business details:", error);
            }
          }
          const businessById = new Map(remoteBusinesses.map(function (business) {
            return [business.id, business];
          }));
          businessIds.forEach(function (businessId) {
            const remoteBusiness = businessById.get(businessId) || {};
            const existingBusiness = state.businesses[businessId];
            if (existingBusiness) {
              if (remoteBusiness.name) existingBusiness.name = remoteBusiness.name;
              if (remoteBusiness.accent !== undefined) existingBusiness.accent = remoteBusiness.accent;
              if (remoteBusiness.photo !== undefined) existingBusiness.photo = remoteBusiness.photo;
              if (remoteBusiness.ownerUid !== undefined) existingBusiness.ownerUid = remoteBusiness.ownerUid;
              existingBusiness.categories = remoteBusiness.categories || [];
              existingBusiness.items = [];
              existingBusiness.sales = [];
              existingBusiness.stockMovements = [];
              existingBusiness.history = [];
              existingBusiness.requests = [];
              existingBusiness.preferences = remoteBusiness.preferences || { compactCards: false, lowStockThreshold: 5 };
              return;
            }
            const readableName = String(businessId)
              .replace(/[-_]+/g, " ")
              .replace(/\b\w/g, function (letter) { return letter.toUpperCase(); });
            state.businesses[businessId] = {
              id: businessId,
              name: remoteBusiness.name || readableName,
              createdAt: remoteBusiness.createdAt || new Date().toISOString(),
              accent: remoteBusiness.accent || "",
              photo: remoteBusiness.photo || "",
              ownerUid: remoteBusiness.ownerUid || "",
              categories: [],
              items: [],
              sales: [],
              stockMovements: [],
              history: [],
              requests: [],
              preferences: { compactCards: false, lowStockThreshold: 5 },
            };
          });
          const existing = state.users.find(function (item) {
            return (
              (profile.uid && item.uid === profile.uid) ||
              String(item.email || "").toLowerCase() === email
            );
          });
          const remoteProfile = {
            uid: profile.uid || "",
            username: profile.username || String(email || "staff").split("@")[0],
            name: profile.name || "",
            email: profile.email || email,
            photo: profile.photo || "",
            role:
              profile.role === "Admin"
                ? "Admin"
                : profile.role === "Owner" ? "Owner"
                : profile.role === "Manager"
                  ? "Manager"
                  : "Staff",
            active: profile.active !== false,
            businessIds: businessIds,
            ...(profile.permissions ? { permissions: profile.permissions } : {}),
          };
          if (existing) {
            Object.assign(existing, remoteProfile);
            persistState();
            return existing;
          }
          const saved = {
            id: makeId(),
            ...remoteProfile,
          };
          state.users.push(saved);
          persistState();
          return saved;
        })
        .catch(function (error) {
          const wrapped = new Error(
            "Could not read the account profile from Firestore"
          );
          wrapped.__profileLookupFailed = true;
          wrapped.cause = error;
          throw wrapped;
        });
    }

    function showLoginError(message) {
      error.textContent = message;
      error.hidden = false;
      submit.disabled = false;
      if (unifiedWorkspaceLogin) {
        const ws = document.getElementById("selectedWorkspaceInput")?.value || window.__selectedLoginWorkspace || "";
        submitLabel.textContent = ws === "tagpuan" ? "SIGN IN TO TAGPUAN" : "SIGN IN TO TOWN MART";
      } else {
        submitLabel.textContent = loginRole.toUpperCase() + " LOGIN";
      }
      password.value = "";
    }

    // Creates the app session for a validated user and redirects to the
    // dashboard from a verified Firebase profile.
    function openSession(user) {
      if (!user) {
        showLoginError(
          "Firebase accepted this email, but its Town Mart account profile is missing. Ask a Team Admin to finish account setup."
        );
        return;
      }
      if (!user.uid || user.uid !== window.auth?.currentUser?.uid) {
        showLoginError("This account profile does not match the signed-in Firebase account. Contact a Town Mart Team Admin.");
        return;
      }
      if (user.active === false) {
        showLoginError("This account is disabled. Contact a Town Mart administrator.");
        return;
      }
      if (loginRole !== "auto" && user.role !== loginRole) {
        showLoginError("Choose the " + (user.role === "Owner" ? "Business owner" : user.role) + " sign-in option for this account.");
        return;
      }
      user.lastActiveAt = new Date().toISOString();
      if (user.uid && window.auth?.currentUser?.uid === user.uid && typeof window.recordAuthAccountActivity === "function") {
        window.recordAuthAccountActivity(user.uid).catch(function (activityError) {
          console.warn("Could not update the account last-activity marker:", activityError);
        });
      }
      memorySession = { userId: user.id, createdAt: new Date().toISOString() };
      memoryBusinessId = window.auth?.activeBusinessId || user.businessIds[0] || "townmart";
      try {
        localStorage.setItem(sessionKey, JSON.stringify(memorySession));
      } catch (storageError) {
        /* use in-memory session */
      }
      try {
        localStorage.setItem("inventoryActiveBusiness", memoryBusinessId);
      } catch (storageError) {
        persistTabFallback();
      }
      appendAction("LOGIN", "Signed in", user);
      persistState();
      const targetPage = window.TownMartOverhaul?.getLandingPageForUser
        ? window.TownMartOverhaul.getLandingPageForUser(user)
        : (["Admin", "Owner"].includes(user.role) ? "dashboard.html" : "StaffDashboard.html");
      location.replace(targetPage);
    }

  }

  function protectRoute() {
    const page = location.pathname.split("/").pop().toLowerCase().replace(/\.html$/, "");
    const user = getCurrentUser();
    if (page === "" || page === "index") return user;
    if (!user) {
      location.replace("index.html");
      return null;
    }
    const staffOnlyPages = [
      "staffdashboard",
      "staffrequest",
      "staffsettings",
    ];
    const adminOnlyPages = [
      "admin-panel",
      "history",
      "dashboard",
    ];
    if (!(["Admin", "Owner"].includes(user.role)) && adminOnlyPages.includes(page)) {
      try {
        sessionStorage.setItem(
          "inventoryRouteToast",
          "You don't have access to that page.",
        );
      } catch (error) {
        memoryToast = "You don't have access to that page.";
        persistTabFallback();
      }
      location.replace("StaffDashboard.html");
      return null;
    }
    if (["Admin", "Owner"].includes(user.role) && staffOnlyPages.includes(page)) {
      location.replace("dashboard.html");
      return null;
    }
    if ((page === "owner" || page === "zedsleepcreate") && user.role !== "Admin") {
      location.replace("admin-panel.html");
      return null;
    }
    const allowed = user.businessIds || ["townmart"];
    if (allowed.length && !allowed.includes(activeBusinessId())) {
      memoryBusinessId = allowed[0];
      try {
        localStorage.setItem("inventoryActiveBusiness", memoryBusinessId);
      } catch (error) {
        persistTabFallback();
      }
    }
    return user;
  }

  function syncBusinessBranding() {
    const activeBusiness = getActiveBusiness();
    const bizName = activeBusiness?.name || "Town Mart";
    const accent = activeBusiness?.accent || "#e77c1f";
    const menuMode = isMenuBusiness(activeBusiness);
    document.documentElement.style.setProperty("--brand-accent", accent);
    document
      .querySelectorAll(".brand > span:last-child:not(.profile-business-copy), .admin-mobile-brand .brand-name, .footer-business-name")
      .forEach(function (node) {
        node.textContent = bizName;
      });
    document.querySelectorAll(".brand-seal").forEach(function (node) {
      node.style.backgroundColor = accent;
    });
    document.querySelectorAll("#headerBusinessName").forEach(function (node) {
      node.textContent = bizName;
    });
    document.querySelectorAll('a[href="products.html"]').forEach(function (link) {
      link.textContent = menuMode ? "Products" : "On Display";
    });
    const setBtnLabel = function (id, label) {
      const btn = document.getElementById(id);
      if (!btn) return;
      const span = btn.querySelector("span");
      if (span) span.textContent = label;
      else btn.textContent = "+ " + label;
    };
    const invAddLabel = menuMode ? "Add Items" : "Add Products";
    setBtnLabel("openDashboardAddProductButton", invAddLabel);
    setBtnLabel("emptyAddProductButton", invAddLabel);
    setBtnLabel("openStaffProductButton", invAddLabel);
    setBtnLabel("staffEmptyAddProductButton", invAddLabel);
    const emptyInvH2 = document.querySelector("#emptyInventory h2, #staffEmptyInventory h2");
    if (emptyInvH2) emptyInvH2.textContent = menuMode ? "No items yet" : "No products yet";
    const emptyInvP = document.querySelector("#emptyInventory p, #staffEmptyInventory p");
    if (emptyInvP) emptyInvP.textContent = menuMode ? "Add your first item to inventory to get started." : "Add your first product to inventory to get started.";
    if (document.title.includes("|")) {
      let suffix = document.title.split("|").slice(1).join("|").trim();
      if (menuMode && suffix.toLowerCase() === "on display") suffix = "Products";
      document.title = bizName + " | " + suffix;
    }
  }

  function buildWorkspaceSwitcher(user) {
    if (!user || (user.role !== "Admin" && user.role !== "Owner")) {
      const emptyWrap = document.createElement("div");
      emptyWrap.hidden = true;
      return emptyWrap;
    }
    const businessIds = user.businessIds || ["townmart"];
    const businesses = Object.values(getState().businesses || {}).filter(function (business) {
      return user.role === "Admin" || businessIds.includes(business.id);
    });
    const activeId = activeBusinessId();
    const activeBiz = getActiveBusiness();

    const wrapper = document.createElement("div");
    wrapper.className = "workspace-switcher";

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "workspace-switcher-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-label", "Switch store workspace");

    const dot = document.createElement("span");
    dot.className = "workspace-switcher-dot";
    dot.style.backgroundColor = activeBiz.accent || "#e77c1f";
    if (activeBiz.photo) {
      const img = document.createElement("img");
      img.src = activeBiz.photo;
      img.alt = "";
      dot.appendChild(img);
    } else {
      dot.textContent = initials(activeBiz.name);
    }

    const label = document.createElement("span");
    label.className = "workspace-switcher-label";
    label.textContent = activeBiz.name;

    const chevron = document.createElement("span");
    chevron.className = "workspace-switcher-chevron";
    chevron.setAttribute("aria-hidden", "true");
    chevron.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7.5L10 12.5L15 7.5"/></svg>';

    trigger.append(dot, label, chevron);

    const menu = document.createElement("div");
    menu.className = "workspace-switcher-menu";
    menu.setAttribute("role", "listbox");
    menu.setAttribute("aria-label", "Store workspaces");
    menu.hidden = true;

    const menuHead = document.createElement("div");
    menuHead.className = "workspace-switcher-menu-head";
    menuHead.textContent = "STORE WORKSPACES";
    menu.appendChild(menuHead);

    businesses.forEach(function (business) {
      const isCurrent = business.id === activeId;
      const option = document.createElement("button");
      option.type = "button";
      option.className = "workspace-switcher-option" + (isCurrent ? " is-active" : "");
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", String(isCurrent));

      const optDot = document.createElement("span");
      optDot.className = "workspace-option-avatar";
      optDot.style.backgroundColor = business.accent || "#e77c1f";
      if (business.photo) {
        const img = document.createElement("img");
        img.src = business.photo;
        img.alt = "";
        optDot.appendChild(img);
      } else {
        optDot.textContent = initials(business.name);
      }

      const optCopy = document.createElement("span");
      optCopy.className = "workspace-option-copy";
      const optName = document.createElement("strong");
      optName.textContent = business.name;
      const optMeta = document.createElement("small");
      const itemCount = Array.isArray(business.items) ? business.items.length : 0;
      optMeta.textContent = isCurrent
        ? "Current workspace · " + itemCount + (itemCount === 1 ? " item" : " items")
        : itemCount + (itemCount === 1 ? " item" : " items");
      optCopy.append(optName, optMeta);

      const check = document.createElement("span");
      check.className = "workspace-option-check";
      check.setAttribute("aria-hidden", "true");
      check.textContent = isCurrent ? "✓" : "";

      option.append(optDot, optCopy, check);
      option.addEventListener("click", async function () {
        closeMenu();
        if (business.id === activeBusinessId()) return;
        if (window.inventoryCartCount > 0) {
          const ok = await showConfirmModal({
            eyebrow: "SWITCH WORKSPACE",
            title: "Switch to " + business.name + "?",
            message: "Switching workspaces clears the current checkout cart. Continue?",
            confirmLabel: "Switch workspace",
          });
          if (!ok) return;
        }
        memoryBusinessId = business.id;
        try {
          localStorage.setItem("inventoryActiveBusiness", business.id);
        } catch (error) {
          /* in-memory fallback */
        }
        try {
          localStorage.setItem("inventorySwitchToast", "Switched to " + business.name);
        } catch (error) {
          memoryToast = "Switched to " + business.name;
        }
        persistTabFallback();
        const frame = document.querySelector(".app-frame, .admin-shell");
        if (frame) frame.classList.add("page-leaving");
        window.setTimeout(function () { location.reload(); }, 150);
      });
      menu.appendChild(option);
    });

    function closeMenu() {
      menu.hidden = true;
      wrapper.classList.remove("is-open");
      trigger.setAttribute("aria-expanded", "false");
    }

    function openMenu() {
      menu.hidden = false;
      wrapper.classList.add("is-open");
      trigger.setAttribute("aria-expanded", "true");
    }

    trigger.addEventListener("click", function (event) {
      event.stopPropagation();
      if (menu.hidden) openMenu();
      else closeMenu();
    });

    document.addEventListener("click", function (event) {
      if (!wrapper.contains(event.target)) closeMenu();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !menu.hidden) {
        closeMenu();
        trigger.focus();
      }
    });

    wrapper.append(trigger, menu);
    return wrapper;
  }

  function initSmoothPageTransitions() {
    if (window.__townMartTransitionsBound) return;
    window.__townMartTransitionsBound = true;
    window.addEventListener("pageshow", function () {
      document.querySelectorAll(".page-leaving").forEach(function (el) {
        el.classList.remove("page-leaving");
      });
    });
  }

  function addAppChrome(user) {
    initSmoothPageTransitions();
    const roleLabel = document.querySelector(".admin-profile-summary small");
    if (roleLabel) roleLabel.textContent = user.role === "Owner" ? "Business owner" : user.role === "Admin" ? "Town Mart team Admin" : user.role;
    const teamLink = document.getElementById("teamPanelLink");
    if (teamLink) teamLink.hidden = user.role !== "Admin";
    const checkoutAdminNav = document.getElementById("checkoutAdminNavigation");
    if (checkoutAdminNav) {
      checkoutAdminNav.hidden = !["Admin", "Owner"].includes(user.role);
      const staffNav = checkoutAdminNav.previousElementSibling;
      if (staffNav) staffNav.hidden = ["Admin", "Owner"].includes(user.role);
    }
    const headers = [
      document.querySelector(".app-header"),
      document.querySelector(".admin-topbar"),
    ].filter(Boolean);
    syncBusinessBranding();
    async function performAccountLogout(user) {
      const ok = await showConfirmModal({
        eyebrow: "SIGN OUT",
        title: "Log out of your account?",
        message: "You will be returned to the sign-in screen.",
        confirmLabel: "Log out",
      });
      if (!ok) return;
      appendAction("LOGOUT", "Signed out", user);
      try { await window.signOutCurrentAccount?.(); }
      catch (error) { console.error("Could not sign out:", error); }
      try {
        localStorage.removeItem(sessionKey);
      } catch (error) {
        /* in-memory session cleared below */
      }
      memorySession = null;
      persistState();
      location.replace("index.html");
    }

    headers.forEach(function (header) {
      const businessIds = user.businessIds || ["townmart"];
      const shouldShowSwitcher = ["Admin", "Owner"].includes(user.role) || businessIds.length > 1;
      let controls = header.querySelector(".app-context-controls");
      if (shouldShowSwitcher) {
        if (!controls) {
          controls = document.createElement("div");
          controls.className = "app-context-controls";
          header.appendChild(controls);
        }
        const existingSwitcher = controls.querySelector(".workspace-switcher");
        const freshSwitcher = buildWorkspaceSwitcher(user);
        if (existingSwitcher) existingSwitcher.replaceWith(freshSwitcher);
        else controls.appendChild(freshSwitcher);
      } else if (controls) {
        const existingSwitcher = controls.querySelector(".workspace-switcher");
        if (existingSwitcher) existingSwitcher.remove();
        if (controls.childElementCount === 0) controls.remove();
      }
      const ownerSidebar = document.querySelector(".admin-sidebar .admin-nav");
      if (ownerSidebar && ["Admin", "Owner"].includes(user.role) && !ownerSidebar.querySelector(".logout-nav-button")) {
        const logout = document.createElement("button");
        logout.type = "button";
        logout.className = "admin-nav-button logout-nav-button";
        logout.innerHTML = "<span aria-hidden=\"true\">↪</span>Log out";
        logout.addEventListener("click", function () { performAccountLogout(user); });
        ownerSidebar.appendChild(logout);
      }
    });
    const staffLogoutBtn = document.getElementById("staffSettingsLogoutButton");
    if (staffLogoutBtn && !staffLogoutBtn.dataset.boundLogout) {
      staffLogoutBtn.dataset.boundLogout = "1";
      staffLogoutBtn.addEventListener("click", function () { performAccountLogout(user); });
    }
    const checkoutStaffName = document.getElementById("checkoutStaffProfileName");
    const checkoutStaffBiz = document.getElementById("checkoutStaffBusinessName");
    const checkoutStaffAvatar = document.getElementById("checkoutStaffHeaderAvatar");
    if (checkoutStaffName) checkoutStaffName.textContent = user.name || user.username || "Staff";
    if (checkoutStaffBiz) checkoutStaffBiz.textContent = getActiveBusiness()?.name || "Town Mart";
    if (checkoutStaffAvatar) {
      const initial = (user.name || user.username || "S").trim().charAt(0).toUpperCase() || "S";
      checkoutStaffAvatar.textContent = initial;
    }
    const shell = document.querySelector(".app-frame, .admin-shell, .owner-shell");
    if (shell && !shell.querySelector(".team-credit")) {
      const credit = document.createElement("footer");
      credit.className = "team-credit";
      const logo = document.createElement("img");
      logo.src = "assets/sleepydevs-coding-cat-logo.png";
      logo.alt = "";
      const label = document.createElement("span");
      label.textContent = "© 2026 SleepyDevs";
      credit.append(logo, label);
      shell.appendChild(credit);
    }
    if (user.role === "Staff" || user.role === "Manager") {
      document
        .querySelectorAll('a[href="admin-panel.html"], a[href="history.html"]')
        .forEach(function (link) {
          link.hidden = true;
        });
      document
        .querySelectorAll('a[href="dashboard.html"]')
        .forEach(function (link) {
          link.href = "StaffDashboard.html";
        });
      document.querySelectorAll(".profile-link").forEach(function (link) {
        link.href = "StaffSettings.html";
        link.setAttribute("aria-label", "Open staff profile settings");
      });
    }
    const staffRequestLink = document.getElementById("productsStaffRequestNavLink");
    if (staffRequestLink) staffRequestLink.hidden = ["Admin", "Owner"].includes(user.role);
    const staffSettingsLink = document.getElementById("productsStaffSettingsNavLink");
    if (staffSettingsLink) staffSettingsLink.hidden = ["Admin", "Owner"].includes(user.role);
    let toast = "";
    try {
      toast = sessionStorage.getItem("inventoryRouteToast") || "";
      sessionStorage.removeItem("inventoryRouteToast");
    } catch (error) {
      /* ignore */
    }
    if (toast) notify(toast);
    try {
      toast = localStorage.getItem("inventorySwitchToast") || "";
      localStorage.removeItem("inventorySwitchToast");
    } catch (error) {
      /* ignore */
    }
    if (toast) notify(toast);
    if (!toast && memoryToast) toast = memoryToast;
    if (toast) { memoryToast = ""; persistTabFallback(); notify(toast); }
  }

  function makeId() {
    return window.crypto && window.crypto.randomUUID
      ? window.crypto.randomUUID()
      : "id-" +
          Date.now().toString(36) +
          "-" +
          Math.random().toString(36).slice(2);
  }

  function initials(name) {
    return (
      (name || "A")
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(function (part) {
          return part.charAt(0);
        })
        .join("")
        .toUpperCase() || "A"
    );
  }

  function setAvatar(node, profile) {
    if (!node) return;
    node.textContent = "";
    if (profile.photo) {
      const image = document.createElement("img");
      image.src = profile.photo;
      image.alt = "";
      node.appendChild(image);
    } else {
      node.textContent = initials(profile.name);
    }
  }

  function currentAccountProfile() {
    const user = getCurrentUser();
    if (!user) return Object.assign({}, defaultProfile, read(keys.profile, {}));
    const localProfile = readLocalAccountProfile(user);
    return {
      name: localProfile.name || user.name || defaultProfile.name,
      email: user.email || "",
      photo: Object.prototype.hasOwnProperty.call(localProfile, "photo")
        ? localProfile.photo
        : user.photo || "",
    };
  }

  function localAccountProfileKey(user) {
    const accountId = user && (user.uid || user.id || user.email || user.username);
    return accountId ? String(accountId).trim().toLowerCase() : "";
  }

  function readLocalAccountProfile(user) {
    const accountId = localAccountProfileKey(user);
    if (!accountId) return {};
    try {
      const profiles = JSON.parse(localStorage.getItem("townMartProfileOverrides") || "{}");
      return profiles && typeof profiles === "object" && profiles[accountId]
        ? profiles[accountId]
        : {};
    } catch (error) {
      return {};
    }
  }

  function saveLocalAccountProfile(user, profile) {
    const accountId = localAccountProfileKey(user);
    if (!accountId) throw new Error("Could not identify this account for local profile storage.");
    const profiles = JSON.parse(localStorage.getItem("townMartProfileOverrides") || "{}");
    profiles[accountId] = { name: profile.name, photo: profile.photo };
    localStorage.setItem("townMartProfileOverrides", JSON.stringify(profiles));
  }

  function updateSharedProfile() {
    const profile = currentAccountProfile();
    setAvatar(document.getElementById("headerAvatar"), profile);
    setAvatar(document.getElementById("historyHeaderAvatar"), profile);
    setAvatar(document.getElementById("panelSidebarAvatar"), profile);
    const name = document.getElementById("panelSidebarName");
    if (name) name.textContent = profile.name || defaultProfile.name;
    const headerName = document.getElementById("headerProfileName");
    const headerBusiness = document.getElementById("headerBusinessName");
    if (headerName) headerName.textContent = profile.name || defaultProfile.name;
    if (headerBusiness) headerBusiness.textContent = getActiveBusiness().name || "Town Mart";
  }

  function initDashboardInsights() {
    const chart = document.getElementById("dashboardSalesChart");
    const periodTabs = document.getElementById("dashboardSalesPeriodTabs");
    const hasSales = Boolean(chart && periodTabs);
    const hasExpiry = Boolean(document.getElementById("expiryPriorityCard"));
    if (!hasSales && !hasExpiry) return;
    const manilaDay = function (date) {
      return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(date));
    };
    const manilaHour = function (date) {
      return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Manila", hour: "2-digit", hour12: false }).format(new Date(date)));
    };
    let activeDashboardPeriod = periodTabs?.querySelector(".dashboard-period-btn.active")?.dataset.dashboardPeriod || "week";

    function renderSales() {
      if (!hasSales) return;
      const now = new Date();
      const todayKey = manilaDay(now);
      const startDate = new Date(todayKey + "T00:00:00");
      const endDate = new Date(todayKey + "T00:00:00");
      if (activeDashboardPeriod === "week") {
        startDate.setDate(startDate.getDate() - 6);
      } else if (activeDashboardPeriod === "month") {
        startDate.setDate(startDate.getDate() - 29);
      }
      const startKey = localDateString(startDate);
      const endKey = localDateString(endDate);
      const periodMeta = {
        day: { rangeLabel: "Today's sales", topHeading: "Top products · Day" },
        week: { rangeLabel: "Weekly sales (Last 7 days)", topHeading: "Top products · Weekly" },
        month: { rangeLabel: "Monthly sales (Last 30 days)", topHeading: "Top products · Monthly" },
      }[activeDashboardPeriod] || { rangeLabel: "Weekly sales (Last 7 days)", topHeading: "Top products · Weekly" };

      const rangeLabelEl = document.getElementById("dashboardSalesRangeLabel");
      if (rangeLabelEl) rangeLabelEl.textContent = periodMeta.rangeLabel;

      const allSales = read(keys.sales, []);
      const sales = allSales.filter(function (sale) {
        const ts = sale.timestamp || sale.date || sale.createdAt || sale.soldAt;
        if (!ts) return false;
        const parsed = new Date(ts);
        if (Number.isNaN(parsed.getTime())) return false;
        const day = manilaDay(parsed);
        return day >= startKey && day <= endKey;
      });
      const total = sales.reduce(function (sum, sale) {
        return sum + Number(sale.totalCents || Math.round(Number(sale.total || 0) * 100));
      }, 0);
      const totalEl = document.getElementById("dashboardSalesTotal");
      if (totalEl) totalEl.textContent = moneyCents(total);
      const ordersEl = document.getElementById("dashboardSalesOrders");
      if (ordersEl) ordersEl.textContent = sales.length + (sales.length === 1 ? " order" : " orders");

      const topProducts = new Map();
      sales.forEach(function (sale) {
        (sale.items || []).forEach(function (line) {
          const key = line.itemId || line.nameSnapshot || "Product";
          const current = topProducts.get(key) || { name: line.nameSnapshot || line.name || "Product", quantity: 0, sales: 0 };
          current.quantity += Number(line.qty || line.quantity || 0);
          current.sales += Number(line.subtotalCents || line.lineTotalCents || Math.round(Number(line.subtotal || 0) * 100));
          topProducts.set(key, current);
        });
      });
      const topList = document.getElementById("dashboardTopProducts");
      if (topList) {
        topList.replaceChildren();
        const heading = document.createElement("h3");
        heading.textContent = periodMeta.topHeading;
        topList.appendChild(heading);
        const ranking = Array.from(topProducts.values())
          .sort(function (a, b) { return b.quantity - a.quantity || b.sales - a.sales; })
          .slice(0, 5);
        ranking.forEach(function (product, index) {
          const row = document.createElement("div"); row.className = "dashboard-top-product";
          const rank = document.createElement("span"); rank.textContent = String(index + 1).padStart(2, "0");
          const name = document.createElement("strong"); name.textContent = product.name;
          const meta = document.createElement("small"); meta.textContent = product.quantity + " sold · " + moneyCents(product.sales);
          row.append(rank, name, meta); topList.appendChild(row);
        });
        if (!ranking.length) {
          const empty = document.createElement("p");
          empty.textContent = "No product sales recorded for this period yet.";
          topList.appendChild(empty);
        }
      }

      let bars = [];
      if (activeDashboardPeriod === "day") {
        const blocks = [
          { label: "12a–4a", min: 0, max: 3 },
          { label: "4a–8a", min: 4, max: 7 },
          { label: "8a–12p", min: 8, max: 11 },
          { label: "12p–4p", min: 12, max: 15 },
          { label: "4p–8p", min: 16, max: 19 },
          { label: "8p–12a", min: 20, max: 23 },
        ];
        bars = blocks.map(function (b) {
          const value = sales.filter(function (sale) {
            const h = manilaHour(sale.timestamp || sale.date || sale.createdAt || sale.soldAt);
            return h >= b.min && h <= b.max;
          }).reduce(function (sum, sale) {
            return sum + Number(sale.totalCents || Math.round(Number(sale.total || 0) * 100));
          }, 0);
          return { label: b.label, value };
        });
      } else if (activeDashboardPeriod === "week") {
        bars = Array.from({ length: 7 }, function (_, index) {
          const date = new Date(startDate); date.setDate(startDate.getDate() + index);
          const key = localDateString(date);
          const value = sales.filter(function (sale) {
            return manilaDay(sale.timestamp || sale.date || sale.createdAt || sale.soldAt) === key;
          }).reduce(function (sum, sale) {
            return sum + Number(sale.totalCents || Math.round(Number(sale.total || 0) * 100));
          }, 0);
          const weekday = new Intl.DateTimeFormat("en", { weekday: "short" }).format(date);
          const dateLabel = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date);
          return { label: weekday, sublabel: dateLabel, fullLabel: weekday + ", " + dateLabel, value };
        });
      } else {
        // Monthly: 6 clean 5-day buckets covering the last 30 days
        bars = Array.from({ length: 6 }, function (_, idx) {
          const bStart = new Date(startDate); bStart.setDate(startDate.getDate() + idx * 5);
          const bEnd = new Date(bStart); bEnd.setDate(bStart.getDate() + 4);
          const sKey = localDateString(bStart);
          const eKey = localDateString(bEnd);
          const value = sales.filter(function (sale) {
            const d = manilaDay(sale.timestamp || sale.date || sale.createdAt || sale.soldAt);
            return d >= sKey && d <= eKey;
          }).reduce(function (sum, sale) {
            return sum + Number(sale.totalCents || Math.round(Number(sale.total || 0) * 100));
          }, 0);
          return { label: new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(bStart), value };
        });
      }

      const max = Math.max(1, ...bars.map(function (bar) { return bar.value; }));
      chart.replaceChildren();
      bars.forEach(function (entry) {
        const item = document.createElement("div"); item.className = "dashboard-sales-bar-item";
        const bar = document.createElement("span"); bar.className = "dashboard-sales-bar";
        bar.style.height = entry.value > 0 ? Math.max(12, (entry.value / max) * 100) + "%" : "4%";
        bar.title = (entry.fullLabel || entry.label) + " · " + moneyCents(entry.value);
        const label = document.createElement("small");
        if (entry.sublabel) {
          label.className = "bar-label-stacked";
          const w = document.createElement("b"); w.textContent = entry.label;
          const d = document.createElement("span"); d.textContent = entry.sublabel;
          label.append(w, d);
        } else {
          label.textContent = entry.label;
        }
        item.append(bar, label); chart.appendChild(item);
      });
    }
    function renderRequests() {
      const pending = read("townMartRequests", []).filter(function (request) { return request.status === "pending"; });
      const count = document.getElementById("dashboardRequestCount");
      const summary = document.getElementById("dashboardRequestSummary");
      if (count) count.textContent = String(pending.length);
      if (summary) summary.textContent = pending.length ? pending[0].name + " · " + (pending[0].type || "Report") + (pending.length > 1 ? " · +" + (pending.length - 1) + " more" : "") : "No pending reports";
      const requestCard = document.getElementById("dashboardRequestCard");
      if (requestCard && !["Admin", "Owner"].includes(getCurrentUser()?.role)) requestCard.hidden = true;
    }
    function expiryRows() {
      return read(keys.inventory, []).flatMap(function (product) {
        return currentStockBatches(product).filter(function (batch) {
          return Number(batch.quantity || 0) > 0 && batch.expiryDate && Number.isFinite(daysUntilDate(batch.expiryDate)) && daysUntilDate(batch.expiryDate) <= 14;
        }).map(function (batch) { return { product, batch, days: daysUntilDate(batch.expiryDate) }; });
      }).sort(function (a, b) { return a.days - b.days; });
    }
    function renderExpiry() {
      const allProducts = read(keys.inventory, []);
      const savedThreshold = Number(read(keys.preferences, {}).lowStockThreshold ?? 5);
      const rows = expiryRows();
      const runningOutItems = allProducts.filter(function (product) {
        const qty = Number(product.quantity || 0);
        const limit = Number(product.lowStockThreshold ?? savedThreshold);
        return qty > 0 && qty <= limit;
      });
      const outOfStockItems = allProducts.filter(function (product) {
        return Number(product.quantity || 0) < 1;
      });

      const ackKey = "townMartStockWatchAck_" + activeBusinessId();
      function loadAck() {
        try { return JSON.parse(localStorage.getItem(ackKey) || "{}"); } catch { return {}; }
      }
      function saveAck(data) {
        try { localStorage.setItem(ackKey, JSON.stringify(data)); } catch { /* ignore */ }
      }
      const ack = loadAck();
      const expirySig = rows.map(function (r) { return r.product.id + ":" + r.batch.expiryDate; }).sort().join("|");
      const runningOutSig = runningOutItems.map(function (p) { return p.id; }).sort().join("|");
      const outSig = outOfStockItems.map(function (p) { return p.id; }).sort().join("|");

      const card = document.getElementById("expiryPriorityCard");
      const title = document.getElementById("expiryPriorityTitle");
      const summary = document.getElementById("expiryPrioritySummary");
      const expiryCountEl = document.getElementById("expiryAlertCount");
      if (expiryCountEl) {
        expiryCountEl.textContent = String(rows.length);
        expiryCountEl.classList.remove("is-dismissed");
      }
      if (card && title && summary) {
        const top = rows[0];
        const level = !top ? "clear" : top.days < 0 ? "expired" : top.days <= 3 ? "urgent" : top.days <= 7 ? "soon" : top.days <= 14 ? "watch" : "upcoming";
        card.dataset.priority = level;
        title.textContent = "Nearing Expiry";
        summary.textContent = !top
          ? "All stock in date"
          : top.product.name + " · " + (top.days < 0 ? Math.abs(top.days) + "d overdue" : top.days === 0 ? "due today" : top.days + "d left");
        card.onclick = function () {
          const dialog = document.createElement("dialog"); dialog.className = "app-dialog expiry-priority-dialog";
          const heading = document.createElement("h2"); heading.textContent = "Products Nearing Expiry (" + rows.length + ")";
          const intro = document.createElement("p"); intro.className = "owner-hint"; intro.textContent = "Ordered from expired to furthest expiry date within 14 days. Items remain listed until resolved.";
          const list = document.createElement("div"); list.className = "expiry-priority-list";
          const canRemoveExpired = ["Admin", "Owner", "Staff"].includes(getCurrentUser()?.role) || can(getCurrentUser()?.role, "stock.add");
          rows.forEach(function (row) {
            const item = document.createElement("article"); item.className = "expiry-priority-row"; item.dataset.priority = row.days < 0 ? "expired" : row.days <= 3 ? "urgent" : row.days <= 7 ? "soon" : row.days <= 14 ? "watch" : "upcoming";
            const name = document.createElement("strong"); name.textContent = row.product.name;
            const meta = document.createElement("span"); meta.textContent = row.days < 0 ? "Expired " + Math.abs(row.days) + " day(s) ago" : row.days === 0 ? "Expires today" : "Expires in " + row.days + " day(s)";
            const qty = document.createElement("small"); qty.textContent = row.batch.quantity + " units · " + row.batch.expiryDate;
            item.append(name, meta, qty);
            if (canRemoveExpired) {
              const isExpired = row.days < 0;
              const removeBtn = document.createElement("button");
              removeBtn.type = "button";
              removeBtn.className = "button button-danger button-xs remove-expired-batch-btn";
              removeBtn.textContent = isExpired ? "Remove Expired" : "Remove Batch";
              removeBtn.addEventListener("click", async function () {
                if (removeBtn.disabled) return;
                const confirmFn = typeof showConfirmModal === "function" ? showConfirmModal : (typeof showTownMartConfirm === "function" ? showTownMartConfirm : null);
                const ok = confirmFn
                  ? await confirmFn({
                      eyebrow: isExpired ? "REMOVE EXPIRED STOCK" : "REMOVE EXPIRING BATCH",
                      title: isExpired ? "Remove expired batch?" : "Remove expiring batch?",
                      message: "Remove " + row.batch.quantity + " unit(s) of " + row.product.name + " (" + (isExpired ? "expired " : "expiring ") + row.batch.expiryDate + ")? The product will remain in inventory with updated stock and no expiry if no stock remains.",
                      confirmLabel: isExpired ? "Remove Expired" : "Remove Batch",
                      danger: true,
                    })
                  : window.confirm("Remove " + row.batch.quantity + " unit(s) of " + row.product.name + "?");
                if (!ok) return;
                removeBtn.disabled = true;
                removeBtn.textContent = "Removing...";
                const res = await removeExpiredStockBatch(row.product.id, row.batch.id || "", { allowExpiring: true });
                if (!res.ok) {
                  removeBtn.disabled = false;
                  removeBtn.textContent = isExpired ? "Remove Expired" : "Remove Batch";
                  notify(res.error || "Could not remove stock batch.");
                  return;
                }
                item.remove();
                const remaining = list.querySelectorAll(".expiry-priority-row").length;
                heading.textContent = "Products Nearing Expiry (" + remaining + ")";
                if (remaining === 0) {
                  const note = document.createElement("p");
                  note.textContent = "No active batches are expiring in the next 14 days.";
                  list.appendChild(note);
                }
                notify("Removed " + res.removedQuantity + " unit(s) from " + row.product.name + ".");
              });
              item.appendChild(removeBtn);
            }
            list.appendChild(item);
          });
          if (!rows.length) { const note = document.createElement("p"); note.textContent = "No active batches are expiring in the next 14 days."; list.appendChild(note); }
          const close = document.createElement("button"); close.className = "button button-primary"; close.type = "button"; close.textContent = "Close"; close.addEventListener("click", function () { dialog.close(); });
          dialog.append(heading, intro, list, close); document.body.appendChild(dialog); dialog.addEventListener("close", function () { dialog.remove(); }); dialog.showModal();
        };
      }

      const runningOutCard = document.getElementById("runningOutAlertCard");
      const runningOutCountEl = document.getElementById("runningOutAlertCount");
      const runningOutSummaryEl = document.getElementById("runningOutSummary");
      if (runningOutCountEl) {
        runningOutCountEl.textContent = String(runningOutItems.length);
        runningOutCountEl.classList.remove("is-dismissed");
      }
      if (runningOutSummaryEl) {
        runningOutSummaryEl.textContent = runningOutItems.length
          ? runningOutItems[0].name + " (" + runningOutItems[0].quantity + " left)"
          : "No low-stock items";
      }
      if (runningOutCard) {
        runningOutCard.dataset.priority = runningOutItems.length ? "soon" : "clear";
        runningOutCard.onclick = function () {
          const dialog = document.createElement("dialog"); dialog.className = "app-dialog expiry-priority-dialog";
          const heading = document.createElement("h2"); heading.textContent = "Running Out Products (" + runningOutItems.length + ")";
          const intro = document.createElement("p"); intro.className = "owner-hint"; intro.textContent = "Products at or below their low stock reminder level. Items stay listed until restocked.";
          const list = document.createElement("div"); list.className = "expiry-priority-list";
          runningOutItems.forEach(function (product) {
            const item = document.createElement("article"); item.className = "expiry-priority-row"; item.dataset.priority = "soon";
            const name = document.createElement("strong"); name.textContent = product.name;
            const meta = document.createElement("span"); meta.textContent = product.category || "Uncategorized";
            const qty = document.createElement("small"); qty.textContent = product.quantity + " left (reminder ≤ " + Number(product.lowStockThreshold ?? savedThreshold) + ")";
            item.append(name, meta, qty); list.appendChild(item);
          });
          if (!runningOutItems.length) { const note = document.createElement("p"); note.textContent = "No products are running low right now."; list.appendChild(note); }
          const close = document.createElement("button"); close.className = "button button-primary"; close.type = "button"; close.textContent = "Close"; close.addEventListener("click", function () { dialog.close(); });
          dialog.append(heading, intro, list, close); document.body.appendChild(dialog); dialog.addEventListener("close", function () { dialog.remove(); }); dialog.showModal();
        };
      }

      const outCard = document.getElementById("outOfStockAlertCard");
      const outCountEl = document.getElementById("outOfStockAlertCount");
      const outSummaryEl = document.getElementById("outOfStockSummary");
      if (outCountEl) {
        outCountEl.textContent = String(outOfStockItems.length);
        outCountEl.classList.remove("is-dismissed");
      }
      if (outSummaryEl) {
        outSummaryEl.textContent = outOfStockItems.length
          ? outOfStockItems[0].name + (outOfStockItems.length > 1 ? " +" + (outOfStockItems.length - 1) + " more" : "")
          : "All items in stock";
      }
      if (outCard) {
        outCard.dataset.priority = outOfStockItems.length ? "expired" : "clear";
        outCard.onclick = function () {
          const dialog = document.createElement("dialog"); dialog.className = "app-dialog expiry-priority-dialog";
          const heading = document.createElement("h2"); heading.textContent = "Out of Stock Products (" + outOfStockItems.length + ")";
          const intro = document.createElement("p"); intro.className = "owner-hint"; intro.textContent = "Products with zero remaining units. Items stay listed until restocked.";
          const list = document.createElement("div"); list.className = "expiry-priority-list";
          outOfStockItems.forEach(function (product) {
            const item = document.createElement("article"); item.className = "expiry-priority-row"; item.dataset.priority = "expired";
            const name = document.createElement("strong"); name.textContent = product.name;
            const meta = document.createElement("span"); meta.textContent = product.category || "Uncategorized";
            const qty = document.createElement("small"); qty.textContent = "OUT OF STOCK (0 units)";
            item.append(name, meta, qty); list.appendChild(item);
          });
          if (!outOfStockItems.length) { const note = document.createElement("p"); note.textContent = "Every tracked product currently has stock."; list.appendChild(note); }
          const close = document.createElement("button"); close.className = "button button-primary"; close.type = "button"; close.textContent = "Close"; close.addEventListener("click", function () { dialog.close(); });
          dialog.append(heading, intro, list, close); document.body.appendChild(dialog); dialog.addEventListener("close", function () { dialog.remove(); }); dialog.showModal();
        };
      }
    }
    if (hasSales) {
      periodTabs.querySelectorAll(".dashboard-period-btn").forEach(function (btn) {
        btn.addEventListener("click", function () {
          activeDashboardPeriod = btn.dataset.dashboardPeriod || "week";
          periodTabs.querySelectorAll(".dashboard-period-btn").forEach(function (other) {
            const isAct = other === btn;
            other.classList.toggle("active", isAct);
            other.setAttribute("aria-pressed", String(isAct));
          });
          renderSales();
        });
      });
      ["dashboardPerformanceTrigger", "dashboardSalesSummaryTrigger"].forEach(function (triggerId) {
        const el = document.getElementById(triggerId);
        if (el) {
          el.style.cursor = "pointer";
          el.addEventListener("click", function () { location.href = "admin-panel.html#reportsView"; });
        }
      });
    }
    window.addEventListener("townmart:business-data-updated", function () { renderSales(); renderRequests(); renderExpiry(); });
    window.addEventListener("townmart:products-updated", renderExpiry);
    if (hasSales && typeof window.subscribeRequestsFromFirestore === "function") {
      window.subscribeRequestsFromFirestore(activeBusinessId(), function (requests) {
        const business = getState().businesses[activeBusinessId()];
        if (business) { business.requests = requests; persistState(); }
        renderRequests();
      }, function (error) { console.warn("Dashboard requests could not be refreshed:", error); });
    }
    renderSales(); renderRequests(); renderExpiry();
  }

  function sortDashboardProducts(list, savedThreshold) {
    const fallbackThreshold = Number.isFinite(Number(savedThreshold)) ? Number(savedThreshold) : 5;
    const preferLowQtyFirst = isMenuBusiness();
    const scored = list.map(function (item) {
      const qty = Math.max(0, Number(item.quantity || 0));
      const isOut = qty < 1;
      const limit = Number(item.lowStockThreshold ?? fallbackThreshold);
      const isLow = !isOut && qty <= limit;
      let fillRatio = 1;
      if (!isOut && item.isPowderProduct && Number(item.unitAmount || 0) > 0) {
        const p = getPowderStats(item, false);
        fillRatio = p.unitAmount > 0 ? p.openRemaining / p.unitAmount : 1;
      } else if (!isOut && item.isEggProduct) {
        const e = getEggCounts(item);
        const maxEggs = qty * e.perTray;
        fillRatio = maxEggs > 0 ? e.totalEggs / maxEggs : 1;
      }
      let minExpiryDays = Infinity;
      if (!isOut) {
        const batches = currentStockBatches(item);
        for (let i = 0; i < batches.length; i += 1) {
          const b = batches[i];
          if (Number(b.quantity || 0) > 0 && b.expiryDate) {
            const d = daysUntilDate(b.expiryDate);
            if (Number.isFinite(d) && d < minExpiryDays) minExpiryDays = d;
          }
        }
      }
      const isExpired = !isOut && minExpiryDays < 0;
      const isNearExpiry = !isOut && !isExpired && minExpiryDays <= 14;
      let tier = 6;
      if (isExpired && isLow) tier = 0;
      else if (isExpired) tier = 1;
      else if (isOut) tier = 2;
      else if (isLow && isNearExpiry) tier = 3;
      else if (isLow) tier = 4;
      else if (isNearExpiry) tier = 5;
      return {
        item: item,
        tier: tier,
        qty: qty,
        fillRatio: fillRatio,
        minExpiryDays: minExpiryDays,
        name: String(item.name || ""),
      };
    });
    scored.sort(function (a, b) {
      if (a.tier !== b.tier) return a.tier - b.tier;
      if (a.tier === 0 || a.tier === 1 || a.tier === 3 || a.tier === 5) {
        if (a.minExpiryDays !== b.minExpiryDays) return a.minExpiryDays - b.minExpiryDays;
        if (a.qty !== b.qty) return a.qty - b.qty;
        if (a.fillRatio !== b.fillRatio) return a.fillRatio - b.fillRatio;
        return a.name.localeCompare(b.name);
      }
      if (a.tier === 2) {
        return a.name.localeCompare(b.name);
      }
      if (a.tier === 4) {
        if (a.qty !== b.qty) return a.qty - b.qty;
        if (a.fillRatio !== b.fillRatio) return a.fillRatio - b.fillRatio;
        return a.name.localeCompare(b.name);
      }
      if (preferLowQtyFirst) {
        if (a.qty !== b.qty) return a.qty - b.qty;
        if (a.fillRatio !== b.fillRatio) return a.fillRatio - b.fillRatio;
        return a.name.localeCompare(b.name);
      }
      if (b.qty !== a.qty) return b.qty - a.qty;
      return a.name.localeCompare(b.name);
    });
    return scored.map(function (entry) { return entry.item; });
  }

  function initInventory() {
    const grid = document.getElementById("inventoryGrid");
    if (!grid) return;
    let products = read(keys.inventory, []);
    let selected = new Set();
    let selectMode = false;
    let moveToProductsItemId = "";
    let movingToProducts = false;
    let stockProductId = "";
    let addingStock = false;
    const empty = document.getElementById("emptyInventory");
    const count = document.getElementById("productCountBadge");
    const search = document.getElementById("inventorySearchInput");
    const categoryShortcuts = document.getElementById("dashboardCategoryShortcuts");
    const paginationBar = document.getElementById("inventoryPagination");
    let selectedCategoryFilter = "";
    let currentPage = 1;
    const PAGE_SIZE = 9;
    const selectButton = document.getElementById("multiSelectButton");
    const deductButton = document.getElementById("deductStockSelectedButton");
    const selectedDeductCount = document.getElementById("selectedDeductCount");
    const deductDialog = document.getElementById("inventoryDeductStockDialog");
    const deductForm = document.getElementById("inventoryDeductStockForm");
    const removeButton = document.getElementById("removeProductButton");
    const selectedCount = document.getElementById("selectedProductCount");
    const removeDialog = document.getElementById("removeConfirmDialog");
    const moveToProductsDialog = document.getElementById("moveToProductsDialog");
    const moveToProductsForm = document.getElementById("moveToProductsForm");
    const inventoryAddStockDialog = document.getElementById("inventoryAddStockDialog");
    const inventoryAddStockForm = document.getElementById("inventoryAddStockForm");
    function updateSelectionControls() {
      selectedCount.textContent = String(selected.size);
      removeButton.disabled = selected.size === 0;
      if (selectedDeductCount) selectedDeductCount.textContent = String(selected.size);
      if (deductButton) deductButton.disabled = selected.size === 0;
    }

    function render() {
      products = read(keys.inventory, []);
      count.textContent = String(products.length);
      renderCategoryShortcuts(categoryShortcuts, selectedCategoryFilter, function (cat) {
        selectedCategoryFilter = cat;
        currentPage = 1;
        render();
      }, products, { allowAddCategory: true });
      const query = (search.value || "").trim().toLowerCase();
      const selectedCategory = selectedCategoryFilter;
      const savedLowStockThreshold = Number(read(keys.preferences, {}).lowStockThreshold ?? 5);
      const matchesProductQuery = function (item, q) {
        if (!q) return true;
        const name = String(item.name || "").toLowerCase();
        const cat = String(item.category || "").toLowerCase();
        const code = String(item.code || "").toLowerCase();
        if (q.length === 1) {
          return name.includes(q);
        }
        return name.includes(q) || cat.includes(q) || code.includes(q);
      };
      const visible = sortDashboardProducts(products.filter(function (item) {
        return (
          matchesProductQuery(item, query) &&
          (!selectedCategory || item.category === selectedCategory)
        );
      }), savedLowStockThreshold);
      if (query) {
        visible.sort(function (a, b) {
          const an = String(a.name || "").toLowerCase();
          const bn = String(b.name || "").toLowerCase();
          const aStart = an.startsWith(query) ? 0 : an.split(/\s+/).some(function (w) { return w.startsWith(query); }) ? 1 : 2;
          const bStart = bn.startsWith(query) ? 0 : bn.split(/\s+/).some(function (w) { return w.startsWith(query); }) ? 1 : 2;
          return aStart - bStart || an.localeCompare(bn);
        });
      }
      const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
      if (currentPage > totalPages) currentPage = totalPages;
      const pagedVisible = visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
      empty.hidden = products.length > 0;
      grid.replaceChildren();
      grid.hidden = visible.length === 0;
      if (products.length > 0 && visible.length === 0) {
        empty.hidden = false;
        empty.querySelector("h2").textContent = "No matching products";
        empty.querySelector("p").textContent =
          "Try another search or category.";
        empty.querySelector(".empty-shelf").hidden = true;
        empty.querySelector("#emptyAddProductButton").hidden = true;
      } else if (products.length === 0) {
        empty.querySelector("h2").textContent = "No products yet";
        empty.querySelector("p").textContent =
          "Products will appear here after you add them to your inventory.";
        empty.querySelector(".empty-shelf").hidden = false;
        empty.querySelector("#emptyAddProductButton").hidden = false;
      }

      pagedVisible.forEach(function (product) {
        const card = document.createElement("article");
        card.className =
          "product-card" +
          (selected.has(product.id) ? " selected" : "") +
          (product.hasDefect ? " is-defective" : "");
        card.dataset.productId = product.id;
        const top = document.createElement("div");
        top.className = "product-card-top";
        const code = document.createElement("span");
        code.className = "product-code";
        code.textContent =
          product.code ||
          "TM-" + String(products.indexOf(product) + 1).padStart(3, "0");
        const checkLabel = document.createElement("label");
        checkLabel.className = "product-select-label";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.className = "product-select-input";
        checkbox.id = "productSelect_" + product.id;
        checkbox.checked = selected.has(product.id);
        checkbox.setAttribute("aria-label", "Select " + product.name);
        checkbox.addEventListener("change", function () {
          if (checkbox.checked) selected.add(product.id);
          else selected.delete(product.id);
          card.classList.toggle("selected", checkbox.checked);
          updateSelectionControls();
        });
        checkLabel.appendChild(checkbox);
        checkLabel.appendChild(document.createTextNode("Select"));
        const imageFrame = document.createElement("div");
        imageFrame.className = "product-photo";
        if (product.photo) {
          const image = document.createElement("img");
          image.src = product.photo;
          image.alt = product.name;
          imageFrame.appendChild(image);
        } else {
          imageFrame.textContent = "▱";
          imageFrame.setAttribute("aria-label", "No product photo");
        }
        const name = document.createElement("h2");
        name.className = "product-name";
        name.textContent = product.name;
        const detail = document.createElement("div");
        detail.className = "product-detail";
        const categoryText = document.createElement("span");
        categoryText.textContent = product.category + " · " + product.store;
        const productsQuantity = checkoutAvailableQuantity(product);
        const inventoryQuantity = Math.max(0, Number(product.quantity || 0) - productsQuantity);
        const allocationBadge = document.createElement("span");
        allocationBadge.className = "product-allocation-badge";
        allocationBadge.setAttribute(
          "aria-label",
          productsQuantity + " units in On Display; " + inventoryQuantity + " units in Inventory",
        );
        [["On Display", productsQuantity], ["Inventory", inventoryQuantity]].forEach(function (entry) {
          const line = document.createElement("span");
          line.className = "product-allocation-line";
          const label = document.createElement("span");
          label.textContent = entry[0];
          const count = document.createElement("strong");
          count.textContent = String(entry[1]);
          line.append(label, count);
          allocationBadge.appendChild(line);
        });
        top.append(code, checkLabel);
        const allocation = document.createElement("div");
        allocation.className = "stock-allocation";
        [["Total stock", Number(product.quantity || 0), "total"]].forEach(function (entry) {
          const row = document.createElement("div");
          row.className = "stock-allocation-row " + entry[2];
          const label = document.createElement("span");
          label.textContent = entry[0];
          const amount = document.createElement("strong");
          amount.textContent = String(entry[1]);
          row.append(label, amount);
          allocation.appendChild(row);
        });
        detail.append(categoryText, allocationBadge, allocation, stockTrackingElement(product));
        if (product.hasDefect) {
          const defectBadge = document.createElement("span");
          defectBadge.className = "product-defect-badge";
          defectBadge.textContent = product.defectDescription
            ? "⚠ Defective: " + product.defectDescription
            : "⚠ Defective";
          defectBadge.title = product.defectDescription || "Marked as broken/defective";
          detail.appendChild(defectBadge);
        }
        const price = document.createElement("p");
        price.className = "product-price";
        price.textContent = moneyCents(
          Number.isInteger(product.priceCents)
            ? product.priceCents
            : Math.round(Number(product.price || 0) * 100),
        );
        const stockSummary = document.createElement("span");
        const totalStock = Number(product.quantity || 0);
        const noStock = totalStock < 1;
        stockSummary.className = "product-stock-summary" + (noStock ? " is-no-stock-hidden" : "");
        stockSummary.textContent = noStock ? "OUT OF STOCK" : totalStock + " in stock";
        const stockBadges = document.createElement("div");
        stockBadges.className = "product-stock-badges" + (noStock ? " is-no-stock-hidden" : "");
        stockBadges.appendChild(stockSummary);
        if (!isMenuBusiness()) {
          const displaySummary = document.createElement("span");
          displaySummary.className = "product-display-summary" + (productsQuantity < 1 ? " is-zero-display" : "");
          displaySummary.textContent = productsQuantity + " on display";
          displaySummary.title = productsQuantity + " on display · " + inventoryQuantity + " in inventory";
          stockBadges.appendChild(displaySummary);
        }
        card.classList.toggle("out-of-stock", noStock);
        const colCode = document.createElement("div");
        colCode.className = "inv-col-code";
        colCode.appendChild(top);

        const colProduct = document.createElement("div");
        colProduct.className = "inv-col-product";
        colProduct.appendChild(name);
        const catSub = document.createElement("span");
        catSub.className = "inv-col-cat";
        catSub.textContent = product.category + (product.subCategory ? " · " + product.subCategory : "");
        colProduct.appendChild(catSub);
        const metaBadges = document.createElement("div");
        metaBadges.className = "inv-col-badges";
        const setAsideText = buildSetAsideBadgeText(product);
        if (setAsideText) {
          const asideBadge = document.createElement("span");
          asideBadge.className = "product-set-aside-badge";
          asideBadge.textContent = "📦 " + setAsideText;
          metaBadges.appendChild(asideBadge);
        }
        if (product.hasDefect) {
          const cardDefect = document.createElement("span");
          cardDefect.className = "product-defect-badge";
          const defectHeader = [product.defectType || "Defective", product.defectAction ? "(" + product.defectAction + ")" : ""].filter(Boolean).join(" ");
          cardDefect.textContent = product.defectDescription
            ? "⚠ " + defectHeader + ": " + product.defectDescription
            : "⚠ " + defectHeader;
          cardDefect.title = product.defectDescription || defectHeader;
          metaBadges.appendChild(cardDefect);
        }
        if (metaBadges.childElementCount > 0) colProduct.appendChild(metaBadges);

        const colStock = document.createElement("div");
        colStock.className = "inv-col-stock";
        if (noStock) {
          const outPill = document.createElement("span");
          outPill.className = "inv-out-pill";
          outPill.textContent = "OUT OF STOCK";
          colStock.appendChild(outPill);
        } else {
          colStock.appendChild(stockBadges);
        }
        const cleanExpiryText = String(expiryLabel(product) || "").replace(/\s*\(no stock\)/i, "").trim();
        if (cleanExpiryText) {
          const expSpan = document.createElement("span");
          expSpan.className = "inv-expiry-meta";
          expSpan.textContent = cleanExpiryText;
          colStock.appendChild(expSpan);
        }

        const colPrice = document.createElement("div");
        colPrice.className = "inv-col-price";
        const numericPriceCents = Number.isInteger(product.priceCents)
          ? product.priceCents
          : Math.round(Number(product.price || 0) * 100);
        if (isMenuBusiness() && numericPriceCents <= 0) {
          price.textContent = "—";
          price.classList.add("is-muted-price");
        }
        colPrice.appendChild(price);

        const colActions = document.createElement("div");
        colActions.className = "inv-col-actions";

        card.append(colCode, colProduct, colStock, colPrice, colActions);
        card.setAttribute("tabindex", "0");
        card.setAttribute("role", "button");
        card.setAttribute("aria-label", selectMode
          ? (selected.has(product.id) ? "Deselect " : "Select ") + product.name
          : product.name + ", " + stockSummary.textContent + (!isMenuBusiness() && !noStock ? ", " + productsQuantity + " on display" : "") + ". Open product details.");
        const openProductDetails = function (event) {
          if (selectMode) {
            if (event.target.closest("label, input")) return;
            checkbox.checked = !checkbox.checked;
            if (checkbox.checked) selected.add(product.id);
            else selected.delete(product.id);
            card.classList.toggle("selected", checkbox.checked);
            card.setAttribute("aria-label", (checkbox.checked ? "Deselect " : "Select ") + product.name);
            updateSelectionControls();
            return;
          }
          if (event.target.closest("button, label, input, select")) return;
          const canRemoveExpired = ["Admin", "Owner", "Staff"].includes(getCurrentUser()?.role) || can(getCurrentUser()?.role, "stock.add");
          const dialog = document.createElement("dialog"); dialog.className = "app-dialog product-detail-dialog";
          const renderDetailDialog = function (currentProduct) {
            dialog.innerHTML = "";
            const heading = document.createElement("div"); heading.className = "product-detail-dialog-heading";
            const title = document.createElement("h2"); title.textContent = currentProduct.name;
            const close = document.createElement("button"); close.className = "dialog-close"; close.type = "button"; close.setAttribute("aria-label", "Close product details"); close.textContent = "×"; close.addEventListener("click", function () { dialog.close(); });
            heading.append(title, close);
            const photo = imageFrame.cloneNode(true); photo.classList.add("product-detail-large-photo");
            const priceDetail = document.createElement("p"); priceDetail.className = "product-price";
            const basePriceText = moneyCents(Number.isInteger(currentProduct.priceCents) ? currentProduct.priceCents : Math.round(Number(currentProduct.price || 0) * 100));
            priceDetail.textContent = currentProduct.isEggProduct
              ? (basePriceText + "/tray · " + moneyCents(getEggPriceCents(currentProduct)) + "/egg")
              : basePriceText;
            const curTotal = Number(currentProduct.quantity || 0);
            const curDisplay = checkoutAvailableQuantity(currentProduct);
            const curInv = Math.max(0, curTotal - curDisplay);
            const stock = document.createElement("p"); stock.className = "product-detail-stock"; stock.textContent = curTotal < 1 ? "OUT OF STOCK" : curTotal + " in stock";
            const information = document.createElement("div"); information.className = "product-detail";
            const cat = document.createElement("span"); cat.textContent = currentProduct.category;
            const alloc = document.createElement("div"); alloc.className = "product-allocation-badge";
            const onDispLine = document.createElement("span"); onDispLine.className = "product-allocation-line"; onDispLine.innerHTML = "On Display <strong>" + curDisplay + "</strong>";
            const invLine = document.createElement("span"); invLine.className = "product-allocation-line"; invLine.innerHTML = "Inventory <strong>" + curInv + "</strong>";
            alloc.append(onDispLine, invLine);
            const totalRow = document.createElement("div"); totalRow.className = "stock-allocation-row"; totalRow.innerHTML = "<span>Total stock</span><strong>" + curTotal + "</strong>";
            const tracking = stockTrackingElement(currentProduct, {
              allowRemoveExpired: canRemoveExpired,
              onUpdated: function (updatedItem) {
                renderDetailDialog(updatedItem);
                render();
              },
            });
            information.append(cat, alloc, totalRow);
            const detailSpecial = buildSpecialStockBadgeText(currentProduct, false);
            if (detailSpecial) {
              const specialRow = document.createElement("div");
              specialRow.className = "product-special-detail-box";
              if (currentProduct.isEggProduct) {
                const e = getEggCounts(currentProduct);
                specialRow.innerHTML = "<strong>🥚 Egg Tracking</strong><p>" + e.totalEggs + " total eggs (" + e.trays + " trays · " + e.perTray + " eggs/tray) · " + e.displayEggs + " eggs On Display</p>";
              } else if (currentProduct.isPowderProduct) {
                const p = getPowderStats(currentProduct, false);
                specialRow.innerHTML = "<strong>⚖ Coffee / Powder Scale</strong><p>" + formatDecimal(p.unitAmount) + " " + p.unit + " per stock · " + formatDecimal(p.openRemaining) + " " + p.unit + " left in open stock · −" + formatDecimal(p.serving) + " " + p.unit + " per checkout</p>";
              }
              information.appendChild(specialRow);
            }
            const detailAside = buildSetAsideBadgeText(currentProduct);
            if (detailAside) {
              const asideRow = document.createElement("div");
              asideRow.className = "product-aside-detail-box";
              asideRow.innerHTML = "<strong>📦 Set Aside</strong><p>" + detailAside + "</p>";
              information.appendChild(asideRow);
            }
            if (currentProduct.hasDefect) {
              const defectBox = document.createElement("div");
              defectBox.className = "product-defect-detail-box";
              const defectTitle = document.createElement("strong");
              defectTitle.textContent = "⚠ " + [currentProduct.defectType || "Broken / Defective", currentProduct.defectAction ? "· " + currentProduct.defectAction : ""].filter(Boolean).join(" ");
              const defectText = document.createElement("p");
              const recNote = currentProduct.defectRecommendedAction ? ("Recommended: " + currentProduct.defectRecommendedAction + ". ") : "";
              defectText.textContent = recNote + (currentProduct.defectDescription || "Marked as broken or defective.");
              defectBox.append(defectTitle, defectText);
              if (canRemoveExpired) {
                const clearDefectBtn = document.createElement("button");
                clearDefectBtn.type = "button";
                clearDefectBtn.className = "button button-soft button-xs detail-clear-defect-btn";
                clearDefectBtn.textContent = "Clear defect status";
                clearDefectBtn.addEventListener("click", async function () {
                  clearDefectBtn.disabled = true;
                  const res = await editItem(currentProduct.id, {
                    name: currentProduct.name,
                    price: currentProduct.price,
                    hasDefect: false,
                    defectType: "",
                    defectAction: "",
                    defectRecommendedAction: "",
                    defectDescription: "",
                    setAsideQuantity: 0,
                    setAsideEggs: 0,
                    setAsideAmount: 0,
                  });
                  if (!res.ok) {
                    notify(res.error || "Could not clear defect status.");
                    clearDefectBtn.disabled = false;
                    return;
                  }
                  renderDetailDialog(res.item || currentProduct);
                  render();
                  window.dispatchEvent(new Event("townmart:products-updated"));
                  notify("Defect status cleared for " + currentProduct.name + ".");
                });
                defectBox.appendChild(clearDefectBtn);
              }
              information.appendChild(defectBox);
            }
            information.appendChild(tracking);
            if (canRemoveExpired && (curTotal > 0 || (currentProduct.isEggProduct && getEggCounts(currentProduct).totalEggs > 0))) {
              const actionPanel = document.createElement("div");
              actionPanel.className = "detail-quick-action-panel";
              const panelTitle = document.createElement("strong");
              panelTitle.textContent = "Remove / Defect Action";
              const row1 = document.createElement("div");
              row1.className = "detail-action-grid";
              const dmgSel = document.createElement("select");
              dmgSel.innerHTML = '<option value="">Damage type (optional)</option><option value="Broken">Broken</option><option value="Expired">Expired</option><option value="Defective">Defective</option><option value="Scratched">Scratched</option><option value="Missing parts">Missing parts</option><option value="Packaging damage">Packaging damage</option><option value="Water damage">Water damage</option>';
              const actSel = document.createElement("select");
              actSel.innerHTML = '<option value="Dispose">Dispose</option><option value="Set Aside">Set Aside</option><option value="Return">Return</option><option value="Repair">Repair</option><option value="Discount">Discount</option><option value="Repackage">Repackage</option><option value="Inspect">Inspect</option>';
              row1.append(dmgSel, actSel);
              const recPill = document.createElement("p");
              recPill.className = "defect-recommended-pill";
              recPill.hidden = true;
              dmgSel.addEventListener("change", function () {
                const info = DAMAGE_RECOMMENDED_ACTIONS[dmgSel.value] || null;
                if (info) {
                  recPill.textContent = "Recommended: " + info.recommended;
                  recPill.hidden = false;
                  if (info.defaultAction) actSel.value = info.defaultAction;
                } else {
                  recPill.hidden = true;
                }
              });
              const row2 = document.createElement("div");
              row2.className = "detail-action-qty-row";
              const isEgg = Boolean(currentProduct.isEggProduct);
              const isPowder = Boolean(currentProduct.isPowderProduct && Number(currentProduct.unitAmount || 0) > 0);
              const eggCounts = isEgg ? getEggCounts(currentProduct) : null;
              const powderStats = isPowder ? getPowderStats(currentProduct, false) : null;
              let unitSel = null;
              if (isEgg || isPowder) {
                unitSel = document.createElement("select");
                unitSel.className = "deduct-unit-select";
                unitSel.innerHTML = isEgg
                  ? '<option value="eggs">Eggs</option><option value="stock">Trays (stock)</option>'
                  : '<option value="stock">Stock (packs)</option><option value="scale">Scale (' + powderStats.unit + ')</option>';
                row2.appendChild(unitSel);
              }
              const qtyInp = document.createElement("input");
              qtyInp.type = "number";
              qtyInp.value = "1";
              const syncDetailBounds = function () {
                const u = unitSel ? unitSel.value : "stock";
                if (isEgg && u === "eggs") {
                  qtyInp.min = "1"; qtyInp.max = String(eggCounts.totalEggs); qtyInp.step = "1";
                } else if (isPowder && u === "scale") {
                  qtyInp.min = "0.01"; qtyInp.max = String(powderStats.totalRemaining); qtyInp.step = "any";
                } else {
                  qtyInp.min = "1"; qtyInp.max = String(curTotal); qtyInp.step = "1";
                }
              };
              syncDetailBounds();
              unitSel?.addEventListener("change", syncDetailBounds);
              const applyBtn = document.createElement("button");
              applyBtn.type = "button";
              applyBtn.className = "button button-remove button-sm";
              applyBtn.textContent = "Apply";
              const actionErr = document.createElement("p");
              actionErr.className = "form-message";
              applyBtn.addEventListener("click", async function () {
                actionErr.textContent = "";
                const u = unitSel ? unitSel.value : "stock";
                const q = Number(qtyInp.value);
                const maxV = Number(qtyInp.max || 0);
                const valid = u === "scale" ? (Number.isFinite(q) && q > 0 && q <= maxV) : (Number.isInteger(q) && q >= 1 && q <= maxV);
                if (!valid) {
                  actionErr.textContent = "Enter a valid amount up to " + maxV + ".";
                  return;
                }
                const dmg = dmgSel.value || "";
                const act = actSel.value || "Dispose";
                const rec = dmg && DAMAGE_RECOMMENDED_ACTIONS[dmg] ? DAMAGE_RECOMMENDED_ACTIONS[dmg].recommended : "";
                const reasonStr = [dmg || "Stock adjustment", "[" + act + "]"].join(" ");
                applyBtn.disabled = true;
                const res = await adjustStock(currentProduct.id, q, "OUT", "", undefined, reasonStr, {
                  unitType: u,
                  defectType: dmg,
                  defectAction: act,
                  defectRecommendedAction: rec,
                });
                applyBtn.disabled = false;
                if (!res.ok) {
                  actionErr.textContent = res.error || "Could not apply action.";
                  return;
                }
                const refreshed = getItems(activeBusinessId()).find(function (p) { return p.id === currentProduct.id; }) || currentProduct;
                renderDetailDialog(refreshed);
                render();
                window.dispatchEvent(new Event("townmart:products-updated"));
                notify(act + " applied to " + currentProduct.name + ".");
              });
              row2.append(qtyInp, applyBtn);
              actionPanel.append(panelTitle, row1, recPill, row2, actionErr);
              information.appendChild(actionPanel);
            }
            if (isMenuBusiness()) {
              dialog.append(heading, stock, information);
            } else {
              dialog.append(heading, priceDetail, stock, information);
            }
          };
          renderDetailDialog(product);
          document.body.appendChild(dialog); dialog.addEventListener("close", function () { dialog.remove(); }); dialog.showModal();
        };
        card.addEventListener("click", openProductDetails);
        card.addEventListener("keydown", function (event) { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openProductDetails(event); } });
        if (["Admin", "Owner"].includes(getCurrentUser()?.role)) {
          const transferControls = document.createElement("div");
          transferControls.className = "inventory-transfer-controls stacked-card-actions";
          const addStockButton = document.createElement("button");
          addStockButton.type = "button";
          addStockButton.className = "button button-primary button-sm with-icon card-action-btn inventory-add-stock-button";
          addStockButton.innerHTML = '<svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg><span>Add Stock</span>';
          addStockButton.setAttribute("aria-label", "Add stock to " + product.name);
          addStockButton.disabled = Number(product.quantity || 0) >= 100000;
          addStockButton.addEventListener("click", function () {
            stockProductId = product.id;
            const currentQuantity = Number(product.quantity || 0);
            const maximum = Math.max(0, 100000 - currentQuantity);
            const isEgg = Boolean(product.isEggProduct);
            const eggCounts = isEgg ? getEggCounts(product) : null;
            const isPowder = Boolean(!isEgg && product.isPowderProduct && Number(product.unitAmount || 0) > 0);
            const powderStats = isPowder ? getPowderStats(product, false) : null;
            const menuMode = isMenuBusiness();
            document.getElementById("inventoryAddStockHeading").textContent = "Add stock · " + product.name;
            const tailNote = menuMode
              ? " New stock is ready for menu recipes."
              : " New units stay in Inventory until moved to On Display.";
            document.getElementById("inventoryAddStockCurrent").textContent = isEgg
              ? ("Current total stock: " + eggCounts.trays + " trays (" + eggCounts.totalEggs + " eggs · " + eggCounts.perTray + "/tray)." + tailNote)
              : isPowder
                ? ("Current total stock: " + powderStats.stocks + " stock (" + formatDecimal(powderStats.totalRemaining) + " " + powderStats.unit + " left)." + tailNote)
                : ("Current total stock: " + currentQuantity + " units." + tailNote);
            const batchNote = document.getElementById("inventoryAddStockBatchNote");
            if (batchNote) {
              batchNote.textContent = menuMode
                ? "The new delivery is added to Inventory as its own batch and tracked for recipe deductions."
                : "The new delivery is added to Inventory as its own batch. You can move units to On Display separately.";
            }
            const eggUnitWrap = document.getElementById("inventoryAddStockEggUnitWrap");
            const eggUnitSel = document.getElementById("inventoryAddStockUnitSelect");
            const eggPreview = document.getElementById("inventoryAddStockEggPreview");
            const powderWrap = document.getElementById("inventoryAddStockPowderWrap");
            const powderInfo = document.getElementById("inventoryAddStockPowderInfo");
            const customDetails = document.getElementById("inventoryAddStockCustomScaleDetails");
            const customAmtInput = document.getElementById("inventoryAddStockCustomAmount");
            const customUnitSel = document.getElementById("inventoryAddStockCustomUnit");
            const powderPreview = document.getElementById("inventoryAddStockPowderPreview");
            const qtyLabel = document.getElementById("inventoryAddStockQtyLabel");
            const quantityInput = document.getElementById("inventoryAddStockQuantity");
            if (eggUnitWrap) eggUnitWrap.hidden = !isEgg;
            if (eggUnitSel) eggUnitSel.value = "stock";
            if (powderWrap) powderWrap.hidden = !isPowder;
            if (customAmtInput) customAmtInput.value = "";
            if (customUnitSel) customUnitSel.value = "";
            if (customDetails) customDetails.open = false;
            if (powderInfo && isPowder) {
              powderInfo.textContent = "Saved scale: " + formatDecimal(powderStats.unitAmount) + " " + powderStats.unit + " per stock (applied automatically).";
            }
            const updateAddStockPreview = function () {
              const q = Math.max(0, Number(quantityInput.value || 0));
              if (isEgg) {
                const u = eggUnitSel ? eggUnitSel.value : "stock";
                if (u === "eggs") {
                  if (qtyLabel) qtyLabel.textContent = "Individual eggs to add";
                  quantityInput.max = String(Math.max(1, maximum * eggCounts.perTray));
                  if (eggPreview) eggPreview.textContent = "+" + q + " eggs → total " + (eggCounts.totalEggs + q) + " eggs (" + Math.ceil((eggCounts.totalEggs + q) / eggCounts.perTray) + " trays)";
                } else {
                  if (qtyLabel) qtyLabel.textContent = "Trays (stock) to add";
                  quantityInput.max = String(maximum);
                  if (eggPreview) eggPreview.textContent = "+" + q + (q === 1 ? " tray" : " trays") + " = +" + (q * eggCounts.perTray) + " eggs (total " + (eggCounts.totalEggs + q * eggCounts.perTray) + " eggs)";
                }
                return;
              }
              if (qtyLabel) qtyLabel.textContent = "Quantity to add";
              quantityInput.max = String(maximum);
              if (isPowder && powderPreview) {
                const customAmt = Number(customAmtInput?.value || 0);
                const customUnit = (customUnitSel && customUnitSel.value) ? customUnitSel.value : powderStats.unit;
                if (customAmt > 0) {
                  const perPackBase = convertMeasurementUnit(customAmt, customUnit, powderStats.unit);
                  const totalAdded = Math.round(q * perPackBase * 1000) / 1000;
                  const nextTotal = Math.round((powderStats.totalRemaining + totalAdded) * 1000) / 1000;
                  const unitPart = customUnit.toLowerCase() === powderStats.unit.toLowerCase()
                    ? ("+" + q + " × " + formatDecimal(customAmt) + " " + powderStats.unit + " = +" + formatDecimal(totalAdded) + " " + powderStats.unit)
                    : ("+" + q + " × " + formatDecimal(customAmt) + " " + customUnit + " = +" + formatDecimal(totalAdded) + " " + powderStats.unit);
                  powderPreview.textContent = unitPart + " → " + formatDecimal(nextTotal) + " " + powderStats.unit + " total";
                } else {
                  const totalAdded = Math.round(q * powderStats.unitAmount * 1000) / 1000;
                  const nextTotal = Math.round((powderStats.totalRemaining + totalAdded) * 1000) / 1000;
                  powderPreview.textContent = "+" + q + " stock (+" + formatDecimal(totalAdded) + " " + powderStats.unit + ") → " + formatDecimal(nextTotal) + " " + powderStats.unit + " total";
                }
              }
            };
            quantityInput.value = maximum > 0 ? "1" : "0";
            updateAddStockPreview();
            if (eggUnitSel) eggUnitSel.onchange = updateAddStockPreview;
            quantityInput.oninput = updateAddStockPreview;
            if (customAmtInput) customAmtInput.oninput = updateAddStockPreview;
            if (customUnitSel) customUnitSel.onchange = updateAddStockPreview;
            const lowStockInput = document.getElementById("inventoryAddStockLowStock");
            if (lowStockInput) lowStockInput.value = String(product.lowStockThreshold ?? Number(read(keys.preferences, {}).lowStockThreshold ?? 5));
            const expiryInput = document.getElementById("inventoryAddStockExpiry");
            expiryInput.min = localDateString();
            expiryInput.value = "";
            syncExpiryForCategory(
              product.category,
              document.getElementById("inventoryAddStockExpiryField"),
              expiryInput,
              document.getElementById("inventoryAddStockNoExpiryNote"),
            );
            document.getElementById("inventoryAddStockError").textContent = "";
            document.getElementById("saveInventoryAddStockButton").disabled = maximum < 1;
            inventoryAddStockDialog.dataset.productId = product.id;
            window.dispatchEvent(new CustomEvent("townmart:open-restock", { detail: { product: product } }));
            inventoryAddStockDialog.showModal();
          });
          const catalogButton = document.createElement("button");
          catalogButton.type = "button";
          catalogButton.className = "button button-soft button-sm with-icon card-action-btn inventory-catalog-action";
          catalogButton.innerHTML = '<svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8"/><path d="M12 16v4"/></svg><span>Display</span>';
          catalogButton.title = "Choose how many units to add to On Display";
          catalogButton.setAttribute("aria-label", "Add stock to Display for " + product.name);
          catalogButton.disabled = inventoryQuantity < 1;
          catalogButton.addEventListener("click", function () {
            moveToProductsItemId = product.id;
            document.getElementById("moveToProductsHeading").textContent = "Move " + product.name + " to On Display";
            document.getElementById("moveToProductsAvailable").textContent = inventoryQuantity + " units available in Inventory. Choose how many to move.";
            document.getElementById("moveToProductsQuantity").max = String(inventoryQuantity);
            document.getElementById("moveToProductsQuantity").value = "1";
            document.getElementById("moveToProductsError").textContent = "";
            document.getElementById("confirmMoveToProductsButton").disabled = inventoryQuantity < 1;
            moveToProductsDialog.showModal();
          });
          if (isMenuBusiness()) {
            transferControls.append(addStockButton);
          } else {
            transferControls.append(addStockButton, catalogButton);
          }
          colActions.appendChild(transferControls);
        }
        grid.appendChild(card);
      });
      grid.classList.toggle("selection-mode", selectMode);
      document.getElementById("selectionTools").hidden = !selectMode;
      grid.classList.toggle(
        "compact-grid",
        Boolean(read(keys.preferences, {}).compactCards),
      );
      renderPaginationBar(paginationBar, visible.length, currentPage, PAGE_SIZE, function (nextPage) {
        currentPage = nextPage;
        render();
        grid.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      updateSelectionControls();
    }

    selectButton.addEventListener("click", function () {
      selectMode = !selectMode;
      selectButton.setAttribute("aria-pressed", String(selectMode));
      selectButton.textContent = selectMode ? "Done selecting" : "Select items";
      if (!selectMode) selected.clear();
      render();
    });
    let deductingStock = false;
    const deductDefectCheck = document.getElementById("deductStockDefectCheck");
    const deductDefectWrap = document.getElementById("deductStockDefectDescriptionWrap");
    const deductDefectDesc = document.getElementById("deductStockDefectDescription");
    const deductDamageType = document.getElementById("deductStockDamageType");
    const deductActionSelect = document.getElementById("deductStockActionSelect");
    const deductRecommendedBadge = document.getElementById("deductStockRecommendedBadge");
    function syncDeductRecommendedAction() {
      const dmg = deductDamageType ? deductDamageType.value : "";
      const info = DAMAGE_RECOMMENDED_ACTIONS[dmg] || null;
      if (deductRecommendedBadge) {
        if (info) {
          deductRecommendedBadge.textContent = "Recommended action: " + info.recommended;
          deductRecommendedBadge.hidden = false;
        } else {
          deductRecommendedBadge.textContent = "";
          deductRecommendedBadge.hidden = true;
        }
      }
      if (info && deductActionSelect && info.defaultAction) {
        deductActionSelect.value = info.defaultAction;
      }
    }
    deductDamageType?.addEventListener("change", syncDeductRecommendedAction);
    function syncDeductDefectUi() {
      const checked = Boolean(deductDefectCheck && deductDefectCheck.checked);
      if (deductDefectWrap) deductDefectWrap.hidden = !checked;
      if (!checked) {
        if (deductDefectDesc) deductDefectDesc.value = "";
        if (deductDamageType) deductDamageType.value = "";
        if (deductRecommendedBadge) deductRecommendedBadge.hidden = true;
      } else {
        const reasonEl = document.getElementById("deductStockReasonSelect");
        if (reasonEl && !reasonEl.value) reasonEl.value = "Damaged / Broken";
        syncDeductRecommendedAction();
      }
    }
    deductDefectCheck?.addEventListener("change", syncDeductDefectUi);
    function closeDeductStockDialog() {
      if (!deductDialog) return;
      deductDialog.close();
      deductForm?.reset();
      syncDeductDefectUi();
      const err = document.getElementById("deductStockError");
      if (err) err.textContent = "";
    }
    document.getElementById("closeDeductStockButton")?.addEventListener("click", closeDeductStockDialog);
    document.getElementById("cancelDeductStockButton")?.addEventListener("click", closeDeductStockDialog);
    deductButton?.addEventListener("click", function () {
      if (!selected.size || !deductDialog) return;
      const list = document.getElementById("deductStockItemsList");
      const err = document.getElementById("deductStockError");
      if (err) err.textContent = "";
      deductForm?.reset();
      syncDeductDefectUi();
      if (!list) return;
      list.replaceChildren();
      const chosen = products.filter(function (item) { return selected.has(item.id); });
      let anyDeductible = false;
      chosen.forEach(function (item) {
        const available = Number(item.quantity || 0);
        const isEgg = Boolean(item.isEggProduct);
        const eggCounts = isEgg ? getEggCounts(item) : null;
        const isPowder = Boolean(item.isPowderProduct && Number(item.unitAmount || 0) > 0);
        const powderStats = isPowder ? getPowderStats(item, false) : null;
        const hasAny = isEgg ? eggCounts.totalEggs > 0 : isPowder ? powderStats.totalRemaining > 0 : available > 0;
        const row = document.createElement("div");
        row.className = "deduct-stock-item" + (!hasAny ? " is-empty" : "");
        const head = document.createElement("div");
        head.className = "deduct-stock-item-head";
        const nameEl = document.createElement("strong");
        nameEl.textContent = item.name;
        const availEl = document.createElement("small");
        if (isEgg) {
          availEl.textContent = hasAny ? (eggCounts.trays + " trays · " + eggCounts.totalEggs + " eggs") : "No stock available";
        } else if (isPowder) {
          availEl.textContent = hasAny ? (powderStats.stocks + " stock · " + formatDecimal(powderStats.totalRemaining) + powderStats.unit + " left") : "No stock available";
        } else {
          availEl.textContent = available > 0 ? available + " in stock" : "No stock available";
        }
        head.append(nameEl, availEl);
        row.appendChild(head);
        if (hasAny) {
          anyDeductible = true;
          const unitRow = document.createElement("div");
          unitRow.className = "deduct-unit-row";
          let unitSelect = null;
          if (isEgg || isPowder) {
            unitSelect = document.createElement("select");
            unitSelect.className = "deduct-unit-select";
            unitSelect.setAttribute("aria-label", "Deduct unit for " + item.name);
            if (isEgg) {
              unitSelect.innerHTML = '<option value="eggs">Eggs (individual)</option><option value="stock">Trays (stock)</option>';
            } else {
              unitSelect.innerHTML = '<option value="stock">Stock (packs)</option><option value="scale">Scale (' + powderStats.unit + ')</option>';
            }
            unitRow.appendChild(unitSelect);
          }
          const input = document.createElement("input");
          input.type = "number";
          input.className = "deduct-stock-qty-input";
          input.dataset.itemId = item.id;
          input.dataset.itemName = item.name;
          input.dataset.unitType = isEgg ? "eggs" : "stock";
          input.dataset.unitLabel = isEgg ? "eggs" : (isPowder ? "stock" : "units");
          const syncRowBounds = function () {
            const u = unitSelect ? unitSelect.value : "stock";
            input.dataset.unitType = u;
            if (isEgg && u === "eggs") {
              input.min = "1";
              input.max = String(eggCounts.totalEggs);
              input.step = "1";
              input.dataset.unitLabel = "eggs";
              if (Number(input.value) > eggCounts.totalEggs || Number(input.value) < 1) input.value = "1";
            } else if (isPowder && u === "scale") {
              input.min = "0.01";
              input.max = String(powderStats.totalRemaining);
              input.step = "any";
              input.dataset.unitLabel = powderStats.unit;
              const defVal = Math.min(powderStats.totalRemaining, powderStats.serving || 1);
              input.value = String(formatDecimal(defVal));
            } else {
              input.min = "1";
              input.max = String(available);
              input.step = "1";
              input.dataset.unitLabel = isEgg ? "trays" : "stock";
              if (Number(input.value) > available || Number(input.value) < 1) input.value = "1";
            }
          };
          input.value = "1";
          input.required = true;
          input.setAttribute("aria-label", "Quantity to deduct for " + item.name);
          syncRowBounds();
          unitSelect?.addEventListener("change", syncRowBounds);
          unitRow.appendChild(input);
          const bar = document.createElement("div");
          bar.className = "qty-quick-bar";
          [-5, -1, 1, 5, 10].forEach(function (delta) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "qty-quick-btn" + (delta < 0 ? " is-deduct" : "");
            btn.textContent = (delta > 0 ? "+" : "") + delta;
            btn.addEventListener("click", function () {
              const maxVal = Number(input.max || available);
              const cur = Number(input.value) || 0;
              const next = input.dataset.unitType === "scale"
                ? Math.min(maxVal, Math.max(0.01, Math.round((cur + delta) * 1000) / 1000))
                : Math.min(maxVal, Math.max(1, Math.round(cur + delta)));
              input.value = String(next);
            });
            bar.appendChild(btn);
          });
          row.append(unitRow, bar);
        }
        list.appendChild(row);
      });
      const submitBtn = document.getElementById("confirmDeductStockButton");
      if (submitBtn) submitBtn.disabled = !anyDeductible;
      if (!anyDeductible && err) err.textContent = "None of the selected products have stock available to deduct.";
      deductDialog.showModal();
    });
    deductForm?.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (deductingStock) return;
      const err = document.getElementById("deductStockError");
      if (err) err.textContent = "";
      const reasonSel = document.getElementById("deductStockReasonSelect")?.value || "";
      const noteVal = (document.getElementById("deductStockReasonNote")?.value || "").trim();
      const isDefect = Boolean(deductDefectCheck && deductDefectCheck.checked);
      const defectDesc = isDefect && deductDefectDesc ? deductDefectDesc.value.trim() : "";
      const defectType = isDefect && deductDamageType ? deductDamageType.value : "";
      const defectAction = isDefect && deductActionSelect ? deductActionSelect.value : "";
      const defectRecommended = defectType && DAMAGE_RECOMMENDED_ACTIONS[defectType] ? DAMAGE_RECOMMENDED_ACTIONS[defectType].recommended : "";
      const effectiveReason = reasonSel || (isDefect ? (defectType || "Damaged / Broken") : "");
      if (!effectiveReason) {
        if (err) err.textContent = "Please choose a reason for deducting stock.";
        return;
      }
      if (effectiveReason === "Other" && !noteVal && !defectDesc) {
        if (err) err.textContent = "Please enter details when Reason is Other.";
        return;
      }
      const reasonParts = [];
      if (effectiveReason === "Other") {
        if (noteVal) reasonParts.push(noteVal);
      } else {
        reasonParts.push(effectiveReason);
        if (noteVal) reasonParts.push(noteVal);
      }
      if (isDefect) {
        const tag = [defectType || "Defective", defectAction ? "[" + defectAction + "]" : ""].filter(Boolean).join(" ");
        reasonParts.push(defectDesc ? tag + ": " + defectDesc : tag);
      }
      const fullReason = reasonParts.join(" — ");
      const inputs = Array.from(document.querySelectorAll("#deductStockItemsList .deduct-stock-qty-input"));
      if (!inputs.length) {
        if (err) err.textContent = "No deductible items selected.";
        return;
      }
      const plan = [];
      for (let i = 0; i < inputs.length; i++) {
        const inp = inputs[i];
        const unitType = inp.dataset.unitType || "stock";
        const unitLabel = inp.dataset.unitLabel || "units";
        const qty = Number(inp.value);
        const max = Number(inp.max || 0);
        const valid = unitType === "scale"
          ? (Number.isFinite(qty) && qty > 0 && qty <= max)
          : (Number.isInteger(qty) && qty >= 1 && qty <= max);
        if (!valid) {
          if (err) err.textContent = "Enter a valid quantity up to " + max + " " + unitLabel + " for " + inp.dataset.itemName + ".";
          return;
        }
        plan.push({ id: inp.dataset.itemId, name: inp.dataset.itemName, qty: qty, unitType: unitType, unitLabel: unitLabel });
      }
      const ok = await showConfirmModal({
        eyebrow: defectAction ? ("CONFIRM " + defectAction.toUpperCase()) : "CONFIRM STOCK DEDUCTION",
        title: (defectAction ? defectAction : "Deduct") + " selected stock?",
        message: "Reason: " + fullReason + ". Products stay in inventory with updated stock and the change will be recorded in History.",
        details: plan.map(function (p) { return { label: p.name, value: "−" + formatDecimal(p.qty) + " " + p.unitLabel }; }),
        confirmLabel: defectAction ? ("Confirm " + defectAction) : "Confirm Deduction",
        danger: true,
      });
      if (!ok) return;
      deductingStock = true;
      const submitBtn = document.getElementById("confirmDeductStockButton");
      if (submitBtn) submitBtn.disabled = true;
      let failed = "";
      for (let i = 0; i < plan.length; i++) {
        const res = await adjustStock(plan[i].id, plan[i].qty, "OUT", "", undefined, fullReason, {
          unitType: plan[i].unitType,
          defectType: defectType,
          defectAction: defectAction,
          defectRecommendedAction: defectRecommended,
          defectDescription: defectDesc,
        });
        if (!res.ok) {
          failed = res.error || ("Could not deduct stock for " + plan[i].name + ".");
          break;
        }
      }
      deductingStock = false;
      if (submitBtn) submitBtn.disabled = false;
      if (failed) {
        if (err) err.textContent = failed;
        notify(failed);
        render();
        return;
      }
      selected.clear();
      selectMode = false;
      selectButton.setAttribute("aria-pressed", "false");
      selectButton.textContent = "Select items";
      closeDeductStockDialog();
      render();
      window.dispatchEvent(new Event("townmart:products-updated"));
      window.dispatchEvent(new Event("townmart:business-data-updated"));
      notify((defectAction ? defectAction + " recorded" : "Stock deducted") + " (" + fullReason + ").");
    });

    removeButton.addEventListener("click", function () {
      if (!selected.size) return;
      const chosen = products.filter(function (item) {
        return selected.has(item.id);
      });
      document.getElementById("removeConfirmText").textContent =
        "Remove " +
        chosen.length +
        (chosen.length === 1 ? " product" : " products") +
        " from this browser’s demo inventory?";
      removeDialog.showModal();
    });
    document
      .getElementById("cancelRemoveButton")
      .addEventListener("click", function () {
        removeDialog.close();
      });
    document
      .getElementById("confirmRemoveButton")
      .addEventListener("click", async function () {
        const result = await removeItems(Array.from(selected));
        if (!result.ok) {
          notify(result.error);
          return;
        }
        const chosen = result.removed;
        selected.clear();
        selectMode = false;
        selectButton.setAttribute("aria-pressed", "false");
        selectButton.textContent = "Select items";
        removeDialog.close();
        render();
        notify(
          chosen.length +
            (chosen.length === 1 ? " product removed." : " products removed."),
        );
      });
    function closeMoveToProductsDialog() {
      moveToProductsDialog.close();
      moveToProductsItemId = "";
      document.getElementById("moveToProductsQuantity").removeAttribute("max");
    }
    document.getElementById("closeMoveToProductsButton").addEventListener("click", closeMoveToProductsDialog);
    document.getElementById("cancelMoveToProductsButton").addEventListener("click", closeMoveToProductsDialog);
    moveToProductsForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (movingToProducts) return;
      const quantity = Number(document.getElementById("moveToProductsQuantity").value);
      const product = products.find(function (item) { return item.id === moveToProductsItemId; });
      const available = product
        ? Math.max(0, Number(product.quantity || 0) - checkoutAvailableQuantity(product))
        : 0;
      const error = document.getElementById("moveToProductsError");
      if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > available) {
        error.textContent = "Enter a whole quantity from 1 to " + available + ".";
        return;
      }
      movingToProducts = true;
      const submit = document.getElementById("confirmMoveToProductsButton");
      submit.disabled = true;
      try {
        const result = await moveInventoryStockToProducts(moveToProductsItemId, quantity);
        if (!result.ok) {
          error.textContent = result.error;
          return;
        }
        closeMoveToProductsDialog();
        render();
        notify(quantity + " units moved from Inventory to On Display.");
      } catch (transferError) {
        error.textContent = transferError.message || "Could not move stock. Please try again.";
      } finally {
        movingToProducts = false;
        submit.disabled = false;
      }
    });
    function closeInventoryAddStockDialog() {
      inventoryAddStockDialog.close();
      inventoryAddStockForm.reset();
      stockProductId = "";
    }
    document.getElementById("closeInventoryAddStockButton").addEventListener("click", closeInventoryAddStockDialog);
    document.getElementById("cancelInventoryAddStockButton").addEventListener("click", closeInventoryAddStockDialog);
    inventoryAddStockForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (addingStock) return;
      const quantity = Number(document.getElementById("inventoryAddStockQuantity").value);
      const product = products.find(function (item) { return item.id === stockProductId; });
      const isEgg = Boolean(product && product.isEggProduct);
      const isPowder = Boolean(product && !isEgg && product.isPowderProduct && Number(product.unitAmount || 0) > 0);
      const powderStats = isPowder ? getPowderStats(product, false) : null;
      const customAmtInput = document.getElementById("inventoryAddStockCustomAmount");
      const customUnitSel = document.getElementById("inventoryAddStockCustomUnit");
      const customPackAmt = isPowder ? Number(customAmtInput?.value || 0) : 0;
      const customPackUnit = isPowder && customUnitSel && customUnitSel.value ? customUnitSel.value : (powderStats ? powderStats.unit : "g");
      const useCustomScale = Boolean(isPowder && Number.isFinite(customPackAmt) && customPackAmt > 0);
      const eggUnitSel = document.getElementById("inventoryAddStockUnitSelect");
      const addUnitType = isEgg && eggUnitSel ? eggUnitSel.value : (useCustomScale ? "scale" : "stock");
      const eggCounts = isEgg ? getEggCounts(product) : null;
      const expiryDate = product && isOtherCategory(product.category) ? "" : document.getElementById("inventoryAddStockExpiry").value;
      const lowStockVal = document.getElementById("inventoryAddStockLowStock")?.value;
      const maximum = product
        ? (isEgg && addUnitType === "eggs"
          ? Math.max(0, (100000 - Number(product.quantity || 0)) * eggCounts.perTray)
          : Math.max(0, 100000 - Number(product.quantity || 0)))
        : 0;
      const error = document.getElementById("inventoryAddStockError");
      if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > maximum) {
        error.textContent = "Enter a whole quantity from 1 to " + maximum + ".";
        return;
      }
      if (expiryDate && daysUntilDate(expiryDate) < 0) {
        error.textContent = "Choose an expiry date today or later, or leave it blank.";
        return;
      }
      const customAddedBase = useCustomScale
        ? Math.round(quantity * convertMeasurementUnit(customPackAmt, customPackUnit, powderStats.unit) * 1000) / 1000
        : 0;
      const ovRestockMode = (!isEgg && !isPowder && document.getElementById("ovRestockUnitMode")?.value) || "piece";
      const ovRestockPackSize = Math.max(1, Math.floor(Number(document.getElementById("ovRestockPackSize")?.value || 12) || 12));
      const ovRestockSupplier = String(document.getElementById("ovRestockSupplier")?.value || "").trim().slice(0, 80);
      const ovRestockCost = Math.max(0, Number(document.getElementById("ovRestockCost")?.value || 0) || 0);
      const packMultiplier = ovRestockMode === "dozen" ? 12 : ovRestockMode === "pack" ? ovRestockPackSize : 1;
      const convertedPieces = (!isEgg && !isPowder) ? quantity * packMultiplier : quantity;
      if (!isEgg && !isPowder && convertedPieces > maximum) {
        error.textContent = "Converted total (" + convertedPieces + " pcs) exceeds max capacity (" + maximum + ").";
        return;
      }
      const restockExtra = { unitType: addUnitType };
      if (ovRestockSupplier) restockExtra.supplierName = ovRestockSupplier;
      if (!isEgg && !isPowder && ovRestockMode !== "piece") {
        restockExtra.purchaseUnitType = ovRestockMode;
        restockExtra.itemsPerPack = packMultiplier;
      }
      if (ovRestockCost > 0) {
        const pieceCostCents = Math.round((ovRestockCost / packMultiplier) * 100);
        restockExtra.costPerUnitCents = pieceCostCents;
        restockExtra.unitCostCents = pieceCostCents;
        if (ovRestockMode === "pack") restockExtra.packCostCents = Math.round(ovRestockCost * 100);
        else if (ovRestockMode === "dozen") restockExtra.dozenCostCents = Math.round(ovRestockCost * 100);
      }
      const submitQty = useCustomScale ? customAddedBase : convertedPieces;
      const addLabel = isEgg
        ? (addUnitType === "eggs" ? ("+" + quantity + " eggs") : ("+" + quantity + " trays (+" + (quantity * eggCounts.perTray) + " eggs)"))
        : useCustomScale
          ? ("+" + quantity + " × " + formatDecimal(customPackAmt) + " " + customPackUnit + " (+" + formatDecimal(customAddedBase) + " " + powderStats.unit + ")")
          : isPowder
            ? ("+" + quantity + " stock (+" + formatDecimal(quantity * powderStats.unitAmount) + " " + powderStats.unit + ")")
            : packMultiplier > 1
              ? ("+" + quantity + " " + ovRestockMode + (quantity === 1 ? "" : "s") + " (+" + convertedPieces + " pcs)")
              : ("+" + quantity + " units");
      const newTotalLabel = isEgg
        ? (addUnitType === "eggs"
          ? (Math.ceil((eggCounts.totalEggs + quantity) / eggCounts.perTray) + " trays (" + (eggCounts.totalEggs + quantity) + " eggs)")
          : ((eggCounts.trays + quantity) + " trays (" + (eggCounts.totalEggs + quantity * eggCounts.perTray) + " eggs)"))
        : isPowder
          ? (formatDecimal(Math.round((powderStats.totalRemaining + (useCustomScale ? customAddedBase : quantity * powderStats.unitAmount)) * 1000) / 1000) + " " + powderStats.unit + " total")
          : ((Number(product.quantity || 0) + convertedPieces) + " units");
      const confirmDetails = [
        { label: isMenuBusiness() ? "Item" : "Product", value: product.name },
        { label: "Quantity to add", value: addLabel },
        { label: "New total stock", value: newTotalLabel },
        { label: "Low stock reminder", value: "≤ " + (lowStockVal !== undefined && lowStockVal !== "" ? lowStockVal : (product.lowStockThreshold ?? 5)) + " units" },
        { label: "Expiry date", value: isOtherCategory(product.category) ? "No expiry (Other category)" : (expiryDate || "No expiry date set") },
      ];
      if (ovRestockSupplier) confirmDetails.push({ label: "Supplier", value: ovRestockSupplier });
      if (ovRestockCost > 0) confirmDetails.push({ label: "Purchase cost", value: "₱" + ovRestockCost.toFixed(2) + " / " + ovRestockMode });
      const ok = await showConfirmModal({
        eyebrow: "REVIEW STOCK DELIVERY",
        title: "Confirm stock addition",
        message: "Review the details below before adding this batch to inventory.",
        confirmLabel: "Confirm & Add Stock",
        details: confirmDetails,
      });
      if (!ok) return;
      addingStock = true;
      const submit = document.getElementById("saveInventoryAddStockButton");
      submit.disabled = true;
      try {
        const result = await adjustStock(stockProductId, submitQty, "IN", expiryDate, lowStockVal, "", restockExtra);
        if (!result.ok) {
          error.textContent = result.error;
          return;
        }
        closeInventoryAddStockDialog();
        render();
        window.dispatchEvent(new Event("townmart:products-updated"));
        notify("Added " + addLabel.replace(/^\+/, "") + " of " + product.name + ".");
      } finally {
        addingStock = false;
        submit.disabled = false;
      }
    });
    search.addEventListener("input", debounceFn(function () { currentPage = 1; render(); }, 120));
    window.addEventListener("townmart:categories-updated", render);
    window.addEventListener("townmart:products-updated", render);
    window.addEventListener("townmart:business-data-updated", render);
    const dashboardProductController = initSharedProductDialog(function () {
      render();
      window.dispatchEvent(new Event("townmart:products-updated"));
    });
    document.getElementById("openDashboardAddProductButton")?.addEventListener("click", function () {
      dashboardProductController?.openForAdd();
    });
    document.getElementById("emptyAddProductButton")?.addEventListener("click", function () {
      dashboardProductController?.openForAdd();
    });
    window.addEventListener("storage", function (event) {
      if (event.key === stateKey)
        render();
    });
    window.addEventListener("townmart:products-updated", render);
    updateSharedProfile();
    render();
  }

  function initStaffDashboard() {
    const grid = document.getElementById("staffProductGrid");
    if (!grid) return;
    const search = document.getElementById("staffInventorySearchInput");
    const categoryShortcuts = document.getElementById("staffCategoryShortcuts");
    const paginationBar = document.getElementById("staffInventoryPagination");
    let selectedCategoryFilter = "";
    let currentPage = 1;
    const PAGE_SIZE = 9;
    const empty = document.getElementById("staffEmptyInventory");
    const countBadge = document.getElementById("staffProductCountBadge");
    const stockDialog = document.getElementById("staffStockMovementDialog");
    const stockForm = document.getElementById("staffStockMovementForm");
    let stockProductId = "";
    let stockDirection = "OUT";
    stockDialog.querySelectorAll("[data-close-stock-movement]").forEach(function (button) {
      button.addEventListener("click", function () { stockDialog.close(); });
    });
    function render() {
      const products = getItems(activeBusinessId()).filter(function (item) {
        return !item.businessId || item.businessId === activeBusinessId();
      });
      if (countBadge) countBadge.textContent = String(products.length);
      renderCategoryShortcuts(categoryShortcuts, selectedCategoryFilter, function (cat) {
        selectedCategoryFilter = cat;
        currentPage = 1;
        render();
      }, products, { allowAddCategory: true });
      const query = search.value.trim().toLowerCase();
      const savedLowStockThreshold = Number(read(keys.preferences, {}).lowStockThreshold ?? 5);
      const visible = sortDashboardProducts(products.filter(function (item) {
        const name = String(item.name || "").toLowerCase();
        const cat = String(item.category || "").toLowerCase();
        const sub = String(item.subCategory || "").toLowerCase();
        const matchQ = !query || (query.length === 1 ? name.includes(query) : (name + " " + cat + " " + sub).includes(query));
        return (
          matchQ &&
          (!selectedCategoryFilter || item.category === selectedCategoryFilter)
        );
      }), savedLowStockThreshold);
      if (query) {
        visible.sort(function (a, b) {
          const an = String(a.name || "").toLowerCase();
          const bn = String(b.name || "").toLowerCase();
          const aStart = an.startsWith(query) ? 0 : an.split(/\s+/).some(function (w) { return w.startsWith(query); }) ? 1 : 2;
          const bStart = bn.startsWith(query) ? 0 : bn.split(/\s+/).some(function (w) { return w.startsWith(query); }) ? 1 : 2;
          return aStart - bStart || an.localeCompare(bn);
        });
      }
      const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
      if (currentPage > totalPages) currentPage = totalPages;
      const pagedVisible = visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
      grid.replaceChildren();
      empty.hidden = products.length > 0;
      grid.hidden = visible.length === 0;
      pagedVisible.forEach(function (item) {
        const totalQty = Number(item.quantity || 0);
        const noStock = totalQty < 1;
        const card = document.createElement("article");
        card.className = "product-card staff-product-card" + (noStock ? " out-of-stock" : "") + (item.hasDefect ? " is-defective" : "");
        const top = document.createElement("div");
        top.className = "product-card-top staff-product-card-top";
        const code = document.createElement("span");
        code.className = "product-code";
        code.textContent = item.code || "TM-" + String(products.indexOf(item) + 1).padStart(3, "0");
        top.appendChild(code);
        const photoFrame = document.createElement("div");
        photoFrame.className = "product-photo staff-product-photo";
        if (item.photo) {
          const photo = document.createElement("img");
          photo.src = item.photo;
          photo.alt = item.name;
          photoFrame.appendChild(photo);
        } else {
          photoFrame.textContent = "▱";
          photoFrame.setAttribute("aria-label", "No product photo");
        }
        const name = document.createElement("h2");
        name.className = "product-name staff-product-name";
        name.textContent = item.name;
        const detail = document.createElement("div");
        detail.className = "product-detail staff-product-detail";
        const categoryText = document.createElement("span");
        categoryText.className = "staff-product-category";
        categoryText.textContent = item.category + (item.subCategory ? " · " + item.subCategory : "");
        const productsQuantity = checkoutAvailableQuantity(item);
        const inventoryQuantity = Math.max(0, totalQty - productsQuantity);
        const allocations = document.createElement("span");
        allocations.className = "product-allocation-badge";
        [["On Display", productsQuantity], ["Inventory", inventoryQuantity]].forEach(function (entry) {
          const line = document.createElement("span");
          line.className = "product-allocation-line";
          const label = document.createElement("span");
          label.textContent = entry[0];
          const count = document.createElement("strong");
          count.textContent = String(entry[1]);
          line.append(label, count);
          allocations.appendChild(line);
        });
        const totalStock = document.createElement("div");
        totalStock.className = "stock-allocation";
        const totalRow = document.createElement("div");
        totalRow.className = "stock-allocation-row total";
        const totalLabel = document.createElement("span");
        totalLabel.textContent = "Total stock";
        const totalCount = document.createElement("strong");
        totalCount.textContent = String(totalQty);
        totalRow.append(totalLabel, totalCount);
        totalStock.appendChild(totalRow);
        detail.append(categoryText, allocations, totalStock, stockTrackingElement(item));
        const price = document.createElement("p");
        price.className = "product-price staff-product-price";
        price.textContent = moneyCents(
          item.priceCents ?? Math.round(Number(item.price || 0) * 100),
        );
        const stockSummary = document.createElement("span");
        stockSummary.className = "product-stock-summary" + (noStock ? " is-no-stock-hidden" : "");
        stockSummary.textContent = noStock ? "OUT OF STOCK" : totalQty + " in stock";
        const stockBadges = document.createElement("div");
        stockBadges.className = "product-stock-badges" + (noStock ? " is-no-stock-hidden" : "");
        stockBadges.appendChild(stockSummary);
        if (!isMenuBusiness()) {
          const displaySummary = document.createElement("span");
          displaySummary.className = "product-display-summary" + (productsQuantity < 1 ? " is-zero-display" : "");
          displaySummary.textContent = productsQuantity + " on display";
          displaySummary.title = productsQuantity + " on display · " + inventoryQuantity + " in inventory";
          stockBadges.appendChild(displaySummary);
        }
        const actions = document.createElement("div");
        actions.className = "inventory-transfer-controls stacked-card-actions staff-product-actions";
        const addStockBtn = document.createElement("button");
        addStockBtn.type = "button";
        addStockBtn.className = "button button-primary button-sm with-icon card-action-btn staff-stock-action";
        addStockBtn.innerHTML = '<svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg><span>Add Stock</span>';
        addStockBtn.disabled = totalQty >= 100000;
        addStockBtn.addEventListener("click", function () {
          stockProductId = item.id;
          stockDirection = "IN";
          const isPowder = Boolean(!item.isEggProduct && item.isPowderProduct && Number(item.unitAmount || 0) > 0);
          const powderStats = isPowder ? getPowderStats(item, false) : null;
          document.getElementById("staffStockMovementHeading").textContent = "Add stock · " + item.name;
          document.getElementById("staffStockMovementProduct").textContent = item.name;
          document.getElementById("staffStockMovementAvailable").textContent = isPowder
            ? ("Current stock: " + powderStats.stocks + " stock (" + formatDecimal(powderStats.totalRemaining) + " " + powderStats.unit + " left)")
            : ("Current stock: " + totalQty + " units");
          const qtyEl = document.getElementById("staffStockMovementQuantity");
          qtyEl.max = String(Math.max(1, 100000 - totalQty));
          qtyEl.value = "1";
          const powderWrap = document.getElementById("staffStockPowderWrap");
          const powderInfo = document.getElementById("staffStockPowderInfo");
          const customDetails = document.getElementById("staffStockCustomScaleDetails");
          const customAmt = document.getElementById("staffStockCustomAmount");
          const customUnit = document.getElementById("staffStockCustomUnit");
          const powderPreview = document.getElementById("staffStockPowderPreview");
          if (powderWrap) powderWrap.hidden = !isPowder;
          if (customAmt) customAmt.value = "";
          if (customUnit) customUnit.value = "";
          if (customDetails) customDetails.open = false;
          if (powderInfo && isPowder) {
            powderInfo.textContent = "Saved scale: " + formatDecimal(powderStats.unitAmount) + " " + powderStats.unit + " per stock (applied automatically).";
          }
          const updateStaffPowderPreview = function () {
            if (!isPowder || !powderPreview) return;
            const q = Math.max(0, Number(qtyEl.value || 0));
            const cAmt = Number(customAmt?.value || 0);
            const cUnit = (customUnit && customUnit.value) ? customUnit.value : powderStats.unit;
            if (cAmt > 0) {
              const perPackBase = convertMeasurementUnit(cAmt, cUnit, powderStats.unit);
              const added = Math.round(q * perPackBase * 1000) / 1000;
              const nextTotal = Math.round((powderStats.totalRemaining + added) * 1000) / 1000;
              powderPreview.textContent = "+" + q + " × " + formatDecimal(cAmt) + " " + cUnit + " = +" + formatDecimal(added) + " " + powderStats.unit + " → " + formatDecimal(nextTotal) + " " + powderStats.unit + " total";
            } else {
              const added = Math.round(q * powderStats.unitAmount * 1000) / 1000;
              const nextTotal = Math.round((powderStats.totalRemaining + added) * 1000) / 1000;
              powderPreview.textContent = "+" + q + " stock (+" + formatDecimal(added) + " " + powderStats.unit + ") → " + formatDecimal(nextTotal) + " " + powderStats.unit + " total";
            }
          };
          updateStaffPowderPreview();
          qtyEl.oninput = updateStaffPowderPreview;
          if (customAmt) customAmt.oninput = updateStaffPowderPreview;
          if (customUnit) customUnit.onchange = updateStaffPowderPreview;
          const lowStockInput = document.getElementById("staffStockLowStock");
          if (lowStockInput) lowStockInput.value = String(item.lowStockThreshold ?? Number(read(keys.preferences, {}).lowStockThreshold ?? 5));
          const expiryInput = document.getElementById("staffStockExpiryDate");
          expiryInput.required = false;
          expiryInput.min = localDateString();
          expiryInput.value = "";
          syncExpiryForCategory(
            item.category,
            document.getElementById("staffStockExpiryField"),
            expiryInput,
            document.getElementById("staffStockNoExpiryNote"),
          );
          document.getElementById("staffStockMovementError").textContent = "";
          document.getElementById("saveStaffStockMovementButton").textContent = "Save stock batch";
          stockDialog.showModal();
        });
        const moveBtn = document.createElement("button");
        moveBtn.type = "button";
        moveBtn.className = "button button-soft button-sm with-icon card-action-btn staff-publish-product";
        moveBtn.innerHTML = '<svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8"/><path d="M12 16v4"/></svg><span>Display</span>';
        moveBtn.disabled = inventoryQuantity < 1;
        moveBtn.addEventListener("click", function () {
          const moveDialog = document.getElementById("moveToProductsDialog");
          if (!moveDialog) return;
          moveDialog.dataset.itemId = item.id;
          document.getElementById("moveToProductsHeading").textContent = "Move " + item.name + " to On Display";
          document.getElementById("moveToProductsAvailable").textContent = inventoryQuantity + " units available in Inventory. Choose how many to move.";
          document.getElementById("moveToProductsQuantity").max = String(inventoryQuantity);
          document.getElementById("moveToProductsQuantity").value = "1";
          document.getElementById("moveToProductsError").textContent = "";
          document.getElementById("confirmMoveToProductsButton").disabled = inventoryQuantity < 1;
          moveDialog.showModal();
        });
        if (isMenuBusiness()) {
          actions.append(addStockBtn);
        } else {
          actions.append(addStockBtn, moveBtn);
        }
        const colCode = document.createElement("div");
        colCode.className = "inv-col-code";
        colCode.appendChild(top);

        const colProduct = document.createElement("div");
        colProduct.className = "inv-col-product";
        colProduct.appendChild(name);
        const catSub = document.createElement("span");
        catSub.className = "inv-col-cat";
        catSub.textContent = item.category + (item.subCategory ? " · " + item.subCategory : "");
        colProduct.appendChild(catSub);
        const metaBadges = document.createElement("div");
        metaBadges.className = "inv-col-badges";
        const setAsideText = buildSetAsideBadgeText(item);
        if (setAsideText) {
          const asideBadge = document.createElement("span");
          asideBadge.className = "product-set-aside-badge";
          asideBadge.textContent = "📦 " + setAsideText;
          metaBadges.appendChild(asideBadge);
        }
        if (item.hasDefect) {
          const cardDefect = document.createElement("span");
          cardDefect.className = "product-defect-badge";
          const defectHeader = [item.defectType || "Defective", item.defectAction ? "(" + item.defectAction + ")" : ""].filter(Boolean).join(" ");
          cardDefect.textContent = item.defectDescription
            ? "⚠ " + defectHeader + ": " + item.defectDescription
            : "⚠ " + defectHeader;
          cardDefect.title = item.defectDescription || defectHeader;
          metaBadges.appendChild(cardDefect);
        }
        if (metaBadges.childElementCount > 0) colProduct.appendChild(metaBadges);

        const colStock = document.createElement("div");
        colStock.className = "inv-col-stock";
        if (noStock) {
          const outPill = document.createElement("span");
          outPill.className = "inv-out-pill";
          outPill.textContent = "OUT OF STOCK";
          colStock.appendChild(outPill);
        } else {
          colStock.appendChild(stockBadges);
        }
        const cleanStaffExpiry = String(expiryLabel(item) || "").replace(/\s*\(no stock\)/i, "").trim();
        if (cleanStaffExpiry) {
          const expSpan = document.createElement("span");
          expSpan.className = "inv-expiry-meta";
          expSpan.textContent = cleanStaffExpiry;
          colStock.appendChild(expSpan);
        }

        const colPrice = document.createElement("div");
        colPrice.className = "inv-col-price";
        const itemPriceCents = Number.isInteger(item.priceCents) ? item.priceCents : Math.round(Number(item.price || 0) * 100);
        if (isMenuBusiness() && itemPriceCents <= 0) {
          price.textContent = "—";
          price.classList.add("is-muted-price");
        }
        colPrice.appendChild(price);

        const colActions = document.createElement("div");
        colActions.className = "inv-col-actions";
        colActions.appendChild(actions);

        card.append(colCode, colProduct, colStock, colPrice, colActions);
        card.setAttribute("tabindex", "0");
        card.setAttribute("role", "button");
        card.setAttribute("aria-label", item.name + ", " + stockSummary.textContent + (!isMenuBusiness() && !noStock ? ", " + productsQuantity + " on display" : "") + ". Open product details.");
        const openProductDetails = function (event) {
          if (event.target.closest("button, label, input, select")) return;
          const canRemoveExpired = ["Admin", "Owner", "Staff"].includes(getCurrentUser()?.role) || can(getCurrentUser()?.role, "stock.add");
          const dialog = document.createElement("dialog");
          dialog.className = "app-dialog product-detail-dialog";
          const renderDetailDialog = function (currentItem) {
            dialog.innerHTML = "";
            const heading = document.createElement("div");
            heading.className = "product-detail-dialog-heading";
            const title = document.createElement("h2");
            title.textContent = currentItem.name;
            const close = document.createElement("button");
            close.className = "dialog-close";
            close.type = "button";
            close.setAttribute("aria-label", "Close product details");
            close.textContent = "×";
            close.addEventListener("click", function () { dialog.close(); });
            heading.append(title, close);
            const photo = photoFrame.cloneNode(true);
            photo.classList.add("product-detail-large-photo");
            const priceDetail = document.createElement("p");
            priceDetail.className = "product-price";
            const basePriceText = moneyCents(Number.isInteger(currentItem.priceCents) ? currentItem.priceCents : Math.round(Number(currentItem.price || 0) * 100));
            priceDetail.textContent = currentItem.isEggProduct
              ? (basePriceText + "/tray · " + moneyCents(getEggPriceCents(currentItem)) + "/egg")
              : basePriceText;
            const curTotal = Number(currentItem.quantity || 0);
            const curDisplay = checkoutAvailableQuantity(currentItem);
            const curInv = Math.max(0, curTotal - curDisplay);
            const stock = document.createElement("p");
            stock.className = "product-detail-stock";
            stock.textContent = curTotal < 1 ? "OUT OF STOCK" : curTotal + " in stock";
            const information = document.createElement("div");
            information.className = "product-detail";
            const cat = document.createElement("span");
            cat.textContent = currentItem.category;
            const alloc = document.createElement("div");
            alloc.className = "product-allocation-badge";
            const onDispLine = document.createElement("span");
            onDispLine.className = "product-allocation-line";
            onDispLine.innerHTML = "On Display <strong>" + curDisplay + "</strong>";
            const invLine = document.createElement("span");
            invLine.className = "product-allocation-line";
            invLine.innerHTML = "Inventory <strong>" + curInv + "</strong>";
            alloc.append(onDispLine, invLine);
            const totalRow = document.createElement("div");
            totalRow.className = "stock-allocation-row";
            totalRow.innerHTML = "<span>Total stock</span><strong>" + curTotal + "</strong>";
            const tracking = stockTrackingElement(currentItem, {
              allowRemoveExpired: canRemoveExpired,
              onUpdated: function (updatedItem) {
                renderDetailDialog(updatedItem);
                render();
              },
            });
            information.append(cat, alloc, totalRow);
            const detailSpecial = buildSpecialStockBadgeText(currentItem, false);
            if (detailSpecial) {
              const specialRow = document.createElement("div");
              specialRow.className = "product-special-detail-box";
              if (currentItem.isEggProduct) {
                const e = getEggCounts(currentItem);
                specialRow.innerHTML = "<strong>🥚 Egg Tracking</strong><p>" + e.totalEggs + " total eggs (" + e.trays + " trays · " + e.perTray + " eggs/tray) · " + e.displayEggs + " eggs On Display</p>";
              } else if (currentItem.isPowderProduct) {
                const p = getPowderStats(currentItem, false);
                specialRow.innerHTML = "<strong>⚖ Coffee / Powder Scale</strong><p>" + formatDecimal(p.unitAmount) + " " + p.unit + " per stock · " + formatDecimal(p.openRemaining) + " " + p.unit + " left in open stock · −" + formatDecimal(p.serving) + " " + p.unit + " per checkout</p>";
              }
              information.appendChild(specialRow);
            }
            const detailAside = buildSetAsideBadgeText(currentItem);
            if (detailAside) {
              const asideRow = document.createElement("div");
              asideRow.className = "product-aside-detail-box";
              asideRow.innerHTML = "<strong>📦 Set Aside</strong><p>" + detailAside + "</p>";
              information.appendChild(asideRow);
            }
            if (currentItem.hasDefect) {
              const defectBox = document.createElement("div");
              defectBox.className = "product-defect-detail-box";
              const defectTitle = document.createElement("strong");
              defectTitle.textContent = "⚠ " + [currentItem.defectType || "Broken / Defective", currentItem.defectAction ? "· " + currentItem.defectAction : ""].filter(Boolean).join(" ");
              const defectText = document.createElement("p");
              const recNote = currentItem.defectRecommendedAction ? ("Recommended: " + currentItem.defectRecommendedAction + ". ") : "";
              defectText.textContent = recNote + (currentItem.defectDescription || "Marked as broken or defective.");
              defectBox.append(defectTitle, defectText);
              if (can(getCurrentUser()?.role, "product.edit")) {
                const clearDefectBtn = document.createElement("button");
                clearDefectBtn.type = "button";
                clearDefectBtn.className = "button button-soft button-xs detail-clear-defect-btn";
                clearDefectBtn.textContent = "Clear defect status";
                clearDefectBtn.addEventListener("click", async function () {
                  clearDefectBtn.disabled = true;
                  const res = await editItem(currentItem.id, {
                    name: currentItem.name,
                    price: currentItem.price,
                    hasDefect: false,
                    defectType: "",
                    defectAction: "",
                    defectRecommendedAction: "",
                    defectDescription: "",
                    setAsideQuantity: 0,
                    setAsideEggs: 0,
                    setAsideAmount: 0,
                  });
                  if (!res.ok) {
                    notify(res.error || "Could not clear defect status.");
                    clearDefectBtn.disabled = false;
                    return;
                  }
                  renderDetailDialog(res.item || currentItem);
                  render();
                  window.dispatchEvent(new Event("townmart:products-updated"));
                  notify("Defect status cleared for " + currentItem.name + ".");
                });
                defectBox.appendChild(clearDefectBtn);
              }
              information.appendChild(defectBox);
            }
            information.appendChild(tracking);
            if (canRemoveExpired && (curTotal > 0 || (currentItem.isEggProduct && getEggCounts(currentItem).totalEggs > 0))) {
              const actionPanel = document.createElement("div");
              actionPanel.className = "detail-quick-action-panel";
              const panelTitle = document.createElement("strong");
              panelTitle.textContent = "Remove / Defect Action";
              const row1 = document.createElement("div");
              row1.className = "detail-action-grid";
              const dmgSel = document.createElement("select");
              dmgSel.innerHTML = '<option value="">Damage type (optional)</option><option value="Broken">Broken</option><option value="Expired">Expired</option><option value="Defective">Defective</option><option value="Scratched">Scratched</option><option value="Missing parts">Missing parts</option><option value="Packaging damage">Packaging damage</option><option value="Water damage">Water damage</option>';
              const actSel = document.createElement("select");
              actSel.innerHTML = '<option value="Dispose">Dispose</option><option value="Set Aside">Set Aside</option><option value="Return">Return</option><option value="Repair">Repair</option><option value="Discount">Discount</option><option value="Repackage">Repackage</option><option value="Inspect">Inspect</option>';
              row1.append(dmgSel, actSel);
              const recPill = document.createElement("p");
              recPill.className = "defect-recommended-pill";
              recPill.hidden = true;
              dmgSel.addEventListener("change", function () {
                const info = DAMAGE_RECOMMENDED_ACTIONS[dmgSel.value] || null;
                if (info) {
                  recPill.textContent = "Recommended: " + info.recommended;
                  recPill.hidden = false;
                  if (info.defaultAction) actSel.value = info.defaultAction;
                } else {
                  recPill.hidden = true;
                }
              });
              const row2 = document.createElement("div");
              row2.className = "detail-action-qty-row";
              const isEgg = Boolean(currentItem.isEggProduct);
              const isPowder = Boolean(currentItem.isPowderProduct && Number(currentItem.unitAmount || 0) > 0);
              const eggCounts = isEgg ? getEggCounts(currentItem) : null;
              const powderStats = isPowder ? getPowderStats(currentItem, false) : null;
              let unitSel = null;
              if (isEgg || isPowder) {
                unitSel = document.createElement("select");
                unitSel.className = "deduct-unit-select";
                unitSel.innerHTML = isEgg
                  ? '<option value="eggs">Eggs</option><option value="stock">Trays (stock)</option>'
                  : '<option value="stock">Stock (packs)</option><option value="scale">Scale (' + powderStats.unit + ')</option>';
                row2.appendChild(unitSel);
              }
              const qtyInp = document.createElement("input");
              qtyInp.type = "number";
              qtyInp.value = "1";
              const syncDetailBounds = function () {
                const u = unitSel ? unitSel.value : "stock";
                if (isEgg && u === "eggs") {
                  qtyInp.min = "1"; qtyInp.max = String(eggCounts.totalEggs); qtyInp.step = "1";
                } else if (isPowder && u === "scale") {
                  qtyInp.min = "0.01"; qtyInp.max = String(powderStats.totalRemaining); qtyInp.step = "any";
                } else {
                  qtyInp.min = "1"; qtyInp.max = String(curTotal); qtyInp.step = "1";
                }
              };
              syncDetailBounds();
              unitSel?.addEventListener("change", syncDetailBounds);
              const applyBtn = document.createElement("button");
              applyBtn.type = "button";
              applyBtn.className = "button button-remove button-sm";
              applyBtn.textContent = "Apply";
              const actionErr = document.createElement("p");
              actionErr.className = "form-message";
              applyBtn.addEventListener("click", async function () {
                actionErr.textContent = "";
                const u = unitSel ? unitSel.value : "stock";
                const q = Number(qtyInp.value);
                const maxV = Number(qtyInp.max || 0);
                const valid = u === "scale" ? (Number.isFinite(q) && q > 0 && q <= maxV) : (Number.isInteger(q) && q >= 1 && q <= maxV);
                if (!valid) {
                  actionErr.textContent = "Enter a valid amount up to " + maxV + ".";
                  return;
                }
                const dmg = dmgSel.value || "";
                const act = actSel.value || "Dispose";
                const rec = dmg && DAMAGE_RECOMMENDED_ACTIONS[dmg] ? DAMAGE_RECOMMENDED_ACTIONS[dmg].recommended : "";
                const reasonStr = [dmg || "Stock adjustment", "[" + act + "]"].join(" ");
                applyBtn.disabled = true;
                const res = await adjustStock(currentItem.id, q, "OUT", "", undefined, reasonStr, {
                  unitType: u,
                  defectType: dmg,
                  defectAction: act,
                  defectRecommendedAction: rec,
                });
                applyBtn.disabled = false;
                if (!res.ok) {
                  actionErr.textContent = res.error || "Could not apply action.";
                  return;
                }
                const refreshed = getItems(activeBusinessId()).find(function (p) { return p.id === currentItem.id; }) || currentItem;
                renderDetailDialog(refreshed);
                render();
                window.dispatchEvent(new Event("townmart:products-updated"));
                notify(act + " applied to " + currentItem.name + ".");
              });
              row2.append(qtyInp, applyBtn);
              actionPanel.append(panelTitle, row1, recPill, row2, actionErr);
              information.appendChild(actionPanel);
            }
            if (isMenuBusiness()) {
              dialog.append(heading, stock, information);
            } else {
              dialog.append(heading, priceDetail, stock, information);
            }
          };
          renderDetailDialog(item);
          document.body.appendChild(dialog);
          dialog.addEventListener("close", function () { dialog.remove(); });
          dialog.showModal();
        };
        card.addEventListener("click", openProductDetails);
        card.addEventListener("keydown", function (event) {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openProductDetails(event);
          }
        });
        grid.appendChild(card);
      });
      if (products.length && !visible.length) {
        empty.hidden = false;
        empty.querySelector("h2").textContent = "No matching products";
        empty.querySelector("p").textContent = "Try another search or category.";
        const addBtn = document.getElementById("staffEmptyAddProductButton");
        if (addBtn) addBtn.hidden = true;
      } else if (!products.length) {
        empty.querySelector("h2").textContent = "No products yet";
        empty.querySelector("p").textContent = "Add a product to inventory to get started.";
        const addBtn = document.getElementById("staffEmptyAddProductButton");
        if (addBtn) addBtn.hidden = false;
      }
      grid.classList.toggle("compact-grid", Boolean(read(keys.preferences, {}).compactCards));
      renderPaginationBar(paginationBar, visible.length, currentPage, PAGE_SIZE, function (nextPage) {
        currentPage = nextPage;
        render();
        grid.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }

    const staffProductController = initSharedProductDialog(function () {
      render();
      window.dispatchEvent(new Event("townmart:products-updated"));
    });
    document.getElementById("openStaffProductButton")?.addEventListener("click", function () {
      staffProductController?.openForAdd();
    });
    document.getElementById("staffEmptyAddProductButton")?.addEventListener("click", function () {
      staffProductController?.openForAdd();
    });

    const staffMoveDialog = document.getElementById("moveToProductsDialog");
    const staffMoveForm = document.getElementById("moveToProductsForm");
    if (staffMoveDialog && staffMoveForm) {
      const closeStaffMove = function () { staffMoveDialog.close(); staffMoveForm.reset(); };
      document.getElementById("closeMoveToProductsButton")?.addEventListener("click", closeStaffMove);
      document.getElementById("cancelMoveToProductsButton")?.addEventListener("click", closeStaffMove);
      staffMoveForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        const itemId = staffMoveDialog.dataset.itemId || "";
        const qty = Number(document.getElementById("moveToProductsQuantity").value);
        const err = document.getElementById("moveToProductsError");
        const btn = document.getElementById("confirmMoveToProductsButton");
        btn.disabled = true;
        const result = await moveInventoryStockToProducts(itemId, qty);
        btn.disabled = false;
        if (!result.ok) { err.textContent = result.error; return; }
        closeStaffMove();
        render();
        window.dispatchEvent(new Event("townmart:products-updated"));
        notify(qty + " units moved to On Display.");
      });
    }

    stockForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const quantity = Number(document.getElementById("staffStockMovementQuantity").value);
      const error = document.getElementById("staffStockMovementError");
      const submit = document.getElementById("saveStaffStockMovementButton");
      const current = getItems(activeBusinessId()).find(function (item) { return item.id === stockProductId; });
      if (!current || !Number.isInteger(quantity) || quantity < 1 || (stockDirection === "OUT" && quantity > Number(current.quantity || 0)) || (stockDirection === "IN" && Number(current.quantity || 0) + quantity > 100000)) {
        error.textContent = stockDirection === "OUT" ? "Enter a whole quantity up to the available total stock." : "Enter a whole quantity that keeps stock at or below 100,000.";
        return;
      }
      const expiryVal = stockDirection === "IN" && !isOtherCategory(current.category)
        ? document.getElementById("staffStockExpiryDate").value
        : "";
      const lowStockVal = stockDirection === "IN" ? document.getElementById("staffStockLowStock")?.value : undefined;
      const isPowder = Boolean(stockDirection === "IN" && !current.isEggProduct && current.isPowderProduct && Number(current.unitAmount || 0) > 0);
      const powderStats = isPowder ? getPowderStats(current, false) : null;
      const customPackAmt = isPowder ? Number(document.getElementById("staffStockCustomAmount")?.value || 0) : 0;
      const customPackUnitSel = document.getElementById("staffStockCustomUnit");
      const customPackUnit = (isPowder && customPackUnitSel && customPackUnitSel.value) ? customPackUnitSel.value : (powderStats ? powderStats.unit : "g");
      const useCustomScale = Boolean(isPowder && Number.isFinite(customPackAmt) && customPackAmt > 0);
      const customAddedBase = useCustomScale
        ? Math.round(quantity * convertMeasurementUnit(customPackAmt, customPackUnit, powderStats.unit) * 1000) / 1000
        : 0;
      const submitQty = useCustomScale ? customAddedBase : quantity;
      const addUnitType = useCustomScale ? "scale" : "stock";
      if (stockDirection === "IN") {
        const addLabel = useCustomScale
          ? ("+" + quantity + " × " + formatDecimal(customPackAmt) + " " + customPackUnit + " (+" + formatDecimal(customAddedBase) + " " + powderStats.unit + ")")
          : isPowder
            ? ("+" + quantity + " stock (+" + formatDecimal(quantity * powderStats.unitAmount) + " " + powderStats.unit + ")")
            : ("+" + quantity + " units");
        const newTotalLabel = isPowder
          ? (formatDecimal(Math.round((powderStats.totalRemaining + (useCustomScale ? customAddedBase : quantity * powderStats.unitAmount)) * 1000) / 1000) + " " + powderStats.unit + " total")
          : ((Number(current.quantity || 0) + quantity) + " units");
        const ok = await showConfirmModal({
          eyebrow: "REVIEW STOCK DELIVERY",
          title: "Confirm stock addition",
          message: "Review the details below before adding this batch to inventory.",
          confirmLabel: "Confirm & Add Stock",
          details: [
            { label: isMenuBusiness() ? "Item" : "Product", value: current.name },
            { label: "Quantity to add", value: addLabel },
            { label: "New total stock", value: newTotalLabel },
            { label: "Low stock reminder", value: "≤ " + (lowStockVal !== undefined && lowStockVal !== "" ? lowStockVal : (current.lowStockThreshold ?? 5)) + " units" },
            { label: "Expiry date", value: isOtherCategory(current.category) ? "No expiry (Other category)" : (expiryVal || "No expiry date set") },
          ],
        });
        if (!ok) return;
      }
      submit.disabled = true;
      const result = await adjustStock(stockProductId, submitQty, stockDirection, expiryVal, lowStockVal, "", { unitType: addUnitType });
      submit.disabled = false;
      if (!result.ok) { error.textContent = result.error; return; }
      stockDialog.close();
      render();
      window.dispatchEvent(new Event("townmart:products-updated"));
      notify((stockDirection === "OUT" ? "Removed " : "Added ") + quantity + " units of " + result.item.name + ".");
    });
    search.addEventListener("input", debounceFn(function () { currentPage = 1; render(); }, 120));
    window.addEventListener("townmart:categories-updated", render);
    window.addEventListener("townmart:products-updated", render);
    window.addEventListener("townmart:business-data-updated", render);
    updateSharedProfile();
    render();
  }

  function initStaffRequest() {
    const form = document.querySelector(".staff-request-form");
    if (!form) return;
    const button = document.getElementById("submitStaffRequestButton");
    const photoInput = document.getElementById("staffRequestPhotoInput");
    const photoLabel = document.querySelector(".staff-request-photo");
    const photoPreview = document.getElementById("staffRequestPhotoPreview");
    let requestPhoto = "";
    let photoProcessing = false;
    let requestSaving = false;
    function clearRequestPhoto() {
      requestPhoto = "";
      if (photoInput) photoInput.value = "";
      if (photoPreview) {
        photoPreview.hidden = true;
        photoPreview.removeAttribute("src");
      }
      photoLabel?.classList.remove("has-photo");
    }
    photoInput?.addEventListener("change", function () {
      const file = photoInput.files && photoInput.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/") || file.size > 8000000) {
        notify("Choose an image smaller than 8 MB.");
        clearRequestPhoto();
        return;
      }
      photoProcessing = true;
      button.disabled = true;
      const reader = new FileReader();
      reader.onerror = function () {
        photoProcessing = false;
        button.disabled = false;
        notify("Could not read that image. Try another photo.");
        clearRequestPhoto();
      };
      reader.onload = function () {
        adjustPhoto(String(reader.result || ""))
          .then(function (adjusted) {
            return adjusted ? compressImage(adjusted, 800, 0.68) : null;
          })
          .then(function (compressed) {
            if (compressed == null) return;
            if (compressed.length > 850000) {
              throw new Error("That photo is too large after compression. Choose a smaller image.");
            }
            requestPhoto = compressed;
            photoPreview.src = compressed;
            photoPreview.hidden = false;
            photoLabel.classList.add("has-photo");
          })
          .catch(function (error) {
            clearRequestPhoto();
            notify(error.message || "Could not prepare that image. Try another photo.");
          })
          .finally(function () {
            photoProcessing = false;
            button.disabled = false;
          });
      };
      reader.readAsDataURL(file);
    });
    form.addEventListener("reset", clearRequestPhoto);
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (requestSaving) return;
      if (photoProcessing) {
        notify("Wait for the photo to finish loading.");
        return;
      }
      if (!can(getCurrentUser()?.role, "request.create")) {
        notify("You don't have access to submit reports.");
        return;
      }
      requestSaving = true;
      button.disabled = true;
      const type = document.getElementById("staffRequestTypeSelect").value;
      const details = document
        .getElementById("staffRequestDetailsInput")
        .value.trim();
      if (!type || !details) {
        notify("Choose a report type and enter details.");
        requestSaving = false;
        button.disabled = false;
        return;
      }
      const user = getCurrentUser();
      const request = {
        id: makeId(),
        businessId: activeBusinessId(),
        userId: user.id,
        userName: user.name || user.username,
        name: user.name || user.username,
        type: type,
        product: details,
        quantity: 1,
        photo: requestPhoto,
        status: "pending",
        date: new Date().toISOString(),
      };
      try {
        let storedRemotely = false;
        if (typeof window.saveRequestToFirestore === "function") {
          storedRemotely = Boolean(await window.saveRequestToFirestore(request.businessId, request));
        }
        if (!storedRemotely) {
          const requests = read("townMartRequests", []);
          requests.unshift(request);
          if (!write("townMartRequests", requests)) throw new Error("Could not save the request on this device.");
        }
        appendAction("STOCK_REQUESTED", type + " · " + details, user);
        form.reset();
        notify("Report sent.");
      } catch (error) {
        notify(error.message || "Could not send the report. Check your connection and try again.");
      } finally {
        requestSaving = false;
        button.disabled = false;
      }
    });
  }

  function initHistory() {
    const list = document.getElementById("historyList");
    if (!list) return;
    const empty = document.getElementById("emptyHistory");
    const from = document.getElementById("historyDateFrom");
    const to = document.getElementById("historyDateTo");
    const actionFilter = document.getElementById("historyTypeSelect");
    const userFilter = document.getElementById("historyUserFilter");
    const search = document.getElementById("historySearchInput");
    const more = document.getElementById("historyLoadMore");
    const paginationBar = document.getElementById("historyPagination");
    const downloadButton = document.getElementById("historyDownloadButton");
    let filteredRows = [];
    let salesForExport = [];
    let currentPage = 1;
    const PAGE_SIZE = 10;
    const dayInManila = function (value) {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Manila",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(value));
    };
    function render() {
      const history = read(keys.history, []);
      const sales = read(keys.sales, []);
      salesForExport = sales;
      const checkoutRows = sales.map(function (sale) {
        const entry = history.find(function (item) {
          return item.saleId === sale.id;
        });
        return entry || {
          id: "sale-" + sale.id,
          saleId: sale.id,
          businessId: sale.businessId,
          userName: sale.userName,
          role: sale.role,
          action: "CHECKOUT",
          timestamp: sale.timestamp,
          details: (sale.items || []).map(function (item) {
            return (item.nameSnapshot || item.name || "Product") + " × " + item.qty;
          }).join(", ") + " · " + moneyCents(sale.totalCents || Math.round(Number(sale.total || 0) * 100)),
        };
      });
      const all = history.concat(checkoutRows.filter(function (saleRow) {
        return !history.some(function (entry) {
          return entry.saleId === saleRow.saleId ||
            (entry.action === "CHECKOUT" && entry.timestamp === saleRow.timestamp);
        });
      }))
        .filter(function (entry) {
          return !entry.businessId || entry.businessId === activeBusinessId();
        })
        .sort(function (a, b) {
          return (
            new Date(b.timestamp || b.date) - new Date(a.timestamp || a.date)
          );
        });
      const actions = Array.from(
        new Set(
          all.map(function (entry) {
            return (
              entry.action ||
              (entry.type === "added" ? "STOCK_ADDED" : "PRODUCT_DELETED")
            );
          }),
        ),
      ).sort();
      const previousAction = actionFilter.value;
      actionFilter.replaceChildren();
      const allAction = document.createElement("option");
      allAction.value = "";
      allAction.textContent = "All actions";
      actionFilter.appendChild(allAction);
      actions.forEach(function (action) {
        const option = document.createElement("option");
        option.value = action;
        option.textContent = action.replaceAll("_", " ");
        actionFilter.appendChild(option);
      });
      actionFilter.value = actions.includes(previousAction)
        ? previousAction
        : "";
      const users = Array.from(
        new Set(
          all.map(function (entry) {
            return entry.userName || entry.actor || "Admin";
          }),
        ),
      ).sort();
      const previousUser = userFilter.value;
      userFilter.replaceChildren();
      const allUsers = document.createElement("option");
      allUsers.value = "";
      allUsers.textContent = "All users";
      userFilter.appendChild(allUsers);
      users.forEach(function (user) {
        const option = document.createElement("option");
        option.value = user;
        option.textContent = user;
        userFilter.appendChild(option);
      });
      userFilter.value = users.includes(previousUser) ? previousUser : "";
      const query = search.value.trim().toLowerCase();
      const filtered = all.filter(function (entry) {
        const timestamp = entry.timestamp || entry.date;
        const date = dayInManila(timestamp);
        const action =
          entry.action ||
          (entry.type === "added" ? "STOCK_ADDED" : "PRODUCT_DELETED");
        const user = entry.userName || entry.actor || "Admin";
        const details = entry.details || entry.name || "Inventory updated";
        return (
          (!from.value || date >= from.value) &&
          (!to.value || date <= to.value) &&
          (!actionFilter.value || action === actionFilter.value) &&
          (!userFilter.value || user === userFilter.value) &&
          (!query ||
            (action + " " + user + " " + details).toLowerCase().includes(query))
        );
      });
      const deduped = [];
      filtered.forEach(function (entry) {
        const ts = new Date(entry.timestamp || entry.date || 0).getTime();
        const sig = (entry.action || "") + "|" + (entry.userName || entry.actor || "") + "|" + (entry.details || entry.name || "");
        const isDup = deduped.some(function (prev) {
          const prevSig = (prev.action || "") + "|" + (prev.userName || prev.actor || "") + "|" + (prev.details || prev.name || "");
          if (prevSig !== sig) return false;
          const prevTs = new Date(prev.timestamp || prev.date || 0).getTime();
          return Number.isFinite(ts) && Number.isFinite(prevTs) && Math.abs(ts - prevTs) <= 10000;
        });
        if (!isDup) deduped.push(entry);
      });
      filteredRows = deduped;
      const totalPages = Math.max(1, Math.ceil(deduped.length / PAGE_SIZE));
      if (currentPage > totalPages) currentPage = totalPages;
      const visible = deduped.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
      list.replaceChildren();
      visible.forEach(function (entry) {
        const isDefect = /\bdefect(?:ive)?\b/i.test(
          (entry.details || "") + " " + (entry.action || "") + " " + (entry.name || ""),
        );
        const row = document.createElement("article");
        row.className = "history-row" + (isDefect ? " is-defect" : "");
        const badge = document.createElement("span");
        badge.className = "history-product-badge" + (isDefect ? " is-defect" : "");
        badge.textContent = isDefect
          ? "⚠"
          : entry.action === "CHECKOUT"
            ? "$"
            : entry.action === "STOCK_ADDED" || entry.type === "added"
              ? "+"
              : entry.action === "STOCK_DEDUCTED"
                ? "−"
              : "•";
        const detail = document.createElement("div");
        detail.className = "history-product-name";
        const title = document.createElement("strong");
        title.textContent = (
          entry.action ||
          entry.type ||
          "Activity"
        ).replaceAll("_", " ");
        if (isDefect) {
          const pill = document.createElement("span");
          pill.className = "history-defect-pill";
          pill.textContent = "⚠ Defect";
          title.appendChild(pill);
        }
        const subtitle = document.createElement("small");
        subtitle.textContent =
          entry.details || entry.name || "Inventory updated";
        detail.append(title, subtitle);
        const actor = document.createElement("span");
        actor.className = "history-actor";
        actor.textContent =
          (entry.userName || entry.actor || "Admin") +
          " · " +
          (entry.role || "Admin");
        const date = document.createElement("time");
        date.className = "history-date";
        date.dateTime = entry.timestamp || entry.date;
        date.textContent = formatDateManila(entry.timestamp || entry.date);
        row.append(badge, detail, actor, date);
        list.appendChild(row);
      });
      empty.hidden = visible.length > 0;
      empty.querySelector("h2").textContent = deduped.length
        ? "No matching activity"
        : "No activity yet";
      empty.querySelector("p").textContent = deduped.length
        ? "Try another date or filter."
        : "Actions for this business will appear here.";
      if (more) more.hidden = true;
      renderPaginationBar(paginationBar, deduped.length, currentPage, PAGE_SIZE, function (nextPage) {
        currentPage = nextPage;
        render();
        list.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
    downloadButton.addEventListener("click", function () {
      const rows = filteredRows.flatMap(function (entry) {
        const action = entry.action || (entry.type === "added" ? "STOCK_ADDED" : entry.type || "Activity");
        const sale = action === "CHECKOUT" && entry.saleId
          ? salesForExport.find(function (item) { return item.id === entry.saleId; })
          : action === "CHECKOUT"
            ? salesForExport.find(function (item) { return item.timestamp === (entry.timestamp || entry.date); })
            : null;
        const common = [action, entry.userName || entry.actor || "Admin", entry.role || "Admin", formatDateManila(entry.timestamp || entry.date)];
        if (sale?.items?.length) return sale.items.map(function (item) {
          const qty = Number(item.qty || item.quantity || 0);
          const unit = Number(item.unitPriceCents ?? item.priceCents ?? Math.round(Number(item.unitPrice ?? item.price ?? 0) * 100));
          const subtotal = Number(item.subtotalCents ?? item.lineTotalCents ?? unit * qty);
          return [common[0], item.nameSnapshot || item.name || item.item?.name || "Product", qty, moneyCents(unit), moneyCents(subtotal), moneyCents(sale.totalCents || 0), common[1], common[2], common[3]];
        });
        return [[action, entry.details || entry.name || "Inventory updated", "", "", "", "", common[1], common[2], common[3]]];
      });
      const quote = function (value) { return '"' + String(value ?? "").replaceAll('"', '""') + '"'; };
      const csv = [["Action", "Details / Product", "Quantity", "Unit Price", "Line Total", "Sale Total", "User", "Role", "Date"], ...rows]
        .map(function (row) { return row.map(quote).join(","); }).join("\r\n");
      const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "town-mart-history.csv";
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
    });
    [from, to, actionFilter, userFilter].forEach(function (control) {
      control.addEventListener("change", function () {
        currentPage = 1;
        render();
      });
    });
    search.addEventListener("input", function () {
      currentPage = 1;
      render();
    });
    more.addEventListener("click", function () {
      currentPage += 1;
      render();
    });
    window.addEventListener("storage", function (event) {
      if (event.key === stateKey) render();
    });
    window.addEventListener("townmart:business-data-updated", render);
    updateSharedProfile();
    render();
  }

  // Compress an image data URL to fit within Firestore's 1MB document limit.
  function compressImage(dataUrl, maxWidth, quality) {
    return new Promise(function (resolve) {
      if (!dataUrl) {
        resolve("");
        return;
      }
      const img = new Image();
      img.onload = function () {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = function () {
        resolve(dataUrl);
      };
      img.src = dataUrl;
    });
  }

  function adjustPhoto(dataUrl) {
    return new Promise(function (resolve, reject) {
      const image = new Image();
      image.onerror = function () { reject(new Error("Could not open that photo.")); };
      image.onload = function () {
        const dialog = document.createElement("dialog");
        dialog.className = "app-dialog photo-adjust-dialog";
        dialog.innerHTML = '<div class="dialog-heading"><div><p class="eyebrow">PHOTO ADJUSTMENT</p><h2>Fit your picture</h2></div><button class="dialog-close" type="button" aria-label="Close">×</button></div><p class="form-note">Drag to reposition and use the slider to zoom.</p><canvas class="photo-adjust-canvas" width="640" height="640" aria-label="Picture crop preview"></canvas><label class="form-field photo-zoom-label">Zoom<input class="photo-zoom" type="range" min="1" max="3" step="0.01" value="1"></label><div class="dialog-actions"><button class="button button-cancel photo-cancel" type="button">Cancel</button><button class="button button-primary photo-apply" type="button">Use picture</button></div>';
        document.body.appendChild(dialog);
        const canvas = dialog.querySelector("canvas");
        const ctx = canvas.getContext("2d");
        const zoomInput = dialog.querySelector(".photo-zoom");
        const baseScale = Math.max(canvas.width / image.width, canvas.height / image.height);
        let zoom = 1;
        let offsetX = 0;
        let offsetY = 0;
        let pointer = null;
        let result = null;
        function draw() {
          const width = image.width * baseScale * zoom;
          const height = image.height * baseScale * zoom;
          const x = Math.max(canvas.width - width, Math.min(0, (canvas.width - width) / 2 + offsetX));
          const y = Math.max(canvas.height - height, Math.min(0, (canvas.height - height) / 2 + offsetY));
          offsetX = x - (canvas.width - width) / 2;
          offsetY = y - (canvas.height - height) / 2;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(image, x, y, width, height);
        }
        function finish(value) {
          result = value;
          dialog.close();
        }
        canvas.addEventListener("pointerdown", function (event) {
          pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
          canvas.setPointerCapture(event.pointerId);
        });
        canvas.addEventListener("pointermove", function (event) {
          if (!pointer || pointer.id !== event.pointerId) return;
          const scale = canvas.width / canvas.getBoundingClientRect().width;
          offsetX += (event.clientX - pointer.x) * scale;
          offsetY += (event.clientY - pointer.y) * scale;
          pointer.x = event.clientX;
          pointer.y = event.clientY;
          draw();
        });
        canvas.addEventListener("pointerup", function () { pointer = null; });
        canvas.addEventListener("pointercancel", function () { pointer = null; });
        zoomInput.addEventListener("input", function () {
          zoom = Number(zoomInput.value);
          draw();
        });
        dialog.querySelector(".dialog-close").addEventListener("click", function () { finish(null); });
        dialog.querySelector(".photo-cancel").addEventListener("click", function () { finish(null); });
        dialog.querySelector(".photo-apply").addEventListener("click", function () {
          finish(canvas.toDataURL("image/jpeg", 0.86));
        });
        dialog.addEventListener("close", function () {
          dialog.remove();
          if (!result) { resolve(null); return; }
          resolve(result);
        }, { once: true });
        draw();
        dialog.showModal();
      };
      image.src = dataUrl;
    });
  }

  function initSharedProductDialog(onSaved) {
    const productDialog = document.getElementById("productDialog");
    const productForm = document.getElementById("productForm");
    if (!productDialog || !productForm) return null;
    const productPhotoInput = document.getElementById("productPhotoInput");
    const productPhotoPreview = document.getElementById("productPhotoPreview");
    const productPhotoHint = document.getElementById("productPhotoHint");
    const productFormMessage = document.getElementById("productFormMessage");
    const categoryInput = document.getElementById("productCategoryInput");
    const subCategoryInput = document.getElementById("productSubCategoryInput");
    const nameInput = document.getElementById("productNameInput");
    const suggestionsDatalist = document.getElementById("productItemSuggestions");
    const suggestionChips = document.getElementById("productSuggestionChips");
    const lowStockInput = document.getElementById("productLowStockInput");
    const expiryField = document.getElementById("productExpiryField");
    const expiryInput = document.getElementById("productExpiryDateInput");
    const noExpiryNote = document.getElementById("productNoExpiryNote");
    const defectCheck = document.getElementById("productDefectCheck");
    const defectWrap = document.getElementById("productDefectDescriptionWrap");
    const defectDescInput = document.getElementById("productDefectDescription");
    const defectTypeSelect = document.getElementById("productDefectTypeSelect");
    const defectRecommendedBadge = document.getElementById("productDefectRecommendedBadge");
    const defectActionSelect = document.getElementById("productDefectActionSelect");
    const defectUnitWrap = document.getElementById("productDefectUnitWrap");
    const defectUnitSelect = document.getElementById("productDefectUnitSelect");
    const defectQtyInput = document.getElementById("productDefectQuantityInput");
    const defectQtyLabel = document.getElementById("productDefectQtyLabel");
    const qtyInputEl = document.getElementById("productQuantityInput");
    const eggOptionsWrap = document.getElementById("productEggOptionsWrap");
    const isEggCheck = document.getElementById("productIsEggCheck");
    const eggDetailsWrap = document.getElementById("productEggDetailsWrap");
    const eggsPerTrayInput = document.getElementById("productEggsPerTrayInput");
    const eggPriceInput = document.getElementById("productEggPriceInput");
    const priceInputEl = document.getElementById("productPriceInput");
    const priceLabelEl = document.getElementById("productPriceLabel");
    const totalEggsPreview = document.getElementById("productTotalEggsPreview");
    const toggleInlineCatBtn = document.getElementById("toggleInlineCategoryBtn");
    const inlineCatWrap = document.getElementById("inlineAddCategoryWrap");
    const inlineCatInput = document.getElementById("inlineNewCategoryInput");
    const saveInlineCatBtn = document.getElementById("saveInlineCategoryBtn");
    const scaleToggleWrap = document.getElementById("productScaleToggleWrap");
    const isMeasuredCheck = document.getElementById("productIsMeasuredCheck");
    const powderOptionsWrap = document.getElementById("productPowderOptionsWrap");
    const measurementUnitInput = document.getElementById("productMeasurementUnitInput");
    const unitAmountInput = document.getElementById("productUnitAmountInput");
    const checkoutDeductionInput = document.getElementById("productCheckoutDeductionInput");
    const deductionUnitInput = document.getElementById("productDeductionUnitInput");
    const deductionLabelText = document.getElementById("productDeductionLabelText");
    const powderPreview = document.getElementById("productPowderPreview");

    let photoData = "";
    let editingProductId = "";
    let productSaving = false;

    function syncSpecialPreviews() {
      const cat = categoryInput ? categoryInput.value : "";
      const isEgg = Boolean(eggOptionsWrap && !eggOptionsWrap.hidden && isEggCheck && isEggCheck.checked);
      const isPowder = Boolean(!isEgg && ((isMenuBusiness() && isPowderCategory(cat)) || (isMeasuredCheck && isMeasuredCheck.checked)));
      if (powderOptionsWrap) powderOptionsWrap.hidden = !isPowder;
      if (unitAmountInput) unitAmountInput.required = isPowder;
      if (eggDetailsWrap) eggDetailsWrap.hidden = !isEgg;
      const trays = Math.max(0, Number(qtyInputEl?.value || 0));
      const perTray = Math.max(1, Math.floor(Number(eggsPerTrayInput?.value || 30)));
      if (priceLabelEl) {
        priceLabelEl.textContent = isEgg
          ? "Price per tray (PHP)"
          : (isMenuBusiness() ? "Item / Ingredient price (PHP)" : "Selling price (PHP)");
      }
      if (eggPriceInput && isEgg) {
        const trayPrice = Number(priceInputEl?.value || 0);
        eggPriceInput.placeholder = trayPrice > 0
          ? "Auto: ₱" + (Math.round((trayPrice / perTray) * 100) / 100).toFixed(2)
          : "Auto from tray";
      }
      if (totalEggsPreview) {
        const rawEggs = trays * perTray;
        const dChecked = Boolean(defectCheck && defectCheck.checked);
        const dAct = defectActionSelect ? defectActionSelect.value : "";
        const dQty = Math.max(0, Number(defectQtyInput?.value || 0));
        const dUnit = defectUnitSelect ? defectUnitSelect.value : "stock";
        if (dChecked && ["Dispose", "Return", "Set Aside"].includes(dAct) && dQty > 0) {
          const deductedEggs = dUnit === "eggs" ? Math.min(rawEggs, Math.floor(dQty)) : Math.min(rawEggs, Math.floor(dQty) * perTray);
          const netEggs = Math.max(0, rawEggs - deductedEggs);
          const netTrays = netEggs > 0 ? Math.ceil(netEggs / perTray) : 0;
          totalEggsPreview.textContent = netEggs + " eggs (" + netTrays + (netTrays === 1 ? " tray" : " trays") + ") after " + dAct + " of " + deductedEggs + " eggs";
        } else {
          totalEggsPreview.textContent = rawEggs + " eggs (" + trays + (trays === 1 ? " tray" : " trays") + ")";
        }
      }
      if (powderPreview && isPowder) {
        const unit = measurementUnitInput ? measurementUnitInput.value : "g";
        const amt = Number(unitAmountInput?.value || 0);
        const rawDed = Number(checkoutDeductionInput?.value || 0);
        const dedUnit = (deductionUnitInput && deductionUnitInput.value) ? deductionUnitInput.value : unit;
        if (rawDed > 0) {
          const convertedDed = convertMeasurementUnit(rawDed, dedUnit, unit);
          const sameUnit = dedUnit.toLowerCase() === unit.toLowerCase();
          const usesText = amt > 0 && convertedDed > 0
            ? " · ~" + Math.floor((amt + 0.0001) / convertedDed) + " uses per " + formatDecimal(amt) + " " + unit + " stock."
            : " (enter amount per stock to see uses/stock).";
          if (sameUnit) {
            powderPreview.textContent = "Deducts " + formatDecimal(rawDed) + " " + unit + " per use" + usesText;
          } else {
            powderPreview.textContent = formatDecimal(rawDed) + " " + dedUnit + " = " + formatDecimal(convertedDed) + " " + unit + " deducted per use" + usesText;
          }
        } else if (isMenuBusiness()) {
          powderPreview.textContent = amt > 0
            ? "Each stock contains " + formatDecimal(amt) + " " + unit + ". Set a default deduction above (e.g. 2 tbsp) or specify per recipe in Products."
            : "Enter the total amount per stock (e.g. 300 " + unit + ") and optional default deduction (e.g. 2 tbsp).";
        } else {
          const prefs = read(keys.preferences, {});
          const ded = Number(prefs.powderCheckoutAmount || 5);
          powderPreview.textContent = amt > 0
            ? "Each checkout deducts " + formatDecimal(ded) + " " + unit + " (Settings default) until " + formatDecimal(amt) + " " + unit + " drains 1 stock (" + Math.ceil(amt / Math.max(0.01, ded)) + " uses/stock)."
            : "Enter the amount per stock (e.g. 20 " + unit + ") to track checkout servings.";
        }
      }
      if (defectUnitWrap && defectUnitSelect && defectQtyLabel && defectQtyInput) {
        if (isEgg) {
          defectUnitWrap.hidden = false;
          const prev = defectUnitSelect.value;
          defectUnitSelect.innerHTML = '<option value="eggs">Individual eggs</option><option value="stock">Trays (stock)</option>';
          defectUnitSelect.value = prev === "stock" ? "stock" : "eggs";
          defectQtyLabel.textContent = defectUnitSelect.value === "eggs" ? "Affected eggs" : "Affected trays";
          defectQtyInput.step = "1";
        } else if (isPowder) {
          const unit = measurementUnitInput ? measurementUnitInput.value : "g";
          defectUnitWrap.hidden = false;
          const prev = defectUnitSelect.value;
          defectUnitSelect.innerHTML = '<option value="stock">Stock (packs)</option><option value="scale">Scale (' + unit + ')</option>';
          defectUnitSelect.value = prev === "scale" ? "scale" : "stock";
          defectQtyLabel.textContent = defectUnitSelect.value === "scale" ? ("Affected " + unit) : "Affected stock";
          defectQtyInput.step = defectUnitSelect.value === "scale" ? "any" : "1";
        } else {
          defectUnitWrap.hidden = true;
          defectUnitSelect.innerHTML = '<option value="stock">Stock</option>';
          defectUnitSelect.value = "stock";
          defectQtyLabel.textContent = "Affected stock";
          defectQtyInput.step = "1";
        }
      }
    }

    function syncDefectRecommended() {
      const dmg = defectTypeSelect ? defectTypeSelect.value : "";
      const info = DAMAGE_RECOMMENDED_ACTIONS[dmg] || null;
      if (defectRecommendedBadge) {
        if (info) {
          defectRecommendedBadge.textContent = "Recommended: " + info.recommended;
          defectRecommendedBadge.hidden = false;
        } else {
          defectRecommendedBadge.textContent = "";
          defectRecommendedBadge.hidden = true;
        }
      }
      if (info && defectActionSelect && info.defaultAction) {
        defectActionSelect.value = info.defaultAction;
      }
    }

    function syncDefectUi() {
      const checked = Boolean(defectCheck && defectCheck.checked);
      if (defectWrap) defectWrap.hidden = !checked;
      if (!checked) {
        if (defectDescInput) defectDescInput.value = "";
        if (defectTypeSelect) defectTypeSelect.value = "";
        if (defectQtyInput) defectQtyInput.value = "0";
        if (defectRecommendedBadge) defectRecommendedBadge.hidden = true;
      } else {
        syncDefectRecommended();
        syncSpecialPreviews();
      }
    }
    defectCheck?.addEventListener("change", syncDefectUi);
    defectTypeSelect?.addEventListener("change", syncDefectRecommended);
    defectActionSelect?.addEventListener("change", syncSpecialPreviews);
    defectQtyInput?.addEventListener("input", syncSpecialPreviews);
    defectUnitSelect?.addEventListener("change", syncSpecialPreviews);
    isEggCheck?.addEventListener("change", syncSpecialPreviews);
    isMeasuredCheck?.addEventListener("change", syncSpecialPreviews);
    eggsPerTrayInput?.addEventListener("input", syncSpecialPreviews);
    priceInputEl?.addEventListener("input", syncSpecialPreviews);
    qtyInputEl?.addEventListener("input", syncSpecialPreviews);
    measurementUnitInput?.addEventListener("change", syncSpecialPreviews);
    unitAmountInput?.addEventListener("input", syncSpecialPreviews);
    checkoutDeductionInput?.addEventListener("input", syncSpecialPreviews);
    deductionUnitInput?.addEventListener("change", syncSpecialPreviews);

    function syncCustomCategoriesIntoSelect() {
      if (!categoryInput) return;
      const prevVal = categoryInput.value;
      const baseCats = isMenuBusiness() ? Object.keys(MENU_INVENTORY_CATEGORY_CATALOG) : PRODUCT_CATEGORIES;
      const customCats = (getActiveBusiness()?.categories || []).map(function (c) {
        return typeof c === "string" ? c : c?.name;
      }).filter(Boolean);
      const seen = new Set();
      categoryInput.replaceChildren();
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = "Choose category";
      categoryInput.appendChild(placeholder);
      const ordered = [];
      baseCats.forEach(function (name) {
        if (name === "Other") return;
        const k = name.trim().toLowerCase();
        if (!seen.has(k)) { seen.add(k); ordered.push(name); }
      });
      customCats.forEach(function (name) {
        const k = name.trim().toLowerCase();
        if (!seen.has(k)) { seen.add(k); ordered.push(name); }
      });
      if (!seen.has("other")) ordered.push("Other");
      ordered.forEach(function (catName) {
        const opt = document.createElement("option");
        opt.value = catName;
        opt.textContent = catName;
        categoryInput.appendChild(opt);
      });
      if (prevVal && Array.from(categoryInput.options).some(function (o) { return o.value === prevVal; })) {
        categoryInput.value = prevVal;
      }
    }

    function syncDialogLabelsForBusinessType(isEdit) {
      const menuMode = isMenuBusiness();
      const nameLabel = productForm.querySelector('label[for="productNameInput"]');
      if (nameLabel && nameLabel.firstChild && nameLabel.firstChild.nodeType === 3) {
        nameLabel.firstChild.nodeValue = menuMode ? "Item Name" : "Product name";
      }
      const catLabel = productForm.querySelector('label[for="productCategoryInput"]');
      if (catLabel) catLabel.textContent = menuMode ? "Item Category" : "Product category";
      const defectLabelSpan = productForm.querySelector('label[for="productDefectCheck"] span');
      if (defectLabelSpan) defectLabelSpan.textContent = menuMode ? "Broken / Defective item" : "Broken / Defective product";
      const priceField = priceInputEl ? priceInputEl.closest(".form-field") : null;
      if (priceField) priceField.hidden = false;
      if (priceLabelEl) {
        priceLabelEl.textContent = menuMode ? "Item / Ingredient price (PHP)" : "Selling price (PHP)";
      }
      if (priceInputEl) {
        priceInputEl.required = !menuMode;
        priceInputEl.placeholder = menuMode ? "Cost per pack / bottle / unit (for recipe costing)" : "0.00";
        if (menuMode && !isEdit && !priceInputEl.value) priceInputEl.value = "";
      }
      const eggPriceField = eggPriceInput ? eggPriceInput.closest(".form-field") : null;
      if (eggPriceField) eggPriceField.hidden = menuMode;
      if (deductionLabelText) {
        deductionLabelText.textContent = menuMode ? "Default deduction per use (optional)" : "Deduction per checkout (optional)";
      }
      const bottomNotes = productForm.querySelectorAll(".form-fields > .form-note");
      const lastNote = bottomNotes.length ? bottomNotes[bottomNotes.length - 1] : null;
      if (lastNote && !lastNote.id) {
        lastNote.textContent = menuMode
          ? "New items are placed in Inventory and deducted automatically when you check out menu products."
          : "New stock is placed in Inventory. Move units to On Display when ready for checkout.";
      }
    }
    toggleInlineCatBtn?.addEventListener("click", function () {
      if (!inlineCatWrap) return;
      inlineCatWrap.hidden = !inlineCatWrap.hidden;
      if (!inlineCatWrap.hidden) inlineCatInput?.focus();
    });
    function commitInlineCategory() {
      const raw = String(inlineCatInput?.value || "").trim();
      if (!raw) return;
      const business = getActiveBusiness();
      const cats = Array.isArray(business.categories) ? business.categories : (business.categories = []);
      const already = cats.some(function (c) {
        return String(typeof c === "string" ? c : c?.name || "").trim().toLowerCase() === raw.toLowerCase();
      });
      if (!already) {
        cats.push({ id: makeId(), businessId: business.id, name: raw });
        persistState();
        appendAction("CATEGORY_ADDED", raw, getCurrentUser());
        window.dispatchEvent(new Event("townmart:categories-updated"));
      }
      syncCustomCategoriesIntoSelect();
      syncDialogLabelsForBusinessType(false);
      if (categoryInput) {
        const match = Array.from(categoryInput.options).find(function (o) {
          return (o.value || o.textContent || "").trim().toLowerCase() === raw.toLowerCase();
        });
        if (match) categoryInput.value = match.value || match.textContent;
      }
      if (inlineCatInput) inlineCatInput.value = "";
      if (inlineCatWrap) inlineCatWrap.hidden = true;
      refreshCategoryHelpers("");
      notify('Category "' + raw + '" selected.');
    }
    saveInlineCatBtn?.addEventListener("click", commitInlineCategory);
    inlineCatInput?.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        commitInlineCategory();
      }
    });

    function resetPhoto() {
      photoData = "";
      if (productPhotoInput) productPhotoInput.value = "";
      if (productPhotoPreview) {
        productPhotoPreview.removeAttribute("src");
        productPhotoPreview.hidden = true;
      }
      if (productPhotoHint) productPhotoHint.hidden = false;
    }

    function refreshCategoryHelpers(selectedSub) {
      const cat = categoryInput ? categoryInput.value : "";
      populateSubCategoriesAndSuggestions(
        cat,
        subCategoryInput,
        suggestionsDatalist,
        suggestionChips,
        nameInput,
        selectedSub,
      );
      syncExpiryForCategory(cat, expiryField, expiryInput, noExpiryNote);
      const isEggName = /\beggs?\b/i.test(String(nameInput?.value || "").trim());
      const showEgg = isEggName;
      const isCatPowder = !showEgg && isPowderCategory(cat);
      const forcePowder = isCatPowder && isMenuBusiness();
      if (scaleToggleWrap) scaleToggleWrap.hidden = showEgg || forcePowder;
      if (isMeasuredCheck && forcePowder) isMeasuredCheck.checked = true;
      if (isCatPowder && measurementUnitInput && !editingProductId) {
        if (isLiquidCategory(cat) && measurementUnitInput.value === "g") {
          measurementUnitInput.value = "ml";
        } else if (!isLiquidCategory(cat) && measurementUnitInput.value === "ml") {
          measurementUnitInput.value = "g";
        }
      }
      const showPowder = !showEgg && (forcePowder || Boolean(isMeasuredCheck && isMeasuredCheck.checked));
      if (eggOptionsWrap) eggOptionsWrap.hidden = !showEgg;
      if (isEggCheck) {
        isEggCheck.checked = showEgg;
      }
      if (powderOptionsWrap) powderOptionsWrap.hidden = !showPowder;
      if (unitAmountInput) unitAmountInput.required = showPowder;
      syncSpecialPreviews();
    }

    nameInput?.addEventListener("input", function () {
      refreshCategoryHelpers(subCategoryInput ? subCategoryInput.value : "");
    });
    categoryInput?.addEventListener("change", function () {
      refreshCategoryHelpers("");
    });
    subCategoryInput?.addEventListener("change", function () {
      refreshCategoryHelpers(subCategoryInput.value);
    });

    function openForAdd() {
      editingProductId = "";
      productForm.reset();
      resetPhoto();
      syncCustomCategoriesIntoSelect();
      syncDialogLabelsForBusinessType(true);
      syncCustomCategoriesIntoSelect();
      syncDialogLabelsForBusinessType(false);
      if (inlineCatWrap) inlineCatWrap.hidden = true;
      if (inlineCatInput) inlineCatInput.value = "";
      if (defectCheck) defectCheck.checked = false;
      if (defectDescInput) defectDescInput.value = "";
      syncDefectUi();
      if (lowStockInput) {
        lowStockInput.value = String(Number(read(keys.preferences, {}).lowStockThreshold ?? 5));
      }
      if (expiryInput) {
        expiryInput.min = localDateString();
        expiryInput.required = false;
      }
      if (isMeasuredCheck) isMeasuredCheck.checked = false;
      const ovPackCheck = document.getElementById("ovIsPackProductCheck");
      const ovPackWrap = document.getElementById("ovPackDetailsWrap");
      const ovDairyCheck = document.getElementById("ovIsDairyCheck");
      if (ovPackCheck) ovPackCheck.checked = false;
      if (ovPackWrap) ovPackWrap.hidden = true;
      if (ovDairyCheck) ovDairyCheck.checked = false;
      refreshCategoryHelpers("");
      if (productFormMessage) productFormMessage.textContent = "";
      const heading = document.getElementById("productDialogHeading");
      if (heading) heading.textContent = isMenuBusiness() ? "Add Item" : "Add Product";
      const submitBtn = productForm.querySelector('[type="submit"]');
      if (submitBtn) submitBtn.textContent = "Add";
      productDialog.showModal();
      nameInput?.focus();
    }

    function openForEdit(product) {
      editingProductId = product.id;
      productForm.reset();
      resetPhoto();
      syncCustomCategoriesIntoSelect();
      syncDialogLabelsForBusinessType(true);
      if (nameInput) nameInput.value = product.name || "";
      if (categoryInput) {
        const exists = Array.from(categoryInput.options).some(function (o) {
          return o.value === product.category || o.textContent === product.category;
        });
        if (!exists && product.category) {
          const opt = document.createElement("option");
          opt.value = product.category;
          opt.textContent = product.category;
          categoryInput.appendChild(opt);
        }
        categoryInput.value = product.category || "";
      }
      refreshCategoryHelpers(product.subCategory || "");
      const qtyInput = document.getElementById("productQuantityInput");
      if (qtyInput) qtyInput.value = String(product.quantity || 0);
      const priceInput = document.getElementById("productPriceInput");
      if (priceInput) {
        priceInput.value = String(
          product.price != null ? product.price : Number(product.priceCents || 0) / 100,
        );
      }
      if (lowStockInput) {
        lowStockInput.value = String(
          Number(product.lowStockThreshold ?? read(keys.preferences, {}).lowStockThreshold ?? 5),
        );
      }
      if (expiryInput) {
        expiryInput.value = isOtherCategory(product.category) ? "" : (product.expiryDate || "");
      }
      if (defectCheck) defectCheck.checked = Boolean(product.hasDefect);
      if (defectTypeSelect) defectTypeSelect.value = product.hasDefect ? (product.defectType || "") : "";
      if (defectActionSelect) defectActionSelect.value = product.hasDefect && product.defectAction ? product.defectAction : "Set Aside";
      if (defectDescInput) defectDescInput.value = product.hasDefect ? (product.defectDescription || "") : "";
      if (isEggCheck) isEggCheck.checked = Boolean(product.isEggProduct);
      if (eggsPerTrayInput) eggsPerTrayInput.value = String(product.eggsPerTray || 30);
      if (eggPriceInput) eggPriceInput.value = product.eggPrice ? String(product.eggPrice) : (product.eggPriceCents ? String(product.eggPriceCents / 100) : "");
      if (isMeasuredCheck) isMeasuredCheck.checked = Boolean(product.isPowderProduct);
      if (measurementUnitInput && product.measurementUnit) measurementUnitInput.value = product.measurementUnit;
      if (unitAmountInput) unitAmountInput.value = product.unitAmount ? String(product.unitAmount) : "";
      if (checkoutDeductionInput) checkoutDeductionInput.value = product.checkoutDeduction ? String(product.checkoutDeduction) : "";
      if (deductionUnitInput) deductionUnitInput.value = "";
      const ovPackCheck = document.getElementById("ovIsPackProductCheck");
      const ovPackWrap = document.getElementById("ovPackDetailsWrap");
      const ovUnitType = document.getElementById("ovPurchaseUnitType");
      const ovItemsPerPack = document.getElementById("ovItemsPerPackInput");
      const ovPackCost = document.getElementById("ovPackCostInput");
      const ovSupplier = document.getElementById("ovSupplierNameInput");
      const ovDairyCheck = document.getElementById("ovIsDairyCheck");
      if (ovPackCheck) {
        const hasPack = Boolean(product.isPackProduct || (product.purchaseUnitType && product.purchaseUnitType !== "piece") || Number(product.itemsPerPack || 0) > 1);
        ovPackCheck.checked = hasPack;
        if (ovPackWrap) ovPackWrap.hidden = !hasPack;
      }
      if (ovUnitType) ovUnitType.value = product.purchaseUnitType || "pack";
      if (ovItemsPerPack) ovItemsPerPack.value = String(product.itemsPerPack || 12);
      if (ovPackCost) {
        const costCents = product.packCostCents || product.dozenCostCents || product.unitCostCents || 0;
        ovPackCost.value = costCents > 0 ? (Number(costCents) / 100).toFixed(2) : "";
        ovPackCost.dispatchEvent(new Event("input"));
      }
      if (ovSupplier) ovSupplier.value = product.supplierName || "";
      if (ovDairyCheck) ovDairyCheck.checked = Boolean(product.isDairy);
      syncSpecialPreviews();
      syncDefectUi();
      photoData = product.photo || "";
      if (photoData && productPhotoPreview && productPhotoHint) {
        productPhotoPreview.src = photoData;
        productPhotoPreview.hidden = false;
        productPhotoHint.hidden = true;
      }
      const heading = document.getElementById("productDialogHeading");
      if (heading) heading.textContent = isMenuBusiness() ? "Edit Item" : "Edit Product";
      const submitBtn = productForm.querySelector('[type="submit"]');
      if (submitBtn) submitBtn.textContent = "Save";
      if (productFormMessage) productFormMessage.textContent = "";
      productDialog.showModal();
    }

    document.getElementById("cancelProductButton")?.addEventListener("click", function () {
      productDialog.close();
    });
    document.getElementById("closeProductDialogButton")?.addEventListener("click", function () {
      productDialog.close();
    });
    document.getElementById("resetProductPhotoButton")?.addEventListener("click", async function () {
      if (!photoData) return;
      const ok = await showConfirmModal({
        eyebrow: "RESET PHOTO",
        title: "Remove product photo?",
        message: "This clears the selected photo from the form.",
        confirmLabel: "Reset photo",
      });
      if (ok) resetPhoto();
    });
    document.getElementById("resetProductFormButton")?.addEventListener("click", async function () {
      const ok = await showConfirmModal({
        eyebrow: "RESET FORM",
        title: "Reset all product fields?",
        message: "All entered product information in this form will be cleared.",
        confirmLabel: "Reset form",
      });
      if (!ok) return;
      productForm.reset();
      resetPhoto();
      syncCustomCategoriesIntoSelect();
      syncDialogLabelsForBusinessType(true);
      syncDefectUi();
      if (lowStockInput) {
        lowStockInput.value = String(Number(read(keys.preferences, {}).lowStockThreshold ?? 5));
      }
      const ovPackCheck = document.getElementById("ovIsPackProductCheck");
      const ovPackWrap = document.getElementById("ovPackDetailsWrap");
      const ovDairyCheck = document.getElementById("ovIsDairyCheck");
      if (ovPackCheck) ovPackCheck.checked = false;
      if (ovPackWrap) ovPackWrap.hidden = true;
      if (ovDairyCheck) ovDairyCheck.checked = false;
      refreshCategoryHelpers("");
      if (productFormMessage) productFormMessage.textContent = "";
    });

    productPhotoInput?.addEventListener("change", function () {
      const file = productPhotoInput.files && productPhotoInput.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        if (productFormMessage) productFormMessage.textContent = "Choose an image file.";
        resetPhoto();
        return;
      }
      if (file.size > 1200000) {
        if (productFormMessage) productFormMessage.textContent = "Choose a photo smaller than 1.2 MB.";
        resetPhoto();
        return;
      }
      const reader = new FileReader();
      reader.onload = function () {
        adjustPhoto(String(reader.result || ""))
          .then(function (adjusted) {
            return adjusted ? compressImage(adjusted, 800, 0.7) : null;
          })
          .then(function (compressed) {
            if (!compressed) return;
            photoData = compressed;
            if (productPhotoPreview) {
              productPhotoPreview.src = photoData;
              productPhotoPreview.hidden = false;
            }
            if (productPhotoHint) productPhotoHint.hidden = true;
            if (productFormMessage) productFormMessage.textContent = "";
          });
      };
      reader.readAsDataURL(file);
    });

    productForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (productSaving) return;
      productSaving = true;
      const submitButton = productForm.querySelector('[type="submit"]');
      if (submitButton) submitButton.disabled = true;
      const categoryVal = categoryInput ? categoryInput.value : "";
      const lowStockVal = lowStockInput ? Number(lowStockInput.value) : 5;
      const isEggProduct = Boolean(eggOptionsWrap && !eggOptionsWrap.hidden && isEggCheck && isEggCheck.checked);
      const eggsPerTrayVal = isEggProduct ? Math.max(1, Math.min(1000, Math.floor(Number(eggsPerTrayInput?.value || 30)))) : 0;
      const isPowderProduct = !isEggProduct && Boolean(powderOptionsWrap && !powderOptionsWrap.hidden && ((isMenuBusiness() && isPowderCategory(categoryVal)) || (isMeasuredCheck && isMeasuredCheck.checked)));
      const unitAmountVal = isPowderProduct ? Number(unitAmountInput?.value || 0) : 0;
      const scaleUnitVal = isPowderProduct && measurementUnitInput ? measurementUnitInput.value : "";
      const rawDedVal = isPowderProduct && Number(checkoutDeductionInput?.value || 0) > 0 ? Number(checkoutDeductionInput.value) : 0;
      const dedUnitVal = (isPowderProduct && deductionUnitInput && deductionUnitInput.value) ? deductionUnitInput.value : scaleUnitVal;
      const checkoutDedVal = rawDedVal > 0 ? Number(convertMeasurementUnit(rawDedVal, dedUnitVal, scaleUnitVal).toFixed(4)) : 0;
      const hasDefectVal = Boolean(defectCheck && defectCheck.checked);
      const defectTypeVal = hasDefectVal && defectTypeSelect ? defectTypeSelect.value : "";
      const defectActionVal = hasDefectVal && defectActionSelect ? defectActionSelect.value : "";
      const defectRecommendedVal = defectTypeVal && DAMAGE_RECOMMENDED_ACTIONS[defectTypeVal] ? DAMAGE_RECOMMENDED_ACTIONS[defectTypeVal].recommended : "";
      const defectUnitVal = hasDefectVal && defectUnitSelect ? defectUnitSelect.value : "stock";
      const defectQtyVal = hasDefectVal && defectQtyInput ? Math.max(0, Number(defectQtyInput.value || 0)) : 0;
      if (isPowderProduct && (!Number.isFinite(unitAmountVal) || unitAmountVal <= 0)) {
        if (productFormMessage) productFormMessage.textContent = "Enter the measurement amount per stock (e.g. 20 g).";
        productSaving = false;
        if (submitButton) submitButton.disabled = false;
        return;
      }
      const ovIsPack = Boolean(document.getElementById("ovIsPackProductCheck")?.checked);
      const ovPurchaseUnit = ovIsPack ? (document.getElementById("ovPurchaseUnitType")?.value || "pack") : "piece";
      const ovItemsPerPack = ovIsPack ? Math.max(1, Math.floor(Number(document.getElementById("ovItemsPerPackInput")?.value || 12) || 12)) : 1;
      const ovPackCostVal = ovIsPack ? Math.max(0, Number(document.getElementById("ovPackCostInput")?.value || 0) || 0) : 0;
      const ovSupplierVal = String(document.getElementById("ovSupplierNameInput")?.value || "").trim().slice(0, 80);
      const ovIsDairy = Boolean(document.getElementById("ovIsDairyCheck")?.checked);
      const ovDivisor = ovPurchaseUnit === "dozen" ? 12 : ovPurchaseUnit === "pack" ? ovItemsPerPack : 1;
      const ovUnitCostCents = ovPackCostVal > 0 ? Math.round((ovPackCostVal / ovDivisor) * 100) : 0;
      const ovPackCostCents = ovPackCostVal > 0 ? Math.round((ovUnitCostCents * ovItemsPerPack)) : 0;
      const ovDozenCostCents = ovPackCostVal > 0 ? Math.round(ovUnitCostCents * 12) : 0;
      const product = {
        name: nameInput ? nameInput.value.trim() : "",
        category: categoryVal,
        subCategory: subCategoryInput ? subCategoryInput.value : "",
        store: getActiveBusiness().name,
        quantity: Number(document.getElementById("productQuantityInput").value),
        expiryDate: isOtherCategory(categoryVal) ? "" : (expiryInput ? expiryInput.value : ""),
        lowStockThreshold: Number.isInteger(lowStockVal) && lowStockVal >= 0 ? lowStockVal : 5,
        price: isMenuBusiness() ? (Number(document.getElementById("productPriceInput")?.value || 0) || 0) : Number(document.getElementById("productPriceInput").value),
        photo: photoData,
        isEggProduct: isEggProduct,
        eggsPerTray: eggsPerTrayVal,
        eggPrice: isEggProduct && Number(eggPriceInput?.value || 0) > 0 ? Number(eggPriceInput.value) : 0,
        isPowderProduct: isPowderProduct,
        measurementUnit: isPowderProduct && measurementUnitInput ? measurementUnitInput.value : "",
        unitAmount: unitAmountVal,
        checkoutDeduction: checkoutDedVal,
        isPackProduct: ovIsPack,
        purchaseUnitType: ovPurchaseUnit,
        itemsPerPack: ovItemsPerPack,
        unitCostCents: ovUnitCostCents,
        packCostCents: ovPackCostCents,
        dozenCostCents: ovDozenCostCents,
        supplierName: ovSupplierVal,
        isDairy: ovIsDairy,
        hasDefect: hasDefectVal,
        defectType: defectTypeVal,
        defectAction: defectActionVal,
        defectRecommendedAction: defectRecommendedVal,
        defectUnitType: defectUnitVal,
        defectQuantity: defectQtyVal,
        defectDescription: (hasDefectVal && defectDescInput) ? defectDescInput.value.trim() : "",
        catalogListed: editingProductId
          ? Boolean(read(keys.inventory, []).find(function (item) { return item.id === editingProductId; })?.catalogListed !== false)
          : false,
      };
      if (
        !product.name ||
        !product.category ||
        !Number.isInteger(product.quantity) ||
        product.quantity < 0 ||
        !Number.isFinite(product.price) ||
        product.price < 0
      ) {
        productSaving = false;
        if (submitButton) submitButton.disabled = false;
        return;
      }
      if (product.quantity > 100000 || product.price > 1000000) {
        if (productFormMessage) {
          productFormMessage.textContent =
            "Use whole stock from 0 to 100,000 and a price from 0 to 1,000,000.";
        }
        productSaving = false;
        if (submitButton) submitButton.disabled = false;
        return;
      }
      const wasEditing = Boolean(editingProductId);
      if (!wasEditing && product.quantity > 0 && product.expiryDate && daysUntilDate(product.expiryDate) < 0) {
        if (productFormMessage) {
          productFormMessage.textContent = "Choose an expiry date today or later, or leave it blank.";
        }
        productSaving = false;
        if (submitButton) submitButton.disabled = false;
        return;
      }
      const confirmed = await showProductReviewModal(product, wasEditing);
      if (!confirmed) {
        productSaving = false;
        if (submitButton) submitButton.disabled = false;
        return;
      }
      if (productFormMessage) {
        productFormMessage.textContent = wasEditing ? "Saving changes..." : "Adding product to system...";
      }
      const result = await (wasEditing
        ? editItem(editingProductId, product)
        : addItem(product));
      if (!result.ok) {
        if (productFormMessage) productFormMessage.textContent = result.error;
        notify(result.error || "Could not save product.");
        productSaving = false;
        if (submitButton) submitButton.disabled = false;
        return;
      }
      productDialog.close();
      editingProductId = "";
      productSaving = false;
      if (submitButton) submitButton.disabled = false;
      if (productFormMessage) productFormMessage.textContent = "";
      if (typeof onSaved === "function") onSaved(wasEditing, result.item);
      notify(wasEditing ? "Product updated." : "Product added to Inventory. Move units to On Display when ready for checkout.");
    });

    return { openForAdd: openForAdd, openForEdit: openForEdit };
  }

  function initProducts() {
    const grid = document.getElementById("productCardGrid");
    if (!grid) return;

    if (isMenuBusiness()) {
      const biz = getActiveBusiness();
      const eyebrow = document.getElementById("productsPageEyebrow");
      const heading = document.getElementById("productsPageHeading");
      const addBtn = document.getElementById("addMenuProductButton");
      const search = document.getElementById("productSearchInput");
      const status = document.getElementById("productStatusFilter");
      const empty = document.getElementById("productPageEmpty");
      const shortcuts = document.getElementById("productCategoryShortcuts");
      const paginationBar = document.getElementById("productsPagination");
      if (eyebrow) eyebrow.textContent = getBusinessType(biz).toUpperCase() + " MENU";
      if (heading) {
        heading.innerHTML = 'Products <span class="count-badge" id="onDisplayCountBadge">0</span>';
      }
      const countBadge = document.getElementById("onDisplayCountBadge");
      if (search) search.placeholder = "Search products";
      const outStatusOption = status?.querySelector('option[value="out"]');
      if (outStatusOption) outStatusOption.textContent = "Needs Restock";
      const canManage = can(getCurrentUser()?.role, "product.edit") || can(getCurrentUser()?.role, "product.add") || ["Admin", "Owner", "Manager"].includes(getCurrentUser()?.role);
      if (addBtn) addBtn.hidden = !canManage;

      let selectedCategoryFilter = "";
      let currentPage = 1;
      const PAGE_SIZE = 12;
      let editingMenuId = "";
      let menuPhotoData = "";
      let pendingPayload = null;

      const menuDialog = document.getElementById("menuProductDialog");
      const menuForm = document.getElementById("menuProductForm");
      const menuPhotoInput = document.getElementById("menuProductPhotoInput");
      const menuPhotoPreview = document.getElementById("menuProductPhotoPreview");
      const menuPhotoHint = document.getElementById("menuProductPhotoHint");
      const menuNameInput = document.getElementById("menuProductNameInput");
      const menuCatSelect = document.getElementById("menuProductCategorySelect");
      const toggleCatBtn = document.getElementById("toggleMenuCategoryAddBtn");
      const catAddBox = document.getElementById("menuCategoryAddBox");
      const newCatInput = document.getElementById("menuNewCategoryInput");
      const newCatNeedsIng = document.getElementById("menuNewCategoryNeedsIngredients");
      const saveCatBtn = document.getElementById("saveMenuCategoryBtn");
      const cancelCatBtn = document.getElementById("cancelMenuCategoryBtn");
      const newCatMsg = document.getElementById("menuNewCategoryMsg");
      const directSection = document.getElementById("menuDirectItemSection");
      const coffeeOptionsSection = document.getElementById("menuCoffeeOptionsSection");
      const coffeeServingSelect = document.getElementById("menuCoffeeServingSelect");
      const coffeeBaseSelect = document.getElementById("menuCoffeeBaseSelect");
      const linkedItemSelect = document.getElementById("menuLinkedItemSelect");
      const directPriceInput = document.getElementById("menuDirectPriceInput");
      const directQtyInput = document.getElementById("menuDirectQtyInput");
      const recipeSection = document.getElementById("menuRecipeSection");
      const sizesContainer = document.getElementById("menuSizesContainer");
      const formError = document.getElementById("menuProductFormError");

      const reviewDialog = document.getElementById("menuProductReviewDialog");
      const reviewBody = document.getElementById("menuProductReviewBody");
      const reviewError = document.getElementById("menuProductReviewError");
      const confirmSaveBtn = document.getElementById("confirmSaveMenuProductButton");

      const detailDialog = document.getElementById("menuProductDetailDialog");
      const detailBody = document.getElementById("menuProductDetailBody");
      const detailHeading = document.getElementById("menuProductDetailHeading");
      const detailCategory = document.getElementById("menuProductDetailCategory");
      const editDetailBtn = document.getElementById("editMenuProductButton");
      const deleteDetailBtn = document.getElementById("deleteMenuProductButton");

      function getMenuProductsList() {
        const b = getActiveBusiness();
        return Array.isArray(b?.menuProducts) ? b.menuProducts : [];
      }
      function getInventoryItemsList() {
        return read(keys.inventory, []).filter(function (it) {
          return !it.businessId || it.businessId === activeBusinessId();
        });
      }
      function populateCategorySelect(selectedName) {
        if (!menuCatSelect) return;
        const cats = getMenuCategoriesForBusiness(getActiveBusiness());
        menuCatSelect.innerHTML = '<option value="">Select category</option>';
        cats.forEach(function (c) {
          const opt = document.createElement("option");
          opt.value = c.name;
          opt.textContent = c.name + (c.needsIngredients ? "" : " (Direct item)");
          opt.dataset.needsIngredients = c.needsIngredients ? "true" : "false";
          menuCatSelect.appendChild(opt);
        });
        if (selectedName) menuCatSelect.value = selectedName;
      }
      function populateLinkedItemSelect(selectedId) {
        if (!linkedItemSelect) return;
        const inv = getInventoryItemsList();
        linkedItemSelect.innerHTML = '<option value="">Select an item from Inventory</option>';
        inv.forEach(function (it) {
          const opt = document.createElement("option");
          opt.value = it.id;
          opt.textContent = it.name + " (" + Number(it.quantity || 0) + " in stock · " + money(it.price || 0) + ")";
          linkedItemSelect.appendChild(opt);
        });
        if (selectedId) linkedItemSelect.value = selectedId;
      }
      function currentCategoryNeedsIngredients() {
        const catName = String(menuCatSelect?.value || "").trim();
        if (!catName) return null;
        const cats = getMenuCategoriesForBusiness(getActiveBusiness());
        const match = cats.find(function (c) { return c.name.toLowerCase() === catName.toLowerCase(); });
        return match ? match.needsIngredients !== false : true;
      }
      function createIngredientRow(initialIng) {
        const inv = getInventoryItemsList();
        const row = document.createElement("div");
        row.className = "menu-ingredient-row";

        const ingSelect = document.createElement("select");
        ingSelect.className = "menu-ing-item-select";
        ingSelect.setAttribute("aria-label", "Ingredient");
        ingSelect.innerHTML = '<option value="">Choose ingredient</option>';
        inv.forEach(function (it) {
          const opt = document.createElement("option");
          opt.value = it.id;
          let tag = Number(it.quantity || 0) + " pcs";
          if (it.isPowderProduct && Number(it.unitAmount || 0) > 0) {
            const p = getPowderStats(it, false);
            tag = formatDecimal(p.totalRemaining) + " " + p.unit + " left";
          } else if (it.isEggProduct) {
            tag = getEggCounts(it).totalEggs + " eggs left";
          }
          opt.textContent = it.name + " (" + tag + ")";
          ingSelect.appendChild(opt);
        });

        const qtyInput = document.createElement("input");
        qtyInput.type = "number";
        qtyInput.className = "menu-ing-qty-input";
        qtyInput.min = "0.01";
        qtyInput.step = "any";
        qtyInput.placeholder = "Qty";
        qtyInput.setAttribute("aria-label", "Ingredient quantity");

        const unitSelect = document.createElement("select");
        unitSelect.className = "menu-ing-unit-select";
        unitSelect.setAttribute("aria-label", "Ingredient unit");

        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "button button-soft button-xs menu-ing-remove-btn";
        removeBtn.textContent = "×";
        removeBtn.title = "Remove ingredient";
        removeBtn.addEventListener("click", function () {
          row.remove();
        });

        const calcHint = document.createElement("div");
        calcHint.className = "menu-ing-calc-hint";
        calcHint.hidden = true;

        function updateCalcHint() {
          const chosen = inv.find(function (it) { return String(it.id) === String(ingSelect.value); }) || null;
          const reqQty = Number(qtyInput.value || 0);
          const selUnit = unitSelect.value || "pcs";
          if (!chosen || !Number.isFinite(reqQty) || reqQty <= 0) {
            calcHint.hidden = true;
            return;
          }
          if (chosen.isPowderProduct && Number(chosen.unitAmount || 0) > 0 && SCALE_UNITS_LOWER.includes(selUnit.toLowerCase())) {
            const p = getPowderStats(chosen, false);
            const converted = convertMeasurementUnit(reqQty, selUnit, p.unit);
            const sameUnit = selUnit.toLowerCase() === p.unit.toLowerCase();
            const perStock = converted > 0 ? Math.floor((p.unitAmount + 0.0001) / converted) : 0;
            const totalServings = converted > 0 ? Math.floor((p.totalRemaining + 0.0001) / converted) : 0;
            if (sameUnit) {
              calcHint.textContent = "Deducts " + formatDecimal(reqQty) + " " + p.unit + " per serving (~" + perStock + "/stock · " + totalServings + " available)";
            } else {
              calcHint.textContent = formatDecimal(reqQty) + " " + selUnit + " = " + formatDecimal(converted) + " " + p.unit + " deducted per serving (~" + perStock + " per " + formatDecimal(p.unitAmount) + " " + p.unit + " stock · " + totalServings + " available)";
            }
            calcHint.hidden = false;
            return;
          }
          if (chosen.isEggProduct) {
            const e = getEggCounts(chosen);
            const eggsReq = selUnit === "trays" ? Math.ceil(reqQty) * e.perTray : Math.ceil(reqQty);
            const availServings = eggsReq > 0 ? Math.floor(e.totalEggs / eggsReq) : 0;
            calcHint.textContent = "Deducts " + eggsReq + (eggsReq === 1 ? " egg" : " eggs") + " per serving (" + availServings + " available)";
            calcHint.hidden = false;
            return;
          }
          const stock = Math.max(0, Number(chosen.quantity || 0));
          const reqInt = Math.max(1, Math.ceil(reqQty));
          const availServings = Math.floor(stock / reqInt);
          calcHint.textContent = "Deducts " + reqInt + " " + (reqInt === 1 ? "unit" : "units") + " per serving (" + availServings + " available)";
          calcHint.hidden = false;
        }

        function syncUnitsForSelectedItem(preferredUnit) {
          const chosen = inv.find(function (it) { return String(it.id) === String(ingSelect.value); }) || null;
          const opts = getIngredientUnitOptionsForItem(chosen);
          unitSelect.innerHTML = "";
          opts.forEach(function (o) {
            const op = document.createElement("option");
            op.value = o.value;
            op.textContent = o.label;
            unitSelect.appendChild(op);
          });
          if (preferredUnit && opts.some(function (o) { return o.value.toLowerCase() === String(preferredUnit).toLowerCase(); })) {
            const match = opts.find(function (o) { return o.value.toLowerCase() === String(preferredUnit).toLowerCase(); });
            unitSelect.value = match.value;
          }
          const activeOpt = opts.find(function (o) { return o.value === unitSelect.value; }) || opts[0];
          if (activeOpt && activeOpt.isInteger) {
            qtyInput.step = "1";
            qtyInput.min = "1";
            qtyInput.placeholder = "e.g. 1";
          } else {
            qtyInput.step = "any";
            qtyInput.min = "0.01";
            qtyInput.placeholder = "e.g. 2";
          }
          updateCalcHint();
        }
        ingSelect.addEventListener("change", function () {
          const chosen = inv.find(function (it) { return String(it.id) === String(ingSelect.value); }) || null;
          if (!qtyInput.value && chosen && chosen.isPowderProduct && Number(chosen.checkoutDeduction) > 0) {
            qtyInput.value = String(chosen.checkoutDeduction);
          }
          syncUnitsForSelectedItem("");
        });
        qtyInput.addEventListener("input", updateCalcHint);
        unitSelect.addEventListener("change", updateCalcHint);
        if (initialIng) {
          if (initialIng.itemId) ingSelect.value = initialIng.itemId;
          if (initialIng.quantity) qtyInput.value = String(initialIng.quantity);
          syncUnitsForSelectedItem(initialIng.unit || "");
        } else {
          syncUnitsForSelectedItem("");
        }

        row.append(ingSelect, qtyInput, unitSelect, removeBtn, calcHint);
        return row;
      }

      function createSizeBlock(initialSize) {
        const block = document.createElement("div");
        block.className = "menu-size-card";
        block.dataset.sizeId = initialSize?.id || "";

        const topRow = document.createElement("div");
        topRow.className = "menu-size-card-head";

        const nameField = document.createElement("label");
        nameField.className = "form-field";
        nameField.innerHTML = '<span>Size Name *</span>';
        const sizeNameInput = document.createElement("input");
        sizeNameInput.type = "text";
        sizeNameInput.className = "menu-size-name-input";
        sizeNameInput.maxLength = 40;
        sizeNameInput.placeholder = "e.g. Small (12oz) or Regular";
        sizeNameInput.value = initialSize?.name || "Regular";
        nameField.appendChild(sizeNameInput);

        const priceField = document.createElement("label");
        priceField.className = "form-field";
        priceField.innerHTML = '<span>Price (PHP) *</span>';
        const sizePriceInput = document.createElement("input");
        sizePriceInput.type = "number";
        sizePriceInput.className = "menu-size-price-input";
        sizePriceInput.min = "0.01";
        sizePriceInput.step = "0.01";
        sizePriceInput.inputMode = "decimal";
        sizePriceInput.placeholder = "0.00";
        if (initialSize?.price != null && Number(initialSize.price) > 0) {
          sizePriceInput.value = String(initialSize.price);
        }
        priceField.appendChild(sizePriceInput);

        const removeSizeBtn = document.createElement("button");
        removeSizeBtn.type = "button";
        removeSizeBtn.className = "button button-soft button-xs menu-remove-size-btn";
        removeSizeBtn.textContent = "Remove size";
        removeSizeBtn.addEventListener("click", function () {
          if (sizesContainer.querySelectorAll(".menu-size-card").length <= 1) {
            notify("Keep at least one size for this product.");
            return;
          }
          block.remove();
        });

        topRow.append(nameField, priceField, removeSizeBtn);

        const ingHeader = document.createElement("div");
        ingHeader.className = "menu-ing-cols-label";
        ingHeader.innerHTML = "<span>Ingredient *</span><span>Quantity *</span><span>Unit *</span><span></span>";

        const ingList = document.createElement("div");
        ingList.className = "menu-ingredients-list";

        const existingIngs = Array.isArray(initialSize?.ingredients) && initialSize.ingredients.length
          ? initialSize.ingredients
          : [null];
        existingIngs.forEach(function (ing) {
          ingList.appendChild(createIngredientRow(ing));
        });

        const addIngBtn = document.createElement("button");
        addIngBtn.type = "button";
        addIngBtn.className = "button button-soft button-sm menu-add-ing-btn";
        addIngBtn.textContent = "+ Add Another Ingredient";
        addIngBtn.addEventListener("click", function () {
          ingList.appendChild(createIngredientRow(null));
        });

        block.append(topRow, ingHeader, ingList, addIngBtn);
        return block;
      }

      function syncCategoryMode() {
        const needs = currentCategoryNeedsIngredients();
        const isCoffee = String(menuCatSelect?.value || "").trim().toLowerCase() === "coffee";
        if (coffeeOptionsSection) coffeeOptionsSection.hidden = !isCoffee;
        if (needs === null) {
          if (directSection) directSection.hidden = true;
          if (recipeSection) recipeSection.hidden = true;
          return;
        }
        if (directSection) directSection.hidden = needs;
        if (recipeSection) recipeSection.hidden = !needs;
        if (needs && sizesContainer && !sizesContainer.querySelector(".menu-size-card")) {
          sizesContainer.appendChild(createSizeBlock({ name: "Regular", price: "", ingredients: [] }));
        }
      }

      function resetMenuPhoto() {
        menuPhotoData = "";
        if (menuPhotoInput) menuPhotoInput.value = "";
        if (menuPhotoPreview) {
          menuPhotoPreview.removeAttribute("src");
          menuPhotoPreview.hidden = true;
        }
        if (menuPhotoHint) menuPhotoHint.hidden = false;
      }

      function openMenuProductModal(existing) {
        editingMenuId = existing ? existing.id : "";
        menuForm.reset();
        resetMenuPhoto();
        if (formError) formError.textContent = "";
        if (catAddBox) catAddBox.hidden = true;
        if (newCatMsg) newCatMsg.textContent = "";
        populateCategorySelect(existing ? existing.category : "");
        populateLinkedItemSelect(existing ? existing.linkedItemId : "");
        if (sizesContainer) sizesContainer.replaceChildren();

        const headingEl = document.getElementById("menuProductDialogHeading");
        if (headingEl) headingEl.textContent = existing ? "Edit Product" : "Add Product";

        if (existing) {
          if (menuNameInput) menuNameInput.value = existing.name || "";
          if (coffeeServingSelect && existing.coffeeServing) {
            coffeeServingSelect.value = existing.coffeeServing === "Hot" ? "Hot" : "Iced";
          }
          if (coffeeBaseSelect && existing.coffeeBase) coffeeBaseSelect.value = existing.coffeeBase;
          if (existing.image) {
            menuPhotoData = existing.image;
            if (menuPhotoPreview) { menuPhotoPreview.src = existing.image; menuPhotoPreview.hidden = false; }
            if (menuPhotoHint) menuPhotoHint.hidden = true;
          }
          if (existing.needsIngredients === false) {
            if (linkedItemSelect) linkedItemSelect.value = existing.linkedItemId || "";
            if (directPriceInput) directPriceInput.value = existing.price ? String(existing.price) : "";
            if (directQtyInput) directQtyInput.value = String(existing.linkedQty || 1);
          } else {
            (existing.sizes || []).forEach(function (sz) {
              sizesContainer.appendChild(createSizeBlock(sz));
            });
          }
        }
        syncCategoryMode();
        menuDialog.showModal();
        menuNameInput?.focus();
      }

      addBtn?.addEventListener("click", function () { openMenuProductModal(null); });
      document.getElementById("closeMenuProductDialogButton")?.addEventListener("click", function () { menuDialog.close(); });
      document.getElementById("cancelMenuProductButton")?.addEventListener("click", function () { menuDialog.close(); });
      document.getElementById("resetMenuProductPhotoButton")?.addEventListener("click", resetMenuPhoto);
      menuCatSelect?.addEventListener("change", syncCategoryMode);
      linkedItemSelect?.addEventListener("change", function () {
        const chosen = getInventoryItemsList().find(function (it) { return String(it.id) === String(linkedItemSelect.value); });
        if (chosen && directPriceInput && !directPriceInput.value && Number(chosen.price || 0) > 0) {
          directPriceInput.value = String(chosen.price);
        }
      });

      menuPhotoInput?.addEventListener("change", function () {
        const file = menuPhotoInput.files && menuPhotoInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async function () {
          try {
            const compressed = await compressImage(String(reader.result || ""), 640, 0.78);
            menuPhotoData = compressed;
            if (menuPhotoPreview) { menuPhotoPreview.src = compressed; menuPhotoPreview.hidden = false; }
            if (menuPhotoHint) menuPhotoHint.hidden = true;
          } catch { notify("Could not process that image."); }
        };
        reader.readAsDataURL(file);
      });

      toggleCatBtn?.addEventListener("click", function () {
        if (!catAddBox) return;
        catAddBox.hidden = !catAddBox.hidden;
        if (!catAddBox.hidden) newCatInput?.focus();
      });
      cancelCatBtn?.addEventListener("click", function () {
        if (catAddBox) catAddBox.hidden = true;
        if (newCatMsg) newCatMsg.textContent = "";
      });
      saveCatBtn?.addEventListener("click", async function () {
        const name = String(newCatInput?.value || "").trim();
        const needsIng = Boolean(newCatNeedsIng ? newCatNeedsIng.checked : true);
        if (!name) {
          if (newCatMsg) newCatMsg.textContent = "Enter a category name.";
          return;
        }
        saveCatBtn.disabled = true;
        const res = await saveMenuCategoryForBusiness(name, needsIng);
        saveCatBtn.disabled = false;
        if (!res.ok) {
          if (newCatMsg) newCatMsg.textContent = res.error;
          return;
        }
        populateCategorySelect(res.category.name);
        if (newCatInput) newCatInput.value = "";
        if (catAddBox) catAddBox.hidden = true;
        if (newCatMsg) newCatMsg.textContent = "";
        syncCategoryMode();
        notify('Category "' + res.category.name + '" added.');
      });

      function addSizeWithCopy(presetName) {
        const existingCards = sizesContainer.querySelectorAll(".menu-size-card");
        const lastCard = existingCards[existingCards.length - 1];
        const copiedIngs = [];
        if (lastCard) {
          lastCard.querySelectorAll(".menu-ingredient-row").forEach(function (r) {
            const itemId = r.querySelector(".menu-ing-item-select")?.value || "";
            const unit = r.querySelector(".menu-ing-unit-select")?.value || "";
            if (itemId) copiedIngs.push({ itemId: itemId, quantity: "", unit: unit });
          });
        }
        sizesContainer.appendChild(createSizeBlock({
          name: presetName || "",
          price: "",
          ingredients: copiedIngs,
        }));
      }
      document.getElementById("addMenuSizeBtn")?.addEventListener("click", function () { addSizeWithCopy(""); });
      document.getElementById("menuSizePresets")?.addEventListener("click", function (e) {
        const btn = e.target.closest("[data-preset-size]");
        if (!btn) return;
        const label = btn.getAttribute("data-preset-size") || "";
        const firstOnly = sizesContainer.querySelectorAll(".menu-size-card");
        if (firstOnly.length === 1) {
          const inp = firstOnly[0].querySelector(".menu-size-name-input");
          const priceInp = firstOnly[0].querySelector(".menu-size-price-input");
          if (inp && (inp.value === "Regular" || !inp.value.trim()) && (!priceInp || !priceInp.value)) {
            inp.value = label;
            return;
          }
        }
        addSizeWithCopy(label);
      });

      menuForm?.addEventListener("submit", function (event) {
        event.preventDefault();
        if (formError) formError.textContent = "";
        const name = String(menuNameInput?.value || "").trim();
        const category = String(menuCatSelect?.value || "").trim();
        const needsIng = currentCategoryNeedsIngredients();
        if (!name) { formError.textContent = "Enter a product name."; return; }
        if (!category || needsIng === null) { formError.textContent = "Select a product category."; return; }

        const inv = getInventoryItemsList();
        const byId = new Map(inv.map(function (it) { return [String(it.id), it]; }));
        let payload;

        if (!needsIng) {
          const linkedId = String(linkedItemSelect?.value || "");
          const linkedItem = byId.get(linkedId);
          const price = Number(directPriceInput?.value || 0);
          const linkedQty = Math.max(1, Math.floor(Number(directQtyInput?.value || 1)));
          if (!linkedId || !linkedItem) { formError.textContent = "Select an inventory item for this product."; return; }
          if (!Number.isFinite(price) || price <= 0) { formError.textContent = "Enter a valid price greater than 0."; return; }
          payload = {
            id: editingMenuId || undefined,
            name: name,
            category: category,
            needsIngredients: false,
            image: menuPhotoData,
            linkedItemId: linkedId,
            linkedItemName: linkedItem.name,
            linkedQty: linkedQty,
            price: Math.round(price * 100) / 100,
            sizes: [],
          };
        } else {
          const sizeCards = Array.from(sizesContainer.querySelectorAll(".menu-size-card"));
          if (!sizeCards.length) { formError.textContent = "Add at least one size."; return; }
          const sizes = [];
          for (let i = 0; i < sizeCards.length; i++) {
            const card = sizeCards[i];
            const sName = String(card.querySelector(".menu-size-name-input")?.value || "").trim() || "Regular";
            const sPrice = Number(card.querySelector(".menu-size-price-input")?.value || 0);
            if (!Number.isFinite(sPrice) || sPrice <= 0) {
              formError.textContent = 'Enter a valid price for "' + sName + '".';
              return;
            }
            const ingRows = Array.from(card.querySelectorAll(".menu-ingredient-row"));
            const ings = [];
            const seenIngIds = new Set();
            for (let j = 0; j < ingRows.length; j++) {
              const r = ingRows[j];
              const itemId = String(r.querySelector(".menu-ing-item-select")?.value || "");
              const qty = Number(r.querySelector(".menu-ing-qty-input")?.value || 0);
              const unit = String(r.querySelector(".menu-ing-unit-select")?.value || "pcs");
              if (!itemId) continue;
              if (!Number.isFinite(qty) || qty <= 0) {
                formError.textContent = 'Enter a valid ingredient quantity for "' + sName + '".';
                return;
              }
              const itemObj = byId.get(itemId);
              if (seenIngIds.has(itemId)) {
                formError.textContent = '"' + (itemObj ? itemObj.name : "This ingredient") + '" is listed more than once in "' + sName + '". Combine its quantity into one row.';
                return;
              }
              seenIngIds.add(itemId);
              ings.push({
                itemId: itemId,
                itemName: itemObj ? itemObj.name : "Item",
                quantity: Math.round(qty * 1000) / 1000,
                unit: unit,
              });
            }
            if (!ings.length) {
              formError.textContent = 'Add at least one ingredient for "' + sName + '".';
              return;
            }
            sizes.push({
              id: card.dataset.sizeId || ("size-" + (i + 1) + "-" + makeId().slice(0, 6)),
              name: sName,
              price: Math.round(sPrice * 100) / 100,
              ingredients: ings,
            });
          }
          const isCoffee = category.toLowerCase() === "coffee";
          payload = {
            id: editingMenuId || undefined,
            name: name,
            category: category,
            needsIngredients: true,
            coffeeServing: isCoffee && coffeeServingSelect ? coffeeServingSelect.value : "",
            coffeeBase: isCoffee && coffeeBaseSelect ? coffeeBaseSelect.value : "",
            image: menuPhotoData,
            sizes: sizes,
          };
        }

        // Show Review & Confirm dialog
        pendingPayload = payload;
        if (reviewError) reviewError.textContent = "";
        reviewBody.replaceChildren();
        const headerCard = document.createElement("div");
        headerCard.className = "menu-review-summary-head";
        if (payload.image) {
          const thumb = document.createElement("img");
          thumb.src = payload.image;
          thumb.alt = payload.name;
          thumb.className = "menu-review-thumb";
          headerCard.appendChild(thumb);
        }
        const info = document.createElement("div");
        const titleEl = document.createElement("strong");
        titleEl.textContent = payload.name;
        const catEl = document.createElement("span");
        catEl.className = "menu-cat-pill";
        catEl.textContent = payload.category + (payload.coffeeServing || payload.coffeeBase ? " · " + [payload.coffeeServing, payload.coffeeBase].filter(Boolean).join(" · ") : "");
        info.append(titleEl, catEl);
        headerCard.appendChild(info);
        reviewBody.appendChild(headerCard);

        if (!payload.needsIngredients) {
          const box = document.createElement("div");
          box.className = "menu-review-block";
          box.innerHTML =
            "<div><span>Price</span><strong>" + money(payload.price) + "</strong></div>" +
            "<div><span>Linked Inventory Item</span><strong>" + escapeText(payload.linkedItemName) + " (−" + payload.linkedQty + " stock/checkout)</strong></div>";
          reviewBody.appendChild(box);
        } else {
          payload.sizes.forEach(function (sz) {
            const box = document.createElement("div");
            box.className = "menu-review-block";
            const head = document.createElement("div");
            head.className = "menu-review-size-head";
            const sn = document.createElement("strong");
            sn.textContent = sz.name;
            const sp = document.createElement("strong");
            sp.textContent = money(sz.price);
            head.append(sn, sp);
            const ul = document.createElement("ul");
            ul.className = "menu-review-ing-list";
            sz.ingredients.forEach(function (ing) {
              const li = document.createElement("li");
              li.textContent = ing.itemName + " — " + formatDecimal(ing.quantity) + " " + ing.unit;
              ul.appendChild(li);
            });
            box.append(head, ul);
            reviewBody.appendChild(box);
          });
        }
        reviewDialog.showModal();
      });

      function escapeText(str) {
        return String(str || "").replace(/[&<>"']/g, function (c) {
          return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
        });
      }

      document.getElementById("closeMenuReviewButton")?.addEventListener("click", function () { reviewDialog.close(); });
      document.getElementById("backToEditMenuProductButton")?.addEventListener("click", function () { reviewDialog.close(); });
      confirmSaveBtn?.addEventListener("click", async function () {
        if (!pendingPayload || confirmSaveBtn.disabled) return;
        confirmSaveBtn.disabled = true;
        if (reviewError) reviewError.textContent = "";
        try {
          const activeBiz = getActiveBusiness();
          let saved = null;
          if (typeof window.saveMenuProductToD1 === "function" && window.auth?.currentUser) {
            saved = await window.saveMenuProductToD1(activeBiz.id, pendingPayload, Boolean(editingMenuId));
          } else {
            saved = { ...pendingPayload, id: editingMenuId || ("menu-" + makeId().slice(0, 8)), createdAt: new Date().toISOString() };
          }
          const list = Array.isArray(activeBiz.menuProducts) ? activeBiz.menuProducts : (activeBiz.menuProducts = []);
          const idx = list.findIndex(function (m) { return m.id === saved.id; });
          if (idx >= 0) list[idx] = saved;
          else list.unshift(saved);
          persistState();
          reviewDialog.close();
          menuDialog.close();
          pendingPayload = null;
          renderMenuGrid();
          notify(editingMenuId ? "Product updated." : "Product saved to Products.");
        } catch (err) {
          if (reviewError) reviewError.textContent = err.message || "Could not save product.";
        } finally {
          confirmSaveBtn.disabled = false;
        }
      });

      function openMenuProductDetail(mp) {
        const inv = getInventoryItemsList();
        const avail = evaluateMenuProductAvailability(mp, inv);
        if (detailHeading) detailHeading.textContent = mp.name;
        if (detailCategory) {
          const coffeeTags = [mp.coffeeServing, mp.coffeeBase].filter(Boolean).join(" · ");
          detailCategory.textContent = mp.category + (coffeeTags ? " · " + coffeeTags : "");
        }
        detailBody.replaceChildren();

        const hero = document.createElement("div");
        hero.className = "menu-detail-hero";
        const statusWrap = document.createElement("div");
        statusWrap.className = "menu-detail-status-wrap";
        const isDetailLow = avail.available && avail.maxServings <= 3;
        const badge = document.createElement("span");
        badge.className = "report-status" + (!avail.available ? " out" : isDetailLow ? " low" : "");
        badge.textContent = !avail.available
          ? "Needs Restock"
          : (isDetailLow ? "Low stock · " : "Available · ") + avail.maxServings + (avail.maxServings === 1 ? " serving available" : " servings available");
        statusWrap.appendChild(badge);
        if (!avail.available && avail.lackingIngredients.length) {
          const lack = document.createElement("p");
          lack.className = "menu-detail-lack-note";
          lack.textContent = "Lacking: " + avail.lackingIngredients.join(", ");
          statusWrap.appendChild(lack);
        }
        hero.appendChild(statusWrap);
        detailBody.appendChild(hero);

        const computeIngCost = function (itemObj, qtyUsed, unitUsed) {
          if (!itemObj) return 0;
          const itemPrice = Number(itemObj.price != null ? itemObj.price : Number(itemObj.priceCents || 0) / 100) || 0;
          if (itemPrice <= 0) return 0;
          const q = Number(qtyUsed || 0);
          if (q <= 0) return 0;
          if (itemObj.isPowderProduct && Number(itemObj.unitAmount || 0) > 0) {
            const baseUnit = String(itemObj.measurementUnit || "").toLowerCase();
            const reqUnit = String(unitUsed || baseUnit).toLowerCase();
            const converted = reqUnit && baseUnit && reqUnit !== baseUnit
              ? convertMeasurementUnit(q, reqUnit, baseUnit)
              : q;
            return (converted / Number(itemObj.unitAmount)) * itemPrice;
          }
          if (itemObj.isPackProduct && Number(itemObj.itemsPerPack || 1) > 1) {
            return (q / Number(itemObj.itemsPerPack)) * itemPrice;
          }
          return q * itemPrice;
        };

        if (mp.needsIngredients === false) {
          const linked = inv.find(function (it) { return String(it.id) === String(mp.linkedItemId); });
          const linkedCost = computeIngCost(linked, mp.linkedQty || 1, linked?.measurementUnit || "");
          const sellPrice = Number(mp.price || 0);
          const profit = sellPrice - linkedCost;
          const box = document.createElement("div");
          box.className = "menu-review-block";
          box.innerHTML =
            "<div><span>Selling Price</span><strong>" + money(sellPrice) + "</strong></div>" +
            "<div><span>Linked Inventory Item</span><strong>" + escapeText(linked ? linked.name : mp.linkedItemName) + "</strong></div>" +
            "<div><span>Ingredient / Item Cost</span><strong>" + money(linkedCost) + (linkedCost > 0 ? " (Est. profit: " + money(profit) + ")" : " (Set price on item in Dashboard)") + "</strong></div>" +
            "<div><span>Inventory Stock</span><strong>" + (linked ? Number(linked.quantity || 0) : 0) + " in stock (deducts " + (mp.linkedQty || 1) + "/checkout)</strong></div>";
          detailBody.appendChild(box);
        } else {
          avail.sizes.forEach(function (entry) {
            const box = document.createElement("div");
            box.className = "menu-review-block" + (entry.available ? "" : " is-lacking");
            const head = document.createElement("div");
            head.className = "menu-review-size-head";
            const left = document.createElement("strong");
            left.textContent = entry.size.name + " · " + (entry.available ? (entry.maxServings + " can be made") : "Needs Restock");
            const right = document.createElement("strong");
            right.textContent = money(entry.size.price || 0);
            head.append(left, right);
            const ul = document.createElement("ul");
            ul.className = "menu-review-ing-list";
            let sizeIngredientCost = 0;
            const rawIngs = Array.isArray(entry.size.ingredients) ? entry.size.ingredients : [];
            (entry.details || []).forEach(function (d, idx) {
              const rawIng = rawIngs[idx] || rawIngs.find(function (ri) { return String(ri.itemName || "").toLowerCase() === String(d.name || "").toLowerCase(); });
              const invItem = rawIng
                ? inv.find(function (it) { return String(it.id) === String(rawIng.itemId) || String(it.name || "").toLowerCase() === String(d.name || "").toLowerCase(); })
                : inv.find(function (it) { return String(it.name || "").toLowerCase() === String(d.name || "").toLowerCase(); });
              const ingCost = rawIng ? computeIngCost(invItem, rawIng.qty || rawIng.quantity || 0, rawIng.unit || "") : 0;
              sizeIngredientCost += ingCost;
              const li = document.createElement("li");
              li.className = d.ok ? "is-ok" : "is-missing";
              const costTag = ingCost > 0 ? " · Cost: " + money(ingCost) : " · Cost: ₱0.00";
              li.textContent = (d.ok ? "✓ " : "⚠ ") + d.name + " — " + d.req + costTag + " (Inventory: " + d.avail + ")";
              ul.appendChild(li);
            });
            const sellPrice = Number(entry.size.price || 0);
            const profit = sellPrice - sizeIngredientCost;
            const suggested = sizeIngredientCost > 0 ? Math.ceil((sizeIngredientCost / 0.45) / 5) * 5 : 0;
            const costFooter = document.createElement("div");
            costFooter.className = "costing-summary-card";
            costFooter.style.marginTop = "0.6rem";
            costFooter.style.padding = "0.6rem 0.75rem";
            costFooter.innerHTML =
              '<div class="costing-summary-row"><span>Total Ingredient Cost</span><strong>' + money(sizeIngredientCost) + "</strong></div>" +
              '<div class="costing-summary-row"><span>Est. Profit (Sell − Cost)</span><strong>' + money(profit) + "</strong></div>" +
              (suggested > 0 ? '<div class="costing-suggested-price"><span>Suggested Price (55% margin)</span><span>' + money(suggested) + "</span></div>" : "");
            box.append(head, ul, costFooter);
            detailBody.appendChild(box);
          });
        }

        if (editDetailBtn) {
          editDetailBtn.hidden = !canManage;
          editDetailBtn.onclick = function () {
            detailDialog.close();
            openMenuProductModal(mp);
          };
        }
        if (deleteDetailBtn) {
          deleteDetailBtn.hidden = !canManage;
          deleteDetailBtn.onclick = async function () {
            const confirmed = await showConfirmModal({
              eyebrow: "DELETE PRODUCT",
              title: 'Delete "' + mp.name + '"?',
              message: "This removes this product from Products and Checkout. Your Inventory items will not be affected.",
              confirmLabel: "Delete Product",
              danger: true,
            });
            if (!confirmed) return;
            try {
              const activeBiz = getActiveBusiness();
              if (typeof window.deleteMenuProductFromD1 === "function" && window.auth?.currentUser) {
                await window.deleteMenuProductFromD1(activeBiz.id, mp.id);
              }
              activeBiz.menuProducts = (activeBiz.menuProducts || []).filter(function (m) { return m.id !== mp.id; });
              persistState();
              detailDialog.close();
              renderMenuGrid();
              notify('Deleted "' + mp.name + '".');
            } catch (err) {
              notify(err.message || "Could not delete product.");
            }
          };
        }
        detailDialog.showModal();
      }
      document.getElementById("closeMenuDetailButton")?.addEventListener("click", function () { detailDialog.close(); });
      document.getElementById("closeMenuDetailFooterButton")?.addEventListener("click", function () { detailDialog.close(); });

      function renderMenuGrid() {
        const list = getMenuProductsList();
        const inv = getInventoryItemsList();
        if (countBadge) countBadge.textContent = String(list.length);

        const cats = getMenuCategoriesForBusiness(getActiveBusiness());
        if (shortcuts) {
          shortcuts.replaceChildren();
          const allChip = document.createElement("button");
          allChip.type = "button";
          allChip.className = "category-shortcut-btn" + (!selectedCategoryFilter ? " active" : "");
          allChip.setAttribute("aria-pressed", String(!selectedCategoryFilter));
          allChip.textContent = "All";
          const allBadge = document.createElement("span");
          allBadge.className = "category-shortcut-count";
          allBadge.textContent = String(list.length);
          allChip.appendChild(allBadge);
          allChip.addEventListener("click", function () { selectedCategoryFilter = ""; currentPage = 1; renderMenuGrid(); });
          shortcuts.appendChild(allChip);
          cats.forEach(function (c) {
            const count = list.filter(function (m) { return String(m.category || "").toLowerCase() === c.name.toLowerCase(); }).length;
            const isSel = selectedCategoryFilter.toLowerCase() === c.name.toLowerCase();
            const chip = document.createElement("button");
            chip.type = "button";
            chip.className = "category-shortcut-btn" + (isSel ? " active" : "");
            chip.setAttribute("aria-pressed", String(isSel));
            chip.textContent = c.name;
            if (count > 0) {
              const badge = document.createElement("span");
              badge.className = "category-shortcut-count";
              badge.textContent = String(count);
              chip.appendChild(badge);
            }
            chip.addEventListener("click", function () { selectedCategoryFilter = c.name; currentPage = 1; renderMenuGrid(); });
            shortcuts.appendChild(chip);
          });
          if (canManage) {
            const addCatChip = document.createElement("button");
            addCatChip.type = "button";
            addCatChip.className = "category-shortcut-btn category-add-btn";
            addCatChip.textContent = "+ Add category";
            addCatChip.addEventListener("click", function () {
              const dlg = document.createElement("dialog");
              dlg.className = "app-dialog account-dialog";
              dlg.innerHTML =
                '<form class="dialog-form">' +
                '<div class="dialog-heading"><div><p class="eyebrow">MENU CATEGORIES</p><h2>Add Category</h2></div><button class="dialog-close" type="button" aria-label="Close">×</button></div>' +
                '<label class="form-field">Category name *<input type="text" maxlength="40" placeholder="e.g. Frappe, Pastries" required /></label>' +
                '<label class="menu-category-ing-check"><input type="checkbox" checked /><span>Requires ingredients / recipe (uncheck for ready-to-sell items like Beverages)</span></label>' +
                '<p class="form-message" role="alert"></p>' +
                '<div class="dialog-actions"><button class="button button-cancel" type="button">Cancel</button><button class="button button-primary" type="submit">Add Category</button></div>' +
                '</form>';
              document.body.appendChild(dlg);
              const form = dlg.querySelector("form");
              const inp = dlg.querySelector('input[type="text"]');
              const chk = dlg.querySelector('input[type="checkbox"]');
              const err = dlg.querySelector(".form-message");
              dlg.querySelector(".dialog-close").addEventListener("click", function () { dlg.close(); });
              dlg.querySelector(".button-cancel").addEventListener("click", function () { dlg.close(); });
              dlg.addEventListener("close", function () { dlg.remove(); });
              form.addEventListener("submit", async function (ev) {
                ev.preventDefault();
                const res = await saveMenuCategoryForBusiness(inp.value, chk.checked);
                if (!res.ok) { err.textContent = res.error; return; }
                dlg.close();
                renderMenuGrid();
                notify('Category "' + res.category.name + '" added.');
              });
              dlg.showModal();
              inp.focus();
            });
            shortcuts.appendChild(addCatChip);
          }
        }

        const q = String(search?.value || "").trim().toLowerCase();
        const statusVal = String(status?.value || "");
        const evaluated = list.map(function (mp) {
          return { mp: mp, avail: evaluateMenuProductAvailability(mp, inv) };
        });
        const getMenuPriority = function (entry) {
          if (!entry.avail.available) return 0;
          if (entry.avail.maxServings <= 3) return 1;
          return 2;
        };
        const matches = evaluated.filter(function (entry) {
          const mp = entry.mp;
          const avail = entry.avail;
          const isOut = !avail.available;
          const isLow = avail.available && avail.maxServings <= 3;
          if (q && !(mp.name + " " + (mp.category || "") + " " + (mp.coffeeServing || "") + " " + (mp.coffeeBase || "") + " " + (mp.linkedItemName || "")).toLowerCase().includes(q)) return false;
          if (selectedCategoryFilter && String(mp.category || "").toLowerCase() !== selectedCategoryFilter.toLowerCase()) return false;
          if (statusVal === "out" && !isOut) return false;
          if (statusVal === "low" && !isLow) return false;
          if (statusVal === "active" && isOut) return false;
          return true;
        }).sort(function (a, b) {
          const rankA = getMenuPriority(a);
          const rankB = getMenuPriority(b);
          if (rankA !== rankB) return rankA - rankB;
          const servA = Number(a.avail.maxServings || 0);
          const servB = Number(b.avail.maxServings || 0);
          if (rankA === 1) {
            if (servA !== servB) return servA - servB;
          } else if (rankA === 2) {
            if (servB !== servA) return servB - servA;
          }
          return String(a.mp.name || "").localeCompare(String(b.mp.name || ""));
        });

        const totalPages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
        if (currentPage > totalPages) currentPage = totalPages;
        const paged = matches.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

        const displayHead = document.getElementById("ovDisplayTableHead");
        const displayStockLabel = document.getElementById("ovDisplayStockColLabel");
        if (displayStockLabel) displayStockLabel.textContent = "Availability";
        if (displayHead) displayHead.hidden = matches.length === 0;
        grid.hidden = matches.length === 0;
        grid.replaceChildren();
        paged.forEach(function (entry, idx) {
          const mp = entry.mp;
          const avail = entry.avail;
          const isOut = !avail.available;
          const isLow = avail.available && avail.maxServings <= 3;
          const card = document.createElement("article");
          card.className = "on-display-card menu-product-card" + (isOut ? " is-out out-of-stock" : "");
          card.setAttribute("role", "button");
          card.setAttribute("tabindex", "0");
          card.addEventListener("click", function () { openMenuProductDetail(mp); });
          card.addEventListener("keydown", function (e) {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openMenuProductDetail(mp); }
          });

          const colCode = document.createElement("div");
          colCode.className = "inv-col-code";
          const code = document.createElement("span");
          code.className = "product-code";
          const listIdx = list.indexOf(mp);
          code.textContent = mp.code || "MN-" + String((listIdx >= 0 ? listIdx : idx) + 1).padStart(3, "0");
          colCode.appendChild(code);

          const colProduct = document.createElement("div");
          colProduct.className = "inv-col-product";
          const titleEl = document.createElement("h3");
          titleEl.className = "product-name menu-card-title";
          titleEl.textContent = mp.name;
          const subEl = document.createElement("span");
          subEl.className = "inv-col-cat menu-card-sub";
          const coffeeTags = [mp.coffeeServing, mp.coffeeBase].filter(Boolean);
          const detailParts = [mp.category || "Menu"];
          if (mp.needsIngredients === false) {
            detailParts.push("Direct item · " + (mp.linkedItemName || "Inventory"));
          } else {
            if (coffeeTags.length) detailParts.push(coffeeTags.join(" · "));
            if (Array.isArray(mp.sizes) && mp.sizes.length) {
              detailParts.push(mp.sizes.map(function (s) { return s.name; }).join(", "));
            }
          }
          subEl.textContent = detailParts.join(" · ");
          colProduct.append(titleEl, subEl);

          const colStock = document.createElement("div");
          colStock.className = "inv-col-stock";
          if (isOut) {
            const outPill = document.createElement("span");
            outPill.className = "inv-out-pill";
            outPill.textContent = "NEEDS RESTOCK";
            colStock.appendChild(outPill);
            if (avail.lackingIngredients.length) {
              const lackSpan = document.createElement("span");
              lackSpan.className = "inv-expiry-meta";
              lackSpan.textContent = "Lacking: " + avail.lackingIngredients[0];
              colStock.appendChild(lackSpan);
            }
          } else {
            const stockBadges = document.createElement("div");
            stockBadges.className = "product-stock-badges";
            const statusBadge = document.createElement("span");
            statusBadge.className = "report-status" + (isLow ? " low" : "");
            statusBadge.textContent = isLow ? "Low stock" : "Active";
            const stockChip = document.createElement("span");
            stockChip.className = "on-display-stock-chip" + (isLow ? " is-low-chip" : "");
            stockChip.textContent = avail.maxServings + (avail.maxServings === 1 ? " serving" : " servings");
            stockBadges.append(statusBadge, stockChip);
            colStock.appendChild(stockBadges);
          }

          const colPrice = document.createElement("div");
          colPrice.className = "inv-col-price";
          const priceEl = document.createElement("strong");
          priceEl.className = "product-price on-display-price";
          if (mp.needsIngredients !== false && Array.isArray(mp.sizes) && mp.sizes.length > 1) {
            const prices = mp.sizes.map(function (s) { return Number(s.price || 0); });
            const minP = Math.min.apply(null, prices);
            const maxP = Math.max.apply(null, prices);
            priceEl.textContent = minP === maxP ? money(minP) : (money(minP) + " – " + money(maxP));
          } else {
            priceEl.textContent = money(mp.price || (mp.sizes && mp.sizes[0]?.price) || 0);
          }
          colPrice.appendChild(priceEl);

          const colActions = document.createElement("div");
          colActions.className = "inv-col-actions";
          const actionsWrap = document.createElement("div");
          actionsWrap.className = "product-card-actions";
          const detailsBtn = document.createElement("button");
          detailsBtn.type = "button";
          detailsBtn.className = "button button-soft button-sm card-action-btn";
          detailsBtn.textContent = canManage ? "View / Edit" : "View Details";
          detailsBtn.addEventListener("click", function (ev) {
            ev.stopPropagation();
            openMenuProductDetail(mp);
          });
          actionsWrap.appendChild(detailsBtn);
          colActions.appendChild(actionsWrap);

          card.append(colCode, colProduct, colStock, colPrice, colActions);
          grid.appendChild(card);
        });

        if (empty) {
          empty.hidden = matches.length > 0;
          if (!matches.length) {
            empty.textContent = list.length
              ? "No products match your filter."
              : 'No products yet. Click "+ Add Product" to create your first menu item.';
          }
        }
        renderPaginationBar(paginationBar, matches.length, currentPage, PAGE_SIZE, function (p) { currentPage = p; renderMenuGrid(); });
      }

      search?.addEventListener("input", debounceFn(function () { currentPage = 1; renderMenuGrid(); }, 120));
      status?.addEventListener("change", function () { currentPage = 1; renderMenuGrid(); });
      window.addEventListener("townmart:inventory-updated", renderMenuGrid);
      window.addEventListener("townmart:products-updated", renderMenuGrid);
      window.addEventListener("townmart:business-data-updated", renderMenuGrid);

      renderMenuGrid();
      if (typeof window.loadMenuProductsFromD1 === "function" && window.auth?.currentUser) {
        Promise.all([
          window.loadMenuProductsFromD1(biz.id).catch(function () { return null; }),
          typeof window.loadProductsFromFirestore === "function" ? window.loadProductsFromFirestore(biz.id).catch(function () { return null; }) : Promise.resolve(null),
        ]).then(function (results) {
          const activeBiz = getActiveBusiness();
          if (Array.isArray(results[0])) activeBiz.menuProducts = results[0];
          if (Array.isArray(results[1])) activeBiz.items = results[1];
          persistState();
          renderMenuGrid();
        });
      }
      return;
    }
    const search = document.getElementById("productSearchInput");
    const status = document.getElementById("productStatusFilter");
    const empty = document.getElementById("productPageEmpty");
    const shortcuts = document.getElementById("productCategoryShortcuts");
    const paginationBar = document.getElementById("productsPagination");
    let selectedCategoryFilter = "";
    let currentPage = 1;
    const PAGE_SIZE = 10;
    const countBadge = document.getElementById("onDisplayCountBadge");
    const addStockDialog = document.getElementById("addStockDialog");
    const addStockForm = document.getElementById("addStockForm");
    const moveToInventoryDialog = document.getElementById("moveToInventoryDialog");
    const moveToInventoryForm = document.getElementById("moveToInventoryForm");
    let stockProductId = "";
    let stockDirection = "IN";
    let moveProductId = "";
    const selectedProducts = new Set();
    const removeProductsDialog = document.getElementById("removeProductsConfirm");
    const removeSelectedButton = document.getElementById("removeSelectedProducts");
    const selectAll = document.getElementById("selectAllProducts");
    const selectAllWrap = document.getElementById("selectAllProductsWrap");

    const productDialogController = initSharedProductDialog(function () {
      render();
      window.dispatchEvent(new Event("townmart:products-updated"));
    });

    function render() {
      const products = read(keys.inventory, []).filter(function (product) {
        return product.catalogListed !== false &&
          (!product.businessId || product.businessId === activeBusinessId());
      });
      const staffView = !["Admin", "Owner"].includes(getCurrentUser()?.role);
      if (removeSelectedButton) removeSelectedButton.hidden = staffView;
      if (selectAllWrap) selectAllWrap.hidden = staffView;
      if (countBadge) countBadge.textContent = String(products.length);

      if (selectedCategoryFilter && !products.some(function (p) { return p.category === selectedCategoryFilter; })) {
        selectedCategoryFilter = "";
      }
      renderCategoryShortcuts(shortcuts, selectedCategoryFilter, function (cat) {
        selectedCategoryFilter = cat;
        currentPage = 1;
        render();
      }, products, { allowAddCategory: false, onlyPresentCategories: true });

      const productIds = new Set(
        products.map(function (product) {
          return product.id;
        }),
      );
      Array.from(selectedProducts).forEach(function (id) {
        if (!productIds.has(id)) selectedProducts.delete(id);
      });
      const savedLowStockThreshold = Number(
        read(keys.preferences, {}).lowStockThreshold ?? 5,
      );
      const getDisplayStockPriority = function (product) {
        const avail = checkoutAvailableQuantity(product);
        if (avail <= 0) return 0;
        const threshold = Number(product.lowStockThreshold ?? savedLowStockThreshold);
        if (avail <= threshold) return 1;
        return 2;
      };
      const matches = products.filter(function (product) {
        const query = search.value.trim().toLowerCase();
        const avail = checkoutAvailableQuantity(product);
        const isOut = avail === 0;
        const isLow = !isOut && avail <= Number(product.lowStockThreshold ?? savedLowStockThreshold);
        const name = String(product.name || "").toLowerCase();
        const cat = String(product.category || "").toLowerCase();
        const sub = String(product.subCategory || "").toLowerCase();
        const matchQ = !query || (query.length === 1 ? name.includes(query) : (name + " " + cat + " " + sub).includes(query));
        return (
          matchQ &&
          (!selectedCategoryFilter || product.category === selectedCategoryFilter) &&
          (!status.value ||
            (status.value === "out" ? isOut : status.value === "low" ? isLow : !isOut))
        );
      }).sort(function (a, b) {
        const rankA = getDisplayStockPriority(a);
        const rankB = getDisplayStockPriority(b);
        if (rankA !== rankB) return rankA - rankB;
        const availA = checkoutAvailableQuantity(a);
        const availB = checkoutAvailableQuantity(b);
        if (rankA === 1) {
          if (availA !== availB) return availA - availB;
        } else if (rankA === 2) {
          if (availB !== availA) return availB - availA;
        }
        const totalDiff = Number(b.quantity || 0) - Number(a.quantity || 0);
        if (totalDiff !== 0) return totalDiff;
        return String(a.name || "").localeCompare(String(b.name || ""));
      });

      const totalPages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
      if (currentPage > totalPages) currentPage = totalPages;
      const pagedMatches = matches.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

      const displayHead = document.getElementById("ovDisplayTableHead");
      const displayStockLabel = document.getElementById("ovDisplayStockColLabel");
      if (displayStockLabel) displayStockLabel.textContent = "Display Stock & Expiry";
      if (displayHead) displayHead.hidden = matches.length === 0;
      grid.hidden = matches.length === 0;
      grid.replaceChildren();
      pagedMatches.forEach(function (product) {
        const avail = checkoutAvailableQuantity(product);
        const out = avail === 0;
        const low = !out && avail <= Number(product.lowStockThreshold ?? savedLowStockThreshold);

        const card = document.createElement("article");
        card.className =
          "on-display-card" +
          (selectedProducts.has(product.id) ? " selected" : "") +
          (out ? " is-out out-of-stock" : "");

        const colCode = document.createElement("div");
        colCode.className = "inv-col-code";
        const code = document.createElement("span");
        code.className = "product-code";
        code.textContent = product.code || "TM-" + String(products.indexOf(product) + 1).padStart(3, "0");
        colCode.appendChild(code);

        const colProduct = document.createElement("div");
        colProduct.className = "inv-col-product";
        const name = document.createElement("h3");
        name.className = "product-name";
        name.textContent = product.name;
        const cat = document.createElement("span");
        cat.className = "inv-col-cat";
        cat.textContent = product.category + (product.subCategory ? " · " + product.subCategory : "");
        colProduct.append(name, cat);
        const displayAside = buildSetAsideBadgeText(product);
        if (displayAside) {
          const metaBadges = document.createElement("div");
          metaBadges.className = "inv-col-badges";
          const asideChip = document.createElement("span");
          asideChip.className = "product-set-aside-badge";
          asideChip.textContent = "📦 " + displayAside;
          metaBadges.appendChild(asideChip);
          colProduct.appendChild(metaBadges);
        }

        const colStock = document.createElement("div");
        colStock.className = "inv-col-stock";
        if (out) {
          const outPill = document.createElement("span");
          outPill.className = "inv-out-pill";
          outPill.textContent = "FOR RESTOCK";
          colStock.appendChild(outPill);
        } else {
          const stockBadges = document.createElement("div");
          stockBadges.className = "product-stock-badges";
          const badge = document.createElement("span");
          badge.className = "report-status" + (low ? " low" : "");
          badge.textContent = low ? "Low stock" : "Active";
          const stockChip = document.createElement("span");
          stockChip.className = "on-display-stock-chip";
          if (product.isEggProduct) {
            const e = getEggCounts(product);
            stockChip.textContent = e.displayEggs + " eggs (" + avail + (avail === 1 ? " tray" : " trays") + ")";
          } else if (product.isPowderProduct && Number(product.unitAmount || 0) > 0) {
            const p = getPowderStats(product, true);
            stockChip.textContent = avail + " stock · " + formatDecimal(p.openRemaining) + "/" + formatDecimal(p.unitAmount) + p.unit;
          } else {
            stockChip.textContent = avail + " on display";
          }
          stockBadges.append(badge, stockChip);
          colStock.appendChild(stockBadges);
        }
        const cleanExpiryText = String(expiryLabel(product) || "").replace(/\s*\(no stock\)/i, "").trim();
        if (cleanExpiryText) {
          const expSpan = document.createElement("span");
          expSpan.className = "inv-expiry-meta";
          expSpan.textContent = cleanExpiryText;
          colStock.appendChild(expSpan);
        }

        const colPrice = document.createElement("div");
        colPrice.className = "inv-col-price";
        const price = document.createElement("strong");
        price.className = "product-price on-display-price";
        price.textContent = moneyCents(
          Number.isInteger(product.priceCents)
            ? product.priceCents
            : Math.round(Number(product.price || 0) * 100),
        );
        colPrice.appendChild(price);

        const colActions = document.createElement("div");
        colActions.className = "inv-col-actions";
        const actions = document.createElement("div");
        actions.className = "on-display-actions product-card-actions";

        const addDisplayButton = document.createElement("button");
        addDisplayButton.type = "button";
        addDisplayButton.className = "button button-primary button-sm with-icon card-action-btn";
        addDisplayButton.innerHTML = '<svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14"/><path d="M5 12h14"/></svg><span>Add Display</span>';
        addDisplayButton.addEventListener("click", async function () {
          const inventoryAvailable = Math.max(0, Number(product.quantity || 0) - avail);
          if (inventoryAvailable < 1) {
            await showConfirmModal({
              eyebrow: "NO INVENTORY STOCK",
              title: "This Product has no stock.",
              message: "There are no available units of “" + product.name + "” in Inventory to move to On Display. Restock it in Inventory first.",
              confirmLabel: "OK",
              cancelLabel: "Close",
              danger: true,
            });
            return;
          }
          stockProductId = product.id;
          stockDirection = "TO_DISPLAY";
          document.getElementById("addStockHeading").textContent = "Add Display · " + product.name;
          document.getElementById("stockProductCurrent").textContent =
            inventoryAvailable + " units available in Inventory (" + avail + " currently On Display).";
          document.getElementById("stockQuantityLabel").textContent = "Quantity to move to On Display";
          const lowStockField = document.getElementById("stockLowStockField");
          if (lowStockField) lowStockField.hidden = true;
          const expiryField = document.getElementById("stockExpiryField");
          if (expiryField) expiryField.hidden = true;
          const noExpiryNote = document.getElementById("stockNoExpiryNote");
          if (noExpiryNote) noExpiryNote.hidden = true;
          const qtyInput = document.getElementById("stockQuantityInput");
          qtyInput.min = "1";
          qtyInput.max = String(inventoryAvailable);
          qtyInput.value = "1";
          document.getElementById("addStockSubmitButton").textContent = "Add to Display";
          addStockDialog.showModal();
        });
        actions.appendChild(addDisplayButton);

        const catalogButton = document.createElement("button");
        catalogButton.type = "button";
        catalogButton.className = "button button-soft button-sm with-icon card-action-btn";
        catalogButton.innerHTML = '<svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5"/><path d="m11 6-6 6 6 6"/></svg><span>To Inventory</span>';
        catalogButton.title = "Move stock to Inventory";
        catalogButton.disabled = avail < 1;
        catalogButton.addEventListener("click", function () {
          moveProductId = product.id;
          document.getElementById("moveToInventoryHeading").textContent = "Move " + product.name + " to Inventory";
          document.getElementById("moveToInventoryAvailable").textContent =
            avail + " units available On Display. Choose how many to move.";
          document.getElementById("moveToInventoryQuantity").max = String(avail);
          document.getElementById("moveToInventoryQuantity").value = String(avail > 0 ? 1 : 0);
          document.getElementById("moveToInventoryError").textContent = "";
          document.getElementById("confirmMoveToInventoryButton").disabled = avail < 1;
          moveToInventoryDialog.showModal();
        });
        actions.appendChild(catalogButton);
        colActions.appendChild(actions);

        card.append(colCode, colProduct, colStock, colPrice, colActions);
        grid.appendChild(card);
      });

      empty.hidden = matches.length > 0;
      renderPaginationBar(paginationBar, matches.length, currentPage, PAGE_SIZE, function (nextPage) {
        currentPage = nextPage;
        render();
        grid.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      updateSelectionControls(matches);
    }

    function updateSelectionControls(visibleProducts) {
      const countEl = document.getElementById("selectedProductCount");
      if (countEl) countEl.textContent = String(selectedProducts.size);
      if (removeSelectedButton) removeSelectedButton.disabled = selectedProducts.size === 0;
      const visible = visibleProducts || [];
      const selectedVisible = visible.filter(function (product) {
        return selectedProducts.has(product.id);
      }).length;
      if (selectAll) {
        selectAll.checked = visible.length > 0 && selectedVisible === visible.length;
        selectAll.indeterminate = selectedVisible > 0 && selectedVisible < visible.length;
        selectAll.disabled = visible.length === 0 || !["Admin", "Owner"].includes(getCurrentUser()?.role);
      }
    }

    [search, status].forEach(function (control) {
      control?.addEventListener(control === search ? "input" : "change", function () {
        currentPage = 1;
        render();
      });
    });
    window.addEventListener("townmart:categories-updated", render);
    window.addEventListener("townmart:products-updated", render);
    window.addEventListener("townmart:business-data-updated", render);
    window.addEventListener("storage", function (event) {
      if (event.key === stateKey) render();
    });

    function closeStockDialog() {
      addStockDialog.close();
      stockProductId = "";
      document.getElementById("stockQuantityInput").removeAttribute("max");
    }
    document.getElementById("closeAddStockButton")?.addEventListener("click", closeStockDialog);
    document.getElementById("cancelAddStockButton")?.addEventListener("click", closeStockDialog);

    function closeMoveToInventoryDialog() {
      moveToInventoryDialog.close();
      moveProductId = "";
      document.getElementById("moveToInventoryQuantity").removeAttribute("max");
    }
    document.getElementById("closeMoveToInventoryButton")?.addEventListener("click", closeMoveToInventoryDialog);
    document.getElementById("cancelMoveToInventoryButton")?.addEventListener("click", closeMoveToInventoryDialog);

    let movingToInventory = false;
    moveToInventoryForm?.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (movingToInventory) return;
      const quantity = Number(document.getElementById("moveToInventoryQuantity").value);
      const product = getItems(activeBusinessId()).find(function (item) { return item.id === moveProductId; });
      const available = product ? checkoutAvailableQuantity(product) : 0;
      const error = document.getElementById("moveToInventoryError");
      if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > available) {
        error.textContent = "Enter a whole quantity from 1 to " + available + ".";
        return;
      }
      movingToInventory = true;
      const submit = document.getElementById("confirmMoveToInventoryButton");
      submit.disabled = true;
      const result = await moveCheckoutStockToInventory(moveProductId, quantity);
      movingToInventory = false;
      if (!result.ok) {
        error.textContent = result.error;
        submit.disabled = false;
        return;
      }
      closeMoveToInventoryDialog();
      render();
      notify(quantity + " units moved from On Display to Inventory. " + checkoutAvailableQuantity(result.item) + " remain On Display.");
      submit.disabled = false;
    });

    let addingStock = false;
    addStockForm?.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (addingStock) return;
      const quantityToAdd = Number(document.getElementById("stockQuantityInput").value);
      const targetProduct = getItems(activeBusinessId()).find(function (item) { return item.id === stockProductId; });
      if (!targetProduct) {
        closeStockDialog();
        return;
      }
      const inventoryAvailable = Math.max(0, Number(targetProduct.quantity || 0) - checkoutAvailableQuantity(targetProduct));
      if (inventoryAvailable < 1) {
        closeStockDialog();
        await showConfirmModal({
          eyebrow: "NO INVENTORY STOCK",
          title: "This Product has no stock.",
          message: "There are no available units of “" + targetProduct.name + "” in Inventory to move to On Display. Restock it in Inventory first.",
          confirmLabel: "OK",
          cancelLabel: "Close",
          danger: true,
        });
        return;
      }
      if (!Number.isInteger(quantityToAdd) || quantityToAdd < 1 || quantityToAdd > inventoryAvailable) {
        notify("Enter a whole quantity from 1 to " + inventoryAvailable + ".");
        return;
      }
      addingStock = true;
      const submitButton = addStockForm.querySelector('[type="submit"]');
      submitButton.disabled = true;
      const result = await moveInventoryStockToProducts(stockProductId, quantityToAdd);
      if (!result.ok) {
        notify(result.error);
        addingStock = false;
        submitButton.disabled = false;
        return;
      }
      const product = result.item;
      closeStockDialog();
      render();
      notify(quantityToAdd + " units moved from Inventory to On Display for " + product.name + ".");
      addingStock = false;
      submitButton.disabled = false;
    });

    selectAll?.addEventListener("change", function () {
      const products = read(keys.inventory, []).filter(function (product) {
        return product.catalogListed !== false;
      });
      const query = search.value.trim().toLowerCase();
      const visible = products.filter(function (product) {
        const isOut = checkoutAvailableQuantity(product) === 0;
        return (
          (!query ||
            (product.name + " " + product.category + " " + (product.subCategory || ""))
              .toLowerCase()
              .includes(query)) &&
          (!category.value || product.category === category.value) &&
          (!status.value || (status.value === "out" ? isOut : !isOut))
        );
      });
      visible.forEach(function (product) {
        if (selectAll.checked) selectedProducts.add(product.id);
        else selectedProducts.delete(product.id);
      });
      render();
    });

    removeSelectedButton?.addEventListener("click", function () {
      if (!selectedProducts.size) return;
      const chosen = read(keys.inventory, []).filter(function (product) {
        return selectedProducts.has(product.id);
      });
      document.getElementById("removeProductsConfirmText").textContent =
        "Remove " +
        chosen.length +
        (chosen.length === 1 ? " product from" : " products from") +
        " your inventory? This action cannot be undone.";
      removeProductsDialog.showModal();
    });
    document.getElementById("cancelRemoveProducts")?.addEventListener("click", function () {
      removeProductsDialog.close();
    });
    document.getElementById("confirmRemoveProducts")?.addEventListener("click", async function () {
      if (!can(getCurrentUser()?.role, "product.delete")) {
        notify("You don't have access to remove products.");
        return;
      }
      const result = await removeItems(Array.from(selectedProducts));
      if (!result.ok) {
        notify(result.error);
        return;
      }
      const chosen = result.removed;
      if (!chosen.length) {
        removeProductsDialog.close();
        return;
      }
      selectedProducts.clear();
      removeProductsDialog.close();
      render();
      notify(
        chosen.length +
          (chosen.length === 1 ? " product removed." : " products removed."),
      );
    });
    updateSharedProfile();
    setAvatar(document.getElementById("productHeaderAvatar"), currentAccountProfile());
    window.addEventListener("townmart:products-updated", render);
    render();
  }

  function initCheckout() {
    const grid = document.getElementById("checkoutProductGrid");
    if (!grid) return;

    if (isMenuBusiness()) {
      const biz = getActiveBusiness();
      const search = document.getElementById("checkoutSearch");
      const shortcuts = document.getElementById("checkoutCategoryShortcuts");
      const paginationBar = document.getElementById("checkoutPagination");
      const countEl = document.getElementById("checkoutProductCount");
      const noProductsEl = document.getElementById("checkoutNoProducts");
      const cartItemsEl = document.getElementById("checkoutCartItems");
      const totalEl = document.getElementById("checkoutTotal");
      const cashInput = document.getElementById("checkoutCashReceived");
      const quickCash = document.getElementById("checkoutQuickCash");
      const changeRow = document.getElementById("checkoutChangeRow");
      const changeLabel = document.getElementById("checkoutChangeLabel");
      const changeAmount = document.getElementById("checkoutChangeAmount");
      const clearBtn = document.getElementById("clearCheckout");
      const completeBtn = document.getElementById("completeCheckout");

      let selectedCategoryFilter = "";
      let currentPage = 1;
      const PAGE_SIZE = 9;
      let currentTotalCents = 0;
      let checkoutSubmitting = false;
      const selectedSizeByProduct = new Map();
      const cart = new Map(); // key: mpId:sizeId -> { mp, size, qty }

      window.TownMartCheckoutBridge = {
        mode: "menu",
        getCartSnapshot: function () {
          const items = [];
          cart.forEach(function (entry) {
            const unitPriceCents = entry.size
              ? Number(entry.size.priceCents ?? Math.round(Number(entry.size.price || 0) * 100))
              : Number(entry.mp.priceCents ?? Math.round(Number(entry.mp.price || 0) * 100));
            items.push({
              menuProductId: entry.mp.id,
              sizeId: entry.size ? entry.size.id : "",
              sizeName: entry.size ? entry.size.name : "",
              name: entry.mp.name + (entry.size ? " (" + entry.size.name + ")" : ""),
              baseName: entry.mp.name,
              qty: Number(entry.qty || 1),
              priceCents: unitPriceCents,
            });
          });
          return { items: items, totalCents: currentTotalCents };
        },
        restoreCartItems: function (savedItems) {
          const menuList = getMenuList();
          let restoredCount = 0;
          (savedItems || []).forEach(function (it) {
            const qty = Math.max(1, Math.floor(Number(it.qty || it.quantity || 1)));
            const mp = menuList.find(function (m) {
              if (it.menuProductId && String(m.id) === String(it.menuProductId)) return true;
              const n = String(it.baseName || it.name || "").trim().toLowerCase();
              return n && (String(m.name || "").trim().toLowerCase() === n || n.startsWith(String(m.name || "").trim().toLowerCase() + " ("));
            });
            if (!mp) return;
            let size = null;
            if (Array.isArray(mp.sizes) && mp.sizes.length) {
              size = mp.sizes.find(function (s) {
                return (it.sizeId && String(s.id) === String(it.sizeId)) ||
                  (it.sizeName && String(s.name || "").toLowerCase() === String(it.sizeName).toLowerCase());
              }) || mp.sizes[0];
            }
            const key = mp.id + ":" + (size ? size.id : "single");
            const existing = cart.get(key);
            if (existing) {
              existing.qty += qty;
            } else {
              cart.set(key, { mp: mp, size: size, qty: qty });
            }
            restoredCount += qty;
          });
          renderCart();
          if (typeof renderMenuCheckout === "function") renderMenuCheckout();
          return restoredCount;
        },
      };

      function getMenuList() {
        const b = getActiveBusiness();
        return Array.isArray(b?.menuProducts) ? b.menuProducts : [];
      }
      function getInvList() {
        return read(keys.inventory, []).filter(function (it) {
          return !it.businessId || it.businessId === activeBusinessId();
        });
      }
      function hasValidCash() {
        if (!cashInput) return true;
        const raw = cashInput.value.trim();
        if (raw === "") return false;
        const parsed = Number(raw);
        return Number.isFinite(parsed) && parsed >= 0;
      }
      function updateChange() {
        if (completeBtn) completeBtn.disabled = checkoutSubmitting || !cart.size || !hasValidCash();
        if (!changeAmount || !changeRow || !changeLabel) return;
        const raw = cashInput ? cashInput.value.trim() : "";
        if (!raw || currentTotalCents === 0) {
          changeLabel.textContent = "Change";
          changeAmount.textContent = "₱0.00";
          changeRow.classList.remove("is-short", "is-ready");
          return;
        }
        const paidCents = Math.round(Number(raw) * 100);
        if (!Number.isFinite(paidCents) || paidCents < 0) return;
        const diff = paidCents - currentTotalCents;
        if (diff < 0) {
          changeLabel.textContent = "Short by";
          changeAmount.textContent = moneyCents(Math.abs(diff));
          changeRow.classList.add("is-short");
          changeRow.classList.remove("is-ready");
        } else {
          changeLabel.textContent = "Change";
          changeAmount.textContent = moneyCents(diff);
          changeRow.classList.remove("is-short");
          changeRow.classList.add("is-ready");
        }
      }
      function renderCart() {
        if (!cartItemsEl || !totalEl) return;
        cartItemsEl.replaceChildren();
        currentTotalCents = 0;
        if (!cart.size) {
          const p = document.createElement("p");
          p.className = "checkout-cart-empty";
          p.textContent = "Select a product to add it to this checkout.";
          cartItemsEl.appendChild(p);
          totalEl.textContent = "₱0.00";
          updateChange();
          return;
        }
        const invSnapshot = getInvList();
        cart.forEach(function (entry, key) {
          const avail = evaluateMenuProductAvailability(entry.mp, invSnapshot);
          const maxAvailable = Math.max(
            1,
            entry.size
              ? (avail.sizes.find(function (s) { return s.size.id === entry.size.id; })?.maxServings || 0)
              : avail.maxServings,
          );
          const unitPriceCents = entry.size
            ? Number(entry.size.priceCents ?? Math.round(Number(entry.size.price || 0) * 100))
            : Number(entry.mp.priceCents ?? Math.round(Number(entry.mp.price || 0) * 100));
          const subCents = unitPriceCents * entry.qty;
          currentTotalCents += subCents;

          const row = document.createElement("div");
          row.className = "checkout-cart-item";

          const info = document.createElement("div");
          info.className = "checkout-cart-info";
          const title = document.createElement("strong");
          const sizeTag = entry.size && ((entry.mp.sizes || []).length > 1 || String(entry.size.name || "").toLowerCase() !== "regular")
            ? " (" + entry.size.name + ")"
            : "";
          title.textContent = entry.mp.name + sizeTag;
          const unitP = document.createElement("small");
          const realMax = entry.size
            ? (avail.sizes.find(function (s) { return s.size.id === entry.size.id; })?.maxServings || 0)
            : avail.maxServings;
          unitP.textContent = moneyCents(unitPriceCents) + " each · " + realMax + " available";
          info.append(title, unitP);

          const controls = document.createElement("div");
          controls.className = "checkout-quantity-controls";
          const minus = document.createElement("button");
          minus.type = "button";
          minus.textContent = "−";
          minus.setAttribute("aria-label", "Decrease " + entry.mp.name + " quantity");
          const quantity = document.createElement("input");
          quantity.type = "number";
          quantity.min = "1";
          quantity.step = "1";
          quantity.max = String(maxAvailable);
          quantity.value = String(entry.qty);
          quantity.setAttribute("aria-label", entry.mp.name + " quantity");
          const plus = document.createElement("button");
          plus.type = "button";
          plus.textContent = "+";
          plus.setAttribute("aria-label", "Increase " + entry.mp.name + " quantity");
          plus.disabled = entry.qty >= realMax;
          minus.addEventListener("click", function () {
            if (entry.qty <= 1) cart.delete(key);
            else entry.qty -= 1;
            renderCart();
            renderProducts();
          });
          plus.addEventListener("click", function () {
            if (entry.qty >= realMax) {
              notify("Not enough ingredients in Inventory for more of " + entry.mp.name + ".");
              return;
            }
            entry.qty += 1;
            renderCart();
            renderProducts();
          });
          quantity.addEventListener("change", function () {
            const next = Number(quantity.value);
            if (!Number.isInteger(next) || next < 1 || next > realMax) {
              notify("Enter a whole quantity from 1 to " + realMax + ".");
              quantity.value = String(entry.qty);
              return;
            }
            entry.qty = next;
            renderCart();
            renderProducts();
          });
          const controlsStack = document.createElement("div");
          controlsStack.className = "checkout-controls-stack";
          controls.append(minus, quantity, plus);
          const quickRow = document.createElement("div");
          quickRow.className = "checkout-quick-qty";
          quickRow.setAttribute("role", "group");
          quickRow.setAttribute("aria-label", "Quick quantity adjustments for " + entry.mp.name);
          [-5, 5, 10].forEach(function (step) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "qty-quick-btn" + (step < 0 ? " is-deduct" : "");
            btn.textContent = (step > 0 ? "+" : "") + step;
            btn.disabled = step < 0 ? entry.qty <= 1 : entry.qty >= realMax;
            btn.addEventListener("click", function () {
              const next = Math.min(realMax, Math.max(1, entry.qty + step));
              if (next === entry.qty) return;
              entry.qty = next;
              renderCart();
              renderProducts();
            });
            quickRow.appendChild(btn);
          });
          controlsStack.append(controls, quickRow);

          const amount = document.createElement("b");
          amount.className = "checkout-line-total";
          amount.textContent = moneyCents(subCents);

          row.append(info, controlsStack, amount);
          cartItemsEl.appendChild(row);
        });
        totalEl.textContent = moneyCents(currentTotalCents);
        updateChange();
      }

      function renderProducts() {
        const list = getMenuList();
        const inv = getInvList();
        const cats = getMenuCategoriesForBusiness(getActiveBusiness());
        if (shortcuts) {
          shortcuts.replaceChildren();
          const allChip = document.createElement("button");
          allChip.type = "button";
          allChip.className = "category-shortcut-btn" + (!selectedCategoryFilter ? " active" : "");
          allChip.setAttribute("aria-pressed", String(!selectedCategoryFilter));
          allChip.textContent = "All";
          const allBadge = document.createElement("span");
          allBadge.className = "category-shortcut-count";
          allBadge.textContent = String(list.length);
          allChip.appendChild(allBadge);
          allChip.addEventListener("click", function () { selectedCategoryFilter = ""; currentPage = 1; renderProducts(); });
          shortcuts.appendChild(allChip);
          cats.forEach(function (c) {
            const count = list.filter(function (m) { return String(m.category || "").toLowerCase() === c.name.toLowerCase(); }).length;
            const isSel = selectedCategoryFilter.toLowerCase() === c.name.toLowerCase();
            const chip = document.createElement("button");
            chip.type = "button";
            chip.className = "category-shortcut-btn" + (isSel ? " active" : "");
            chip.setAttribute("aria-pressed", String(isSel));
            chip.textContent = c.name;
            if (count > 0) {
              const badge = document.createElement("span");
              badge.className = "category-shortcut-count";
              badge.textContent = String(count);
              chip.appendChild(badge);
            }
            chip.addEventListener("click", function () { selectedCategoryFilter = c.name; currentPage = 1; renderProducts(); });
            shortcuts.appendChild(chip);
          });
        }

        const q = String(search?.value || "").trim().toLowerCase();
        const matches = list
          .filter(function (mp) {
            if (q && !(mp.name + " " + (mp.category || "") + " " + (mp.coffeeServing || "") + " " + (mp.coffeeBase || "") + " " + (mp.linkedItemName || "")).toLowerCase().includes(q)) return false;
            if (selectedCategoryFilter && String(mp.category || "").toLowerCase() !== selectedCategoryFilter.toLowerCase()) return false;
            return true;
          })
          .map(function (mp) {
            return { mp: mp, avail: evaluateMenuProductAvailability(mp, inv) };
          })
          .sort(function (a, b) {
            const availDiff = (b.avail.available ? 1 : 0) - (a.avail.available ? 1 : 0);
            if (availDiff !== 0) return availDiff;
            const servDiff = Number(b.avail.maxServings || 0) - Number(a.avail.maxServings || 0);
            if (servDiff !== 0) return servDiff;
            return String(a.mp.name || "").localeCompare(String(b.mp.name || ""));
          });

        if (countEl) countEl.textContent = matches.length + (matches.length === 1 ? " product" : " products");
        const totalPages = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
        if (currentPage > totalPages) currentPage = totalPages;
        const paged = matches.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

        function addMenuSizeToCart(mp, sizeObj, maxServings) {
          const sId = sizeObj ? sizeObj.id : "base";
          const cartKey = mp.id + ":" + sId;
          const current = cart.get(cartKey);
          if (current) {
            if (current.qty >= maxServings) {
              notify("Maximum available servings reached for " + mp.name + (sizeObj ? " (" + sizeObj.name + ")" : "") + ".");
              return false;
            }
            current.qty += 1;
          } else {
            cart.set(cartKey, { mp: mp, size: sizeObj || null, qty: 1 });
          }
          renderCart();
          renderProducts();
          return true;
        }

        function openCheckoutSizePicker(mp, avail) {
          const dialog = document.createElement("dialog");
          dialog.className = "app-dialog checkout-size-dialog";
          dialog.setAttribute("aria-label", "Choose size for " + mp.name);

          const head = document.createElement("div");
          head.className = "dialog-heading";
          const headLeft = document.createElement("div");
          headLeft.className = "checkout-size-dialog-head";
          const headCopy = document.createElement("div");
          const eyebrow = document.createElement("p");
          eyebrow.className = "eyebrow";
          eyebrow.textContent = "CHOOSE SIZE";
          const title = document.createElement("h2");
          title.textContent = mp.name;
          const sub = document.createElement("p");
          sub.className = "form-note";
          sub.style.margin = "2px 0 0";
          const coffeeTags = [mp.coffeeServing, mp.coffeeBase].filter(Boolean).join(" · ");
          sub.textContent = coffeeTags ? (mp.category + " · " + coffeeTags) : mp.category;
          headCopy.append(eyebrow, title, sub);
          headLeft.appendChild(headCopy);

          const closeBtn = document.createElement("button");
          closeBtn.type = "button";
          closeBtn.className = "dialog-close";
          closeBtn.setAttribute("aria-label", "Close size selector");
          closeBtn.textContent = "×";
          closeBtn.addEventListener("click", function () { dialog.close(); });
          head.append(headLeft, closeBtn);

          const listEl = document.createElement("div");
          listEl.className = "checkout-size-options";
          (avail.sizes || []).forEach(function (sEntry) {
            const sKey = mp.id + ":" + sEntry.size.id;
            const inCart = cart.get(sKey)?.qty || 0;
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "checkout-size-option-btn" + (!sEntry.available ? " is-out" : "") + (inCart > 0 ? " is-in-cart" : "");
            btn.disabled = !sEntry.available;

            const left = document.createElement("span");
            left.className = "checkout-size-option-left";
            const sName = document.createElement("strong");
            sName.textContent = sEntry.size.name;
            if (inCart > 0) {
              const badge = document.createElement("span");
              badge.className = "checkout-size-in-cart-badge";
              badge.textContent = inCart + " in cart";
              sName.appendChild(badge);
            }
            const sMeta = document.createElement("small");
            sMeta.textContent = sEntry.available
              ? (sEntry.maxServings + (sEntry.maxServings === 1 ? " serving available" : " servings available"))
              : "Needs Restock";
            left.append(sName, sMeta);

            const priceSpan = document.createElement("span");
            priceSpan.className = "checkout-size-option-price";
            priceSpan.textContent = money(Number(sEntry.size.price || 0));

            btn.append(left, priceSpan);
            btn.addEventListener("click", function () {
              if (addMenuSizeToCart(mp, sEntry.size, Number(sEntry.maxServings || 0))) {
                dialog.close();
              }
            });
            listEl.appendChild(btn);
          });

          const actions = document.createElement("div");
          actions.className = "dialog-actions";
          const cancelBtn = document.createElement("button");
          cancelBtn.type = "button";
          cancelBtn.className = "button button-cancel";
          cancelBtn.textContent = "Cancel";
          cancelBtn.addEventListener("click", function () { dialog.close(); });
          actions.appendChild(cancelBtn);

          dialog.append(head, listEl, actions);
          dialog.addEventListener("click", function (ev) {
            if (ev.target === dialog) dialog.close();
          });
          dialog.addEventListener("close", function () { dialog.remove(); });
          document.body.appendChild(dialog);
          dialog.showModal();
        }

        const checkoutHead = document.getElementById("ovCheckoutTableHead");
        const checkoutStockLabel = document.getElementById("ovCheckoutStockColLabel");
        if (checkoutStockLabel) checkoutStockLabel.textContent = "Availability";
        if (checkoutHead) checkoutHead.hidden = matches.length === 0;
        grid.hidden = matches.length === 0;
        grid.replaceChildren();
        paged.forEach(function (itemEntry, idx) {
          const mp = itemEntry.mp;
          const avail = itemEntry.avail;
          const hasSizes = mp.needsIngredients !== false && Array.isArray(mp.sizes) && mp.sizes.length > 0;
          const hasMultiSizes = hasSizes && mp.sizes.length > 1;
          const singleSizeEntry = hasSizes ? avail.sizes[0] : null;
          const activeAvailable = hasMultiSizes
            ? Boolean(avail.available)
            : (hasSizes ? Boolean(singleSizeEntry?.available) : avail.available);
          const activeMax = hasMultiSizes
            ? Number(avail.maxServings || 0)
            : (hasSizes ? Number(singleSizeEntry?.maxServings || 0) : avail.maxServings);

          let inCartQty = 0;
          if (hasMultiSizes) {
            (mp.sizes || []).forEach(function (sz) {
              inCartQty += cart.get(mp.id + ":" + sz.id)?.qty || 0;
            });
          } else {
            const singleKey = mp.id + ":" + (singleSizeEntry ? singleSizeEntry.size.id : "base");
            inCartQty = cart.get(singleKey)?.qty || 0;
          }

          let priceLabel = "";
          if (hasMultiSizes) {
            const prices = mp.sizes.map(function (s) { return Number(s.price || 0); });
            const minP = Math.min.apply(null, prices);
            const maxP = Math.max.apply(null, prices);
            priceLabel = minP === maxP ? money(minP) : (money(minP) + " – " + money(maxP));
          } else {
            const pVal = hasSizes ? Number(singleSizeEntry?.size?.price || 0) : Number(mp.price || 0);
            priceLabel = money(pVal);
          }

          const card = document.createElement("div");
          card.setAttribute("role", "button");
          card.setAttribute("tabindex", activeAvailable ? "0" : "-1");
          card.className = "checkout-product-card" + (!activeAvailable ? " out-of-stock" : "") + (inCartQty > 0 ? " is-in-cart" : "");

          const colCode = document.createElement("span");
          colCode.className = "inv-col-code";
          const codeEl = document.createElement("span");
          codeEl.className = "product-code";
          const listIdx = list.indexOf(mp);
          codeEl.textContent = mp.code || "MN-" + String((listIdx >= 0 ? listIdx : idx) + 1).padStart(3, "0");
          colCode.appendChild(codeEl);

          const colProduct = document.createElement("span");
          colProduct.className = "inv-col-product";
          const nameEl = document.createElement("strong");
          nameEl.className = "product-name";
          nameEl.textContent = mp.name;
          const catEl = document.createElement("span");
          catEl.className = "inv-col-cat";
          const coffeeTags = [mp.coffeeServing, mp.coffeeBase].filter(Boolean).join(" · ");
          const catParts = [mp.category || "Menu"];
          if (coffeeTags) catParts.push(coffeeTags);
          if (hasMultiSizes) catParts.push(mp.sizes.length + " sizes");
          catEl.textContent = catParts.join(" · ");
          colProduct.append(nameEl, catEl);

          const colStock = document.createElement("span");
          colStock.className = "inv-col-stock";
          if (!activeAvailable) {
            const outPill = document.createElement("span");
            outPill.className = "inv-out-pill";
            outPill.textContent = "NEEDS RESTOCK";
            colStock.appendChild(outPill);
          } else {
            const stockChip = document.createElement("span");
            stockChip.className = "on-display-stock-chip" + (activeMax <= 3 ? " is-low-chip" : "");
            stockChip.textContent = activeMax + (activeMax === 1 ? " serving" : " servings");
            colStock.appendChild(stockChip);
          }

          const colPrice = document.createElement("span");
          colPrice.className = "inv-col-price";
          const priceEl = document.createElement("strong");
          priceEl.className = "product-price";
          priceEl.textContent = priceLabel;
          colPrice.appendChild(priceEl);

          const colActions = document.createElement("span");
          colActions.className = "inv-col-actions";
          const addMark = document.createElement("span");
          addMark.className = "checkout-add-mark" + (inCartQty > 0 ? " is-in-cart" : "") + (!activeAvailable ? " is-disabled" : "");
          addMark.textContent = !activeAvailable
            ? "Unavailable"
            : inCartQty > 0
              ? "✓ Added (" + inCartQty + ")"
              : (hasMultiSizes ? "＋ Choose Size" : "＋ Add");
          colActions.appendChild(addMark);

          card.append(colCode, colProduct, colStock, colPrice, colActions);

          if (activeAvailable) {
            const onCardActivate = function () {
              if (hasMultiSizes) {
                openCheckoutSizePicker(mp, avail);
              } else {
                addMenuSizeToCart(mp, singleSizeEntry ? singleSizeEntry.size : null, activeMax);
              }
            };
            card.addEventListener("click", onCardActivate);
            card.addEventListener("keydown", function (ev) {
              if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); onCardActivate(); }
            });
          }

          grid.appendChild(card);
        });

        if (noProductsEl) {
          noProductsEl.hidden = matches.length > 0;
          if (!matches.length) {
            noProductsEl.textContent = list.length
              ? "No products match your search."
              : "No products yet. Add products on the Products page first.";
          }
        }
        renderPaginationBar(paginationBar, matches.length, currentPage, PAGE_SIZE, function (p) { currentPage = p; renderProducts(); });
      }

      search?.addEventListener("input", debounceFn(function () { currentPage = 1; renderProducts(); }, 120));
      cashInput?.addEventListener("input", updateChange);
      quickCash?.addEventListener("click", function (e) {
        const btn = e.target.closest("[data-quick-cash]");
        if (!btn || !cashInput) return;
        const val = btn.getAttribute("data-quick-cash");
        if (val === "exact") {
          cashInput.value = (currentTotalCents / 100).toFixed(2);
        } else if (val === "clear") {
          cashInput.value = "";
        } else {
          const add = Number(val);
          if (Number.isFinite(add) && add > 0) {
            const cur = Number(cashInput.value || 0);
            const next = (Number.isFinite(cur) && cur > 0 ? cur : 0) + add;
            cashInput.value = Number.isInteger(next) ? String(next) : next.toFixed(2);
          }
        }
        updateChange();
      });
      clearBtn?.addEventListener("click", function () {
        cart.clear();
        if (cashInput) cashInput.value = "";
        renderCart();
        renderProducts();
      });
      completeBtn?.addEventListener("click", async function () {
        if (checkoutSubmitting || !cart.size) return;
        if (cashInput && hasValidCash()) {
          const paidCents = Math.round(Number(cashInput.value.trim()) * 100);
          if (paidCents < currentTotalCents) {
            notify("Money received is less than the checkout total.");
            return;
          }
        }
        checkoutSubmitting = true;
        updateChange();
        try {
          const activeBiz = getActiveBusiness();
          const lines = Array.from(cart.values()).map(function (entry) {
            return {
              id: entry.mp.id,
              menuProductId: entry.mp.id,
              sizeId: entry.size ? entry.size.id : "",
              quantity: entry.qty,
              isMenuProduct: true,
            };
          });
          const saleBase = { id: makeId() };
          if (typeof window.commitSaleToFirestore === "function" && window.auth?.currentUser) {
            const res = await window.commitSaleToFirestore(activeBiz.id, lines, saleBase);
            if (res?.sale) {
              const sales = Array.isArray(activeBiz.sales) ? activeBiz.sales : (activeBiz.sales = []);
              sales.push(res.sale);
            }
            if (typeof window.loadProductsFromFirestore === "function") {
              const refreshedInv = await window.loadProductsFromFirestore(activeBiz.id);
              if (Array.isArray(refreshedInv)) activeBiz.items = refreshedInv;
            }
            persistState();
          }
          cart.clear();
          if (cashInput) cashInput.value = "";
          renderCart();
          renderProducts();
          notify("Checkout completed! Inventory ingredients deducted.");
        } catch (err) {
          notify(err.message || "Could not complete checkout.");
        } finally {
          checkoutSubmitting = false;
          updateChange();
        }
      });

      renderCart();
      renderProducts();
      if (typeof window.loadMenuProductsFromD1 === "function" && window.auth?.currentUser) {
        Promise.all([
          window.loadMenuProductsFromD1(biz.id).catch(function () { return null; }),
          typeof window.loadProductsFromFirestore === "function" ? window.loadProductsFromFirestore(biz.id).catch(function () { return null; }) : Promise.resolve(null),
        ]).then(function (results) {
          const activeBiz = getActiveBusiness();
          if (Array.isArray(results[0])) activeBiz.menuProducts = results[0];
          if (Array.isArray(results[1])) activeBiz.items = results[1];
          persistState();
          renderProducts();
        });
      }
      return;
    }
    const search = document.getElementById("checkoutSearch");
    const shortcuts = document.getElementById("checkoutCategoryShortcuts");
    const paginationBar = document.getElementById("checkoutPagination");
    const cashInput = document.getElementById("checkoutCashReceived");
    const changeRow = document.getElementById("checkoutChangeRow");
    const changeLabel = document.getElementById("checkoutChangeLabel");
    const changeAmount = document.getElementById("checkoutChangeAmount");
    let selectedCategoryFilter = "";
    let currentPage = 1;
    let currentTotalCents = 0;
    let checkoutSubmitting = false;
    const PAGE_SIZE = 9;
    const cart = new Map();

    window.TownMartCheckoutBridge = {
      mode: "retail",
      getCartSnapshot: function () {
        const products = getItems(activeBusinessId());
        const items = [];
        let totalCents = 0;
        cart.forEach(function (val, productId) {
          const product = products.find(function (p) { return String(p.id) === String(productId); });
          if (!product) return;
          const sellUnit = String(val.sellUnit || (product.isEggProduct ? "egg" : (product.isPowderProduct ? "serving" : "unit")));
          const baseCents = Number.isInteger(product.priceCents) ? product.priceCents : Math.round(Number(product.price || 0) * 100);
          const unitCents = (product.isEggProduct && sellUnit === "egg") ? getEggPriceCents(product) : baseCents;
          const qty = Math.max(1, Number(val.quantity || 1));
          totalCents += unitCents * qty;
          items.push({
            productId: product.id,
            name: product.name,
            qty: qty,
            sellUnit: sellUnit,
            priceCents: unitCents,
          });
        });
        return { items: items, totalCents: totalCents };
      },
      restoreCartItems: function (savedItems) {
        const products = getItems(activeBusinessId());
        let restoredCount = 0;
        (savedItems || []).forEach(function (it) {
          const qty = Math.max(1, Math.floor(Number(it.qty || it.quantity || 1)));
          const product = products.find(function (p) {
            if (it.productId && String(p.id) === String(it.productId)) return true;
            const n = String(it.name || it.nameSnapshot || "").trim().toLowerCase();
            return n && String(p.name || "").trim().toLowerCase() === n;
          });
          if (!product) return;
          const sellUnit = String(it.sellUnit || (product.isEggProduct ? "egg" : (product.isPowderProduct ? "serving" : "unit")));
          const existing = cart.get(product.id);
          if (existing) {
            existing.quantity = Number(existing.quantity || 0) + qty;
          } else {
            cart.set(product.id, { quantity: qty, sellUnit: sellUnit });
          }
          restoredCount += qty;
        });
        renderProducts();
        renderCart();
        return restoredCount;
      },
    };

    function hasValidCashReceived() {
      if (!cashInput) return true;
      const raw = cashInput.value.trim();
      if (raw === "") return false;
      const parsed = Number(raw);
      return Number.isFinite(parsed) && parsed >= 0;
    }

    function updateCompleteCheckoutState() {
      const completeBtn = document.getElementById("completeCheckout");
      if (completeBtn) {
        completeBtn.disabled = checkoutSubmitting || !cart.size || !hasValidCashReceived();
      }
    }

    function updateChangeDisplay() {
      updateCompleteCheckoutState();
      if (!changeAmount || !changeRow || !changeLabel) return;
      const raw = cashInput ? cashInput.value.trim() : "";
      if (!raw) {
        changeLabel.textContent = "Change";
        changeAmount.textContent = moneyCents(0);
        changeRow.classList.remove("is-positive", "is-short");
        return;
      }
      const receivedCents = Math.round(Number(raw) * 100);
      if (!Number.isFinite(receivedCents) || receivedCents < 0) {
        changeLabel.textContent = "Change";
        changeAmount.textContent = moneyCents(0);
        changeRow.classList.remove("is-positive", "is-short");
        return;
      }
      const diff = receivedCents - currentTotalCents;
      if (diff >= 0) {
        changeLabel.textContent = "Change";
        changeAmount.textContent = moneyCents(diff);
        changeRow.classList.add("is-positive");
        changeRow.classList.remove("is-short");
      } else {
        changeLabel.textContent = "Short by";
        changeAmount.textContent = moneyCents(Math.abs(diff));
        changeRow.classList.add("is-short");
        changeRow.classList.remove("is-positive");
      }
    }

    function renderProducts() {
      const products = getItems(activeBusinessId()).filter(function (product) {
        return product.catalogListed !== false &&
          (!product.businessId || product.businessId === activeBusinessId());
      });
      if (selectedCategoryFilter && !products.some(function (p) { return p.category === selectedCategoryFilter; })) {
        selectedCategoryFilter = "";
      }
      renderCategoryShortcuts(shortcuts, selectedCategoryFilter, function (cat) {
        selectedCategoryFilter = cat;
        currentPage = 1;
        renderProducts();
      }, products, { allowAddCategory: false, onlyPresentCategories: true });
      const available = products.filter(function (product) {
        return checkoutAvailableQuantity(product) > 0;
      });
      const query = search.value.trim().toLowerCase();
      const visible = products.filter(function (product) {
        const name = String(product.name || "").toLowerCase();
        const cat = String(product.category || "").toLowerCase();
        const matchQ = !query || (query.length === 1 ? name.includes(query) : (name + " " + cat).includes(query));
        return (
          matchQ &&
          (!selectedCategoryFilter || product.category === selectedCategoryFilter)
        );
      }).sort(function (a, b) {
        if (query) {
          const an = String(a.name || "").toLowerCase();
          const bn = String(b.name || "").toLowerCase();
          const aStart = an.startsWith(query) ? 0 : an.split(/\s+/).some(function (w) { return w.startsWith(query); }) ? 1 : 2;
          const bStart = bn.startsWith(query) ? 0 : bn.split(/\s+/).some(function (w) { return w.startsWith(query); }) ? 1 : 2;
          if (aStart !== bStart) return aStart - bStart;
        }
        const diff = checkoutAvailableQuantity(b) - checkoutAvailableQuantity(a);
        if (diff !== 0) return diff;
        return String(a.name || "").localeCompare(String(b.name || ""));
      });
      const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
      if (currentPage > totalPages) currentPage = totalPages;
      const pagedVisible = visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
      document.getElementById("checkoutProductCount").textContent =
        available.length +
        (available.length === 1 ? " product available" : " products available");
      document.getElementById("checkoutNoProducts").hidden = visible.length > 0;
      if (!visible.length)
        document.getElementById("checkoutNoProducts").textContent =
          available.length
            ? "No products match your search."
            : "All products are out of stock. Restock to continue.";
      const checkoutHead = document.getElementById("ovCheckoutTableHead");
      const checkoutStockLabel = document.getElementById("ovCheckoutStockColLabel");
      if (checkoutStockLabel) checkoutStockLabel.textContent = "Stock";
      if (checkoutHead) checkoutHead.hidden = visible.length === 0;
      grid.hidden = visible.length === 0;
      grid.replaceChildren();
      pagedVisible.forEach(function (product) {
        const card = document.createElement("button");
        card.type = "button";
        const availableQuantity = checkoutAvailableQuantity(product);
        const outOfStock = availableQuantity < 1;
        let cardMaxQty = availableQuantity;
        let stockText = availableQuantity + " available";
        if (product.isEggProduct) {
          const e = getEggCounts(product);
          stockText = e.displayEggs + " eggs (" + availableQuantity + (availableQuantity === 1 ? " tray" : " trays") + ")";
        } else if (product.isPowderProduct && Number(product.unitAmount || 0) > 0) {
          const p = getPowderStats(product, true);
          cardMaxQty = p.serving > 0 ? Math.floor(p.totalRemaining / p.serving) : availableQuantity;
          stockText = formatDecimal(p.openRemaining) + "/" + formatDecimal(p.unitAmount) + p.unit + " (−" + formatDecimal(p.serving) + p.unit + ")";
        }
        const isUnavailable = outOfStock || cardMaxQty < 1;
        const inCartEntry = cart.get(product.id);
        card.className =
          "checkout-product-card" +
          (isUnavailable ? " out-of-stock" : "") +
          (inCartEntry ? " is-in-cart" : "");
        card.disabled = isUnavailable;

        const colCode = document.createElement("span");
        colCode.className = "inv-col-code";
        const codeEl = document.createElement("span");
        codeEl.className = "product-code";
        codeEl.textContent = product.code || "TM-" + String(products.indexOf(product) + 1).padStart(3, "0");
        colCode.appendChild(codeEl);

        const colProduct = document.createElement("span");
        colProduct.className = "inv-col-product";
        const name = document.createElement("strong");
        name.className = "product-name";
        name.textContent = product.name;
        const cat = document.createElement("span");
        cat.className = "inv-col-cat";
        cat.textContent = product.category + (product.subCategory ? " · " + product.subCategory : "");
        colProduct.append(name, cat);

        const colStock = document.createElement("span");
        colStock.className = "inv-col-stock";
        if (isUnavailable) {
          const outPill = document.createElement("span");
          outPill.className = "inv-out-pill";
          outPill.textContent = "OUT OF STOCK";
          colStock.appendChild(outPill);
        } else {
          const stockChip = document.createElement("span");
          stockChip.className = "on-display-stock-chip";
          stockChip.textContent = stockText;
          colStock.appendChild(stockChip);
        }

        const colPrice = document.createElement("span");
        colPrice.className = "inv-col-price";
        const price = document.createElement("strong");
        price.className = "product-price";
        price.textContent = moneyCents(
          Number.isInteger(product.priceCents)
            ? product.priceCents
            : Math.round(Number(product.price || 0) * 100),
        );
        colPrice.appendChild(price);

        const colActions = document.createElement("span");
        colActions.className = "inv-col-actions";
        const add = document.createElement("span");
        add.className = "checkout-add-mark" + (inCartEntry ? " is-in-cart" : "") + (isUnavailable ? " is-disabled" : "");
        add.textContent = isUnavailable
          ? "Unavailable"
          : inCartEntry
            ? "✓ Added (" + inCartEntry.quantity + (inCartEntry.sellUnit === "egg" ? " eggs" : "") + ")"
            : "＋ Add";
        colActions.appendChild(add);

        card.append(colCode, colProduct, colStock, colPrice, colActions);
        card.addEventListener("click", function () {
          const defaultUnit = product.isEggProduct
            ? "egg"
            : (product.isPowderProduct && Number(product.unitAmount || 0) > 0 ? "serving" : "unit");
          const line = cart.get(product.id) || { id: product.id, quantity: 0, sellUnit: defaultUnit };
          let clickMax = cardMaxQty;
          if (product.isEggProduct) {
            const e = getEggCounts(product);
            clickMax = line.sellUnit === "egg" ? e.displayEggs : availableQuantity;
          }
          if (line.quantity < clickMax) line.quantity++;
          cart.set(product.id, line);
          renderProducts();
          renderCart();
        });
        grid.appendChild(card);
      });
      renderPaginationBar(paginationBar, visible.length, currentPage, PAGE_SIZE, function (nextPage) {
        currentPage = nextPage;
        renderProducts();
        grid.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
    function renderCart() {
      const items = document.getElementById("checkoutCartItems");
      items.replaceChildren();
      const products = getItems(activeBusinessId());
      let total = 0;
      let count = 0;
      Array.from(cart.entries()).forEach(function (entry) {
        const product = products.find(function (item) {
          return item.id === entry[0];
        });
        const availableQuantity = product ? checkoutAvailableQuantity(product) : 0;
        const sellUnit = String(entry[1].sellUnit || (product?.isEggProduct ? "egg" : (product?.isPowderProduct ? "serving" : "unit")));
        let maxAvailable = availableQuantity;
        let baseCents = product
          ? (Number.isInteger(product.priceCents) ? product.priceCents : Math.round(Number(product.price || 0) * 100))
          : 0;
        let unitCents = baseCents;
        let availText = availableQuantity + " available";
        if (product?.isEggProduct) {
          const e = getEggCounts(product);
          if (sellUnit === "egg") {
            maxAvailable = e.displayEggs;
            unitCents = getEggPriceCents(product);
            availText = e.displayEggs + " eggs available";
          } else {
            maxAvailable = availableQuantity;
            availText = availableQuantity + " trays available";
          }
        } else if (product?.isPowderProduct && Number(product.unitAmount || 0) > 0) {
          const p = getPowderStats(product, true);
          maxAvailable = p.serving > 0 ? Math.floor(p.totalRemaining / p.serving) : availableQuantity;
          availText = "−" + formatDecimal(p.serving * entry[1].quantity) + p.unit + " · " + formatDecimal(p.totalRemaining) + p.unit + " left";
        }
        if (!product || maxAvailable <= 0) {
          cart.delete(entry[0]);
          return;
        }
        entry[1].quantity = Math.min(
          entry[1].quantity,
          maxAvailable,
        );
        const lineTotal = unitCents * entry[1].quantity;
        total += lineTotal;
        count += entry[1].quantity;
        const row = document.createElement("div");
        row.className = "checkout-cart-item";
        const info = document.createElement("div");
        info.className = "checkout-cart-info";
        const name = document.createElement("strong");
        name.textContent = product.name;
        const price = document.createElement("small");
        price.textContent =
          moneyCents(unitCents) + (sellUnit === "egg" ? "/egg" : sellUnit === "tray" ? "/tray" : " each") + " · " + availText;
        info.append(name, price);
        if (product.isEggProduct) {
          const unitToggle = document.createElement("div");
          unitToggle.className = "checkout-egg-unit-toggle";
          [["egg", "Eggs"], ["tray", "Tray"]].forEach(function (opt) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "checkout-unit-pill" + (sellUnit === opt[0] ? " active" : "");
            btn.textContent = opt[1];
            btn.addEventListener("click", function () {
              if (entry[1].sellUnit === opt[0]) return;
              entry[1].sellUnit = opt[0];
              entry[1].quantity = 1;
              renderCart();
              renderProducts();
            });
            unitToggle.appendChild(btn);
          });
          info.appendChild(unitToggle);
        }
        const controls = document.createElement("div");
        controls.className = "checkout-quantity-controls";
        const minus = document.createElement("button");
        minus.type = "button";
        minus.textContent = "−";
        minus.setAttribute(
          "aria-label",
          "Decrease " + product.name + " quantity",
        );
        const quantity = document.createElement("input");
        quantity.type = "number";
        quantity.min = "1";
        quantity.step = "1";
        quantity.max = String(maxAvailable);
        quantity.value = String(entry[1].quantity);
        quantity.setAttribute("aria-label", product.name + " quantity");
        const plus = document.createElement("button");
        plus.type = "button";
        plus.textContent = "+";
        plus.setAttribute(
          "aria-label",
          "Increase " + product.name + " quantity",
        );
        plus.disabled = entry[1].quantity >= maxAvailable;
        minus.addEventListener("click", function () {
          if (entry[1].quantity <= 1) cart.delete(product.id);
          else entry[1].quantity--;
          renderCart();
          renderProducts();
        });
        plus.addEventListener("click", function () {
          if (entry[1].quantity < maxAvailable) entry[1].quantity++;
          renderCart();
          renderProducts();
        });
        quantity.addEventListener("change", function () {
          const next = Number(quantity.value);
          if (
            !Number.isInteger(next) ||
            next < 1 ||
            next > maxAvailable
          ) {
            notify(
              "Enter a whole quantity from 1 to " + maxAvailable + ".",
            );
            quantity.value = String(entry[1].quantity);
            return;
          }
          entry[1].quantity = next;
          renderCart();
          renderProducts();
        });
        const controlsStack = document.createElement("div");
        controlsStack.className = "checkout-controls-stack";
        controls.append(minus, quantity, plus);
        const quickRow = document.createElement("div");
        quickRow.className = "checkout-quick-qty";
        quickRow.setAttribute("role", "group");
        quickRow.setAttribute("aria-label", "Quick quantity adjustments for " + product.name);
        [-5, 5, 10].forEach(function (step) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "qty-quick-btn" + (step < 0 ? " is-deduct" : "");
          btn.textContent = (step > 0 ? "+" : "") + step;
          btn.disabled = step < 0
            ? entry[1].quantity <= 1
            : entry[1].quantity >= maxAvailable;
          btn.addEventListener("click", function () {
            const next = Math.min(maxAvailable, Math.max(1, entry[1].quantity + step));
            if (next === entry[1].quantity) return;
            entry[1].quantity = next;
            renderCart();
            renderProducts();
          });
          quickRow.appendChild(btn);
        });
        controlsStack.append(controls, quickRow);
        const amount = document.createElement("b");
        amount.className = "checkout-line-total";
        amount.textContent = moneyCents(lineTotal);
        row.append(info, controlsStack, amount);
        items.appendChild(row);
      });
      if (!cart.size) {
        const empty = document.createElement("p");
        empty.className = "checkout-cart-empty";
        empty.textContent = "Select a product to add it to this checkout.";
        items.appendChild(empty);
      }
      window.inventoryCartCount = count;
      currentTotalCents = total;
      document.getElementById("checkoutTotal").textContent = moneyCents(total);
      updateChangeDisplay();
    }
    cashInput?.addEventListener("input", updateChangeDisplay);
    document.querySelectorAll("[data-quick-cash]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!cashInput) return;
        const val = btn.dataset.quickCash;
        if (val === "exact") {
          cashInput.value = (currentTotalCents / 100).toFixed(2);
        } else if (val === "clear") {
          cashInput.value = "";
        } else {
          const add = Number(val);
          if (Number.isFinite(add) && add > 0) {
            const cur = Number(cashInput.value || 0);
            const next = (Number.isFinite(cur) && cur > 0 ? cur : 0) + add;
            cashInput.value = Number.isInteger(next) ? String(next) : next.toFixed(2);
          }
        }
        updateChangeDisplay();
      });
    });
    search.addEventListener("input", debounceFn(function () { currentPage = 1; renderProducts(); }, 120));
    window.addEventListener("townmart:categories-updated", renderProducts);
    window.addEventListener("townmart:products-updated", function () {
      renderProducts();
      renderCart();
    });
    document
      .getElementById("clearCheckout")
      .addEventListener("click", async function () {
        if (!cart.size) return;
        const ok = await showConfirmModal({
          eyebrow: "CLEAR CHECKOUT",
          title: "Clear current checkout?",
          message: "All items in the current checkout list will be removed.",
          confirmLabel: "Clear checkout",
          danger: true,
        });
        if (!ok) return;
        cart.clear();
        if (cashInput) cashInput.value = "";
        renderProducts();
        renderCart();
      });
    document
      .getElementById("completeCheckout")
      .addEventListener("click", async function () {
        if (checkoutSubmitting || !cart.size) return;
        if (!hasValidCashReceived()) {
          notify("Enter the money received (even 0) before confirming checkout.");
          cashInput?.focus();
          return;
        }
        const cartLines = Array.from(cart.entries()).map(function (entry) {
          return { id: entry[0], quantity: entry[1].quantity, sellUnit: entry[1].sellUnit || "" };
        });
        const checkoutItems = getItems(activeBusinessId());
        let cartTotal = 0;
        const summaryLines = cartLines.map(function (line) {
          const item = checkoutItems.find(function (product) { return product.id === line.id; });
          const baseCents = item
            ? (Number.isInteger(item.priceCents) ? item.priceCents : Math.round(Number(item.price || 0) * 100))
            : 0;
          let unitCents = baseCents;
          let labelSuffix = "";
          if (item?.isEggProduct && line.sellUnit === "egg") {
            unitCents = getEggPriceCents(item);
            labelSuffix = " (Eggs)";
          } else if (item?.isPowderProduct && Number(item.unitAmount || 0) > 0) {
            const p = getPowderStats(item, true);
            labelSuffix = " (−" + formatDecimal(p.serving * line.quantity) + p.unit + ")";
          }
          const lineTotalCents = unitCents * line.quantity;
          cartTotal += lineTotalCents;
          return {
            name: (item ? item.name : "Product") + labelSuffix,
            quantity: line.quantity,
            lineTotalCents: lineTotalCents,
          };
        });
        const confirmed = await showCheckoutConfirmModal(summaryLines, cartTotal);
        if (!confirmed) return;
        checkoutSubmitting = true;
        const button = document.getElementById("completeCheckout");
        button.disabled = true;
        const result = await createSale(cartLines);
        checkoutSubmitting = false;
        if (!result.ok) {
          notify(result.error);
          button.disabled = false;
          return;
        }
        cart.clear();
        if (cashInput) cashInput.value = "";
        renderProducts();
        renderCart();
        notify(
          "Checkout complete · " +
            moneyCents(result.sale.totalCents) +
            " recorded.",
        );
      });
    window.addEventListener("storage", function (event) {
      if (event.key === stateKey) {
        renderProducts();
        renderCart();
      }
    });
    updateSharedProfile();
    setAvatar(
      document.getElementById("checkoutHeaderAvatar"),
      currentAccountProfile(),
    );
    renderProducts();
    renderCart();
  }

  function syncActiveBusinessProducts() {
    if (typeof window.subscribeProductsFromFirestore !== "function") return;
    const businessId = activeBusinessId();
    let initialProductsSnapshotHandled = false;
    let migratingLocalProducts = false;
    window.subscribeProductsFromFirestore(businessId, function (products) {
      const business = getState().businesses[businessId];
      if (!business) return;
      if (migratingLocalProducts) return;
      const localItems = business.items || [];
      if (!initialProductsSnapshotHandled && products.length === 0 && localItems.length > 0 && remoteAccountMode) {
        initialProductsSnapshotHandled = true;
        business.items = [];
        persistState();
        window.dispatchEvent(new Event("townmart:products-updated"));
        return;
      }
      if (!initialProductsSnapshotHandled && products.length === 0 && localItems.length > 0 && typeof window.saveProductToFirestore === "function") {
        initialProductsSnapshotHandled = true;
        migratingLocalProducts = true;
        Promise.all(localItems.map(function (item) {
          return window.saveProductToFirestore(businessId, item);
        })).then(async function () {
          const sharedItems = typeof window.loadProductsFromFirestore === "function"
            ? await window.loadProductsFromFirestore(businessId)
            : null;
          business.items = (sharedItems || localItems).map(function (product) {
            return Object.assign({ businessId: businessId }, product);
          });
          persistState();
          window.dispatchEvent(new Event("townmart:products-updated"));
        }).catch(function (error) {
          console.warn("Could not sync existing inventory to shared storage:", error);
          notify("Existing inventory could not be shared. Check the connection and try again.");
        }).finally(function () {
          migratingLocalProducts = false;
        });
        return;
      }
      initialProductsSnapshotHandled = true;
      business.items = products.map(function (product) {
        return Object.assign({ businessId: businessId }, product);
      });
      persistState();
      window.dispatchEvent(new Event("townmart:products-updated"));
    }, function (error) {
      console.warn("Could not receive shared inventory:", error);
      notify("Shared inventory could not be refreshed. Check your connection.");
    });
    if (typeof window.subscribeSalesFromFirestore === "function") {
      window.subscribeSalesFromFirestore(businessId, function (sales) {
        const business = getState().businesses[businessId];
        if (!business) return;
        const remoteIds = new Set(sales.map(function (sale) { return sale.id; }));
        const localOnlySales = (remoteAccountMode ? [] : business.sales || []).filter(function (sale) {
          return !remoteIds.has(sale.id);
        });
        business.sales = sales.concat(localOnlySales).sort(function (a, b) {
          return new Date(b.timestamp || b.date || 0) - new Date(a.timestamp || a.date || 0);
        });
        persistState();
        window.dispatchEvent(new Event("townmart:business-data-updated"));
      }, function (error) {
        console.warn("Could not receive shared sales:", error);
      });
    }
    if (typeof window.subscribeHistoryFromFirestore === "function") {
      window.subscribeHistoryFromFirestore(businessId, function (history) {
        const business = getState().businesses[businessId];
        if (!business) return;
        const remoteIds = new Set(history.map(function (entry) { return entry.id; }));
        const localOnlyHistory = ((remoteAccountMode || window.townMartD1Ready) ? [] : business.history || []).filter(function (entry) {
          return !remoteIds.has(entry.id);
        });
        business.history = history.concat(localOnlyHistory).sort(function (a, b) {
          return new Date(b.timestamp || b.date || 0) - new Date(a.timestamp || a.date || 0);
        });
        persistState();
        window.dispatchEvent(new Event("townmart:business-data-updated"));
      }, function (error) {
        console.warn("Could not receive shared activity history:", error);
      });
    }
  }

  function initPanel() {
    var panelHistoryPage = 1;
    var panelHistoryFiltered = [];
    const views = Array.from(document.querySelectorAll("[data-panel-view]"));
    if (!views.length) return;
    const buttons = Array.from(
      document.querySelectorAll("[data-panel-target]"),
    );
    const panelShell = document.querySelector(".admin-shell");
    const panelMenuToggle = document.getElementById("panelMenuToggle");
    const panelMenuBackdrop = document.getElementById("panelSidebarBackdrop");
    const accountsList = document.getElementById("accountList");
    const accountEmpty = document.getElementById("emptyAccounts");
    const requestList = document.getElementById("requestList");
    const requestEmpty = document.getElementById("emptyRequests");
    let remoteRequests = null;
    let ownerStaffSyncStarted = false;
    let editingBusinessId = "";
    let businessPhotoData = "";
    let seenInitialRequests = false;
    let lastPendingRequestIds = new Set();
    const accountDialog = document.getElementById("accountDialog");
    let profilePhoto = "";
    const profileForm = document.getElementById("profileSettingsForm");
    const profileNameInput = document.getElementById("profileNameInput");
    const profileEmailInput = document.getElementById("profileEmailInput");
    const profilePhotoPreview = document.getElementById(
      "profilePicturePreview",
    );

    function closePanelMenu(returnFocus) {
      if (!panelShell || !panelMenuToggle) return;
      panelShell.classList.remove("sidebar-open");
      panelMenuToggle.setAttribute("aria-expanded", "false");
      panelMenuToggle.setAttribute("aria-label", "Open owner panel menu");
      if (panelMenuBackdrop) panelMenuBackdrop.hidden = true;
      if (returnFocus) panelMenuToggle.focus();
    }

    panelMenuToggle?.addEventListener("click", function () {
      const isOpen = panelShell?.classList.toggle("sidebar-open") || false;
      panelMenuToggle.setAttribute("aria-expanded", String(isOpen));
      panelMenuToggle.setAttribute("aria-label", isOpen ? "Close owner panel menu" : "Open owner panel menu");
      if (panelMenuBackdrop) panelMenuBackdrop.hidden = !isOpen;
      if (isOpen) document.querySelector("#panelSidebar .admin-nav-button:not([hidden])")?.focus();
    });
    panelMenuBackdrop?.addEventListener("click", function () {
      closePanelMenu(true);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && panelShell?.classList.contains("sidebar-open")) {
        closePanelMenu(true);
      }
    });

    function showView(viewId, updateHash) {
      const normalized = viewId === "accountsView" ? "settingsView" : viewId;
      let target = document.getElementById(normalized) ? normalized : "reportsView";
      if (!["Admin", "Owner"].includes(getCurrentUser()?.role) && target !== "settingsView") target = "settingsView";
      views.forEach(function (view) {
        const active = view.id === target;
        view.hidden = !active;
        view.classList.remove("view-entering");
        view.classList.toggle("active", active);
        if (active) {
          void view.offsetWidth;
          view.classList.add("view-entering");
        }
      });
      buttons.forEach(function (button) {
        const active = button.dataset.panelTarget === target;
        button.classList.toggle("active", active);
        button.setAttribute("aria-current", active ? "page" : "false");
      });
      if (updateHash) history.replaceState(null, "", "#" + target);
      if (target === "reportsView") {
        try {
          renderReport();
        } catch (err) {
          console.error("Report render failed:", err);
        }
      } else if (target === "historyView") {
        try {
          renderPanelHistory();
        } catch (err) {
          console.error("Panel history render failed:", err);
        }
      } else if (target === "businessesView") {
        renderBusinessList();
      }
    }
    const isTeamAdmin = getCurrentUser()?.role === "Admin";
    const canManageWorkspace = ["Admin", "Owner"].includes(getCurrentUser()?.role);
    ["panelReportsNavButton", "panelRequestsNavButton", "panelBusinessesNavButton", "panelHistoryNavButton"].forEach(function (id) {
      const button = document.getElementById(id);
      if (button) button.hidden = !canManageWorkspace;
    });
    const staffCard = document.getElementById("staffAccountsSettingsCard");
    if (staffCard) staffCard.hidden = !canManageWorkspace;
    const ownerAccountCard = document.getElementById("businessOwnerAccountsCard");
    if (ownerAccountCard) ownerAccountCard.hidden = !isTeamAdmin;
    window.addEventListener("townmart:business-data-updated", function () {
      const reports = document.getElementById("reportsView");
      if (reports && !reports.hidden) renderReport();
      const hist = document.getElementById("historyView");
      if (hist && !hist.hidden) renderPanelHistory();
    });

    let reportPeriodOffset = 0;
    function renderReport() {
      const allSales = read("townMartSales", []);
      const period =
        document.querySelector("[data-sales-period].active")?.dataset
          .salesPeriod || "week";
      const now = new Date();
      let start;
      let end;
      let buckets = [];
      if (period === "day") {
        start = new Date(now);
        start.setHours(0, 0, 0, 0);
        start.setDate(start.getDate() + reportPeriodOffset);
        end = new Date(start);
        end.setDate(end.getDate() + 1);
        for (let hour = 0; hour < 24; hour++)
          buckets.push({
            key: hour,
            label: (hour % 12 || 12) + (hour < 12 ? "a" : "p"),
            total: 0,
          });
      } else if (period === "week") {
        start = new Date(now);
        start.setHours(0, 0, 0, 0);
        start.setDate(
          start.getDate() - ((start.getDay() + 6) % 7) + reportPeriodOffset * 7,
        );
        end = new Date(start);
        end.setDate(end.getDate() + 7);
        for (let day = 0; day < 7; day++) {
          const date = new Date(start);
          date.setDate(date.getDate() + day);
          buckets.push({
            key: date.toDateString(),
            label: date.toLocaleDateString(undefined, { weekday: "short" }),
            total: 0,
          });
        }
      } else if (period === "month") {
        start = new Date(
          now.getFullYear(),
          now.getMonth() + reportPeriodOffset,
          1,
        );
        end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
        for (
          let day = 0;
          day <
          new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
          day++
        ) {
          const date = new Date(start.getFullYear(), start.getMonth(), day + 1);
          buckets.push({
            key: date.toDateString(),
            label: String(day + 1),
            total: 0,
          });
        }
      } else {
        start = new Date(now.getFullYear() + reportPeriodOffset, 0, 1);
        end = new Date(start.getFullYear() + 1, 0, 1);
        for (let month = 0; month < 12; month++) {
          const date = new Date(start.getFullYear(), month, 1);
          buckets.push({
            key: date.getFullYear() + "-" + date.getMonth(),
            label: date.toLocaleDateString(undefined, { month: "short" }),
            total: 0,
          });
        }
      }
      const formatDate = function (date) {
        return date.toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
      };
      const current = reportPeriodOffset === 0;
      const periodName = {
        day: "day",
        week: "week",
        month: "month",
        year: "year",
      }[period];
      const rangeLabel = current
        ? "This " + periodName
        : formatDate(start) + " – " + formatDate(new Date(end.getTime() - 1));
      const reportPeriodLabelEl = document.getElementById("reportPeriodLabel");
      if (reportPeriodLabelEl) reportPeriodLabelEl.textContent = rangeLabel;
      const salesPeriodCaptionEl = document.getElementById("salesPeriodCaption");
      if (salesPeriodCaptionEl) {
        salesPeriodCaptionEl.textContent =
          "Sales " + (current ? "this " + periodName : "for " + rangeLabel);
      }
      const prevBtn = document.getElementById("salesPeriodPrevious");
      if (prevBtn) prevBtn.disabled = false;
      const nextBtn = document.getElementById("salesPeriodNext");
      if (nextBtn) nextBtn.disabled = current;

      const sales = allSales.filter(function (sale) {
        const date = new Date(
          sale.timestamp || sale.date || sale.createdAt || sale.soldAt || "",
        );
        return !Number.isNaN(date.getTime()) && date >= start && date < end;
      });
      const saleAmount = function (sale) {
        if (Number.isInteger(sale.totalCents)) return sale.totalCents / 100;
        if (Array.isArray(sale.items))
          return sale.items.reduce(function (sum, item) {
            return (
              sum +
              (Number(item.subtotalCents) / 100 ||
                Number(item.unitPriceSnapshot || item.price || 0) *
                  Number(item.qty || item.quantity || 0))
            );
          }, 0);
        const quantity = Number(sale.quantity || sale.itemsSold || 1);
        return Number(
          sale.total || sale.amount || Number(sale.price || 0) * quantity,
        );
      };
      const totalSales = sales.reduce(function (sum, sale) {
        return sum + saleAmount(sale);
      }, 0);
      const orderIds = new Set(
        sales.map(function (sale, index) {
          return (
            sale.orderId ||
            sale.transactionId ||
            sale.id ||
            (sale.productId || sale.productName || sale.name || "sale") +
              "-" +
              index
          );
        }),
      );
      const totalSalesEl = document.getElementById("reportTotalSales");
      if (totalSalesEl) totalSalesEl.textContent = moneyCents(Math.round(totalSales * 100));
      const totalOrdersEl = document.getElementById("reportTotalOrders");
      if (totalOrdersEl) totalOrdersEl.textContent = String(orderIds.size);
      const summaryTextEl = document.getElementById("reportSummaryText");
      if (summaryTextEl) {
        summaryTextEl.textContent = sales.length
          ? "Average order value: " +
            moneyCents(Math.round((totalSales / orderIds.size) * 100))
          : "No checkout sales recorded for this period yet.";
      }

      const allBusinessSales = allSales.filter(function (sale) {
        return !sale.businessId || sale.businessId === activeBusinessId();
      });
      const inventoryItems = read(keys.inventory, []);
      const categoryByItemId = new Map();
      const categoryByName = new Map();
      inventoryItems.forEach(function (item) {
        if (item.id) categoryByItemId.set(item.id, item.category || "Other");
        if (item.name) categoryByName.set(String(item.name).toLowerCase(), item.category || "Other");
      });

      function filterSalesByRangeKey(sourceSales, rangeKey) {
        const nowDate = new Date();
        const todayStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
        return sourceSales.filter(function (sale) {
          const ts = new Date(sale.timestamp || sale.date || sale.createdAt || sale.soldAt || "");
          if (Number.isNaN(ts.getTime())) return false;
          if (rangeKey === "all") return true;
          if (rangeKey === "day") return ts >= todayStart;
          if (rangeKey === "7" || rangeKey === "week") {
            const start7 = new Date(todayStart);
            start7.setDate(start7.getDate() - 6);
            return ts >= start7;
          }
          if (rangeKey === "30") {
            const start30 = new Date(todayStart);
            start30.setDate(start30.getDate() - 29);
            return ts >= start30;
          }
          if (rangeKey === "month") {
            return ts.getFullYear() === nowDate.getFullYear() && ts.getMonth() === nowDate.getMonth();
          }
          return true;
        });
      }

      const topRangeKey = document.getElementById("topSellingRange")?.value || "30";
      const topCategoryFilter = document.getElementById("topSellingCategory")?.value || "";
      const topFilteredSales = filterSalesByRangeKey(allBusinessSales, topRangeKey);
      const totals = new Map();
      topFilteredSales.forEach(function (sale) {
        const saleItems = Array.isArray(sale.items)
          ? sale.items
          : [
              {
                itemId: sale.productId,
                nameSnapshot: sale.productName || sale.name || "Product",
                qty: sale.quantity || sale.itemsSold || 1,
                subtotalCents: Math.round(
                  Number(
                    sale.total ||
                      sale.amount ||
                      Number(sale.price || 0) * Number(sale.quantity || 1),
                  ) * 100,
                ),
              },
            ];
        saleItems.forEach(function (line) {
          const name =
            line.nameSnapshot || line.productName || line.name || "Product";
          const id = line.itemId || line.productId || name;
          const itemCategory =
            line.category ||
            categoryByItemId.get(id) ||
            categoryByName.get(String(name).toLowerCase()) ||
            "Other";
          if (topCategoryFilter && itemCategory !== topCategoryFilter) return;
          const item = totals.get(id) || {
            id: id,
            name: name,
            quantity: 0,
            amount: 0,
          };
          item.quantity += Number(line.qty || line.quantity || 1);
          item.amount +=
            Number(line.subtotalCents) / 100 ||
            Number(line.subtotal || line.total || 0);
          totals.set(id, item);
        });
      });
      const ranked = Array.from(totals.values()).sort(function (a, b) {
        return b.quantity - a.quantity || b.amount - a.amount;
      });
      const rows = document.getElementById("topSellingRows");
      if (rows) {
        const currentInventory = read(keys.inventory, []);
        rows.replaceChildren();
        ranked.slice(0, 8).forEach(function (product, index) {
          const invMatch = currentInventory.find(function (item) {
            return String(item.name || "").toLowerCase() === String(product.name || "").toLowerCase();
          });
          const isDefective = Boolean(
            invMatch &&
              (invMatch.hasDefect ||
                currentStockBatches(invMatch).some(function (b) {
                  return Number(b.quantity || 0) > 0 && b.hasDefect;
                })),
          );
          const row = document.createElement("tr");
          if (isDefective) row.className = "is-defect-row";
          [
            String(index + 1),
            product.name,
            String(product.quantity),
            moneyCents(Math.round(product.amount * 100)),
          ].forEach(function (value, colIndex) {
            const cell = document.createElement("td");
            cell.textContent = value;
            if (colIndex === 1 && isDefective) {
              const pill = document.createElement("span");
              pill.className = "report-defect-pill";
              pill.textContent = "⚠ Defect";
              pill.title = invMatch.defectDescription || "Marked as defective";
              cell.appendChild(pill);
            }
            row.appendChild(cell);
          });
          rows.appendChild(row);
        });
      }
      const topSellingEmptyEl = document.getElementById("topSellingEmpty");
      if (topSellingEmptyEl) topSellingEmptyEl.hidden = ranked.length > 0;

      const bucketMap = new Map(
        buckets.map(function (bucket) {
          return [bucket.key, bucket];
        }),
      );
      sales.forEach(function (sale) {
        const date = new Date(
          sale.timestamp || sale.date || sale.createdAt || sale.soldAt || "",
        );
        const key =
          period === "day"
            ? date.getHours()
            : period === "week" || period === "month"
              ? date.toDateString()
              : date.getFullYear() + "-" + date.getMonth();
        const bucket = bucketMap.get(key);
        if (bucket) bucket.total += saleAmount(sale);
      });
      const chart = document.getElementById("salesChart");
      if (chart) {
        chart.replaceChildren();
        const max = Math.max(
          1,
          ...buckets.map(function (bucket) {
            return bucket.total;
          }),
        );
        buckets.forEach(function (bucket) {
          const item = document.createElement("div");
          item.className = "sales-chart-column";
          const bar = document.createElement("span");
          bar.className = "sales-chart-bar";
          bar.style.height = bucket.total
            ? Math.max(4, (bucket.total / max) * 125) + "px"
            : "0px";
          bar.title =
            bucket.label + ": " + moneyCents(Math.round(bucket.total * 100));
          const label = document.createElement("small");
          label.textContent = bucket.label;
          item.append(bar, label);
          chart.appendChild(item);
        });
      }
      const salesGraphEmptyEl = document.getElementById("salesGraphEmpty");
      if (salesGraphEmptyEl) salesGraphEmptyEl.hidden = sales.length > 0;
      try {
        const briefRange = document.getElementById("executiveBriefRange")?.value || "day";
        const briefSales = filterSalesByRangeKey(allBusinessSales, briefRange);
        const briefTotalSales = briefSales.reduce(function (sum, sale) { return sum + saleAmount(sale); }, 0);
        const briefOrderIds = new Set(briefSales.map(function (sale, idx) { return sale.orderId || sale.transactionId || sale.id || "s-" + idx; }));
        const briefTotals = new Map();
        briefSales.forEach(function (sale) {
          const lines = Array.isArray(sale.items) ? sale.items : [];
          lines.forEach(function (line) {
            const name = line.nameSnapshot || line.productName || line.name || "Product";
            const id = line.itemId || line.productId || name;
            const entry = briefTotals.get(id) || { id: id, name: name, quantity: 0, amount: 0 };
            entry.quantity += Number(line.qty || line.quantity || 1);
            entry.amount += Number(line.subtotalCents) / 100 || Number(line.subtotal || line.total || 0);
            briefTotals.set(id, entry);
          });
        });
        const briefRanked = Array.from(briefTotals.values()).sort(function (a, b) {
          return b.quantity - a.quantity || b.amount - a.amount;
        });
        const briefLabelMap = {
          day: "Daily Report (Today)",
          week: "Last 7 Days",
          month: "Last 30 Days",
          all: "All Time",
        };
        renderBusinessSummaryReport({
          rangeLabel: briefLabelMap[briefRange] || "Daily Report (Today)",
          totalSales: briefTotalSales,
          orderCount: briefOrderIds.size,
          ranked: briefRanked,
        });
      } catch (err) {
        console.error("Business summary report render failed:", err);
      }
      try {
        renderDailyTopProductShare();
      } catch (err) {
        console.error("Daily top product share render failed:", err);
      }
    }

    function renderDailyTopProductShare() {
      const list = document.getElementById("dailyTopProductList");
      const empty = document.getElementById("dailyTopProductEmpty");
      const rangeSelect = document.getElementById("dailyShareRange");
      if (!list) return;
      const daysCount = Math.max(1, Number(rangeSelect ? rangeSelect.value : 7) || 7);
      const allSales = read("townMartSales", []);
      const manilaDay = function (date) {
        return new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Manila",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date(date));
      };
      const todayKey = manilaDay(new Date());
      const start = new Date(todayKey + "T00:00:00");
      start.setDate(start.getDate() - (daysCount - 1));

      const dayEntries = [];
      for (let i = daysCount - 1; i >= 0; i--) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        const key = localDateString(d);
        const weekday = new Intl.DateTimeFormat("en", { weekday: "short" }).format(d);
        const dateStr = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(d);
        const daySales = allSales.filter(function (sale) {
          const ts = sale.timestamp || sale.date || sale.createdAt || sale.soldAt;
          if (!ts) return false;
          const parsed = new Date(ts);
          return !Number.isNaN(parsed.getTime()) && manilaDay(parsed) === key;
        });
        const byProduct = new Map();
        let totalUnits = 0;
        let totalRevenueCents = 0;
        daySales.forEach(function (sale) {
          const lines = Array.isArray(sale.items)
            ? sale.items
            : [{ itemId: sale.productId, nameSnapshot: sale.productName || sale.name || "Product", qty: sale.quantity || 1, subtotalCents: Math.round(Number(sale.total || sale.amount || 0) * 100) }];
          lines.forEach(function (line) {
            const name = line.nameSnapshot || line.productName || line.name || "Product";
            const id = line.itemId || line.productId || name;
            const qty = Number(line.qty || line.quantity || 0);
            const rev = Number(line.subtotalCents || line.lineTotalCents || Math.round(Number(line.subtotal || line.total || 0) * 100));
            if (qty <= 0) return;
            const entry = byProduct.get(id) || { name: name, qty: 0, rev: 0 };
            entry.qty += qty;
            entry.rev += rev;
            byProduct.set(id, entry);
            totalUnits += qty;
            totalRevenueCents += rev;
          });
        });
        if (totalUnits > 0) {
          const ranked = Array.from(byProduct.values()).sort(function (a, b) {
            return b.qty - a.qty || b.rev - a.rev;
          });
          dayEntries.push({ key, weekday, dateStr, totalUnits, totalRevenueCents, ranked });
        }
      }

      list.replaceChildren();
      if (empty) empty.hidden = dayEntries.length > 0;
      dayEntries.forEach(function (day) {
        const top = day.ranked[0];
        const pct = Math.round((top.qty / day.totalUnits) * 100);
        const row = document.createElement("article");
        row.className = "daily-share-row";

        const dateCol = document.createElement("div");
        dateCol.className = "daily-share-date";
        const wd = document.createElement("strong");
        wd.textContent = day.weekday;
        const dt = document.createElement("small");
        dt.textContent = day.dateStr;
        dateCol.append(wd, dt);

        const barCol = document.createElement("div");
        barCol.className = "daily-share-main";

        const topLine = document.createElement("div");
        topLine.className = "daily-share-top-line";
        const prodName = document.createElement("strong");
        prodName.textContent = top.name;
        const prodStats = document.createElement("span");
        prodStats.textContent = pct + "% (" + top.qty + " of " + day.totalUnits + " units · " + moneyCents(top.rev) + ")";
        topLine.append(prodName, prodStats);

        const track = document.createElement("div");
        track.className = "daily-share-track";
        track.setAttribute("role", "progressbar");
        track.setAttribute("aria-valuenow", String(pct));
        track.setAttribute("aria-valuemin", "0");
        track.setAttribute("aria-valuemax", "100");
        const fill = document.createElement("div");
        fill.className = "daily-share-fill";
        fill.style.width = Math.max(6, pct) + "%";
        track.appendChild(fill);

        barCol.append(topLine, track);

        if (day.ranked.length > 1) {
          const others = document.createElement("div");
          others.className = "daily-share-others";
          day.ranked.slice(1, 5).forEach(function (other) {
            const otherPct = Math.round((other.qty / day.totalUnits) * 100);
            const chip = document.createElement("span");
            chip.className = "daily-share-chip";
            chip.textContent = other.name + " · " + otherPct + "% (" + other.qty + ")";
            others.appendChild(chip);
          });
          if (day.ranked.length > 5) {
            const more = document.createElement("span");
            more.className = "daily-share-chip";
            more.textContent = "+" + (day.ranked.length - 5) + " more";
            others.appendChild(more);
          }
          barCol.appendChild(others);
        }

        row.append(dateCol, barCol);
        list.appendChild(row);
      });
    }

    document.getElementById("dailyShareRange")?.addEventListener("change", renderDailyTopProductShare);

    function renderBusinessSummaryReport(metrics) {
      const body = document.getElementById("businessSummaryBody");
      const meta = document.getElementById("businessSummaryMeta");
      if (!body) return;
      const business = getActiveBusiness();
      const items = read(keys.inventory, []).filter(function (item) {
        return !item.businessId || item.businessId === activeBusinessId();
      });
      const requests = (remoteRequests || read("townMartRequests", [])).filter(function (req) {
        return req.status === "pending";
      });
      const savedThreshold = Number(read(keys.preferences, {}).lowStockThreshold ?? 5);
      const totalItems = items.length;
      const onDisplayCount = items.filter(function (item) {
        return item.catalogListed !== false && checkoutAvailableQuantity(item) > 0;
      }).length;
      const outOfStockItems = items.filter(function (item) {
        return Number(item.quantity || 0) === 0;
      });
      const lowStockItems = items.filter(function (item) {
        const qty = Number(item.quantity || 0);
        return qty > 0 && qty <= Number(item.lowStockThreshold ?? savedThreshold);
      });
      const expiringBatches = items.flatMap(function (item) {
        return currentStockBatches(item).filter(function (batch) {
          return Number(batch.quantity || 0) > 0 && batch.expiryDate &&
            Number.isFinite(daysUntilDate(batch.expiryDate)) &&
            daysUntilDate(batch.expiryDate) <= 14;
        }).map(function (batch) {
          return { name: item.name, days: daysUntilDate(batch.expiryDate), qty: batch.quantity };
        });
      }).sort(function (a, b) { return a.days - b.days; });
      const defectiveItems = items.filter(function (item) {
        return Boolean(item.hasDefect) ||
          currentStockBatches(item).some(function (batch) {
            return Number(batch.quantity || 0) > 0 && Boolean(batch.hasDefect);
          });
      });

      const totalSalesCents = Math.round(Number(metrics.totalSales || 0) * 100);
      const avgOrderCents = metrics.orderCount > 0 ? Math.round(totalSalesCents / metrics.orderCount) : 0;
      const topItem = metrics.ranked && metrics.ranked[0] ? metrics.ranked[0] : null;
      const generatedAt = formatDateManila(new Date().toISOString());

      if (meta) {
        meta.textContent = business.name + " · Period: " + metrics.rangeLabel + " · Generated " + generatedAt;
      }

      const actions = [];
      if (outOfStockItems.length) {
        actions.push("Restock " + outOfStockItems.length + " out-of-stock item(s): " + outOfStockItems.slice(0, 3).map(function (i) { return i.name; }).join(", ") + (outOfStockItems.length > 3 ? " and others." : "."));
      }
      if (lowStockItems.length) {
        actions.push("Replenish " + lowStockItems.length + " low-stock item(s) at or below reminder thresholds.");
      }
      if (expiringBatches.length) {
        actions.push("Prioritize " + expiringBatches.length + " batch(es) expiring within 14 days, starting with " + expiringBatches[0].name + ".");
      }
      if (defectiveItems.length) {
        actions.push("Inspect and resolve " + defectiveItems.length + " defective product(s): " + defectiveItems.slice(0, 3).map(function (i) { return i.name; }).join(", ") + (defectiveItems.length > 3 ? " and others." : "."));
      }
      if (requests.length) {
        actions.push("Review " + requests.length + " pending staff report(s) in the Reports tab.");
      }
      if (!actions.length) {
        actions.push("Maintain current inventory levels and continue monitoring daily sales trends.");
      }

      body.replaceChildren();
      const sections = [
        {
          heading: "1. Executive Summary",
          paragraphs: [
            metrics.orderCount > 0
              ? business.name + " recorded " + moneyCents(totalSalesCents) + " in gross sales across " + metrics.orderCount + " completed order(s) during " + metrics.rangeLabel.toLowerCase() + ", averaging " + moneyCents(avgOrderCents) + " per order."
              : business.name + " recorded no completed checkout sales during " + metrics.rangeLabel.toLowerCase() + ". Inventory currently tracks " + totalItems + " product(s), with " + onDisplayCount + " active On Display.",
          ],
        },
        {
          heading: "2. Key Performance Findings",
          bullets: [
            "Revenue & Volume: " + moneyCents(totalSalesCents) + " total sales from " + metrics.orderCount + " order(s) (AOV: " + moneyCents(avgOrderCents) + ").",
            topItem
              ? "Top-Performing Product: " + topItem.name + " led demand with " + topItem.quantity + " unit(s) sold (" + moneyCents(Math.round(topItem.amount * 100)) + ")."
              : "Top-Performing Product: No product sales recorded for this period.",
            "Catalog Coverage: " + onDisplayCount + " of " + totalItems + " catalog item(s) are currently available On Display for checkout.",
          ],
        },
        {
          heading: "3. Inventory & Operational Status",
          bullets: [
            "Stock Health: " + outOfStockItems.length + " out-of-stock item(s) and " + lowStockItems.length + " low-stock item(s).",
            "Expiry Watch (14 Days): " + (expiringBatches.length ? expiringBatches.length + " batch(es) require attention." : "All tracked batches are within safe dates."),
            "Defective Stock: " + (defectiveItems.length ? defectiveItems.length + " product(s) flagged with defects." : "No defective products recorded."),
            "Team Reports: " + requests.length + " pending staff report(s) awaiting owner review.",
          ],
        },
        ...(defectiveItems.length
          ? [
              {
                heading: "⚠ Defective Products Watch",
                isDefectHighlight: true,
                bullets: defectiveItems.map(function (item) {
                  const batches = currentStockBatches(item).filter(function (b) { return Number(b.quantity || 0) > 0; });
                  const defBatches = batches.filter(function (b) { return b.hasDefect; });
                  const desc = defBatches[0]?.defectDescription || item.defectDescription || "Marked as broken/defective";
                  const batchInfo = defBatches.length
                    ? " (" + defBatches.map(function (b) { return b.quantity + " units" + (b.expiryDate ? " · exp " + b.expiryDate : ""); }).join("; ") + ")"
                    : " (" + Number(item.quantity || 0) + " units)";
                  return item.name + batchInfo + " — " + desc;
                }),
              },
            ]
          : []),
        {
          heading: "4. Recommended Actions",
          bullets: actions,
        },
      ];

      sections.forEach(function (sec) {
        const block = document.createElement("article");
        block.className = "summary-report-section" + (sec.isDefectHighlight ? " is-defect-highlight" : "");
        const h3 = document.createElement("h3");
        h3.textContent = sec.heading;
        block.appendChild(h3);
        if (sec.paragraphs) {
          sec.paragraphs.forEach(function (text) {
            const p = document.createElement("p");
            p.textContent = text;
            block.appendChild(p);
          });
        }
        if (sec.bullets) {
          const ul = document.createElement("ul");
          sec.bullets.forEach(function (text) {
            const li = document.createElement("li");
            li.textContent = text;
            ul.appendChild(li);
          });
          block.appendChild(ul);
        }
        body.appendChild(block);
      });
    }

    document.getElementById("printBusinessSummaryButton")?.addEventListener("click", function () {
      window.print();
    });
    function renderBestDay() {
      const allSales = read(keys.sales, []);
      const range = document.getElementById("bestDayRange");
      const productSelect = document.getElementById("bestDayProduct");
      const chart = document.getElementById("bestDayChart");
      const legend = document.getElementById("bestDayLegend");
      const summary = document.getElementById("bestDaySummary");
      const empty = document.getElementById("bestDayEmpty");
      const now = new Date();
      const manilaParts = function (date) {
        return new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Manila",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          weekday: "long",
        })
          .formatToParts(date)
          .reduce(function (out, part) {
            out[part.type] = part.value;
            return out;
          }, {});
      };
      let start = null;
      if (range.value === "7" || range.value === "30") {
        start = new Date(now);
        start.setDate(start.getDate() - Number(range.value));
      }
      const monthNow = manilaParts(now);
      const sales = allSales.filter(function (sale) {
        const date = new Date(sale.timestamp || sale.date || "");
        if (Number.isNaN(date.getTime())) return false;
        if (start && date < start) return false;
        if (range.value === "month") {
          const parts = manilaParts(date);
          return parts.year === monthNow.year && parts.month === monthNow.month;
        }
        return true;
      });
      const totals = new Map();
      sales.forEach(function (sale) {
        const lines = Array.isArray(sale.items)
          ? sale.items
          : [
              {
                itemId: sale.productId,
                nameSnapshot: sale.productName || sale.name || "Product",
                qty: sale.quantity || 1,
              },
            ];
        lines.forEach(function (line) {
          const id = line.itemId || line.productId || line.nameSnapshot;
          const item = totals.get(id) || {
            id: id,
            name:
              line.nameSnapshot || line.productName || line.name || "Product",
            days: [0, 0, 0, 0, 0, 0, 0],
          };
          const weekday = manilaParts(
            new Date(sale.timestamp || sale.date),
          ).weekday;
          const dayIndex = [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
            "Sunday",
          ].indexOf(weekday);
          if (dayIndex >= 0)
            item.days[dayIndex] += Number(line.qty || line.quantity || 1);
          totals.set(id, item);
        });
      });
      const products = Array.from(totals.values())
        .sort(function (a, b) {
          return (
            b.days.reduce((x, y) => x + y, 0) -
            a.days.reduce((x, y) => x + y, 0)
          );
        })
        .slice(0, 5);
      const previous = productSelect.value;
      productSelect.replaceChildren();
      const allOption = document.createElement("option");
      allOption.value = "all";
      allOption.textContent = "All top products";
      productSelect.appendChild(allOption);
      products.forEach(function (item) {
        const option = document.createElement("option");
        option.value = item.id;
        option.textContent = item.name;
        productSelect.appendChild(option);
      });
      productSelect.value = products.some(function (item) {
        return item.id === previous;
      })
        ? previous
        : "all";
      const selected = products.filter(function (item) {
        return productSelect.value === "all" || item.id === productSelect.value;
      });
      chart.replaceChildren();
      legend.replaceChildren();
      summary.replaceChildren();
      empty.hidden = sales.length > 0;
      if (!sales.length) return;
      const palette = ["#d87513", "#71834e", "#4b87a5", "#a35b87", "#d6a321"];
      const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      const fullDays = [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ];
      const max = Math.max(
        1,
        ...selected.flatMap(function (item) {
          return item.days;
        }),
      );
      chart.style.setProperty("--bar-count", String(selected.length));
      days.forEach(function (day, index) {
        const group = document.createElement("div");
        group.className = "best-day-group";
        const bars = document.createElement("div");
        bars.className = "best-day-bars";
        selected.forEach(function (item) {
          const bar = document.createElement("span");
          bar.className = "best-day-bar";
          const value = item.days[index];
          bar.style.height =
            (value ? Math.max(2, (value / max) * 140) : 0) + "px";
          bar.style.backgroundColor = palette[products.indexOf(item)];
          bar.title = item.name + " · " + day + ": " + value + " units";
          bar.setAttribute("aria-label", bar.title);
          bars.appendChild(bar);
        });
        const label = document.createElement("small");
        label.textContent = day;
        group.append(bars, label);
        chart.appendChild(group);
      });
      selected.forEach(function (item) {
        const key = products.indexOf(item);
        const entry = document.createElement("span");
        entry.className = "best-day-legend-item";
        const swatch = document.createElement("i");
        swatch.style.backgroundColor = palette[key];
        const name = document.createElement("span");
        name.textContent = item.name;
        entry.append(swatch, name);
        legend.appendChild(entry);
        const best = Math.max(...item.days);
        const bestDays = item.days
          .map(function (value, index) {
            return value === best ? fullDays[index] : null;
          })
          .filter(Boolean);
        const line = document.createElement("p");
        line.textContent =
          item.name +
          " sells best on " +
          bestDays.join(" and ") +
          " (" +
          best +
          " units)";
        summary.appendChild(line);
      });
    }

    document.getElementById("topSellingRange")?.addEventListener("change", renderReport);
    document.getElementById("topSellingCategory")?.addEventListener("change", renderReport);
    document.getElementById("executiveBriefRange")?.addEventListener("change", renderReport);
    document
      .getElementById("refreshReportButton")
      .addEventListener("click", renderReport);
    document
      .getElementById("salesPeriodPrevious")
      .addEventListener("click", function () {
        reportPeriodOffset--;
        renderReport();
      });
    document
      .getElementById("salesPeriodNext")
      .addEventListener("click", function () {
        if (reportPeriodOffset < 0) reportPeriodOffset++;
        renderReport();
      });
    document.querySelectorAll("[data-sales-period]").forEach(function (button) {
      button.addEventListener("click", function () {
        document
          .querySelectorAll("[data-sales-period]")
          .forEach(function (control) {
            const active = control === button;
            control.classList.toggle("active", active);
            control.setAttribute("aria-pressed", String(active));
          });
        reportPeriodOffset = 0;
        renderReport();
      });
    });
    window.addEventListener("storage", function (event) {
      if (event.key === stateKey) renderReport();
    });

    function renderAccounts() {
      const accounts = read(keys.accounts, []);
      const query = (document.getElementById("accountSearchInput").value || "")
        .trim()
        .toLowerCase();
      const visible = accounts.filter(function (account) {
        const bizNames = (account.businessIds || [])
          .map(function (id) {
            return getState().businesses[id]?.name || id;
          })
          .join(" ");
        return (
          account.name +
          " " +
          account.email +
          " " +
          account.role +
          " " +
          bizNames
        )
          .toLowerCase()
          .includes(query);
      });
      accountsList.replaceChildren();
      accountEmpty.hidden = accounts.length > 0;
      accountsList.hidden = visible.length === 0;
      if (accounts.length && !visible.length) {
        accountEmpty.hidden = false;
        accountEmpty.querySelector("h2").textContent = "No matching accounts";
        accountEmpty.querySelector("p").textContent =
          "Try a different name or email.";
        accountEmpty.querySelector("#emptyCreateAccountButton").hidden = true;
      } else if (!accounts.length) {
        accountEmpty.querySelector("h2").textContent = "No staff accounts yet";
        accountEmpty.querySelector("p").textContent =
          "Create an account to add a staff member to the panel.";
        accountEmpty.querySelector("#emptyCreateAccountButton").hidden = false;
      }
      visible.forEach(function (account) {
        const row = document.createElement("article");
        row.className = "account-row" + (account.active === false ? " is-disabled-account" : "");

        const header = document.createElement("div");
        header.className = "account-card-header";
        const avatar = document.createElement("span");
        avatar.className = "account-row-avatar";
        setAvatar(avatar, { name: account.name || account.username || "Staff", photo: account.photo || "" });
        const titleWrap = document.createElement("div");
        titleWrap.className = "account-card-title";
        const name = document.createElement("strong");
        name.className = "account-card-name";
        name.textContent = account.name || account.username || "Staff Member";
        const badgesRow = document.createElement("div");
        badgesRow.className = "account-card-badges";
        const role = document.createElement("span");
        role.className = "account-role";
        role.textContent = account.role || "Staff";
        badgesRow.appendChild(role);
        if (account.active === false) {
          const disabledPill = document.createElement("span");
          disabledPill.className = "account-role is-disabled";
          disabledPill.textContent = "Disabled";
          badgesRow.appendChild(disabledPill);
        }
        titleWrap.append(name, badgesRow);
        header.append(avatar, titleWrap);

        const identity = document.createElement("div");
        identity.className = "account-identity";
        const email = document.createElement("div");
        email.className = "account-meta-line";
        email.textContent = account.email || "No email";
        const username = document.createElement("div");
        username.className = "account-meta-line is-username";
        username.textContent = "@" + (account.username || "");
        const assignedNames = (account.businessIds || [])
          .map(function (id) {
            return getState().businesses[id]?.name || id;
          })
          .filter(Boolean);
        const created = document.createElement("div");
        created.className = "account-meta-line is-date";
        created.textContent = "Added " + (account.createdAt ? formatDateManila(account.createdAt) : "date unavailable");
        if (assignedNames.length) {
          const workspaces = document.createElement("div");
          workspaces.className = "account-meta-line account-workspaces";
          workspaces.textContent = "Workspaces: " + assignedNames.join(", ");
          identity.append(email, username, workspaces, created);
        } else {
          identity.append(email, username, created);
        }

        const actionsWrap = document.createElement("div");
        actionsWrap.className = "account-card-actions";
        const topActions = document.createElement("div");
        topActions.className = "account-card-actions-row";

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "button button-primary button-sm account-edit-button";
        editButton.textContent = "Edit";
        editButton.addEventListener("click", function () {
          openAccountDialog(account);
        });
        const stateButton = document.createElement("button");
        stateButton.type = "button";
        stateButton.className =
          "button button-sm account-state-button " +
          (account.active === false ? "button-soft" : "button-remove");
        stateButton.textContent =
          account.active === false ? "Enable" : "Disable";
        stateButton.addEventListener("click", async function () {
          const enabling = account.active === false;
          const ok = await showConfirmModal({
            eyebrow: "STAFF ACCOUNT",
            title: (enabling ? "Enable " : "Disable ") + account.name + "?",
            message: enabling
              ? "This staff member will be able to sign in again."
              : "This staff member will be blocked from signing in until re-enabled.",
            confirmLabel: enabling ? "Enable account" : "Disable account",
            danger: !enabling,
          });
          if (!ok) return;
          stateButton.disabled = true;
          const result = await setAccountActive(account.id, enabling);
          stateButton.disabled = false;
          if (!result.ok) {
            notify(result.error);
            return;
          }
          renderAccounts();
          notify(
            enabling ? "Account enabled." : "Account disabled.",
          );
        });
        const resetButton = document.createElement("button");
        resetButton.type = "button";
        resetButton.className = "button button-soft button-sm account-reset-button";
        resetButton.textContent = account.uid && typeof window.sendAccountPasswordReset === "function" && !window.townMartD1Ready ? "Send reset email" : "Reset password";
        resetButton.addEventListener("click", async function () {
          if (account.uid && typeof window.sendAccountPasswordReset === "function" && !window.townMartD1Ready) {
            resetButton.disabled = true;
            try {
              await window.sendAccountPasswordReset(account.email);
              notify("Password reset email sent to " + account.email + ".");
            } catch (error) {
              notify(error.message || "Could not send the password reset email.");
            } finally { resetButton.disabled = false; }
            return;
          }
          const nextPassword = window.prompt("Enter a new password (at least 8 characters):");
          if (nextPassword === null) return;
          const result = await resetStaffPassword(account.id, nextPassword);
          if (!result.ok) { notify(result.error); return; }
          notify("Password reset.");
        });
        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "button button-danger button-sm account-delete-button";
        deleteButton.textContent = "Delete";
        deleteButton.addEventListener("click", async function () {
          const password = await showPasswordConfirmModal({
            eyebrow: "DELETE STAFF ACCOUNT",
            title: "Permanently delete " + (account.name || account.username) + "?",
            message: "This permanently removes @" + (account.username || "") + " (" + (account.email || "") + ") and revokes all workspace access. Enter your owner password to confirm.",
            confirmLabel: "Delete account",
            danger: true,
          });
          if (!password) return;
          deleteButton.disabled = true;
          const result = await deleteStaffAccount(account.id, password);
          deleteButton.disabled = false;
          if (!result.ok) {
            notify(result.error);
            return;
          }
          renderAccounts();
          notify("Staff account deleted permanently.");
        });
        const bottomActions = document.createElement("div");
        bottomActions.className = "account-card-actions-row";
        topActions.append(editButton, stateButton);
        bottomActions.append(resetButton, deleteButton);
        actionsWrap.append(topActions, bottomActions);
        row.append(header, identity, actionsWrap);
        accountsList.appendChild(row);
      });
    }

    function loadBusinessStaffAccounts() {
      const owner = getCurrentUser();
      if (ownerStaffSyncStarted || owner?.role !== "Owner" || !window.auth?.currentUser || typeof window.listBusinessStaffAccounts !== "function") return;
      ownerStaffSyncStarted = true;
      window.listBusinessStaffAccounts(owner.businessIds || []).then(function (remoteAccounts) {
        const state = getState();
        remoteAccounts.forEach(function (remote) {
          const existing = state.users.find(function (account) {
            return account.uid === remote.uid || account.id === remote.uid ||
              String(account.email || "").toLowerCase() === String(remote.email || "").toLowerCase();
          });
          if (existing) {
            const localId = existing.id;
            Object.assign(existing, remote, { id: localId, uid: remote.uid });
          } else {
            state.users.push(Object.assign({}, remote, { id: remote.uid }));
          }
        });
        persistState();
        renderAccounts();
      }).catch(function (error) {
        ownerStaffSyncStarted = false;
        notify(error.message || "Could not load staff accounts from your businesses.");
      });
    }

    function renderBusinessList() {
      const list = document.getElementById("businessSettingsList");
      if (!list) return;
      list.replaceChildren();
      const user = getCurrentUser();
      const businesses = Object.values(getState().businesses).filter(function (business) {
        return user?.role === "Admin" || (user?.businessIds || []).includes(business.id);
      });
      businesses.forEach(function (business) {
        const isActive = business.id === activeBusinessId();
        const accentColor = /^#[0-9a-f]{6}$/i.test(business.accent || "") ? business.accent : "#e77c1f";
        const card = document.createElement("article");
        card.className = "business-card" + (isActive ? " is-active" : "");
        card.style.setProperty("--card-accent", accentColor);

        const head = document.createElement("div");
        head.className = "business-card-head";
        const photo = document.createElement(business.photo ? "img" : "div");
        photo.className = "business-settings-avatar";
        if (business.photo) {
          photo.alt = business.name;
          photo.src = business.photo;
        } else {
          photo.classList.add("is-empty");
          photo.textContent = initials(business.name);
          photo.style.background = accentColor;
          photo.style.color = "#fff";
        }
        const identity = document.createElement("div");
        identity.className = "business-card-identity";
        const nameRow = document.createElement("div");
        nameRow.className = "business-card-title-row";
        const name = document.createElement("strong");
        name.textContent = business.name;
        nameRow.appendChild(name);
        const typeBadge = document.createElement("span");
        typeBadge.className = "business-type-badge";
        typeBadge.textContent = getBusinessType(business);
        nameRow.appendChild(typeBadge);
        const branchNum = Number(business.branchNumber || business.preferences?.branchNumber || 0) || 0;
        if (branchNum > 0) {
          const branchBadge = document.createElement("span");
          branchBadge.className = "business-branch-badge";
          branchBadge.textContent = "Branch " + branchNum;
          nameRow.appendChild(branchBadge);
        }
        if (isActive) {
          const badge = document.createElement("span");
          badge.className = "business-active-badge";
          badge.textContent = "Active";
          nameRow.appendChild(badge);
        }
        const date = document.createElement("small");
        const bizLoc = String(business.location || business.preferences?.location || "").trim();
        date.textContent = (bizLoc ? "📍 " + bizLoc + " · " : "") + "Created " + new Intl.DateTimeFormat("en-US", {
          timeZone: "Asia/Manila",
          month: "short",
          day: "numeric",
          year: "numeric",
        }).format(new Date(business.createdAt));
        identity.append(nameRow, date);
        head.append(photo, identity);

        const meta = document.createElement("div");
        meta.className = "business-card-meta";
        const itemCount = document.createElement("span");
        const countNum = Array.isArray(business.items) ? business.items.length : 0;
        itemCount.textContent = countNum + (countNum === 1 ? " product" : " products");
        const accentWrap = document.createElement("label");
        accentWrap.className = "business-color-label";
        const accentText = document.createElement("span");
        accentText.textContent = "Theme";
        const accent = document.createElement("input");
        accent.type = "color";
        accent.className = "business-accent-picker";
        accent.value = accentColor;
        accent.setAttribute("aria-label", "Choose the workspace color for " + business.name);
        accent.title = "Business color theme";
        accent.addEventListener("change", async function () {
          const previous = business.accent || "#e77c1f";
          business.accent = accent.value;
          persistState();
          try {
            if (typeof window.saveBusinessToFirestore === "function") await window.saveBusinessToFirestore(business);
            if (business.id === activeBusinessId()) document.documentElement.style.setProperty("--brand-accent", business.accent);
            card.style.setProperty("--card-accent", business.accent);
            notify("Business color saved.");
          } catch (error) {
            business.accent = previous;
            accent.value = previous;
            persistState();
            notify(error.message || "Could not save this business color.");
          }
        });
        accentWrap.append(accentText, accent);
        meta.append(itemCount, accentWrap);

        const actions = document.createElement("div");
        actions.className = "business-card-actions";

        const setDefault = document.createElement("button");
        setDefault.type = "button";
        setDefault.className = "button button-soft button-sm";
        setDefault.textContent = isActive ? "Current workspace" : "Open workspace";
        setDefault.disabled = isActive;
        setDefault.addEventListener("click", function () {
          memoryBusinessId = business.id;
          try {
            localStorage.setItem("inventoryActiveBusiness", business.id);
            localStorage.setItem("inventorySwitchToast", "Switched to " + business.name);
          } catch (error) {
            memoryToast = "Switched to " + business.name;
            persistTabFallback();
          }
          location.reload();
        });

        const rename = document.createElement("button");
        rename.type = "button";
        rename.className = "button button-soft button-sm";
        rename.textContent = "Edit";
        rename.addEventListener("click", function () {
          editingBusinessId = business.id;
          businessPhotoData = business.photo || "";
          document.getElementById("businessDialogHeading").textContent = "Edit business profile";
          document.getElementById("businessNameInput").value = business.baseName || business.preferences?.baseName || business.name || "";
          const locInput = document.getElementById("businessLocationInput");
          if (locInput) locInput.value = business.location || business.preferences?.location || "";
          const typeSelect = document.getElementById("businessTypeInput");
          if (typeSelect) typeSelect.value = getBusinessType(business);
          document.getElementById("businessAccentInput").value = accentColor;
          document.getElementById("businessPhotoInput").value = "";
          const preview = document.getElementById("businessPhotoPreview");
          const placeholder = document.getElementById("businessPhotoPlaceholder");
          preview.hidden = !businessPhotoData;
          preview.src = businessPhotoData;
          placeholder.hidden = Boolean(businessPhotoData);
          document.getElementById("businessFormError").textContent = "";
          document.getElementById("saveBusinessButton").textContent = "Save changes";
          document.getElementById("deleteBusinessButton").hidden = !can(getCurrentUser()?.role, "business.delete");
          document.getElementById("businessDialog").showModal();
        });

        actions.append(setDefault, rename);

        if (can(user?.role, "business.delete")) {
          const removeBtn = document.createElement("button");
          removeBtn.type = "button";
          removeBtn.className = "button button-remove button-sm";
          removeBtn.textContent = "Remove";
          removeBtn.addEventListener("click", async function () {
            const password = await showPasswordConfirmModal({
              eyebrow: "REMOVE BUSINESS",
              title: "Remove “" + business.name + "”?",
              message: "This permanently removes its products, stock, checkout history, sales reports, staff requests, and settings. Enter your owner password to confirm.",
              confirmLabel: "Remove business",
              danger: true,
            });
            if (!password) return;
            removeBtn.disabled = true;
            const result = await deleteBusiness(business.id, password);
            removeBtn.disabled = false;
            if (!result.ok) {
              notify(result.error);
              return;
            }
            updateBusinessControls();
            renderBusinessList();
            renderAccountBusinessOptions();
            renderBusinessOwners();
            renderAccounts();
            notify("Business removed permanently.");
          });
          actions.appendChild(removeBtn);
        }

        card.append(head, meta, actions);
        list.appendChild(card);
      });
    }
    function renderBusinessOwners() {
      const list = document.getElementById("businessOwnerList");
      if (!list) return;
      list.replaceChildren();
      getState().users.filter(function (account) { return account.role === "Owner"; }).forEach(function (account) {
        const row = document.createElement("div");
        row.className = "business-owner-row";
        const name = document.createElement("strong");
        name.textContent = account.name || account.username;
        const details = document.createElement("small");
        const names = (account.businessIds || []).map(function (id) { return getState().businesses[id]?.name || id; });
        details.textContent = (account.email || account.username) + " · " + names.join(", ");
        const state = document.createElement("span");
        state.className = "account-role" + (account.active === false ? " is-disabled" : "");
        state.textContent = account.active === false ? "Disabled" : "Active";
        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "button button-soft account-edit-button";
        editButton.textContent = "Edit";
        editButton.addEventListener("click", function () {
          openAccountDialog(account);
        });
        const stateButton = document.createElement("button");
        stateButton.type = "button";
        stateButton.className = "button button-soft";
        stateButton.textContent = account.active === false ? "Enable" : "Disable";
        stateButton.addEventListener("click", async function () {
          const enabling = account.active === false;
          stateButton.disabled = true;
          const result = await setAccountActive(account.id, enabling);
          stateButton.disabled = false;
          if (!result.ok) { notify(result.error); return; }
          renderBusinessOwners();
          notify(enabling ? "Business owner enabled." : "Business owner disabled.");
        });
        row.append(name, details, state, stateButton);
        list.appendChild(row);
      });
    }
    function updateBusinessControls() {
      syncBusinessBranding();
      const user = getCurrentUser();
      if (user) {
        document.querySelectorAll(".workspace-switcher").forEach(function (existing) {
          const fresh = buildWorkspaceSwitcher(user);
          existing.replaceWith(fresh);
        });
      }
    }

    function refreshProfileForm() {
      const user = getCurrentUser();
      const profile = currentAccountProfile();
      profileNameInput.value = profile.name || user?.name || "";
      profileEmailInput.value = user?.email || profile.email;
      profileEmailInput.readOnly = true;
      profilePhoto = profile.photo || "";
      setAvatar(profilePhotoPreview, profile);
    }

    buttons.forEach(function (button) {
      button.addEventListener("click", function () {
        showView(button.dataset.panelTarget, true);
        closePanelMenu(true);
      });
    });
    window.addEventListener("hashchange", function () {
      showView(location.hash.slice(1), false);
    });
    document
      .getElementById("closeAccountDialogButton")
      .addEventListener("click", function () {
        accountDialog.close();
      });
    document
      .getElementById("cancelAccountButton")
      .addEventListener("click", function () {
        accountDialog.close();
      });
    let editingAccountId = "";
    function renderAccountBusinessOptions(selectedIds) {
      const container = document.getElementById("accountBusinessOptions");
      if (!container) return;
      container.replaceChildren();
      const user = getCurrentUser();
      const activeId = activeBusinessId();
      const businesses = Object.values(getState().businesses || {}).filter(
        function (business) {
          return (
            user?.role === "Admin" ||
            (user?.businessIds || []).includes(business.id)
          );
        },
      );
      if (!businesses.length) return;
      const preset = Array.isArray(selectedIds) ? new Set(selectedIds.map(String)) : null;
      businesses.forEach(function (business, index) {
        const accentColor = /^#[0-9a-f]{6}$/i.test(business.accent || "")
          ? business.accent
          : "#e77c1f";
        const isDefaultChecked = preset
          ? preset.has(business.id)
          : business.id === activeId ||
            (!businesses.some(function (entry) {
              return entry.id === activeId;
            }) &&
              index === 0);

        const label = document.createElement("label");
        label.className =
          "business-check-option" + (isDefaultChecked ? " is-selected" : "");
        label.style.setProperty("--option-accent", accentColor);

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.name = "assignedBusiness";
        checkbox.value = business.id;
        checkbox.checked = isDefaultChecked;
        checkbox.addEventListener("change", function () {
          label.classList.toggle("is-selected", checkbox.checked);
        });

        const checkBadge = document.createElement("span");
        checkBadge.className = "business-option-check";
        checkBadge.setAttribute("aria-hidden", "true");
        checkBadge.textContent = "✓";

        const logoWrap = document.createElement("span");
        logoWrap.className = "business-option-logo";
        if (business.photo) {
          const img = document.createElement("img");
          img.src = business.photo;
          img.alt = "";
          logoWrap.appendChild(img);
        } else {
          const monogram = document.createElement("span");
          monogram.className = "business-option-initials";
          monogram.style.backgroundColor = accentColor;
          monogram.textContent = initials(business.name);
          logoWrap.appendChild(monogram);
        }

        const text = document.createElement("span");
        text.className = "business-option-name";
        const bNum = Number(business.branchNumber || business.preferences?.branchNumber || 0) || 0;
        text.textContent = business.name + (bNum > 0 ? " · Branch " + bNum : "");

        label.append(checkbox, checkBadge, logoWrap, text);
        container.appendChild(label);
      });
    }
    function openAccountDialog(accountToEdit) {
      const isEditing = Boolean(accountToEdit && accountToEdit.id);
      editingAccountId = isEditing ? accountToEdit.id : "";
      document.getElementById("accountForm").reset();
      document.getElementById("accountFormError").textContent = "";
      const heading = document.getElementById("accountDialogHeading");
      const saveBtn = document.getElementById("saveAccountButton");
      const passwordFields = document.getElementById("accountPasswordFields");
      const passwordInput = document.getElementById("accountPasswordInput");
      const confirmInput = document.getElementById("accountConfirmPasswordInput");
      passwordInput.type = "password";
      confirmInput.type = "password";
      if (passwordFields) passwordFields.hidden = isEditing;
      passwordInput.required = !isEditing;
      confirmInput.required = !isEditing;
      if (heading) heading.textContent = isEditing ? "Edit staff account" : "Create staff account";
      if (saveBtn) saveBtn.textContent = isEditing ? "Save changes" : "Create account";
      const permInputs = Array.from(document.querySelectorAll("input[name='staffPerm']"));
      const defaultStaffPerms = (window.TownMartOverhaul && window.TownMartOverhaul.DEFAULT_PERMS) || {
        canCheckout: true, canAddProduct: true, canEditProduct: true, canRemoveProduct: false,
        canRestock: true, canViewHistory: true, canRefund: false, canVoidHold: true,
      };
      const defaultManagerPerms = (window.TownMartOverhaul && window.TownMartOverhaul.DEFAULT_MANAGER_PERMS) || {
        canCheckout: true, canAddProduct: true, canEditProduct: true, canRemoveProduct: true,
        canRestock: true, canViewHistory: true, canRefund: true, canVoidHold: true,
      };
      const roleSelect = document.getElementById("accountRoleSelect");
      if (roleSelect && !roleSelect.dataset.permSyncBound) {
        roleSelect.dataset.permSyncBound = "1";
        roleSelect.addEventListener("change", function () {
          if (editingAccountId) return;
          const preset = roleSelect.value === "Manager" ? defaultManagerPerms : defaultStaffPerms;
          document.querySelectorAll("input[name='staffPerm']").forEach(function (inp) {
            inp.checked = Boolean(preset[inp.value]);
          });
        });
      }
      if (isEditing) {
        document.getElementById("accountNameInput").value = accountToEdit.name || "";
        document.getElementById("accountUsernameInput").value = accountToEdit.username || "";
        document.getElementById("accountEmailInput").value = accountToEdit.email || "";
        const editRole = accountToEdit.role === "Manager" ? "Manager" : "Staff";
        if (roleSelect) roleSelect.value = editRole;
        renderAccountBusinessOptions(accountToEdit.businessIds || []);
        const baseDefaults = editRole === "Manager" ? defaultManagerPerms : defaultStaffPerms;
        const perms = { ...baseDefaults, ...(accountToEdit.permissions || {}) };
        permInputs.forEach(function (inp) { inp.checked = Boolean(perms[inp.value]); });
      } else {
        renderAccountBusinessOptions();
        const preset = roleSelect?.value === "Manager" ? defaultManagerPerms : defaultStaffPerms;
        permInputs.forEach(function (inp) { inp.checked = Boolean(preset[inp.value]); });
      }
      accountDialog.showModal();
    }
    document
      .getElementById("accountShowPassword")
      .addEventListener("change", function () {
        const type = this.checked ? "text" : "password";
        document.getElementById("accountPasswordInput").type = type;
        document.getElementById("accountConfirmPasswordInput").type = type;
      });
    document
      .getElementById("generateAccountPassword")
      .addEventListener("click", function () {
        const value = "Staff-" + Math.random().toString(36).slice(2, 8) + "!";
        document.getElementById("accountPasswordInput").value = value;
        document.getElementById("accountConfirmPasswordInput").value = value;
      });
    document
      .getElementById("accountForm")
      .addEventListener("submit", async function (event) {
        event.preventDefault();
        const button = document.getElementById("saveAccountButton");
        if (button.disabled) return;
        button.disabled = true;
        const username = document
          .getElementById("accountUsernameInput")
          .value.trim();
        const name = document.getElementById("accountNameInput").value.trim();
        const email = document.getElementById("accountEmailInput").value.trim();
        const password = document.getElementById("accountPasswordInput").value;
        const confirm = document.getElementById(
          "accountConfirmPasswordInput",
        ).value;
        const businesses = Array.from(
          document.querySelectorAll("input[name='assignedBusiness']:checked"),
        ).map(function (input) {
          return input.value;
        });
        const error = document.getElementById("accountFormError");
        error.textContent = "";
        const accounts = getState().users || [];
        const isEditing = Boolean(editingAccountId);
        if (!/^[^\s]{3,20}$/.test(username))
          error.textContent =
            "Username must be 3 to 20 characters with no spaces.";
        else if (
          accounts.some(function (account) {
            return (
              account.id !== editingAccountId &&
              (account.username || "").toLowerCase() === username.toLowerCase()
            );
          }) ||
          username.toLowerCase() === "admintm"
        )
          error.textContent = "That username is already in use.";
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
          error.textContent = "Enter a valid email address.";
        else if (
          accounts.some(function (account) {
            return (
              account.id !== editingAccountId &&
              (account.email || "").toLowerCase() === email.toLowerCase()
            );
          })
        )
          error.textContent = "That email address is already in use.";
        else if (!isEditing && password.length < 8)
          error.textContent = "Password must be at least 8 characters.";
        else if (!isEditing && password !== confirm)
          error.textContent = "Passwords do not match.";
        else if (!businesses.length)
          error.textContent =
            "Assign this staff account to at least one business.";
        else if (!name) error.textContent = "Enter the staff member's name.";
        if (error.textContent) {
          button.disabled = false;
          return;
        }
        const permissions = {};
        document.querySelectorAll("input[name='staffPerm']").forEach(function (inp) {
          permissions[inp.value] = Boolean(inp.checked);
        });
        // Everything inside Checkout is part of Checkout
        permissions.canVoidHold = Boolean(permissions.canCheckout);
        permissions.canRefund = Boolean(permissions.canCheckout);
        const result = isEditing
          ? await updateStaffAccount(editingAccountId, {
              username: username,
              name: name,
              email: email,
              role: document.getElementById("accountRoleSelect").value || "Staff",
              businessIds: businesses,
              permissions: permissions,
            })
          : await createStaffAccount({
              username: username,
              name: name,
              email: email,
              password: password,
              role: document.getElementById("accountRoleSelect").value || "Staff",
              businessIds: businesses,
              permissions: permissions,
            });
        if (!result.ok) {
          error.textContent = result.error;
          button.disabled = false;
          return;
        }
        editingAccountId = "";
        button.disabled = false;
        accountDialog.close();
        renderAccounts();
        notify(isEditing ? "Staff account updated." : "Staff account created.");
      });
    document
      .getElementById("accountSearchInput")
      .addEventListener("input", renderAccounts);
    document
      .getElementById("createAccountButton")
      .addEventListener("click", function () { openAccountDialog(); });
    document
      .getElementById("emptyCreateAccountButton")
      .addEventListener("click", function () { openAccountDialog(); });
    document.getElementById("businessOwnerCreateForm")?.addEventListener("submit", async function (event) {
      event.preventDefault();
      const button = document.getElementById("businessOwnerCreateButton");
      const error = document.getElementById("businessOwnerCreateError");
      error.textContent = "";
      const businessName = document.getElementById("businessOwnerBusinessName").value.trim();
      const password = document.getElementById("businessOwnerPassword").value;
      const confirmPassword = document.getElementById("businessOwnerConfirmPassword").value;
      if (businessName.length < 2 || businessName.length > 40) error.textContent = "Business names must be 2 to 40 characters.";
      else if (Object.values(getState().businesses).some(function (business) { return business.name.toLowerCase() === businessName.toLowerCase(); })) error.textContent = "That business name is already in use.";
      else if (password.length < 8) error.textContent = "Password must be at least 8 characters.";
      else if (password !== confirmPassword) error.textContent = "Passwords do not match.";
      if (error.textContent) { error.hidden = false; return; }
      button.disabled = true;
      const result = await createStaffAccount({
        name: document.getElementById("businessOwnerName").value.trim(),
        username: document.getElementById("businessOwnerUsername").value.trim(),
        email: document.getElementById("businessOwnerEmail").value.trim(),
        password: password,
        role: "Owner",
        businessIds: [],
      });
      if (!result.ok) { button.disabled = false; error.textContent = result.error; error.hidden = false; return; }
      const businessResult = await createBusiness(businessName, "", result.account.uid, result.account);
      button.disabled = false;
      if (!businessResult.ok) {
        error.textContent = "Owner account was created, but its first business could not be linked: " + businessResult.error;
        error.hidden = false;
        return;
      }
      error.hidden = true;
      this.reset();
      updateBusinessControls();
      renderBusinessList();
      renderBusinessOwners();
      notify("Business owner account created. They can add more businesses in Settings.");
    });
    const businessPhotoInput = document.getElementById("businessPhotoInput");
    businessPhotoInput.addEventListener("change", function () {
      const file = businessPhotoInput.files && businessPhotoInput.files[0];
      if (!file) return;
      const error = document.getElementById("businessFormError");
      if (!file.type.startsWith("image/") || file.size > 5000000) {
        error.textContent = "Choose an image smaller than 5 MB.";
        businessPhotoInput.value = "";
        return;
      }
      const reader = new FileReader();
      reader.onerror = function () { error.textContent = "Could not read that image."; };
      reader.onload = async function () {
        const compressed = await compressImage(String(reader.result || ""), 640, 0.76);
        if (compressed.length > 650000) {
          error.textContent = "That image is too large. Choose a smaller picture.";
          businessPhotoInput.value = "";
          return;
        }
        businessPhotoData = compressed;
        const preview = document.getElementById("businessPhotoPreview");
        preview.src = businessPhotoData;
        preview.hidden = false;
        document.getElementById("businessPhotoPlaceholder").hidden = true;
        error.textContent = "";
      };
      reader.readAsDataURL(file);
    });
    document.getElementById("removeBusinessPhotoButton").addEventListener("click", function () {
      businessPhotoData = "";
      businessPhotoInput.value = "";
      document.getElementById("businessPhotoPreview").removeAttribute("src");
      document.getElementById("businessPhotoPreview").hidden = true;
      document.getElementById("businessPhotoPlaceholder").hidden = false;
    });
    document
      .getElementById("addBusinessButton")
      .addEventListener("click", function () {
        editingBusinessId = "";
        businessPhotoData = "";
        document.getElementById("businessForm").reset();
        document.getElementById("businessDialogHeading").textContent = "Add business";
        const typeSelect = document.getElementById("businessTypeInput");
        if (typeSelect) typeSelect.value = "Store";
        document.getElementById("businessAccentInput").value = "#e77c1f";
        document.getElementById("saveBusinessButton").textContent = "Add business";
        document.getElementById("deleteBusinessButton").hidden = true;
        document.getElementById("businessPhotoPreview").removeAttribute("src");
        document.getElementById("businessPhotoPreview").hidden = true;
        document.getElementById("businessPhotoPlaceholder").hidden = false;
        document.getElementById("businessFormError").textContent = "";
        document.getElementById("businessDialog").showModal();
      });
    document
      .getElementById("closeBusinessDialog")
      .addEventListener("click", function () {
        document.getElementById("businessDialog").close();
      });
    document
      .getElementById("cancelBusinessButton")
      .addEventListener("click", function () {
        document.getElementById("businessDialog").close();
      });
    document.getElementById("deleteBusinessButton").addEventListener("click", async function () {
      if (!editingBusinessId || this.disabled) return;
      const business = getState().businesses[editingBusinessId];
      if (!business) return;
      const password = await showPasswordConfirmModal({
        eyebrow: "DELETE BUSINESS",
        title: "Permanently delete “" + business.name + "”?",
        message: "This permanently removes its products, stock, checkout and sales history, staff requests, preferences, and profile picture. Enter your owner password to confirm.",
        confirmLabel: "Delete business",
        danger: true,
      });
      if (!password) return;
      this.disabled = true;
      const saveButton = document.getElementById("saveBusinessButton");
      saveButton.disabled = true;
      const result = await deleteBusiness(editingBusinessId, password);
      this.disabled = false;
      saveButton.disabled = false;
      if (!result.ok) {
        document.getElementById("businessFormError").textContent = result.error;
        return;
      }
      editingBusinessId = "";
      businessPhotoData = "";
      document.getElementById("businessDialog").close();
      updateBusinessControls();
      renderBusinessList();
      renderAccountBusinessOptions();
      renderBusinessOwners();
      if (typeof renderAccounts === "function") renderAccounts();
      notify("Business deleted permanently.");
    });
    document
      .getElementById("businessForm")
      .addEventListener("submit", async function (event) {
        event.preventDefault();
        const button = document.getElementById("saveBusinessButton");
        if (button.disabled) return;
        button.disabled = true;
        const name = document.getElementById("businessNameInput").value.trim();
        const location = (document.getElementById("businessLocationInput")?.value || "").trim().slice(0, 40);
        const error = document.getElementById("businessFormError");
        error.textContent = "";
        if (name.length < 2 || name.length > 40)
          error.textContent = "Business names must be 2 to 40 characters.";
        if (error.textContent) {
          button.disabled = false;
          return;
        }
        const wasEditing = Boolean(editingBusinessId);
        const existingBiz = wasEditing ? getState().businesses[editingBusinessId] : null;
        const baseKey = name.toLowerCase();
        const matchingCount = !wasEditing
          ? Object.values(getState().businesses || {}).filter(function (b) {
              const bBase = String(b.baseName || b.preferences?.baseName || b.name || "").trim().toLowerCase();
              const bName = String(b.name || "").trim().toLowerCase();
              return bBase === baseKey || bName === baseKey || bName.startsWith(baseKey + " (") || bName.startsWith(baseKey + " - branch ");
            }).length
          : 0;
        const previewLabel = location
          ? name + " (" + location + ")"
          : (matchingCount > 0 ? name + " - Branch " + matchingCount : name);
        const confirmed = await showConfirmModal({
          eyebrow: wasEditing ? "UPDATE BUSINESS" : (matchingCount > 0 ? "ADD BUSINESS BRANCH" : "ADD BUSINESS"),
          title: wasEditing ? "Save changes to “" + (existingBiz?.name || previewLabel) + "”?" : "Add “" + previewLabel + "”?",
          message: wasEditing
            ? "Any business name, location, or accent changes will be applied across the entire system."
            : (matchingCount > 0
                ? "Duplicate business name detected — this will be created as a separate branch (Branch " + matchingCount + ") with its own inventory, sales, and staff assignment."
                : "A new separate store workspace will be created for this business."),
          confirmLabel: wasEditing ? "Save changes" : (matchingCount > 0 ? "Add branch" : "Add business"),
        });
        if (!confirmed) {
          button.disabled = false;
          return;
        }
        const bizType = document.getElementById("businessTypeInput")?.value || "Store";
        const result = editingBusinessId
          ? await renameBusiness(editingBusinessId, name, businessPhotoData, document.getElementById("businessAccentInput").value, bizType, location)
          : await createBusiness(name, document.getElementById("businessAccentInput").value, "", null, businessPhotoData, bizType, location);
        if (!result.ok) {
          error.textContent = result.error;
          button.disabled = false;
          return;
        }
        updateBusinessControls();
        updateSharedProfile();
        renderBusinessList();
        renderAccountBusinessOptions();
        renderBusinessOwners();
        if (editingBusinessId && editingBusinessId === activeBusinessId()) {
          document.documentElement.style.setProperty("--brand-accent", getActiveBusiness().accent || "#e77c1f");
          updateBusinessControls();
          updateSharedProfile();
        }
        editingBusinessId = "";
        businessPhotoData = "";
        button.disabled = false;
        document.getElementById("businessDialog").close();
        notify(wasEditing ? "Business profile saved across the system." : "Business added.");
      });
    let showRequestHistory = false;
    const toggleRequestHistoryBtn = document.getElementById("toggleRequestHistoryButton");
    const requestsSubtitle = document.getElementById("requestsViewSubtitle");
    toggleRequestHistoryBtn?.addEventListener("click", function () {
      showRequestHistory = !showRequestHistory;
      toggleRequestHistoryBtn.setAttribute("aria-pressed", String(showRequestHistory));
      toggleRequestHistoryBtn.textContent = showRequestHistory ? "Pending Reports" : "Report History";
      if (requestsSubtitle) {
        requestsSubtitle.textContent = showRequestHistory
          ? "Viewing checked staff reports."
          : "Click any report preview to view details and mark it as checked.";
      }
      renderRequests();
    });

    function renderRequests() {
      const input = document.getElementById("requestSearchInput");
      let requests = remoteRequests || read("townMartRequests", []);
      if (!remoteRequests) {
        const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
        const retained = requests.filter(function (request) {
          if (request.status === "pending") return true;
          const resolved = new Date(request.resolvedAt || request.date || 0).getTime();
          return !Number.isFinite(resolved) || resolved >= cutoff;
        });
        if (retained.length !== requests.length) {
          write("townMartRequests", retained);
          requests = retained;
        }
      }
      const query = input.value.trim().toLowerCase();
      const matches = requests.filter(function (request) {
        const isPending = request.status === "pending";
        if (showRequestHistory ? isPending : !isPending) return false;
        return (request.name + " " + (request.type || "") + " " + request.product + " " + request.status)
          .toLowerCase()
          .includes(query);
      });
      requestList.replaceChildren();
      requestEmpty.hidden = matches.length > 0;
      if (requestEmpty) {
        const h2 = requestEmpty.querySelector("h2");
        const p = requestEmpty.querySelector("p");
        if (h2) h2.textContent = showRequestHistory ? "No report history yet" : "No pending reports";
        if (p) p.textContent = showRequestHistory
          ? "Checked staff reports will appear here."
          : "Staff reports appear here in the order they were sent.";
      }
      matches.forEach(function (request) {
        const isDefectReport = /\bdefect(?:ive)?\b/i.test((request.type || "") + " " + (request.product || ""));
        const row = document.createElement("article");
        row.className = "request-row request-preview-row" + (isDefectReport ? " is-defect-report" : "");
        row.setAttribute("tabindex", "0");
        row.setAttribute("role", "button");
        row.setAttribute("aria-label", "Open report from " + request.name);

        const dateText = request.date && Number.isFinite(new Date(request.date).getTime())
          ? new Date(request.date).toLocaleString()
          : "Just now";
        const previewWrap = document.createElement("div");
        previewWrap.className = "request-preview-main";
        const header = document.createElement("div");
        header.className = "request-row-header";
        const name = document.createElement("strong");
        name.textContent = request.name;
        const typeBadge = document.createElement("span");
        typeBadge.className = "request-queue-number";
        typeBadge.textContent = request.type || "Staff report";
        const date = document.createElement("time");
        date.textContent = dateText;
        header.append(name, typeBadge, date);

        const snippet = document.createElement("p");
        snippet.className = "request-preview-snippet";
        const fullText = String(request.product || "");
        snippet.textContent = fullText.length > 96 ? fullText.slice(0, 96) + "…" : fullText;
        previewWrap.append(header, snippet);

        const statusVal = String(request.status || "pending").toLowerCase();
        const isResolved = statusVal !== "pending";
        const status = document.createElement("span");
        status.className = "request-status-badge status-" + (isResolved ? "checked" : "pending");
        status.textContent = isResolved ? "Checked" : "Pending";

        const openRequestModal = function () {
          const dialog = document.createElement("dialog");
          dialog.className = "app-dialog request-detail-dialog";
          const heading = document.createElement("div");
          heading.className = "dialog-heading";
          const title = document.createElement("h2");
          title.textContent = (request.type || "Staff") + " report";
          const close = document.createElement("button");
          close.className = "dialog-close";
          close.type = "button";
          close.setAttribute("aria-label", "Close report details");
          close.textContent = "×";
          close.addEventListener("click", function () { dialog.close(); });
          heading.append(title, close);
          const sender = document.createElement("p");
          sender.className = "request-detail-meta";
          sender.textContent = request.name + " · " + dateText + " · " + String(request.status || "pending").toUpperCase();
          const description = document.createElement("p");
          description.className = "request-detail-description";
          description.textContent = request.product;
          dialog.append(heading, sender, description);
          if (request.photo) {
            const image = document.createElement("img");
            image.className = "request-detail-photo";
            image.src = request.photo;
            image.alt = "Photo attached by " + request.name;
            dialog.appendChild(image);
          }
          const modalActions = document.createElement("div");
          modalActions.className = "dialog-actions";
          if (request.status === "pending") {
            const checkBtn = document.createElement("button");
            checkBtn.type = "button";
            checkBtn.className = "button button-primary";
            checkBtn.textContent = "✓ Check";
            checkBtn.addEventListener("click", async function () {
              if (checkBtn.disabled) return;
              checkBtn.disabled = true;
              checkBtn.textContent = "Checking…";
              try {
                if (remoteRequests && typeof window.resolveRequestInFirestore === "function") {
                  await window.resolveRequestInFirestore(activeBusinessId(), request.id, "checked");
                } else {
                  request.status = "checked";
                  request.resolvedAt = new Date().toISOString();
                  write("townMartRequests", requests.map(function (item) { return item.id === request.id ? request : item; }));
                  renderRequests();
                }
                dialog.close();
                notify("Report marked as checked.");
              } catch (error) {
                checkBtn.disabled = false;
                checkBtn.textContent = "✓ Check";
                notify(error.message || "Could not update the report. Refresh and try again.");
              }
            });
            modalActions.appendChild(checkBtn);
          }
          const done = document.createElement("button");
          done.className = "button button-soft";
          done.type = "button";
          done.textContent = "Close";
          done.addEventListener("click", function () { dialog.close(); });
          modalActions.appendChild(done);
          dialog.appendChild(modalActions);
          document.body.appendChild(dialog);
          dialog.addEventListener("close", function () { dialog.remove(); });
          dialog.showModal();
        };

        row.addEventListener("click", openRequestModal);
        row.addEventListener("keydown", function (event) {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openRequestModal();
          }
        });
        row.append(previewWrap, status);
        requestList.appendChild(row);
      });
    }
    document.getElementById("requestSearchInput").addEventListener("input", renderRequests);
    if (typeof window.subscribeRequestsFromFirestore === "function") {
      window.subscribeRequestsFromFirestore(activeBusinessId(), function (requests) {
        remoteRequests = requests;
        const pending = requests.filter(function (request) { return request.status === "pending"; });
        const badge = document.getElementById("pendingRequestBadge");
        if (badge) {
          badge.textContent = String(pending.length);
          badge.hidden = pending.length === 0;
        }
        const pendingIds = new Set(pending.map(function (request) { return request.id; }));
        if (seenInitialRequests) {
          const arrived = pending.find(function (request) { return !lastPendingRequestIds.has(request.id); });
          if (arrived) {
            notify("New staff request from " + arrived.name + ".");
            notifyBrowser("Town Mart · New staff request", arrived.name + " sent a " + (arrived.type || "store") + " request.");
          }
        }
        seenInitialRequests = true;
        lastPendingRequestIds = pendingIds;
        renderRequests();
      }, function (error) {
        console.warn("Could not receive shared staff requests:", error);
        notify("Live staff requests are unavailable. Check the connection and try again.");
      });
    }
    document
      .getElementById("profilePictureInput")
      .addEventListener("change", function () {
        const file = this.files && this.files[0];
        if (!file) return;
        if (!file.type.startsWith("image/") || file.size > 1200000) {
          notify("Choose an image smaller than 1.2 MB.");
          this.value = "";
          return;
        }
        const reader = new FileReader();
        reader.onload = function () {
          adjustPhoto(String(reader.result || "")).then(function (adjusted) {
            if (!adjusted) return;
            return compressImage(adjusted, 640, 0.68).then(function (compressed) { profilePhoto = compressed; });
          }).then(function () {
            if (!profilePhoto) return;
            const current = {
              name: profileNameInput.value || defaultProfile.name,
              photo: profilePhoto,
            };
            setAvatar(profilePhotoPreview, current);
          }).catch(function (error) {
            notify(error.message || "Could not adjust that photo.");
          });
        };
        reader.readAsDataURL(file);
      });
    profileForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      const currentUser = getCurrentUser();
      const profile = {
        name: profileNameInput.value.trim(),
        email: currentUser?.email || profileEmailInput.value.trim(),
        photo: profilePhoto,
      };
      if (!profile.name) {
        profileNameInput.focus();
        return;
      }
      if (!currentUser) return;
      const confirmed = await showConfirmModal({
        eyebrow: "PROFILE SETTINGS",
        title: "Save profile changes?",
        message: "Update your display name and profile picture across your workspace.",
        details: [{ label: "Display name", value: profile.name }],
        confirmLabel: "Save changes",
      });
      if (!confirmed) return;
      const status = document.getElementById("profileSaveMessage");
      try {
        saveLocalAccountProfile(currentUser, profile);
      } catch (error) {
        status.textContent = error.message || "Could not save the profile on this browser.";
        return;
      }
      currentUser.name = profile.name;
      currentUser.photo = profile.photo;
      persistState();
      status.textContent = "Saved on this browser for this account.";
      if (currentUser.uid && window.auth?.currentUser?.uid === currentUser.uid && typeof window.updateAuthAccountProfile === "function") {
        try {
          await window.updateAuthAccountProfile(currentUser.uid, { name: profile.name, photo: profile.photo });
          status.textContent = "Saved to your shared account.";
        } catch (error) {
          status.textContent = "Saved on this browser; cloud profile sync failed: " + (error.message || "check Firestore rules");
        }
      }
      updateSharedProfile();
      notify(status.textContent.startsWith("Saved to") ? "Profile settings saved to your shared account." : "Profile settings saved on this browser.");
    });

    const preferences = Object.assign(
      { compactCards: false, lowStockThreshold: 5 },
      read(keys.preferences, {}),
    );
    const compact = document.getElementById("compactCardsInput");
    const threshold = document.getElementById("lowStockThresholdInput");
    const powderAmtInput = document.getElementById("powderCheckoutAmountInput");
    const powderUnitInput = document.getElementById("powderCheckoutUnitInput");
    const powderOverridesWrap = document.getElementById("powderServingOverridesWrap");
    const powderServingList = document.getElementById("powderServingList");
    const themeMode = document.getElementById("themeModeInput");
    const themeToggle = document.getElementById("themeModeToggle");
    themeMode.value = document.documentElement.dataset.theme || "light";
    themeMode.addEventListener("change", function () { setAppearance(themeMode.value); });
    themeToggle?.addEventListener("click", function () {
      themeMode.value = themeMode.value === "dark" ? "light" : "dark";
      setAppearance(themeMode.value);
    });
    setAppearance(themeMode.value);
    compact.checked = Boolean(preferences.compactCards);
    threshold.value = String(preferences.lowStockThreshold);
    if (powderAmtInput) powderAmtInput.value = String(preferences.powderCheckoutAmount || 5);
    if (powderUnitInput) powderUnitInput.value = String(preferences.powderCheckoutUnit || "g");
    function renderPowderServingOverrides() {
      if (!powderOverridesWrap || !powderServingList) return;
      const powdered = getItems(activeBusinessId()).filter(function (item) {
        return item && item.isPowderProduct && Number(item.unitAmount || 0) > 0;
      });
      powderOverridesWrap.hidden = powdered.length === 0;
      powderServingList.replaceChildren();
      powdered.forEach(function (item) {
        const row = document.createElement("div");
        row.className = "powder-serving-item";
        const info = document.createElement("div");
        const titleEl = document.createElement("strong");
        titleEl.textContent = item.name;
        const subEl = document.createElement("small");
        subEl.textContent = formatDecimal(item.unitAmount) + " " + (item.measurementUnit || "g") + " per stock";
        info.append(titleEl, subEl);
        const ctrl = document.createElement("div");
        ctrl.className = "powder-serving-ctrl";
        const inp = document.createElement("input");
        inp.type = "number";
        inp.min = "0.01";
        inp.max = String(item.unitAmount);
        inp.step = "any";
        inp.value = String(item.checkoutDeduction > 0 ? item.checkoutDeduction : (preferences.powderCheckoutAmount || 5));
        inp.setAttribute("aria-label", "Checkout serving for " + item.name);
        const unitSpan = document.createElement("span");
        unitSpan.textContent = item.measurementUnit || "g";
        const saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.className = "button button-soft button-xs";
        saveBtn.textContent = "Save";
        saveBtn.addEventListener("click", async function () {
          const val = Number(inp.value);
          if (!Number.isFinite(val) || val <= 0 || val > Number(item.unitAmount)) {
            notify("Enter a serving from 0.01 to " + item.unitAmount + " " + (item.measurementUnit || "g") + ".");
            return;
          }
          saveBtn.disabled = true;
          try {
            if (typeof window.updateProductMetadataInFirestore === "function") {
              await window.updateProductMetadataInFirestore(activeBusinessId(), { id: item.id, name: item.name, price: item.price, checkoutDeduction: val });
            }
            item.checkoutDeduction = val;
            persistState();
            notify("Updated " + item.name + " checkout serving to " + formatDecimal(val) + " " + (item.measurementUnit || "g") + ".");
          } catch (err) {
            notify(err.message || "Could not update serving.");
          } finally {
            saveBtn.disabled = false;
          }
        });
        ctrl.append(inp, unitSpan, saveBtn);
        row.append(info, ctrl);
        powderServingList.appendChild(row);
      });
    }
    renderPowderServingOverrides();
    window.addEventListener("townmart:products-updated", renderPowderServingOverrides);
    async function savePreferences() {
      preferences.compactCards = compact.checked;
      preferences.lowStockThreshold = Math.max(
        0,
        Math.floor(Number(threshold.value) || 0),
      );
      if (powderAmtInput) {
        const amt = Number(powderAmtInput.value);
        preferences.powderCheckoutAmount = Number.isFinite(amt) && amt > 0 ? Math.round(amt * 1000) / 1000 : 5;
      }
      if (powderUnitInput) {
        preferences.powderCheckoutUnit = powderUnitInput.value || "g";
      }
      write(keys.preferences, preferences);
      if (typeof window.saveBusinessPreferencesToFirestore === "function") {
        try {
          await window.saveBusinessPreferencesToFirestore(activeBusinessId(), {
            compactCards: preferences.compactCards,
            lowStockThreshold: preferences.lowStockThreshold,
            powderCheckoutAmount: preferences.powderCheckoutAmount,
            powderCheckoutUnit: preferences.powderCheckoutUnit,
          });
        } catch (err) { /* fallback already stored locally */ }
      }
    }
    compact.addEventListener("change", savePreferences);
    threshold.addEventListener("change", savePreferences);
    powderAmtInput?.addEventListener("change", savePreferences);
    powderUnitInput?.addEventListener("change", savePreferences);
    document.getElementById("settingsShowPassword")?.addEventListener("change", function () {
      const type = this.checked ? "text" : "password";
      ["currentPasswordInput", "newPasswordInput", "confirmNewPasswordInput"].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.type = type;
      });
    });

    const changePasswordDialog = document.getElementById("changePasswordDialog");
    document.getElementById("openChangePasswordDialogButton")?.addEventListener("click", function () {
      const formEl = document.getElementById("changePasswordForm");
      formEl?.reset();
      const msgEl = document.getElementById("changePasswordMessage");
      if (msgEl) msgEl.textContent = "";
      changePasswordDialog?.showModal();
    });
    document.getElementById("closeChangePasswordDialog")?.addEventListener("click", function () {
      changePasswordDialog?.close();
    });
    document.getElementById("cancelChangePasswordButton")?.addEventListener("click", function () {
      changePasswordDialog?.close();
    });

    document.getElementById("changePasswordForm")?.addEventListener("submit", async function (event) {
      event.preventDefault();
      const currentInput = document.getElementById("currentPasswordInput");
      const newInput = document.getElementById("newPasswordInput");
      const confirmInput = document.getElementById("confirmNewPasswordInput");
      const msg = document.getElementById("changePasswordMessage");
      const btn = document.getElementById("changePasswordButton");
      if (msg) msg.textContent = "";
      const currentPassword = currentInput ? currentInput.value : "";
      const nextPassword = newInput ? newInput.value : "";
      const confirmPassword = confirmInput ? confirmInput.value : "";
      if (!currentPassword) {
        if (msg) msg.textContent = "Enter your current password.";
        return;
      }
      if (nextPassword.length < 8) {
        if (msg) msg.textContent = "New password must be at least 8 characters.";
        return;
      }
      if (nextPassword !== confirmPassword) {
        if (msg) msg.textContent = "New passwords do not match.";
        return;
      }
      if (nextPassword === currentPassword) {
        if (msg) msg.textContent = "Choose a new password different from your current password.";
        return;
      }
      const ok = await showConfirmModal({
        eyebrow: "SECURITY",
        title: "Change your password?",
        message: "Are you sure you want to update your account password? You will need the new password for future sign-ins.",
        confirmLabel: "Change password",
      });
      if (!ok) return;
      const user = getCurrentUser();
      if (!user) return;
      if (btn) btn.disabled = true;
      try {
        if (typeof window.changeOwnAccountPassword === "function" && window.townMartD1Ready) {
          await window.changeOwnAccountPassword(currentPassword, nextPassword);
        } else if (user.uid && typeof window.resetAuthAccountPassword === "function" && window.townMartD1Ready) {
          await window.resetAuthAccountPassword(user.uid, nextPassword);
        }
        const localRecord = getState().users.find(function (u) {
          return u.id === user.id || (user.uid && u.uid === user.uid);
        });
        if (localRecord) {
          localRecord.passwordHash = nextPassword;
          persistState();
        }
        appendAction("PASSWORD_CHANGED", "Account password updated", user);
        this.reset();
        if (msg) msg.textContent = "Password changed successfully.";
        notify("Password changed successfully.");
        window.setTimeout(function () { changePasswordDialog?.close(); }, 900);
      } catch (error) {
        if (msg) msg.textContent = error.message || "Could not change password.";
        notify(error.message || "Could not change password.");
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    document.getElementById("downloadBackupButton")?.addEventListener("click", function () {
      const business = getActiveBusiness();
      const user = getCurrentUser();
      const items = business.items || [];
      const sales = business.sales || [];
      const history = business.history || [];
      const requests = business.requests || [];

      function escXml(value) {
        return String(value ?? "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&apos;");
      }
      function buildSheet(sheetName, headers, rows) {
        const headRow = "<Row>" + headers.map(function (h) {
          return '<Cell ss:StyleID="Header"><Data ss:Type="String">' + escXml(h) + "</Data></Cell>";
        }).join("") + "</Row>";
        const dataRows = rows.map(function (row) {
          return "<Row>" + row.map(function (cell) {
            const isNum = typeof cell === "number" && Number.isFinite(cell);
            return '<Cell><Data ss:Type="' + (isNum ? "Number" : "String") + '">' + escXml(cell) + "</Data></Cell>";
          }).join("") + "</Row>";
        }).join("");
        return '<Worksheet ss:Name="' + escXml(sheetName) + '"><Table>' + headRow + dataRows + "</Table></Worksheet>";
      }

      const productRows = items.map(function (item, idx) {
        const displayQty = checkoutAvailableQuantity(item);
        const totalQty = Number(item.quantity || 0);
        const invQty = Math.max(0, totalQty - displayQty);
        const pricePhp = Number.isInteger(item.priceCents) ? item.priceCents / 100 : Number(item.price || 0);
        const batches = currentStockBatches(item).filter(function (b) { return Number(b.quantity || 0) > 0 && b.expiryDate; });
        const earliestExpiry = batches.length ? batches.map(function (b) { return b.expiryDate; }).sort()[0] : "None";
        return [
          item.code || "TM-" + String(idx + 1).padStart(3, "0"),
          item.name || "",
          item.category || "Other",
          item.subCategory || "",
          Number(pricePhp.toFixed(2)),
          totalQty,
          displayQty,
          invQty,
          Number(item.lowStockThreshold ?? 5),
          earliestExpiry,
        ];
      });

      const saleRows = sales.map(function (sale) {
        const totalPhp = Number.isInteger(sale.totalCents)
          ? sale.totalCents / 100
          : Number(sale.total || sale.amount || 0);
        const itemSummary = (sale.items || []).map(function (line) {
          return (line.nameSnapshot || line.name || "Product") + " x" + Number(line.qty || line.quantity || 1);
        }).join(", ");
        return [
          sale.id || "",
          sale.timestamp ? formatDateManila(sale.timestamp) : "",
          sale.userName || "",
          sale.role || "",
          itemSummary,
          Number(totalPhp.toFixed(2)),
        ];
      });

      const historyRows = history.map(function (entry) {
        return [
          entry.timestamp ? formatDateManila(entry.timestamp) : "",
          entry.userName || "",
          entry.role || "",
          entry.action || "",
          entry.details || "",
        ];
      });

      const requestRows = requests.map(function (req) {
        return [
          req.date ? formatDateManila(req.date) : "",
          req.name || req.userName || "",
          req.type || "",
          req.product || "",
          req.status || "pending",
        ];
      });

      const workbook =
        '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<?mso-application progid="Excel.Sheet"?>\n' +
        '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" ' +
        'xmlns:o="urn:schemas-microsoft-com:office:office" ' +
        'xmlns:x="urn:schemas-microsoft-com:office:excel" ' +
        'xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">\n' +
        '<Styles><Style ss:ID="Header"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#E77C1F" ss:Pattern="Solid"/></Style></Styles>\n' +
        buildSheet("Products", ["Code", "Product Name", "Category", "Sub-Category", "Price (PHP)", "Total Stock", "On Display", "In Inventory", "Low Stock Level", "Earliest Expiry"], productRows) + "\n" +
        buildSheet("Sales", ["Sale ID", "Date", "Cashier", "Role", "Items Sold", "Total (PHP)"], saleRows) + "\n" +
        buildSheet("Activity History", ["Date", "User", "Role", "Action", "Details"], historyRows) + "\n" +
        buildSheet("Requests", ["Date", "Staff", "Type", "Details", "Status"], requestRows) + "\n" +
        "</Workbook>";

      const blob = new Blob([workbook], { type: "application/vnd.ms-excel;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const slug = (business.name || "store").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "store";
      link.href = url;
      link.download = slug + "-backup-" + localDateString() + ".xls";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      appendAction("BACKUP_DOWNLOADED", "Store data Excel backup downloaded", user);
      notify("Excel backup downloaded for " + business.name + ".");
    });

    function renderPanelHistory() {
      if (!panelHistoryPage || panelHistoryPage < 1) panelHistoryPage = 1;
      const list = document.getElementById("panelHistoryList");
      if (!list) return;
      const empty = document.getElementById("panelEmptyHistory");
      const from = document.getElementById("panelHistoryDateFrom");
      const to = document.getElementById("panelHistoryDateTo");
      const actionFilter = document.getElementById("panelHistoryTypeSelect");
      const userFilter = document.getElementById("panelHistoryUserFilter");
      const search = document.getElementById("panelHistorySearchInput");
      const more = document.getElementById("panelHistoryLoadMore");
      const dayInManila = function (value) {
        return new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Manila",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date(value));
      };
      const history = read(keys.history, []);
      const sales = read(keys.sales, []);
      const checkoutRows = sales.map(function (sale) {
        const entry = history.find(function (item) { return item.saleId === sale.id; });
        return entry || {
          id: "sale-" + sale.id,
          saleId: sale.id,
          businessId: sale.businessId,
          userName: sale.userName,
          role: sale.role,
          action: "CHECKOUT",
          timestamp: sale.timestamp,
          details: (sale.items || []).map(function (item) {
            return (item.nameSnapshot || item.name || "Product") + " × " + item.qty;
          }).join(", ") + " · " + moneyCents(sale.totalCents || Math.round(Number(sale.total || 0) * 100)),
        };
      });
      const all = history.concat(checkoutRows.filter(function (saleRow) {
        return !history.some(function (entry) {
          return entry.saleId === saleRow.saleId ||
            (entry.action === "CHECKOUT" && entry.timestamp === saleRow.timestamp);
        });
      }))
        .filter(function (entry) { return !entry.businessId || entry.businessId === activeBusinessId(); })
        .sort(function (a, b) { return new Date(b.timestamp || b.date) - new Date(a.timestamp || a.date); });

      const actions = Array.from(new Set(all.map(function (entry) {
        return entry.action || (entry.type === "added" ? "STOCK_ADDED" : "PRODUCT_DELETED");
      }))).sort();
      const prevAction = actionFilter.value;
      actionFilter.replaceChildren();
      const allActOpt = document.createElement("option");
      allActOpt.value = "";
      allActOpt.textContent = "All actions";
      actionFilter.appendChild(allActOpt);
      actions.forEach(function (act) {
        const opt = document.createElement("option");
        opt.value = act;
        opt.textContent = act.replaceAll("_", " ");
        actionFilter.appendChild(opt);
      });
      actionFilter.value = actions.includes(prevAction) ? prevAction : "";

      const users = Array.from(new Set(all.map(function (entry) {
        return entry.userName || entry.actor || "Admin";
      }))).sort();
      const prevUser = userFilter.value;
      userFilter.replaceChildren();
      const allUserOpt = document.createElement("option");
      allUserOpt.value = "";
      allUserOpt.textContent = "All users";
      userFilter.appendChild(allUserOpt);
      users.forEach(function (u) {
        const opt = document.createElement("option");
        opt.value = u;
        opt.textContent = u;
        userFilter.appendChild(opt);
      });
      userFilter.value = users.includes(prevUser) ? prevUser : "";

      const query = (search.value || "").trim().toLowerCase();
      const filtered = all.filter(function (entry) {
        const ts = entry.timestamp || entry.date;
        const date = ts && Number.isFinite(new Date(ts).getTime()) ? dayInManila(ts) : "";
        const act = entry.action || (entry.type === "added" ? "STOCK_ADDED" : "PRODUCT_DELETED");
        const u = entry.userName || entry.actor || "Admin";
        const details = entry.details || entry.name || "Inventory updated";
        return (!from.value || date >= from.value) &&
          (!to.value || date <= to.value) &&
          (!actionFilter.value || act === actionFilter.value) &&
          (!userFilter.value || u === userFilter.value) &&
          (!query || (act + " " + u + " " + details).toLowerCase().includes(query));
      });
      const deduped = [];
      filtered.forEach(function (entry) {
        const ts = new Date(entry.timestamp || entry.date || 0).getTime();
        const sig = (entry.action || "") + "|" + (entry.userName || entry.actor || "") + "|" + (entry.details || entry.name || "");
        const isDup = deduped.some(function (prev) {
          const prevSig = (prev.action || "") + "|" + (prev.userName || prev.actor || "") + "|" + (prev.details || prev.name || "");
          if (prevSig !== sig) return false;
          const prevTs = new Date(prev.timestamp || prev.date || 0).getTime();
          return Number.isFinite(ts) && Number.isFinite(prevTs) && Math.abs(ts - prevTs) <= 10000;
        });
        if (!isDup) deduped.push(entry);
      });
      panelHistoryFiltered = deduped;
      const PANEL_HISTORY_PAGE_SIZE = 10;
      const totalPages = Math.max(1, Math.ceil(deduped.length / PANEL_HISTORY_PAGE_SIZE));
      if (panelHistoryPage > totalPages) panelHistoryPage = totalPages;
      const visible = deduped.slice((panelHistoryPage - 1) * PANEL_HISTORY_PAGE_SIZE, panelHistoryPage * PANEL_HISTORY_PAGE_SIZE);
      list.replaceChildren();
      visible.forEach(function (entry) {
        const isDefect = /\bdefect(?:ive)?\b/i.test(
          (entry.details || "") + " " + (entry.action || "") + " " + (entry.name || ""),
        );
        const row = document.createElement("article");
        row.className = "history-row" + (isDefect ? " is-defect" : "");
        const badge = document.createElement("span");
        badge.className = "history-product-badge" + (isDefect ? " is-defect" : "");
        badge.textContent = isDefect ? "⚠" : entry.action === "CHECKOUT" ? "₱" : entry.action === "STOCK_ADDED" || entry.type === "added" ? "+" : entry.action === "STOCK_DEDUCTED" ? "−" : "•";
        const detail = document.createElement("div");
        detail.className = "history-product-name";
        const title = document.createElement("strong");
        title.textContent = (entry.action || entry.type || "Activity").replaceAll("_", " ");
        if (isDefect) {
          const pill = document.createElement("span");
          pill.className = "history-defect-pill";
          pill.textContent = "⚠ Defect";
          title.appendChild(pill);
        }
        const subtitle = document.createElement("small");
        subtitle.textContent = (entry.userName || entry.actor || "Admin") + " · " + (entry.details || entry.name || "Inventory updated");
        detail.append(title, subtitle);
        const time = document.createElement("time");
        time.className = "history-date";
        time.textContent = entry.timestamp || entry.date ? formatDateManila(entry.timestamp || entry.date) : "";
        row.append(badge, detail, time);
        list.appendChild(row);
      });
      if (empty) empty.hidden = visible.length > 0;
      if (more) more.hidden = true;
      const paginationBar = document.getElementById("panelHistoryPagination");
      renderPaginationBar(paginationBar, deduped.length, panelHistoryPage, PANEL_HISTORY_PAGE_SIZE, function (nextPage) {
        panelHistoryPage = nextPage;
        renderPanelHistory();
        list.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }

    ["panelHistorySearchInput", "panelHistoryUserFilter", "panelHistoryTypeSelect", "panelHistoryDateFrom", "panelHistoryDateTo"].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.addEventListener(id === "panelHistorySearchInput" ? "input" : "change", function () {
        panelHistoryPage = 1;
        renderPanelHistory();
      });
    });
    document.getElementById("panelHistoryLoadMore")?.addEventListener("click", function () {
      panelHistoryPage += 1;
      renderPanelHistory();
    });
    document.getElementById("panelHistoryDownloadButton")?.addEventListener("click", function () {
      const rows = [["Date", "Action", "User", "Details"]].concat(
        panelHistoryFiltered.map(function (entry) {
          return [
            entry.timestamp || entry.date ? formatDateManila(entry.timestamp || entry.date) : "",
            (entry.action || entry.type || "Activity").replaceAll("_", " "),
            entry.userName || entry.actor || "Admin",
            entry.details || entry.name || "",
          ];
        }),
      );
      const csv = rows.map(function (cols) {
        return cols.map(function (val) { return '"' + String(val || "").replaceAll('"', '""') + '"'; }).join(",");
      }).join("\r\n");
      const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = (getActiveBusiness().name || "store").toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-history-" + localDateString() + ".csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      notify("History exported.");
    });

    document.querySelectorAll("[data-clear-business-data]").forEach(function (button) {
      button.addEventListener("click", async function () {
        const kind = button.dataset.clearBusinessData;
        const business = getActiveBusiness();
        const labels = { products: "product and stock movement", history: "history", reports: "sales and report", requests: "request", all: "all product, stock, history, sales, and request" };
        const label = labels[kind];
        if (!label) return;
        const password = await showPasswordConfirmModal({
          eyebrow: kind === "all" ? "RESET BUSINESS DATA" : "CLEAR DATA",
          title: (kind === "all" ? "Reset all data for " : "Clear " + label + " data for ") + business.name + "?",
          message: "This action permanently removes the selected records for " + business.name + " and cannot be undone. Enter your owner password to confirm.",
          confirmLabel: kind === "all" ? "Reset data" : "Clear data",
          danger: true,
        });
        if (!password) return;
        button.disabled = true;
        try {
          if (window.auth?.currentUser && typeof window.clearBusinessDataFromFirestore === "function") {
            await window.clearBusinessDataFromFirestore(business.id, kind, password);
          }
          if (kind === "products" || kind === "all") { business.items = []; business.stockMovements = []; business.categories = []; }
          if (kind === "history" || kind === "all") business.history = [];
          if (kind === "reports" || kind === "all") business.sales = [];
          if (kind === "requests" || kind === "all") business.requests = [];
          persistState();
          if (kind === "products" || kind === "all") window.dispatchEvent(new Event("townmart:products-updated"));
          if (kind === "requests" || kind === "all") remoteRequests = null;
          window.dispatchEvent(new Event("townmart:business-data-updated"));
          if (kind === "requests" || kind === "all") document.getElementById("requestSearchInput")?.dispatchEvent(new Event("input"));
          notify(kind === "all" ? "Business data reset." : "Business " + label + " data cleared.");
        } catch (error) {
          notify(error.message || "Could not clear the shared business data.");
        } finally { button.disabled = false; }
      });
    });
    refreshProfileForm();
    updateSharedProfile();
    renderAccounts();
    loadBusinessStaffAccounts();
    renderBusinessList();
    updateBusinessControls();
    document
      .getElementById("requestSearchInput")
      .dispatchEvent(new Event("input"));
    renderBusinessOwners();
    showView(location.hash.slice(1) || (canManageWorkspace ? "reportsView" : "settingsView"), false);
  }

  function initStaffRequestNotifications(user) {
    if (!user || ["Admin", "Owner"].includes(user.role)) return;
    const seenKey = "townMartStaffReqSeen_" + (user.uid || user.id || user.username);
    function loadSeen() {
      try { return JSON.parse(localStorage.getItem(seenKey) || "{}"); } catch { return {}; }
    }
    function saveSeen(map) {
      try { localStorage.setItem(seenKey, JSON.stringify(map)); } catch { /* ignore */ }
    }
    function isOwnRequest(req) {
      const uid = String(user.uid || user.id || "");
      const uname = String(user.name || user.username || "").toLowerCase();
      return (uid && String(req.userId || "") === uid) ||
        (uname && String(req.name || req.userName || "").toLowerCase() === uname);
    }
    function renderStaffRequests(allRequests) {
      const own = (allRequests || []).filter(isOwnRequest).sort(function (a, b) {
        return new Date(b.date || b.createdAt || 0) - new Date(a.date || a.createdAt || 0);
      });
      const seen = loadSeen();
      const newlyResolved = [];
      own.forEach(function (req) {
        const status = String(req.status || "pending").toLowerCase();
        const prev = seen[req.id];
        if ((status === "checked" || status === "approved" || status === "denied") && prev !== status) {
          newlyResolved.push(req);
        }
        seen[req.id] = status;
      });
      saveSeen(seen);

      const banner = document.getElementById("staffRequestNotificationBanner");
      if (newlyResolved.length) {
        const latest = newlyResolved[0];
        const msg = "Report CHECKED: " + (latest.type || "Staff report") + " — " + (latest.product || "");
        notify(msg);
        if (banner) {
          banner.textContent = msg;
          banner.className = "staff-request-notification-banner is-checked";
          banner.hidden = false;
        }
      }

      const listEl = document.getElementById("staffMyRequestsList");
      const emptyEl = document.getElementById("staffMyRequestsEmpty");
      if (listEl) {
        listEl.replaceChildren();
        if (emptyEl) emptyEl.hidden = own.length > 0;
        own.slice(0, 20).forEach(function (req) {
          const row = document.createElement("article");
          row.className = "staff-my-request-row";
          const copy = document.createElement("div");
          const title = document.createElement("strong");
          title.textContent = req.type || "Staff report";
          const detail = document.createElement("p");
          detail.textContent = req.product || "";
          const when = document.createElement("small");
          when.textContent = req.date && Number.isFinite(new Date(req.date).getTime())
            ? new Date(req.date).toLocaleString()
            : "Just now";
          copy.append(title, detail, when);
          const badge = document.createElement("span");
          const statusVal = String(req.status || "pending").toLowerCase();
          const isResolved = statusVal !== "pending";
          badge.className = "request-status-badge status-" + (isResolved ? "checked" : "pending");
          badge.textContent = isResolved ? "Checked" : "Pending";
          row.append(copy, badge);
          listEl.appendChild(row);
        });
      }
    }

    renderStaffRequests(read("townMartRequests", []));
    if (typeof window.subscribeRequestsFromFirestore === "function") {
      window.subscribeRequestsFromFirestore(
        activeBusinessId(),
        function (requests) {
          const business = getState().businesses[activeBusinessId()];
          if (business) { business.requests = requests; persistState(); }
          renderStaffRequests(requests);
        },
        function () {},
      );
    }
  }

  function initStaffSettings() {
    if (document.body.dataset.page !== "staff-settings") return;
    const user = getCurrentUser();
    if (!user) return;
    const nameInput = document.getElementById("staffDisplayNameInput");
    const emailInput = document.getElementById("staffEmailInput");
    const photoInput = document.getElementById("staffProfilePictureInput");
    const preview = document.getElementById("staffProfilePicturePreview");
    const saveBtn = document.getElementById("saveStaffSettingsButton");
    const msg = document.getElementById("staffProfileSaveMessage");
    let nextPhoto = user.photo || "";

    function renderPreview() {
      if (!preview) return;
      preview.replaceChildren();
      if (nextPhoto) {
        const img = document.createElement("img");
        img.src = nextPhoto;
        img.alt = user.name || "Staff";
        preview.appendChild(img);
      } else {
        preview.textContent = (user.name || user.username || "S").trim().charAt(0).toUpperCase() || "S";
      }
    }

    if (nameInput) nameInput.value = user.name || user.username || "";
    if (emailInput) emailInput.value = user.email || "";
    renderPreview();

    photoInput?.addEventListener("change", function () {
      const file = photoInput.files && photoInput.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        compressImage(String(reader.result || ""), 400, 0.72).then(function (dataUrl) {
          nextPhoto = dataUrl;
          renderPreview();
        }).catch(function () { notify("Could not process that image."); });
      };
      reader.readAsDataURL(file);
    });

    saveBtn?.addEventListener("click", async function () {
      const nextName = (nameInput?.value || "").trim();
      if (!nextName) {
        if (msg) msg.textContent = "Enter a display name.";
        return;
      }
      saveBtn.disabled = true;
      try {
        if (typeof window.updateAuthAccountProfile === "function" && window.townMartD1Ready) {
          await window.updateAuthAccountProfile(user.uid || user.id, { name: nextName, photo: nextPhoto });
        }
        user.name = nextName;
        user.photo = nextPhoto;
        persistState();
        updateSharedProfile();
        if (msg) msg.textContent = "Profile updated.";
        notify("Staff profile updated.");
      } catch (error) {
        if (msg) msg.textContent = error.message || "Could not save profile.";
        notify(error.message || "Could not save profile.");
      } finally {
        saveBtn.disabled = false;
      }
    });
  }

  function initQuickQuantityButtons() {
    const targetIds = [
      "inventoryAddStockQuantity",
      "moveToProductsQuantity",
      "productQuantityInput",
      "stockQuantityInput",
      "moveToInventoryQuantity",
      "staffStockMovementQuantity",
    ];
    targetIds.forEach(function (id) {
      const input = document.getElementById(id);
      if (!input || input.dataset.quickQtyBound === "1") return;
      input.dataset.quickQtyBound = "1";
      const bar = document.createElement("div");
      bar.className = "qty-quick-bar";
      bar.setAttribute("role", "group");
      bar.setAttribute("aria-label", "Quick quantity buttons");
      [-5, -1, 1, 5, 10].forEach(function (delta) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "qty-quick-btn" + (delta < 0 ? " is-deduct" : "");
        btn.textContent = (delta > 0 ? "+" : "") + delta;
        btn.addEventListener("click", function () {
          const minAttr = input.getAttribute("min");
          const maxAttr = input.getAttribute("max");
          const minVal = minAttr !== null && minAttr !== "" && Number.isFinite(Number(minAttr)) ? Number(minAttr) : 0;
          const maxVal = maxAttr !== null && maxAttr !== "" && Number.isFinite(Number(maxAttr)) ? Number(maxAttr) : 100000;
          const current = Number(input.value);
          const base = Number.isFinite(current) ? current : minVal;
          const next = Math.min(maxVal, Math.max(minVal, Math.round(base + delta)));
          input.value = String(next);
          input.dispatchEvent(new Event("input", { bubbles: true }));
          input.dispatchEvent(new Event("change", { bubbles: true }));
        });
        bar.appendChild(btn);
      });
      input.insertAdjacentElement("afterend", bar);
    });
  }

  function initStockReportExport() {
    const openBtn = document.getElementById("openStockReportExportButton");
    const dialog = document.getElementById("stockReportExportDialog");
    const form = document.getElementById("stockReportExportForm");
    if (!openBtn || !dialog || !form) return;

    const closeBtn = document.getElementById("closeStockReportExportButton");
    const cancelBtn = document.getElementById("cancelStockReportExportButton");
    const toggleAllBtn = document.getElementById("toggleAllStockExportButton");
    const confirmBtn = document.getElementById("confirmStockReportExportButton");
    const errorEl = document.getElementById("stockReportExportError");

    const optExpired = document.getElementById("exportOptExpired");
    const optNearExpiry = document.getElementById("exportOptNearExpiry");
    const optOutOfStock = document.getElementById("exportOptOutOfStock");
    const optLowStock = document.getElementById("exportOptLowStock");
    const checkboxes = [optExpired, optNearExpiry, optOutOfStock, optLowStock].filter(Boolean);

    const countExpiredEl = document.getElementById("exportCountExpired");
    const countNearExpiryEl = document.getElementById("exportCountNearExpiry");
    const countOutOfStockEl = document.getElementById("exportCountOutOfStock");
    const countLowStockEl = document.getElementById("exportCountLowStock");

    function collectStockReportData() {
      const allProducts = read(keys.inventory, []).filter(function (item) {
        return !item.businessId || item.businessId === activeBusinessId();
      });
      const savedThreshold = Number(read(keys.preferences, {}).lowStockThreshold ?? 5);
      const expired = [];
      const nearExpiry = [];
      const outOfStock = [];
      const lowStock = [];

      allProducts.forEach(function (product, idx) {
        const code = product.code || "TM-" + String(idx + 1).padStart(3, "0");
        const qty = Number(product.quantity || 0);
        const onDisplay = checkoutAvailableQuantity(product);
        const inInventory = Math.max(0, qty - onDisplay);
        const limit = Number(product.lowStockThreshold ?? savedThreshold);
        const pricePhp = Number(
          (
            product.price != null
              ? Number(product.price)
              : Number(product.priceCents || 0) / 100
          ).toFixed(2),
        );

        currentStockBatches(product).forEach(function (batch) {
          const bQty = Number(batch.quantity || 0);
          if (bQty <= 0 || !batch.expiryDate) return;
          const days = daysUntilDate(batch.expiryDate);
          if (!Number.isFinite(days)) return;
          const entry = {
            code: code,
            name: product.name || "Product",
            category: product.category || "Uncategorized",
            subCategory: product.subCategory || "",
            batchQty: bQty,
            expiryDate: batch.expiryDate,
            days: days,
            pricePhp: pricePhp,
          };
          if (days < 0) expired.push(entry);
          else if (days <= 14) nearExpiry.push(entry);
        });

        if (qty < 1) {
          outOfStock.push({
            code: code,
            name: product.name || "Product",
            category: product.category || "Uncategorized",
            subCategory: product.subCategory || "",
            quantity: qty,
            lowStockThreshold: limit,
            suggestedRestock: Math.max(limit * 2, 10),
            pricePhp: pricePhp,
          });
        } else if (qty <= limit) {
          lowStock.push({
            code: code,
            name: product.name || "Product",
            category: product.category || "Uncategorized",
            subCategory: product.subCategory || "",
            quantity: qty,
            onDisplay: onDisplay,
            inInventory: inInventory,
            lowStockThreshold: limit,
            suggestedRestock: Math.max(limit * 2 - qty, 1),
            pricePhp: pricePhp,
          });
        }
      });

      expired.sort(function (a, b) { return a.days - b.days; });
      nearExpiry.sort(function (a, b) { return a.days - b.days; });
      outOfStock.sort(function (a, b) { return a.name.localeCompare(b.name); });
      lowStock.sort(function (a, b) { return a.quantity - b.quantity || a.name.localeCompare(b.name); });

      return { expired: expired, nearExpiry: nearExpiry, outOfStock: outOfStock, lowStock: lowStock };
    }

    function syncExportSelectionState() {
      const checkedCount = checkboxes.filter(function (cb) { return cb.checked; }).length;
      if (toggleAllBtn) {
        toggleAllBtn.textContent = checkedCount === checkboxes.length ? "Unselect all" : "Select all";
      }
      if (confirmBtn) confirmBtn.disabled = checkedCount === 0;
      if (errorEl) errorEl.textContent = checkedCount === 0 ? "Select at least one list to download." : "";
      checkboxes.forEach(function (cb) {
        cb.closest(".export-option-card")?.classList.toggle("is-selected", cb.checked);
      });
    }

    function refreshCounts() {
      const data = collectStockReportData();
      if (countExpiredEl) countExpiredEl.textContent = String(data.expired.length);
      if (countNearExpiryEl) countNearExpiryEl.textContent = String(data.nearExpiry.length);
      if (countOutOfStockEl) countOutOfStockEl.textContent = String(data.outOfStock.length);
      if (countLowStockEl) countLowStockEl.textContent = String(data.lowStock.length);
    }

    function buildStyledSheet(sheetName, bannerTitle, subtitle, columns, rows) {
      return {
        name: sheetName,
        bannerTitle: bannerTitle,
        subtitle: subtitle,
        columns: columns,
        rows: rows,
      };
    }

    openBtn.addEventListener("click", function () {
      refreshCounts();
      syncExportSelectionState();
      dialog.showModal();
    });

    function closeExportDialog() {
      dialog.close();
      if (errorEl) errorEl.textContent = "";
    }
    closeBtn?.addEventListener("click", closeExportDialog);
    cancelBtn?.addEventListener("click", closeExportDialog);
    checkboxes.forEach(function (cb) {
      cb.addEventListener("change", syncExportSelectionState);
    });
    toggleAllBtn?.addEventListener("click", function () {
      const allChecked = checkboxes.every(function (cb) { return cb.checked; });
      checkboxes.forEach(function (cb) { cb.checked = !allChecked; });
      syncExportSelectionState();
    });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const includeExpired = Boolean(optExpired && optExpired.checked);
      const includeNearExpiry = Boolean(optNearExpiry && optNearExpiry.checked);
      const includeOutOfStock = Boolean(optOutOfStock && optOutOfStock.checked);
      const includeLowStock = Boolean(optLowStock && optLowStock.checked);
      if (!includeExpired && !includeNearExpiry && !includeOutOfStock && !includeLowStock) {
        if (errorEl) errorEl.textContent = "Select at least one list to download.";
        return;
      }

      const business = getActiveBusiness();
      const bizName = business?.name || "Town Mart";
      const generatedAt = formatDateManila(new Date().toISOString());
      const subtitle = "Store: " + bizName + "  |  Generated: " + generatedAt;
      const data = collectStockReportData();

      const summaryRows = [];
      const selectedLabels = [];

      if (includeOutOfStock) {
        selectedLabels.push("Out of Stock (" + data.outOfStock.length + ")");
        data.outOfStock.forEach(function (item) {
          summaryRows.push([
            { value: "URGENT - OUT OF STOCK", style: "StatusDanger" },
            item.code,
            item.name,
            item.category,
          ]);
        });
      }
      if (includeExpired) {
        selectedLabels.push("Expired (" + data.expired.length + ")");
        data.expired.forEach(function (item) {
          summaryRows.push([
            { value: "URGENT - EXPIRED", style: "StatusDanger" },
            item.code,
            item.name,
            item.category,
          ]);
        });
      }
      if (includeLowStock) {
        selectedLabels.push("Low on Stock (" + data.lowStock.length + ")");
        data.lowStock.forEach(function (item) {
          summaryRows.push([
            { value: "LOW ON STOCK", style: "StatusWarn" },
            item.code,
            item.name,
            item.category,
          ]);
        });
      }
      if (includeNearExpiry) {
        selectedLabels.push("Near Expiry (" + data.nearExpiry.length + ")");
        data.nearExpiry.forEach(function (item) {
          summaryRows.push([
            { value: "NEAR EXPIRY", style: "StatusWarn" },
            item.code,
            item.name,
            item.category,
          ]);
        });
      }

      const sheets = [];
      sheets.push(
        buildStyledSheet(
          "Restock Summary",
          bizName + " — Restock & Stock Watch Summary",
          subtitle + "  |  Included: " + selectedLabels.join(", "),
          [
            { label: "Priority / Status", width: 165 },
            { label: "Code", width: 85 },
            { label: "Product Name", width: 210 },
            { label: "Category", width: 150 },
          ],
          summaryRows,
        ),
      );

      if (includeOutOfStock) {
        sheets.push(
          buildStyledSheet(
            "Out of Stock",
            bizName + " — Out of Stock Products",
            subtitle + "  |  Total items: " + data.outOfStock.length,
            [
              { label: "Code", width: 85 },
              { label: "Product Name", width: 210 },
              { label: "Category", width: 145 },
              { label: "Sub-Category", width: 135 },
              { label: "Status", width: 130 },
            ],
            data.outOfStock.map(function (item) {
              return [
                item.code,
                item.name,
                item.category,
                item.subCategory || "—",
                { value: "Out of Stock", style: "StatusDanger" },
              ];
            }),
          ),
        );
      }

      if (includeLowStock) {
        sheets.push(
          buildStyledSheet(
            "Low on Stock",
            bizName + " — Low on Stock Products",
            subtitle + "  |  Total items: " + data.lowStock.length,
            [
              { label: "Code", width: 85 },
              { label: "Product Name", width: 210 },
              { label: "Category", width: 145 },
              { label: "Sub-Category", width: 135 },
              { label: "Status", width: 130 },
            ],
            data.lowStock.map(function (item) {
              return [
                item.code,
                item.name,
                item.category,
                item.subCategory || "—",
                { value: "Low Stock", style: "StatusWarn" },
              ];
            }),
          ),
        );
      }

      if (includeExpired) {
        sheets.push(
          buildStyledSheet(
            "Expired Products",
            bizName + " — Expired Products",
            subtitle + "  |  Total expired batches: " + data.expired.length,
            [
              { label: "Code", width: 85 },
              { label: "Product Name", width: 210 },
              { label: "Category", width: 145 },
              { label: "Sub-Category", width: 135 },
              { label: "Status", width: 130 },
            ],
            data.expired.map(function (item) {
              return [
                item.code,
                item.name,
                item.category,
                item.subCategory || "—",
                { value: "Expired", style: "StatusDanger" },
              ];
            }),
          ),
        );
      }

      if (includeNearExpiry) {
        sheets.push(
          buildStyledSheet(
            "Near Expiry",
            bizName + " — Near Expiry Products (Next 14 Days)",
            subtitle + "  |  Total expiring batches: " + data.nearExpiry.length,
            [
              { label: "Code", width: 85 },
              { label: "Product Name", width: 210 },
              { label: "Category", width: 145 },
              { label: "Sub-Category", width: 135 },
              { label: "Status", width: 135 },
            ],
            data.nearExpiry.map(function (item) {
              return [
                item.code,
                item.name,
                item.category,
                item.subCategory || "—",
                {
                  value: item.days === 0 ? "Expires Today" : item.days <= 7 ? "Expiring Soon" : "Near Expiry",
                  style: item.days <= 3 ? "StatusDanger" : "StatusWarn",
                },
              ];
            }),
          ),
        );
      }

      if (typeof window.buildTownMartXlsxBlob !== "function") {
        notify("Excel export helper is still loading. Refresh and try again.");
        return;
      }
      const blob = window.buildTownMartXlsxBlob(sheets);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const slug = bizName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "store";
      link.href = url;
      link.download = slug + "-restock-list-" + localDateString() + ".xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);

      appendAction("STOCK_REPORT_DOWNLOADED", "Downloaded Excel (.xlsx) list: " + selectedLabels.join(", "), getCurrentUser());
      closeExportDialog();
      notify("Restock Excel (.xlsx) downloaded (" + selectedLabels.join(", ") + ").");
    });
  }

  function bootApplication() {
  const pageName = location.pathname.split("/").pop().toLowerCase().replace(/\.html$/, "");
  if (pageName === "owner" || pageName === "zedsleepcreate") {
    initOwner();
    return;
  }
  function syncAuthenticatedAccountState() {
    try {
      const remoteUser = window.auth?.currentUser;
      if (!window.townMartD1Ready || !remoteUser || !remoteUser.uid) return;
      const state = getState();
      const remoteBusinesses = Array.isArray(window.auth.businesses) ? window.auth.businesses : [];
      if (remoteBusinesses.length) {
        const remoteIds = new Set(remoteBusinesses.map(function (b) { return b && b.id; }).filter(Boolean));
        ["townmart", "tagpuan"].forEach(function (mockId) {
          if (!remoteIds.has(mockId) && state.businesses[mockId]) {
            delete state.businesses[mockId];
          }
        });
      }
      remoteBusinesses.forEach(function (remoteBiz) {
        if (!remoteBiz || !remoteBiz.id) return;
        const existingBiz = state.businesses[remoteBiz.id];
        const bizType = normalizeBusinessType(remoteBiz.businessType || remoteBiz.preferences?.businessType);
        if (existingBiz) {
          if (remoteBiz.name) existingBiz.name = remoteBiz.name;
          existingBiz.businessType = bizType;
          if (remoteBiz.accent !== undefined) existingBiz.accent = remoteBiz.accent;
          if (remoteBiz.photo !== undefined) existingBiz.photo = remoteBiz.photo;
          if (remoteBiz.preferences) existingBiz.preferences = { ...remoteBiz.preferences, businessType: bizType };
          if (Array.isArray(remoteBiz.menuProducts)) existingBiz.menuProducts = remoteBiz.menuProducts;
          if (Array.isArray(remoteBiz.categories) && remoteBiz.categories.length) {
            existingBiz.categories = remoteBiz.categories;
          }
        } else {
          state.businesses[remoteBiz.id] = {
            id: remoteBiz.id,
            name: remoteBiz.name || remoteBiz.id,
            businessType: bizType,
            createdAt: remoteBiz.createdAt || new Date().toISOString(),
            accent: remoteBiz.accent || "",
            photo: remoteBiz.photo || "",
            ownerUid: remoteBiz.ownerUid || "",
            categories: remoteBiz.categories || [],
            items: [],
            menuProducts: Array.isArray(remoteBiz.menuProducts) ? remoteBiz.menuProducts : [],
            sales: [],
            stockMovements: [],
            history: [],
            requests: [],
            preferences: { ...(remoteBiz.preferences || { compactCards: false, lowStockThreshold: 5 }), businessType: bizType },
          };
        }
      });
      const session = readSession();
      let localUser = state.users.find(function (entry) {
        return entry.uid === remoteUser.uid;
      });
      if (!localUser && session?.userId) {
        localUser = state.users.find(function (entry) {
          return entry.id === session.userId;
        });
      }
      const syncedBusinessIds = Array.isArray(remoteUser.businessIds)
        ? remoteUser.businessIds.slice()
        : [];
      const syncedFields = {
        uid: remoteUser.uid,
        username: remoteUser.username || localUser?.username || "",
        name: remoteUser.name || localUser?.name || "",
        email: remoteUser.email || localUser?.email || "",
        photo: remoteUser.photo !== undefined ? remoteUser.photo : (localUser?.photo || ""),
        role: remoteUser.role || localUser?.role || "Staff",
        active: remoteUser.active !== false,
        businessIds: syncedBusinessIds,
        ...(remoteUser.permissions ? { permissions: remoteUser.permissions } : (localUser?.permissions ? { permissions: localUser.permissions } : {})),
      };
      if (localUser) {
        Object.assign(localUser, syncedFields);
      } else {
        localUser = Object.assign({ id: remoteUser.uid }, syncedFields);
        state.users.push(localUser);
      }
      if (remoteUser.name) {
        const localProfile = readLocalAccountProfile(localUser);
        if (localProfile.name && localProfile.name !== remoteUser.name) {
          saveLocalAccountProfile(localUser, {
            name: remoteUser.name,
            photo: Object.prototype.hasOwnProperty.call(localProfile, "photo")
              ? localProfile.photo
              : (remoteUser.photo || ""),
          });
        }
      }
      if (session && session.userId !== localUser.id) {
        memorySession = { ...session, userId: localUser.id };
        try { localStorage.setItem(sessionKey, JSON.stringify(memorySession)); } catch (e) {}
      }
      if (
        localUser.role !== "Admin" &&
        syncedBusinessIds.length &&
        !syncedBusinessIds.includes(activeBusinessId())
      ) {
        memoryBusinessId = syncedBusinessIds[0];
        try { localStorage.setItem("inventoryActiveBusiness", memoryBusinessId); } catch (e) {}
      }
      persistState();
    } catch (error) {
      console.warn("Could not sync authenticated account state:", error);
    }
  }

  syncAuthenticatedAccountState();
  const currentUser = protectRoute();
  if (document.body.classList.contains("login-body")) {
    initLogin();
    return;
  }
  if (!currentUser) return;
  if (["", "index"].includes(pageName)) {
    const targetPage = window.TownMartOverhaul?.getLandingPageForUser
      ? window.TownMartOverhaul.getLandingPageForUser(currentUser)
      : (["Admin", "Owner"].includes(currentUser.role) ? "dashboard.html" : "StaffDashboard.html");
    location.replace(targetPage);
    return;
  }
  window.addEventListener("storage", function (event) { if (event.key === stateKey) memoryState = null; });
  addAppChrome(currentUser);
  syncCategorySelectOptions();
  updateSharedProfile();
  syncActiveBusinessProducts();
  initStaffDashboard();
  initStaffRequest();
  initStaffSettings();
  initStaffRequestNotifications(currentUser);
  initInventory();
  initDashboardInsights();
  initStockReportExport();
  initProducts();
  initCheckout();
  initHistory();
  initPanel();
  initQuickQuantityButtons();
  }

  function premountWorkspaceSwitcher() {
    try {
      const headers = document.querySelectorAll(".app-header, .admin-topbar");
      if (!headers.length) return;
      const session = readSession();
      if (!session || !session.userId) return;
      const state = getState();
      const cachedUser = (state.users || []).find(function (entry) {
        return entry.id === session.userId;
      });
      if (!cachedUser) return;
      const isAdminOrOwner = ["Admin", "Owner"].includes(cachedUser.role);
      const checkoutAdminNav = document.getElementById("checkoutAdminNavigation");
      if (checkoutAdminNav) {
        checkoutAdminNav.hidden = !isAdminOrOwner;
        const staffNav = document.getElementById("checkoutStaffNavigation") || checkoutAdminNav.previousElementSibling;
        if (staffNav) staffNav.hidden = isAdminOrOwner;
      }
      const staffRequestLink = document.getElementById("productsStaffRequestNavLink");
      if (staffRequestLink) staffRequestLink.hidden = isAdminOrOwner;
      const staffSettingsLink = document.getElementById("productsStaffSettingsNavLink");
      if (staffSettingsLink) staffSettingsLink.hidden = isAdminOrOwner;
      const teamLink = document.getElementById("teamPanelLink");
      if (teamLink) teamLink.hidden = cachedUser.role !== "Admin";
      syncBusinessBranding();
      const businessIds = cachedUser.businessIds || ["townmart"];
      if (!isAdminOrOwner && businessIds.length <= 1) return;
      headers.forEach(function (header) {
        if (header.querySelector(".app-context-controls")) return;
        const controls = document.createElement("div");
        controls.className = "app-context-controls";
        controls.appendChild(buildWorkspaceSwitcher(cachedUser));
        header.appendChild(controls);
      });
    } catch (error) {
      /* non-fatal pre-mount */
    }
  }
  premountWorkspaceSwitcher();

  const backendExpected = Array.from(document.scripts).some(function (script) {
    return script.type === "module" && script.src.includes("cloudflare-client.js");
  });
  let booted = false;
  const start = function () {
    if (booted) return;
    booted = true;
    Promise.resolve(window.townMartAuthReady).catch(function (error) {
      console.error("Town Mart sign-in initialization failed:", error);
    }).finally(function () {
      initializeAppearance();
      bootApplication();
    });
  };
  if (!backendExpected || window.townMartD1Ready) {
    start();
  } else {
    window.addEventListener("townmart-firebase-ready", start, { once: true });
    window.setTimeout(start, 3000);
  }
})();
