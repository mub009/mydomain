// Phone number boxes: spaces (and other blank characters) are taken out as
// the number is typed or pasted — "+91 98765 43210" becomes "+919876543210".
// Works for every phone box on the page, including ones added later.
const PHONE_FIELDS = 'input[type="tel"], input[name="phone"], input[name="whatsappNumber"], input[name="ownerPhone"], input[name="customerPhone"]';
const BLANKS = /[\s  -​  　﻿]+/g;

const isPhone = (el) => el instanceof HTMLInputElement && el.matches(PHONE_FIELDS);

export function installPhoneInputs(root = document) {
  if (root.__phoneInputs) return;
  root.__phoneInputs = true;

  // Pasting: cleaned before it goes in, so a box's length limit doesn't cut off digits.
  root.addEventListener("paste", (e) => {
    const input = e.target;
    if (!isPhone(input)) return;
    const text = e.clipboardData?.getData("text") ?? "";
    if (!BLANKS.test(text)) return;
    BLANKS.lastIndex = 0;
    e.preventDefault();
    const clean = text.replace(BLANKS, "");
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    const room = input.maxLength > 0 ? input.maxLength - (input.value.length - (end - start)) : clean.length;
    input.setRangeText(clean.slice(0, Math.max(0, room)), start, end, "end");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });

  // Typing (or the phone's autofill): a space typed is dropped.
  root.addEventListener("input", (e) => {
    const input = e.target;
    if (!isPhone(input) || !BLANKS.test(input.value)) return;
    BLANKS.lastIndex = 0;
    const caret = input.selectionStart ?? input.value.length;
    const before = input.value.slice(0, caret).replace(BLANKS, "");
    input.value = input.value.replace(BLANKS, "");
    input.setSelectionRange(before.length, before.length);
  });
}
