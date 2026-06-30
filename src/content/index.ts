import { detectAdapter } from "@/adapters";
import { fillApprovedFields } from "@/services/fill";
import type { FillRequest, ScanResult } from "@/shared/types";

let latestScan: ScanResult | undefined;

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "APPLYPILOT_SCAN") {
    const adapter = detectAdapter(window.location.href, document);
    const fields = adapter.scan(document);
    latestScan = {
      adapterId: adapter.id,
      adapterName: adapter.name,
      fields,
      url: window.location.href
    };
    sendResponse({ ok: true, scan: latestScan });
    return true;
  }

  if (message?.type === "APPLYPILOT_FILL") {
    const request = message.request as FillRequest;
    const results = fillApprovedFields(latestScan?.fields ?? [], request.matches, document);
    sendResponse({ ok: true, results });
    return true;
  }

  return false;
});
