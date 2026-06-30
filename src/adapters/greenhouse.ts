import type { AtsAdapter } from "@/shared/types";
import { scanDocument } from "@/services/field-detection";

export const greenhouseAdapter: AtsAdapter = {
  id: "greenhouse",
  name: "Greenhouse",
  detect(url, doc) {
    const host = url.hostname.toLowerCase();
    return host.includes("greenhouse.io") || host.includes("greenhouse") || Boolean(doc.querySelector("#grnhse_app, .application--form"));
  },
  scan(doc) {
    return scanDocument(doc);
  },
  notes: "Greenhouse MVP support relies on its form labels, ids, and application form containers."
};
