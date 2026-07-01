import { detectAdapter } from "@/adapters";
import { fillApprovedFields } from "@/services/fill";
import type { FillRequest, ScanResult } from "@/shared/types";

let latestScan: ScanResult | undefined;

function currentScan() {
  const adapter = detectAdapter(window.location.href, document);
  const fields = adapter.scan(document);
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
