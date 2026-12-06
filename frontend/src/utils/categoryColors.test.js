import test from "node:test";
import assert from "node:assert/strict";
import { CATEGORY_PALETTE, buildCategoryColorMap, getCategoryColor } from "./categoryColors.js";

test("automatic color follows the position in the full list", () => {
  const map = buildCategoryColorMap([{ id: 7 }, { id: 3 }]);
  assert.equal(getCategoryColor(map, 3), CATEGORY_PALETTE[0]);
  assert.equal(getCategoryColor(map, 7), CATEGORY_PALETTE[1]);
});

test("a color chosen by the user wins over the automatic one", () => {
  const map = buildCategoryColorMap([{ id: 1, color: "#112233" }, { id: 2 }]);
  assert.equal(getCategoryColor(map, 1), "#112233");
  // the others keep their position-based color (they don't "shift" when one is chosen)
  assert.equal(getCategoryColor(map, 2), CATEGORY_PALETTE[1]);
});

test("palette colors are valid hex and unique", () => {
  assert.ok(CATEGORY_PALETTE.every((c) => /^#[0-9A-Fa-f]{6}$/.test(c)));
  assert.equal(new Set(CATEGORY_PALETTE).size, CATEGORY_PALETTE.length);
});
