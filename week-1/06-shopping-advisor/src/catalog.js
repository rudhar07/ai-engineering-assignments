import { products as defaultProducts } from "./data.js";

// Deterministic store logic. Filtering, stock and totals are decided here, not by the LLM.

const CATEGORY_ALIASES = { laptops: "laptop", accessory: "accessories" };

export function normalise(text) {
  return String(text ?? "").trim().toLowerCase().replace(/\s+/g, " ");
}

// "16GB" -> 16. Products without a RAM field (accessories) give null.
export function parseRamGB(ram) {
  const match = /^(\d+(?:\.\d+)?)\s*gb$/i.exec(String(ram ?? "").trim());
  return match ? Number(match[1]) : null;
}

function toResult(p) {
  return {
    name: p.name,
    category: p.category,
    priceINR: p.price,
    ram: p.ram ?? null,
    stock: p.stock,
    inStock: p.stock > 0,
  };
}

// Exact name first, then a partial match in either direction ("asus" or "ASUS Vivobook 15").
function matchProducts(productName, catalogue) {
  const wanted = normalise(productName);
  if (!wanted) return [];
  const exact = catalogue.filter((p) => normalise(p.name) === wanted);
  if (exact.length) return exact;
  return catalogue.filter((p) => {
    const name = normalise(p.name);
    return name.includes(wanted) || wanted.includes(name);
  });
}

export function searchProduct(productName, catalogue = defaultProducts) {
  const matches = matchProducts(productName, catalogue);
  if (matches.length === 1) return { found: true, product: toResult(matches[0]) };
  if (matches.length > 1) {
    return {
      found: false,
      ambiguous: true,
      message: "More than one product matches. Ask the user which one they mean.",
      matches: matches.map((p) => p.name),
    };
  }
  return {
    found: false,
    message: "This product is not in our store catalogue.",
    storeProducts: catalogue.map((p) => p.name),
  };
}

export function checkStock(productName, catalogue = defaultProducts) {
  const result = searchProduct(productName, catalogue);
  if (!result.found) return result;
  const { name, stock, inStock } = result.product;
  return {
    found: true,
    name,
    stock,
    available: inStock,
    message: inStock ? `${stock} unit(s) in stock.` : "Out of stock. Not available for immediate purchase.",
  };
}

export function filterProducts({ category, maxPrice, minRamGB }, catalogue = defaultProducts) {
  let wanted = normalise(category);
  wanted = CATEGORY_ALIASES[wanted] ?? wanted;
  const knownCategories = [...new Set(catalogue.map((p) => p.category))];

  if (!knownCategories.includes(wanted)) {
    return { category: wanted, count: 0, products: [], message: "Unknown category.", knownCategories };
  }

  const matches = catalogue
    .filter((p) => p.category === wanted)
    .filter((p) => maxPrice === undefined || p.price <= maxPrice) // inclusive
    .filter((p) => {
      if (minRamGB === undefined) return true;
      const ram = parseRamGB(p.ram);
      return ram !== null && ram >= minRamGB; // no RAM info -> cannot satisfy a RAM filter
    })
    .sort((a, b) => a.price - b.price)
    .map(toResult);

  return {
    category: wanted,
    filters: { maxPrice: maxPrice ?? null, minRamGB: minRamGB ?? null },
    count: matches.length,
    inStockCount: matches.filter((p) => p.inStock).length,
    products: matches,
  };
}

// Bonus: combined price of selected products, with stock and budget checks.
export function calculateBundle({ items, budget }, catalogue = defaultProducts) {
  const lines = [];
  const problems = [];

  for (const { productName, quantity } of items) {
    const found = searchProduct(productName, catalogue);
    if (!found.found) {
      problems.push({ productName, ...found });
      continue;
    }
    const p = found.product;
    lines.push({
      name: p.name,
      quantity,
      unitPriceINR: p.priceINR,
      lineTotalINR: p.priceINR * quantity,
      enoughStock: p.stock >= quantity,
      stock: p.stock,
    });
  }

  if (problems.length) {
    return { ok: false, message: "Some products could not be identified.", problems };
  }

  const totalINR = lines.reduce((sum, l) => sum + l.lineTotalINR, 0);
  const result = { ok: true, lines, totalINR, allInStock: lines.every((l) => l.enoughStock) };

  if (budget !== undefined) {
    result.budgetINR = budget;
    result.withinBudget = totalINR <= budget;
    result.differenceINR = budget - totalINR; // negative means over budget
  }
  return result;
}
