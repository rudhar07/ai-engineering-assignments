import { tool } from "langchain";
import * as z from "zod";
import { searchProduct, filterProducts, checkStock, calculateBundle } from "./catalog.js";

function logTool(name, input, output) {
  console.log(`[tool] ${name} input=${JSON.stringify(input)} -> ${JSON.stringify(output)}`);
}

const productName = z.string().trim().min(1).max(100).describe("Product name as the user wrote it, e.g. 'MacBook Air'");

export const searchProductTool = tool(
  async (input) => {
    const out = searchProduct(input.productName);
    logTool("search_product", input, out);
    return JSON.stringify(out);
  },
  {
    name: "search_product",
    description: "Look up ONE product in our store by name. Returns our store price (INR), RAM and stock.",
    schema: z.object({ productName }),
  }
);

export const filterProductsTool = tool(
  async (input) => {
    const out = filterProducts(input);
    logTool("filter_products", input, out);
    return JSON.stringify(out);
  },
  {
    name: "filter_products",
    description:
      "List store products in a category (laptop or accessories), optionally with a maximum price (inclusive, INR) and minimum RAM in GB. Results include stock, so out-of-stock items are visible.",
    schema: z.object({
      category: z.string().trim().min(1).max(40).describe("Category: 'laptop' or 'accessories'"),
      maxPrice: z.number().finite().nonnegative().optional().describe("Maximum price in INR, inclusive"),
      minRamGB: z.number().int().min(1).max(256).optional().describe("Minimum RAM in GB, e.g. 16"),
    }),
  }
);

export const checkStockTool = tool(
  async (input) => {
    const out = checkStock(input.productName);
    logTool("check_stock", input, out);
    return JSON.stringify(out);
  },
  {
    name: "check_stock",
    description: "Check whether a store product is available right now and how many units are in stock.",
    schema: z.object({ productName }),
  }
);

export const bundleTool = tool(
  async (input) => {
    const out = calculateBundle(input);
    logTool("calculate_bundle_price", input, out);
    return JSON.stringify(out);
  },
  {
    name: "calculate_bundle_price",
    description:
      "Calculate the exact combined store price of several products (with quantities) and check it against an optional budget. Use this instead of adding prices yourself.",
    schema: z.object({
      items: z
        .array(z.object({ productName, quantity: z.number().int().min(1).max(20).default(1) }))
        .min(1)
        .max(10),
      budget: z.number().finite().nonnegative().optional().describe("Budget in INR"),
    }),
  }
);

export const storeTools = [searchProductTool, filterProductsTool, checkStockTool, bundleTool];
