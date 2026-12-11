// ================== «Додати до букета» (супутні подарунки в кошику) ==================
// GET /upsell.json → { ok, items: [{ productId, skuId, slug, name, variant, price, image }] }
//
// Які товари: у товарі (Webflow → Products) увімкнено перемикач «Додати до букета»
// (slug dodati-do-buketa). Пропускаються чернетки, архівні, ще не опубліковані,
// «Очікується» (поле «Наявність») і з увімкненим «Немає в наявності».
// Для товарів з кількома варіантами береться варіант за замовчуванням (default-sku).
//
// Скрипт у шапці сайту малює з цього списку блок у кошику та на оформленні замовлення
// і додає товар у кошик через Webflow Commerce (потрібні productId і skuId).
// Кеш 10 хв; скидається після публікації сайту (вебхук Webflow «Site publish»).

export const UPSELL_FIELD = "dodati-do-buketa";
const WAIT_OPTION_ID = "5fcfcaf1fcd3d91fd99c4fe21649a10f"; // «Наявність» → «Очікується»
const CACHE_MS = 10 * 60 * 1000;
const MAX_ITEMS = 20;

// Сайт і тестовий піддомен: блок перевіряють на *.webflow.io до публікації на основний домен
const UPSELL_ORIGINS = ["https://cocofloralcouturekyiv.ua", "https://coco-floral.webflow.io"];

// «Наявність»: Webflow віддає id опції, але про всяк випадок розуміємо і назву
function isWaiting(v) {
  const s = String(v ?? "").toLowerCase();
  return s === WAIT_OPTION_ID || s.includes("очіку");
}

// Назва варіанта з sku-values і sku-properties товару: «250 мл»
function variantLabel(product, skuValues) {
  const props = product?.fieldData?.["sku-properties"];
  if (!Array.isArray(props) || !skuValues || typeof skuValues !== "object") return "";
  const parts = [];
  for (const p of props) {
    const val = skuValues[p.id];
    const e = (p.enum || []).find((x) => x.id === val);
    if (e?.name) parts.push(String(e.name).trim());
  }
  return parts.join(", ");
}

function priceOf(raw, scale) {
  const v = Number(raw?.value);
  if (!Number.isFinite(v) || v <= 0) return null;
  return Math.round((v / scale) * 100) / 100;
}

// skus — плоский список з createWebflowClient().listSkus() (кожен SKU містить свій товар)
export function buildUpsell(skus, { scale = 100 } = {}) {
  const byProduct = new Map();
  for (const s of skus || []) {
    if (!s?.productId) continue;
    if (!byProduct.has(s.productId)) byProduct.set(s.productId, []);
    byProduct.get(s.productId).push(s);
  }

  const items = [];
  for (const list of byProduct.values()) {
    const product = list[0].product || {};
    const f = product.fieldData || {};
    if (f[UPSELL_FIELD] !== true) continue;
    if (list[0].isDraft || product.isArchived) continue;
    if (product.lastPublished === null) continue;
    if (isWaiting(f.nayavnist) || f["nemaie-v-nayavnosti"] === true) continue;

    const def = list.find((s) => s.skuId === f["default-sku"]) || list[0];
    const price = priceOf(def.priceRaw, scale);
    const slug = String(f.slug || "").trim();
    if (!price || !slug || !def.skuId) continue;

    items.push({
      productId: def.productId,
      skuId: def.skuId,
      slug,
      name: String(f.name || def.title || "").trim(),
      variant: list.length > 1 ? variantLabel(product, def.skuValues) : "",
      price,
      image: def.image || "",
    });
  }
  return items.slice(0, MAX_ITEMS);
}

export function registerUpsell(app, { wf, getScale = () => 100 }) {
  let cache = { items: null, at: 0 };
  let pending = null;

  async function load() {
    if (cache.items && Date.now() - cache.at < CACHE_MS) return cache.items;
    if (!pending) {
      pending = wf
        .listSkus()
        .then((skus) => {
          let scale = 100;
          try {
            scale = getScale(skus);
          } catch (err) {
            console.warn("[upsell] одиниці ціни не визначено, беру ×100:", err?.message || err);
          }
          cache = { items: buildUpsell(skus, { scale }), at: Date.now() };
          return cache.items;
        })
        .finally(() => {
          pending = null;
        });
    }
    return pending;
  }

  app.get("/upsell.json", async (req, res) => {
    const origin = req.headers.origin;
    if (origin && UPSELL_ORIGINS.includes(origin)) {
      res.set("Access-Control-Allow-Origin", origin);
      res.set("Vary", "Origin");
    }
    try {
      const items = await load();
      res.set("Cache-Control", "public, max-age=300");
      return res.json({ ok: true, items });
    } catch (err) {
      console.error("[upsell]", err?.message || err);
      if (cache.items) return res.json({ ok: true, items: cache.items, stale: true });
      return res.status(502).json({ ok: false, error: "Upsell temporarily unavailable" });
    }
  });

  return {
    // після публікації: наступний запит читає Webflow заново, а старий список лишається запасним
    invalidate() {
      cache = { ...cache, at: 0 };
    },
  };
}
