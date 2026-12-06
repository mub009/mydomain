// "Other" in a category list: shows a box to type the business's own category,
// sent as categoryName (BusinessController makes or finds that category).
export const OTHER_CATEGORY = "__other__";

export function otherCategory(form) {
  const select = form?.querySelector('select[name="categoryId"]');
  const box = form?.querySelector("[data-other-category]");
  if (!select || !box) return;
  const input = box.querySelector("input");
  const sync = () => {
    const other = select.value === OTHER_CATEGORY;
    box.hidden = !other;
    input.required = other;
    if (other && !input.value) input.focus();
  };
  select.addEventListener("change", sync);
  // Searched for a category that isn't there and tapped "Add …": it's typed in already.
  select.addEventListener("search-add", (e) => {
    input.value = e.detail;
    input.setCustomValidity("");
  });
  sync();
}

// The category fields for the API: the picked one, or the typed one.
export function categoryFields(f) {
  return f.categoryId === OTHER_CATEGORY
    ? { categoryName: (f.categoryName || "").trim() }
    : { categoryId: f.categoryId };
}
