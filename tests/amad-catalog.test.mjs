import { expect, test } from "bun:test";
import {
  AMAD_PRODUCT_TYPES,
  amadSizesForType,
} from "../src/lib/catalog.ts";

test("AMAD catalog contains the five event products", () => {
  expect([...AMAD_PRODUCT_TYPES]).toEqual([
    "crewneck_sweatshirt",
    "hooded_sweatshirt",
    "polo",
    "tshirt",
    "pin",
  ]);
});

test("AMAD clothing sizes run from S through XXL", () => {
  expect(amadSizesForType("crewneck_sweatshirt")).toEqual(["S", "M", "L", "XL", "XXL"]);
  expect(amadSizesForType("hooded_sweatshirt")).toEqual(["S", "M", "L", "XL", "XXL"]);
  expect(amadSizesForType("polo")).toEqual(["S", "M", "L", "XL", "XXL"]);
  expect(amadSizesForType("tshirt")).toEqual(["S", "M", "L", "XL", "XXL"]);
});

test("pins have a single unique size", () => {
  expect(amadSizesForType("pin")).toEqual(["unique"]);
});