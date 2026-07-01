import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "@/ui/styles.css";
import { overrideFieldMapping, mapFields } from "@/services/mapping";
import { upsertCorrection } from "@/services/corrections";
import { loadCorrections, loadProfile, loadSettings, saveCorrections } from "@/services/storage";
import { getProfileValue, profilePathLabels, profilePathOptions } from "@/shared/profile-paths";
import { normalizeText } from "@/shared/strings";
import type { CandidateProfile, FieldMapping, FillResult, ScanResult, ScanSessionMeta, UserSettings } from "@/shared/types";

function PopupApp() {
  const [scan, setScan] = useState<ScanResult>();
  const [profile, setProfile] = useState<CandidateProfile>();
  const [settings, setSettings] = useState<UserSettings>();
  const [session, setSession] = useState<ScanSessionMeta>();
  const [matches, setMatches] = useState<FieldMapping[]>([]);
  const [results, setResults] = useState<FillResult[]>([]);
  const [message, setMessage] = useState("Open a job application page and scan it. ApplyPilot only fills after your review.");
  const [busy, setBusy] = useState(false);
  const [rememberedFieldIds, setRememberedFieldIds] = useState<string[]>([]);

  const grouped = useMemo(() => {
    const confident = matches.filter((match) => match.confidence >= 0.72 && match.suggestedValue).length;
    const uncertain = matches.filter((match) => match.confidence < 0.72 || !match.suggestedValue).length;
    const approved = matches.filter((match) => match.approved).length;
    const highRisk = matches.filter((match) => match.risk === "high").length;
    return { confident, uncertain, approved, highRisk };
  }, [matches]);

  const host = scan ? new URL(scan.url).hostname : undefined;
  const nextAction = !scan
    ? "Scan the current application page to see what fields ApplyPilot can safely map."
    : matches.length === 0
      ? "No matches yet. Re-scan after the next section loads or use the manual copy fallback."
      : grouped.approved === 0
        ? "Approve the fields you want to use on this page, then fill only those reviewed values."
        : "Fill approved fields, then continue manually for any blocked, custom, or upload-only controls.";

  async function scanPage() {
    setBusy(true);
    setResults([]);
    setRememberedFieldIds([]);
    try {
      const response = await chrome.runtime.sendMessage({ type: "SCAN_ACTIVE_TAB" });
      if (!response?.ok) throw new Error(response?.error ?? "Could not scan this page.");
      const nextScan = response.scan as ScanResult;
      const [loadedProfile, loadedSettings, corrections] = await Promise.all([loadProfile(), loadSettings(), loadCorrections()]);
      const nextHost = new URL(nextScan.url).hostname;
      const nextMatches = mapFields(nextScan.fields, loadedProfile, loadedSettings, corrections, nextHost);
      setScan(nextScan);
      setProfile(loadedProfile);
      setSettings(loadedSettings);
      setSession((response.session as ScanSessionMeta | undefined) ?? undefined);
      setMatches(nextMatches);
      setMessage(`Detected ${nextScan.fields.length} fillable fields on ${nextScan.adapterName}. Review before filling${response.session?.scanCount > 1 ? ` this step ${response.session.scanCount}` : ""}.`);
    } catch (error) {
      const loadedProfile = await loadProfile().catch(() => undefined);
      const loadedSettings = await loadSettings().catch(() => undefined);
      if (loadedProfile) {
        setProfile(loadedProfile);
      }
      if (loadedSettings) {
        setSettings(loadedSettings);
      }
      setMessage(error instanceof Error ? error.message : "Scan failed. Use the manual fallback panel if this page blocks scanning.");
    } finally {
      setBusy(false);
    }
  }

  async function fillApproved() {
    setBusy(true);
    try {
      const response = await chrome.runtime.sendMessage({ type: "FILL_ACTIVE_TAB", request: { matches } });
      if (!response?.ok) throw new Error(response?.error ?? "Could not fill fields.");
      setResults(response.results as FillResult[]);
      setSession((response.session as ScanSessionMeta | undefined) ?? session);
      const failed = (response.results as FillResult[]).filter((result) => !result.ok).length;
      setMessage(
        failed
          ? `Filled what the page accepted. ${failed} field${failed === 1 ? "" : "s"} still need manual review or paste fallback.`
          : "Approved fields were filled. ApplyPilot never submits the application."
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Fill failed.");
    } finally {
      setBusy(false);
    }
  }

  function updateMatch(fieldId: string, patch: Partial<FieldMapping>) {
    setMatches((current) => current.map((match) => (match.fieldId === fieldId ? { ...match, ...patch } : match)));
  }

  async function remapField(fieldId: string, profilePath: string) {
    if (!scan || !profile || !settings) return;
    const field = scan.fields.find((item) => item.id === fieldId);
    if (!field) return;

    const nextPath = profilePath || undefined;
    const replacement = overrideFieldMapping(field, profile, settings, nextPath);
    setMatches((current) => current.map((match) => (match.fieldId === fieldId ? { ...replacement, approved: replacement.approved } : match)));

    if (host && nextPath) {
      const corrections = await loadCorrections();
      const nextCorrections = upsertCorrection(corrections, {
        host,
        normalizedLabel: normalizeText(replacement.fieldLabel),
        profilePath: nextPath,
        timestamp: new Date().toISOString()
      });
      await saveCorrections(nextCorrections);
      setRememberedFieldIds((current) => Array.from(new Set([...current, fieldId])));
      setMessage(`Saved a local mapping memory for “${replacement.fieldLabel}” on ${host}.`);
    }
  }

  function approveSafeMatches() {
    setMatches((current) =>
      current.map((match) => ({
        ...match,
        approved: match.risk === "low" && Boolean(match.suggestedValue) && match.confidence >= 0.72
      }))
    );
  }

  function openOptions() {
    chrome.runtime.openOptionsPage();
  }

  async function copyText(value: string, confirmation: string) {
    await navigator.clipboard.writeText(value);
    setMessage(confirmation);
  }

  const manualFallback = useMemo(() => {
    if (!profile) {
      return "";
    }

    const lines = [
      profile.fullName || [profile.firstName, profile.middleName, profile.lastName].filter(Boolean).join(" "),
      profile.email ? `Email: ${profile.email}` : "",
      profile.phone ? `Phone: ${profile.phone}` : "",
      profile.links.linkedin ? `LinkedIn: ${profile.links.linkedin}` : "",
      profile.links.github ? `GitHub: ${profile.links.github}` : "",
      profile.links.portfolio ? `Portfolio: ${profile.links.portfolio}` : "",
      profile.links.website ? `Website: ${profile.links.website}` : "",
      profile.preferences.workAuthorization ? `Work authorization: ${profile.preferences.workAuthorization}` : "",
      profile.preferences.sponsorshipRequirement ? `Sponsorship: ${profile.preferences.sponsorshipRequirement}` : "",
      profile.preferences.availabilityDate ? `Availability date: ${profile.preferences.availabilityDate}` : "",
      profile.preferences.remotePreference ? `Remote preference: ${profile.preferences.remotePreference}` : "",
      profile.skills.length ? `Skills: ${profile.skills.join(", ")}` : "",
      profile.workExperience.length
        ? `Recent experience: ${profile.workExperience.slice(0, 3).map((item) => [item.title, item.company].filter(Boolean).join(" at ")).join(" | ")}`
        : "",
      profile.projects.length
        ? `Projects: ${profile.projects.slice(0, 3).map((item) => [item.name, item.url].filter(Boolean).join(" — ")).join(" | ")}`
        : ""
    ].filter(Boolean);

    return lines.join("\n");
  }, [profile]);

  const approvedFallback = useMemo(() => {
    return matches
      .filter((match) => match.approved && match.suggestedValue)
      .map((match) => `${match.fieldLabel}: ${match.suggestedValue}`)
      .join("\n");
  }, [matches]);

  return (
    <main className="popup-shell">
      <header className="hero-panel">
        <div className="hero-row">
          <div>
            <p className="eyebrow">ApplyPilot</p>
            <h1>Review-first job application autofill</h1>
          </div>
          <span className="pill pill-teal">No auto-submit</span>
        </div>
        <p className="hero-copy">
          Local-first autofill for candidates. Sensitive demographic, legal, salary, reference, and file fields stay off by default.
        </p>
        <p className="muted">Supports English plus common form labels in Spanish, French, German, and Portuguese.</p>
        <div className="hero-actions">
          <button onClick={scanPage} disabled={busy}>Scan page</button>
          <button className="secondary" onClick={openOptions}>Profile settings</button>
        </div>
      </header>

      <section className="panel stack">
        <div className="stat-grid">
          <Metric label="Fields" value={scan?.fields.length ?? 0} />
          <Metric label="Confident" value={grouped.confident} />
          <Metric label="Needs review" value={grouped.uncertain} />
          <Metric label="High risk" value={grouped.highRisk} tone="amber" />
        </div>

        <div className="status-grid">
          <StatusCard label="Site status" value={scan ? "Ready to review" : "Waiting for a scan"} detail={host ?? "Open a job application page first."} />
          <StatusCard label="Detected platform" value={scan?.adapterName ?? "Not scanned"} detail={scan ? scan.url : "Active tab details appear after scan."} />
        </div>

        {session ? (
          <div className="status-card">
            <span className="status-label">Application flow</span>
            <strong>{session.scanCount > 1 ? `Section ${session.scanCount}` : "First section"}</strong>
            <span className="muted break-all">ApplyPilot remembers this host across multi-step scans during the current browser session.</span>
          </div>
        ) : null}

        <div className="message-card">
          <p>{message}</p>
        </div>

        <div className="status-card">
          <span className="status-label">Next best action</span>
          <strong>{scan ? "Review-first workflow" : "Start with scan"}</strong>
          <span className="muted">{nextAction}</span>
        </div>
      </section>

      {matches.length ? (
        <section className="panel stack">
          <div className="section-row">
            <div>
              <h2>Review matches</h2>
              <p className="muted">Approve only the values you want filled on this page.</p>
            </div>
            <div className="section-actions">
              <button className="secondary" onClick={approveSafeMatches}>Approve safe fields</button>
              <button onClick={fillApproved} disabled={busy || grouped.approved === 0}>Fill approved ({grouped.approved})</button>
            </div>
          </div>

          <div className="warning">
            ApplyPilot never clicks Apply, Submit, Next, or Upload for you. File uploads are detected but left for manual selection.
          </div>

          <div className="match-list">
            {matches.map((match) => (
              <article key={match.fieldId} className={`match-card risk-${match.risk}`}>
                <div className="match-header">
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={match.approved}
                      onChange={(event) => updateMatch(match.fieldId, { approved: event.currentTarget.checked })}
                    />
                    <span>
                      <strong>{match.fieldLabel}</strong>
                      <span className="muted"> {match.fieldKind}</span>
                    </span>
                  </label>
                  <div className="chip-row">
                    <span className={`pill ${match.risk === "high" ? "pill-rose" : match.risk === "medium" ? "pill-amber" : "pill-slate"}`}>
                      {match.risk} risk
                    </span>
                    <span className="pill pill-slate">{Math.round(match.confidence * 100)}% confidence</span>
                  </div>
                </div>

                <div className="grid two">
                  <label>
                    Suggested profile field
                    <select
                      value={match.profilePath ?? ""}
                      onChange={(event) => void remapField(match.fieldId, event.currentTarget.value)}
                    >
                      <option value="">Leave unmapped</option>
                      {profilePathOptions.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Suggested value
                    <textarea
                      value={match.suggestedValue ?? ""}
                      placeholder={match.needsCustomAnswer ? "Needs a custom answer or saved answer" : "No saved value"}
                      onChange={(event) => updateMatch(match.fieldId, { suggestedValue: event.currentTarget.value })}
                    />
                  </label>
                </div>

                <div className="match-footer">
                  <p className="muted">{match.reason}</p>
                  <div className="footer-meta">
                    {match.profilePath ? (
                      <span className="tiny-meta">
                        {profilePathLabels[match.profilePath] ?? match.profilePath}
                        {profile && getProfileValue(profile, match.profilePath) ? " loaded" : " empty"}
                      </span>
                    ) : null}
                    {rememberedFieldIds.includes(match.fieldId) ? <span className="tiny-meta success">Remembered for this site</span> : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {profile ? (
        <section className="panel stack">
          <div className="section-row">
            <div>
              <h2>Manual fallback</h2>
              <p className="muted">When a site blocks scanning or rejects autofill, copy ready-to-paste profile data from here.</p>
            </div>
            <div className="section-actions">
              <button className="secondary" onClick={() => void copyText(manualFallback, "Copied a ready-to-paste profile summary.")}>Copy profile</button>
              <button className="secondary" onClick={() => void copyText(approvedFallback || manualFallback, "Copied the current approved values for manual paste.")}>Copy approved</button>
            </div>
          </div>
          <div className="workflow-grid">
            <div className="status-card">
              <span className="status-label">If scan works</span>
              <strong>Approve, fill, review</strong>
              <span className="muted">Use the suggested matches above, fill only approved fields, and keep control of each application step.</span>
            </div>
            <div className="status-card">
              <span className="status-label">If scan is blocked</span>
              <strong>Copy and paste from here</strong>
              <span className="muted">Use the profile summary or approved values as a ready-to-paste fallback when the site prevents automation.</span>
            </div>
          </div>
          <div className="match-card">
            <pre style={{ whiteSpace: "pre-wrap", margin: 0, fontFamily: "inherit", fontSize: "12px", lineHeight: 1.6 }}>{manualFallback || "Add profile information in Settings so ApplyPilot has something to copy and map."}</pre>
          </div>
        </section>
      ) : null}

      {results.length ? (
        <section className="panel stack">
          <h2>Fill results</h2>
          <div className="result-list">
            {results.map((result) => (
              <p key={result.fieldId} className={result.ok ? "result-ok" : "result-warning"}>{result.message}</p>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}

function Metric({ label, value, tone = "slate" }: { label: string; value: number; tone?: "slate" | "amber" }) {
  return (
    <div className={`metric-card ${tone}`}>
      <span className="metric-value">{value}</span>
      <span className="metric-label">{label}</span>
    </div>
  );
}

function StatusCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="status-card">
      <span className="status-label">{label}</span>
      <strong>{value}</strong>
      <span className="muted break-all">{detail}</span>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<PopupApp />);
