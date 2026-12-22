import Std

namespace WardrobeOS

structure Item where
  id : String
  active : Bool
  deriving DecidableEq

structure OutfitQuery where
  required : List String
  excluded : List String

abbrev Outfit := List Item

def respectsItemRules (closet : List Item) (query : OutfitQuery) (outfit : Outfit) : Bool :=
  (outfit.all fun item =>
    decide (item ∈ closet) && item.active && decide (item.id ∉ query.excluded)) &&
  (query.required.all fun id => decide (id ∈ outfit.map Item.id))

/-- Apply the item rules to candidates supplied by the outfit generator. -/
def eligibleOutfits (closet : List Item) (query : OutfitQuery) (candidates : List Outfit) :
    List Outfit :=
  candidates.filter (respectsItemRules closet query)

theorem eligibleOutfitRespectsItemRules
    {closet : List Item} {query : OutfitQuery} {candidates : List Outfit} {outfit : Outfit}
    (eligible : outfit ∈ eligibleOutfits closet query candidates) :
    (∀ item ∈ outfit, item ∈ closet ∧ item.active = true ∧ item.id ∉ query.excluded) ∧
    (∀ id ∈ query.required, id ∈ outfit.map Item.id) := by
  have rulesHold := (List.mem_filter.mp eligible).2
  simpa [respectsItemRules, List.all_eq_true, and_assoc] using rulesHold

theorem conflictingRequestReturnsNoOutfits
    (closet : List Item) (query : OutfitQuery) (candidates : List Outfit) {id : String}
    (required : id ∈ query.required) (excluded : id ∈ query.excluded) :
    eligibleOutfits closet query candidates = [] := by
  apply List.eq_nil_iff_forall_not_mem.mpr
  intro outfit eligible
  obtain ⟨validItems, requiredItems⟩ := eligibleOutfitRespectsItemRules eligible
  obtain ⟨item, inOutfit, itemId⟩ := List.mem_map.mp (requiredItems id required)
  exact (validItems item inOutfit).2.2 (itemId.symm ▸ excluded)

end WardrobeOS
