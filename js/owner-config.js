/*
 * Owner console configuration.
 *
 * This code unlocks owner.html, where Admin accounts are created. Change it
 * before sharing or deploying the site, and do not reuse a real password.
 *
 * IMPORTANT: this file is served to the browser, so anyone who can open
 * owner-config.js can read the code. It only separates the owner console from
 * the normal portals; it is not real authorization. For production, host the
 * owner console on a separate domain and create admins through a server-side
 * owner credential (see README.md).
 */
window.INVENTORY_OWNER_CONFIG = {
  accessCode: "TM-OWNER-9F3C7A1E",
  unlockMinutes: 30,
};
