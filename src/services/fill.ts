import type { DetectedField, FieldMapping, FillResult } from "@/shared/types";
import { findBestOption } from "@/services/option-match";

export function fillApprovedFields(fields: DetectedField[], matches: FieldMapping[], doc: Document = document): FillResult[] {
  const fieldById = new Map(fields.map((field) => [field.id, field]));
  return matches
    .filter((match) => match.approved && match.suggestedValue)
    .map((match) => {
      const field = fieldById.get(match.fieldId);
      if (!field) return { fieldId: match.fieldId, ok: false, message: "Field was no longer found." };
      const element = doc.querySelector(field.selector) as HTMLElement | null;
      if (!element) return { fieldId: match.fieldId, ok: false, message: "Field selector no longer matched." };
      if (element instanceof HTMLInputElement && element.type === "file") {
        return { fieldId: match.fieldId, ok: false, message: "File upload is never automatic in this MVP." };
      }

      const ok = setElementValue(element, match.suggestedValue ?? "", field.options);
      if (ok) highlight(element);
      return { fieldId: match.fieldId, ok, message: ok ? "Filled after review approval." : "Could not set a matching value." };
    });
}

export function setElementValue(element: HTMLElement, value: string, options?: string[]) {
  if (element instanceof HTMLSelectElement) {
    const optionText = findBestOption(value, options ?? Array.from(element.options).map((option) => option.text));
    const option = Array.from(element.options).find((item) => item.text === optionText || item.value === optionText);
    if (!option) return false;
    element.value = option.value;
    dispatchInputEvents(element);
    return true;
  }

  if (element instanceof HTMLInputElement && ["radio", "checkbox"].includes(element.type)) {
    const group = element.name
      ? Array.from(element.ownerDocument.querySelectorAll<HTMLInputElement>(`input[name="${CSS.escape(element.name)}"]`))
      : [element];
    const target = group.find((item) => {
      const label = item.closest("label")?.textContent ?? item.value;
      return label && findBestOption(value, [label, item.value]) !== undefined;
    });
    if (!target) return false;
    target.checked = true;
    dispatchInputEvents(target);
    return true;
  }

  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value");
    descriptor?.set?.call(element, value);
    dispatchInputEvents(element);
    return true;
  }

  if (element.isContentEditable) {
    element.textContent = value;
    dispatchInputEvents(element);
    return true;
  }

  return false;
}

function dispatchInputEvents(element: HTMLElement) {
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
  element.blur();
}

function highlight(element: HTMLElement) {
  element.style.outline = "2px solid #14b8a6";
  element.style.outlineOffset = "2px";
}
