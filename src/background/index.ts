async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error("No active tab available.");
  return tab;
}

async function ensureContentScript(tabId: number) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"]
  }).catch(() => undefined);
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  void (async () => {
    try {
      if (message?.type === "SCAN_ACTIVE_TAB") {
        const tab = await activeTab();
        await ensureContentScript(tab.id!);
        const response = await chrome.tabs.sendMessage(tab.id!, { type: "APPLYPILOT_SCAN" });
        sendResponse(response);
        return;
      }

      if (message?.type === "FILL_ACTIVE_TAB") {
        const tab = await activeTab();
        await ensureContentScript(tab.id!);
        const response = await chrome.tabs.sendMessage(tab.id!, {
          type: "APPLYPILOT_FILL",
          request: message.request
        });
        sendResponse(response);
        return;
      }

      sendResponse({ ok: false, error: "Unknown message." });
    } catch (error) {
      sendResponse({ ok: false, error: error instanceof Error ? error.message : "Unexpected extension error." });
    }
  })();
  return true;
});
