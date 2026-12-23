// Shared render logic for AMILARY products/collections — used by both the
// admin preview screen and the public site, so what she previews is exactly
// what customers see. No framework, no build step (matches the main site).

export const WHATSAPP_NUMBER = "994000000000"; // placeholder — not a real line

export function buildWaLink(prefill) {
  var base = "https://wa.me/" + WHATSAPP_NUMBER;
  if (prefill) base += "?text=" + encodeURIComponent(prefill);
  return base;
}

function esc(s) {
  var d = document.createElement("div");
  d.textContent = s == null ? "" : String(s);
  return d.innerHTML;
}

function photoOrPlaceholder(photos) {
  if (photos && photos.length > 0) {
    return '<img src="' + esc(photos[0]) + '" alt="" loading="lazy">';
  }
  return '<div class="card-sketch-empty" aria-hidden="true"></div>';
}

// Renders one product card. `item` is { id, name, description, waMessage,
// status, price, photos } (the published/draft fields for a product doc).
export function renderProductCard(item, lang, labels) {
  var isSoon = item.status === "coming_soon";
  var btnLabel = isSoon ? labels.notify : labels.inquire;
  var priceHtml = (!isSoon && item.price) ? '<p class="price">' + esc(item.price) + "</p>" : "";
  return (
    '<div class="card' + (isSoon ? " card-soon" : "") + '" data-product="' + esc(item.id) + '" role="button" tabindex="0">' +
      (isSoon ? '<span class="badge-soon">' + esc(labels.comingSoon) + "</span>" : "") +
      '<div class="card-sketch">' + photoOrPlaceholder(item.photos) + "</div>" +
      "<h3>" + esc(item.name && item.name[lang]) + "</h3>" +
      '<p class="desc">' + esc(item.description && item.description[lang]) + "</p>" +
      priceHtml +
      '<a class="btn btn-outline btn-small whatsapp-link" href="' +
        buildWaLink(item.waMessage && item.waMessage[lang]) +
        '" target="_blank" rel="noopener">' + esc(btnLabel) + "</a>" +
    "</div>"
  );
}

// Renders one collection card. `item` additionally has `includesText`.
export function renderCollectionCard(item, lang, labels) {
  var isSoon = item.status === "coming_soon";
  var btnLabel = isSoon ? labels.notify : labels.inquire;
  return (
    '<div class="card' + (isSoon ? " card-soon" : "") + '" data-collection="' + esc(item.id) + '" role="button" tabindex="0">' +
      (isSoon ? '<span class="badge-soon">' + esc(labels.preview) + "</span>" : "") +
      '<div class="card-sketch">' + photoOrPlaceholder(item.photos) + "</div>" +
      "<h3>" + esc(item.name && item.name[lang]) + "</h3>" +
      '<p class="desc">' + esc(item.description && item.description[lang]) + "</p>" +
      '<p class="collection-includes">' + esc(item.includesText && item.includesText[lang]) + "</p>" +
      '<a class="btn btn-outline btn-small whatsapp-link" href="' +
        buildWaLink(item.waMessage && item.waMessage[lang]) +
        '" target="_blank" rel="noopener">' + esc(btnLabel) + "</a>" +
    "</div>"
  );
}

export function renderCatalog(catalog, lang, labels) {
  var products = (catalog.products || []).map(function (p) { return renderProductCard(p, lang, labels); }).join("");
  var collections = (catalog.collections || []).map(function (c) { return renderCollectionCard(c, lang, labels); }).join("");
  return { productsHtml: products, collectionsHtml: collections };
}
