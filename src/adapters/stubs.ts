import type { AtsAdapter } from "@/shared/types";
import { scanDocument } from "@/services/field-detection";

function stub(id: string, name: string, hostTerms: string[], selectorTerms: string[] = []): AtsAdapter {
  return {
    id,
    name,
    detect(url, doc) {
      const host = url.hostname.toLowerCase();
      return hostTerms.some((term) => host.includes(term)) || selectorTerms.some((selector) => Boolean(doc.querySelector(selector)));
    },
    scan(doc) {
      return scanDocument(doc);
    },
    notes: `${name} adapter has MVP detection only. Deep platform-specific multi-step handling is planned.`
  };
}

export const atsStubs: AtsAdapter[] = [
  stub("workday", "Workday", ["myworkdayjobs.com", "workday"], ["[data-automation-id]"]),
  stub("icims", "iCIMS", ["icims.com"], ["[id*='icims']"]),
  stub("taleo", "Taleo", ["taleo.net"], ["[id*='taleo']"]),
  stub("ashby", "Ashby", ["ashbyhq.com"], ["form[action*='ashby']"]),
  stub("smartrecruiters", "SmartRecruiters", ["smartrecruiters.com"], ["[data-test*='smart']"]),
  stub("jazzhr", "JazzHR", ["jazz.co", "jazzhr.com"], ["form[action*='jazz']"]),
  stub("teamtailor", "Teamtailor", ["teamtailor.com"], ["[data-teamtailor]"]),
  stub("recruitee", "Recruitee", ["recruitee.com"], ["form[action*='recruitee']"])
];
