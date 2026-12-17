const API_BASE = "https://townmart-api.townmart-tism-api.workers.dev";
const TOKEN_KEY = "townMartD1Session";
let token = "";

const userFrom = (user) => user ? { ...user, uid: user.uid || user.id } : null;
const businessFrom = (business) => ({
  ...business,
  businessType: business.businessType || business.preferences?.businessType || "Store",
  categories: (business.categories || []).map((entry) => typeof entry === "string"
    ? { id: entry, businessId: business.id, name: entry }
    : entry),
  items: business.items || [], menuProducts: business.menuProducts || [], sales: business.sales || [],
  stockMovements: business.stockMovements || [], history: business.history || [],
  requests: business.requests || [],
  preferences: business.preferences || { compactCards: false, lowStockThreshold: 5 },
});

const authFacade = { currentUser: null, businesses: [], activeBusinessId: "" };
window.auth = authFacade;

async function api(path, method = "GET", body, owner = false) {
  const ownerToken = owner ? (sessionStorage.getItem("inventoryOwnerApiToken") || "") : "";
  const response = await fetch(API_BASE + path, {
    method,
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...((owner ? ownerToken : token) ? { authorization: "Bearer " + (owner ? ownerToken : token) } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = response.status === 204 ? {} : await response.json();
  if (!response.ok) {
    const error = new Error(result.error || "Cloudflare request failed.");
    error.code = response.status === 401 ? "auth/invalid-credential" : "api/request-failed";
    error.status = response.status;
    throw error;
  }
  return result;
}

async function restoreD1Session() {
  try {
    token = localStorage.getItem(TOKEN_KEY) || "";
    if (token) {
      const result = await api("/api/auth/me");
      authFacade.currentUser = { ...(result.profile || {}), ...userFrom(result.user) };
      authFacade.businesses = (result.businesses || []).map(businessFrom);
      authFacade.activeBusinessId = result.activeBusinessId || "";
    }
  } catch (error) {
    token = "";
    authFacade.currentUser = null;
    authFacade.businesses = [];
    authFacade.activeBusinessId = "";
    localStorage.removeItem(TOKEN_KEY);
  }
}
window.townMartAuthReady = restoreD1Session();
window.townMartD1Ready = true;
window.townMartFirebaseReady = true;
window.dispatchEvent(new Event("townmart-firebase-ready"));

window.apiRequest = api;

window.signInWithEmailAndPassword = async function (_auth, username, password, role = "auto", workspace = "") {
  const result = await api("/api/auth/login", "POST", { username, password, loginRole: role, workspace });
  token = result.token;
  localStorage.setItem(TOKEN_KEY, token);
  const me = await api("/api/auth/me");
  authFacade.currentUser = { ...(me.profile || {}), ...userFrom(me.user) };
  authFacade.businesses = (me.businesses || []).map(businessFrom);
  authFacade.activeBusinessId = me.activeBusinessId || result.activeBusinessId || "";
  return authFacade.currentUser;
};
window.onAuthStateChanged = function (_auth, callback) {
  Promise.resolve(window.townMartAuthReady).then(() => callback(authFacade.currentUser));
  return function () {};
};
window.signOutCurrentAccount = async function () {
  try { if (token) await api("/api/auth/logout", "POST", {}); } finally {
    token = ""; authFacade.currentUser = null; localStorage.removeItem(TOKEN_KEY);
  }
  return true;
};
window.getAuthAccountProfile = async function (uid) {
  const result = await api("/api/auth/me");
  const user = { ...userFrom(result.user), ...(result.profile || {}) };
  if (uid && user?.uid !== String(uid)) return null;
  return user;
};
window.findAuthAccountProfile = async function (email) {
  const result = await api("/api/users");
  return (result.users || []).find((user) => String(user.email).toLowerCase() === String(email).toLowerCase()) || null;
};
window.findAuthAccountProfileByUsername = async function (username) {
  const result = await api("/api/users");
  return (result.users || []).find((user) => String(user.username).toLowerCase() === String(username).toLowerCase()) || null;
};
window.saveAuthAccountProfile = async function () { return true; };
window.updateAuthAccountProfile = async function (uid, updates) {
  const isSelf = !uid || String(uid) === String(authFacade.currentUser?.uid || "");
  if (isSelf) {
    const profileUpdates = {};
    if ("name" in updates) profileUpdates.name = updates.name;
    if ("photo" in updates) profileUpdates.photo = updates.photo;
    if (Object.keys(profileUpdates).length) await api("/api/profile", "PATCH", profileUpdates);
    const accountUpdates = { ...updates };
    delete accountUpdates.name;
    delete accountUpdates.photo;
    if (!Object.keys(accountUpdates).length) return true;
    const result = await api("/api/users/" + encodeURIComponent(uid), "PATCH", accountUpdates);
    return userFrom(result.user || result.account) || true;
  }
  const result = await api("/api/users/" + encodeURIComponent(uid), "PATCH", updates);
  return userFrom(result.user || result.account) || true;
};
window.updateManagedAccount = async function (uid, updates) {
  const result = await api("/api/users/" + encodeURIComponent(uid), "PATCH", updates);
  return userFrom(result.user || result.account) || true;
};
window.recordAuthAccountActivity = async function () { return true; };
window.requestPasswordResetCode = async function (email) {
  return api("/api/auth/forgot-password/request", "POST", { email });
};
window.verifyPasswordResetCode = async function (email, code, newPassword) {
  return api("/api/auth/forgot-password/verify", "POST", { email, code, newPassword });
};
window.sendAccountPasswordReset = async function (email, code, newPassword) {
  return api("/api/auth/forgot-password/verify", "POST", { email, code, newPassword });
};
window.changeOwnAccountPassword = async function (currentPassword, newPassword) {
  return api("/api/auth/change-password", "POST", { currentPassword, newPassword });
};
window.resetAuthAccountPassword = async function (uid, password) {
  return api("/api/users/" + encodeURIComponent(uid) + "/password-reset", "POST", { password });
};
window.verifyOwnAccountPassword = async function (password) {
  return api("/api/auth/verify-password", "POST", { password });
};
window.deleteAuthAccount = async function (uid, password) {
  return api("/api/users/" + encodeURIComponent(uid), "DELETE", { password });
};

let switchingBusinessPromise = null;
let switchingBusinessTarget = "";
async function useBusiness(businessId) {
  if (!businessId) return;
  if (String(authFacade.activeBusinessId || "") === String(businessId)) return;
  if (switchingBusinessPromise && switchingBusinessTarget === String(businessId)) {
    return switchingBusinessPromise;
  }
  switchingBusinessTarget = String(businessId);
  switchingBusinessPromise = api("/api/session/business", "POST", { businessId })
    .then(() => {
      authFacade.activeBusinessId = String(businessId);
    })
    .finally(() => {
      switchingBusinessPromise = null;
      switchingBusinessTarget = "";
    });
  return switchingBusinessPromise;
}
window.loadBusinessesFromFirestore = async function (businessIds = []) {
  const result = await api("/api/businesses");
  const wanted = new Set(businessIds || []);
  return (result.businesses || []).filter((business) => !wanted.size || wanted.has(business.id)).map(businessFrom);
};
window.listBusinessesFromFirestore = async function () {
  return window.loadBusinessesFromFirestore([]);
};
window.saveBusinessToFirestore = async function (business) {
  if (business.id) {
    try {
      await api("/api/businesses/" + encodeURIComponent(business.id));
      await api("/api/businesses/" + encodeURIComponent(business.id), "PATCH", {
        name: business.name,
        baseName: business.baseName || business.name,
        branchNumber: Number(business.branchNumber || 0) || 0,
        location: business.location || "",
        accent: business.accent || "",
        photo: business.photo || "",
        businessType: business.businessType || business.preferences?.businessType || "Store",
      });
    }
    catch (error) { if (error.status !== 404) throw error; await api("/api/businesses", "POST", business); }
  } else await api("/api/businesses", "POST", business);
  return true;
};
window.deleteBusinessFromFirestore = async function (businessId, password) {
  await api("/api/businesses/" + encodeURIComponent(businessId), "DELETE", password ? { password } : undefined);
  return true;
};

window.listManagedAccounts = async function () {
  const result = await api("/api/users");
  return (result.users || []).map(userFrom);
};
window.listBusinessStaffAccounts = async function (businessIds = []) {
  const ids = new Set(businessIds || []);
  return (await window.listManagedAccounts()).filter((user) => user.businessIds?.some((id) => ids.has(id)));
};
window.listAdminAccounts = async function () {
  const result = await api("/api/owner/admins", "GET", undefined, true);
  return (result.admins || []).map(userFrom);
};
window.createAuthAccount = async function (profile) {
  const result = await api("/api/users", "POST", profile);
  return { uid: result.user.id, email: result.user.email };
};

const productsInFlight = new Map();
const productsRecentCache = new Map();
function invalidateProductsCache(businessId) {
  if (businessId) productsRecentCache.delete(String(businessId));
  else productsRecentCache.clear();
}
window.loadProductsFromFirestore = async function (businessId, force = false) {
  const key = String(businessId || authFacade.activeBusinessId || "");
  const cached = !force && productsRecentCache.get(key);
  if (cached && (Date.now() - cached.at) < 1500) {
    return cached.data;
  }
  if (!force && productsInFlight.has(key)) {
    return productsInFlight.get(key);
  }
  const req = (async () => {
    await useBusiness(businessId);
    const result = await api("/api/products");
    const products = result.products || [];
    productsRecentCache.set(key, { at: Date.now(), data: products });
    return products;
  })().finally(() => {
    productsInFlight.delete(key);
  });
  productsInFlight.set(key, req);
  return req;
};
function createPoller(intervalMs, fetcher, onUpdate, onError) {
  let stopped = false;
  let inFlight = false;
  let lastSig = null;
  const run = async (force = false) => {
    if (stopped || inFlight) return;
    if (!force && typeof document !== "undefined" && document.hidden) return;
    inFlight = true;
    try {
      const data = await fetcher();
      if (stopped) return;
      let sig = "";
      try { sig = JSON.stringify(data); } catch { sig = String(Date.now()); }
      if (sig !== lastSig) {
        lastSig = sig;
        onUpdate(data);
      }
    } catch (error) {
      if (!stopped) onError?.(error);
    } finally {
      inFlight = false;
    }
  };
  run(true);
  const timer = setInterval(() => run(false), intervalMs);
  const onVis = () => { if (!document.hidden) run(false); };
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", onVis);
  return () => {
    stopped = true;
    clearInterval(timer);
    if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVis);
  };
}
window.subscribeProductsFromFirestore = function (businessId, onUpdate, onError) {
  return createPoller(20000, () => window.loadProductsFromFirestore(businessId), onUpdate, onError);
};
window.subscribeSalesFromFirestore = function (businessId, onUpdate, onError) {
  return createPoller(25000, async () => { await useBusiness(businessId); return (await api("/api/sales")).sales || []; }, onUpdate, onError);
};
window.subscribeHistoryFromFirestore = function (businessId, onUpdate, onError) {
  return createPoller(25000, async () => { await useBusiness(businessId); return (await api("/api/history")).entries || []; }, onUpdate, onError);
};
window.subscribeRequestsFromFirestore = function (businessId, onUpdate, onError) {
  return createPoller(25000, async () => { await useBusiness(businessId); return (await api("/api/requests")).requests || []; }, onUpdate, onError);
};
window.createProductInFirestore = async function (businessId, product) {
  invalidateProductsCache(businessId);
  await useBusiness(businessId);
  return (await api("/api/businesses/" + encodeURIComponent(businessId) + "/products", "POST", product)).product;
};
window.saveProductToFirestore = async function (businessId, product) {
  invalidateProductsCache(businessId);
  await useBusiness(businessId);
  const current = await api("/api/businesses/" + encodeURIComponent(businessId));
  const exists = (current.business?.items || []).some((item) => item.id === product.id);
  if (exists) return (await api("/api/products/" + encodeURIComponent(product.id), "PATCH", product)).product;
  return (await api("/api/businesses/" + encodeURIComponent(businessId) + "/products", "POST", product)).product;
};
window.updateProductMetadataInFirestore = async function (_businessId, product) {
  invalidateProductsCache(_businessId);
  const result = await api("/api/products/" + encodeURIComponent(product.id), "PATCH", product);
  return result.product;
};
window.deleteProductFromFirestore = async function (_businessId, productId) {
  invalidateProductsCache(_businessId);
  return api("/api/products/" + encodeURIComponent(productId), "DELETE");
};
window.changeProductStockInFirestore = async function (_businessId, productId, delta, details = {}) {
  invalidateProductsCache(_businessId);
  const payload = {
    quantity: Math.abs(Number(delta)),
    direction: details.direction || (Number(delta) < 0 ? "OUT" : "IN"),
    expiryDate: details.expiryDate || "",
  };
  if (details.lowStockThreshold !== undefined && details.lowStockThreshold !== "") {
    payload.lowStockThreshold = Number(details.lowStockThreshold);
  }
  if (details.reason) {
    payload.reason = String(details.reason).trim().slice(0, 160);
  }
  if (details.unitType) {
    payload.unitType = String(details.unitType).trim();
  }
  if (details.defectType) {
    payload.defectType = String(details.defectType).trim().slice(0, 60);
  }
  if (details.defectAction) {
    payload.defectAction = String(details.defectAction).trim().slice(0, 40);
  }
  if (details.defectRecommendedAction) {
    payload.defectRecommendedAction = String(details.defectRecommendedAction).trim().slice(0, 80);
  }
  if (details.defectDescription) {
    payload.defectDescription = String(details.defectDescription).trim().slice(0, 200);
  }
  if (details.supplierName) payload.supplierName = String(details.supplierName).trim().slice(0, 120);
  if (details.purchaseUnitType) payload.purchaseUnitType = String(details.purchaseUnitType).trim();
  if (details.itemsPerPack != null) payload.itemsPerPack = Number(details.itemsPerPack);
  if (details.unitCostCents != null) payload.unitCostCents = Number(details.unitCostCents);
  if (details.packCostCents != null) payload.packCostCents = Number(details.packCostCents);
  if (details.dozenCostCents != null) payload.dozenCostCents = Number(details.dozenCostCents);
  if (details.costPerUnitCents != null) payload.costPerUnitCents = Number(details.costPerUnitCents);
  const result = await api("/api/products/" + encodeURIComponent(productId) + "/stock-movements", "POST", payload);
  return result.product;
};
window.removeExpiredStockBatchInFirestore = async function (_businessId, productId, batchId = "", today = "", options = {}) {
  const allowExpiring = Boolean(options && options.allowExpiring);
  const fallbackQuantity = Number(options && options.quantity ? options.quantity : 0);
  try {
    const result = await api("/api/products/" + encodeURIComponent(productId) + "/remove-expired", "POST", {
      batchId: batchId || "",
      today: today || "",
      allowExpiring: allowExpiring,
    });
    return result;
  } catch (error) {
    if (allowExpiring && fallbackQuantity > 0 && (error.status === 400 || error.status === 404)) {
      const moved = await api("/api/products/" + encodeURIComponent(productId) + "/stock-movements", "POST", {
        quantity: fallbackQuantity,
        direction: "OUT",
        expiryDate: "",
      });
      return { product: moved.product, removedQuantity: fallbackQuantity };
    }
    throw error;
  }
};
window.moveCatalogStockToInventoryInFirestore = async function (_businessId, productId, quantity) {
  return (await api("/api/products/" + encodeURIComponent(productId) + "/catalog-movements", "POST", { quantity, direction: "TO_INVENTORY" })).product;
};
window.moveInventoryStockToProductsInFirestore = async function (_businessId, productId, quantity) {
  return (await api("/api/products/" + encodeURIComponent(productId) + "/catalog-movements", "POST", { quantity, direction: "TO_PRODUCTS" })).product;
};
window.loadMenuProductsFromD1 = async function (businessId) {
  const result = await api("/api/businesses/" + encodeURIComponent(businessId) + "/menu-products");
  return result.menuProducts || [];
};
window.saveMenuProductToD1 = async function (businessId, menuProduct, isEdit = false) {
  const base = "/api/businesses/" + encodeURIComponent(businessId) + "/menu-products";
  const result = isEdit && menuProduct.id
    ? await api(base + "/" + encodeURIComponent(menuProduct.id), "PATCH", menuProduct)
    : await api(base, "POST", menuProduct);
  return result.menuProduct;
};
window.deleteMenuProductFromD1 = async function (businessId, menuProductId) {
  await api("/api/businesses/" + encodeURIComponent(businessId) + "/menu-products/" + encodeURIComponent(menuProductId), "DELETE");
  return true;
};
window.commitSaleToFirestore = async function (businessId, cartLines, saleBase) {
  invalidateProductsCache(businessId);
  const result = await api("/api/businesses/" + encodeURIComponent(businessId) + "/sales", "POST", {
    id: saleBase.id,
    items: cartLines.map((line) => ({
      itemId: line.id,
      qty: line.quantity,
      ...(line.sellUnit ? { sellUnit: line.sellUnit } : {}),
      ...(line.isMenuProduct ? { isMenuProduct: true, menuProductId: line.menuProductId || line.id, sizeId: line.sizeId || "" } : {}),
    })),
  });
  return { sale: result.sale, products: [] };
};
window.saveBusinessPreferencesToFirestore = async function (businessId, prefs) {
  const result = await api("/api/businesses/" + encodeURIComponent(businessId) + "/preferences", "PATCH", prefs);
  return result.preferences;
};
window.saveRequestToFirestore = async function (businessId, request) {
  const result = await api("/api/businesses/" + encodeURIComponent(businessId) + "/requests", "POST", request);
  return result.request;
};
window.resolveRequestInFirestore = async function (_businessId, requestId, status) {
  await api("/api/requests/" + encodeURIComponent(requestId), "PATCH", { status }); return true;
};
window.saveHistoryToFirestore = async function (businessId, entry) {
  return api("/api/history", "POST", { ...entry, businessId });
};
window.clearBusinessDataFromFirestore = async function (businessId, kind, password) {
  const collection = ({ inventory: "products", products: "products", sales: "sales", reports: "sales", history: "history", requests: "requests", all: "all" })[kind];
  if (!collection) throw new Error("Choose a supported collection to clear.");
  return api("/api/businesses/" + encodeURIComponent(businessId) + "/data/" + collection, "DELETE", password ? { password } : undefined);
};

// ============================================================================
// Overhaul API Helpers (Trash, Undo, Held/Packing/Void/Refund, Suppliers, Sync, DB, Backups)
// ============================================================================
window.listTrashProducts = async function (businessId) {
  if (businessId) await useBusiness(businessId);
  const res = await api("/api/products/trash");
  return res.products || [];
};
window.restoreTrashProduct = async function (productId, businessId) {
  if (businessId) await useBusiness(businessId);
  return api("/api/products/" + encodeURIComponent(productId) + "/restore", "POST", {});
};
window.permanentDeleteProduct = async function (productId, businessId) {
  if (businessId) await useBusiness(businessId);
  return api("/api/products/" + encodeURIComponent(productId) + "/permanent", "DELETE");
};
window.listRecentActions = async function (businessId) {
  if (businessId) await useBusiness(businessId);
  const res = await api("/api/recent-actions");
  return res.actions || [];
};
window.undoRecentAction = async function (actionId, businessId) {
  if (businessId) await useBusiness(businessId);
  return api("/api/recent-actions/" + encodeURIComponent(actionId) + "/undo", "POST", {});
};
window.listHeldOrders = async function (status = "", businessId = "") {
  if (businessId) await useBusiness(businessId);
  const qs = status ? "?status=" + encodeURIComponent(status) : "";
  const res = await api("/api/held-orders" + qs);
  return res.orders || [];
};
window.saveHeldOrder = async function (order, businessId = "") {
  if (businessId) await useBusiness(businessId);
  const res = await api("/api/held-orders", "POST", order);
  return res.order;
};
window.updateHeldOrder = async function (orderId, updates, businessId = "") {
  if (businessId) await useBusiness(businessId);
  const res = await api("/api/held-orders/" + encodeURIComponent(orderId), "PATCH", updates);
  return res.order;
};
window.deleteHeldOrder = async function (orderId, businessId = "") {
  if (businessId) await useBusiness(businessId);
  return api("/api/held-orders/" + encodeURIComponent(orderId), "DELETE");
};
window.voidSale = async function (saleId, reason = "", restock = true, businessId = "") {
  if (businessId) await useBusiness(businessId);
  return api("/api/sales/" + encodeURIComponent(saleId) + "/void", "POST", { reason, restock });
};
window.refundSale = async function (saleId, payload = {}, businessId = "") {
  if (businessId) await useBusiness(businessId);
  return api("/api/sales/" + encodeURIComponent(saleId) + "/refund", "POST", payload);
};
window.updateSalePacking = async function (saleId, packingStatus, businessId = "") {
  if (businessId) await useBusiness(businessId);
  return api("/api/sales/" + encodeURIComponent(saleId) + "/packing", "PATCH", { packingStatus });
};
window.getProductPurchases = async function (productId, businessId = "") {
  if (businessId) await useBusiness(businessId);
  return api("/api/products/" + encodeURIComponent(productId) + "/purchases");
};
window.listPurchases = async function (businessId = "") {
  if (businessId) await useBusiness(businessId);
  return api("/api/purchases");
};
window.getStaffSalesReport = async function (range = "30", businessId = "") {
  if (businessId) await useBusiness(businessId);
  return api("/api/reports/staff-sales?range=" + encodeURIComponent(range));
};
window.syncOfflineOperations = async function (operations = [], businessId = "") {
  if (businessId) await useBusiness(businessId);
  return api("/api/sync", "POST", { operations });
};
window.listDbTables = async function () {
  const res = await api("/api/admin/db/tables");
  return res.tables || [];
};
window.queryDbTable = async function (tableName, { limit = 50, offset = 0, search = "" } = {}) {
  const qs = `?limit=${encodeURIComponent(limit)}&offset=${encodeURIComponent(offset)}&search=${encodeURIComponent(search)}`;
  return api("/api/admin/db/table/" + encodeURIComponent(tableName) + qs);
};
window.listCloudBackups = async function () {
  const res = await api("/api/admin/backups");
  return res.backups || [];
};
window.triggerCloudBackup = async function () {
  const res = await api("/api/admin/backups/trigger", "POST", {});
  return res.backup;
};
window.downloadCloudBackup = async function (backupId) {
  const res = await api("/api/admin/backups/" + encodeURIComponent(backupId) + "/download");
  return res.backup;
};

window.getProducts = window.loadProductsFromFirestore;
window.getProductsLive = window.subscribeProductsFromFirestore;
window.addProduct = window.saveProductToFirestore;
window.updateProductMetadataInFirestore = window.updateProductMetadataInFirestore;
window.townMartFirebaseReady = true;
window.dispatchEvent(new Event("townmart-firebase-ready"));
