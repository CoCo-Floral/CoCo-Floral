// ================== Доставка: самовивіз або таксі по зонах ==================
// Ціни зон — ті самі, що на сторінці «Доставка та оплата». Якщо змінюються там,
// треба змінити й тут, і в скрипті сторінки оформлення (Webflow → Checkout → Footer code).
// Сайт надсилає: Delivery = "Pickup" | "Taxi" (старі версії — "Courier"),
// District = район, який обрала людина, і Zone = ключ зони (для старих версій сторінки).
// Якщо район відомий, зону визначаємо за ним тут, на сервері, а не беремо з браузера.

export const DELIVERY_ZONES = {
  zone1: {
    title: "Зона 1",
    areas: "Печерський, Шевченківський, Голосіївський райони",
    price: 250,
  },
  zone2: {
    title: "Зона 2",
    areas: "Солом’янський, Подільський, Оболонський, Святошинський райони",
    price: 400,
  },
  zone3: {
    title: "Зона 3 — лівий берег",
    areas: "Дарницький, Дніпровський, Деснянський райони",
    price: 500,
  },
  suburbs: {
    title: "Передмістя",
    areas: "Ірпінь, Буча, Бровари та інші — точну вартість порахуємо за адресою",
    price: 700,
  },
};

// Район → зона. Назви ті самі, що в списку «Район доставки» на сторінці оформлення.
export const DISTRICT_ZONES = {
  "Голосіївський": "zone1",
  "Печерський": "zone1",
  "Шевченківський": "zone1",
  "Оболонський": "zone2",
  "Подільський": "zone2",
  "Святошинський": "zone2",
  "Солом’янський": "zone2",
  "Дарницький": "zone3",
  "Деснянський": "zone3",
  "Дніпровський": "zone3",
  "Передмістя": "suburbs",
};

// Однаково розпізнаємо «Солом'янський» з різними апострофами і без слова «район»
function districtKey(value) {
  return String(value ?? "")
    .trim()
    .replace(/['ʼ`´]/g, "’")
    .replace(/\s+район$/i, "")
    .toLowerCase();
}
const DISTRICTS_BY_KEY = Object.fromEntries(
  Object.keys(DISTRICT_ZONES).map((name) => [districtKey(name), name])
);
export function findDistrict(value) {
  return DISTRICTS_BY_KEY[districtKey(value)] || null;
}

// "pickup" -> Pickup; "taxi" і старі "courier" / "delivery" -> Taxi
export function normalizeDelivery(value) {
  const s = String(value ?? "").trim().toLowerCase();
  if (!s) return null;
  if (s === "pickup") return "Pickup";
  if (["taxi", "courier", "delivery"].includes(s)) return "Taxi";
  return null;
}

// Повертає { type, zone, title, price } — price у гривнях, входить у суму замовлення.
export function resolveDelivery(data = {}) {
  const type = normalizeDelivery(data.Delivery);

  if (type === "Taxi") {
    const district = findDistrict(data.District);
    const zoneKey = district
      ? DISTRICT_ZONES[district]
      : String(data.Zone ?? data.DeliveryZone ?? "").trim().toLowerCase();
    const zone = DELIVERY_ZONES[zoneKey];
    if (!zone) {
      // Стара версія сторінки оформлення не надсилає зону. Замовлення приймаємо,
      // вартість доставки менеджер уточнить телефоном.
      return { type, zone: null, title: "Доставка таксі (зону не вказано)", price: 0 };
    }
    const place = district && district !== "Передмістя" ? ` (${district} район)` : "";
    return {
      type,
      zone: zoneKey,
      zone_title: zone.title,
      district,
      title: `Доставка таксі — ${zone.title}${place}`,
      price: zone.price,
    };
  }

  if (type === "Pickup") {
    return { type, zone: null, title: "Самовивіз зі студії", price: 0 };
  }

  return { type: null, zone: null, title: null, price: 0 };
}
