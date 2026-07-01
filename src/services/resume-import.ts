import type { CandidateProfile } from "@/shared/types";
import { uid } from "@/shared/strings";

const skillHints = [
  "access control",
  "analytics",
  "api",
  "aws",
  "azure",
  "building maintenance",
  "c++",
  "ci/cd",
  "cmms",
  "compliance",
  "css",
  "customer service",
  "data analysis",
  "docker",
  "electrical",
  "excel",
  "facility maintenance",
  "figma",
  "firebase",
  "gcp",
  "github",
  "go",
  "graphql",
  "html",
  "hvac",
  "javascript",
  "kubernetes",
  "leadership",
  "machine learning",
  "maintenance operations",
  "microsoft office",
  "next.js",
  "node",
  "plumbing",
  "postgres",
  "preventative maintenance",
  "project management",
  "python",
  "react",
  "regulatory compliance",
  "rest",
  "sql",
  "supabase",
  "tailwind",
  "team leadership",
  "typescript",
  "vercel"
];

const sectionHeaders = [
  "professional summary",
  "summary",
  "perfil",
  "perfil profesional",
  "resume professionnel",
  "experience",
  "work experience",
  "professional experience",
  "employment history",
  "experiencia",
  "experiencia laboral",
  "experience professionnelle",
  "berufserfahrung",
  "skills",
  "technical skills",
  "core competencies",
  "habilidades",
  "competencias",
  "competences",
  "kenntnisse",
  "education",
  "educacion",
  "formation",
  "ausbildung",
  "certifications",
  "licenses",
  "certificaciones",
  "licences",
  "projects",
  "portfolio",
  "proyectos",
  "projets",
  "references"
];
const sectionHeaderKeys = sectionHeaders.map(canonicalHeader);

export function extractProfileFromResumeText(text: string): Partial<CandidateProfile> {
  const normalizedText = normalizeResumeText(text);
  const lines = normalizedText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? "";
  const phone = normalizedText.match(/(?:\+?1[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)\d{3}[-.\s]?\d{4}/)?.[0];
  const links = extractLinks(normalizedText);
  const likelyName = findLikelyName(lines);
  const nameParts = likelyName.split(/\s+/);
  const skills = skillHints.filter((skill) => new RegExp(`(^|[^a-z0-9])${escapeRegExp(skill)}([^a-z0-9]|$)`, "i").test(normalizedText));
  const address = extractAddress(lines);
  const educationLines = sectionLines(lines, ["education"])
    .concat(lines.filter((line) => /(university|college|bachelor|master|associate|degree|bootcamp|school)/i.test(line)))
    .filter(uniqueLine)
    .slice(0, 5)
    .map((line) => ({ id: uid("edu"), school: line }));
  const workExperience = sectionLines(lines, ["experience", "work experience", "professional experience", "employment history"])
    .filter((line) => /(advisor|developer|designer|director|engineer|facility|installer|lead|maintenance|manager|operator|specialist|supervisor|technician|analyst|consultant|coordinator)/i.test(line))
    .filter(isLikelyWorkTitle)
    .slice(0, 5)
    .map((line) => ({ id: uid("work"), company: "", title: line }));
  const certifications = sectionLines(lines, ["certifications", "licenses"])
    .concat(lines.filter((line) => /(certified|certification|certificate|license|osha|epa|comptia|aws|azure|google cloud)/i.test(line)))
    .filter(uniqueLine)
    .slice(0, 8)
    .map((line) => ({ id: uid("cert"), name: line }));
  const projects = sectionLines(lines, ["projects", "portfolio"])
    .slice(0, 8)
    .map((line) => ({ id: uid("project"), name: line }));

  const profile: Partial<CandidateProfile> = {};
  if (likelyName) {
    profile.firstName = nameParts[0] ?? "";
    profile.lastName = nameParts.slice(1).join(" ");
    profile.fullName = likelyName;
  }
  if (email) profile.email = email;
  if (phone) profile.phone = phone;
  if (Object.values(address).some(Boolean)) profile.address = address;
  if (Object.values(links).some(Boolean)) profile.links = links;
  if (skills.length) profile.skills = skills;
  if (educationLines.length) profile.education = educationLines;
  if (workExperience.length) profile.workExperience = workExperience;
  if (certifications.length) profile.certifications = certifications;
  if (projects.length) profile.projects = projects;

  return profile;
}

function normalizeResumeText(text: string) {
  return text
    .replace(/\u2028|\u2029/g, "\n")
    .replace(/[•●▪]/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function findLikelyName(lines: string[]) {
  const candidate = lines.slice(0, 8).find((line) => {
    if (isSectionHeader(line) || /@|\d{3}|\||https?:|linkedin|github/i.test(line)) return false;
    return /^[A-Za-z][A-Za-z.'-]+(?:\s+[A-Za-z][A-Za-z.'-]+){1,3}$/.test(line) || /^[A-Z][A-Z.'-]+(?:\s+[A-Z][A-Z.'-]+){1,3}$/.test(line);
  });
  return candidate ? titleCaseName(candidate) : "";
}

function titleCaseName(value: string) {
  return value
    .toLowerCase()
    .split(/\s+/)
    .map((part) => part.split("-").map((piece) => piece.charAt(0).toUpperCase() + piece.slice(1)).join("-"))
    .join(" ");
}

function extractLinks(text: string) {
  const allLinks = Array.from(text.matchAll(/(?:https?:\/\/|www\.)[^\s)>,]+|(?:linkedin\.com|github\.com)\/[^\s)>,]+/gi)).map((match) => normalizeUrl(match[0]));
  return {
    linkedin: allLinks.find((url) => /linkedin\.com/i.test(url)),
    github: allLinks.find((url) => /github\.com/i.test(url)),
    portfolio: allLinks.find((url) => !/(linkedin|github)\.com/i.test(url)),
    website: allLinks.find((url) => !/(linkedin|github)\.com/i.test(url))
  };
}

function normalizeUrl(value: string) {
  const trimmed = value.replace(/[.,;:]+$/g, "");
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed.replace(/^www\./i, "")}`;
}

function extractAddress(lines: string[]): CandidateProfile["address"] {
  const segments = lines.slice(0, 8).flatMap((line) => line.split("|").map((part) => part.trim()));
  const segment = segments.find((part) => /,\s*[A-Z]{2}\s+\d{5}/.test(part));
  const match = segment?.match(/([A-Za-z][A-Za-z .'-]+),\s*([A-Z]{2})\s+(\d{5}(?:-\d{4})?)/);
  if (!match) return {};
  const city = (match[1] ?? "").replace(/^[A-Z][A-Z.'-]+(?:\s+[A-Z][A-Z.'-]+){1,3}\s+/, "").trim();
  return {
    city,
    state: match[2],
    postalCode: match[3],
    country: "United States"
  };
}

function sectionLines(lines: string[], headers: string[]) {
  const wanted = new Set(headers.map(canonicalHeader));
  const output: string[] = [];
  let active = false;
  for (const line of lines) {
    const normalized = canonicalHeader(line);
    if (wanted.has(normalized)) {
      active = true;
      continue;
    }
    if (active && isSectionHeader(line)) break;
    if (active && line.length > 2) output.push(line);
  }
  return output;
}

function isSectionHeader(line: string) {
  return sectionHeaderKeys.includes(canonicalHeader(line));
}

function canonicalHeader(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function uniqueLine(line: string, index: number, lines: string[]) {
  return lines.findIndex((item) => item.toLowerCase() === line.toLowerCase()) === index;
}

function isLikelyWorkTitle(line: string) {
  if (line.length > 90 || /, including\b/i.test(line)) return false;
  if (/^(achieved|assist|assisted|coordinate|coordinated|created|deliver|delivered|develop|developed|ensure|ensured|independently|maintain|maintained|manage|managed|oversee|oversaw|perform|performed|provide|provided|support|supported|troubleshoot|troubleshot)\b/i.test(line)) return false;
  return true;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
