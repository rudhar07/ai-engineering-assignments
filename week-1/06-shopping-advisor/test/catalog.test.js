import { test } from "node:test";
import assert from "node:assert/strict";
import { products } from "../src/data.js";
import { searchProduct, checkStock, filterProducts, parseRamGB, calculateBundle } from "../src/catalog.js";

test("search_product logic: exact, case-insensitive and partial names", () => {
  assert.equal(searchProduct("MacBook Air").product.priceINR, 90000);
  assert.equal(searchProduct("  macbook   air ").product.name, "MacBook Air");
  assert.equal(searchProduct("asus").product.name, "ASUS Vivobook");
  assert.equal(searchProduct("ASUS Vivobook 15").product.name, "ASUS Vivobook");
});

test("search_product logic: unknown and ambiguous names", () => {
  const unknown = searchProduct("iPhone 15");
  assert.equal(unknown.found, false);
  assert.equal(unknown.storeProducts.length, 6);

  const ambiguous = searchProduct("book"); // MacBook Air and ASUS Vivobook
  assert.equal(ambiguous.ambiguous, true);
  assert.deepEqual(ambiguous.matches.sort(), ["ASUS Vivobook", "MacBook Air"]);
});

test("check_stock logic: zero stock is not available", () => {
  assert.deepEqual(checkStock("Dell Inspiron"), {
    found: true,
    name: "Dell Inspiron",
    stock: 0,
    available: false,
    message: "Out of stock. Not available for immediate purchase.",
  });
  assert.equal(checkStock("Logitech Mouse").available, true);
  assert.equal(checkStock("Pixel").found, false);
});

test("parseRamGB handles strings and missing values", () => {
  assert.equal(parseRamGB("16GB"), 16);
  assert.equal(parseRamGB("8 gb"), 8);
  assert.equal(parseRamGB(undefined), null);
  assert.equal(parseRamGB("lots"), null);
});

test("filter: laptops <= 60000 gives Lenovo, ASUS and Dell with stock info (maxPrice inclusive)", () => {
  const out = filterProducts({ category: "laptop", maxPrice: 60000 });
  assert.deepEqual(out.products.map((p) => p.name), ["Lenovo IdeaPad", "ASUS Vivobook", "Dell Inspiron"]);
  assert.equal(out.products.find((p) => p.name === "Dell Inspiron").inStock, false);
  assert.equal(out.inStockCount, 2);

  assert.ok(!filterProducts({ category: "laptop", maxPrice: 59999 }).products.some((p) => p.name === "Dell Inspiron"));
});

test("filter: 16GB within 60000 gives ASUS (in stock) and Dell (out of stock)", () => {
  const out = filterProducts({ category: "laptops", maxPrice: 60000, minRamGB: 16 });
  assert.deepEqual(
    out.products.map((p) => [p.name, p.inStock]),
    [["ASUS Vivobook", true], ["Dell Inspiron", false]]
  );
  assert.equal(filterProducts({ category: "laptop", minRamGB: 32 }).count, 0);
});

test("filter: accessories without RAM never match a RAM filter; unknown category", () => {
  assert.equal(filterProducts({ category: "accessories" }).count, 2);
  assert.equal(filterProducts({ category: "accessories", minRamGB: 8 }).count, 0);
  const phones = filterProducts({ category: "phones" });
  assert.equal(phones.count, 0);
  assert.deepEqual(phones.knownCategories, ["laptop", "accessories"]);
});

test("bonus bundle: laptop + mouse + keyboard vs a 60000 budget", () => {
  const out = calculateBundle({
    items: [
      { productName: "ASUS Vivobook", quantity: 1 },
      { productName: "Logitech Mouse", quantity: 1 },
      { productName: "Mechanical Keyboard", quantity: 1 },
    ],
    budget: 60000,
  });
  assert.equal(out.totalINR, 60000);
  assert.equal(out.withinBudget, true);
  assert.equal(out.differenceINR, 0);

  const over = calculateBundle({ items: [{ productName: "MacBook Air", quantity: 1 }], budget: 60000 });
  assert.equal(over.differenceINR, -30000);
  assert.equal(calculateBundle({ items: [{ productName: "Dell Inspiron", quantity: 1 }] }).allInStock, false);
  assert.equal(calculateBundle({ items: [{ productName: "Nope", quantity: 1 }] }).ok, false);
});

test("catalogue is not mutated by any lookup", () => {
  const before = JSON.stringify(products);
  filterProducts({ category: "laptop", maxPrice: 1 });
  calculateBundle({ items: [{ productName: "ASUS Vivobook", quantity: 2 }] });
  assert.equal(JSON.stringify(products), before);
});
