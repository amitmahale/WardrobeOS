import { describe, expect, it } from "vitest";
import { getOutfitSuggestions } from "@/lib/domain/outfitGenerator";
import { scoreOutfit } from "@/lib/domain/outfitScorer";
import type { OutfitQuery, WardrobeItem } from "@/lib/types";

function item(overrides: Partial<WardrobeItem> & Pick<WardrobeItem, "id">): WardrobeItem {
  return {
    name: overrides.id,
    category: "top",
    subcategory: "shirt",
    primaryColor: "navy",
    pattern: "solid",
    material: "cotton",
    warmth: 2,
    formality: 3,
    seasons: ["all"],
    occasions: ["dinner"],
    fitNotes: "",
    brand: "",
    wearCount: 0,
    lastWornAt: null,
    status: "active",
    createdAt: "",
    updatedAt: "",
    ...overrides
  };
}

const oxford = item({ id: "oxford" });
const excluded = item({ id: "excluded" });
const archived = item({ id: "archived", status: "archived" });
const wool = item({ id: "wool", material: "wool", seasons: ["winter"], warmth: 5 });
const linen = item({ id: "linen", material: "linen", seasons: ["summer"], warmth: 1 });
const chinos = item({ id: "chinos", category: "bottom", primaryColor: "tan", seasons: ["summer"] });
const otherChinos = { ...chinos, id: "other-chinos" };
const closet = [oxford, excluded, archived, wool, linen, chinos, otherChinos];
const query: OutfitQuery = {
  occasion: "dinner",
  dressLevel: "dinner",
  temperatureBand: "hot",
  weather: "dry",
  includeItemIds: [chinos.id],
  excludeItemIds: [excluded.id],
  preferLeastWorn: false,
  freshnessBias: 0
};

describe("outfit substitutions", () => {
  it("keeps pinned trousers and skips invalid candidates before offering linen", () => {
    const original = getOutfitSuggestions(closet, query).find((outfit) =>
      outfit.items.some((piece) => piece.id === oxford.id)
    );
    expect(original?.substitutions).toEqual([{ replaceItemId: oxford.id, withItemId: linen.id }]);
    expect(scoreOutfit([wool, chinos], query).valid).toBe(false);
    expect(scoreOutfit([linen, chinos], query).valid).toBe(true);
  });

  it("offers no swap when no eligible replacement passes the full query", () => {
    const result = getOutfitSuggestions(closet.filter((piece) => piece !== linen), query);
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((outfit) => outfit.substitutions.length === 0)).toBe(true);
  });

  it("keeps each offered swap individually valid for the original query", () => {
    let checked = 0;
    for (const temperatureBand of ["hot", "mild", "cold"] as const) {
      for (const weather of ["dry", "windy", "rainy"] as const) {
        for (const includeItemIds of [[], [chinos.id], [oxford.id], [oxford.id, chinos.id]]) {
          for (const excludeItemIds of [[], [excluded.id], [linen.id], [oxford.id]]) {
            const request = { ...query, temperatureBand, weather, includeItemIds, excludeItemIds };
            for (const outfit of getOutfitSuggestions(closet, request)) {
              for (const swap of outfit.substitutions) {
                const replacement = closet.find((piece) => piece.id === swap.withItemId);
                expect(replacement?.status).toBe("active");
                if (!replacement) throw new Error("Swap references an unknown item");
                const changed = outfit.items.map((piece) => piece.id === swap.replaceItemId ? replacement : piece);
                const ids = changed.map((piece) => piece.id);
                expect(includeItemIds.every((id) => ids.includes(id))).toBe(true);
                expect(excludeItemIds.every((id) => !ids.includes(id))).toBe(true);
                expect(scoreOutfit(changed, request).valid).toBe(true);
                checked++;
              }
            }
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});
