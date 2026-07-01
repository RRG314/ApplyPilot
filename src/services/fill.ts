import type { DetectedField, FieldMapping, FillResult } from "@/shared/types";
import { findBestOption } from "@/services/option-match";

type FillAttempt = {
  ok: boolean;
  message: string;
};

export function fillApprovedFields(fields: DetectedField[], matches: FieldMapping[], doc: Document = document): FillResult[] {
  const fieldById = new Map(fields.map((field) => [field.id, field]));

  return matches
    .filter((match) => match.approved && match.suggestedValue)
    .map((match) => {
      const field = fieldById.get(match.fieldId);
      if (!field) {
        return { fieldId: match.fieldId, ok: false, message: "Field was no longer found. Re-scan this section before filling." };
      }

      const element = resolveElement(field, doc);
      if (!element) {
        return { fieldId: match.fieldId, ok: false, message: "This field moved or re-rendered. Re-scan the page or use the popup's copy fallback." };
      }

      if (element instanceof HTMLInputElement && element.type === "file") {
        return { fieldId: match.fieldId, ok: false, message: "File uploads always stay manual. Use the page chooser for this field." };
      }

      const result = setElementValue(element, match.suggestedValue ?? "", field.options);
      if (result.ok) {
        highlight(element);
      }

      return {
        fieldId: match.fieldId,
        ok: result.ok,
        message: result.message
      };
    });
}

function resolveElement(field: DetectedField, doc: Document) {
  const primary = doc.querySelector(field.selector) as HTMLElement | null;
  if (primary) {
    return primary;
  }

  if (field.domId) {
    const byId = doc.getElementById(field.domId);
    if (byId instanceof HTMLElement) {
      return byId;
    }
  }

  if (field.name) {
    const byName = doc.querySelector(`[name="${cssEscape(field.name)}"]`);
    if (byName instanceof HTMLElement) {
      return byName;
    }
  }

  return null;
}

export function setElementValue(element: HTMLElement, value: string, options?: string[]): FillAttempt {
  if (element instanceof HTMLSelectElement) {
    return fillSelect(element, value, options);
  }

  if (element instanceof HTMLInputElement && ["radio", "checkbox"].includes(element.type)) {
    return fillChoiceInput(element, value);
  }

  if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
    return fillTextLike(element, value);
  }

  if (element.isContentEditable) {
    element.textContent = value;
    dispatchInputEvents(element);
    return { ok: true, message: "Filled after review approval." };
  }

  return { ok: false, message: "This field uses a custom control. Use the popup's copy fallback for manual paste." };
}

function fillSelect(element: HTMLSelectElement, value: string, options?: string[]): FillAttempt {
  const optionText = findBestOption(value, options ?? Array.from(element.options).map((option) => option.text));
  const option = Array.from(element.options).find((item) => item.text === optionText || item.value === optionText);
  if (!option) {
    return { ok: false, message: "No matching option was found. Review the value or paste manually." };
  }

  element.value = option.value;
  dispatchInputEvents(element);
  return { ok: element.value === option.value, message: "Filled after review approval." };
}

function fillChoiceInput(element: HTMLInputElement, value: string): FillAttempt {
  const group = element.name
    ? Array.from(element.ownerDocument.querySelectorAll<HTMLInputElement>(`input[name="${cssEscape(element.name)}"]`))
    : [element];

  const target = group.find((item) => {
    const label = item.closest("label")?.textContent ?? item.value;
    return label && findBestOption(value, [label, item.value]) !== undefined;
  });

  if (!target) {
    return { ok: false, message: "Could not match this choice to one of the available options." };
  }

  const label = target.id ? target.ownerDocument.querySelector(`label[for="${cssEscape(target.id)}"]`) : target.closest("label");
  if (label instanceof HTMLElement) {
    label.click();
  } else {
    target.click();
  }
  target.checked = true;
  dispatchInputEvents(target);
  return { ok: target.checked, message: "Filled after review approval." };
}

function fillTextLike(element: HTMLInputElement | HTMLTextAreaElement, value: string): FillAttempt {
  element.focus();
  element.click();

  const descriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value")
    ?? Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")
    ?? Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
  descriptor?.set?.call(element, value);
  if (element.value !== value) {
    element.focus();
    element.value = "";
    element.setRangeText?.(value);
    if (element.value !== value) {
      element.value = value;
    }
  }
  dispatchInputEvents(element);
  return {
    ok: element.value === value,
    message: element.value === value
      ? "Filled after review approval."
      : "The site rejected automatic entry for this field. Use the popup's copy fallback or paste manually."
  };
}

function dispatchInputEvents(element: HTMLElement) {
  const InputEventCtor = globalThis.InputEvent;
  if (InputEventCtor) {
    element.dispatchEvent(new InputEventCtor("input", { bubbles: true, inputType: "insertText", data: "" }));
  } else {
    element.dispatchEvent(new Event("input", { bubbles: true }));
  }
  element.dispatchEvent(new Event("change", { bubbles: true }));
  element.dispatchEvent(new Event("blur", { bubbles: true }));
  element.blur();
}

function highlight(element: HTMLElement) {
  element.style.outline = "2px solid #14b8a6";
  element.style.outlineOffset = "2px";
}

function cssEscape(value: string) {
  return globalThis.CSS?.escape ? globalThis.CSS.escape(value) : value.replace(/["\\]/g, "\\$&");
}
