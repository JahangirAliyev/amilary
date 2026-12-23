// Regenerates catalog.json in Storage from whatever is currently in
// Firestore's `published` maps — the same logic as the publishCatalog
// Cloud Function, run locally via the Admin SDK (bypasses auth, so it's
// only for one-off/bootstrap use, e.g. right after seeding).
// Requires ../service-account-key.json (never committed — see .gitignore).

const admin = require("firebase-admin");
const serviceAccount = require("../service-account-key.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  storageBucket: "amilary-e6a61.firebasestorage.app"
});
const db = admin.firestore();
const bucket = admin.storage().bucket();

async function run() {
  const [productsSnap, collectionsSnap] = await Promise.all([
    db.collection("products").get(),
    db.collection("collections").get()
  ]);

  const products = [];
  productsSnap.forEach((doc) => {
    const d = doc.data();
    if (d.deletedAt) return;
    products.push({ id: doc.id, ...d.published });
  });

  const collections = [];
  collectionsSnap.forEach((doc) => {
    const d = doc.data();
    if (d.deletedAt) return;
    collections.push({ id: doc.id, ...d.published });
  });

  const catalog = { products, collections, generatedAt: new Date().toISOString() };
  const file = bucket.file("catalog/catalog.json");
  await file.save(JSON.stringify(catalog), {
    contentType: "application/json",
    metadata: { cacheControl: "public, max-age=60" }
  });

  console.log(`Published catalog.json: ${products.length} products, ${collections.length} collections.`);
}

run().then(() => process.exit(0)).catch((err) => {
  console.error(err);
  process.exit(1);
});
