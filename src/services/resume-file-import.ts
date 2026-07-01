import { profileSchema } from "@/shared/schema";
import type { CandidateProfile, ResumeFileMetadata } from "@/shared/types";
import { extractProfileFromResumeText } from "@/services/resume-import";

export interface ResumeFileImportResult {
  file: ResumeFileMetadata;
  text: string;
  profile: Partial<CandidateProfile>;
  warnings: string[];
  sourceType: string;
}

const textTypes = new Set([
  "text/plain",
  "text/markdown",
  "text/x-markdown",
  "text/csv"
]);

export async function importResumeFile(file: File): Promise<ResumeFileImportResult> {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  const fileMeta = {
    name: file.name,
    type: file.type || extension,
    size: file.size,
    updatedAt: new Date().toISOString()
  };

  if (extension === "json" || file.type === "application/json") {
    return importJsonProfile(file, fileMeta);
  }

  const { text, warnings, sourceType } = await extractTextFromResumeFile(file, extension);
  return {
    file: fileMeta,
    text,
    profile: {
      ...extractProfileFromResumeText(text),
      resumeFile: fileMeta
    },
    warnings,
    sourceType
  };
}

async function extractTextFromResumeFile(file: File, extension: string) {
  if (extension === "pdf" || file.type === "application/pdf") {
    return {
      text: await extractPdfText(file),
      warnings: ["PDF import works for text-layer PDFs. Scanned image PDFs need OCR in a future opt-in cloud service."],
      sourceType: "pdf"
    };
  }

  if (extension === "docx" || file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    return {
      text: await extractDocxText(file),
      warnings: [],
      sourceType: "docx"
    };
  }

  if (extension === "doc") {
    return {
      text: "",
      warnings: ["Legacy .doc files are detected but not parsed locally. Save as DOCX or PDF, or use a future opt-in cloud conversion service."],
      sourceType: "doc"
    };
  }

  if (extension === "html" || extension === "htm" || file.type === "text/html") {
    return {
      text: htmlToText(await readFileText(file)),
      warnings: [],
      sourceType: "html"
    };
  }

  if (extension === "rtf" || file.type === "application/rtf" || file.type === "text/rtf") {
    return {
      text: rtfToText(await readFileText(file)),
      warnings: [],
      sourceType: "rtf"
    };
  }

  if (textTypes.has(file.type) || ["txt", "md", "markdown", "csv"].includes(extension)) {
    return {
      text: await readFileText(file),
      warnings: [],
      sourceType: extension || "text"
    };
  }

  return {
    text: "",
    warnings: [`${file.name} is not a supported local resume format yet. Use PDF, DOCX, TXT, MD, HTML, RTF, or ApplyPilot JSON.`],
    sourceType: extension || "unknown"
  };
}

async function extractPdfText(file: File) {
  const pdfjs = await import("pdfjs-dist/legacy/webpack.mjs");
  const data = new Uint8Array(await readFileArrayBuffer(file));
  const pdf = await pdfjs.getDocument({
    data,
    isEvalSupported: false,
    useWorkerFetch: false
  }).promise;
  const pages: string[] = [];
  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    pages.push(pdfItemsToLines(content.items));
  }
  return pages.join("\n");
}

function pdfItemsToLines(items: Array<{ str?: string; transform?: number[] }>) {
  const positioned = items
    .map((item, index) => ({
      text: item.str?.trim() ?? "",
      x: item.transform?.[4] ?? index,
      y: item.transform?.[5] ?? 0
    }))
    .filter((item) => item.text);

  if (!positioned.some((item) => item.y)) {
    return positioned.map((item) => item.text).join(" ");
  }

  const lines = new Map<number, Array<{ text: string; x: number }>>();
  for (const item of positioned) {
    const lineKey = Math.round(item.y / 2) * 2;
    const line = lines.get(lineKey) ?? [];
    line.push({ text: item.text, x: item.x });
    lines.set(lineKey, line);
  }

  return Array.from(lines.entries())
    .sort(([a], [b]) => b - a)
    .map(([, line]) => line.sort((a, b) => a.x - b.x).map((item) => item.text).join(" ").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

async function extractDocxText(file: File) {
  const mammothModule = await import("mammoth/mammoth.browser");
  const mammoth = "default" in mammothModule ? mammothModule.default : mammothModule;
  const result = await mammoth.extractRawText({ arrayBuffer: await readFileArrayBuffer(file) });
  return result.value;
}

async function importJsonProfile(file: File, fileMeta: ResumeFileMetadata): Promise<ResumeFileImportResult> {
  const parsed = JSON.parse(await readFileText(file)) as unknown;
  const profile = profileSchema.parse(parsed);
  return {
    file: fileMeta,
    text: "",
    profile: {
      ...profile,
      resumeFile: fileMeta
    },
    warnings: [],
    sourceType: "json"
  };
}

async function readFileText(file: File) {
  if (typeof file.text === "function") {
    return file.text();
  }
  if (typeof FileReader !== "undefined") {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.onerror = () => reject(reader.error ?? new Error("Could not read file"));
      reader.readAsText(file);
    });
  }
  if (typeof file.arrayBuffer === "function") {
    return new TextDecoder().decode(await file.arrayBuffer());
  }
  return new Response(file).text();
}

async function readFileArrayBuffer(file: File) {
  if (typeof file.arrayBuffer === "function") {
    return file.arrayBuffer();
  }

  if (typeof Response !== "undefined") {
    return new Response(file).arrayBuffer();
  }

  if (typeof file.stream === "function") {
    const reader = file.stream().getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        total += value.byteLength;
      }
    }

    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return merged.buffer;
  }

  throw new Error("This environment could not read the uploaded file buffer.");
}

function htmlToText(html: string) {
  const spacedHtml = html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*\/?(p|div|section|article|header|footer|h[1-6]|li|tr|td|th)[^>]*>/gi, "\n");
  const doc = new DOMParser().parseFromString(spacedHtml, "text/html");
  return doc.body.textContent?.replace(/\s+/g, " ").trim() ?? "";
}

function rtfToText(rtf: string) {
  return rtf
    .replace(/\\'[0-9a-fA-F]{2}/g, " ")
    .replace(/\\par[d]?/g, "\n")
    .replace(/\\[a-zA-Z]+-?\d* ?/g, "")
    .replace(/[{}]/g, "")
    .replace(/\s+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
