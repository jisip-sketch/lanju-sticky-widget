import "./style.css";
import {
  MAX_NOTE_LENGTH,
  MAX_URL_LENGTH,
  loadSavedNote,
  openBookmarkUrl,
  pushNoteToWidget,
  saveNote,
  validateNote,
  validateUrl,
  type SavedNote,
} from "./note";

const app = document.querySelector<HTMLElement>("#app")!;

let saved: SavedNote | null = loadSavedNote();
let draft = "";
let draftUrl = "";
let error = "";
let status = "";
let notice = "";

const ICON_NOTE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="22" height="22" aria-hidden="true"><path d="M15 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h9l7-7V5a2 2 0 0 0-2-2Z"/><path d="M14 21v-5a2 2 0 0 1 2-2h5"/><path d="M8 8h8"/><path d="M8 12h5"/></svg>`;
const ICON_GLOBE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z"/></svg>`;
const ICON_ARROW = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18" aria-hidden="true"><path d="M7 17 17 7"/><path d="M7 7h10v10"/></svg>`;
const ICON_TIP = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16" class="shrink-0 mt-0.5" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>`;

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString();
}

function formatHost(url: string): string {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname === "/" ? "" : parsed.pathname;
    return `${parsed.hostname}${path}`;
  } catch {
    return url;
  }
}

function render() {
  app.innerHTML = saved === null ? editorScreen() : savedScreen(saved);

  const field = app.querySelector<HTMLTextAreaElement>("#note-field");
  if (field) {
    field.value = draft;
    field.addEventListener("input", () => {
      draft = field.value;
      error = "";
      updateCounter();
    });
  }

  const linkField = app.querySelector<HTMLInputElement>("#link-field");
  if (linkField) {
    linkField.value = draftUrl;
    linkField.addEventListener("input", () => {
      draftUrl = linkField.value;
      error = "";
      hideError();
    });
  }

  app.querySelector("#save-note")?.addEventListener("click", onSave);
  app.querySelector("#edit-note")?.addEventListener("click", onEdit);
  app.querySelector("#open-link")?.addEventListener("click", (event) => {
    event.preventDefault();
    if (!saved?.url) return;
    if (!openBookmarkUrl(saved.url)) {
      window.open(saved.url, "_blank", "noopener");
    }
  });
}

function brandHeader(hint: string): string {
  return `
    <header class="mb-5 flex items-start gap-3">
      <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-content shadow-lg shadow-primary/25">
        ${ICON_NOTE}
      </div>
      <div class="min-w-0">
        <div class="flex items-center gap-2">
          <h1 class="text-2xl font-bold tracking-tight">Sticky Widget</h1>
          <span class="badge badge-ghost badge-sm">LanJu</span>
        </div>
        <p class="text-sm text-base-content/60 mt-0.5">${hint}</p>
      </div>
    </header>
  `;
}

function editorScreen(): string {
  const counter = `${draft.trim().length}/${MAX_NOTE_LENGTH}`;
  return `
    ${brandHeader("Keep one short reminder on your home screen.")}
    <section class="rounded-3xl border border-base-200 bg-base-100 p-5 shadow-lg shadow-base-300/20">
      <label for="note-field" class="text-sm font-semibold">Note</label>
      <textarea id="note-field" class="textarea textarea-bordered mt-2 w-full rounded-2xl text-base leading-relaxed"
        rows="3" maxlength="${MAX_NOTE_LENGTH + 20}"
        placeholder="Example: Bring notebook tomorrow" aria-describedby="note-error note-count"></textarea>
      <div class="mt-1.5 flex justify-end">
        <span id="note-count" class="rounded-full bg-base-200 px-2 py-0.5 text-xs text-base-content/60">${counter}</span>
      </div>

      <div class="mt-3 flex items-center justify-between">
        <label for="link-field" class="text-sm font-semibold">Bookmark link</label>
        <span class="badge badge-ghost badge-sm">Optional</span>
      </div>
      <input id="link-field" class="input input-bordered mt-2 w-full rounded-2xl" type="url" inputmode="url"
        autocapitalize="off" autocomplete="off" spellcheck="false"
        maxlength="${MAX_URL_LENGTH + 20}" placeholder="https://example.com/page" />
      <p class="mt-1.5 text-xs text-base-content/60">The widget and lock screen show this link. Tap it to open the page.</p>

      <p id="note-error" class="text-error text-sm font-medium min-h-5 mt-3" role="alert">${escapeHtml(error)}</p>
      <button id="save-note" class="btn btn-primary btn-lg w-full rounded-2xl shadow-md shadow-primary/25">Save</button>
      <p class="status text-sm text-base-content/60 text-center min-h-5 mt-3" role="status">${escapeHtml(status)}</p>
    </section>
  `;
}

function savedScreen(note: SavedNote): string {
  const hasUrl = note.url.length > 0;
  return `
    ${brandHeader("Saved note")}
    <section class="rounded-3xl border border-base-200 bg-base-100 p-5 shadow-lg shadow-base-300/20">
      <div class="flex items-center justify-between gap-2">
        <span class="badge badge-primary badge-sm">Saved note</span>
        <span class="text-xs text-base-content/50">${escapeHtml(formatTime(note.savedAt))}</span>
      </div>
      <p class="mt-3 text-2xl font-semibold leading-snug break-words">${escapeHtml(note.noteText)}</p>
      ${
        hasUrl
          ? `<a id="open-link" class="mt-4 flex items-center gap-3 rounded-2xl border border-base-200 bg-base-200/50 p-3 transition hover:bg-base-200"
                 href="${escapeHtml(note.url)}">
               <span class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-content">${ICON_GLOBE}</span>
               <span class="min-w-0 flex-1">
                 <span class="block text-xs text-base-content/55">Bookmark</span>
                 <span class="block truncate text-sm font-medium">${escapeHtml(formatHost(note.url))}</span>
               </span>
               <span class="text-base-content/40">${ICON_ARROW}</span>
             </a>`
          : `<p class="mt-4 rounded-2xl border border-dashed border-base-300 p-3 text-xs text-base-content/50">No bookmark link saved.</p>`
      }
      <button id="edit-note" class="btn btn-primary w-full rounded-2xl mt-4">Edit note</button>
      ${
        notice
          ? `<p id="notify-notice" class="mt-4 rounded-2xl border border-warning/50 bg-warning/10 p-3 text-sm leading-relaxed text-base-content/80" role="alert">${escapeHtml(notice)}</p>`
          : ""
      }
    </section>
    <div class="mt-4 flex gap-2 rounded-2xl bg-base-200/70 p-4 text-xs leading-relaxed text-base-content/65">
      ${ICON_TIP}
      <span>Long-press an empty spot on your home screen, open Widgets, then drag Sticky Widget. Your note also shows on the lock screen.</span>
    </div>
  `;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function updateCounter() {
  const counter = app.querySelector("#note-count");
  if (counter) counter.textContent = `${draft.trim().length}/${MAX_NOTE_LENGTH}`;
}

function hideError() {
  const errorBox = app.querySelector("#note-error");
  if (errorBox) errorBox.textContent = "";
}

async function onSave() {
  const noteResult = validateNote(draft);
  if (!noteResult.ok) {
    showSaveError(noteResult.message);
    return;
  }
  const urlResult = validateUrl(draftUrl);
  if (!urlResult.ok) {
    showSaveError(urlResult.message);
    return;
  }
  saved = saveNote(noteResult.value, urlResult.value);
  draft = "";
  draftUrl = "";
  error = "";
  notice = "";
  const pushed = await pushNoteToWidget(saved.noteText, saved.url);
  status = pushed
    ? ""
    : "Saved in the app. Home-screen widget update needs the Android build.";
  render();
}

function showSaveError(message: string) {
  error = message;
  status = saved ? "Previous saved note is unchanged." : "";
  render();
}

function onEdit() {
  draft = saved?.noteText ?? "";
  draftUrl = saved?.url ?? "";
  error = "";
  status = "";
  saved = null;
  render();
}

// The Android bridge calls this after the notification permission check on Save.
(
  window as unknown as { __stickyNotifyPermission?: (allowed: boolean) => void }
).__stickyNotifyPermission = (allowed: boolean) => {
  notice = allowed
    ? ""
    : "Saved. Notifications are off, so the note cannot show on the lock screen. Allow notifications in the phone Settings to turn it on.";
  if (saved !== null) render();
};

render();
