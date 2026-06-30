import type { AtsAdapter } from "@/shared/types";
import { scanDocument } from "@/services/field-detection";

export const leverAdapter: AtsAdapter = {
  id: "lever",
  name: "Lever",
  detect(url, doc) {
    const host = url.hostname.toLowerCase();
    return host.includes("lever.co") || Boolean(doc.querySelector(".application-form, .postings-form, form[action*='lever']"));
  },
  scan(doc) {
    return scanDocument(doc);
  },
  notes: "Lever MVP support detects Lever hosts and common application form classes."
};
