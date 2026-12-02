(function () {
  "use strict";

  /*
   * Production work still required: server-side authentication, hashed passwords,
   * database rules scoped by businessId, transactional server-side stock deduction,
   * and an audit log that clients cannot rewrite.
   */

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
  let memoryState = null;
  let memorySession = null;
  let memoryBusinessId = "townmart";
  let memoryToast = "";
  let memoryOwnerUnlocked = 0;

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
        categories: [
          "Food",
          "Drinks",
          "Grocery",
          "Household",
          "Personal care",
          "Other",
        ].map(function (name) {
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
      users: [window.INVENTORY_MOCK_DATA.admin],
      profile: { ...defaultProfile },
    };
  }

  function getState() {
    if (memoryState) return memoryState;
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
        if (tabFallback?.state) return memoryState;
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
    return memoryState;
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

  function persistState() {
    try {
      localStorage.setItem(stateKey, JSON.stringify(memoryState));
      return true;
    } catch (error) {
      persistTabFallback();
      return true;
    }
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
    const session = readSession();
    if (!session) return null;
    const user = getState().users.find(function (item) {
      return item.id === session.userId && item.active !== false;
    });
    if (!user) return null;
    if (!user.businessIds || !user.businessIds.length)
      user.businessIds = ["townmart"];
    if (!user.businessIds.includes(activeBusinessId())) {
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
    const rules = permissions[role] || [];
    return rules.includes("*") || rules.includes(action);
  }

  // Replace this browser-only data layer with API calls when a backend is available.
  function getItems(businessId) {
    const user = getCurrentUser();
    if (
      !user ||
      !can(user.role, "dashboard.view") ||
      !(user.businessIds || []).includes(businessId)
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
      quantity > 100000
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
    const saved = {
      ...item,
      name: name,
      barcode: barcode,
      catalogListed: item.catalogListed !== false,
      checkoutQuantity: item.catalogListed === false ? 0 : quantity,
      id: makeId(),
      businessId: business.id,
      priceCents: Math.round(price * 100),
      createdAt: new Date().toISOString(),
      lowStockThreshold: 5,
    };
    if (typeof window.saveProductToFirestore === "function") {
      try {
        await window.saveProductToFirestore(business.id, saved);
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
      saved.name + " · " + saved.quantity + " units",
      user,
    );
    persistState();
    return { ok: true, item: saved };
  }

  async function addStock(itemId, quantity) {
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
    let sharedItem = null;
    if (typeof window.changeProductStockInFirestore === "function") {
      try {
        sharedItem = await window.changeProductStockInFirestore(business.id, itemId, quantity);
      } catch (error) {
        return { ok: false, error: error.message || "Stock update failed. Refresh and try again." };
      }
    }
    if (!sharedItem && Number(item.quantity || 0) + quantity > 100000)
      return { ok: false, error: "Stock cannot exceed 100,000 units." };
    item.quantity = sharedItem ? Number(sharedItem.quantity) : Number(item.quantity || 0) + quantity;
    recordStockMovement(item.id, quantity, "IN", user);
    appendAction("STOCK_ADDED", item.name + " · " + quantity + " units", user);
    persistState();
    // Keep legacy local-only mode synced when Firestore is not configured.
    if (!sharedItem && typeof window.saveProductToFirestore === "function") {
      window.saveProductToFirestore(business.id, item).catch(function (err) {
        console.warn("Firestore product sync failed:", err);
      });
    }
    return { ok: true, item: item };
  }

  async function adjustStock(itemId, quantity, direction) {
    const user = getCurrentUser();
    const movement = String(direction || "").toUpperCase();
    if (!user || !can(user.role, "stock.add"))
      return { ok: false, error: "You don't have access to change stock." };
    if ((movement !== "IN" && movement !== "OUT") || !Number.isInteger(quantity) || quantity < 1 || quantity > 100000)
      return { ok: false, error: "Enter a whole quantity from 1 to 100,000." };
    const business = getActiveBusiness();
    const item = (business.items || []).find(function (entry) { return entry.id === itemId; });
    if (!item) return { ok: false, error: "Product could not be found." };
    const delta = movement === "OUT" ? -quantity : quantity;
    let sharedItem = null;
    if (typeof window.changeProductStockInFirestore === "function") {
      try {
        sharedItem = await window.changeProductStockInFirestore(business.id, itemId, delta);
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
    item.checkoutQuantity = sharedItem && sharedItem.checkoutQuantity != null
      ? Number(sharedItem.checkoutQuantity)
      : Math.min(nextQuantity, currentCheckoutQuantity);
    if (item.checkoutQuantity < 1) item.catalogListed = false;
    recordStockMovement(item.id, quantity, movement, user);
    appendAction(movement === "OUT" ? "STOCK_DEDUCTED" : "STOCK_ADDED", item.name + " · " + quantity + " units", user);
    persistState();
    if (!sharedItem && typeof window.saveProductToFirestore === "function") {
      window.saveProductToFirestore(business.id, item).catch(function (err) {
        console.warn("Firestore product sync failed:", err);
      });
    }
    return { ok: true, item: item };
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
    const updated = Object.assign({}, item, updates, {
      name: name,
      barcode: barcode,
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
      updated = { ...item, checkoutQuantity: inProducts + quantity, catalogListed: true };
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
      if (qty > available)
        return {
          ok: false,
          error:
            "Only " +
            available +
            " left of " +
            item.name +
            ".",
        };
      const unitPriceCents = Number.isInteger(item.priceCents)
        ? item.priceCents
        : Math.round(Number(item.price || 0) * 100);
      lines.push({
        item: item,
        qty: qty,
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
    if (typeof window.commitSaleToFirestore === "function") {
      try {
        sharedCommit = await window.commitSaleToFirestore(business.id, cartLines, sale);
      } catch (error) {
        return { ok: false, error: error.message || "Checkout failed. Refresh inventory and try again." };
      }
    }
    business.items = items.map(function (item) {
      const remote = sharedCommit && sharedCommit.products.find(function (entry) { return entry.id === item.id; });
      const line = lines.find(function (entry) { return entry.item.id === item.id; });
      return remote ? { ...item, ...remote } : line ? {
        ...item,
        quantity: Number(item.quantity) - line.qty,
        checkoutQuantity: checkoutAvailableQuantity(item) - line.qty,
        catalogListed: checkoutAvailableQuantity(item) - line.qty > 0,
      } : item;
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

  async function createBusiness(name, accent) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "business.add"))
      return { ok: false, error: "You don't have access to add businesses." };
    const cleanName = String(name || "").trim();
    if (cleanName.length < 2 || cleanName.length > 40)
      return { ok: false, error: "Business names must be 2 to 40 characters." };
    if (
      Object.values(getState().businesses).some(function (business) {
        return business.name.toLowerCase() === cleanName.toLowerCase();
      })
    )
      return { ok: false, error: "That business name is already in use." };
    const id =
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") +
      "-" +
      makeId().slice(0, 6);
    const business = {
      id: id,
      name: cleanName,
      createdAt: new Date().toISOString(),
      accent: accent || "",
      categories: [],
      items: [],
      sales: [],
      stockMovements: [],
      history: [],
      requests: [],
      preferences: { compactCards: false, lowStockThreshold: 5 },
    };
    const admin = getState().users.find(function (entry) {
      return entry.role === "Admin";
    });
    let savedRemotely = false;
    if (typeof window.saveBusinessToFirestore === "function") {
      try {
        savedRemotely = Boolean(await window.saveBusinessToFirestore(business));
      } catch (error) {
        return { ok: false, error: error.message || "Could not sync this business with staff accounts." };
      }
    }
    if (admin && !admin.businessIds.includes(id)) {
      const businessIds = admin.businessIds.concat(id);
      if (savedRemotely && admin.uid && typeof window.saveAuthAccountProfile === "function") {
        try {
          await window.saveAuthAccountProfile({ ...admin, businessIds, uid: admin.uid });
        } catch (error) {
          return { ok: false, error: error.message || "Business was created, but account access could not be synced." };
        }
      }
      admin.businessIds = businessIds;
    }
    getState().businesses[id] = business;
    appendAction("BUSINESS_ADDED", cleanName, user, id);
    persistState();
    return { ok: true, business: business };
  }

  async function renameBusiness(businessId, name) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "business.rename"))
      return {
        ok: false,
        error: "You don't have access to rename businesses.",
      };
    const business = getState().businesses[businessId];
    const cleanName = String(name || "").trim();
    if (!business || cleanName.length < 2 || cleanName.length > 40)
      return { ok: false, error: "Business names must be 2 to 40 characters." };
    if (
      Object.values(getState().businesses).some(function (entry) {
        return (
          entry.id !== businessId &&
          entry.name.toLowerCase() === cleanName.toLowerCase()
        );
      })
    )
      return { ok: false, error: "That business name is already in use." };
    const updated = { ...business, name: cleanName };
    if (typeof window.saveBusinessToFirestore === "function") {
      try {
        await window.saveBusinessToFirestore(updated);
      } catch (error) {
        return { ok: false, error: error.message || "Could not sync the business name to staff accounts." };
      }
    }
    business.name = cleanName;
    appendAction("BUSINESS_RENAMED", cleanName, user, businessId);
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
   * Returns { ok: true } when the account is ready (also when Firebase is
   * not configured, which keeps the app usable as a local-only demo), or
   * { ok: false, error } when Firebase rejected the request.
   */
  async function provisionAuthAccount(profile) {
    if (typeof window.createAuthAccount !== "function") return { ok: true };

    let created;
    try {
      created = await window.createAuthAccount(profile.email, profile.password);
    } catch (error) {
      // If the Auth user already exists (e.g. created before Firestore was
      // set up), try to sign in to recover its UID and create the profile.
      if (
        error &&
        error.code === "auth/email-already-in-use" &&
        typeof window.signInAuthAccount === "function"
      ) {
        try {
          created = await window.signInAuthAccount(profile.email, profile.password);
        } catch (signInError) {
          return { ok: false, error: describeAuthError(error) };
        }
      } else {
        return { ok: false, error: describeAuthError(error) };
      }
    }

    if (typeof window.saveAuthAccountProfile === "function") {
      try {
        await window.saveAuthAccountProfile({ ...profile, uid: created.uid });
      } catch (error) {
        console.warn(
          "Firebase Auth user created, but the account profile could not be saved to Firestore:",
          error
        );
        return {
          ok: false,
          error: "The sign-in account was created, but its shared profile could not be saved. Try creating the account again to finish syncing it.",
        };
      }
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
    // Admin accounts can only be created from the separate owner console.
    if (account.role === "Admin")
      return {
        ok: false,
        error: "Admin accounts must be created from the owner console.",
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
    if (
      !account.businessIds.length ||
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
      name: account.name.trim(),
      id: makeId(),
      role: account.role === "Manager" ? "Manager" : "Staff",
      active: true,
    };
    const provisioned = await provisionAuthAccount(saved);
    if (!provisioned.ok) return { ok: false, error: provisioned.error };
    saved.uid = provisioned.uid || "";
    getState().users.push(saved);
    appendAction("ACCOUNT_CREATED", saved.username + " · " + saved.role, user);
    persistState();
    return { ok: true, account: saved };
  }

  async function setAccountActive(accountId, active) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "account.manage"))
      return { ok: false, error: "You don't have access to manage accounts." };
    const account = getState().users.find(function (entry) {
      return entry.id === accountId && entry.role !== "Admin";
    });
    if (!account) return { ok: false, error: "Account could not be found." };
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

  function resetStaffPassword(accountId, password) {
    const user = getCurrentUser();
    if (!user || !can(user.role, "account.manage"))
      return { ok: false, error: "You don't have access to reset passwords." };
    if (String(password || "").length < 8)
      return { ok: false, error: "Password must be at least 8 characters." };
    const account = getState().users.find(function (entry) {
      return entry.id === accountId && entry.role !== "Admin";
    });
    if (!account) return { ok: false, error: "Account could not be found." };
    account.password = password;
    appendAction("PASSWORD_RESET", account.username, user);
    persistState();
    return { ok: true };
  }

  /*
   * Owner console: a separate, unlinked area for creating and maintaining
   * Admin accounts. Access is gated by a code in owner-config.js.
   *
   * This is a UI separation only. The code and the stored data live in the
   * browser, so it is not a real security boundary. A production build must
   * create admins through a server/owner-only credential.
   */
  function ownerUnlocked() {
    const config = window.INVENTORY_OWNER_CONFIG || {};
    const minutes = Number(config.unlockMinutes) || 30;
    const maxAge = minutes * 60 * 1000;
    try {
      const value = Number(sessionStorage.getItem(ownerUnlockKey) || 0);
      return value > 0 && Date.now() - value < maxAge;
    } catch (error) {
      return memoryOwnerUnlocked > 0 && Date.now() - memoryOwnerUnlocked < maxAge;
    }
  }

  function markOwnerUnlocked() {
    memoryOwnerUnlocked = Date.now();
    try {
      sessionStorage.setItem(ownerUnlockKey, String(memoryOwnerUnlocked));
    } catch (error) {
      /* memory fallback keeps the console usable in this tab */
    }
  }

  function lockOwnerConsole() {
    memoryOwnerUnlocked = 0;
    try {
      sessionStorage.removeItem(ownerUnlockKey);
    } catch (error) {
      /* already cleared in memory */
    }
  }

  function ownerActor() {
    return { id: "owner", name: "Owner", role: "Owner" };
  }

  function findAdminAccount(accountId) {
    return getState().users.find(function (entry) {
      return entry.id === accountId && entry.role === "Admin";
    });
  }

  async function createAdminAccount(account) {
    if (!ownerUnlocked())
      return { ok: false, error: "The owner console is locked." };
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
    const businessIds = Array.from(new Set(account.businessIds || [])).filter(
      function (id) {
        return Boolean(state.businesses[id]);
      }
    );
    if (!businessIds.length)
      return { ok: false, error: "Assign this admin to at least one business." };
    const saved = {
      ...account,
      username: username,
      name: name,
      email: email,
      businessIds: businessIds,
      id: makeId(),
      role: "Admin",
      active: true,
    };
    const provisioned = await provisionAuthAccount(saved);
    if (!provisioned.ok) return { ok: false, error: provisioned.error };
    saved.uid = provisioned.uid || "";
    getState().users.push(saved);
    appendAction(
      "ADMIN_CREATED",
      saved.username + " · Admin",
      ownerActor(),
      businessIds[0]
    );
    persistState();
    return { ok: true, account: saved };
  }

  async function ownerSetAdminActive(accountId, active) {
    if (!ownerUnlocked())
      return { ok: false, error: "The owner console is locked." };
    const account = findAdminAccount(accountId);
    if (!account) return { ok: false, error: "Admin account not found." };
    if (!active) {
      const activeAdmins = getState().users.filter(function (entry) {
        return entry.role === "Admin" && entry.active !== false;
      });
      if (activeAdmins.length <= 1)
        return {
          ok: false,
          error: "At least one active admin account is required.",
        };
    }
    if (account.uid && typeof window.updateAuthAccountProfile === "function") {
      try {
        await window.updateAuthAccountProfile(account.uid, { active: Boolean(active) });
      } catch (error) {
        return { ok: false, error: error.message || "Could not sync the admin status." };
      }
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
      return { ok: false, error: "The owner console is locked." };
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

  function resetDemoData() {
    const user = getCurrentUser();
    if (!user || !can(user.role, "demo.reset"))
      return { ok: false, error: "You don't have access to reset demo data." };
    memoryState = seedData();
    memoryBusinessId = "townmart";
    try {
      localStorage.setItem("inventoryActiveBusiness", "townmart");
    } catch (error) {
      /* in-memory selection */
    }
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
      (!user || !(user.businessIds || []).includes(business.id))
    )
      return fallback;
    if (key === keys.accounts && (!user || !can(user.role, "account.manage")))
      return fallback;
    if (key === keys.inventory) return business.items || fallback;
    if (key === keys.history) return business.history || fallback;
    if (key === keys.sales) return business.sales || fallback;
    if (key === keys.preferences) return business.preferences || fallback;
    if (key === keys.accounts)
      return state.users.filter(function (user) {
        return user.role !== "Admin";
      });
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
      (!user || !(user.businessIds || []).includes(business.id))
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
      // Preserve Admin accounts created by the owner console.
      const admins = state.users.filter(function (entry) {
        return entry.role === "Admin";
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

  function appendAction(action, details, user, businessId) {
    const actor = user || getCurrentUser() || window.INVENTORY_MOCK_DATA.admin;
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
    if (typeof window.saveHistoryToFirestore === "function") {
      window.saveHistoryToFirestore(business.id, entry).catch(function (error) {
        console.warn("Could not sync the activity entry across accounts:", error);
      });
    }
    return entry.id;
  }

  function initOwner() {
    const gate = document.getElementById("ownerGate");
    const consoleSection = document.getElementById("ownerConsole");
    if (!gate || !consoleSection) return;
    const config = window.INVENTORY_OWNER_CONFIG || {};
    const unlockForm = document.getElementById("ownerUnlockForm");
    const codeInput = document.getElementById("ownerAccessCode");
    const gateError = document.getElementById("ownerGateError");
    const unlockButton = document.getElementById("ownerUnlockButton");
    const adminForm = document.getElementById("ownerAdminForm");
    const adminError = document.getElementById("ownerAdminError");
    const saveButton = document.getElementById("ownerSaveAdminButton");
    const adminList = document.getElementById("ownerAdminList");
    const adminEmpty = document.getElementById("ownerAdminEmpty");
    const businessOptions = document.getElementById("ownerBusinessOptions");
    const success = document.getElementById("ownerSuccessMessage");
    let failedAttempts = 0;
    let lockedUntil = 0;

    function showGateError(message) {
      gateError.textContent = message;
      gateError.hidden = !message;
    }

    function setUnlocked(unlocked) {
      gate.hidden = unlocked;
      consoleSection.hidden = !unlocked;
      if (unlocked) {
        renderOwnerBusinessOptions();
        renderOwnerAdmins();
      }
    }

    function renderOwnerBusinessOptions() {
      businessOptions.replaceChildren();
      Object.values(getState().businesses).forEach(function (business) {
        const label = document.createElement("label");
        label.className = "business-check-option";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.name = "ownerAssignedBusiness";
        checkbox.value = business.id;
        checkbox.checked = true;
        const text = document.createElement("span");
        text.textContent = business.name;
        label.append(checkbox, text);
        businessOptions.appendChild(label);
      });
    }

    function renderOwnerAdmins() {
      const admins = getState().users.filter(function (entry) {
        return entry.role === "Admin";
      });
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
        resetButton.textContent = "Reset password";
        resetButton.addEventListener("click", function () {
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

    function showSuccess(message) {
      success.textContent = message;
      success.hidden = !message;
    }

    if (!config.accessCode) {
      unlockButton.disabled = true;
      codeInput.disabled = true;
      showGateError(
        "Owner console is not configured. Add an accessCode to owner-config.js."
      );
    }

    unlockForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!config.accessCode) return;
      if (Date.now() < lockedUntil) {
        const seconds = Math.ceil((lockedUntil - Date.now()) / 1000);
        showGateError(
          "Too many attempts. Try again in " + seconds + " second(s)."
        );
        return;
      }
      if (codeInput.value.trim() === String(config.accessCode)) {
        failedAttempts = 0;
        showGateError("");
        markOwnerUnlocked();
        codeInput.value = "";
        setUnlocked(true);
        return;
      }
      failedAttempts++;
      codeInput.value = "";
      if (failedAttempts >= 5) {
        failedAttempts = 0;
        lockedUntil = Date.now() + 60000;
        showGateError("Too many attempts. Locked for 60 seconds.");
      } else {
        showGateError("Incorrect owner access code.");
      }
      codeInput.focus();
    });

    document
      .getElementById("ownerLockButton")
      .addEventListener("click", function () {
        lockOwnerConsole();
        showSuccess("");
        adminError.hidden = true;
        setUnlocked(false);
        showGateError("");
        codeInput.focus();
      });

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
      const businesses = Array.from(
        document.querySelectorAll(
          "input[name='ownerAssignedBusiness']:checked"
        )
      ).map(function (input) {
        return input.value;
      });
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
        businessIds: businesses,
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
      renderOwnerBusinessOptions();
      renderOwnerAdmins();
      showSuccess("Admin account created: @" + result.account.username);
    });

    setUnlocked(ownerUnlocked());
  }

  function initLogin() {
    const form = document.getElementById("loginForm");
    if (!form) return;
    const username = document.getElementById("loginEmail");
    const password = document.getElementById("loginPassword");
    const show = document.getElementById("loginShowPassword");
    const error = document.getElementById("loginError");
    const submit = document.getElementById("loginSubmitButton");
    const submitLabel = document.getElementById("loginSubmitLabel");
    const adminMode = document.getElementById("adminLoginModeButton");
    const staffMode = document.getElementById("staffLoginModeButton");
    let loginRole = "Admin";
    function setLoginRole(role) {
      loginRole = role;
      const isStaff = role === "Staff";
      adminMode.classList.toggle("active", !isStaff);
      staffMode.classList.toggle("active", isStaff);
      adminMode.setAttribute("aria-pressed", String(!isStaff));
      staffMode.setAttribute("aria-pressed", String(isStaff));
      document.getElementById("loginHeading").textContent = isStaff
        ? "Staff sign in"
        : "Welcome back!";
      document.querySelector(".login-intro").textContent = isStaff
        ? "Sign in with the staff username and password assigned by your administrator."
        : "Sign in to manage your store inventory.";
      submitLabel.textContent = isStaff ? "STAFF LOGIN" : "ADMIN LOGIN";
      error.hidden = true;
    }
    adminMode.addEventListener("click", function () {
      setLoginRole("Admin");
    });
    staffMode.addEventListener("click", function () {
      setLoginRole("Staff");
    });
    show.addEventListener("change", function () {
      password.type = show.checked ? "text" : "password";
    });
    const sessionUser = getCurrentUser();
    if (sessionUser) {
      location.replace(
        sessionUser.role === "Admin" ? "dashboard.html" : "StaffDashboard.html",
      );
      return;
    }
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      submitLabel.textContent = "SIGNING IN...";
      error.hidden = true;

      // Firebase Auth path: sign in with the entered email/password.
      if (
        window.auth &&
        typeof window.signInWithEmailAndPassword === "function"
      ) {
        window.signInWithEmailAndPassword(
          window.auth,
          username.value.trim(),
          password.value
        )
          .then(function (firebaseUser) {
            const identifier = String(firebaseUser.email || "").toLowerCase();
            const local = getState().users.find(function (item) {
              return String(item.email || "").toLowerCase() === identifier;
            });
            if (local) {
              openSession(local);
              return;
            }
            // Created on another device: the profile only exists in
            // Firestore, so register it locally before opening the session.
            return loadRemoteAccount(firebaseUser).then(function (remote) {
              openSession(remote);
            });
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
                  ". Check the Firebase Firestore rules and try again."
              );
              return;
            }
            // Firebase rejected the credentials -> fall back to the
            // built-in demo login below.
            legacyLogin();
          });
        return;
      }
      legacyLogin();
    });

    // Pulls the Firestore profile for a Firebase user that this device has
    // never seen. Returns the matched local record, or null when no account
    // exists for that email.
    function loadRemoteAccount(firebaseUser) {
      const email = String(firebaseUser.email || "").toLowerCase();
      if (typeof window.findAuthAccountProfile !== "function")
        return Promise.resolve(null);
      return window
        .findAuthAccountProfile(email)
        .then(async function (profile) {
          if (!profile) return null;
          const state = getState();
          const businessIds =
            Array.isArray(profile.businessIds) && profile.businessIds.length
              ? profile.businessIds
              : ["townmart"];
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
            return String(item.email || "").toLowerCase() === email;
          });
          const remoteProfile = {
            uid: profile.uid || "",
            username: profile.username || String(email || "staff").split("@")[0],
            name: profile.name || "",
            email: profile.email || email,
            password: null,
            role:
              profile.role === "Admin"
                ? "Admin"
                : profile.role === "Manager"
                  ? "Manager"
                  : "Staff",
            active: profile.active !== false,
            businessIds: businessIds,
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
      submitLabel.textContent = loginRole.toUpperCase() + " LOGIN";
      password.value = "";
    }

    // Creates the app session for a validated user and redirects to the
    // dashboard. Shared by the Firebase path and the demo login path.
    function openSession(user) {
      if (!user) {
        showLoginError(
          "This email is registered with Firebase, but no Town Mart account " +
            "exists for it yet. Create the account from the owner console or " +
            "the Accounts panel first."
        );
        return;
      }
      memorySession = { userId: user.id, createdAt: new Date().toISOString() };
      memoryBusinessId = user.businessIds[0] || "townmart";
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
      location.replace(
        user.role === "Admin" ? "dashboard.html" : "StaffDashboard.html"
      );
    }

    function legacyLogin() {
      const identifier = username.value.trim().toLowerCase();
      const user = getState().users.find(function (item) {
        // Accept either the username or the email address, so accounts
        // created with an email can still be opened without Firebase.
        return (
          (item.username || "").toLowerCase() === identifier ||
          String(item.email || "").toLowerCase() === identifier
        );
      });
      if (!user || user.password !== password.value) {
        error.textContent =
          user && user.active === false
            ? "This account is disabled. Contact the admin."
            : "Incorrect username or password";
        error.hidden = false;
        submit.disabled = false;
        submitLabel.textContent = loginRole.toUpperCase() + " LOGIN";
        password.value = "";
        return;
      }
      if (
        (loginRole === "Admin" && user.role !== "Admin") ||
        (loginRole === "Staff" && user.role === "Admin")
      ) {
        error.textContent =
          loginRole === "Staff"
            ? "This account is not a staff account. Choose Admin login instead."
            : "This account is not an admin account. Choose Staff login instead.";
        error.hidden = false;
        submit.disabled = false;
        submitLabel.textContent = loginRole.toUpperCase() + " LOGIN";
        password.value = "";
        return;
      }
      if (user.active === false) {
        error.textContent = "This account is disabled. Contact the admin.";
        error.hidden = false;
        submit.disabled = false;
        submitLabel.textContent = loginRole.toUpperCase() + " LOGIN";
        return;
      }
      openSession(user);
    }
  }

  function protectRoute() {
    const page = location.pathname.split("/").pop().toLowerCase();
    const user = getCurrentUser();
    if (page === "" || page === "index.html") return user;
    if (!user) {
      location.replace("index.html");
      return null;
    }
    const staffOnlyPages = [
      "staffdashboard.html",
      "staffrequest.html",
      "staffsettings.html",
    ];
    const adminOnlyPages = [
      "admin-panel.html",
      "history.html",
      "dashboard.html",
    ];
    if (user.role !== "Admin" && adminOnlyPages.includes(page)) {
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
    if (user.role === "Admin" && staffOnlyPages.includes(page)) {
      location.replace("dashboard.html");
      return null;
    }
    const allowed = user.businessIds || ["townmart"];
    if (!allowed.includes(activeBusinessId())) {
      memoryBusinessId = allowed[0];
      try {
        localStorage.setItem("inventoryActiveBusiness", memoryBusinessId);
      } catch (error) {
        persistTabFallback();
      }
    }
    return user;
  }

  function addAppChrome(user) {
    const checkoutAdminNav = document.getElementById("checkoutAdminNavigation");
    if (checkoutAdminNav) {
      checkoutAdminNav.hidden = user.role !== "Admin";
      const staffNav = checkoutAdminNav.previousElementSibling;
      if (staffNav) staffNav.hidden = user.role === "Admin";
    }
    const headers = [
      document.querySelector(".app-header"),
      document.querySelector(".admin-topbar"),
    ].filter(Boolean);
    const activeBusiness = getActiveBusiness();
    document
      .querySelectorAll(".brand span:last-child")
      .forEach(function (node) {
        node.textContent = activeBusiness.name;
      });
    document.querySelectorAll(".brand-seal").forEach(function (node) {
      node.style.backgroundColor = activeBusiness.accent || "";
    });
    headers.forEach(function (header) {
      if (header.querySelector(".app-context-controls")) return;
      const controls = document.createElement("div");
      controls.className = "app-context-controls";
      const businessIds = user.businessIds || ["townmart"];
      if (user.role === "Admin" || businessIds.length > 1) {
        const select = document.createElement("select");
        select.className = "business-switcher";
        select.setAttribute("aria-label", "Active business");
        getState().businesses &&
          Object.values(getState().businesses)
            .filter(function (business) {
              return user.role === "Admin" || businessIds.includes(business.id);
            })
            .forEach(function (business) {
              const option = document.createElement("option");
              option.value = business.id;
              option.textContent = business.name + " ▼";
              select.appendChild(option);
            });
        select.value = activeBusinessId();
        select.addEventListener("change", function () {
          if (
            window.inventoryCartCount > 0 &&
            !window.confirm(
              "Switching businesses clears the current checkout. Continue?",
            )
          ) {
            select.value = activeBusinessId();
            return;
          }
          memoryBusinessId = select.value;
          try {
            localStorage.setItem("inventoryActiveBusiness", select.value);
          } catch (error) {
            /* active business uses default in memory */
          }
          try {
            localStorage.setItem(
              "inventorySwitchToast",
              "Switched to " +
                select.options[select.selectedIndex].text.replace(" ▼", ""),
            );
          } catch (error) {
            memoryToast = "Switched to " + select.options[select.selectedIndex].text.replace(" ▼", "");
          }
          persistTabFallback();
          location.reload();
        });
        controls.appendChild(select);
      }
      const logout = document.createElement("button");
      logout.type = "button";
      logout.className = "button button-soft logout-button";
      logout.textContent = "Log out";
      logout.addEventListener("click", function () {
        appendAction("LOGOUT", "Signed out", user);
        try {
          localStorage.removeItem(sessionKey);
        } catch (error) {
          /* in-memory session cleared below */
        }
        memorySession = null;
        persistState();
        location.replace("index.html");
      });
      controls.appendChild(logout);
      header.appendChild(controls);
    });
    const shell = document.querySelector(".app-frame, .admin-shell");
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
    if (user.role !== "Admin") {
      document
        .querySelectorAll('a[href="admin-panel.html"], a[href="history.html"]')
        .forEach(function (link) {
          link.hidden = true;
        });
      document.querySelectorAll(".profile-link").forEach(function (link) {
        link.href = "StaffSettings.html";
        link.setAttribute("aria-label", "Open staff profile settings");
      });
    }
    const staffRequestLink = document.getElementById("productsStaffRequestNavLink");
    if (staffRequestLink) staffRequestLink.hidden = user.role === "Admin";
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

  function updateSharedProfile() {
    const profile = Object.assign({}, defaultProfile, read(keys.profile, {}));
    setAvatar(document.getElementById("headerAvatar"), profile);
    setAvatar(document.getElementById("historyHeaderAvatar"), profile);
    setAvatar(document.getElementById("panelSidebarAvatar"), profile);
    const name = document.getElementById("panelSidebarName");
    if (name) name.textContent = profile.name || defaultProfile.name;
  }

  function initInventory() {
    const grid = document.getElementById("inventoryGrid");
    if (!grid) return;
    let products = read(keys.inventory, []);
    let selected = new Set();
    let selectMode = false;
    const empty = document.getElementById("emptyInventory");
    const count = document.getElementById("productCountBadge");
    const units = document.getElementById("stockUnitCount");
    const search = document.getElementById("inventorySearchInput");
    const category = document.getElementById("categoryFilterSelect");
    const selectButton = document.getElementById("multiSelectButton");
    const removeButton = document.getElementById("removeProductButton");
    const selectedCount = document.getElementById("selectedProductCount");
    const removeDialog = document.getElementById("removeConfirmDialog");
    const moveToProductsDialog = document.getElementById("moveToProductsDialog");
    const moveToProductsForm = document.getElementById("moveToProductsForm");
    const qrDialog = document.getElementById("adminQrScannerDialog");
    const scannerVideo = document.getElementById("inventoryScannerVideo");
    const scannerStatus = document.getElementById("inventoryScannerStatus");
    let scannerStream = null;
    let scannerTimer = 0;
    let moveToProductsItemId = "";
    let movingToProducts = false;
    function stopInventoryScanner() {
      window.clearTimeout(scannerTimer);
      if (scannerStream) scannerStream.getTracks().forEach(function (track) { track.stop(); });
      scannerStream = null;
      scannerVideo.srcObject = null;
    }
    function findInventoryBarcode(rawValue) {
      const code = String(rawValue || "").trim().toLowerCase();
      const product = read(keys.inventory, []).find(function (item) {
        return [item.barcode, item.code, item.sku, item.id].some(function (value) {
          return value && String(value).trim().toLowerCase() === code;
        });
      });
      if (!product) { scannerStatus.textContent = "No product matches that barcode. Add its barcode in Products first."; return; }
      selected.add(product.id);
      selectMode = true;
      selectButton.setAttribute("aria-pressed", "true");
      selectButton.textContent = "Done selecting";
      render();
      const card = grid.querySelector('[data-product-id="' + CSS.escape(product.id) + '"]');
      if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
      scannerStatus.textContent = product.name + " found and selected.";
      document.getElementById("inventoryBarcodeInput").value = "";
    }
    async function openInventoryScanner() {
      qrDialog.showModal();
      stopInventoryScanner();
      document.getElementById("inventoryBarcodeInput").focus();
      const Detector = window.BarcodeDetector;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        scannerStatus.textContent = "Camera needs HTTPS or localhost. Enter the barcode below."; return;
      }
      try {
        scannerStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        scannerVideo.srcObject = scannerStream;
        await scannerVideo.play();
        if (!Detector) { scannerStatus.textContent = "Camera detection is unsupported in this browser. Enter the barcode below."; return; }
        let detector;
        try {
          const supported = typeof Detector.getSupportedFormats === "function"
            ? await Detector.getSupportedFormats()
            : [];
          const formats = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code"].filter(function (format) { return supported.includes(format); });
          detector = formats.length ? new Detector({ formats: formats }) : new Detector();
        } catch (error) {
          scannerStatus.textContent = "Camera barcode detection is unavailable. Scan with a USB reader or enter the barcode below.";
          return;
        }
        scannerStatus.textContent = "Point the camera at a barcode.";
        const scan = async function () {
          if (!scannerStream || !qrDialog.open) return;
          if (scannerVideo.readyState >= 2) {
            try {
              const codes = await detector.detect(scannerVideo);
              if (codes.length) { findInventoryBarcode(codes[0].rawValue); return; }
            } catch (error) { /* Retry on the next frame. */ }
          }
          scannerTimer = window.setTimeout(scan, 180);
        };
        scan();
      } catch (error) {
        scannerStatus.textContent = error.name === "NotAllowedError" ? "Camera permission was blocked. Allow access or enter the barcode." : "Could not start camera. Enter the barcode below.";
      }
    }
    document
      .getElementById("adminQrScannerButton")
      .addEventListener("click", openInventoryScanner);
    document
      .getElementById("multiSelectQrButton")
      .addEventListener("click", openInventoryScanner);
    document
      .getElementById("closeAdminQrScannerButton")
      .addEventListener("click", function () {
        stopInventoryScanner();
        qrDialog.close();
      });
    document
      .getElementById("dismissAdminQrScannerButton")
      .addEventListener("click", function () {
        stopInventoryScanner();
        qrDialog.close();
      });
    qrDialog.addEventListener("close", stopInventoryScanner);
    document.getElementById("inventoryBarcodeInput").addEventListener("keydown", function (event) {
      if (event.key === "Enter") { event.preventDefault(); findInventoryBarcode(event.currentTarget.value); }
    });
    document.getElementById("inventoryBarcodeSubmit").addEventListener("click", function () {
      findInventoryBarcode(document.getElementById("inventoryBarcodeInput").value);
    });

    function updateSelectionControls() {
      selectedCount.textContent = String(selected.size);
      removeButton.disabled = selected.size === 0;
    }

    function render() {
      products = read(keys.inventory, []);
      const totalUnits = products.reduce(function (sum, item) {
        return sum + Number(item.quantity || 0);
      }, 0);
      const stockBars = Array.from(document.querySelectorAll(".stat-bars i"));
      const plottedProducts = products.slice(0, stockBars.length);
      const maxStock = plottedProducts.reduce(function (max, item) {
        return Math.max(max, Number(item.quantity || 0));
      }, 0);
      stockBars.forEach(function (bar, index) {
        const quantity = plottedProducts[index]
          ? Number(plottedProducts[index].quantity || 0)
          : 0;
        bar.style.height =
          maxStock > 0 && quantity > 0
            ? Math.max(6, Math.round((quantity / maxStock) * 57)) + "px"
            : "0px";
        bar.setAttribute("aria-label", quantity + " units in stock");
      });
      const savedThreshold = read(keys.preferences, {}).lowStockThreshold;
      const threshold =
        savedThreshold === undefined || savedThreshold === null
          ? 5
          : Number(savedThreshold);
      count.textContent = String(products.length);
      units.textContent = String(totalUnits);
      const low = products.filter(function (item) {
        return (
          Number(item.quantity) <= Number(item.lowStockThreshold ?? threshold)
        );
      });
      const noticeTitle = document.getElementById("inventoryNoticeTitle");
      const noticeText = document.getElementById("inventoryNoticeText");
      const noticeIcon = document.querySelector(
        "#inventoryNotice .placeholder-icon",
      );
      if (low.length) {
        noticeTitle.textContent =
          low.length +
          (low.length === 1 ? " low stock item" : " low stock items");
        noticeText.textContent =
          "Check items at or below their low-stock level.";
        noticeIcon.textContent = "!";
        noticeIcon.classList.add("warning");
      } else {
        noticeTitle.textContent = "You’re all set";
        noticeText.textContent = "Low stock reminders will appear here.";
        noticeIcon.textContent = "✓";
        noticeIcon.classList.remove("warning");
      }
      const query = (search.value || "").trim().toLowerCase();
      const selectedCategory = category.value;
      const visible = products.filter(function (item) {
        return (
          (!query ||
            (item.name + " " + item.category + " " + item.store)
              .toLowerCase()
              .includes(query)) &&
          (!selectedCategory || item.category === selectedCategory)
        );
      });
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

      visible.forEach(function (product) {
        const card = document.createElement("article");
        card.className =
          "product-card" + (selected.has(product.id) ? " selected" : "");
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
          productsQuantity + " units in Products; " + inventoryQuantity + " units in Inventory",
        );
        [["Products", productsQuantity], ["Inventory", inventoryQuantity]].forEach(function (entry) {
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
        detail.append(categoryText, allocationBadge, allocation);
        const price = document.createElement("p");
        price.className = "product-price";
        price.textContent = moneyCents(
          Number.isInteger(product.priceCents)
            ? product.priceCents
            : Math.round(Number(product.price || 0) * 100),
        );
        card.append(top, imageFrame, name, detail, price);
        if (getCurrentUser()?.role === "Admin") {
          const transferControls = document.createElement("div");
          transferControls.className = "inventory-transfer-controls";
          const catalogStatus = document.createElement("span");
          catalogStatus.className = "inventory-catalog-status";
          catalogStatus.textContent = productsQuantity > 0 ? "In Products" : "Inventory only";
          const catalogButton = document.createElement("button");
          catalogButton.type = "button";
          catalogButton.className = "button inventory-catalog-action";
          catalogButton.textContent = "+";
          catalogButton.title = "Choose how many units to move from Inventory to Products";
          catalogButton.setAttribute("aria-label", "Choose quantity to move from Inventory to Products for " + product.name);
          catalogButton.disabled = inventoryQuantity < 1;
          catalogButton.addEventListener("click", function () {
            moveToProductsItemId = product.id;
            document.getElementById("moveToProductsHeading").textContent = "Move " + product.name + " to Products";
            document.getElementById("moveToProductsAvailable").textContent = inventoryQuantity + " units available in Inventory. Choose how many to move.";
            document.getElementById("moveToProductsQuantity").max = String(inventoryQuantity);
            document.getElementById("moveToProductsQuantity").value = "1";
            document.getElementById("moveToProductsError").textContent = "";
            document.getElementById("confirmMoveToProductsButton").disabled = inventoryQuantity < 1;
            moveToProductsDialog.showModal();
          });
          transferControls.append(catalogStatus, catalogButton);
          card.appendChild(transferControls);
        }
        grid.appendChild(card);
      });
      grid.classList.toggle("selection-mode", selectMode);
      document.getElementById("selectionTools").hidden = !selectMode;
      grid.classList.toggle(
        "compact-grid",
        Boolean(read(keys.preferences, {}).compactCards),
      );
      updateSelectionControls();
    }

    selectButton.addEventListener("click", function () {
      selectMode = !selectMode;
      selectButton.setAttribute("aria-pressed", String(selectMode));
      selectButton.textContent = selectMode ? "Done selecting" : "Select items";
      if (!selectMode) selected.clear();
      render();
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
      const result = await moveInventoryStockToProducts(moveToProductsItemId, quantity);
      movingToProducts = false;
      if (!result.ok) {
        error.textContent = result.error;
        submit.disabled = false;
        return;
      }
      closeMoveToProductsDialog();
      render();
      notify(quantity + " units moved from Inventory to Products.");
      submit.disabled = false;
    });
    search.addEventListener("input", render);
    category.addEventListener("change", render);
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
    const category = document.getElementById("staffCategoryFilterSelect");
    const empty = document.getElementById("staffEmptyInventory");
    const dialog = document.getElementById("staffProductDialog");
    const form = document.getElementById("staffProductForm");
    const saveButton = document.getElementById("saveStaffProductButton");
    const stockDialog = document.getElementById("staffStockMovementDialog");
    const stockForm = document.getElementById("staffStockMovementForm");
    let stockProductId = "";
    let stockDirection = "OUT";
    let savingProduct = false;
    stockDialog.querySelectorAll("[data-close-stock-movement]").forEach(function (button) {
      button.addEventListener("click", function () { stockDialog.close(); });
    });
    function render() {
      const products = getItems(activeBusinessId());
      const query = search.value.trim().toLowerCase();
      const visible = products.filter(function (item) {
        return (
          (!query ||
            (item.name + " " + item.category).toLowerCase().includes(query)) &&
          (!category.value || item.category === category.value)
        );
      });
      grid.replaceChildren();
      empty.hidden = products.length > 0;
      grid.hidden = visible.length === 0;
      document.getElementById("staffUnitsTotal").textContent = String(
        products.reduce(function (sum, item) {
          return sum + Number(item.quantity || 0);
        }, 0),
      );
      document.getElementById("staffStockNoticeTitle").textContent =
        products.length
          ? products.length + " products in inventory"
          : "Stock overview";
      document.getElementById("staffStockNoticeText").textContent =
        products.length
          ? "Low stock items are marked on their cards."
          : "Inventory will appear here when products are added.";
      visible.forEach(function (item) {
        const card = document.createElement("article");
        card.className = "staff-product-card";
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
        categoryText.textContent = item.category + " · " + item.store;
        const productsQuantity = checkoutAvailableQuantity(item);
        const inventoryQuantity = Math.max(0, Number(item.quantity || 0) - productsQuantity);
        const allocations = document.createElement("span");
        allocations.className = "product-allocation-badge";
        [["Products", productsQuantity], ["Inventory", inventoryQuantity]].forEach(function (entry) {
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
        totalCount.textContent = String(Number(item.quantity || 0));
        totalRow.append(totalLabel, totalCount);
        totalStock.appendChild(totalRow);
        detail.append(categoryText, allocations, totalStock);
        const price = document.createElement("p");
        price.className = "product-price staff-product-price";
        price.textContent = moneyCents(
          item.priceCents ?? Math.round(Number(item.price || 0) * 100),
        );
        const actions = document.createElement("div");
        actions.className = "staff-product-actions";
        if (item.catalogListed === false) {
          const publish = document.createElement("button");
          publish.type = "button";
          publish.className = "button button-soft staff-publish-product";
          publish.textContent = "Add to Products";
          publish.addEventListener("click", async function () {
            publish.disabled = true;
            const result = await publishProductToCatalog(item.id);
            if (!result.ok) {
              publish.disabled = false;
              notify(result.error);
              return;
            }
            render();
            notify(item.name + " is now available at checkout.");
          });
          actions.appendChild(publish);
        }
        ["OUT", "IN"].forEach(function (direction) {
          const movementButton = document.createElement("button");
          movementButton.type = "button";
          movementButton.className = direction === "OUT" ? "button button-remove staff-stock-action" : "button button-soft staff-stock-action";
          movementButton.textContent = direction === "OUT" ? "Remove stock" : "Put back";
          movementButton.disabled = direction === "OUT"
            ? Number(item.quantity || 0) < 1
            : Number(item.quantity || 0) >= 100000;
          movementButton.addEventListener("click", function () {
            stockProductId = item.id;
            stockDirection = direction;
            document.getElementById("staffStockMovementHeading").textContent = direction === "OUT" ? "Remove stock" : "Put stock back";
            document.getElementById("staffStockMovementProduct").textContent = item.name;
            document.getElementById("staffStockMovementAvailable").textContent = "Current stock: " + Number(item.quantity || 0) + " units";
            document.getElementById("staffStockMovementQuantity").max = direction === "OUT" ? String(Number(item.quantity || 0)) : String(100000 - Number(item.quantity || 0));
            document.getElementById("staffStockMovementQuantity").value = "1";
            document.getElementById("staffStockMovementError").textContent = "";
            document.getElementById("saveStaffStockMovementButton").textContent = direction === "OUT" ? "Confirm removal" : "Confirm return";
            stockDialog.showModal();
          });
          actions.appendChild(movementButton);
        });
        card.append(top, photoFrame, name, detail, price, actions);
        grid.appendChild(card);
      });
      if (products.length && !visible.length) {
        empty.hidden = false;
        empty.querySelector("h2").textContent = "No matching products";
        empty.querySelector("p").textContent =
          "Try another search or category.";
      }
    }
    document
      .getElementById("openStaffProductButton")
      .addEventListener("click", function () {
        form.reset();
        document.getElementById("staffProductError").textContent = "";
        dialog.showModal();
      });
    document
      .getElementById("cancelStaffProductButton")
      .addEventListener("click", function () {
        dialog.close();
      });
    document
      .getElementById("closeStaffProductButton")
      .addEventListener("click", function () {
        dialog.close();
      });
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (savingProduct) return;
      savingProduct = true;
      saveButton.disabled = true;
      const name = document.getElementById("staffProductName").value.trim();
      const price = Number(document.getElementById("staffProductPrice").value);
      const stock = Number(document.getElementById("staffProductStock").value);
      const error = document.getElementById("staffProductError");
      if (
        !name ||
        name.length > 70 ||
        !Number.isFinite(price) ||
        price < 0 ||
        price > 1000000 ||
        !Number.isInteger(stock) ||
        stock < 0 ||
        stock > 100000
      ) {
        error.textContent =
          "Enter a product name, a valid price, and whole stock from 0 to 100,000.";
        savingProduct = false;
        saveButton.disabled = false;
        return;
      }
      const result = await addItem({
        name: name,
        category: document.getElementById("staffProductCategory").value,
        price: price,
        quantity: stock,
        store: getActiveBusiness().name,
        emoji: document.getElementById("staffProductEmoji").value.trim(),
      });
      if (!result.ok) {
        error.textContent = result.error;
        savingProduct = false;
        saveButton.disabled = false;
        return;
      }
      dialog.close();
      render();
      notify("Product added.");
      savingProduct = false;
      saveButton.disabled = false;
    });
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
      submit.disabled = true;
      const result = await adjustStock(stockProductId, quantity, stockDirection);
      submit.disabled = false;
      if (!result.ok) { error.textContent = result.error; return; }
      stockDialog.close();
      render();
      notify((stockDirection === "OUT" ? "Removed " : "Returned ") + quantity + " units of " + result.item.name + ".");
    });
    search.addEventListener("input", render);
    category.addEventListener("change", render);
    window.addEventListener("townmart:products-updated", render);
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
      photoInput.value = "";
      photoPreview.hidden = true;
      photoPreview.removeAttribute("src");
      photoLabel.classList.remove("has-photo");
    }
    photoInput.addEventListener("change", function () {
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
        compressImage(String(reader.result || ""), 800, 0.68)
          .then(function (compressed) {
            if (!compressed || compressed.length > 850000) {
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
        notify("You don't have access to create requests.");
        return;
      }
      requestSaving = true;
      button.disabled = true;
      const type = document.getElementById("staffRequestTypeSelect").value;
      const details = document
        .getElementById("staffRequestDetailsInput")
        .value.trim();
      if (!type || !details) {
        notify("Choose a request type and enter details.");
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
        notify(storedRemotely ? "Request sent to the owner." : "Request saved on this device. Open the owner panel on this device to review it.");
      } catch (error) {
        notify(error.message || "Could not send the request. Check your connection and try again.");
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
    const actionFilter = document.getElementById("historyTypeSelect");
    const userFilter = document.getElementById("historyUserFilter");
    const search = document.getElementById("historySearchInput");
    const more = document.getElementById("historyLoadMore");
    let limit = 25;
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
          (!from.value || date === from.value) &&
          (!actionFilter.value || action === actionFilter.value) &&
          (!userFilter.value || user === userFilter.value) &&
          (!query ||
            (action + " " + user + " " + details).toLowerCase().includes(query))
        );
      });
      const visible = filtered.slice(0, limit);
      list.replaceChildren();
      visible.forEach(function (entry) {
        const row = document.createElement("article");
        row.className = "history-row";
        const badge = document.createElement("span");
        badge.className = "history-product-badge";
        badge.textContent =
          entry.action === "CHECKOUT"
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
      empty.querySelector("h2").textContent = filtered.length
        ? "No matching activity"
        : "No activity yet";
      empty.querySelector("p").textContent = filtered.length
        ? "Try another date or filter."
        : "Actions for this business will appear here.";
      more.hidden = filtered.length <= limit;
    }
    [from, actionFilter, userFilter].forEach(function (control) {
      control.addEventListener("change", function () {
        limit = 25;
        render();
      });
    });
    search.addEventListener("input", function () {
      limit = 25;
      render();
    });
    more.addEventListener("click", function () {
      limit += 25;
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

  function initProducts() {
    const rows = document.getElementById("productTableRows");
    if (!rows) return;
    const search = document.getElementById("productSearchInput");
    const category = document.getElementById("productCategoryFilter");
    const status = document.getElementById("productStatusFilter");
    const empty = document.getElementById("productPageEmpty");
    const productDialog = document.getElementById("productDialog");
    const productForm = document.getElementById("productForm");
    const productPhotoInput = document.getElementById("productPhotoInput");
    const productPhotoPreview = document.getElementById("productPhotoPreview");
    const productPhotoHint = document.getElementById("productPhotoHint");
    const productFormMessage = document.getElementById("productFormMessage");
    const addStockDialog = document.getElementById("addStockDialog");
    const addStockForm = document.getElementById("addStockForm");
    const moveToInventoryDialog = document.getElementById("moveToInventoryDialog");
    const moveToInventoryForm = document.getElementById("moveToInventoryForm");
    const productStoreSelect = document.getElementById("productStoreInput");
    if (productStoreSelect) {
      productStoreSelect.replaceChildren();
      const storeOption = document.createElement("option");
      storeOption.value = getActiveBusiness().name;
      storeOption.textContent = getActiveBusiness().name;
      productStoreSelect.appendChild(storeOption);
    }
    let photoData = "";
    let stockProductId = "";
    let stockDirection = "IN";
    let moveProductId = "";
    let editingProductId = "";
    let productSaving = false;
    const selectedProducts = new Set();
    const removeProductsDialog = document.getElementById(
      "removeProductsConfirm",
    );
    const removeSelectedButton = document.getElementById(
      "removeSelectedProducts",
    );
    const selectAll = document.getElementById("selectAllProducts");
    function resetPhoto() {
      photoData = "";
      productPhotoInput.value = "";
      productPhotoPreview.removeAttribute("src");
      productPhotoPreview.hidden = true;
      productPhotoHint.hidden = false;
    }
    function openProductDialog() {
      editingProductId = "";
      productForm.reset();
      resetPhoto();
      productFormMessage.textContent = "";
      document.getElementById("productDialogHeading").textContent =
        "Add Product";
      productForm.querySelector('[type="submit"]').textContent = "Add product";
      productDialog.showModal();
      document.getElementById("productNameInput").focus();
    }
    function render() {
      const products = read(keys.inventory, []).filter(function (product) {
        return product.catalogListed !== false;
      });
      const staffView = getCurrentUser()?.role !== "Admin";
      removeSelectedButton.hidden = staffView;
      const productIds = new Set(
        products.map(function (product) {
          return product.id;
        }),
      );
      Array.from(selectedProducts).forEach(function (id) {
        if (!productIds.has(id)) selectedProducts.delete(id);
      });
      const matches = products.filter(function (product) {
        const query = search.value.trim().toLowerCase();
        const isOut = checkoutAvailableQuantity(product) === 0;
        return (
          (!query ||
            (product.name + " " + product.category + " " + product.store)
              .toLowerCase()
              .includes(query)) &&
          (!category.value || product.category === category.value) &&
          (!status.value || (status.value === "out" ? isOut : !isOut))
        );
      });
      document.getElementById("reportProductTotal").textContent = String(
        products.length,
      );
      document.getElementById("reportActiveTotal").textContent = String(
        products.filter(function (p) {
          return checkoutAvailableQuantity(p) > 0;
        }).length,
      );
      document.getElementById("reportOutTotal").textContent = String(
        products.filter(function (p) {
          return checkoutAvailableQuantity(p) === 0;
        }).length,
      );
      const savedLowStockThreshold = Number(
        read(keys.preferences, {}).lowStockThreshold ?? 5,
      );
      document.getElementById("reportLowStockTotal").textContent = String(
        products.filter(function (product) {
          const quantity = checkoutAvailableQuantity(product);
          return (
            quantity > 0 &&
            quantity <=
              Number(product.lowStockThreshold ?? savedLowStockThreshold)
          );
        }).length,
      );
      rows.replaceChildren();
      matches.forEach(function (product) {
        const row = document.createElement("tr");
        const selectCell = document.createElement("td");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.className = "product-row-select";
        checkbox.checked = selectedProducts.has(product.id);
        checkbox.setAttribute("aria-label", "Select " + product.name);
        checkbox.addEventListener("change", function () {
          if (checkbox.checked) selectedProducts.add(product.id);
          else selectedProducts.delete(product.id);
          updateSelectionControls(matches);
        });
        selectCell.appendChild(checkbox);
        const name = document.createElement("td");
        const nameWrap = document.createElement("span");
        nameWrap.className = "product-table-name";
        if (product.photo) {
          const image = document.createElement("img");
          image.src = product.photo;
          image.alt = "";
          nameWrap.appendChild(image);
        } else {
          const icon = document.createElement("span");
          icon.className = "product-table-icon";
          icon.textContent = "▱";
          nameWrap.appendChild(icon);
        }
        nameWrap.appendChild(document.createTextNode(product.name));
        name.appendChild(nameWrap);
        const cat = document.createElement("td");
        cat.textContent = product.category;
        const price = document.createElement("td");
        price.textContent = moneyCents(
          Number.isInteger(product.priceCents)
            ? product.priceCents
            : Math.round(Number(product.price || 0) * 100),
        );
        const quantity = document.createElement("td");
        quantity.textContent = String(checkoutAvailableQuantity(product));
        const state = document.createElement("td");
        const badge = document.createElement("span");
        const out = checkoutAvailableQuantity(product) === 0;
        const low =
          !out &&
          checkoutAvailableQuantity(product) <=
            Number(product.lowStockThreshold ?? 5);
        badge.className = "report-status" + (out ? " out" : low ? " low" : "");
        badge.textContent = out ? "Out of stock" : low ? "Low stock" : "Active";
        state.appendChild(badge);
        const action = document.createElement("td");
        const addStockButton = document.createElement("button");
        addStockButton.type = "button";
        addStockButton.className = "button button-soft add-stock-action";
        addStockButton.textContent = "＋ Add stock";
        addStockButton.addEventListener("click", function () {
          stockProductId = product.id;
          stockDirection = "IN";
          document.getElementById("addStockHeading").textContent = "Put stock back · " + product.name;
          document.getElementById("stockProductCurrent").textContent =
            "Current quantity: " + Number(product.quantity || 0) + " units";
          document.getElementById("stockQuantityLabel").textContent = "Quantity to put back";
          document.getElementById("stockQuantityInput").value = "1";
          document.getElementById("stockQuantityInput").removeAttribute("max");
          document.getElementById("addStockSubmitButton").textContent = "Confirm return";
          addStockDialog.showModal();
        });
        action.appendChild(addStockButton);
        if (staffView) {
          const sendStockButton = document.createElement("button");
          sendStockButton.type = "button";
          sendStockButton.className = "button button-remove add-stock-action";
          sendStockButton.textContent = "− Remove stock";
          sendStockButton.disabled = Number(product.quantity || 0) < 1;
          sendStockButton.addEventListener("click", function () {
            stockProductId = product.id;
            stockDirection = "OUT";
            document.getElementById("addStockHeading").textContent = "Remove stock · " + product.name;
            document.getElementById("stockProductCurrent").textContent = "Current total stock: " + Number(product.quantity || 0) + " units. This removes units from TownMart.";
            document.getElementById("stockQuantityLabel").textContent = "Quantity to remove";
            document.getElementById("stockQuantityInput").max = String(Number(product.quantity || 0));
            document.getElementById("stockQuantityInput").value = "1";
            document.getElementById("addStockSubmitButton").textContent = "Confirm removal";
            addStockDialog.showModal();
          });
          action.appendChild(sendStockButton);
        } else {
          const catalogButton = document.createElement("button");
          catalogButton.type = "button";
          catalogButton.className = "button button-soft add-stock-action";
          catalogButton.textContent = "Move to Inventory";
          catalogButton.disabled = checkoutAvailableQuantity(product) < 1;
          catalogButton.addEventListener("click", function () {
            moveProductId = product.id;
            const available = checkoutAvailableQuantity(product);
            document.getElementById("moveToInventoryHeading").textContent = "Move " + product.name + " to Inventory";
            document.getElementById("moveToInventoryAvailable").textContent = available + " units available in Products. Choose how many to move.";
            document.getElementById("moveToInventoryQuantity").max = String(available);
            document.getElementById("moveToInventoryQuantity").value = String(available > 0 ? 1 : 0);
            document.getElementById("moveToInventoryError").textContent = "";
            document.getElementById("confirmMoveToInventoryButton").disabled = available < 1;
            moveToInventoryDialog.showModal();
          });
          action.appendChild(catalogButton);
          const editButton = document.createElement("button");
          editButton.type = "button";
          editButton.className = "button button-soft add-stock-action";
          editButton.textContent = "Edit";
          editButton.addEventListener("click", function () {
            editingProductId = product.id;
            productForm.reset();
            document.getElementById("productNameInput").value = product.name;
            document.getElementById("productBarcodeInput").value = product.barcode || "";
            document.getElementById("productCategoryInput").value =
              product.category;
            document.getElementById("productStoreInput").value =
              product.store || getActiveBusiness().name;
            document.getElementById("productQuantityInput").value = String(
              product.quantity || 0,
            );
            document.getElementById("productPriceInput").value = String(
              product.price || Number(product.priceCents || 0) / 100,
            );
            photoData = product.photo || "";
            if (photoData) {
              productPhotoPreview.src = photoData;
              productPhotoPreview.hidden = false;
              productPhotoHint.hidden = true;
            }
            document.getElementById("productDialogHeading").textContent =
              "Edit Product";
            productForm.querySelector('[type="submit"]').textContent =
              "Save changes";
            productFormMessage.textContent = "";
            productDialog.showModal();
          });
          action.appendChild(editButton);
        }
        selectCell.hidden = staffView;
        row.append(selectCell, name, cat, price, quantity, state, action);
        rows.appendChild(row);
      });
      empty.hidden = matches.length > 0;
      updateSelectionControls(matches);
    }
    function updateSelectionControls(visibleProducts) {
      document.getElementById("selectedProductCount").textContent = String(
        selectedProducts.size,
      );
      removeSelectedButton.disabled = selectedProducts.size === 0;
      const visible = visibleProducts || [];
      const selectedVisible = visible.filter(function (product) {
        return selectedProducts.has(product.id);
      }).length;
      selectAll.checked =
        visible.length > 0 && selectedVisible === visible.length;
      selectAll.indeterminate =
        selectedVisible > 0 && selectedVisible < visible.length;
      selectAll.disabled =
        visible.length === 0 || getCurrentUser()?.role !== "Admin";
      selectAll.closest("th").hidden = getCurrentUser()?.role !== "Admin";
    }
    [search, category, status].forEach(function (control) {
      control.addEventListener(control === search ? "input" : "change", render);
    });
    window.addEventListener("storage", function (event) {
      if (event.key === stateKey) render();
    });
    document
      .getElementById("openProductDialogButton")
      .addEventListener("click", openProductDialog);
    document
      .getElementById("cancelProductButton")
      .addEventListener("click", function () {
        productDialog.close();
      });
    document
      .getElementById("closeProductDialogButton")
      .addEventListener("click", function () {
        productDialog.close();
      });
    document
      .getElementById("resetProductPhotoButton")
      .addEventListener("click", resetPhoto);
    productForm.addEventListener("reset", function () {
      window.setTimeout(resetPhoto, 0);
      productFormMessage.textContent = "";
    });
    // USB barcode readers type into the focused field and finish with Enter.
    // Keep Enter from submitting an incomplete product form in that case.
    const barcodeInput = document.getElementById("productBarcodeInput");
    barcodeInput.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        productFormMessage.textContent = barcodeInput.value.trim()
          ? "Barcode captured. Complete the product details to save it."
          : "Scan or enter a barcode.";
      }
    });
    productPhotoInput.addEventListener("change", function () {
      const file = productPhotoInput.files && productPhotoInput.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        productFormMessage.textContent = "Choose an image file.";
        resetPhoto();
        return;
      }
      if (file.size > 1200000) {
        productFormMessage.textContent = "Choose a photo smaller than 1.2 MB.";
        resetPhoto();
        return;
      }
      const reader = new FileReader();
      reader.onload = function () {
        // Compress the image to fit within Firestore's 1MB document limit.
        compressImage(String(reader.result || ""), 800, 0.7).then(function (compressed) {
          photoData = compressed;
          productPhotoPreview.src = photoData;
          productPhotoPreview.hidden = false;
          productPhotoHint.hidden = true;
          productFormMessage.textContent = "";
        });
      };
      reader.readAsDataURL(file);
    });
    productForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (productSaving) return;
      productSaving = true;
      const submitButton = productForm.querySelector('[type="submit"]');
      submitButton.disabled = true;
      const product = {
        name: document.getElementById("productNameInput").value.trim(),
        barcode: document.getElementById("productBarcodeInput").value.trim(),
        category: document.getElementById("productCategoryInput").value,
        store: document.getElementById("productStoreInput").value,
        quantity: Number(document.getElementById("productQuantityInput").value),
        price: Number(document.getElementById("productPriceInput").value),
        photo: photoData,
        // New stock starts in Inventory. An admin can allocate units to
        // Products / checkout when they are ready.
        catalogListed: editingProductId
          ? Boolean(read(keys.inventory, []).find((item) => item.id === editingProductId)?.catalogListed !== false)
          : false,
      };
      if (
        !product.name ||
        !product.category ||
        !product.store ||
        !Number.isInteger(product.quantity) ||
        product.quantity < 0 ||
        !Number.isFinite(product.price) ||
        product.price < 0
      ) {
        productSaving = false;
        submitButton.disabled = false;
        return;
      }
      if (product.quantity > 100000 || product.price > 1000000) {
        productFormMessage.textContent =
          "Use whole stock from 0 to 100,000 and a price from 0 to 1,000,000.";
        productSaving = false;
        submitButton.disabled = false;
        return;
      }
      const wasEditing = Boolean(editingProductId);
      const result = await (wasEditing
        ? editItem(editingProductId, product)
        : addItem(product));
      if (!result.ok) {
        productFormMessage.textContent = result.error;
        productSaving = false;
        submitButton.disabled = false;
        return;
      }
      productDialog.close();
      editingProductId = "";
      productSaving = false;
      submitButton.disabled = false;
      render();
      notify(wasEditing ? "Product updated." : "Product added to Inventory. Move units to Products when they are ready for checkout.");
    });
    function closeStockDialog() {
      addStockDialog.close();
      stockProductId = "";
      document.getElementById("stockQuantityInput").removeAttribute("max");
    }
    document
      .getElementById("closeAddStockButton")
      .addEventListener("click", closeStockDialog);
    document
      .getElementById("cancelAddStockButton")
      .addEventListener("click", closeStockDialog);
    function closeMoveToInventoryDialog() {
      moveToInventoryDialog.close();
      moveProductId = "";
      document.getElementById("moveToInventoryQuantity").removeAttribute("max");
    }
    document.getElementById("closeMoveToInventoryButton").addEventListener("click", closeMoveToInventoryDialog);
    document.getElementById("cancelMoveToInventoryButton").addEventListener("click", closeMoveToInventoryDialog);
    let movingToInventory = false;
    moveToInventoryForm.addEventListener("submit", async function (event) {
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
      notify(quantity + " units moved from Products to Inventory. " + checkoutAvailableQuantity(result.item) + " remain in Products.");
      submit.disabled = false;
    });
    let addingStock = false;
    addStockForm.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (addingStock) return;
      addingStock = true;
      const submitButton = addStockForm.querySelector('[type="submit"]');
      submitButton.disabled = true;
      const quantityToAdd = Number(
        document.getElementById("stockQuantityInput").value,
      );
      const result = await adjustStock(stockProductId, quantityToAdd, stockDirection);
      if (!result.ok) {
        notify(result.error);
        addingStock = false;
        submitButton.disabled = false;
        return;
      }
      const product = result.item;
      closeStockDialog();
      render();
      notify((stockDirection === "OUT" ? "Removed " : "Put back ") + quantityToAdd + " units of " + product.name + ".");
      addingStock = false;
      submitButton.disabled = false;
    });
    selectAll.addEventListener("change", function () {
      const products = read(keys.inventory, []);
      const query = search.value.trim().toLowerCase();
      const visible = products.filter(function (product) {
        const isOut = Number(product.quantity || 0) === 0;
        return (
          (!query ||
            (product.name + " " + product.category + " " + product.store)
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
    removeSelectedButton.addEventListener("click", function () {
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
    document
      .getElementById("cancelRemoveProducts")
      .addEventListener("click", function () {
        removeProductsDialog.close();
      });
    document
      .getElementById("confirmRemoveProducts")
      .addEventListener("click", async function () {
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
    setAvatar(
      document.getElementById("productHeaderAvatar"),
      Object.assign({}, defaultProfile, read(keys.profile, {})),
    );
    window.addEventListener("townmart:products-updated", render);
    render();
  }

  function initCheckout() {
    const grid = document.getElementById("checkoutProductGrid");
    if (!grid) return;
    const search = document.getElementById("checkoutSearch");
    const category = document.getElementById("checkoutCategory");
    const cart = new Map();
    const scannerDialog = document.getElementById("checkoutScannerDialog");
    const scannerVideo = document.getElementById("checkoutScannerVideo");
    const scannerStatus = document.getElementById("checkoutScannerStatus");
    let scannerStream = null;
    let scannerTimer = 0;
    let scannerBusy = false;
    function stopCheckoutScanner() {
      window.clearTimeout(scannerTimer);
      scannerTimer = 0;
      scannerBusy = false;
      if (scannerStream) scannerStream.getTracks().forEach(function (track) { track.stop(); });
      scannerStream = null;
      scannerVideo.srcObject = null;
    }
    function addProductByBarcode(rawCode) {
      const code = String(rawCode || "").trim().toLowerCase();
      if (!code) return;
      const match = getItems(activeBusinessId()).find(function (product) {
        return product.catalogListed !== false && checkoutAvailableQuantity(product) > 0 &&
          [product.barcode, product.code, product.sku, product.id].some(function (value) {
            return value && String(value).trim().toLowerCase() === code;
          });
      });
      if (!match) {
        scannerStatus.textContent = "No in-stock product matches that barcode. Check the product barcode in Products.";
        return;
      }
      const line = cart.get(match.id) || { id: match.id, quantity: 0 };
      if (line.quantity >= checkoutAvailableQuantity(match)) {
        scannerStatus.textContent = "All available stock for " + match.name + " is already in this checkout.";
        return;
      }
      line.quantity++;
      cart.set(match.id, line);
      renderProducts();
      renderCart();
      scannerStatus.textContent = match.name + " added to checkout.";
      document.getElementById("checkoutBarcodeInput").value = "";
    }
    async function startCheckoutScanner() {
      stopCheckoutScanner();
      scannerDialog.showModal();
      document.getElementById("checkoutBarcodeInput").focus();
      const Detector = window.BarcodeDetector;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        scannerStatus.textContent = "Camera scanning requires HTTPS or localhost. Enter the barcode below.";
        return;
      }
      if (!Detector) {
        scannerStatus.textContent = "This browser does not support camera barcode detection. Enter the barcode below.";
      }
      try {
        scannerStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        scannerVideo.srcObject = scannerStream;
        await scannerVideo.play();
        if (!Detector) return;
        let detector;
        try {
          const supported = typeof Detector.getSupportedFormats === "function"
            ? await Detector.getSupportedFormats()
            : [];
          const formats = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code"].filter(function (format) { return supported.includes(format); });
          detector = formats.length ? new Detector({ formats: formats }) : new Detector();
        } catch (error) {
          scannerStatus.textContent = "Barcode detection is unavailable here. Enter the barcode below.";
          return;
        }
        scannerStatus.textContent = "Point the camera at a product barcode.";
        const scanFrame = async function () {
          if (!scannerStream || !scannerDialog.open || scannerBusy) return;
          if (scannerVideo.readyState >= 2) {
            scannerBusy = true;
            try {
              const codes = await detector.detect(scannerVideo);
              if (codes.length) {
                addProductByBarcode(codes[0].rawValue);
                scannerBusy = false;
                scannerTimer = window.setTimeout(scanFrame, 900);
                return;
              }
            } catch (error) { /* retry on the next frame */ }
            scannerBusy = false;
          }
          scannerTimer = window.setTimeout(scanFrame, 180);
        };
        scanFrame();
      } catch (error) {
        scannerStatus.textContent = error.name === "NotAllowedError"
          ? "Camera permission was blocked. Allow camera access or enter the barcode below."
          : "Could not start the camera. Enter the barcode below.";
      }
    }
    document.getElementById("openCheckoutScanner").addEventListener("click", startCheckoutScanner);
    ["closeCheckoutScanner", "stopCheckoutScanner"].forEach(function (id) {
      document.getElementById(id).addEventListener("click", function () { stopCheckoutScanner(); scannerDialog.close(); });
    });
    scannerDialog.addEventListener("close", stopCheckoutScanner);
    document.getElementById("addCheckoutBarcode").addEventListener("click", function () {
      addProductByBarcode(document.getElementById("checkoutBarcodeInput").value);
    });
    document.getElementById("checkoutBarcodeInput").addEventListener("keydown", function (event) {
      if (event.key === "Enter") { event.preventDefault(); addProductByBarcode(event.currentTarget.value); }
    });
    function renderProducts() {
      const products = getItems(activeBusinessId()).filter(function (product) {
        return product.catalogListed !== false;
      });
      const available = products.filter(function (product) {
        return checkoutAvailableQuantity(product) > 0;
      });
      const query = search.value.trim().toLowerCase();
      const visible = products.filter(function (product) {
        return (
          (!query ||
            (product.name + " " + product.category)
              .toLowerCase()
              .includes(query)) &&
          (!category.value || product.category === category.value)
        );
      });
      document.getElementById("checkoutProductCount").textContent =
        available.length +
        (available.length === 1 ? " product available" : " products available");
      document.getElementById("checkoutNoProducts").hidden = visible.length > 0;
      if (!visible.length)
        document.getElementById("checkoutNoProducts").textContent =
          available.length
            ? "No products match your search."
            : "All products are out of stock. Restock to continue.";
      grid.replaceChildren();
      visible.forEach(function (product) {
        const card = document.createElement("button");
        card.type = "button";
        const availableQuantity = checkoutAvailableQuantity(product);
        const outOfStock = availableQuantity < 1;
        card.className =
          "checkout-product-card" + (outOfStock ? " out-of-stock" : "");
        card.disabled = outOfStock;
        const image = document.createElement("span");
        image.className = "checkout-product-image";
        if (product.photo) {
          const photo = document.createElement("img");
          photo.src = product.photo;
          photo.alt = "";
          image.appendChild(photo);
        } else image.textContent = "▱";
        const details = document.createElement("span");
        details.className = "checkout-product-details";
        const name = document.createElement("strong");
        name.textContent = product.name;
        const meta = document.createElement("small");
        meta.textContent =
          product.category + " · " + availableQuantity + " available";
        const price = document.createElement("b");
        price.textContent = moneyCents(
          Number.isInteger(product.priceCents)
            ? product.priceCents
            : Math.round(Number(product.price || 0) * 100),
        );
        details.append(name, meta, price);
        const add = document.createElement("span");
        add.className = "checkout-add-mark";
        add.textContent = cart.has(product.id)
          ? "＋ " + cart.get(product.id)
          : "＋ Add";
        card.append(image, details, add);
        card.addEventListener("click", function () {
          const line = cart.get(product.id) || { id: product.id, quantity: 0 };
          if (line.quantity < availableQuantity) line.quantity++;
          cart.set(product.id, line);
          renderProducts();
          renderCart();
        });
        grid.appendChild(card);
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
        if (!product || availableQuantity <= 0) {
          cart.delete(entry[0]);
          return;
        }
        entry[1].quantity = Math.min(
          entry[1].quantity,
          availableQuantity,
        );
        const unitCents = Number.isInteger(product.priceCents)
          ? product.priceCents
          : Math.round(Number(product.price || 0) * 100);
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
          moneyCents(unitCents) + " each · " + availableQuantity + " available";
        info.append(name, price);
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
        quantity.max = String(availableQuantity);
        quantity.value = String(entry[1].quantity);
        quantity.setAttribute("aria-label", product.name + " quantity");
        const plus = document.createElement("button");
        plus.type = "button";
        plus.textContent = "+";
        plus.setAttribute(
          "aria-label",
          "Increase " + product.name + " quantity",
        );
        plus.disabled = entry[1].quantity >= availableQuantity;
        minus.addEventListener("click", function () {
          if (entry[1].quantity <= 1) cart.delete(product.id);
          else entry[1].quantity--;
          renderCart();
          renderProducts();
        });
        plus.addEventListener("click", function () {
          if (entry[1].quantity < availableQuantity) entry[1].quantity++;
          renderCart();
          renderProducts();
        });
        quantity.addEventListener("change", function () {
          const next = Number(quantity.value);
          if (
            !Number.isInteger(next) ||
            next < 1 ||
            next > availableQuantity
          ) {
            notify(
              "Enter a whole quantity from 1 to " + availableQuantity + ".",
            );
            quantity.value = String(entry[1].quantity);
            return;
          }
          entry[1].quantity = next;
          renderCart();
          renderProducts();
        });
        controls.append(minus, quantity, plus);
        const amount = document.createElement("b");
        amount.className = "checkout-line-total";
        amount.textContent = moneyCents(lineTotal);
        row.append(info, controls, amount);
        items.appendChild(row);
      });
      if (!cart.size) {
        const empty = document.createElement("p");
        empty.className = "checkout-cart-empty";
        empty.textContent = "Select a product to add it to this checkout.";
        items.appendChild(empty);
      }
      window.inventoryCartCount = count;
      document.getElementById("checkoutTotal").textContent = moneyCents(total);
      document.getElementById("completeCheckout").disabled = count === 0;
    }
    search.addEventListener("input", renderProducts);
    category.addEventListener("change", renderProducts);
    window.addEventListener("townmart:products-updated", function () {
      renderProducts();
      renderCart();
    });
    document
      .getElementById("clearCheckout")
      .addEventListener("click", function () {
        cart.clear();
        renderProducts();
        renderCart();
      });
    let checkoutSubmitting = false;
    document
      .getElementById("completeCheckout")
      .addEventListener("click", async function () {
        if (checkoutSubmitting || !cart.size) return;
        checkoutSubmitting = true;
        const button = document.getElementById("completeCheckout");
        button.disabled = true;
        const result = await createSale(
          Array.from(cart.entries()).map(function (entry) {
            return { id: entry[0], quantity: entry[1].quantity };
          }),
        );
        checkoutSubmitting = false;
        if (!result.ok) {
          notify(result.error);
          button.disabled = false;
          return;
        }
        cart.clear();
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
      Object.assign({}, defaultProfile, read(keys.profile, {})),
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
        const localOnlySales = (business.sales || []).filter(function (sale) {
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
        const localOnlyHistory = (business.history || []).filter(function (entry) {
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
    const views = Array.from(document.querySelectorAll("[data-panel-view]"));
    if (!views.length) return;
    const buttons = Array.from(
      document.querySelectorAll("[data-panel-target]"),
    );
    const accountsList = document.getElementById("accountList");
    const accountEmpty = document.getElementById("emptyAccounts");
    const requestList = document.getElementById("requestList");
    const requestEmpty = document.getElementById("emptyRequests");
    let remoteRequests = null;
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

    function showView(viewId, updateHash) {
      const target = document.getElementById(viewId) ? viewId : "accountsView";
      views.forEach(function (view) {
        const active = view.id === target;
        view.hidden = !active;
        view.classList.toggle("active", active);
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
      }
    }
    window.addEventListener("townmart:business-data-updated", function () {
      const reports = document.getElementById("reportsView");
      if (reports && !reports.hidden) renderReport();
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
      document.getElementById("reportPeriodLabel").textContent = rangeLabel;
      document.getElementById("salesPeriodCaption").textContent =
        "Sales " + (current ? "this " + periodName : "for " + rangeLabel);
      document.getElementById("salesPeriodPrevious").disabled = false;
      document.getElementById("salesPeriodNext").disabled = current;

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
      document.getElementById("reportTotalSales").textContent = moneyCents(
        Math.round(totalSales * 100),
      );
      document.getElementById("reportTotalOrders").textContent = String(
        orderIds.size,
      );
      document.getElementById("reportSummaryText").textContent = sales.length
        ? "Average order value: " +
          moneyCents(Math.round((totalSales / orderIds.size) * 100))
        : "No checkout sales recorded for this period yet.";

      const totals = new Map();
      sales.forEach(function (sale) {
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
      rows.replaceChildren();
      ranked.slice(0, 8).forEach(function (product, index) {
        const row = document.createElement("tr");
        [
          String(index + 1),
          product.name,
          String(product.quantity),
          moneyCents(Math.round(product.amount * 100)),
        ].forEach(function (value) {
          const cell = document.createElement("td");
          cell.textContent = value;
          row.appendChild(cell);
        });
        rows.appendChild(row);
      });
      document.getElementById("topSellingEmpty").hidden = ranked.length > 0;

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
      document.getElementById("salesGraphEmpty").hidden = sales.length > 0;
      try {
        renderBestDay();
      } catch (err) {
        console.error("Best-day render failed:", err);
      }
    }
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

    document
      .getElementById("bestDayRange")
      .addEventListener("change", renderBestDay);
    document
      .getElementById("bestDayProduct")
      .addEventListener("change", renderBestDay);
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
        return (account.name + " " + account.email + " " + account.role)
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
        row.className = "account-row";
        const avatar = document.createElement("span");
        avatar.className = "account-row-avatar";
        avatar.textContent = initials(account.name);
        const identity = document.createElement("div");
        identity.className = "account-identity";
        const name = document.createElement("strong");
        name.textContent = account.name;
        const email = document.createElement("small");
        email.textContent = account.email;
        const username = document.createElement("small");
        username.textContent = "@" + (account.username || "");
        identity.append(name, email, username);
        const role = document.createElement("span");
        role.className = "account-role";
        role.textContent = account.role;
        const stateButton = document.createElement("button");
        stateButton.type = "button";
        stateButton.className = "button button-soft account-state-button";
        stateButton.textContent =
          account.active === false ? "Enable" : "Disable";
        stateButton.addEventListener("click", async function () {
          stateButton.disabled = true;
          const result = await setAccountActive(account.id, account.active === false);
          stateButton.disabled = false;
          if (!result.ok) {
            notify(result.error);
            return;
          }
          renderAccounts();
          notify(
            account.active === false ? "Account enabled." : "Account disabled.",
          );
        });
        const resetButton = document.createElement("button");
        resetButton.type = "button";
        resetButton.className = "button button-soft";
        resetButton.textContent = "Reset password";
        resetButton.addEventListener("click", function () {
          const nextPassword = window.prompt(
            "Enter a new password (at least 8 characters):",
          );
          if (nextPassword === null) return;
          const result = resetStaffPassword(account.id, nextPassword);
          if (!result.ok) {
            notify(result.error);
            return;
          }
          notify("Password reset.");
        });
        row.append(avatar, identity, role, stateButton, resetButton);
        accountsList.appendChild(row);
      });
    }

    function renderBusinessList() {
      const list = document.getElementById("businessSettingsList");
      if (!list) return;
      list.replaceChildren();
      Object.values(getState().businesses).forEach(function (business) {
        const row = document.createElement("div");
        row.className = "business-setting-row";
        const info = document.createElement("div");
        const name = document.createElement("strong");
        name.textContent = business.name;
        const date = document.createElement("small");
        date.textContent =
          "Created " +
          new Intl.DateTimeFormat("en-US", {
            timeZone: "Asia/Manila",
            month: "short",
            day: "numeric",
            year: "numeric",
          }).format(new Date(business.createdAt));
        info.append(name, date);
        const rename = document.createElement("button");
        rename.type = "button";
        rename.className = "button button-soft";
        rename.textContent = "Rename";
        rename.addEventListener("click", async function () {
          const value = window.prompt(
            "Rename business (2–40 characters):",
            business.name,
          );
          if (value === null) return;
          const nextName = value.trim();
          if (nextName.length < 2 || nextName.length > 40) {
            notify("Business names must be 2 to 40 characters.");
            return;
          }
          if (
            Object.values(getState().businesses).some(function (item) {
              return (
                item.id !== business.id &&
                item.name.toLowerCase() === nextName.toLowerCase()
              );
            })
          ) {
            notify("That business name is already in use.");
            return;
          }
          rename.disabled = true;
          const result = await renameBusiness(business.id, nextName);
          rename.disabled = false;
          if (!result.ok) {
            notify(result.error);
            return;
          }
          renderBusinessList();
          updateBusinessControls();
          notify("Business renamed.");
        });
        row.append(info, rename);
        list.appendChild(row);
      });
    }
    function updateBusinessControls() {
      const state = getState();
      document
        .querySelectorAll(".business-switcher")
        .forEach(function (select) {
          const selected = activeBusinessId();
          select.replaceChildren();
          Object.values(state.businesses).forEach(function (business) {
            const option = document.createElement("option");
            option.value = business.id;
            option.textContent = business.name + " ▼";
            select.appendChild(option);
          });
          select.value = selected;
        });
      document
        .querySelectorAll(".brand span:last-child")
        .forEach(function (node) {
          node.textContent = getActiveBusiness().name;
        });
      document.querySelectorAll(".brand-seal").forEach(function (node) {
        node.style.backgroundColor = getActiveBusiness().accent || "";
      });
      const store = document.getElementById("productStoreInput");
      if (store) {
        store.replaceChildren();
        const option = document.createElement("option");
        option.value = getActiveBusiness().name;
        option.textContent = getActiveBusiness().name;
        store.appendChild(option);
      }
    }

    function refreshProfileForm() {
      const profile = Object.assign({}, defaultProfile, read(keys.profile, {}));
      profileNameInput.value = profile.name;
      profileEmailInput.value = profile.email;
      profilePhoto = profile.photo || "";
      setAvatar(profilePhotoPreview, profile);
    }

    buttons.forEach(function (button) {
      button.addEventListener("click", function () {
        showView(button.dataset.panelTarget, true);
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
    function renderAccountBusinessOptions() {
      const container = document.getElementById("accountBusinessOptions");
      container.replaceChildren();
      Object.values(getState().businesses).forEach(function (business) {
        const label = document.createElement("label");
        label.className = "business-check-option";
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.name = "assignedBusiness";
        checkbox.value = business.id;
        checkbox.checked = business.id === activeBusinessId();
        const text = document.createElement("span");
        text.textContent = business.name;
        label.append(checkbox, text);
        container.appendChild(label);
      });
    }
    function openAccountDialog() {
      document.getElementById("accountForm").reset();
      document.getElementById("accountFormError").textContent = "";
      document.getElementById("accountPasswordInput").type = "password";
      document.getElementById("accountConfirmPasswordInput").type = "password";
      renderAccountBusinessOptions();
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
        const accounts = read(keys.accounts, []);
        if (!/^[^\s]{3,20}$/.test(username))
          error.textContent =
            "Username must be 3 to 20 characters with no spaces.";
        else if (
          accounts.some(function (account) {
            return (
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
            return (account.email || "").toLowerCase() === email.toLowerCase();
          })
        )
          error.textContent = "That email address is already in use.";
        else if (password.length < 8)
          error.textContent = "Password must be at least 8 characters.";
        else if (password !== confirm)
          error.textContent = "Passwords do not match.";
        else if (!businesses.length)
          error.textContent =
            "Assign this staff account to at least one business.";
        else if (!name) error.textContent = "Enter the staff member's name.";
        if (error.textContent) {
          button.disabled = false;
          return;
        }
        const result = await createStaffAccount({
          username: username,
          name: name,
          email: email,
          password: password,
          role: document.getElementById("accountRoleSelect").value || "Staff",
          businessIds: businesses,
        });
        if (!result.ok) {
          error.textContent = result.error;
          button.disabled = false;
          return;
        }
        button.disabled = false;
        accountDialog.close();
        renderAccounts();
        notify("Staff account created.");
      });
    document
      .getElementById("accountSearchInput")
      .addEventListener("input", renderAccounts);
    document
      .getElementById("createAccountButton")
      .addEventListener("click", openAccountDialog);
    document
      .getElementById("emptyCreateAccountButton")
      .addEventListener("click", openAccountDialog);
    document
      .getElementById("addBusinessButton")
      .addEventListener("click", function () {
        document.getElementById("businessForm").reset();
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
    document
      .getElementById("businessForm")
      .addEventListener("submit", async function (event) {
        event.preventDefault();
        const button = document.getElementById("saveBusinessButton");
        if (button.disabled) return;
        button.disabled = true;
        const name = document.getElementById("businessNameInput").value.trim();
        const error = document.getElementById("businessFormError");
        error.textContent = "";
        if (name.length < 2 || name.length > 40)
          error.textContent = "Business names must be 2 to 40 characters.";
        else if (
          Object.values(getState().businesses).some(function (business) {
            return business.name.toLowerCase() === name.toLowerCase();
          })
        )
          error.textContent = "That business name is already in use.";
        if (error.textContent) {
          button.disabled = false;
          return;
        }
        const result = await createBusiness(
          name,
          document.getElementById("businessAccentInput").value,
        );
        if (!result.ok) {
          error.textContent = result.error;
          button.disabled = false;
          return;
        }
        updateBusinessControls();
        renderBusinessList();
        renderAccountBusinessOptions();
        button.disabled = false;
        document.getElementById("businessDialog").close();
        notify("Business added.");
      });
    document
      .getElementById("resetDemoDataButton")
      .addEventListener("click", function () {
        if (
          !window.confirm(
            "Reset demo data? This removes businesses, items, sales, accounts, and history saved in this browser.",
          )
        )
          return;
        const result = resetDemoData();
        if (!result.ok) {
          notify(result.error);
          return;
        }
        renderBusinessList();
        renderAccounts();
        updateBusinessControls();
        notify("Demo data reset.");
      });

    function renderRequests() {
      const input = document.getElementById("requestSearchInput");
      const requests = remoteRequests || read("townMartRequests", []);
      const query = input.value.trim().toLowerCase();
      const matches = requests.filter(function (request) {
        return (request.name + " " + request.product + " " + request.status)
          .toLowerCase()
          .includes(query);
      });
      requestList.replaceChildren();
      requestEmpty.hidden = matches.length > 0;
      matches.forEach(function (request) {
        const row = document.createElement("article");
        row.className = "request-row";
        const header = document.createElement("div");
        header.className = "request-row-header";
        const name = document.createElement("strong");
        name.textContent = request.name;
        const date = document.createElement("time");
        date.textContent = request.date && Number.isFinite(new Date(request.date).getTime())
          ? new Date(request.date).toLocaleString()
          : "Just now";
        const queue = document.createElement("span");
        queue.className = "request-queue-number";
        queue.textContent = request.queueNumber ? "Request #" + request.queueNumber : "Staff request";
        header.append(name, queue, date);
        const body = document.createElement("div");
        body.className = "request-row-body";
        body.id = "requestDetails_" + request.id;
        if (request.photo) {
          body.classList.add("has-photo");
          const photo = document.createElement("img");
          photo.className = "request-photo-thumb";
          photo.src = request.photo;
          photo.alt = "Photo attached to request from " + request.name;
          photo.loading = "lazy";
          body.appendChild(photo);
        }
        const text = document.createElement("p");
        text.textContent = request.type + ": " + request.product;
        body.appendChild(text);
        const actions = document.createElement("div");
        actions.className = "request-actions";
        const detailsToggle = document.createElement("button");
        detailsToggle.type = "button";
        detailsToggle.className = "button button-soft request-details-toggle";
        detailsToggle.textContent = "Details";
        detailsToggle.setAttribute("aria-expanded", "false");
        detailsToggle.setAttribute("aria-controls", body.id);
        detailsToggle.addEventListener("click", function () {
          const expanded = row.classList.toggle("is-expanded");
          detailsToggle.textContent = expanded ? "Hide" : "Details";
          detailsToggle.setAttribute("aria-expanded", String(expanded));
        });
        actions.appendChild(detailsToggle);
        if (request.status === "pending") ["Approve", "Deny"].forEach(function (label) {
          const action = document.createElement("button");
          action.type = "button";
          action.className = "button " + (label === "Approve" ? "button-soft" : "button-cancel");
          action.textContent = label;
          action.addEventListener("click", async function () {
            action.disabled = true;
            const status = label.toLowerCase();
            try {
              if (remoteRequests && typeof window.resolveRequestInFirestore === "function") {
                await window.resolveRequestInFirestore(activeBusinessId(), request.id, status);
              } else {
                request.status = status;
                write("townMartRequests", requests.map(function (item) { return item.id === request.id ? request : item; }));
                renderRequests();
              }
              notify(label === "Approve" ? "Request approved." : "Request denied.");
            } catch (error) {
              action.disabled = false;
              notify(error.message || "Could not update the request. Refresh and try again.");
            }
          });
          actions.appendChild(action);
        });
        const status = document.createElement("span");
        status.className = "request-status-badge";
        status.textContent = request.status === "pending" ? "Pending" : request.status;
        row.append(header, body, status, actions);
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
          if (arrived) notify("New staff request from " + arrived.name + ".");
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
          profilePhoto = String(reader.result || "");
          const current = {
            name: profileNameInput.value || defaultProfile.name,
            photo: profilePhoto,
          };
          setAvatar(profilePhotoPreview, current);
        };
        reader.readAsDataURL(file);
      });
    profileForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const profile = {
        name: profileNameInput.value.trim(),
        email: profileEmailInput.value.trim(),
        photo: profilePhoto,
      };
      if (!profile.name) {
        profileNameInput.focus();
        return;
      }
      if (write(keys.profile, profile)) {
        document.getElementById("profileSaveMessage").textContent =
          "Saved on this browser.";
        updateSharedProfile();
        notify("Profile settings saved.");
      }
    });
    const preferences = Object.assign(
      { compactCards: false, lowStockThreshold: 5 },
      read(keys.preferences, {}),
    );
    const compact = document.getElementById("compactCardsInput");
    const threshold = document.getElementById("lowStockThresholdInput");
    compact.checked = Boolean(preferences.compactCards);
    threshold.value = String(preferences.lowStockThreshold);
    function savePreferences() {
      preferences.compactCards = compact.checked;
      preferences.lowStockThreshold = Math.max(
        0,
        Math.floor(Number(threshold.value) || 0),
      );
      write(keys.preferences, preferences);
    }
    compact.addEventListener("change", savePreferences);
    threshold.addEventListener("change", savePreferences);
    refreshProfileForm();
    updateSharedProfile();
    renderAccounts();
    renderBusinessList();
    updateBusinessControls();
    document
      .getElementById("requestSearchInput")
      .dispatchEvent(new Event("input"));
    showView(location.hash.slice(1) || "accountsView", false);
  }

  function bootApplication() {
  const pageName = location.pathname.split("/").pop().toLowerCase();
  // The owner console has its own access gate and must load without a
  // staff/admin session. It is intentionally not linked from other pages.
  if (pageName === "owner.html") {
    initOwner();
    return;
  }
  const currentUser = protectRoute();
  if (document.body.classList.contains("login-body")) {
    initLogin();
    return;
  }
  if (!currentUser) return;
  if (
    ["", "index.html"].includes(
      location.pathname.split("/").pop().toLowerCase(),
    )
  ) {
    location.replace(
      currentUser.role === "Admin" ? "dashboard.html" : "StaffDashboard.html",
    );
    return;
  }
  window.addEventListener("storage", function (event) { if (event.key === stateKey) memoryState = null; });
  addAppChrome(currentUser);
  updateSharedProfile();
  syncActiveBusinessProducts();
  initStaffDashboard();
  initStaffRequest();
  initInventory();
  initProducts();
  initCheckout();
  initHistory();
  initPanel();
  }

  const firebaseExpected = Array.from(document.scripts).some(function (script) {
    return script.type === "module" && script.src.includes("firebase.js");
  });
  if (!firebaseExpected || window.townMartFirebaseReady) {
    bootApplication();
  } else {
    let booted = false;
    const start = function () {
      if (booted) return;
      booted = true;
      bootApplication();
    };
    window.addEventListener("townmart-firebase-ready", start, { once: true });
    window.setTimeout(start, 3000);
  }
})();
