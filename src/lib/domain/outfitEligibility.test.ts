import { describe, expect, it } from "vitest";
import { createSeedItems, defaultOutfitQuery } from "@/lib/demoData";
import { getOutfitSuggestions } from "@/lib/domain/outfitGenerator";
import type { WardrobeItem } from "@/lib/types";

const topId = "itm_navy_oxford";
const alternateTopId = "itm_navy_poplin";
const bottomId = "itm_khaki_chinos";
const missingId = "missing";

const seedCloset = createSeedItems().filter((item) =>
  [topId, alternateTopId, bottomId].includes(item.id)
);
const archivedTopCloset = seedCloset.map((item): WardrobeItem =>
  item.id === topId ? { ...item, status: "archived" } : item
);

const itemIdSubsets = [topId, alternateTopId, bottomId, missingId].reduce<string[][]>(
  (subsets, id) => [...subsets, ...subsets.map((subset) => [...subset, id])],
  [[]]
);

describe("outfit eligibility contract", () => {
  it("honors required and excluded items in a request with a valid outfit", () => {
    const results = getOutfitSuggestions(seedCloset, {
      ...defaultOutfitQuery,
      includeItemIds: [topId, bottomId],
      excludeItemIds: [alternateTopId]
    });

    expect(results.map(({ items }) => items.map(({ id }) => id))).toEqual([[topId, bottomId]]);
  });

  it("returns no outfits when a required item is also excluded", () => {
    const results = getOutfitSuggestions(seedCloset, {
      ...defaultOutfitQuery,
      includeItemIds: [topId],
      excludeItemIds: [topId]
    });

    expect(results).toEqual([]);
  });

  it("returns no outfits when a required item is archived", () => {
    const results = getOutfitSuggestions(archivedTopCloset, {
      ...defaultOutfitQuery,
      includeItemIds: [topId]
    });

    expect(results).toEqual([]);
  });

  it.each([
    { name: "active closet", closet: seedCloset },
    { name: "closet with an archived top", closet: archivedTopCloset },
    { name: "empty closet", closet: [] }
  ])("checks every required and excluded subset for $name", ({ closet }) => {
    for (const includeItemIds of itemIdSubsets) {
      for (const excludeItemIds of itemIdSubsets) {
        const results = getOutfitSuggestions(closet, {
          ...defaultOutfitQuery,
          includeItemIds,
          excludeItemIds
        });
        const request = JSON.stringify({ includeItemIds, excludeItemIds });

        if (includeItemIds.some((id) => excludeItemIds.includes(id))) {
          expect(results, request).toEqual([]);
        }

        for (const { items } of results) {
          const ids = items.map(({ id }) => id);
          expect(ids, request).toEqual(expect.arrayContaining(includeItemIds));
          for (const item of items) {
            expect(closet, request).toContainEqual(item);
            expect(item.status, request).toBe("active");
            expect(excludeItemIds, request).not.toContain(item.id);
          }
        }
      }
    }
  });
});
