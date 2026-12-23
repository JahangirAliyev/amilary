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

// Labels used when rendering a live preview, matching the public site's own
// customer-facing strings for the language currently being edited.
const CUSTOMER_LABELS = {
  en: { inquire: "Inquire", notify: "Notify Me", comingSoon: "Coming Soon", preview: "Preview" },
  az: { inquire: "Sorğu göndər", notify: "Mənə bildir", comingSoon: "Tezliklə", preview: "Önbaxış" },
  ru: { inquire: "Узнать подробнее", notify: "Уведомить меня", comingSoon: "Скоро", preview: "Превью" }
};

// All admin-chrome text (not customer-facing content) in the 3 languages.
const ADMIN_DICT = {
  en: {
    nav_products: "Products", nav_collections: "Collections", nav_trash: "Trash", sign_out: "Sign out",
    add_product: "+ Add product", add_collection: "+ Add collection",
    edit: "Edit", move_to_trash: "Move to trash", restore: "Restore", delete_forever: "Delete forever now",
    in_trash: "In trash", published: "Published", unpublished_pending: "Unpublished changes pending",
    trash_empty: "Trash is empty.",
    field_name: "Name", field_description: "Short description (shown on the card)",
    field_inspiration: "Inspiration (longer story)", field_includes: "\u201cIncludes:\u201d text",
    field_wa_message: "WhatsApp message (prefilled when a customer taps Inquire/Notify)",
    field_status: "Status", status_available: "Available now", status_coming_soon: "Coming soon",
    field_price: "Price", field_sale_price: "Sale price (optional)",
    field_show_sale: "Show this discount on the website",
    field_photos: "Photos", field_products_included: "Which products are included",
    field_exclusive_items: "Pieces exclusive to this collection",
    add_exclusive_item: "+ Add exclusive piece", remove: "Remove",
    btn_save_draft: "Save draft", btn_preview: "Preview", btn_publish: "Save & Publish", btn_cancel: "Cancel",
    btn_close_preview: "Close preview",
    preview_note: "This is how it will look to customers in this language:",
    login_email: "Email", login_password: "Password", sign_in: "Sign in",
    login_failed_prefix: "Sign-in failed: ", not_admin_error: "This account is not an AMILARY admin.",
    confirm_trash: "Move this to trash? It will be permanently deleted after 30 days, or you can restore it before then.",
    confirm_delete_forever: "Delete this permanently right now? This cannot be undone.",
    draft_saved: "Draft saved.", publish_success: "Published \u2014 it's now live on the site.",
    publish_failed_prefix: "Publish failed: ",
    role_content_admin: "content admin", role_super_admin: "super admin"
  },
  az: {
    nav_products: "Məhsullar", nav_collections: "Kolleksiyalar", nav_trash: "Zibil qutusu", sign_out: "Çıxış",
    add_product: "+ Məhsul əlavə et", add_collection: "+ Kolleksiya əlavə et",
    edit: "Redaktə et", move_to_trash: "Zibilə at", restore: "Bərpa et", delete_forever: "Həmişəlik sil",
    in_trash: "Zibil qutusunda", published: "Dərc edilib", unpublished_pending: "Dərc edilməmiş dəyişikliklər var",
    trash_empty: "Zibil qutusu boşdur.",
    field_name: "Ad", field_description: "Qısa təsvir (kartda göstərilir)",
    field_inspiration: "İlham mənbəyi (uzun hekayə)", field_includes: "\u201cDaxildir:\u201d mətni",
    field_wa_message: "WhatsApp mesajı (müştəri Sorğu/Bildir düyməsini basanda qabaqcadan doldurulur)",
    field_status: "Status", status_available: "Hazırda mövcuddur", status_coming_soon: "Tezliklə",
    field_price: "Qiymət", field_sale_price: "Endirimli qiymət (istəyə bağlı)",
    field_show_sale: "Bu endirimi saytda göstər",
    field_photos: "Fotolar", field_products_included: "Hansı məhsullar daxildir",
    field_exclusive_items: "Yalnız bu kolleksiyaya məxsus məhsullar",
    add_exclusive_item: "+ Məxsusi məhsul əlavə et", remove: "Sil",
    btn_save_draft: "Qaralamanı saxla", btn_preview: "Önbaxış", btn_publish: "Saxla və dərc et", btn_cancel: "Ləğv et",
    btn_close_preview: "Önbaxışı bağla",
    preview_note: "Müştərilər bu dildə bunu belə görəcək:",
    login_email: "E-poçt", login_password: "Şifrə", sign_in: "Daxil ol",
    login_failed_prefix: "Daxil olma uğursuz oldu: ", not_admin_error: "Bu hesab AMILARY admini deyil.",
    confirm_trash: "Bu zibilə atılsın? 30 gündən sonra həmişəlik silinəcək, amma bu müddətdə bərpa edə bilərsiniz.",
    confirm_delete_forever: "Bu həmişəlik silinsin? Bu geri qaytarıla bilməz.",
    draft_saved: "Qaralama saxlanıldı.", publish_success: "Dərc edildi \u2014 artıq saytda canlıdır.",
    publish_failed_prefix: "Dərc etmə uğursuz oldu: ",
    role_content_admin: "məzmun admini", role_super_admin: "baş admin"
  },
  ru: {
    nav_products: "Товары", nav_collections: "Коллекции", nav_trash: "Корзина", sign_out: "Выйти",
    add_product: "+ Добавить товар", add_collection: "+ Добавить коллекцию",
    edit: "Редактировать", move_to_trash: "Переместить в корзину", restore: "Восстановить",
    delete_forever: "Удалить навсегда",
    in_trash: "В корзине", published: "Опубликовано", unpublished_pending: "Есть неопубликованные изменения",
    trash_empty: "Корзина пуста.",
    field_name: "Название", field_description: "Краткое описание (отображается на карточке)",
    field_inspiration: "Вдохновение (подробная история)", field_includes: "Текст «Состав:»",
    field_wa_message: "Сообщение WhatsApp (заполняется заранее, когда клиент нажимает «Узнать»/«Уведомить»)",
    field_status: "Статус", status_available: "Доступно сейчас", status_coming_soon: "Скоро",
    field_price: "Цена", field_sale_price: "Цена со скидкой (необязательно)",
    field_show_sale: "Показывать эту скидку на сайте",
    field_photos: "Фото", field_products_included: "Какие товары входят в состав",
    field_exclusive_items: "Изделия только для этой коллекции",
    add_exclusive_item: "+ Добавить эксклюзивное изделие", remove: "Удалить",
    btn_save_draft: "Сохранить черновик", btn_preview: "Предпросмотр", btn_publish: "Сохранить и опубликовать",
    btn_cancel: "Отмена", btn_close_preview: "Закрыть предпросмотр",
    preview_note: "Так это увидят клиенты на этом языке:",
    login_email: "Эл. почта", login_password: "Пароль", sign_in: "Войти",
    login_failed_prefix: "Не удалось войти: ", not_admin_error: "Этот аккаунт не является администратором AMILARY.",
    confirm_trash: "Переместить в корзину? Будет удалено навсегда через 30 дней, до этого можно восстановить.",
    confirm_delete_forever: "Удалить это навсегда прямо сейчас? Это необратимо.",
    draft_saved: "Черновик сохранён.", publish_success: "Опубликовано \u2014 уже на сайте.",
    publish_failed_prefix: "Не удалось опубликовать: ",
    role_content_admin: "контент-администратор", role_super_admin: "супер-администратор"
  }
};

let adminLang = localStorage.getItem("amilary_admin_lang") || "en";
function t(key) { return (ADMIN_DICT[adminLang] && ADMIN_DICT[adminLang][key]) || key; }
function roleLabel(role) { return role === "super_admin" ? t("role_super_admin") : t("role_content_admin"); }

function applyAdminChrome() {
  document.querySelectorAll("[data-admin-i18n]").forEach(function (elm) {
    elm.textContent = t(elm.getAttribute("data-admin-i18n"));
  });
  document.querySelectorAll(".lang-switch button").forEach(function (b) {
    b.setAttribute("aria-pressed", b.getAttribute("data-lang") === adminLang ? "true" : "false");
  });
}

const el = (id) => document.getElementById(id);
const loginScreen = () => el("login-screen");
const appScreen = () => el("app-screen");

let currentUserEmail = "";
let currentTab = "products";
let allProducts = [];
let allCollections = [];
let currentEditContext = null; // { type, id, isNew, existing, draft, docId }

document.querySelectorAll(".lang-switch button").forEach(function (btn) {
  btn.addEventListener("click", function () {
    adminLang = btn.getAttribute("data-lang");
    localStorage.setItem("amilary_admin_lang", adminLang);
    applyAdminChrome();
    if (el("whoami").dataset.role) el("whoami").textContent = currentUserEmail + " (" + roleLabel(el("whoami").dataset.role) + ")";
    if (currentEditContext) renderEditFormBody();
    else renderTab();
  });
});
applyAdminChrome();

// ---------- Auth ----------

el("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  el("login-error").textContent = "";
  const email = el("login-email").value.trim();
  const password = el("login-password").value;
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    el("login-error").textContent = t("login_failed_prefix") + (err.message || err.code);
  }
});

el("logout-btn").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    loginScreen().hidden = false;
    appScreen().hidden = true;
    return;
  }
  const tokenResult = await user.getIdTokenResult(true);
  const role = tokenResult.claims.role;
  if (!role || !["content_admin", "super_admin"].includes(role)) {
    el("login-error").textContent = t("not_admin_error");
    await signOut(auth);
    return;
  }
  currentUserEmail = user.email;
  loginScreen().hidden = true;
  appScreen().hidden = false;
  el("whoami").dataset.role = role;
  el("whoami").textContent = user.email + " (" + roleLabel(role) + ")";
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

function itemLabel(item) {
  const name = item.draft && item.draft.name;
  return (name && (name[adminLang] || name.en)) || "(untitled)";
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
  currentEditContext = null;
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
  addBtn.textContent = type === "products" ? t("add_product") : t("add_collection");
  addBtn.addEventListener("click", () => openEditForm(type, null));
  container.appendChild(addBtn);

  const grid = document.createElement("div");
  grid.className = "admin-grid";
  items.forEach((item) => {
    const card = document.createElement("div");
    card.className = "admin-item-card";
    const isPublished = deepEqual(item.draft, item.published);
    card.innerHTML =
      "<strong>" + escapeHtml(itemLabel(item)) + "</strong>" +
      '<p class="muted">' + (isPublished ? t("published") : t("unpublished_pending")) + "</p>";
    const editBtn = document.createElement("button");
    editBtn.className = "btn btn-outline btn-small";
    editBtn.textContent = t("edit");
    editBtn.addEventListener("click", () => openEditForm(type, item.id));
    const delBtn = document.createElement("button");
    delBtn.className = "btn btn-outline btn-small";
    delBtn.textContent = t("move_to_trash");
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
  if (!confirm(t("confirm_trash"))) return;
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
  if (!confirm(t("confirm_delete_forever"))) return;
  const snap = await getDoc(doc(db, type, id));
  const data = snap.data();
  const photos = (data.draft && data.draft.photos) || [];
  for (const url of photos) {
    try { await deleteObject(ref(storage, url)); } catch (e) { /* already gone */ }
  }
  await deleteDoc(doc(db, type, id));
  await loadAll();
  renderTab();
}

function renderTrashView(container) {
  const items = trashedItems();
  if (items.length === 0) {
    container.innerHTML = "<p>" + t("trash_empty") + "</p>";
    return;
  }
  const grid = document.createElement("div");
  grid.className = "admin-grid";
  items.forEach((item) => {
    const type = allProducts.includes(item) ? "products" : "collections";
    const card = document.createElement("div");
    card.className = "admin-item-card";
    card.innerHTML = "<strong>" + escapeHtml(itemLabel(item)) + '</strong><p class="muted">' + t("in_trash") + "</p>";
    const restoreBtn = document.createElement("button");
    restoreBtn.className = "btn btn-outline btn-small";
    restoreBtn.textContent = t("restore");
    restoreBtn.addEventListener("click", () => restoreItem(type, item.id));
    const forgetBtn = document.createElement("button");
    forgetBtn.className = "btn btn-outline btn-small";
    forgetBtn.textContent = t("delete_forever");
    forgetBtn.addEventListener("click", () => deleteForever(type, item.id));
    card.appendChild(restoreBtn);
    card.appendChild(forgetBtn);
    grid.appendChild(card);
  });
  container.appendChild(grid);
}

// ---------- Edit form ----------

function blankLangMap() { return { en: "", az: "", ru: "" }; }

function blankProduct() {
  return {
    name: blankLangMap(), description: blankLangMap(), inspiration: blankLangMap(), waMessage: blankLangMap(),
    status: "coming_soon", price: null, salePrice: null, showSale: false, photos: []
  };
}

function blankCollection() {
  return {
    name: blankLangMap(), description: blankLangMap(), includesText: blankLangMap(), waMessage: blankLangMap(),
    productIds: [], exclusiveItems: [], status: "coming_soon",
    price: null, salePrice: null, showSale: false, photos: []
  };
}

function openEditForm(type, id) {
  const isNew = id === null;
  const existing = isNew ? null : (type === "products" ? allProducts : allCollections).find((p) => p.id === id);
  const draft = isNew ? (type === "products" ? blankProduct() : blankCollection()) : JSON.parse(JSON.stringify(existing.draft));
  // Backfill fields that may be missing on docs created before this schema existed.
  draft.salePrice = draft.salePrice || null;
  draft.showSale = !!draft.showSale;
  draft.photos = draft.photos || [];
  if (type === "collections") draft.exclusiveItems = draft.exclusiveItems || [];
  const docId = isNew ? doc(collection(db, type)).id : id;

  currentEditContext = { type, id, isNew, existing, draft, docId };
  renderEditFormBody();
}

function renderEditFormBody() {
  const ctx = currentEditContext;
  if (!ctx) return;
  const { type, isNew, existing, draft, docId } = ctx;

  const main = el("main-content");
  main.innerHTML = "";
  const form = document.createElement("form");
  form.className = "edit-form";

  function singleLangField(fieldKey, labelKey, multiline) {
    const wrap = document.createElement("div");
    wrap.className = "field-group";
    const h = document.createElement("h4");
    h.textContent = t(labelKey);
    wrap.appendChild(h);
    const input = document.createElement(multiline ? "textarea" : "input");
    if (!multiline) input.type = "text";
    draft[fieldKey] = draft[fieldKey] || blankLangMap();
    input.value = draft[fieldKey][adminLang] || "";
    input.addEventListener("input", () => { draft[fieldKey][adminLang] = input.value; });
    wrap.appendChild(input);
    form.appendChild(wrap);
  }

  singleLangField("name", "field_name", false);
  singleLangField("description", "field_description", true);
  if (type === "products") singleLangField("inspiration", "field_inspiration", true);
  if (type === "collections") singleLangField("includesText", "field_includes", false);
  singleLangField("waMessage", "field_wa_message", true);

  // Status
  const statusWrap = document.createElement("div");
  statusWrap.className = "field-group";
  const statusH = document.createElement("h4");
  statusH.textContent = t("field_status");
  statusWrap.appendChild(statusH);
  const statusSelect = document.createElement("select");
  [["available", "status_available"], ["coming_soon", "status_coming_soon"]].forEach(([value, labelKey]) => {
    const opt = document.createElement("option");
    opt.value = value;
    opt.textContent = t(labelKey);
    if (draft.status === value) opt.selected = true;
    statusSelect.appendChild(opt);
  });
  statusSelect.addEventListener("change", () => { draft.status = statusSelect.value; });
  statusWrap.appendChild(statusSelect);
  form.appendChild(statusWrap);

  // Price + optional sale (products and collections both)
  const priceWrap = document.createElement("div");
  priceWrap.className = "field-group";
  const priceH = document.createElement("h4");
  priceH.textContent = t("field_price");
  priceWrap.appendChild(priceH);
  const priceInput = document.createElement("input");
  priceInput.type = "text";
  priceInput.placeholder = "e.g. 45 AZN";
  priceInput.value = draft.price || "";
  priceInput.addEventListener("input", () => { draft.price = priceInput.value; });
  priceWrap.appendChild(priceInput);

  const saleH = document.createElement("h4");
  saleH.style.marginTop = "1em";
  saleH.textContent = t("field_sale_price");
  priceWrap.appendChild(saleH);
  const saleInput = document.createElement("input");
  saleInput.type = "text";
  saleInput.placeholder = "e.g. 35 AZN";
  saleInput.value = draft.salePrice || "";
  saleInput.addEventListener("input", () => { draft.salePrice = saleInput.value; });
  priceWrap.appendChild(saleInput);

  const showSaleLabel = document.createElement("label");
  showSaleLabel.className = "lang-row";
  const showSaleCb = document.createElement("input");
  showSaleCb.type = "checkbox";
  showSaleCb.checked = !!draft.showSale;
  showSaleCb.addEventListener("change", () => { draft.showSale = showSaleCb.checked; });
  showSaleLabel.appendChild(showSaleCb);
  showSaleLabel.append(" " + t("field_show_sale"));
  priceWrap.appendChild(showSaleLabel);
  form.appendChild(priceWrap);

  // Collection-only: product pick-list + exclusive pieces
  if (type === "collections") {
    const pickWrap = document.createElement("div");
    pickWrap.className = "field-group";
    const pickH = document.createElement("h4");
    pickH.textContent = t("field_products_included");
    pickWrap.appendChild(pickH);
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
      lbl.append(" " + itemLabel(p));
      pickWrap.appendChild(lbl);
    });
    form.appendChild(pickWrap);

    const exclWrap = document.createElement("div");
    exclWrap.className = "field-group";
    const exclH = document.createElement("h4");
    exclH.textContent = t("field_exclusive_items");
    exclWrap.appendChild(exclH);
    const exclList = document.createElement("div");
    exclList.className = "exclusive-list";

    function renderExclusiveList() {
      exclList.innerHTML = "";
      (draft.exclusiveItems || []).forEach((item, idx) => {
        item.name = item.name || blankLangMap();
        item.photos = item.photos || [];

        const row = document.createElement("div");
        row.className = "exclusive-item-row";

        const nameInput = document.createElement("input");
        nameInput.type = "text";
        nameInput.placeholder = t("field_name");
        nameInput.value = item.name[adminLang] || "";
        nameInput.addEventListener("input", () => { item.name[adminLang] = nameInput.value; });
        row.appendChild(nameInput);

        const photoList = document.createElement("div");
        photoList.className = "photo-list";
        function renderExclPhotos() {
          photoList.innerHTML = "";
          item.photos.forEach((url, pIdx) => {
            const thumb = document.createElement("img");
            thumb.src = url;
            thumb.className = "photo-thumb";
            const rm = document.createElement("button");
            rm.type = "button";
            rm.textContent = t("remove");
            rm.className = "btn btn-outline btn-small";
            rm.addEventListener("click", () => { item.photos.splice(pIdx, 1); renderExclPhotos(); });
            const cell = document.createElement("div");
            cell.appendChild(thumb);
            cell.appendChild(rm);
            photoList.appendChild(cell);
          });
        }
        renderExclPhotos();
        row.appendChild(photoList);

        const exclFileInput = document.createElement("input");
        exclFileInput.type = "file";
        exclFileInput.accept = "image/*";
        exclFileInput.multiple = true;
        exclFileInput.addEventListener("change", async () => {
          const files = Array.from(exclFileInput.files || []);
          for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const path = "collections/" + docId + "/excl-" + idx + "-" + Date.now() + "-" + i + "-" + file.name;
            const fileRef = ref(storage, path);
            await uploadBytes(fileRef, file);
            const url = await getDownloadURL(fileRef);
            item.photos.push(url);
          }
          renderExclPhotos();
          exclFileInput.value = "";
        });
        row.appendChild(exclFileInput);

        const removeItemBtn = document.createElement("button");
        removeItemBtn.type = "button";
        removeItemBtn.textContent = t("remove");
        removeItemBtn.className = "btn btn-outline btn-small";
        removeItemBtn.addEventListener("click", () => {
          draft.exclusiveItems.splice(idx, 1);
          renderExclusiveList();
        });
        row.appendChild(removeItemBtn);

        exclList.appendChild(row);
      });
    }
    renderExclusiveList();
    exclWrap.appendChild(exclList);

    const addExclBtn = document.createElement("button");
    addExclBtn.type = "button";
    addExclBtn.className = "btn btn-outline btn-small";
    addExclBtn.textContent = t("add_exclusive_item");
    addExclBtn.addEventListener("click", () => {
      draft.exclusiveItems = draft.exclusiveItems || [];
      draft.exclusiveItems.push({ name: blankLangMap(), photos: [] });
      renderExclusiveList();
    });
    exclWrap.appendChild(addExclBtn);
    form.appendChild(exclWrap);
  }

  // Cover photo(s)
  const photoWrap = document.createElement("div");
  photoWrap.className = "field-group";
  const photoH = document.createElement("h4");
  photoH.textContent = t("field_photos");
  photoWrap.appendChild(photoH);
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
      rm.textContent = t("remove");
      rm.className = "btn btn-outline btn-small";
      rm.addEventListener("click", () => { draft.photos.splice(i, 1); renderPhotoList(); });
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
  fileInput.multiple = true;
  fileInput.addEventListener("change", async () => {
    const files = Array.from(fileInput.files || []);
    const prefix = type === "products" ? "products/" : "collections/";
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const path = prefix + docId + "/" + Date.now() + "-" + i + "-" + file.name;
      const fileRef = ref(storage, path);
      await uploadBytes(fileRef, file);
      const url = await getDownloadURL(fileRef);
      draft.photos = draft.photos || [];
      draft.photos.push(url);
    }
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
  saveBtn.textContent = t("btn_save_draft");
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
    alert(t("draft_saved"));
    currentEditContext = null;
    renderTab();
  });

  const previewBtn = document.createElement("button");
  previewBtn.type = "button";
  previewBtn.className = "btn btn-outline";
  previewBtn.textContent = t("btn_preview");
  previewBtn.addEventListener("click", () => showPreview(type, { id: docId, ...draft }));

  const publishBtn = document.createElement("button");
  publishBtn.type = "button";
  publishBtn.className = "btn btn-primary";
  publishBtn.textContent = t("btn_publish");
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
      alert(t("publish_success"));
    } catch (err) {
      alert(t("publish_failed_prefix") + err.message);
    }
    await loadAll();
    currentEditContext = null;
    renderTab();
  });

  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "btn btn-outline";
  cancelBtn.textContent = t("btn_cancel");
  cancelBtn.addEventListener("click", () => { currentEditContext = null; renderTab(); });

  btnRow.appendChild(saveBtn);
  btnRow.appendChild(previewBtn);
  btnRow.appendChild(publishBtn);
  btnRow.appendChild(cancelBtn);
  form.appendChild(btnRow);

  main.appendChild(form);
}

function showPreview(type, item) {
  const labels = CUSTOMER_LABELS[adminLang];
  const html = type === "products"
    ? renderProductCard(item, adminLang, labels)
    : renderCollectionCard(item, adminLang, labels);
  const overlay = document.createElement("div");
  overlay.className = "preview-overlay";
  overlay.innerHTML =
    '<div class="preview-box"><p class="muted">' + t("preview_note") + "</p>" +
    html +
    '<button type="button" class="btn btn-outline" id="close-preview">' + t("btn_close_preview") + "</button></div>";
  document.body.appendChild(overlay);
  overlay.querySelector("#close-preview").addEventListener("click", () => overlay.remove());
}
