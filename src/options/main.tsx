import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "@/ui/styles.css";
import { extractProfileFromResumeText } from "@/services/resume-import";
import { importResumeFile as readResumeFile } from "@/services/resume-file-import";
import { clearAllData, loadProfile, loadSettings, saveProfile, saveSettings } from "@/services/storage";
import {
  emptyProfile,
  type CandidateProfile,
  type UserSettings
} from "@/shared/types";
import { uid } from "@/shared/strings";

function OptionsApp() {
  const [profile, setProfile] = useState<CandidateProfile>(emptyProfile);
  const [settings, setSettings] = useState<UserSettings>({
    allowSensitiveAutofill: false,
    allowReferenceAutofill: false,
    allowSalaryAutofill: false,
    allowLegalAutofill: false,
    autoSelectMediumRisk: false
  });
  const [resumeText, setResumeText] = useState("");
  const [jsonText, setJsonText] = useState("");
  const [message, setMessage] = useState("Profile data stays in local Chrome storage unless you export it.");

  useEffect(() => {
    void Promise.all([loadProfile(), loadSettings()]).then(([storedProfile, storedSettings]) => {
      setProfile(storedProfile);
      setSettings(storedSettings);
      setJsonText(JSON.stringify(storedProfile, null, 2));
    });
  }, []);

  const completion = useMemo(() => profileCompletion(profile), [profile]);

  function patchProfile<K extends keyof CandidateProfile>(key: K, value: CandidateProfile[K]) {
    setProfile((current) => ({ ...current, [key]: value }));
  }

  function patchNested<K extends keyof CandidateProfile>(key: K, value: CandidateProfile[K]) {
    setProfile((current) => ({ ...current, [key]: value }));
  }

  async function saveAll() {
    const nextProfile = {
      ...profile,
      fullName: profile.fullName || [profile.firstName, profile.middleName, profile.lastName].filter(Boolean).join(" ")
    };
    await saveProfile(nextProfile);
    await saveSettings(settings);
    setProfile(nextProfile);
    setJsonText(JSON.stringify(nextProfile, null, 2));
    setMessage("Saved locally. Re-scan application pages to use the latest profile.");
  }

  function importResume() {
    const extracted = extractProfileFromResumeText(resumeText);
    setProfile((current) => mergeProfile(current, extracted));
    setMessage("Résumé text was parsed with deterministic rules. Review the structured fields before saving.");
  }

  async function importResumeFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    setMessage(`Reading ${file.name} locally...`);
    try {
      const result = await readResumeFile(file);
      if (result.text) {
        setResumeText(result.text);
      }
      setProfile((current) => mergeProfile(current, result.profile));
      const warningText = result.warnings.length ? ` ${result.warnings.join(" ")}` : "";
      setMessage(`Imported ${file.name} as ${result.sourceType}. Review extracted fields before saving.${warningText}`);
    } catch (error) {
      setMessage(error instanceof Error ? `Import failed: ${error.message}` : "Import failed. Try PDF, DOCX, TXT, MD, HTML, RTF, or ApplyPilot JSON.");
    } finally {
      event.currentTarget.value = "";
    }
  }

  function importJson() {
    try {
      const parsed = JSON.parse(jsonText) as CandidateProfile;
      setProfile(parsed);
      setMessage("JSON imported into the editor. Save when you are ready.");
    } catch {
      setMessage("JSON import failed. Check the file format.");
    }
  }

  async function clearData() {
    await clearAllData();
    setProfile(emptyProfile);
    setJsonText(JSON.stringify(emptyProfile, null, 2));
    setMessage("All local ApplyPilot data was cleared.");
  }

  return (
    <main className="options-shell">
      <header className="page-hero">
        <div>
          <p className="eyebrow">ApplyPilot profile workspace</p>
          <h1>Build one reusable application profile</h1>
          <p className="hero-copy">
            Save your candidate data locally, import from resumes, decide what sensitive categories can ever be filled, and export a profile you control.
          </p>
        </div>
        <div className="hero-actions">
          <button onClick={saveAll}>Save profile</button>
          <button className="secondary" onClick={() => setJsonText(JSON.stringify(profile, null, 2))}>Refresh export JSON</button>
          <button className="danger" onClick={clearData}>Clear all data</button>
        </div>
      </header>

      <section className="panel stack">
        <div className="overview-grid">
          <ProgressCard label="Profile completion" value={`${completion}%`} detail="Fill the basics, add work history, and keep one source of truth." />
          <ProgressCard label="Work experience" value={`${profile.workExperience.length}`} detail="Roles available for application mapping and saved answers." />
          <ProgressCard label="Projects" value={`${profile.projects.length}`} detail="Helpful for GitHub, portfolio, and custom question context." />
          <ProgressCard label="Saved answers" value={`${profile.savedAnswers.length}`} detail="Used for open-ended questions when you already have a strong answer." />
        </div>
        <div className="message-card">
          <p>{message}</p>
        </div>
      </section>

      <section className="form-grid">
        <Section title="Professional basics" description="Core identity fields used across most application forms.">
          <div className="grid two">
            <TextField label="First name" value={profile.firstName} onChange={(value) => patchProfile("firstName", value)} />
            <TextField label="Middle name" value={profile.middleName ?? ""} onChange={(value) => patchProfile("middleName", value)} />
            <TextField label="Last name" value={profile.lastName} onChange={(value) => patchProfile("lastName", value)} />
            <TextField label="Full name" value={profile.fullName} onChange={(value) => patchProfile("fullName", value)} />
            <TextField label="Email" value={profile.email} onChange={(value) => patchProfile("email", value)} />
            <TextField label="Phone" value={profile.phone ?? ""} onChange={(value) => patchProfile("phone", value)} />
          </div>
        </Section>

        <Section title="Address" description="Used only when applications ask for it.">
          <div className="grid two">
            <TextField label="Address line 1" value={profile.address.line1 ?? ""} onChange={(value) => patchNested("address", { ...profile.address, line1: value })} />
            <TextField label="Address line 2" value={profile.address.line2 ?? ""} onChange={(value) => patchNested("address", { ...profile.address, line2: value })} />
            <TextField label="City" value={profile.address.city ?? ""} onChange={(value) => patchNested("address", { ...profile.address, city: value })} />
            <TextField label="State or province" value={profile.address.state ?? ""} onChange={(value) => patchNested("address", { ...profile.address, state: value })} />
            <TextField label="Postal code" value={profile.address.postalCode ?? ""} onChange={(value) => patchNested("address", { ...profile.address, postalCode: value })} />
            <TextField label="Country" value={profile.address.country ?? ""} onChange={(value) => patchNested("address", { ...profile.address, country: value })} />
          </div>
        </Section>

        <Section title="Links and preferences" description="Useful for portfolio, GitHub, compensation, and availability questions.">
          <div className="grid two">
            <TextField label="LinkedIn URL" value={profile.links.linkedin ?? ""} onChange={(value) => patchNested("links", { ...profile.links, linkedin: value })} />
            <TextField label="Portfolio URL" value={profile.links.portfolio ?? ""} onChange={(value) => patchNested("links", { ...profile.links, portfolio: value })} />
            <TextField label="GitHub URL" value={profile.links.github ?? ""} onChange={(value) => patchNested("links", { ...profile.links, github: value })} />
            <TextField label="Personal website" value={profile.links.website ?? ""} onChange={(value) => patchNested("links", { ...profile.links, website: value })} />
            <TextField label="Work authorization" value={profile.preferences.workAuthorization ?? ""} onChange={(value) => patchNested("preferences", { ...profile.preferences, workAuthorization: value })} />
            <TextField label="Sponsorship requirement" value={profile.preferences.sponsorshipRequirement ?? ""} onChange={(value) => patchNested("preferences", { ...profile.preferences, sponsorshipRequirement: value })} />
            <TextField label="Desired salary" value={profile.preferences.desiredSalary ?? ""} onChange={(value) => patchNested("preferences", { ...profile.preferences, desiredSalary: value })} />
            <TextField label="Availability date" value={profile.preferences.availabilityDate ?? ""} onChange={(value) => patchNested("preferences", { ...profile.preferences, availabilityDate: value })} />
          </div>
        </Section>

        <Section title="Sensitive optional fields" description="These remain opt-in. They are not auto-selected by default in the popup.">
          <div className="grid two">
            <TextField label="Veteran status" value={profile.sensitive.veteranStatus ?? ""} onChange={(value) => patchNested("sensitive", { ...profile.sensitive, veteranStatus: value })} />
            <TextField label="Disability status" value={profile.sensitive.disabilityStatus ?? ""} onChange={(value) => patchNested("sensitive", { ...profile.sensitive, disabilityStatus: value })} />
            <TextField label="Gender" value={profile.sensitive.gender ?? ""} onChange={(value) => patchNested("sensitive", { ...profile.sensitive, gender: value })} />
            <TextField label="Race or ethnicity" value={profile.sensitive.raceEthnicity ?? ""} onChange={(value) => patchNested("sensitive", { ...profile.sensitive, raceEthnicity: value })} />
            <TextField label="Pronouns" value={profile.sensitive.pronouns ?? ""} onChange={(value) => patchNested("sensitive", { ...profile.sensitive, pronouns: value })} />
          </div>
        </Section>
      </section>

      <section className="panel stack">
        <div className="section-heading">
          <div>
            <h2>Autofill controls</h2>
            <p className="muted">Choose what ApplyPilot may preselect. High-risk fields still require your review on each page.</p>
          </div>
        </div>
        <div className="toggle-grid">
          <ToggleCard label="Allow sensitive demographic autofill" detail="For veteran, disability, gender, race, ethnicity, and pronouns." checked={settings.allowSensitiveAutofill} onChange={(value) => setSettings({ ...settings, allowSensitiveAutofill: value })} />
          <ToggleCard label="Allow reference autofill" detail="Still review references per application before filling them." checked={settings.allowReferenceAutofill} onChange={(value) => setSettings({ ...settings, allowReferenceAutofill: value })} />
          <ToggleCard label="Allow salary autofill" detail="Salary fields stay high-risk and off unless you enable them." checked={settings.allowSalaryAutofill} onChange={(value) => setSettings({ ...settings, allowSalaryAutofill: value })} />
          <ToggleCard label="Allow legal or sponsorship autofill" detail="Useful for work authorization or visa sponsorship questions." checked={settings.allowLegalAutofill} onChange={(value) => setSettings({ ...settings, allowLegalAutofill: value })} />
          <ToggleCard label="Auto-select medium-risk matches" detail="For lower-impact location and availability style fields." checked={settings.autoSelectMediumRisk} onChange={(value) => setSettings({ ...settings, autoSelectMediumRisk: value })} />
        </div>
      </section>

      <Section title="Skills" description="Separate skills with commas or line breaks.">
        <textarea
          value={profile.skills.join(", ")}
          onChange={(event) => patchProfile("skills", event.currentTarget.value.split(/,|\n/).map((item) => item.trim()).filter(Boolean))}
          placeholder="React, TypeScript, SQL, project management"
        />
      </Section>

      <EntrySection
        title="Work experience"
        description="Roles and accomplishments you want to reuse in applications."
        addLabel="Add role"
        emptyLabel="No work experience yet."
        onAdd={() => patchProfile("workExperience", [...profile.workExperience, { id: uid("work"), company: "", title: "" }])}
      >
        {profile.workExperience.map((item, index) => (
          <EntryCard key={item.id} title={item.title || item.company || `Role ${index + 1}`} onDelete={() => patchProfile("workExperience", profile.workExperience.filter((entry) => entry.id !== item.id))}>
            <div className="grid two">
              <TextField label="Company" value={item.company} onChange={(value) => updateListItem(profile.workExperience, item.id, setProfile, "workExperience", { company: value })} />
              <TextField label="Title" value={item.title} onChange={(value) => updateListItem(profile.workExperience, item.id, setProfile, "workExperience", { title: value })} />
              <TextField label="Start date" value={item.startDate ?? ""} onChange={(value) => updateListItem(profile.workExperience, item.id, setProfile, "workExperience", { startDate: value })} />
              <TextField label="End date" value={item.endDate ?? ""} onChange={(value) => updateListItem(profile.workExperience, item.id, setProfile, "workExperience", { endDate: value })} />
            </div>
            <label>
              Description
              <textarea value={item.description ?? ""} onChange={(event) => updateListItem(profile.workExperience, item.id, setProfile, "workExperience", { description: event.currentTarget.value })} />
            </label>
          </EntryCard>
        ))}
      </EntrySection>

      <EntrySection
        title="Education"
        description="Degrees, schools, and study areas."
        addLabel="Add education"
        emptyLabel="No education entries yet."
        onAdd={() => patchProfile("education", [...profile.education, { id: uid("education"), school: "" }])}
      >
        {profile.education.map((item, index) => (
          <EntryCard key={item.id} title={item.school || `Education ${index + 1}`} onDelete={() => patchProfile("education", profile.education.filter((entry) => entry.id !== item.id))}>
            <div className="grid two">
              <TextField label="School" value={item.school} onChange={(value) => updateListItem(profile.education, item.id, setProfile, "education", { school: value })} />
              <TextField label="Degree" value={item.degree ?? ""} onChange={(value) => updateListItem(profile.education, item.id, setProfile, "education", { degree: value })} />
              <TextField label="Field" value={item.field ?? ""} onChange={(value) => updateListItem(profile.education, item.id, setProfile, "education", { field: value })} />
              <TextField label="Start date" value={item.startDate ?? ""} onChange={(value) => updateListItem(profile.education, item.id, setProfile, "education", { startDate: value })} />
              <TextField label="End date" value={item.endDate ?? ""} onChange={(value) => updateListItem(profile.education, item.id, setProfile, "education", { endDate: value })} />
            </div>
            <label>
              Notes
              <textarea value={item.notes ?? ""} onChange={(event) => updateListItem(profile.education, item.id, setProfile, "education", { notes: event.currentTarget.value })} />
            </label>
          </EntryCard>
        ))}
      </EntrySection>

      <EntrySection
        title="Certifications"
        description="Useful for applications with licensing or credential questions."
        addLabel="Add certification"
        emptyLabel="No certifications yet."
        onAdd={() => patchProfile("certifications", [...profile.certifications, { id: uid("cert"), name: "" }])}
      >
        {profile.certifications.map((item, index) => (
          <EntryCard key={item.id} title={item.name || `Certification ${index + 1}`} onDelete={() => patchProfile("certifications", profile.certifications.filter((entry) => entry.id !== item.id))}>
            <div className="grid two">
              <TextField label="Name" value={item.name} onChange={(value) => updateListItem(profile.certifications, item.id, setProfile, "certifications", { name: value })} />
              <TextField label="Issuer" value={item.issuer ?? ""} onChange={(value) => updateListItem(profile.certifications, item.id, setProfile, "certifications", { issuer: value })} />
              <TextField label="Date" value={item.date ?? ""} onChange={(value) => updateListItem(profile.certifications, item.id, setProfile, "certifications", { date: value })} />
              <TextField label="Credential URL" value={item.url ?? ""} onChange={(value) => updateListItem(profile.certifications, item.id, setProfile, "certifications", { url: value })} />
            </div>
          </EntryCard>
        ))}
      </EntrySection>

      <EntrySection
        title="Projects"
        description="Helpful for portfolio and open-ended questions."
        addLabel="Add project"
        emptyLabel="No projects yet."
        onAdd={() => patchProfile("projects", [...profile.projects, { id: uid("project"), name: "" }])}
      >
        {profile.projects.map((item, index) => (
          <EntryCard key={item.id} title={item.name || `Project ${index + 1}`} onDelete={() => patchProfile("projects", profile.projects.filter((entry) => entry.id !== item.id))}>
            <div className="grid two">
              <TextField label="Project name" value={item.name} onChange={(value) => updateListItem(profile.projects, item.id, setProfile, "projects", { name: value })} />
              <TextField label="Project URL" value={item.url ?? ""} onChange={(value) => updateListItem(profile.projects, item.id, setProfile, "projects", { url: value })} />
            </div>
            <label>
              Description
              <textarea value={item.description ?? ""} onChange={(event) => updateListItem(profile.projects, item.id, setProfile, "projects", { description: event.currentTarget.value })} />
            </label>
            <TextField
              label="Technologies"
              value={(item.technologies ?? []).join(", ")}
              onChange={(value) => updateListItem(profile.projects, item.id, setProfile, "projects", {
                technologies: value.split(/,|\n/).map((part) => part.trim()).filter(Boolean)
              })}
            />
          </EntryCard>
        ))}
      </EntrySection>

      <EntrySection
        title="References"
        description="Stored locally and never auto-filled unless you enable references."
        addLabel="Add reference"
        emptyLabel="No references yet."
        onAdd={() => patchProfile("references", [...profile.references, { id: uid("reference"), name: "" }])}
      >
        {profile.references.map((item, index) => (
          <EntryCard key={item.id} title={item.name || `Reference ${index + 1}`} onDelete={() => patchProfile("references", profile.references.filter((entry) => entry.id !== item.id))}>
            <div className="grid two">
              <TextField label="Name" value={item.name} onChange={(value) => updateListItem(profile.references, item.id, setProfile, "references", { name: value })} />
              <TextField label="Relationship" value={item.relationship ?? ""} onChange={(value) => updateListItem(profile.references, item.id, setProfile, "references", { relationship: value })} />
              <TextField label="Email" value={item.email ?? ""} onChange={(value) => updateListItem(profile.references, item.id, setProfile, "references", { email: value })} />
              <TextField label="Phone" value={item.phone ?? ""} onChange={(value) => updateListItem(profile.references, item.id, setProfile, "references", { phone: value })} />
            </div>
            <label>
              Notes
              <textarea value={item.notes ?? ""} onChange={(event) => updateListItem(profile.references, item.id, setProfile, "references", { notes: event.currentTarget.value })} />
            </label>
          </EntryCard>
        ))}
      </EntrySection>

      <EntrySection
        title="Saved answers"
        description="These are used for open-ended prompts such as “Why are you interested?” when you already have a reusable draft."
        addLabel="Add saved answer"
        emptyLabel="No saved answers yet."
        onAdd={() => patchProfile("savedAnswers", [...profile.savedAnswers, { id: uid("answer"), question: "", answer: "" }])}
      >
        {profile.savedAnswers.map((item, index) => (
          <EntryCard key={item.id} title={item.question || `Saved answer ${index + 1}`} onDelete={() => patchProfile("savedAnswers", profile.savedAnswers.filter((entry) => entry.id !== item.id))}>
            <TextField label="Question or prompt" value={item.question} onChange={(value) => updateListItem(profile.savedAnswers, item.id, setProfile, "savedAnswers", { question: value })} />
            <label>
              Answer
              <textarea value={item.answer} onChange={(event) => updateListItem(profile.savedAnswers, item.id, setProfile, "savedAnswers", { answer: event.currentTarget.value })} />
            </label>
            <TextField
              label="Tags"
              value={(item.tags ?? []).join(", ")}
              onChange={(value) => updateListItem(profile.savedAnswers, item.id, setProfile, "savedAnswers", {
                tags: value.split(/,|\n/).map((part) => part.trim()).filter(Boolean)
              })}
            />
          </EntryCard>
        ))}
      </EntrySection>

      <section className="panel stack">
        <div className="section-heading">
          <div>
            <h2>Résumé import</h2>
            <p className="muted">Import locally from file or pasted text. Advanced OCR or legacy DOC conversion is still outside the local-first MVP.</p>
          </div>
        </div>
        <label>
          Resume file
          <input
            type="file"
            accept=".pdf,.doc,.docx,.txt,.md,.markdown,.html,.htm,.rtf,.json,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown,text/html,application/rtf,application/json"
            onChange={(event) => void importResumeFile(event)}
          />
        </label>
        <textarea value={resumeText} onChange={(event) => setResumeText(event.currentTarget.value)} placeholder="Paste résumé text here" />
        <div className="row">
          <button onClick={importResume}>Extract obvious fields</button>
        </div>
      </section>

      <section className="panel stack">
        <div className="section-heading">
          <div>
            <h2>Import and export JSON</h2>
            <p className="muted">Use this to back up your local profile or move it between browsers.</p>
          </div>
        </div>
        <textarea value={jsonText} onChange={(event) => setJsonText(event.currentTarget.value)} />
        <div className="row">
          <button onClick={importJson}>Import JSON</button>
          <button className="secondary" onClick={() => navigator.clipboard.writeText(JSON.stringify(profile, null, 2))}>Copy export JSON</button>
        </div>
      </section>
    </main>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="panel stack">
      <div className="section-heading">
        <div>
          <h2>{title}</h2>
          <p className="muted">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function EntrySection({
  title,
  description,
  addLabel,
  emptyLabel,
  onAdd,
  children
}: {
  title: string;
  description: string;
  addLabel: string;
  emptyLabel: string;
  onAdd: () => void;
  children: React.ReactNode;
}) {
  const items = React.Children.toArray(children);
  return (
    <section className="panel stack">
      <div className="section-heading section-heading-between">
        <div>
          <h2>{title}</h2>
          <p className="muted">{description}</p>
        </div>
        <button className="secondary" onClick={onAdd}>{addLabel}</button>
      </div>
      {items.length > 0 ? items : <p className="muted">{emptyLabel}</p>}
    </section>
  );
}

function EntryCard({ title, onDelete, children }: { title: string; onDelete: () => void; children: React.ReactNode }) {
  return (
    <article className="entry-card">
      <div className="entry-card-header">
        <strong>{title}</strong>
        <button className="danger" onClick={onDelete}>Delete</button>
      </div>
      <div className="stack">{children}</div>
    </article>
  );
}

function ProgressCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="metric-card">
      <span className="metric-label">{label}</span>
      <strong className="metric-value metric-value-lg">{value}</strong>
      <span className="muted">{detail}</span>
    </div>
  );
}

function TextField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label>
      {label}
      <input value={value} onChange={(event) => onChange(event.currentTarget.value)} />
    </label>
  );
}

function ToggleCard({
  label,
  detail,
  checked,
  onChange
}: {
  label: string;
  detail: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="toggle-card">
      <div>
        <strong>{label}</strong>
        <p className="muted">{detail}</p>
      </div>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.currentTarget.checked)} />
    </label>
  );
}

function updateListItem<T extends { id: string }, K extends keyof CandidateProfile>(
  list: T[],
  id: string,
  setProfile: React.Dispatch<React.SetStateAction<CandidateProfile>>,
  key: K,
  patch: Partial<T>
) {
  setProfile((current) => ({
    ...current,
    [key]: list.map((item) => (item.id === id ? { ...item, ...patch } : item))
  }));
}

function mergeProfile(current: CandidateProfile, imported: Partial<CandidateProfile>): CandidateProfile {
  return {
    ...current,
    firstName: imported.firstName || current.firstName,
    middleName: imported.middleName || current.middleName,
    lastName: imported.lastName || current.lastName,
    fullName: imported.fullName || current.fullName,
    email: imported.email || current.email,
    phone: imported.phone || current.phone,
    address: { ...current.address, ...withoutEmpty(imported.address) },
    links: { ...current.links, ...withoutEmpty(imported.links) },
    preferences: { ...current.preferences, ...withoutEmpty(imported.preferences) },
    sensitive: { ...current.sensitive, ...withoutEmpty(imported.sensitive) },
    education: mergeList(current.education, imported.education),
    workExperience: mergeList(current.workExperience, imported.workExperience),
    certifications: mergeList(current.certifications, imported.certifications),
    projects: mergeList(current.projects, imported.projects),
    references: mergeList(current.references, imported.references),
    savedAnswers: mergeList(current.savedAnswers, imported.savedAnswers),
    skills: mergeStrings(current.skills, imported.skills),
    resumeFile: imported.resumeFile ?? current.resumeFile
  };
}

function withoutEmpty<T extends Record<string, unknown> | undefined>(value: T) {
  if (!value) return {};
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined && item !== ""));
}

function mergeList<T>(current: T[], imported?: T[]) {
  if (!imported?.length) return current;
  const seen = new Set(current.map((item) => JSON.stringify(item).toLowerCase()));
  return current.concat(imported.filter((item) => {
    const key = JSON.stringify(item).toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }));
}

function mergeStrings(current: string[], imported?: string[]) {
  if (!imported?.length) return current;
  const seen = new Set(current.map((item) => item.toLowerCase()));
  return current.concat(imported.filter((item) => {
    const key = item.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }));
}

function profileCompletion(profile: CandidateProfile) {
  const checks = [
    profile.firstName,
    profile.lastName,
    profile.email,
    profile.phone,
    profile.links.linkedin,
    profile.skills.length,
    profile.workExperience.length,
    profile.education.length,
    profile.projects.length
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

createRoot(document.getElementById("root")!).render(<OptionsApp />);
