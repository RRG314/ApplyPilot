import type { ScanSessionMeta } from "@/shared/types";

const tabSessions = new Map<number, ScanSessionMeta>();

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    throw new Error("No active tab available.");
  }
  return tab;
}

function isRestrictedUrl(url?: string) {
  if (!url) {
    return true;
  }

  return /^(chrome|edge|about|file):/i.test(url)
    || url.startsWith("chrome-extension://")
    || url.includes("chrome.google.com/webstore")
    || url.includes("chromewebstore.google.com");
}

async function pingContentScript(tabId: number) {
  try {
    const response = await chrome.tabs.sendMessage(tabId, { type: "APPLYPILOT_PING" });
    return response?.ok === true;
  } catch {
    return false;
  }
}

async function ensureContentScript(tabId: number, url?: string) {
  if (isRestrictedUrl(url)) {
    throw new Error("This page does not allow extension form scanning. Use the popup's manual copy tools or open the application form itself.");
  }

  if (await pingContentScript(tabId)) {
    return;
  }

  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["content.js"]
    });
  } catch {
    throw new Error("ApplyPilot could not attach to this page. Some job sites block extension injection until the form itself is open.");
  }

  if (await pingContentScript(tabId)) {
    return;
  }

  throw new Error("ApplyPilot could not reach the page after injection. Refresh the application page, open the form section you want to fill, then scan again.");
}

function updateSession(tabId: number, url: string) {
  const host = new URL(url).hostname;
  const previous = tabSessions.get(tabId);
  const sameHost = previous?.host === host;
  const session: ScanSessionMeta = {
    host,
    scanCount: sameHost ? previous.scanCount + 1 : 1,
    lastUrl: url,
    lastScanAt: new Date().toISOString()
  };
  tabSessions.set(tabId, session);
  return session;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  void (async () => {
    try {
      if (message?.type === "SCAN_ACTIVE_TAB") {
        const tab = await activeTab();
        await ensureContentScript(tab.id!, tab.url);
        const response = await chrome.tabs.sendMessage(tab.id!, { type: "APPLYPILOT_SCAN" });
        sendResponse({ ...response, session: tab.url ? updateSession(tab.id!, tab.url) : undefined });
        return;
      }

      if (message?.type === "FILL_ACTIVE_TAB") {
        const tab = await activeTab();
        await ensureContentScript(tab.id!, tab.url);
        const response = await chrome.tabs.sendMessage(tab.id!, {
          type: "APPLYPILOT_FILL",
          request: message.request
        });
        sendResponse({ ...response, session: tab.url && tabSessions.get(tab.id!) ? updateSession(tab.id!, tab.url) : undefined });
        return;
      }

      if (message?.type === "GET_ACTIVE_SESSION") {
        const tab = await activeTab();
        sendResponse({ ok: true, session: tabSessions.get(tab.id!) });
        return;
      }

      sendResponse({ ok: false, error: "Unknown message." });
    } catch (error) {
      sendResponse({ ok: false, error: error instanceof Error ? error.message : "Unexpected extension error." });
    }
  })();
  return true;
});
