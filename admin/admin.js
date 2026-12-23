import { firebaseConfig } from "./firebase-config.js";
import { renderProductCard, renderCollectionCard } from "./catalog-render.js";

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore, collection, doc, getDocs, getDoc, setDoc, updateDoc, deleteDoc,
  serverTimestamp, Timestamp
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import {
  getStorage, ref, uploadBytes, getDownloadURL, deleteObject
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-storage.js";
import {
  getFunctions, httpsCallable
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-functions.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);
const functions = getFunctions(app);
const publishCatalogFn = httpsCallable(functions, "publishCatalog");
const refreshCatalogFn = httpsCallable(functions, "refreshCatalog");

const LANGS = ["en", "az", "ru"];
const LABELS = { en: "English", az: "Azərbaycanca", ru: "Русский" };

const el = (id) => document.getElementById(id);
const loginScreen = () => el("login-screen");
const appScreen = () => el("app-screen");

let currentRole = null;
let currentTab = "products";
let allProducts = [];
let allCollections = [];

// ---------- Auth ----------

el("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  el("login-error").textContent = "";
  const email = el("login-email").value.trim();
  const password = el("login-password").value;
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    el("login-error").textContent = "Sign-in failed: " + (err.message || err.code);
  }
});

el("logout-btn").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    currentRole = null;
    loginScreen().hidden = false;
    appScreen().hidden = true;
    return;
  }
  const tokenResult = await user.getIdTokenResult(true);
  const role = tokenResult.claims.role;
  if (!role || !["content_admin", "super_admin"].includes(role)) {
    el("login-error").textContent = "This account is not an AMILARY admin.";
    await signOut(auth);
    return;
  }
  currentRole = role;
  loginScreen().hidden = true;
  appScreen().hidden = false;
  el("whoami").textContent = user.email + " (" + role + ")";
  await loadAll();
  renderTab();
});

// ---------- Data loading ----------

async function loadAll() {
  const [productsSnap, collectionsSnap] = await Promise.all([
    getDocs(collection(db, "products")),
    getDocs(collection(db, "collections"))
  ]);
  allProducts = productsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  allCollections = collectionsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

function liveItems(type) {
  const list = type === "products" ? allProducts : allCollections;
  return list.filter((it) => !it.deletedAt);
}

function trashedItems() {
  return [...allProducts, ...allCollections].filter((it) => it.deletedAt);
}

// ---------- Tabs ----------

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    currentTab = btn.getAttribute("data-tab");
    document.querySelectorAll(".tab-btn").forEach((b) => b.setAttribute("aria-pressed", b === btn));
    renderTab();
  });
});

function renderTab() {
  const main = el("main-content");
  main.innerHTML = "";
  if (currentTab === "products" || currentTab === "collections") {
    renderListView(main, currentTab);
  } else if (currentTab === "trash") {
    renderTrashView(main);
  }
}

function renderListView(container, type) {
  const items = liveItems(type);
  const addBtn = document.createElement("button");
  addBtn.className = "btn btn-primary";
  addBtn.textContent = type === "products" ? "+ Add product" : "+ Add collection";
  addBtn.addEventListener("click", () => openEditForm(type, null));
  container.appendChild(addBtn);

  const grid = document.createElement("div");
  grid.className = "admin-grid";
  items.forEach((item) => {
    const card = document.createElement("div");
    card.className = "admin-item-card";
    const label = (item.draft && item.draft.name && item.draft.name.en) || "(untitled)";
    const isPublished = deepEqual(item.draft, item.published);
    card.innerHTML =
      "<strong>" + escapeHtml(label) + "</strong>" +
      '<p class="muted">' + (isPublished ? "Published" : "Unpublished changes pending") + "</p>";
    const editBtn = document.createElement("button");
    editBtn.className = "btn btn-outline btn-small";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => openEditForm(type, item.id));
    const delBtn = document.createElement("button");
    delBtn.className = "btn btn-outline btn-small";
    delBtn.textContent = "Move to trash";
    delBtn.addEventListener("click", () => softDelete(type, item.id));
    card.appendChild(editBtn);
    card.appendChild(delBtn);
    grid.appendChild(card);
  });
  container.appendChild(grid);
}

function escapeHtml(s) {
  const d = document.createElement("div");
  d.textContent = s;
  return d.innerHTML;
}

function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (typeof a !== "object") return false;
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  if (aKeys.length !== bKeys.length) return false;
  return aKeys.every((k) => deepEqual(a[k], b[k]));
}

// ---------- Soft delete / restore ----------

async function softDelete(type, id) {
  if (!confirm("Move this to trash? It will be permanently deleted after 30 days, or you can restore it before then.")) return;
  const purgeAfter = Timestamp.fromMillis(Date.now() + 30 * 24 * 60 * 60 * 1000);
  await updateDoc(doc(db, type, id), { deletedAt: serverTimestamp(), purgeAfter });
  try { await refreshCatalogFn(); } catch (e) { /* next publish will catch up */ }
  await loadAll();
  renderTab();
}

async function restoreItem(type, id) {
  await updateDoc(doc(db, type, id), { deletedAt: null, purgeAfter: null });
  try { await refreshCatalogFn(); } catch (e) { /* next publish will catch up */ }
  await loadAll();
  renderTab();
}

async function deleteForever(type, id) {
  if (!confirm("Delete this permanently right now? This cannot be undone.")) return;
  const snap = await getDoc(doc(db, type, id));
  const data = snap.data();
  const photos = (data.draft && data.draft.photos) || [];
  for (const url of photos) {
    try {
      await deleteObject(ref(storage, url));
    } catch (e) {
      // already gone
    }
  }
  await deleteDoc(doc(db, type, id));
  await loadAll();
  renderTab();
}

function renderTrashView(container) {
  const items = trashedItems();
  if (items.length === 0) {
    container.innerHTML = "<p>Trash is empty.</p>";
    return;
  }
  const grid = document.createElement("div");
  grid.className = "admin-grid";
  items.forEach((item) => {
    const type = allProducts.includes(item) ? "products" : "collections";
    const label = (item.draft && item.draft.name && item.draft.name.en) || "(untitled)";
    const card = document.createElement("div");
    card.className = "admin-item-card";
    card.innerHTML = "<strong>" + escapeHtml(label) + "</strong><p class=\"muted\">In trash</p>";
    const restoreBtn = document.createElement("button");
    restoreBtn.className = "btn btn-outline btn-small";
    restoreBtn.textContent = "Restore";
    restoreBtn.addEventListener("click", () => restoreItem(type, item.id));
    const forgetBtn = document.createElement("button");
    forgetBtn.className = "btn btn-outline btn-small";
    forgetBtn.textContent = "Delete forever now";
    forgetBtn.addEventListener("click", () => deleteForever(type, item.id));
    card.appendChild(restoreBtn);
    card.appendChild(forgetBtn);
    grid.appendChild(card);
  });
  container.appendChild(grid);
}

// ---------- Edit form ----------

function blankProduct() {
  return {
    name: { en: "", az: "", ru: "" },
    description: { en: "", az: "", ru: "" },
    inspiration: { en: "", az: "", ru: "" },
    waMessage: { en: "", az: "", ru: "" },
    status: "coming_soon",
    price: null,
    photos: []
  };
}

function blankCollection() {
  return {
    name: { en: "", az: "", ru: "" },
    description: { en: "", az: "", ru: "" },
    includesText: { en: "", az: "", ru: "" },
    waMessage: { en: "", az: "", ru: "" },
    productIds: [],
    status: "coming_soon",
    photos: []
  };
}

function openEditForm(type, id) {
  const isNew = id === null;
  const existing = isNew ? null : (type === "products" ? allProducts : allCollections).find((p) => p.id === id);
  const draft = isNew ? (type === "products" ? blankProduct() : blankCollection()) : JSON.parse(JSON.stringify(existing.draft));
  const docId = isNew ? doc(collection(db, type)).id : id;

  const main = el("main-content");
  main.innerHTML = "";
  const form = document.createElement("form");
  form.className = "edit-form";

  function langFieldGroup(fieldKey, labelText, multiline) {
    const wrap = document.createElement("div");
    wrap.className = "field-group";
    const h = document.createElement("h4");
    h.textContent = labelText;
    wrap.appendChild(h);
    LANGS.forEach((lang) => {
      const row = document.createElement("label");
      row.className = "lang-row";
      row.textContent = LABELS[lang] + ": ";
      const input = document.createElement(multiline ? "textarea" : "input");
      if (!multiline) input.type = "text";
      input.value = (draft[fieldKey] && draft[fieldKey][lang]) || "";
      input.addEventListener("input", () => {
        draft[fieldKey] = draft[fieldKey] || {};
        draft[fieldKey][lang] = input.value;
      });
      row.appendChild(input);
      wrap.appendChild(row);
    });
    form.appendChild(wrap);
  }

  langFieldGroup("name", "Name");
  langFieldGroup("description", "Short description (shown on the card)", true);
  if (type === "products") langFieldGroup("inspiration", "Inspiration (longer story)", true);
  if (type === "collections") langFieldGroup("includesText", "\"Includes:\" text", false);
  langFieldGroup("waMessage", "WhatsApp message (prefilled when a customer taps Inquire/Notify)", true);

  // Status
  const statusWrap = document.createElement("div");
  statusWrap.className = "field-group";
  statusWrap.innerHTML = "<h4>Status</h4>";
  const statusSelect = document.createElement("select");
  ["available", "coming_soon"].forEach((s) => {
    const opt = document.createElement("option");
    opt.value = s;
    opt.textContent = s === "available" ? "Available now" : "Coming soon";
    if (draft.status === s) opt.selected = true;
    statusSelect.appendChild(opt);
  });
  statusSelect.addEventListener("change", () => { draft.status = statusSelect.value; });
  statusWrap.appendChild(statusSelect);
  form.appendChild(statusWrap);

  // Price (products only)
  if (type === "products") {
    const priceWrap = document.createElement("div");
    priceWrap.className = "field-group";
    priceWrap.innerHTML = "<h4>Price</h4>";
    const priceInput = document.createElement("input");
    priceInput.type = "text";
    priceInput.placeholder = "e.g. 45 AZN";
    priceInput.value = draft.price || "";
    priceInput.addEventListener("input", () => { draft.price = priceInput.value; });
    priceWrap.appendChild(priceInput);
    form.appendChild(priceWrap);
  }

  // Collection product pick-list
  if (type === "collections") {
    const pickWrap = document.createElement("div");
    pickWrap.className = "field-group";
    pickWrap.innerHTML = "<h4>Which products are included</h4>";
    liveItems("products").forEach((p) => {
      const lbl = document.createElement("label");
      lbl.className = "lang-row";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = (draft.productIds || []).includes(p.id);
      cb.addEventListener("change", () => {
        draft.productIds = draft.productIds || [];
        if (cb.checked) {
          if (!draft.productIds.includes(p.id)) draft.productIds.push(p.id);
        } else {
          draft.productIds = draft.productIds.filter((x) => x !== p.id);
        }
      });
      lbl.appendChild(cb);
      lbl.append(" " + ((p.draft.name && p.draft.name.en) || p.id));
      pickWrap.appendChild(lbl);
    });
    form.appendChild(pickWrap);
  }

  // Photo upload
  const photoWrap = document.createElement("div");
  photoWrap.className = "field-group";
  photoWrap.innerHTML = "<h4>Photos</h4>";
  const photoList = document.createElement("div");
  photoList.className = "photo-list";
  function renderPhotoList() {
    photoList.innerHTML = "";
    (draft.photos || []).forEach((url, i) => {
      const thumb = document.createElement("img");
      thumb.src = url;
      thumb.className = "photo-thumb";
      const rm = document.createElement("button");
      rm.type = "button";
      rm.textContent = "Remove";
      rm.className = "btn btn-outline btn-small";
      rm.addEventListener("click", () => {
        draft.photos.splice(i, 1);
        renderPhotoList();
      });
      const cell = document.createElement("div");
      cell.appendChild(thumb);
      cell.appendChild(rm);
      photoList.appendChild(cell);
    });
  }
  renderPhotoList();
  photoWrap.appendChild(photoList);
  const fileInput = document.createElement("input");
  fileInput.type = "file";
  fileInput.accept = "image/*";
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files[0];
    if (!file) return;
    const path = "products/" + docId + "/" + Date.now() + "-" + file.name;
    const fileRef = ref(storage, path);
    await uploadBytes(fileRef, file);
    const url = await getDownloadURL(fileRef);
    draft.photos = draft.photos || [];
    draft.photos.push(url);
    renderPhotoList();
    fileInput.value = "";
  });
  photoWrap.appendChild(fileInput);
  form.appendChild(photoWrap);

  // Buttons
  const btnRow = document.createElement("div");
  btnRow.className = "btn-row";

  const saveBtn = document.createElement("button");
  saveBtn.type = "button";
  saveBtn.className = "btn btn-outline";
  saveBtn.textContent = "Save draft";
  saveBtn.addEventListener("click", async () => {
    await setDoc(doc(db, type, docId), {
      draft,
      published: isNew ? null : existing.published,
      deletedAt: null,
      purgeAfter: null,
      createdAt: isNew ? serverTimestamp() : existing.createdAt,
      updatedAt: serverTimestamp()
    }, { merge: true });
    await loadAll();
    alert("Draft saved.");
    renderTab();
  });

  const previewBtn = document.createElement("button");
  previewBtn.type = "button";
  previewBtn.className = "btn btn-outline";
  previewBtn.textContent = "Preview";
  previewBtn.addEventListener("click", () => showPreview(type, { id: docId, ...draft }));

  const publishBtn = document.createElement("button");
  publishBtn.type = "button";
  publishBtn.className = "btn btn-primary";
  publishBtn.textContent = "Save & Publish";
  publishBtn.addEventListener("click", async () => {
    await setDoc(doc(db, type, docId), {
      draft,
      deletedAt: null,
      purgeAfter: null,
      createdAt: isNew ? serverTimestamp() : existing.createdAt,
      updatedAt: serverTimestamp()
    }, { merge: true });
    try {
      await publishCatalogFn({ type: type === "products" ? "product" : "collection", id: docId });
      alert("Published — it's now live on the site.");
    } catch (err) {
      alert("Publish failed: " + err.message);
    }
    await loadAll();
    renderTab();
  });

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "btn btn-outline";
  cancelBtn.textContent = "Cancel";
  cancelBtn.addEventListener("click", renderTab);

  btnRow.appendChild(saveBtn);
  btnRow.appendChild(previewBtn);
  btnRow.appendChild(publishBtn);
  btnRow.appendChild(cancelBtn);
  form.appendChild(btnRow);

  main.appendChild(form);
}

function showPreview(type, item) {
  const labels = { inquire: "Inquire", notify: "Notify Me", comingSoon: "Coming Soon", preview: "Preview" };
  const html = type === "products"
    ? renderProductCard(item, "en", labels)
    : renderCollectionCard(item, "en", labels);
  const overlay = document.createElement("div");
  overlay.className = "preview-overlay";
  overlay.innerHTML =
    '<div class="preview-box"><p class="muted">This is how it will look to customers (English shown; all 3 languages are saved):</p>' +
    html +
    '<button type="button" class="btn btn-outline" id="close-preview">Close preview</button></div>';
  document.body.appendChild(overlay);
  overlay.querySelector("#close-preview").addEventListener("click", () => overlay.remove());
}
