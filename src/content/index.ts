type FieldKind = "input" | "textarea" | "select" | "radio" | "checkbox" | "file" | "contenteditable";

type DetectedField = {
  id: string;
  kind: FieldKind;
  tagName: string;
  inputType?: string;
  name?: string;
  domId?: string;
  autocomplete?: string;
  ariaLabel?: string;
  placeholder?: string;
  labelText?: string;
  surroundingText?: string;
  sectionHeading?: string;
  options?: string[];
  visible: boolean;
  disabled: boolean;
  readOnly: boolean;
  selector: string;
  confidenceMetadata: string[];
};

type ScanResult = {
  adapterId: string;
  adapterName: string;
  fields: DetectedField[];
  url: string;
};

type FieldMapping = {
  fieldId: string;
  fieldLabel: string;
  fieldKind: FieldKind;
  profilePath?: string;
  suggestedValue?: string;
  confidence: number;
  reason: string;
  risk: "low" | "medium" | "high";
  requiresExplicitApproval: boolean;
  approved: boolean;
  needsCustomAnswer?: boolean;
};

type FillRequest = {
  matches: FieldMapping[];
};

// This file stays intentionally self-contained because chrome.scripting.executeScript()
// needs a standalone script that can run without module imports on arbitrary pages.
const fieldSelector = [
  "input[type='text']",
  "input[type='email']",
  "input[type='tel']",
  "input[type='url']",
  "input[type='number']",
  "input[type='date']",
  "input[type='file']",
  "input[type='radio']",
  "input[type='checkbox']",
  "textarea",
  "select",
  "[contenteditable='true']"
].join(",");

function compactText(value: string, limit = 160) {
  return value.replace(/\s+/g, " ").trim().slice(0, limit).toLowerCase();
}

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function cssEscape(value: string) {
  return globalThis.CSS?.escape ? globalThis.CSS.escape(value) : value.replace(/["\\]/g, "\\$&");
}

function isVisible(element: HTMLElement) {
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  if (style?.display === "none" || style?.visibility === "hidden") {
    return false;
  }
  return !element.hasAttribute("hidden");
}

function isUsableField(element: HTMLElement) {
  const input = element as HTMLInputElement;
  return isVisible(element) && !input.disabled && !input.readOnly;
}

function previousText(element: HTMLElement) {
  let sibling = element.previousElementSibling;
  while (sibling) {
    const text = compactText(sibling.textContent ?? "");
    if (text) {
      return text;
    }
    sibling = sibling.previousElementSibling;
  }
  return undefined;
}

function getLabelText(element: HTMLElement): string | undefined {
  const doc = element.ownerDocument;
  const id = element.getAttribute("id");
  if (id) {
    const explicit = doc.querySelector(`label[for="${cssEscape(id)}"]`);
    if (explicit?.textContent) {
      return compactText(explicit.textContent);
    }
  }

  const wrappingLabel = element.closest("label");
  if (wrappingLabel?.textContent) {
    return compactText(wrappingLabel.textContent);
  }

  const labelledBy = element.getAttribute("aria-labelledby");
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((item) => doc.getElementById(item)?.textContent ?? "")
      .join(" ");
    if (text.trim()) {
      return compactText(text);
    }
  }

  const ariaLabel = element.getAttribute("aria-label");
  if (ariaLabel) {
    return compactText(ariaLabel);
  }

  const tableRow = element.closest("tr");
  const firstCell = tableRow?.querySelector("th,td");
  if (firstCell?.textContent) {
    return compactText(firstCell.textContent);
  }

  const previous = previousText(element);
  if (previous) {
    return previous;
  }

  return element.getAttribute("placeholder") ?? undefined;
}

function getSurroundingText(element: HTMLElement) {
  const container = element.closest("fieldset, .field, .form-field, .application-question, li, p, div");
  return compactText(container?.textContent ?? element.parentElement?.textContent ?? "", 240);
}

function getSectionHeading(element: HTMLElement) {
  const fieldset = element.closest("fieldset");
  const legend = fieldset?.querySelector("legend")?.textContent;
  if (legend) {
    return compactText(legend);
  }

  let current: Element | null = element;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    const heading = current.parentElement?.querySelector("h1,h2,h3,h4,[role='heading']");
    if (heading?.textContent) {
      return compactText(heading.textContent);
    }
    current = current.parentElement;
  }

  return undefined;
}

function getOptions(element: HTMLElement) {
  if (element instanceof HTMLSelectElement) {
    return Array.from(element.options).map((option) => option.textContent?.trim() || option.value).filter(Boolean);
  }

  if (element instanceof HTMLInputElement && ["radio", "checkbox"].includes(element.type)) {
    const name = element.name;
    const group = name
      ? Array.from(element.ownerDocument.querySelectorAll<HTMLInputElement>(`input[name="${cssEscape(name)}"]`))
      : [element];
    return group.map((item) => getLabelText(item) || item.value).filter(Boolean);
  }

  return undefined;
}

function getFieldKind(element: HTMLElement): FieldKind {
  if (element instanceof HTMLTextAreaElement) return "textarea";
  if (element instanceof HTMLSelectElement) return "select";
  if (element instanceof HTMLInputElement) {
    if (element.type === "radio") return "radio";
    if (element.type === "checkbox") return "checkbox";
    if (element.type === "file") return "file";
    return "input";
  }
  return "contenteditable";
}

function buildDomPath(element: HTMLElement, index: number) {
  const parts: string[] = [];
  let current: HTMLElement | null = element;

  while (current && current.nodeType === 1 && current.tagName.toLowerCase() !== "html") {
    if (current.id) {
      parts.unshift(`#${cssEscape(current.id)}`);
      return parts.join(" > ");
    }

    const tag = current.tagName.toLowerCase();
    const testId = current.getAttribute("data-testid");
    if (testId) {
      parts.unshift(`${tag}[data-testid="${cssEscape(testId)}"]`);
      return parts.join(" > ");
    }

    const name = current.getAttribute("name");
    if (name && current === element) {
      parts.unshift(`${tag}[name="${cssEscape(name)}"]`);
      return parts.join(" > ");
    }

    const currentTagName = current.tagName;
    const parent: HTMLElement | null = current.parentElement;
    const siblings = parent
      ? Array.from(parent.children).filter((child): child is HTMLElement => child instanceof HTMLElement && child.tagName === currentTagName)
      : [];
    const siblingIndex = siblings.indexOf(current);
    parts.unshift(`${tag}:nth-of-type(${Math.max(1, siblingIndex + 1)})`);
    current = parent;
  }

  return parts.length ? parts.join(" > ") : `${element.tagName.toLowerCase()}:nth-of-type(${index + 1})`;
}

function getSelector(element: HTMLElement, index: number) {
  if (element.id) return `#${cssEscape(element.id)}`;

  const testId = element.getAttribute("data-testid");
  if (testId) {
    return `${element.tagName.toLowerCase()}[data-testid="${cssEscape(testId)}"]`;
  }

  const name = element.getAttribute("name");
  if (name) return `${element.tagName.toLowerCase()}[name="${cssEscape(name)}"]`;

  return buildDomPath(element, index);
}

function stableFieldId(element: HTMLElement, index: number) {
  const basis = [
    element.tagName,
    element.getAttribute("type"),
    element.getAttribute("id"),
    element.getAttribute("name"),
    getLabelText(element),
    index
  ].join("|");
  let hash = 0;
  for (let i = 0; i < basis.length; i += 1) {
    hash = (hash * 31 + basis.charCodeAt(i)) >>> 0;
  }
  return `field-${hash.toString(36)}`;
}

function detectField(element: HTMLElement, index = 0): DetectedField {
  const input = element as HTMLInputElement;
  const tagName = element.tagName.toLowerCase();
  const inputType = tagName === "input" ? (input.type || "text") : undefined;
  const kind = getFieldKind(element);
  const domId = element.getAttribute("id") ?? undefined;
  const ariaLabel = element.getAttribute("aria-label") ?? undefined;
  const placeholder = element.getAttribute("placeholder") ?? undefined;
  const labelText = getLabelText(element);
  const surroundingText = getSurroundingText(element);
  const sectionHeading = getSectionHeading(element);
  const options = getOptions(element);
  const selector = getSelector(element, index);

  return {
    id: stableFieldId(element, index),
    kind,
    tagName,
    inputType,
    name: element.getAttribute("name") ?? undefined,
    domId,
    autocomplete: element.getAttribute("autocomplete") ?? undefined,
    ariaLabel,
    placeholder,
    labelText,
    surroundingText,
    sectionHeading,
    options,
    visible: isVisible(element),
    disabled: Boolean((element as HTMLInputElement).disabled),
    readOnly: Boolean((element as HTMLInputElement).readOnly),
    selector,
    confidenceMetadata: [
      domId ? "id" : "",
      element.getAttribute("name") ? "name" : "",
      labelText ? "label" : "",
      ariaLabel ? "aria-label" : "",
      placeholder ? "placeholder" : "",
      sectionHeading ? "section" : ""
    ].filter(Boolean)
  };
}

function scanDocument(doc: Document = document): DetectedField[] {
  return Array.from(doc.querySelectorAll<HTMLElement>(fieldSelector))
    .filter((element) => isUsableField(element))
    .map((element, index) => detectField(element, index));
}

function detectAdapter(url: string) {
  const hostname = new URL(url).hostname.toLowerCase();

  if (hostname.includes("greenhouse.io") || hostname.includes("greenhouse") || document.querySelector("#grnhse_app, .application--form")) {
    return { id: "greenhouse", name: "Greenhouse" };
  }

  if (hostname.includes("lever.co") || document.querySelector(".application-form, .postings-form, form[action*='lever']")) {
    return { id: "lever", name: "Lever" };
  }

  return { id: "generic", name: "Generic form" };
}

function findBestOption(value: string, options: string[] = []) {
  const normalizedValue = normalizeText(value);
  if (!normalizedValue) return undefined;

  const exact = options.find((option) => normalizeText(option) === normalizedValue);
  if (exact) return exact;

  const partial = options.find((option) => normalizeText(option).includes(normalizedValue) || normalizedValue.includes(normalizeText(option)));
  if (partial) return partial;

  const scored = options
    .map((option) => ({ option, score: overlapScore(normalizedValue, normalizeText(option)) }))
    .sort((left, right) => right.score - left.score)
    .find((item) => item.score >= 0.5);
  return scored?.option;
}

function overlapScore(left: string, right: string) {
  const leftWords = new Set(left.split(" ").filter(Boolean));
  const rightWords = new Set(right.split(" ").filter(Boolean));
  if (!leftWords.size || !rightWords.size) return 0;
  let overlap = 0;
  for (const word of leftWords) {
    if (rightWords.has(word)) overlap += 1;
  }
  return overlap / Math.max(leftWords.size, rightWords.size);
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

function fillSelect(element: HTMLSelectElement, value: string, options?: string[]) {
  const optionText = findBestOption(value, options ?? Array.from(element.options).map((option) => option.text));
  const option = Array.from(element.options).find((item) => item.text === optionText || item.value === optionText);
  if (!option) {
    return { ok: false, message: "No matching option was found. Review the value or paste manually." };
  }

  element.value = option.value;
  dispatchInputEvents(element);
  return { ok: element.value === option.value, message: "Filled after review approval." };
}

function fillChoiceInput(element: HTMLInputElement, value: string) {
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

function fillTextLike(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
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

function setElementValue(element: HTMLElement, value: string, options?: string[]) {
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

function fillApprovedFields(fields: DetectedField[], matches: FieldMapping[], doc: Document = document) {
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

let latestScan: ScanResult | undefined;

function currentScan() {
  const adapter = detectAdapter(window.location.href);
  const fields = scanDocument(document);
  latestScan = {
    adapterId: adapter.id,
    adapterName: adapter.name,
    fields,
    url: window.location.href
  };
  return latestScan;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "APPLYPILOT_PING") {
    sendResponse({ ok: true });
    return true;
  }

  if (message?.type === "APPLYPILOT_SCAN") {
    sendResponse({ ok: true, scan: currentScan() });
    return true;
  }

  if (message?.type === "APPLYPILOT_FILL") {
    const request = message.request as FillRequest;
    const scan = !latestScan || latestScan.url !== window.location.href ? currentScan() : latestScan;
    const results = fillApprovedFields(scan.fields, request.matches, document);
    sendResponse({ ok: true, results });
    return true;
  }

  return false;
});
