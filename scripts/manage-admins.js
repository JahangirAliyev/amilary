// Create, promote, or revoke AMILARY admin accounts.
// Requires ../service-account-key.json (never committed — see .gitignore).
//
// Usage:
//   node scripts/manage-admins.js create <email> <password> <content_admin|super_admin>
//   node scripts/manage-admins.js revoke <email>
//   node scripts/manage-admins.js list

const admin = require("firebase-admin");
const serviceAccount = require("../service-account-key.json");

admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
const auth = admin.auth();
const db = admin.firestore();

async function create(email, password, role) {
  if (!["content_admin", "co_admin", "super_admin"].includes(role)) {
    throw new Error(`Role must be "content_admin", "co_admin", or "super_admin", got "${role}".`);
  }
  const user = await auth.createUser({ email, password });
  await auth.setCustomUserClaims(user.uid, { role });
  await db.collection("admins").doc(user.uid).set({
    email,
    role,
    disabled: false,
    autoDeleteOwnTrash: false,
    createdAt: admin.firestore.FieldValue.serverTimestamp()
  });
  console.log(`Created ${role}: ${email} (uid: ${user.uid})`);
  console.log("They can now log in at admin/index.html with this email/password.");
}

async function revoke(email) {
  const user = await auth.getUserByEmail(email);
  await auth.updateUser(user.uid, { disabled: true });
  await auth.revokeRefreshTokens(user.uid);
  await db.collection("admins").doc(user.uid).set({ disabled: true }, { merge: true });
  console.log(`Revoked access for ${email} — their account is disabled and all active sessions are invalidated.`);
}

async function list() {
  const snapshot = await db.collection("admins").get();
  if (snapshot.empty) {
    console.log("No admins yet.");
    return;
  }
  snapshot.forEach((doc) => {
    const d = doc.data();
    console.log(`${d.email} — ${d.role}${d.disabled ? " (DISABLED)" : ""}`);
  });
}

async function main() {
  const [, , command, ...args] = process.argv;
  if (command === "create") {
    const [email, password, role] = args;
    if (!email || !password || !role) {
      throw new Error("Usage: node scripts/manage-admins.js create <email> <password> <content_admin|super_admin>");
    }
    await create(email, password, role);
  } else if (command === "revoke") {
    const [email] = args;
    if (!email) throw new Error("Usage: node scripts/manage-admins.js revoke <email>");
    await revoke(email);
  } else if (command === "list") {
    await list();
  } else {
    console.log("Usage:");
    console.log("  node scripts/manage-admins.js create <email> <password> <content_admin|super_admin>");
    console.log("  node scripts/manage-admins.js revoke <email>");
    console.log("  node scripts/manage-admins.js list");
  }
}

main().then(() => process.exit(0)).catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
