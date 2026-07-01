export type RiskLevel = "low" | "medium" | "high";
export type FieldKind = "input" | "textarea" | "select" | "radio" | "checkbox" | "file" | "contenteditable";

export interface CandidateProfile {
  firstName: string;
  middleName?: string;
  lastName: string;
  fullName: string;
  email: string;
  phone?: string;
  address: {
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  links: {
    linkedin?: string;
    portfolio?: string;
    github?: string;
    website?: string;
  };
  preferences: {
    workAuthorization?: string;
    sponsorshipRequirement?: string;
    desiredSalary?: string;
    availabilityDate?: string;
    remotePreference?: string;
  };
  sensitive: {
    veteranStatus?: string;
    disabilityStatus?: string;
    gender?: string;
    raceEthnicity?: string;
    pronouns?: string;
  };
  education: EducationEntry[];
  workExperience: WorkExperienceEntry[];
  certifications: CertificationEntry[];
  skills: string[];
  projects: ProjectEntry[];
  references: ReferenceEntry[];
  resumeFile?: ResumeFileMetadata;
  savedAnswers: SavedAnswer[];
}

export interface EducationEntry {
  id: string;
  school: string;
  degree?: string;
  field?: string;
  startDate?: string;
  endDate?: string;
  notes?: string;
}

export interface WorkExperienceEntry {
  id: string;
  company: string;
  title: string;
  startDate?: string;
  endDate?: string;
  description?: string;
}

export interface CertificationEntry {
  id: string;
  name: string;
  issuer?: string;
  date?: string;
  url?: string;
}

export interface ProjectEntry {
  id: string;
  name: string;
  url?: string;
  description?: string;
  technologies?: string[];
}

export interface ReferenceEntry {
  id: string;
  name: string;
  relationship?: string;
  email?: string;
  phone?: string;
  notes?: string;
}

export interface ResumeFileMetadata {
  name: string;
  type?: string;
  size?: number;
  updatedAt: string;
}

export interface SavedAnswer {
  id: string;
  question: string;
  answer: string;
  tags?: string[];
}

export interface UserSettings {
  allowSensitiveAutofill: boolean;
  allowReferenceAutofill: boolean;
  allowSalaryAutofill: boolean;
  allowLegalAutofill: boolean;
  autoSelectMediumRisk: boolean;
}

export interface DetectedField {
  id: string;
  kind: FieldKind;
  tagName: string;
  inputType?: string;
  name?: string;
  domId?: string;
  autocomplete?: string;
  ariaLabel?: string;
  placeholder?: string;
  labelText?: string;
  surroundingText?: string;
  sectionHeading?: string;
  options?: string[];
  visible: boolean;
  disabled: boolean;
  readOnly: boolean;
  selector: string;
  confidenceMetadata: string[];
}

export interface FieldMapping {
  fieldId: string;
  fieldLabel: string;
  fieldKind: FieldKind;
  profilePath?: string;
  suggestedValue?: string;
  confidence: number;
  reason: string;
  risk: RiskLevel;
  requiresExplicitApproval: boolean;
  approved: boolean;
  needsCustomAnswer?: boolean;
}

export interface FillRequest {
  matches: FieldMapping[];
}

export interface FillResult {
  fieldId: string;
  ok: boolean;
  message: string;
}

export interface ScanResult {
  adapterId: string;
  adapterName: string;
  fields: DetectedField[];
  url: string;
}

export interface ScanSessionMeta {
  host: string;
  scanCount: number;
  lastUrl: string;
  lastScanAt: string;
}

export interface LocalCorrection {
  host: string;
  normalizedLabel: string;
  profilePath: string;
  timestamp: string;
}

export interface AtsAdapter {
  id: string;
  name: string;
  detect(url: URL, doc: Document): boolean;
  scan(doc: Document): DetectedField[];
  notes: string;
}

export const defaultSettings: UserSettings = {
  allowSensitiveAutofill: false,
  allowReferenceAutofill: false,
  allowSalaryAutofill: false,
  allowLegalAutofill: false,
  autoSelectMediumRisk: false
};

export const emptyProfile: CandidateProfile = {
  firstName: "",
  lastName: "",
  fullName: "",
  email: "",
  address: {},
  links: {},
  preferences: {},
  sensitive: {},
  education: [],
  workExperience: [],
  certifications: [],
  skills: [],
  projects: [],
  references: [],
  savedAnswers: []
};
