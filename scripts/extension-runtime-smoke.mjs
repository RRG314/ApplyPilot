import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import fs from "node:fs/promises";
import { chromium } from "playwright";

const repoRoot = process.cwd();
const fixturesRoot = path.join(repoRoot, "fixtures");
const extensionPath = path.join(repoRoot, "dist");
const port = 4176;

function contentType(filePath) {
  if (filePath.endsWith(".html")) return "text/html; charset=utf-8";
  if (filePath.endsWith(".js")) return "application/javascript; charset=utf-8";
  if (filePath.endsWith(".css")) return "text/css; charset=utf-8";
  return "text/plain; charset=utf-8";
}

function startFixtureServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const urlPath = req.url === "/" ? "/basic-form.html" : req.url ?? "/basic-form.html";
        const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, "");
        const filePath = path.join(fixturesRoot, safePath);
        const body = await readFile(filePath);
        res.writeHead(200, { "content-type": contentType(filePath) });
        res.end(body);
      } catch {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        res.end("Not found");
      }
    });

    server.on("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}

function buildMatches(fields, valuesByLabel) {
  return fields
    .map((field) => {
      const key = String(field.labelText || field.placeholder || field.name || "").trim().toLowerCase();
      const value = valuesByLabel[key];
      if (!value) return null;

      return {
        fieldId: field.id,
        fieldLabel: field.labelText || key,
        fieldKind: field.kind,
        profilePath: key,
        suggestedValue: value,
        confidence: 0.99,
        reason: "runtime smoke test",
        risk: "low",
        requiresExplicitApproval: false,
        approved: true
      };
    })
    .filter(Boolean);
}

async function ensureInjected(serviceWorker, tabId) {
  const ping = async () => {
    try {
      return await serviceWorker.evaluate(async (tabIdValue) => {
        const response = await chrome.tabs.sendMessage(tabIdValue, { type: "APPLYPILOT_PING" });
        return response?.ok === true;
      }, tabId);
    } catch {
      return false;
    }
  };

  if (await ping()) {
    return;
  }

  await serviceWorker.evaluate(async (tabIdValue) => {
    await chrome.scripting.executeScript({ target: { tabId: tabIdValue }, files: ["content.js"] });
  }, tabId);

  for (let attempt = 0; attempt < 10; attempt += 1) {
    if (await ping()) {
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  throw new Error("ApplyPilot content script never became reachable after injection.");
}

async function getActiveTabId(serviceWorker) {
  return await serviceWorker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab?.id ?? null;
  });
}

async function scanAndFill({ serviceWorker, page, url, valuesByLabel, expectedValues }) {
  await page.goto(url);
  await page.waitForLoadState("domcontentloaded");

  const activeTabId = await getActiveTabId(serviceWorker);
  if (!activeTabId) {
    throw new Error(`No active tab available for ${url}.`);
  }

  await ensureInjected(serviceWorker, activeTabId);

  const scanResponse = await serviceWorker.evaluate(async (tabId) => {
    return await chrome.tabs.sendMessage(tabId, { type: "APPLYPILOT_SCAN" });
  }, activeTabId);

  if (!scanResponse?.ok || !scanResponse?.scan?.fields?.length) {
    throw new Error(`Scan failed for ${url}: ${JSON.stringify(scanResponse)}`);
  }

  const matches = buildMatches(scanResponse.scan.fields, valuesByLabel);
  const fillResponse = await serviceWorker.evaluate(async ({ tabId, matches }) => {
    return await chrome.tabs.sendMessage(tabId, {
      type: "APPLYPILOT_FILL",
      request: { matches }
    });
  }, { tabId: activeTabId, matches });

  if (!fillResponse?.ok) {
    throw new Error(`Fill failed for ${url}: ${JSON.stringify(fillResponse)}`);
  }

  const values = await page.evaluate((selectors) => {
    return Object.fromEntries(
      Object.entries(selectors).map(([key, selector]) => {
        const element = document.querySelector(selector);
        if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) {
          return [key, element.type === "radio" || element.type === "checkbox" ? element.checked : element.value];
        }
        return [key, null];
      })
    );
  }, Object.fromEntries(Object.keys(expectedValues).map((key) => [key, expectedValues[key].selector])));

  for (const [key, expectation] of Object.entries(expectedValues)) {
    if (values[key] !== expectation.value) {
      throw new Error(`Unexpected value for ${key} on ${url}: ${JSON.stringify(values)}`);
    }
  }

  return values;
}

const server = await startFixtureServer();

try {
  const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), "applypilot-runtime-"));
  const context = await chromium.launchPersistentContext(userDataDir, {
    channel: "chromium",
    headless: true,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`
    ]
  });

  let [serviceWorker] = context.serviceWorkers();
  if (!serviceWorker) {
    serviceWorker = await context.waitForEvent("serviceworker");
  }

  const page = await context.newPage();
  const basicValues = await scanAndFill({
    serviceWorker,
    page,
    url: `http://127.0.0.1:${port}/basic-form.html`,
    valuesByLabel: {
      "first name": "Maya",
      "last name": "Chen",
      "email": "maya@example.com",
      "mobile phone": "555-0101"
    },
    expectedValues: {
      first: { selector: "#first", value: "Maya" },
      last: { selector: "#last", value: "Chen" },
      email: { selector: "#email", value: "maya@example.com" },
      phone: { selector: "#phone", value: "555-0101" }
    }
  });

  const profileValues = await scanAndFill({
    serviceWorker,
    page,
    url: `http://127.0.0.1:${port}/multi-section-form.html`,
    valuesByLabel: {
      "email": "maya@example.com",
      "linkedin url": "https://linkedin.com/in/maya-chen",
      "are you authorized to work": "Yes"
    },
    expectedValues: {
      email: { selector: "input[name='candidate_email']", value: "maya@example.com" },
      linkedin: { selector: "input[name='linkedin']", value: "https://linkedin.com/in/maya-chen" },
      authorization: { selector: "select", value: "Yes" }
    }
  });

  console.log("ApplyPilot runtime smoke passed:", { basicValues, profileValues });
  await context.close();
} finally {
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
}
