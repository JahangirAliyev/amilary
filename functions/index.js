const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.firestore();
const bucket = admin.storage().bucket();

function requireAdmin(request) {
  const auth = request.auth;
  if (!auth || !["content_admin", "co_admin", "super_admin"].includes(auth.token.role)) {
    throw new HttpsError("permission-denied", "Must be a signed-in AMILARY admin.");
  }
}

async function regenerateCatalog() {
  const [productsSnap, collectionsSnap, settingsSnap] = await Promise.all([
    db.collection("products").get(),
    db.collection("collections").get(),
    db.collection("settings").doc("site").get()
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

  const settings = settingsSnap.exists ? settingsSnap.data() : {};
  const collectionsEnabled = settings.collectionsEnabled !== false;

  const catalog = {
    products,
    collections,
    collectionsEnabled,
    generatedAt: new Date().toISOString()
  };

  const file = bucket.file("catalog/catalog.json");
  await file.save(JSON.stringify(catalog), {
    contentType: "application/json",
    metadata: { cacheControl: "public, max-age=60" }
  });
}

// Called by the admin app's "Publish" button. Copies one item's draft to
// published, then regenerates the public catalog.json from all published,
// non-deleted items.
exports.publishCatalog = onCall(async (request) => {
  requireAdmin(request);

  const { type, id } = request.data || {};
  if (!["product", "collection"].includes(type) || !id) {
    throw new HttpsError("invalid-argument", "type must be 'product' or 'collection', and id is required.");
  }

  const collectionName = type === "product" ? "products" : "collections";
  const ref = db.collection(collectionName).doc(id);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new HttpsError("not-found", `${type} "${id}" not found.`);
  }

  const docData = snap.data();
  await ref.update({
    published: docData.draft,
    updatedAt: admin.firestore.FieldValue.serverTimestamp()
  });

  await regenerateCatalog();
  return { ok: true };
});

// Called after a trash/restore action so the public catalog.json reflects
// the change immediately, instead of waiting for the next publish or the
// next day's scheduled purge.
exports.refreshCatalog = onCall(async (request) => {
  requireAdmin(request);
  await regenerateCatalog();
  return { ok: true };
});

// Runs daily. Hard-deletes anything soft-deleted past its purgeAfter date,
// including its Storage photos. Also regenerates the catalog in case
// anything newly past its purge date was still (incorrectly) published.
exports.purgeTrash = onSchedule("every 24 hours", async () => {
  const now = admin.firestore.Timestamp.now();

  for (const collectionName of ["products", "collections"]) {
    const snap = await db
      .collection(collectionName)
      .where("deletedAt", "!=", null)
      .get();

    for (const doc of snap.docs) {
      const d = doc.data();
      if (d.purgeAfter && d.purgeAfter.toMillis() <= now.toMillis()) {
        const photos = (d.draft && d.draft.photos) || [];
        for (const photoPath of photos) {
          try {
            await bucket.file(photoPath).delete();
          } catch (e) {
            // Already gone — fine.
          }
        }
        await doc.ref.delete();
      }
    }
  }

  await regenerateCatalog();
});
