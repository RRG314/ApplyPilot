import { profileSchema, settingsSchema } from "@/shared/schema";
import { defaultSettings, emptyProfile, type CandidateProfile, type LocalCorrection, type UserSettings } from "@/shared/types";

const PROFILE_KEY = "applypilot.profile";
const SETTINGS_KEY = "applypilot.settings";
const CORRECTIONS_KEY = "applypilot.corrections";

async function getFromChrome<T>(key: string): Promise<T | undefined> {
  const result = await chrome.storage.local.get(key);
  return result[key] as T | undefined;
}

async function setInChrome(key: string, value: unknown) {
  await chrome.storage.local.set({ [key]: value });
}

export async function loadProfile(): Promise<CandidateProfile> {
  const raw = await getFromChrome<unknown>(PROFILE_KEY);
  return profileSchema.parse(raw ?? emptyProfile);
}

export async function saveProfile(profile: CandidateProfile) {
  await setInChrome(PROFILE_KEY, profileSchema.parse(profile));
}

export async function loadSettings(): Promise<UserSettings> {
  const raw = await getFromChrome<unknown>(SETTINGS_KEY);
  return settingsSchema.parse(raw ?? defaultSettings);
}

export async function saveSettings(settings: UserSettings) {
  await setInChrome(SETTINGS_KEY, settingsSchema.parse(settings));
}

export async function loadCorrections(): Promise<LocalCorrection[]> {
  return (await getFromChrome<LocalCorrection[]>(CORRECTIONS_KEY)) ?? [];
}

export async function saveCorrections(corrections: LocalCorrection[]) {
  await setInChrome(CORRECTIONS_KEY, corrections);
}

export async function clearAllData() {
  await chrome.storage.local.remove([PROFILE_KEY, SETTINGS_KEY, CORRECTIONS_KEY]);
}
