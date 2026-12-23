// One-off migration: copies today's hardcoded product/collection content
// into Firestore, so draft and published start out identical to what's
// already live. Run once: `node scripts/seed-catalog.js`
// Requires ../service-account-key.json (never committed — see .gitignore).

const admin = require("firebase-admin");
const serviceAccount = require("../service-account-key.json");

admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
const db = admin.firestore();

function entry(fields) {
  return { draft: fields, published: fields, deletedAt: null, purgeAfter: null };
}

const products = {
  christmas: {
    name: { en: "Christmas Ornament", az: "Milad Bəzəyi", ru: "Рождественское украшение" },
    description: {
      en: "A beaded bauble or tree trimming, available each holiday season.",
      az: "Hər bayram mövsümündə təqdim olunan muncuqlu bir top və ya ağac bəzəyi.",
      ru: "Расшитый бисером шар или новогоднее украшение — только в праздничный сезон."
    },
    inspiration: {
      en: "Inspired by quiet winter evenings in Baku — pine branches catching lamplight, and the hush before the New Year.",
      az: "Bakının sakit qış axşamlarından ilhamlanıb — lampa işığında parıldayan şam budaqları və Yeni il ərəfəsinin sükutu.",
      ru: "Вдохновлено тихими зимними вечерами в Баку — ветками сосны, освещёнными фонарями, и тишиной перед Новым годом."
    },
    waMessage: {
      en: "Hi AMILARY! I'm interested in the Christmas Ornament.",
      az: "Salam AMILARY! Milad Bəzəyi ilə maraqlanıram.",
      ru: "Здравствуйте, AMILARY! Меня интересует Рождественское украшение."
    },
    status: "available",
    price: null,
    photos: []
  },
  brooch: {
    name: { en: "Beaded Brooch", az: "Muncuqlu Broş", ru: "Брошь из бисера" },
    description: {
      en: "A crystal and bead-embroidered brooch in a botanical or butterfly motif.",
      az: "Botanik və ya kəpənək motivli, kristal və muncuqla naxışlanmış broş.",
      ru: "Брошь, расшитая кристаллами и бисером, с ботаническим мотивом или бабочкой."
    },
    inspiration: {
      en: "Inspired by the orchids and butterflies that appear each spring in Absheron gardens.",
      az: "Abşeron bağlarında hər bahar peyda olan orxide çiçəkləri və kəpənəklərdən ilhamlanıb.",
      ru: "Вдохновлено орхидеями и бабочками, которые появляются каждую весну в садах Абшерона."
    },
    waMessage: {
      en: "Hi AMILARY! I'm interested in the Beaded Brooch.",
      az: "Salam AMILARY! Muncuqlu Broş ilə maraqlanıram.",
      ru: "Здравствуйте, AMILARY! Меня интересует Брошь из бисера."
    },
    status: "available",
    price: null,
    photos: []
  },
  clutch: {
    name: { en: "Pearl Clutch", az: "Mirvari Çanta", ru: "Жемчужный клатч" },
    description: {
      en: "A hand-beaded pearl and crystal evening bag, finished with feather trim.",
      az: "Əl ilə mirvari və kristalla bəzədilmiş, lələk haşiyəli axşam çantası.",
      ru: "Вечерняя сумка, расшитая жемчугом и кристаллами вручную, с отделкой перьями."
    },
    inspiration: {
      en: "Inspired by the Caspian at dusk — dark water, scattered light, and a touch of old-world glamour.",
      az: "Alacakaranlıqda Xəzər dənizindən ilhamlanıb — qaranlıq sular, səpələnmiş işıqlar və köhnə dövrün zərifliyi.",
      ru: "Вдохновлено Каспием в сумерках — тёмной водой, рассеянным светом и шармом ушедшей эпохи."
    },
    waMessage: {
      en: "Hi AMILARY! I'm interested in the Pearl Clutch.",
      az: "Salam AMILARY! Mirvari Çanta ilə maraqlanıram.",
      ru: "Здравствуйте, AMILARY! Меня интересует Жемчужный клатч."
    },
    status: "available",
    price: null,
    photos: []
  },
  novruz: {
    name: { en: "New for Novruz", az: "Novruz üçün yeni", ru: "Новинки к Новрузу" },
    description: {
      en: "Fresh designs are in the works for the Novruz season — check back soon.",
      az: "Novruz mövsümü üçün yeni dizaynlar hazırlanır — tezliklə.",
      ru: "Для сезона Новруз готовятся новые изделия — скоро на сайте."
    },
    inspiration: { en: "", az: "", ru: "" },
    waMessage: {
      en: "Hi AMILARY! Please notify me when the Novruz pieces launch.",
      az: "Salam AMILARY! Novruz məhsulları çıxanda mənə bildirin.",
      ru: "Здравствуйте, AMILARY! Пожалуйста, сообщите мне о старте продаж к Новрузу."
    },
    status: "coming_soon",
    price: null,
    photos: []
  }
};

const collections = {
  collection1: {
    name: { en: "Winter Garden Collection", az: "Qış Bağı Kolleksiyası", ru: "Коллекция «Зимний сад»" },
    description: {
      en: "A festive pairing of a beaded Christmas ornament and a botanical brooch — for the tree and the collar alike.",
      az: "Muncuqlu Milad bəzəyi ilə botanik broşun bayramsayağı birləşməsi — həm ağac, həm yaxalıq üçün.",
      ru: "Праздничное сочетание бисерного рождественского украшения и ботанической броши — для ёлки и для воротника."
    },
    includesText: {
      en: "Includes: Christmas Ornament + Beaded Brooch",
      az: "Daxildir: Milad Bəzəyi + Muncuqlu Broş",
      ru: "Состав: Рождественское украшение + Брошь из бисера"
    },
    waMessage: {
      en: "Hi AMILARY! I'm interested in the Winter Garden Collection.",
      az: "Salam AMILARY! Qış Bağı Kolleksiyası ilə maraqlanıram.",
      ru: "Здравствуйте, AMILARY! Меня интересует коллекция «Зимний сад»."
    },
    productIds: ["christmas", "brooch"],
    status: "available",
    photos: []
  },
  collection2: {
    name: { en: "Caspian Nights Collection", az: "Xəzər Gecələri Kolleksiyası", ru: "Коллекция «Каспийские ночи»" },
    description: {
      en: "An evening edit: a pearl clutch paired with a crystal brooch, for nights by the water.",
      az: "Axşam seçimi: mirvari çanta və kristal broş, dəniz kənarı gecələri üçün.",
      ru: "Вечерний дуэт: жемчужный клатч и брошь с кристаллами — для вечеров у моря."
    },
    includesText: {
      en: "Includes: Pearl Clutch + Beaded Brooch",
      az: "Daxildir: Mirvari Çanta + Muncuqlu Broş",
      ru: "Состав: Жемчужный клатч + Брошь из бисера"
    },
    waMessage: {
      en: "Hi AMILARY! I'm interested in the Caspian Nights Collection.",
      az: "Salam AMILARY! Xəzər Gecələri Kolleksiyası ilə maraqlanıram.",
      ru: "Здравствуйте, AMILARY! Меня интересует коллекция «Каспийские ночи»."
    },
    productIds: ["clutch", "brooch"],
    status: "available",
    photos: []
  },
  collection3: {
    name: { en: "Novruz Bloom Collection", az: "Novruz Çiçəyi Kolleksiyası", ru: "Коллекция «Новруз. Цветение»" },
    description: {
      en: "A preview edit for the Novruz season, pairing new seasonal pieces with a signature brooch.",
      az: "Novruz mövsümü üçün önizləmə seçimi, yeni mövsümi məhsulları imza broşla birləşdirir.",
      ru: "Превью к сезону Новруз — новые сезонные изделия в паре с фирменной брошью."
    },
    includesText: {
      en: "Includes: New for Novruz + Beaded Brooch",
      az: "Daxildir: Novruz yeniliyi + Muncuqlu Broş",
      ru: "Состав: Новинка к Новрузу + Брошь из бисера"
    },
    waMessage: {
      en: "Hi AMILARY! Please notify me about the Novruz Bloom Collection.",
      az: "Salam AMILARY! Novruz Çiçəyi Kolleksiyası haqqında mənə bildirin.",
      ru: "Здравствуйте, AMILARY! Пожалуйста, сообщите мне о коллекции «Новруз. Цветение»."
    },
    productIds: ["novruz", "brooch"],
    status: "coming_soon",
    photos: []
  }
};

async function seed() {
  const batch = db.batch();
  const now = admin.firestore.FieldValue.serverTimestamp();

  for (const [id, fields] of Object.entries(products)) {
    const ref = db.collection("products").doc(id);
    batch.set(ref, { ...entry(fields), createdAt: now, updatedAt: now });
  }
  for (const [id, fields] of Object.entries(collections)) {
    const ref = db.collection("collections").doc(id);
    batch.set(ref, { ...entry(fields), createdAt: now, updatedAt: now });
  }

  await batch.commit();
  console.log(`Seeded ${Object.keys(products).length} products and ${Object.keys(collections).length} collections.`);
}

seed().then(() => process.exit(0)).catch((err) => {
  console.error(err);
  process.exit(1);
});
