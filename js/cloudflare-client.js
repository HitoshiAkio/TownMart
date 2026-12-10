const API_BASE = "https://townmart-api.townmart-cloudflare-api.workers.dev";
const TOKEN_KEY = "townMartD1Session";
let token = "";

const userFrom = (user) => user ? { ...user, uid: user.uid || user.id } : null;
const businessFrom = (business) => ({
  ...business,
  categories: (business.categories || []).map((entry) => typeof entry === "string"
    ? { id: entry, businessId: business.id, name: entry }
    : entry),
  items: business.items || [], sales: business.sales || [],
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

window.signInWithEmailAndPassword = async function (_auth, username, password, role = "Owner") {
  const result = await api("/api/auth/login", "POST", { username, password, loginRole: role });
  token = result.token;
  localStorage.setItem(TOKEN_KEY, token);
  const me = await api("/api/auth/me");
  authFacade.currentUser = { ...(me.profile || {}), ...userFrom(me.user) };
  authFacade.businesses = (me.businesses || []).map(businessFrom);
  authFacade.activeBusinessId = me.activeBusinessId || "";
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

async function useBusiness(businessId) {
  if (!businessId) return;
  await api("/api/session/business", "POST", { businessId });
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
    try { await api("/api/businesses/" + encodeURIComponent(business.id)); await api("/api/businesses/" + encodeURIComponent(business.id), "PATCH", { name: business.name, accent: business.accent || "", photo: business.photo || "" }); }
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

window.loadProductsFromFirestore = async function (businessId) {
  await useBusiness(businessId);
  const result = await api("/api/products");
  return result.products || [];
};
window.subscribeProductsFromFirestore = function (businessId, onUpdate, onError) {
  let stopped = false;
  const refresh = () => window.loadProductsFromFirestore(businessId).then(onUpdate).catch((error) => onError?.(error));
  refresh(); const timer = setInterval(refresh, 12000);
  return () => { stopped = true; clearInterval(timer); void stopped; };
};
window.subscribeSalesFromFirestore = function (businessId, onUpdate, onError) {
  let timer;
  const refresh = async () => { try { await useBusiness(businessId); onUpdate((await api("/api/sales")).sales || []); } catch (error) { onError?.(error); } };
  refresh(); timer = setInterval(refresh, 15000); return () => clearInterval(timer);
};
window.subscribeHistoryFromFirestore = function (businessId, onUpdate, onError) {
  const refresh = async () => { try { await useBusiness(businessId); onUpdate((await api("/api/history")).entries || []); } catch (error) { onError?.(error); } };
  refresh(); const timer = setInterval(refresh, 15000); return () => clearInterval(timer);
};
window.subscribeRequestsFromFirestore = function (businessId, onUpdate, onError) {
  const refresh = async () => { try { await useBusiness(businessId); onUpdate((await api("/api/requests")).requests || []); } catch (error) { onError?.(error); } };
  refresh(); const timer = setInterval(refresh, 15000); return () => clearInterval(timer);
};
window.createProductInFirestore = async function (businessId, product) {
  await useBusiness(businessId);
  return (await api("/api/businesses/" + encodeURIComponent(businessId) + "/products", "POST", product)).product;
};
window.saveProductToFirestore = async function (businessId, product) {
  await useBusiness(businessId);
  const current = await api("/api/businesses/" + encodeURIComponent(businessId));
  const exists = (current.business?.items || []).some((item) => item.id === product.id);
  if (exists) return (await api("/api/products/" + encodeURIComponent(product.id), "PATCH", product)).product;
  return (await api("/api/businesses/" + encodeURIComponent(businessId) + "/products", "POST", product)).product;
};
window.updateProductMetadataInFirestore = async function (_businessId, product) {
  const result = await api("/api/products/" + encodeURIComponent(product.id), "PATCH", product);
  return result.product;
};
window.deleteProductFromFirestore = async function (_businessId, productId) {
  return api("/api/products/" + encodeURIComponent(productId), "DELETE");
};
window.changeProductStockInFirestore = async function (_businessId, productId, delta, details = {}) {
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
window.commitSaleToFirestore = async function (businessId, cartLines, saleBase) {
  const result = await api("/api/businesses/" + encodeURIComponent(businessId) + "/sales", "POST", {
    id: saleBase.id, items: cartLines.map((line) => ({ itemId: line.id, qty: line.quantity })),
  });
  return { sale: result.sale, products: [] };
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

window.getProducts = window.loadProductsFromFirestore;
window.getProductsLive = window.subscribeProductsFromFirestore;
window.addProduct = window.saveProductToFirestore;
window.updateProductMetadataInFirestore = window.updateProductMetadataInFirestore;
window.townMartFirebaseReady = true;
window.dispatchEvent(new Event("townmart-firebase-ready"));
