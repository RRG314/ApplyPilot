import type { AtsAdapter } from "@/shared/types";
import { scanDocument } from "@/services/field-detection";

export const genericAdapter: AtsAdapter = {
  id: "generic",
  name: "Generic form",
  detect() {
    return true;
  },
  scan(doc) {
    return scanDocument(doc);
  },
  notes: "Generic detection uses visible form fields, labels, attributes, and surrounding context."
};
