import { firebaseConfig } from "./firebase-config.js";
import { renderProductCard, renderCollectionCard } from "./catalog-render.js";

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import {
  getFirestore, collection, doc, getDocs, getDoc, setDoc, updateDoc, deleteDoc,
  serverTimestamp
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
    field_photos: "Photos", field_products_included: "Which products are included",
    field_exclusive_items: "Pieces exclusive to this collection",
    field_collections_enabled: "Show the Collections section on the website",
    add_exclusive_item: "+ Add exclusive piece", remove: "Remove",
    btn_save_draft: "Save draft", btn_preview: "Preview", btn_publish: "Save & Publish", btn_cancel: "Cancel",
    btn_close_preview: "Close preview",
    preview_note: "This is how it will look to customers in this language:",
    preview_prev_photo: "Previous photo", preview_next_photo: "Next photo",
    move_photo_up: "Move left", move_photo_down: "Move right",
    login_email: "Email", login_password: "Password", sign_in: "Sign in",
    login_failed_prefix: "Sign-in failed: ", not_admin_error: "This account is not an AMILARY admin.",
    confirm_trash_owner: "Move this to trash? It will disappear from your trash view after the configured number of days, but the admin team can still recover it after that.",
    confirm_trash_admin: "Move this to trash? It stays here until someone deletes it forever (or your own auto-delete setting removes it, if you've turned that on).",
    confirm_delete_forever: "Delete this permanently right now? This cannot be undone.",
    draft_saved: "Draft saved.", publish_success: "Published \u2014 it's now live on the site.",
    publish_failed_prefix: "Publish failed: ",
    role_content_admin: "content admin", role_co_admin: "co-admin", role_super_admin: "super admin",
    field_trash_retention_days: "Days until the owner's deleted items disappear from her trash view",
    field_auto_delete_own_trash: "Automatically delete my own trashed items after that many days",
    trash_hides_from_owner_in: "Hides from the owner in {n} day(s)",
    trash_auto_deletes_in: "Auto-deletes in {n} day(s)",
    trash_kept_until_manual: "Kept until manually deleted",
    theme_light: "Light", theme_dark: "Dark"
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
    field_photos: "Fotolar", field_products_included: "Hansı məhsullar daxildir",
    field_exclusive_items: "Yalnız bu kolleksiyaya məxsus məhsullar",
    field_collections_enabled: "Saytda Kolleksiyalar bölməsini göstər",
    add_exclusive_item: "+ Məxsusi məhsul əlavə et", remove: "Sil",
    btn_save_draft: "Qaralamanı saxla", btn_preview: "Önbaxış", btn_publish: "Saxla və dərc et", btn_cancel: "Ləğv et",
    btn_close_preview: "Önbaxışı bağla",
    preview_note: "Müştərilər bu dildə bunu belə görəcək:",
    preview_prev_photo: "Əvvəlki şəkil", preview_next_photo: "Növbəti şəkil",
    move_photo_up: "Sola", move_photo_down: "Sağa",
    login_email: "E-poçt", login_password: "Şifrə", sign_in: "Daxil ol",
    login_failed_prefix: "Daxil olma uğursuz oldu: ", not_admin_error: "Bu hesab AMILARY admini deyil.",
    confirm_trash_owner: "Bu zibilə atılsın? Təyin edilmiş gün sayından sonra sizin zibil qutunuzdan yox olacaq, lakin admin komandası ondan sonra da bərpa edə bilər.",
    confirm_trash_admin: "Bu zibilə atılsın? Kimsə onu həmişəlik silənə qədər (və ya özünüzün avtomatik silmə ayarını aktiv etmisinizsə, o silənə qədər) burada qalacaq.",
    confirm_delete_forever: "Bu həmişəlik silinsin? Bu geri qaytarıla bilməz.",
    draft_saved: "Qaralama saxlanıldı.", publish_success: "Dərc edildi \u2014 artıq saytda canlıdır.",
    publish_failed_prefix: "Dərc etmə uğursuz oldu: ",
    role_content_admin: "məzmun admini", role_co_admin: "yan-admin", role_super_admin: "baş admin",
    field_trash_retention_days: "Sahibənin sildiyi məhsulların onun zibil qutusundan yox olmasına qədər neçə gün keçməlidir",
    field_auto_delete_own_trash: "Mənim özümün zibilə atdıqlarımı həmin gün sayından sonra avtomatik sil",
    trash_hides_from_owner_in: "{n} gündən sonra sahibədən gizlənəcək",
    trash_auto_deletes_in: "{n} gündən sonra avtomatik silinəcək",
    trash_kept_until_manual: "Əl ilə silinənə qədər saxlanılır",
    theme_light: "İşıqlı", theme_dark: "Qaranlıq"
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
    field_photos: "Фото", field_products_included: "Какие товары входят в состав",
    field_exclusive_items: "Изделия только для этой коллекции",
    field_collections_enabled: "Показывать раздел «Коллекции» на сайте",
    add_exclusive_item: "+ Добавить эксклюзивное изделие", remove: "Удалить",
    btn_save_draft: "Сохранить черновик", btn_preview: "Предпросмотр", btn_publish: "Сохранить и опубликовать",
    btn_cancel: "Отмена", btn_close_preview: "Закрыть предпросмотр",
    preview_note: "Так это увидят клиенты на этом языке:",
    preview_prev_photo: "Предыдущее фото", preview_next_photo: "Следующее фото",
    move_photo_up: "Влево", move_photo_down: "Вправо",
    login_email: "Эл. почта", login_password: "Пароль", sign_in: "Войти",
    login_failed_prefix: "Не удалось войти: ", not_admin_error: "Этот аккаунт не является администратором AMILARY.",
    confirm_trash_owner: "Переместить в корзину? Через заданное число дней это исчезнет из вашей корзины, но команда администраторов сможет восстановить это и после.",
    confirm_trash_admin: "Переместить в корзину? Это останется здесь, пока кто-то не удалит навсегда (или пока не сработает ваша собственная настройка автоудаления, если она включена).",
    confirm_delete_forever: "Удалить это навсегда прямо сейчас? Это необратимо.",
    draft_saved: "Черновик сохранён.", publish_success: "Опубликовано \u2014 уже на сайте.",
    publish_failed_prefix: "Не удалось опубликовать: ",
    role_content_admin: "контент-администратор", role_co_admin: "со-администратор", role_super_admin: "супер-администратор",
    field_trash_retention_days: "Через сколько дней удалённые владелицей товары исчезают из её корзины",
    field_auto_delete_own_trash: "Автоматически удалять мои собственные товары из корзины через столько же дней",
    trash_hides_from_owner_in: "Исчезнет у владелицы через {n} дн.",
    trash_auto_deletes_in: "Автоудаление через {n} дн.",
    trash_kept_until_manual: "Хранится до ручного удаления",
    theme_light: "Светлая", theme_dark: "Тёмная"
  }
};

let adminLang = localStorage.getItem("amilary_admin_lang") || "en";
function t(key) { return (ADMIN_DICT[adminLang] && ADMIN_DICT[adminLang][key]) || key; }
function roleLabel(role) {
  if (role === "super_admin") return t("role_super_admin");
  if (role === "co_admin") return t("role_co_admin");
  return t("role_content_admin");
}
function isCoOrSuper(role) { return role === "co_admin" || role === "super_admin"; }

// Phone-camera photos are often huge (several MB, 3000px+ on a side), which
// is slow to load on the public site and isn't needed for a card-sized photo.
// Downscales to a max dimension and re-encodes as JPEG before upload; leaves
// already-small images and non-raster files (e.g. SVG) untouched.
const MAX_PHOTO_DIMENSION = 1600;
const PHOTO_JPEG_QUALITY = 0.85;

function resizeImageFile(file) {
  return new Promise((resolve) => {
    if (!file.type || !file.type.startsWith("image/") || file.type === "image/svg+xml") {
      resolve(file);
      return;
    }
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const longestSide = Math.max(img.naturalWidth, img.naturalHeight);
      if (longestSide <= MAX_PHOTO_DIMENSION) {
        resolve(file);
        return;
      }
      const scale = MAX_PHOTO_DIMENSION / longestSide;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (!blob) { resolve(file); return; }
        const jpegName = file.name.replace(/\.\w+$/, "") + ".jpg";
        resolve(new File([blob], jpegName, { type: "image/jpeg" }));
      }, "image/jpeg", PHOTO_JPEG_QUALITY);
    };
    img.onerror = () => { URL.revokeObjectURL(objectUrl); resolve(file); };
    img.src = objectUrl;
  });
}

// Lets an admin reorder a photo list in place (swap with left/right neighbor)
// instead of having to remove and re-upload photos to change their order.
function appendPhotoMoveButtons(cell, photosArray, idx, rerender) {
  const moveRow = document.createElement("div");
  moveRow.className = "photo-move-row";
  const leftBtn = document.createElement("button");
  leftBtn.type = "button";
  leftBtn.className = "btn btn-outline btn-small";
  leftBtn.textContent = "\u2039";
  leftBtn.setAttribute("aria-label", t("move_photo_up"));
  leftBtn.disabled = idx === 0;
  leftBtn.addEventListener("click", () => {
    [photosArray[idx - 1], photosArray[idx]] = [photosArray[idx], photosArray[idx - 1]];
    rerender();
  });
  const rightBtn = document.createElement("button");
  rightBtn.type = "button";
  rightBtn.className = "btn btn-outline btn-small";
  rightBtn.textContent = "\u203A";
  rightBtn.setAttribute("aria-label", t("move_photo_down"));
  rightBtn.disabled = idx === photosArray.length - 1;
  rightBtn.addEventListener("click", () => {
    [photosArray[idx], photosArray[idx + 1]] = [photosArray[idx + 1], photosArray[idx]];
    rerender();
  });
  moveRow.appendChild(leftBtn);
  moveRow.appendChild(rightBtn);
  cell.appendChild(moveRow);
}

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
let currentUserUid = "";
let currentUserRole = "";
let currentTab = "products";
let allProducts = [];
let allCollections = [];
let siteSettings = { collectionsEnabled: true, trashRetentionDays: 30 };
let myAutoDeleteOwnTrash = false;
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

// Theme: an explicit choice (light/dark) overrides the system preference and
// is remembered; with no explicit choice, @media(prefers-color-scheme) in the
// CSS decides, and neither switch button shows as pressed.
let adminTheme = localStorage.getItem("amilary_admin_theme");
function applyTheme() {
  if (adminTheme === "light" || adminTheme === "dark") {
    document.documentElement.setAttribute("data-theme", adminTheme);
  } else {
    document.documentElement.removeAttribute("data-theme");
  }
  document.querySelectorAll(".theme-switch button").forEach(function (b) {
    b.setAttribute("aria-pressed", b.getAttribute("data-theme-choice") === adminTheme ? "true" : "false");
  });
}
document.querySelectorAll(".theme-switch button").forEach(function (btn) {
  btn.addEventListener("click", function () {
    adminTheme = btn.getAttribute("data-theme-choice");
    localStorage.setItem("amilary_admin_theme", adminTheme);
    applyTheme();
  });
});
applyTheme();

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
  if (!role || !["content_admin", "co_admin", "super_admin"].includes(role)) {
    el("login-error").textContent = t("not_admin_error");
    await signOut(auth);
    return;
  }
  currentUserEmail = user.email;
  currentUserUid = user.uid;
  currentUserRole = role;
  loginScreen().hidden = true;
  appScreen().hidden = false;
  el("whoami").dataset.role = role;
  el("whoami").textContent = user.email + " (" + roleLabel(role) + ")";
  await loadAll();
  renderTab();
});

// ---------- Data loading ----------

async function loadAll() {
  const reads = [
    getDocs(collection(db, "products")),
    getDocs(collection(db, "collections")),
    getDoc(doc(db, "settings", "site")),
    getDoc(doc(db, "settings", "trash"))
  ];
  if (isCoOrSuper(currentUserRole)) reads.push(getDoc(doc(db, "admins", currentUserUid)));
  const [productsSnap, collectionsSnap, siteSnap, trashSnap, myAdminSnap] = await Promise.all(reads);

  allProducts = productsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  allCollections = collectionsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  siteSettings = {
    collectionsEnabled: siteSnap.exists() ? siteSnap.data().collectionsEnabled !== false : true,
    trashRetentionDays: trashSnap.exists() && trashSnap.data().trashRetentionDays > 0 ? trashSnap.data().trashRetentionDays : 30
  };
  myAutoDeleteOwnTrash = !!(myAdminSnap && myAdminSnap.exists() && myAdminSnap.data().autoDeleteOwnTrash);
}

async function setCollectionsEnabled(enabled) {
  await setDoc(doc(db, "settings", "site"), { collectionsEnabled: enabled }, { merge: true });
  siteSettings.collectionsEnabled = enabled;
  try { await refreshCatalogFn(); } catch (e) { /* next publish will catch up */ }
}

async function setTrashRetentionDays(days) {
  await setDoc(doc(db, "settings", "trash"), { trashRetentionDays: days }, { merge: true });
  siteSettings.trashRetentionDays = days;
  renderTab();
}

async function setMyAutoDeleteOwnTrash(enabled) {
  await updateDoc(doc(db, "admins", currentUserUid), { autoDeleteOwnTrash: enabled });
  myAutoDeleteOwnTrash = enabled;
  renderTab();
}

function liveItems(type) {
  const list = type === "products" ? allProducts : allCollections;
  return list.filter((it) => !it.deletedAt);
}

// Computed live from deletedAt + the *current* retention-days setting, rather
// than a timestamp frozen at delete time, so changing the setting applies
// immediately to items already in the trash, not just future deletions.
function daysLeftFromDeletion(deletedAt, retentionDays) {
  if (!deletedAt) return null;
  const elapsedMs = Date.now() - deletedAt.toMillis();
  const remainingMs = retentionDays * 24 * 60 * 60 * 1000 - elapsedMs;
  return Math.max(0, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
}

function trashedItems() {
  const items = [...allProducts, ...allCollections].filter((it) => it.deletedAt);
  if (isCoOrSuper(currentUserRole)) return items;
  // content_admin: items whose hide-from-owner timer has already elapsed
  // are gone from her view, even though they still exist for the admin team.
  const retentionDays = siteSettings.trashRetentionDays;
  return items.filter((it) => daysLeftFromDeletion(it.deletedAt, retentionDays) > 0);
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

  if (type === "collections") {
    const toggleLabel = document.createElement("label");
    toggleLabel.className = "lang-row";
    toggleLabel.style.marginBottom = "1em";
    const toggleCb = document.createElement("input");
    toggleCb.type = "checkbox";
    toggleCb.checked = !!siteSettings.collectionsEnabled;
    toggleCb.addEventListener("change", () => setCollectionsEnabled(toggleCb.checked));
    toggleLabel.appendChild(toggleCb);
    toggleLabel.append(" " + t("field_collections_enabled"));
    container.appendChild(toggleLabel);
  }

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
  const confirmMsg = isCoOrSuper(currentUserRole) ? t("confirm_trash_admin") : t("confirm_trash_owner");
  if (!confirm(confirmMsg)) return;
  // trashAutoDelete snapshots whether *this* admin's personal auto-delete
  // toggle was on at the moment of deletion; the actual day count is read
  // live from siteSettings.trashRetentionDays wherever it's displayed/acted on.
  const update = {
    deletedAt: serverTimestamp(),
    deletedByRole: currentUserRole,
    trashAutoDelete: isCoOrSuper(currentUserRole) ? myAutoDeleteOwnTrash : null
  };
  await updateDoc(doc(db, type, id), update);
  try { await refreshCatalogFn(); } catch (e) { /* next publish will catch up */ }
  await loadAll();
  renderTab();
}

async function restoreItem(type, id) {
  await updateDoc(doc(db, type, id), { deletedAt: null, deletedByRole: null, trashAutoDelete: null });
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

function trashHintFor(item) {
  const retentionDays = siteSettings.trashRetentionDays;
  if (currentUserRole === "content_admin") {
    const days = daysLeftFromDeletion(item.deletedAt, retentionDays);
    return days === null ? "" : t("trash_hides_from_owner_in").replace("{n}", days);
  }
  if (item.trashAutoDelete) {
    const days = daysLeftFromDeletion(item.deletedAt, retentionDays);
    return days === null ? "" : t("trash_auto_deletes_in").replace("{n}", days);
  }
  return t("trash_kept_until_manual");
}

function renderTrashSettings(container) {
  if (!isCoOrSuper(currentUserRole)) return;
  const wrap = document.createElement("div");
  wrap.className = "field-group";

  const daysLabel = document.createElement("label");
  daysLabel.className = "lang-row";
  daysLabel.append(t("field_trash_retention_days") + ": ");
  const daysInput = document.createElement("input");
  daysInput.type = "number";
  daysInput.min = "1";
  daysInput.style.maxWidth = "6em";
  daysInput.value = siteSettings.trashRetentionDays;
  daysInput.addEventListener("change", () => {
    const n = parseInt(daysInput.value, 10);
    if (n > 0) setTrashRetentionDays(n);
  });
  daysLabel.appendChild(daysInput);
  wrap.appendChild(daysLabel);

  const toggleLabel = document.createElement("label");
  toggleLabel.className = "lang-row";
  const toggleCb = document.createElement("input");
  toggleCb.type = "checkbox";
  toggleCb.checked = myAutoDeleteOwnTrash;
  toggleCb.addEventListener("change", () => setMyAutoDeleteOwnTrash(toggleCb.checked));
  toggleLabel.appendChild(toggleCb);
  toggleLabel.append(" " + t("field_auto_delete_own_trash"));
  wrap.appendChild(toggleLabel);

  container.appendChild(wrap);
}

function renderTrashView(container) {
  renderTrashSettings(container);
  const items = trashedItems();
  if (items.length === 0) {
    container.appendChild(Object.assign(document.createElement("p"), { textContent: t("trash_empty") }));
    return;
  }
  const grid = document.createElement("div");
  grid.className = "admin-grid";
  items.forEach((item) => {
    const type = allProducts.includes(item) ? "products" : "collections";
    const card = document.createElement("div");
    card.className = "admin-item-card";
    card.innerHTML = "<strong>" + escapeHtml(itemLabel(item)) + '</strong><p class="muted">' + t("in_trash") + "</p>" +
      '<p class="muted">' + escapeHtml(trashHintFor(item)) + "</p>";
    const restoreBtn = document.createElement("button");
    restoreBtn.className = "btn btn-outline btn-small";
    restoreBtn.textContent = t("restore");
    restoreBtn.addEventListener("click", () => restoreItem(type, item.id));
    card.appendChild(restoreBtn);
    if (isCoOrSuper(currentUserRole)) {
      const forgetBtn = document.createElement("button");
      forgetBtn.className = "btn btn-outline btn-small";
      forgetBtn.textContent = t("delete_forever");
      forgetBtn.addEventListener("click", () => deleteForever(type, item.id));
      card.appendChild(forgetBtn);
    }
    grid.appendChild(card);
  });
  container.appendChild(grid);
}

// ---------- Edit form ----------

function blankLangMap() { return { en: "", az: "", ru: "" }; }

function blankProduct() {
  return {
    name: blankLangMap(), description: blankLangMap(), inspiration: blankLangMap(), waMessage: blankLangMap(),
    status: "coming_soon", photos: []
  };
}

function blankCollection() {
  return {
    name: blankLangMap(), description: blankLangMap(), includesText: blankLangMap(), waMessage: blankLangMap(),
    productIds: [], exclusiveItems: [], status: "coming_soon", photos: []
  };
}

function openEditForm(type, id) {
  const isNew = id === null;
  const existing = isNew ? null : (type === "products" ? allProducts : allCollections).find((p) => p.id === id);
  const draft = isNew ? (type === "products" ? blankProduct() : blankCollection()) : JSON.parse(JSON.stringify(existing.draft));
  // Backfill fields that may be missing on docs created before this schema existed.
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
            appendPhotoMoveButtons(cell, item.photos, pIdx, renderExclPhotos);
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
            const file = await resizeImageFile(files[i]);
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
      appendPhotoMoveButtons(cell, draft.photos, i, renderPhotoList);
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
      const file = await resizeImageFile(files[i]);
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
      trashAutoDelete: null,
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
      trashAutoDelete: null,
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

  const photos = item.photos || [];
  if (photos.length > 1) {
    const sketch = overlay.querySelector(".card-sketch");
    const img = sketch.querySelector("img");
    let idx = 0;
    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "preview-photo-nav preview-photo-prev";
    prevBtn.setAttribute("aria-label", t("preview_prev_photo"));
    prevBtn.textContent = "\u2039";
    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "preview-photo-nav preview-photo-next";
    nextBtn.setAttribute("aria-label", t("preview_next_photo"));
    nextBtn.textContent = "\u203A";
    const counter = document.createElement("span");
    counter.className = "preview-photo-count";
    function update() {
      img.src = photos[idx];
      counter.textContent = (idx + 1) + " / " + photos.length;
    }
    prevBtn.addEventListener("click", () => { idx = (idx - 1 + photos.length) % photos.length; update(); });
    nextBtn.addEventListener("click", () => { idx = (idx + 1) % photos.length; update(); });
    sketch.appendChild(prevBtn);
    sketch.appendChild(nextBtn);
    sketch.appendChild(counter);
    update();
  }
}
