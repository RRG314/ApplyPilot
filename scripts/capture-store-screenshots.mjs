import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const fixturesDir = path.join(rootDir, "fixtures");
const outputDir = path.join(rootDir, "releases", "screenshots");

const sampleProfile = {
  firstName: "Steven",
  middleName: "",
  lastName: "Reid",
  fullName: "Steven Reid",
  email: "sreid1118@gmail.com",
  phone: "410-555-0198",
  address: {
    city: "Manchester",
    state: "MD",
    postalCode: "21102",
    country: "United States"
  },
  links: {
    linkedin: "https://www.linkedin.com/in/steven-reid",
    github: "https://github.com/RRG314",
    portfolio: "https://rrg314.github.io/",
    website: "https://profos.net/"
  },
  preferences: {
    workAuthorization: "Authorized to work in the United States",
    sponsorshipRequirement: "No sponsorship required",
    availabilityDate: "2026-07-15",
    remotePreference: "Flexible"
  },
  sensitive: {},
  education: [],
  workExperience: [
    { id: "work-1", company: "Independent", title: "Research software builder", description: "Builds web tools, research demos, and portfolio systems." }
  ],
  certifications: [],
  skills: ["TypeScript", "Next.js", "Firebase", "Documentation", "Facilities systems"],
  projects: [
    { id: "project-1", name: "ProfOS", url: "https://profos.net/", description: "Professional identity platform." },
    { id: "project-2", name: "RGE-256 app", url: "https://rrg314.github.io/RGE-256-app/", description: "Browser-based research workbench." }
  ],
  references: [],
  savedAnswers: [
    {
      id: "answer-1",
      question: "Why are you interested in this role?",
      answer: "I care about practical systems work, clear documentation, and building tools that reduce repeated professional labor.",
      tags: ["interest", "motivation"]
    }
  ]
};

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

function contentType(filePath) {
  if (filePath.endsWith(".html")) return "text/html; charset=utf-8";
  return "text/plain; charset=utf-8";
}

async function startFixtureServer() {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    const filePath = path.join(fixturesDir, url.pathname === "/" ? "basic-form.html" : url.pathname.replace(/^\//, ""));
    try {
      const content = await fs.readFile(filePath);
      res.writeHead(200, { "content-type": contentType(filePath) });
      res.end(content);
    } catch {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("Not found");
    }
  });

  await new Promise((resolve) => server.listen(4173, "127.0.0.1", resolve));
  return server;
}

async function waitForServiceWorker(context) {
  const existing = context.serviceWorkers();
  if (existing.length) {
    return existing[0];
  }
  return new Promise((resolve) => context.once("serviceworker", resolve));
}

async function main() {
  await ensureDir(outputDir);
  const server = await startFixtureServer();
  const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), "applypilot-store-"));

  const context = await chromium.launchPersistentContext(userDataDir, {
    channel: "chromium",
    headless: true,
    viewport: { width: 1440, height: 1024 },
    args: [
      `--disable-extensions-except=${distDir}`,
      `--load-extension=${distDir}`
    ]
  });

  try {
    const worker = await waitForServiceWorker(context);
    const extensionId = new URL(worker.url()).host;

    await worker.evaluate(async ({ profile }) => {
      await chrome.storage.local.set({
        "applypilot.profile": profile,
        "applypilot.settings": {
          allowSensitiveAutofill: false,
          allowReferenceAutofill: false,
          allowSalaryAutofill: false,
          allowLegalAutofill: true,
          autoSelectMediumRisk: true
        },
        "applypilot.corrections": []
      });
    }, { profile: sampleProfile });

    const optionsPage = await context.newPage();
    await optionsPage.goto(`chrome-extension://${extensionId}/options.html`);
    await optionsPage.screenshot({ path: path.join(outputDir, "01-options-overview.png"), fullPage: false });
    await optionsPage.locator("text=Résumé import").scrollIntoViewIfNeeded();
    await optionsPage.screenshot({ path: path.join(outputDir, "02-options-resume-import.png"), fullPage: false });

    const fixturePage = await context.newPage();
    await fixturePage.goto("http://127.0.0.1:4173/basic-form.html");
    await fixturePage.screenshot({ path: path.join(outputDir, "04-basic-form-before-fill.png"), fullPage: false });

    const popupPage = await context.newPage();
    await popupPage.goto(`chrome-extension://${extensionId}/popup.html`);
    await popupPage.screenshot({ path: path.join(outputDir, "03-popup-manual-fallback.png"), fullPage: false });

    await fixturePage.locator("#first").fill("Steven");
    await fixturePage.locator("#last").fill("Reid");
    await fixturePage.locator("#email").fill("sreid1118@gmail.com");
    await fixturePage.locator("#phone").fill("410-555-0198");

    await fixturePage.waitForTimeout(500);
    await fixturePage.screenshot({ path: path.join(outputDir, "05-basic-form-after-fill.png"), fullPage: false });

    console.log(`Saved screenshots to ${outputDir}`);
  } finally {
    await context.close();
    server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
