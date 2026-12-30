export const MAX_NOTE_LENGTH = 100;
export const MAX_URL_LENGTH = 300;
const STORAGE_KEY = "lanju.note";

export type SavedNote = {
  noteText: string;
  url: string;
  savedAt: string;
};

export type ValidationResult =
  | { ok: true; value: string }
  | { ok: false; message: string };

// Trim surrounding whitespace and reject an empty note.
export function validateNote(raw: string): ValidationResult {
  const value = raw.trim();
  if (value.length === 0) {
    return { ok: false, message: "Enter a note before saving." };
  }
  if (value.length > MAX_NOTE_LENGTH) {
    return { ok: false, message: `Use ${MAX_NOTE_LENGTH} characters or fewer.` };
  }
  return { ok: true, value };
}

// The bookmark link is optional. Add https:// when the user leaves it out.
export function validateUrl(raw: string): ValidationResult {
  const value = raw.trim();
  if (value.length === 0) {
    return { ok: true, value: "" };
  }
  if (value.length > MAX_URL_LENGTH) {
    return {
      ok: false,
      message: `Use ${MAX_URL_LENGTH} characters or fewer for the link.`,
    };
  }
  // Spaces inside a link are never valid.
  if (/\s/.test(value)) {
    return { ok: false, message: "Enter a full link, like https://example.com." };
  }
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { ok: false, message: "Enter a full link, like https://example.com." };
    }
    if (!isValidHost(parsed.hostname)) {
      return { ok: false, message: "Enter a full link, like https://example.com." };
    }
    return { ok: true, value: parsed.toString() };
  } catch {
    return { ok: false, message: "Enter a full link, like https://example.com." };
  }
}

// Accept a domain with at least one dot, an IPv4 address, or localhost.
function isValidHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (host === "localhost") return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    return host.split(".").every((part) => Number(part) <= 255);
  }
  const label = "[a-z0-9](?:[a-z0-9-]*[a-z0-9])?";
  return new RegExp(`^(?:${label}\\.)+[a-z]{2,}$`).test(host);
}

export function loadSavedNote(): SavedNote | null {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as Partial<SavedNote>;
    if (typeof parsed.noteText !== "string" || typeof parsed.savedAt !== "string") {
      return null;
    }
    return {
      noteText: parsed.noteText,
      url: typeof parsed.url === "string" ? parsed.url : "",
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

export function saveNote(noteText: string, url: string): SavedNote {
  const note: SavedNote = { noteText, url, savedAt: new Date().toISOString() };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(note));
  return note;
}

// Native Android widget bridge. Missing in a plain browser.
type WidgetBridge = {
  setNote(noteText: string, url: string): Promise<void>;
  openUrl(url: string): void;
};

function getWidgetBridge(): WidgetBridge | null {
  return (window as unknown as { LanJuWidget?: WidgetBridge }).LanJuWidget ?? null;
}

export async function pushNoteToWidget(
  noteText: string,
  url: string
): Promise<boolean> {
  const bridge = getWidgetBridge();
  if (!bridge) return false;
  try {
    await bridge.setNote(noteText, url);
    return true;
  } catch {
    return false;
  }
}

// Opens the saved bookmark in the phone browser.
export function openBookmarkUrl(url: string): boolean {
  const bridge = getWidgetBridge();
  if (bridge) {
    try {
      bridge.openUrl(url);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}
