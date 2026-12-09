// ================== Доставка: самовивіз або таксі по зонах ==================
// Ціни зон — ті самі, що на сторінці «Доставка та оплата». Якщо змінюються там,
// треба змінити й тут, і в скрипті сторінки оформлення (Webflow → Checkout → Footer code).
// Сайт надсилає: Delivery = "Pickup" | "Taxi" (старі версії — "Courier"), Zone = ключ зони.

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
    const zoneKey = String(data.Zone ?? data.DeliveryZone ?? "").trim().toLowerCase();
    const zone = DELIVERY_ZONES[zoneKey];
    if (!zone) {
      // Стара версія сторінки оформлення не надсилає зону. Замовлення приймаємо,
      // вартість доставки менеджер уточнить телефоном.
      return { type, zone: null, title: "Доставка таксі (зону не вказано)", price: 0 };
    }
    return {
      type,
      zone: zoneKey,
      zone_title: zone.title,
      title: `Доставка таксі — ${zone.title}`,
      price: zone.price,
    };
  }

  if (type === "Pickup") {
    return { type, zone: null, title: "Самовивіз зі студії", price: 0 };
  }

  return { type: null, zone: null, title: null, price: 0 };
}
