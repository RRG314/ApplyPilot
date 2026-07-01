import type { DetectedField, FieldKind } from "@/shared/types";
import { compactText, normalizeText } from "@/shared/strings";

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

export function scanDocument(doc: Document = document): DetectedField[] {
  return Array.from(doc.querySelectorAll<HTMLElement>(fieldSelector))
    .filter((element) => isUsableField(element))
    .map((element, index) => detectField(element, index));
}

export function detectField(element: HTMLElement, index = 0): DetectedField {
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

export function getLabelText(element: HTMLElement): string | undefined {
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

function cssEscape(value: string) {
  return globalThis.CSS?.escape ? globalThis.CSS.escape(value) : value.replace(/["\\]/g, "\\$&");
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
    const group = name ? Array.from(element.ownerDocument.querySelectorAll<HTMLInputElement>(`input[name="${CSS.escape(name)}"]`)) : [element];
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

function isUsableField(element: HTMLElement) {
  const input = element as HTMLInputElement;
  return isVisible(element) && !input.disabled && !input.readOnly;
}

export function isVisible(element: HTMLElement) {
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  if (style?.display === "none" || style?.visibility === "hidden") {
    return false;
  }
  return !element.hasAttribute("hidden");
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

export function fieldContext(field: DetectedField) {
  return normalizeText([
    field.autocomplete,
    field.name,
    field.domId,
    field.ariaLabel,
    field.placeholder,
    field.labelText,
    field.sectionHeading,
    field.surroundingText
  ].filter(Boolean).join(" "));
}
