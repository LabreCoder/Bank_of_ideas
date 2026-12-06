// Category color: the one the user chose (category.color, "#RRGGBB") or,
// if none was chosen, an automatic one based on position.
// One stable color per category, used in every Dashboard block
// (funnel squares, bars, agenda dots). The color depends on the
// category's position in the FULL list (sorted by id), so it doesn't change
// when the cycle filter narrows the displayed data.
//
// Deliberately soft palette: it has enough contrast both on the
// light surface and on the dark card.
export const CATEGORY_PALETTE = [
  "#A99CF0",
  "#8FD0B5",
  "#EDB27A",
  "#D98BA3",
  "#7FB5E8",
  "#E3CE74",
  "#B8A58F",
  "#A6D67C",
  "#E58A8A",
  "#6FCFD0",
  "#C9A0DC",
  "#9AA5B1",
];
const PALETTE = CATEGORY_PALETTE;

export const UNCATEGORIZED_COLOR = "#9CA3AF";

export function buildCategoryColorMap(categories) {
  const map = new Map();
  [...categories]
    .sort((a, b) => a.id - b.id)
    .forEach((category, index) => {
      map.set(category.id, category.color || PALETTE[index % PALETTE.length]);
    });
  return map;
}

export function getCategoryColor(colorMap, categoryId) {
  return colorMap.get(categoryId) ?? UNCATEGORIZED_COLOR;
}
