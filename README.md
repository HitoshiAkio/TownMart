# Inventory System Prototype

This repository contains a browser-based inventory prototype. Pages are plain HTML, `styles.css` provides the shared design, `app.js` provides page behavior and the local demo data layer, and `mock-data.js` seeds the sample businesses and admin account.

## Run with Live Server

1. Open this folder as the Live Server workspace.
2. Start Live Server from `index.html` (the login page), not from a protected staff page.
3. Choose **Admin login** or **Staff login**, then sign in with the corresponding account.
4. Admins can create staff or manager accounts in **Admin Panel → Accounts**. Sign out before testing a different account. The browser stores demo data per origin, so use the same Live Server URL/port for every page.

Seeded admin demo login: username `adminTM`, password `adminadmin123`. This is demonstration-only and must be replaced before production.

Staff routes are `StaffDashboard.html`, `StaffRequest.html`, and `StaffSettings.html`. They require a signed-in Staff or Manager account. Admin accounts are redirected to the admin dashboard; staff accounts are redirected to their staff dashboard after login. Direct access to a protected route without a session redirects to `index.html`.

## Owner console (Admin account creation)

Admin accounts are created in a separate, unlinked owner console rather than in the normal Admin Panel.

1. Open `owner.html` directly (it is not linked from the login, Admin Panel, or staff pages).
2. Enter the owner access code from `owner-config.js` (default `TM-OWNER-9F3C7A1E`). Change it before sharing or deploying the site.
3. Create Admin accounts, or enable/disable/reset passwords for existing admins. Unlocking lasts for `unlockMinutes` (default 30) in that browser tab.
4. The normal Admin Panel account list still shows only Staff and Manager accounts, so admins cannot be created from there.

For production, host `owner.html` on its own domain/subdomain and replace the client-side access code with a server-side owner credential. The code in `owner-config.js` is downloaded by the browser and is not a real authorization boundary.

## Firebase accounts (cross-device sign-in)

Account creation is connected to Firebase Auth, so an account made in the Admin Panel or the owner console can be used from another browser or device.

1. Creating an account calls `createUserWithEmailAndPassword` and then writes the profile (username, name, email, role, business IDs, active flag) to the `accounts` collection in Firestore, keyed by the new Auth UID.
2. Creation runs on a **secondary Firebase app instance** (`account-ops` in `firebase.js`) so the owner/admin who is creating the account is not signed out of their own session.
3. Login tries Firebase Auth first. If the email has no local record on this device — because the account was created elsewhere — the profile is read back from `accounts/{uid}` and registered locally before the session opens.
4. If Firebase rejects the credentials, login falls back to the local demo path, which accepts **either the username or the email address**.

Required Firebase setup:

- **Authentication → Sign-in method → Email/Password** must be enabled, otherwise creation fails with `auth/operation-not-allowed`.
- **Authentication → Settings → Authorized domains** must include the domain serving the site (including the Live Server port you are using).
- **Firestore rules** must allow reading and writing the `accounts` collection. Rules are read/written from the client with the user signed out, so they need to permit it; the app logs a warning and continues with a local-only account when the profile write is rejected.

Known limits: password resets (`resetStaffPassword`, `ownerResetAdminPassword`) still only change the local copy, because the Firebase client SDK cannot change another user's password; that needs a server/Admin SDK call. Existing accounts created before this change have no Auth user, so they keep working only through the local fallback login.

## Frontend and Backend Handoff

The current implementation uses browser `localStorage`; it is not real authentication or a secure authorization boundary. Replace the local functions in `app.js` with server API calls. The client currently stores businesses, users, products, sales, stock movements, requests, profile preferences, and activity history. Never trust a client-supplied role, price, business ID, stock quantity, or total on the server.

Suggested backend API mapping:

| UI action | Suggested endpoint | Expected server behavior |
| --- | --- | --- |
| Login/logout | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | Hash and verify passwords; issue/revoke a secure session; return role and allowed businesses. |
| Create or manage staff | `GET/POST /api/users`, `PATCH /api/users/{id}`, `POST /api/users/{id}/password-reset` | Admin-only; validate unique username/email and business assignments; store password hashes. |
| Read/add/edit/remove products | `GET/POST /api/businesses/{businessId}/products`, `PATCH/DELETE /api/products/{id}` | Enforce the authenticated user's business and permission scope. |
| Restock/deduct stock | `POST /api/products/{id}/stock-movements` | Validate positive integer quantity and write stock + immutable movement in one transaction. |
| Complete checkout | `POST /api/businesses/{businessId}/sales` | Recompute prices and totals on the server; lock/check stock; write sale and deduct stock atomically. |
| History and reports | `GET /api/businesses/{businessId}/history`, `GET /api/businesses/{businessId}/reports` | Filter and aggregate server-side; include actor, timestamp, action, and product/price snapshots. |
| Requests | `GET/POST /api/businesses/{businessId}/requests`, `PATCH /api/requests/{id}` | Staff can submit; authorized managers/admins can resolve; record decisions in audit history. |
| Businesses/preferences | `GET/POST /api/businesses`, `PATCH /api/businesses/{id}`, `GET/PATCH /api/businesses/{id}/preferences` | Restrict creation/rename/settings to admins; validate business access for all reads and writes. |

### Important DOM IDs

IDs are stable frontend hooks for the current forms, buttons, status messages, filters, and result containers. Keep IDs unique within a page. Backend code should call APIs from the corresponding submit/click handlers; it should not use DOM IDs as authorization checks.

#### Login — `index.html`

| ID | Purpose |
| --- | --- |
| `adminLoginModeButton`, `staffLoginModeButton` | Select the expected login role and update login copy. |
| `loginForm` | Login form submit target. |
| `loginEmail` | Username input (legacy ID retained). |
| `loginPassword`, `loginShowPassword` | Password input and show/hide toggle. |
| `loginError` | Login validation/error message. |
| `loginSubmitButton`, `loginSubmitLabel` | Disable while submitting and display current login mode. |
| `loginHeading`, `forgotPasswordLink` | Page heading and existing recovery link placeholder. |

#### Admin panel — `admin-panel.html`

**Accounts:** `panelAccountsNavButton`, `accountsView`, `createAccountButton`, `emptyCreateAccountButton`, `accountSearchInput`, `accountList`, `emptyAccounts`, `accountDialog`, `accountForm`, `accountNameInput`, `accountUsernameInput`, `accountEmailInput`, `accountRoleSelect`, `accountPasswordInput`, `accountConfirmPasswordInput`, `accountShowPassword`, `generateAccountPassword`, `accountBusinessOptions`, `accountFormError`, `closeAccountDialogButton`, `cancelAccountButton`, `saveAccountButton`.

**Requests:** `panelRequestsNavButton`, `requestsView`, `requestSearchInput`, `requestList`, `emptyRequests`.

**Reports:** `panelReportsNavButton`, `reportsView`, `salesPeriodPrevious`, `salesPeriodNext`, `refreshReportButton`, `reportTotalSales`, `reportTotalOrders`, `reportSummaryText`, `reportPeriodLabel`, `topSellingRows`, `topSellingEmpty`, `salesPeriodCaption`, `salesChart`, `salesGraphEmpty`, `bestDayRange`, `bestDayProduct`, `bestDayChart`, `bestDayLegend`, `bestDaySummary`, `bestDayEmpty`.

**Settings/businesses:** `panelSettingsNavButton`, `settingsView`, `profileSettingsForm`, `profilePictureInput`, `profilePicturePreview`, `profileNameInput`, `profileEmailInput`, `profileSaveMessage`, `saveProfileButton`, `compactCardsInput`, `lowStockThresholdInput`, `addBusinessButton`, `businessSettingsList`, `businessDialog`, `businessForm`, `businessNameInput`, `businessAccentInput`, `businessFormError`, `closeBusinessDialog`, `cancelBusinessButton`, `saveBusinessButton`, `resetDemoDataButton`.

Shared panel IDs: `panelSidebarAvatar`, `panelSidebarName`, `panelBackToInventoryLink`, `panelBackToDashboardLink`, `appToast`.

#### Staff pages

**`StaffDashboard.html`:** `staffDashboardBrandLink`, `staffInventoryNavLink`, `staffRequestNavLink`, `staffSettingsNavLink`, `staffInventory`, `staffUnitsTotal`, `staffStockNoticeTitle`, `staffStockNoticeText`, `staffInventoryHeading`, `staffInventorySearchInput`, `staffCategoryFilterSelect`, `openStaffProductButton`, `openStaffQrScannerLink`, `staffEmptyInventory`, `staffProductGrid`, `staffProductDialog`, `staffProductForm`, `staffProductHeading`, `closeStaffProductButton`, `staffProductName`, `staffProductCategory`, `staffProductPrice`, `staffProductStock`, `staffProductEmoji`, `staffProductError`, `cancelStaffProductButton`, `saveStaffProductButton`, `individualDeductionDialog`, `individualDeductionHeading`, `closeDeductionPreviewLink`, `deductionProductSelect`, `deductionQuantityInput`, `cancelDeductionLink`, `reviewDeductionLink`, `deductionConfirmDialog`, `deductionConfirmHeading`, `cancelDeductionConfirmLink`, `confirmDeductionPreviewLink`, `staffMultiSelectDialog`, `staffMultiSelectHeading`, `closeMultiSelectLink`, `multiSelectSearchInput`, `allProductsCategoryButton`, `foodCategoryButton`, `drinksCategoryButton`, `groceryCategoryButton`, `scanQrFromMultiSelectLink`, `cancelMultiSelectLink`, `confirmMultiSelectLink`, `staffQrScannerDialog`, `staffQrScannerHeading`, `closeStaffQrScannerLink`, `staffQrResultHeading`, `staffQrDeductionQuantityInput`, `confirmStaffQrDeductionButton`, `cancelStaffQrScannerLink`, `appToast`.

**`StaffRequest.html`:** `staffRequestBrandLink`, `requestInventoryNavLink`, `requestCurrentNavLink`, `requestSettingsNavLink`, `staffRequestHeading`, `staffRequestPhotoInput`, `staffRequestTypeSelect`, `staffRequestDetailsInput`, `resetStaffRequestButton`, `cancelStaffRequestLink`, `submitStaffRequestButton`, `appToast`.

**`StaffSettings.html`:** `staffSettingsBrandLink`, `settingsInventoryNavLink`, `settingsRequestNavLink`, `settingsCurrentNavLink`, `staffSettingsHeading`, `staffProfileHeading`, `staffProfilePicturePreview`, `staffProfilePictureInput`, `staffDisplayNameInput`, `staffEmailInput`, `saveStaffSettingsButton`, `staffPrefsHeading`, `staffLowStockReminderInput`, `staffRequestUpdatesInput`, `appToast`.

**`owner.html` (owner console):** `ownerGate`, `ownerUnlockForm`, `ownerAccessCode`, `ownerGateError`, `ownerUnlockButton`, `ownerConsole`, `ownerLockButton`, `ownerSuccessMessage`, `ownerAdminForm`, `ownerNameInput`, `ownerUsernameInput`, `ownerEmailInput`, `ownerPasswordInput`, `ownerConfirmPasswordInput`, `ownerShowPassword`, `ownerGeneratePassword`, `ownerBusinessOptions`, `ownerAdminError`, `ownerSaveAdminButton`, `ownerAdminList`, `ownerAdminEmpty`.

#### Products — `products.html`

| ID | Purpose |
| --- | --- |
| `openProductDialogButton` | Open the add product form. |
| `reportProductTotal`, `reportActiveTotal`, `reportOutTotal`, `reportLowStockTotal` | Product metric totals; low stock excludes zero stock and follows the configured threshold. |
| `productSearchInput`, `productCategoryFilter`, `productStatusFilter` | Catalog filters. |
| `removeSelectedProducts`, `selectedProductCount`, `selectAllProducts`, `productTableRows`, `productPageEmpty` | Bulk selection/actions and table rendering. |
| `productDialog`, `productForm`, `productDialogHeading`, `closeProductDialogButton`, `productNameInput`, `productCategoryInput`, `productStoreInput`, `productQuantityInput`, `productPriceInput`, `productPhotoInput`, `productPhotoPreview`, `productPhotoHint`, `resetProductPhotoButton`, `productFormMessage`, `cancelProductButton` | Add/edit product form and its feedback. |
| `addStockDialog`, `addStockForm`, `addStockHeading`, `closeAddStockButton`, `stockQuantityInput`, `stockProductCurrent`, `cancelAddStockButton` | Restock form and current quantity. |
| `removeProductsConfirm`, `removeProductsConfirmHeading`, `removeProductsConfirmText`, `cancelRemoveProducts`, `confirmRemoveProducts`, `appToast` | Bulk removal confirmation and feedback. |

#### Checkout, history, and inventory dashboard

**`checkout.html`:** `checkoutHeaderAvatar`, `checkoutSearch`, `checkoutCategory`, `checkoutProductGrid`, `checkoutProductCount`, `checkoutCartItems`, `checkoutTotal`, `clearCheckout`, `completeCheckout`, `checkoutNoProducts`, `appToast`.

**`history.html`:** `historyBrandLink`, `historyPanelNavLink`, `historyCheckoutNavLink`, `historyProductNavLink`, `historyCurrentNavLink`, `historyProfileLink`, `historyHeaderAvatar`, `historyHeading`, `historySearchInput`, `historyUserFilter`, `historyTypeSelect`, `historyDateFrom`, `historyDateTo`, `historyList`, `emptyHistory`, `historyLoadMore`, `appToast`.

**`dashboard.html`:** `dashboardBrandLink`, `panelNavLink`, `checkoutNavLink`, `productNavLink`, `historyNavLink`, `profileLink`, `headerAvatar`, `inventorySearchInput`, `categoryFilterSelect`, `inventoryGrid`, `productCountBadge`, `stockUnitCount`, `inventoryNotice`, `inventoryNoticeTitle`, `inventoryNoticeText`, `emptyInventory`, `emptyAddProductButton`, `multiSelectButton`, `selectedProductCount`, `removeProductButton`, `selectionTools`, `multiSelectQrButton`, `removeConfirmDialog`, `removeConfirmHeading`, `removeConfirmText`, `cancelRemoveButton`, `confirmRemoveButton`, `adminQrScannerDialog`, `closeAdminQrScannerButton`, `adminQrResultHeading`, `adminQrDeductionQuantityInput`, `confirmAdminQrDeductionButton`, `dismissAdminQrScannerButton`, `appToast`.

### Other frontend selectors and data fields

- Panel navigation buttons use `data-panel-target` values `accountsView`, `requestsView`, `settingsView`, and `reportsView`.
- Report period buttons use `data-sales-period` values `day`, `week`, `month`, and `year`.
- Product statuses rendered in the table are `Active`, `Low stock`, and `Out of stock`. The threshold comes from the business preference `lowStockThreshold` or a product's `lowStockThreshold` override.
- User records have `id`, `username`, `name`, `email`, `password` (demo only), `role`, `active`, and `businessIds`. Roles used by this prototype are `Admin`, `Manager`, and `Staff`.
- Products have `id`, `businessId`, `name`, `category`, `priceCents`, `quantity`, `lowStockThreshold`, and optional `photo`.
- Sales store `id`, `businessId`, `userId`, `userName`, `role`, `timestamp`, `items` with `nameSnapshot`/`unitPriceCents`/`qty`/`subtotalCents`, and `totalCents`.
- History records should preserve `id`, `businessId`, `userId`, `userName`, `role`, `action`, `details`, and `timestamp`.

## Security and data limitations

The demo credentials and browser storage are not safe for production. Implement authentication, hashed passwords, server-side role/business authorization, transaction-safe checkout/restocking, validated input, and append-only audit history before connecting a real inventory database. The browser's local storage can be edited by its user and can be cleared; it must never be treated as a source of truth.

The owner console gate is a UI separation only: `owner-config.js` is served to the browser, so the access code can be read, and the user list lives in local storage. Treat it as an organizational boundary, not a security boundary. In production, put the owner console on a separate domain and create Admin accounts through a server endpoint that verifies an owner-only credential.

The main prototype state is stored under `inventoryPrototypeData` (version 2); the active business and login session use `inventoryActiveBusiness` and `inventoryPrototypeSession`. `app.js` also reads legacy Town Mart keys to migrate existing browser data.
