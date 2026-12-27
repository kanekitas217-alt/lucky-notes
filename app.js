const DB_NAME = "lucky-notes-library";
const DB_VERSION = 2;
const MAX_FOLDERS = 6;
const PLAYER_POSITION_KEY = "lucky-notes-player-position";

const elements = {
  songCount: document.querySelector("#song-count"),
  allCount: document.querySelector("#all-count"),
  folderCount: document.querySelector("#folder-count"),
  folderList: document.querySelector("#folder-list"),
  newFolderButton: document.querySelector("#new-folder-button"),
  songList: document.querySelector("#song-list"),
  emptyState: document.querySelector("#empty-state"),
  noResults: document.querySelector("#no-results"),
  collectionTitle: document.querySelector("#collection-title"),
  collectionSubtitle: document.querySelector("#collection-subtitle"),
  search: document.querySelector("#song-search"),
  songDialog: document.querySelector("#song-dialog"),
  folderDialog: document.querySelector("#folder-dialog"),
  songForm: document.querySelector("#song-form"),
  folderForm: document.querySelector("#folder-form"),
  songTitle: document.querySelector("#song-title"),
  songTitleLabel: document.querySelector("#song-title-label"),
  songFile: document.querySelector("#song-file"),
  fileName: document.querySelector("#file-name"),
  batchNameHint: document.querySelector("#batch-name-hint"),
  songSubmit: document.querySelector("#song-submit"),
  songSubmitLabel: document.querySelector("#song-submit-label"),
  songFolder: document.querySelector("#song-folder"),
  songCover: document.querySelector("#song-cover"),
  songCoverName: document.querySelector("#song-cover-name"),
  songCropEditor: document.querySelector("#song-crop-editor"),
  songCropPreview: document.querySelector("#song-crop-preview"),
  songCropWindow: document.querySelector("#song-crop-window"),
  songCropImage: document.querySelector("#song-crop-image"),
  songCropZoom: document.querySelector("#song-crop-zoom"),
  songCropX: document.querySelector("#song-crop-x"),
  songCropY: document.querySelector("#song-crop-y"),
  newCoverScope: document.querySelector("#new-cover-scope"),
  songError: document.querySelector("#song-error"),
  editDialog: document.querySelector("#edit-dialog"),
  editForm: document.querySelector("#edit-form"),
  editTitle: document.querySelector("#edit-title"),
  editFolder: document.querySelector("#edit-folder"),
  editCover: document.querySelector("#edit-cover"),
  editCoverName: document.querySelector("#edit-cover-name"),
  editCropEditor: document.querySelector("#edit-crop-editor"),
  editCropPreview: document.querySelector("#edit-crop-preview"),
  editCropWindow: document.querySelector("#edit-crop-window"),
  editCropImage: document.querySelector("#edit-crop-image"),
  editCropZoom: document.querySelector("#edit-crop-zoom"),
  editCropX: document.querySelector("#edit-crop-x"),
  editCropY: document.querySelector("#edit-crop-y"),
  coverScope: document.querySelector("#cover-scope"),
  editError: document.querySelector("#edit-error"),
  generateQr: document.querySelector("#generate-qr"),
  qrResult: document.querySelector("#qr-result"),
  qrImage: document.querySelector("#qr-image"),
  qrMessage: document.querySelector("#qr-message"),
  copyQrLink: document.querySelector("#copy-qr-link"),
  recordButton: document.querySelector("#record-button"),
  recordDialog: document.querySelector("#record-dialog"),
  recordForm: document.querySelector("#record-form"),
  recordTitle: document.querySelector("#record-title"),
  recordFolder: document.querySelector("#record-folder"),
  recordStatus: document.querySelector("#record-status"),
  recordPreview: document.querySelector("#record-preview"),
  recordError: document.querySelector("#record-error"),
  startRecording: document.querySelector("#start-recording"),
  stopRecording: document.querySelector("#stop-recording"),
  saveRecording: document.querySelector("#save-recording"),
  folderName: document.querySelector("#folder-name"),
  folderError: document.querySelector("#folder-error"),
  accountButton: document.querySelector("#account-button"),
  cloudIndicator: document.querySelector("#cloud-indicator"),
  cloudLabel: document.querySelector("#cloud-label"),
  persistenceNote: document.querySelector("#persistence-note"),
  accountDialog: document.querySelector("#account-dialog"),
  accountForm: document.querySelector("#account-form"),
  supabaseUrl: document.querySelector("#supabase-url"),
  supabaseKey: document.querySelector("#supabase-key"),
  accountEmail: document.querySelector("#account-email"),
  accountPassword: document.querySelector("#account-password"),
  saveCloudConfig: document.querySelector("#save-cloud-config"),
  signInButton: document.querySelector("#sign-in-button"),
  signUpButton: document.querySelector("#sign-up-button"),
  signOutButton: document.querySelector("#sign-out-button"),
  accountMessage: document.querySelector("#account-message"),
  toast: document.querySelector("#toast"),
  playerDock: document.querySelector("#player-dock"),
  playerCoverFrame: document.querySelector("#player-cover-frame"),
  playerCover: document.querySelector("#player-cover"),
  playerTitle: document.querySelector("#player-title"),
  playerCaption: document.querySelector("#player-caption"),
  playerPlay: document.querySelector("#player-play"),
  playerTime: document.querySelector("#player-time"),
  playerDuration: document.querySelector("#player-duration"),
  playerSeek: document.querySelector("#player-seek"),
  playerDisc: document.querySelector("#player-disc"),
  playerVideo: document.querySelector("#player-video"),
  playerClose: document.querySelector("#player-close")
};

let database;
let songs = [];
let folders = [];
let activeFilter = "all";
let playingId = null;
let currentSongId = null;
let audioPlayer = null;
let activeEditSongId = null;
let activeQrUrl = "";
let recorder = null;
let recordedChunks = [];
let recordedFile = null;
let recordingStream = null;
let recordPreviewUrl = "";
let songCropUrl = "";
let editCropUrl = "";
let defaultCoverBlob = null;
let defaultCoverUrl = "";
let lastCloverBurst = 0;
let playerPosition = JSON.parse(localStorage.getItem(PLAYER_POSITION_KEY) || "null");
let playerDragState = null;
const cropPreviews = new Map();
const coverObjectUrls = new WeakMap();
let toastTimer;
let cloudConfig = JSON.parse(localStorage.getItem("lucky-notes-supabase-config") || "null");
let authSession = JSON.parse(localStorage.getItem("lucky-notes-supabase-session") || "null");

if (!playerPosition || !Number.isFinite(playerPosition.x) || !Number.isFinite(playerPosition.y)) {
  playerPosition = null;
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("songs")) db.createObjectStore("songs", { keyPath: "id" });
      if (!db.objectStoreNames.contains("folders")) db.createObjectStore("folders", { keyPath: "id" });
      if (!db.objectStoreNames.contains("settings")) db.createObjectStore("settings", { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("The music library could not be opened."));
  });
}

function runTransaction(storeName, mode, action) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, mode);
    const store = transaction.objectStore(storeName);
    let result;
    try {
      result = action(store);
    } catch (error) {
      reject(error);
      return;
    }
    transaction.oncomplete = () => resolve(result?.result);
    transaction.onerror = () => reject(transaction.error || new Error("The library could not be updated."));
    transaction.onabort = () => reject(transaction.error || new Error("The library update was cancelled."));
  });
}

function getAll(storeName) {
  return runTransaction(storeName, "readonly", store => store.getAll());
}

function getRecord(storeName, key) {
  return runTransaction(storeName, "readonly", store => store.get(key));
}

function clearBrowserLibrary() {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(["songs", "folders", "settings"], "readwrite");
    transaction.objectStore("songs").clear();
    transaction.objectStore("folders").clear();
    transaction.objectStore("settings").clear();
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error("The browser copy could not be cleared."));
    transaction.onabort = () => reject(transaction.error || new Error("The browser copy could not be cleared."));
  });
}

function putRecord(storeName, record) {
  return runTransaction(storeName, "readwrite", store => store.put(record));
}

function deleteRecord(storeName, key) {
  return runTransaction(storeName, "readwrite", store => store.delete(key));
}

function getSong(id) {
  return runTransaction("songs", "readonly", store => store.get(id));
}

function isCloudConnected() {
  return Boolean(cloudConfig?.url && cloudConfig?.anonKey && authSession?.access_token);
}

function saveAuthSession(session) {
  const normalized = {
    ...session,
    expires_at: session.expires_at || Math.floor(Date.now() / 1000) + (session.expires_in || 3600)
  };
  authSession = normalized;
  localStorage.setItem("lucky-notes-supabase-session", JSON.stringify(normalized));
  updateCloudStatus();
}

function updateCloudStatus(error = false) {
  const connected = isCloudConnected();
  elements.cloudIndicator.classList.toggle("is-cloud", connected);
  elements.cloudIndicator.classList.toggle("has-error", error);
  elements.cloudLabel.textContent = connected
    ? error
      ? "Cloud sync needs attention"
      : `Synced as ${authSession.user?.email || "your account"}`
    : cloudConfig
      ? "Sign in to sync across devices"
      : "Saved in this browser";
  elements.accountButton.textContent = connected ? "Account" : cloudConfig ? "Sign in" : "Set up cloud sync";
  elements.persistenceNote.textContent = connected
    ? "Your songs sync securely across your devices"
    : "Saved only in this browser until cloud sync is connected";
}

function accountMessage(message, isError = false) {
  elements.accountMessage.textContent = message;
  elements.accountMessage.classList.toggle("is-error", isError);
}

function responseError(payload, status) {
  const message = payload?.msg || payload?.message || payload?.error_description || payload?.error;
  return new Error(message || `Cloud request failed (${status}).`);
}

async function parseResponse(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function apiHeaders(extra = {}, authenticated = true) {
  if (!cloudConfig) throw new Error("Add your Supabase project settings first.");
  const headers = { apikey: cloudConfig.anonKey, ...extra };
  if (authenticated) {
    if (!authSession?.access_token) throw new Error("Sign in to your cloud library first.");
    headers.Authorization = `Bearer ${authSession.access_token}`;
  }
  return headers;
}

async function requestSupabase(path, options = {}, authenticated = true, allowRefresh = true) {
  const response = await fetch(`${cloudConfig.url}${path}`, {
    ...options,
    headers: apiHeaders(options.headers || {}, authenticated)
  });
  if (response.status === 401 && authenticated && allowRefresh && authSession?.refresh_token) {
    await refreshAuthSession();
    return requestSupabase(path, options, authenticated, false);
  }
  const payload = await parseResponse(response);
  if (!response.ok) throw responseError(payload, response.status);
  return payload;
}

async function refreshAuthSession() {
  if (!authSession?.refresh_token) throw new Error("Your cloud session expired. Sign in again.");
  const response = await fetch(`${cloudConfig.url}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: apiHeaders({ "Content-Type": "application/json" }, false),
    body: JSON.stringify({ refresh_token: authSession.refresh_token })
  });
  const payload = await parseResponse(response);
  if (!response.ok) {
    authSession = null;
    localStorage.removeItem("lucky-notes-supabase-session");
    updateCloudStatus(true);
    throw responseError(payload, response.status);
  }
  saveAuthSession(payload);
}

async function ensureFreshSession() {
  if (isCloudConnected() && authSession.expires_at < Math.floor(Date.now() / 1000) + 60) {
    await refreshAuthSession();
  }
}

async function authRequest(endpoint, credentials) {
  const response = await fetch(`${cloudConfig.url}/auth/v1/${endpoint}`, {
    method: "POST",
    headers: apiHeaders({ "Content-Type": "application/json" }, false),
    body: JSON.stringify(credentials)
  });
  const payload = await parseResponse(response);
  if (!response.ok) throw responseError(payload, response.status);
  return payload;
}

function encodedStoragePath(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}

async function uploadCloudAudio(file, path) {
  await requestSupabase(`/storage/v1/object/lucky-notes/${encodedStoragePath(path)}`, {
    method: "POST",
    headers: {
      "Content-Type": file.type || "application/octet-stream",
      "x-upsert": "false"
    },
    body: file
  });
}

async function deleteCloudAudio(path) {
  await requestSupabase("/storage/v1/object/lucky-notes", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ prefixes: [path] })
  });
}

async function createCloudSignedUrl(path, expiresIn = 3600) {
  const signed = await requestSupabase(`/storage/v1/object/sign/lucky-notes/${encodedStoragePath(path)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn })
  });
  return signed.signedURL.startsWith("http")
    ? signed.signedURL
    : `${cloudConfig.url}/storage/v1${signed.signedURL.startsWith("/") ? signed.signedURL : `/${signed.signedURL}`}`;
}

async function readCloudSettings() {
  const userId = authSession.user.id;
  const rows = await requestSupabase(`/rest/v1/user_settings?user_id=eq.${encodeURIComponent(userId)}&select=default_cover_path`);
  const path = rows[0]?.default_cover_path;
  defaultCoverUrl = path ? await createCloudSignedUrl(path) : "";
  defaultCoverBlob = null;
}

async function saveCloudDefaultCover(file) {
  const userId = authSession.user.id;
  const oldRows = await requestSupabase(`/rest/v1/user_settings?user_id=eq.${encodeURIComponent(userId)}&select=default_cover_path`);
  const oldPath = oldRows[0]?.default_cover_path;
  const newPath = `${userId}/covers/default-${crypto.randomUUID()}`;
  await uploadCloudAudio(file, newPath);
  try {
    await requestSupabase("/rest/v1/user_settings", {
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ user_id: userId, default_cover_path: newPath })
    });
    await requestSupabase("/rest/v1/songs?user_id=eq." + encodeURIComponent(userId), {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ cover_path: null })
    });
  } catch (error) {
    await deleteCloudAudio(newPath);
    throw error;
  }
  if (oldPath) await deleteCloudAudio(oldPath);
  defaultCoverUrl = await createCloudSignedUrl(newPath);
  defaultCoverBlob = null;
}

async function setCloudSongCover(song, file) {
  const newPath = `${authSession.user.id}/covers/${song.id}-${crypto.randomUUID()}`;
  await uploadCloudAudio(file, newPath);
  try {
    await requestSupabase(`/rest/v1/songs?id=eq.${encodeURIComponent(song.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ cover_path: newPath })
    });
  } catch (error) {
    await deleteCloudAudio(newPath);
    throw error;
  }
  if (song.cover_path) await deleteCloudAudio(song.cover_path);
  song.cover_path = newPath;
  song.coverUrl = await createCloudSignedUrl(newPath);
}

async function migrateBrowserLibrary() {
  const [localSongs, localFolders, localSettings, remoteSongs, remoteFolders] = await Promise.all([
    getAll("songs"),
    getAll("folders"),
    getRecord("settings", "default-cover"),
    requestSupabase("/rest/v1/songs?select=id"),
    requestSupabase("/rest/v1/folders?select=id")
  ]);
  const existingFolderIds = new Set(remoteFolders.map(folder => folder.id));
  const existingSongIds = new Set(remoteSongs.map(song => song.id));
  const userId = authSession.user.id;
  if (localSettings?.blob) {
    await saveCloudDefaultCover(localSettings.blob);
  }
  for (const folder of localFolders) {
    if (existingFolderIds.has(folder.id)) continue;
    await requestSupabase("/rest/v1/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ id: folder.id, user_id: userId, name: folder.name, created_at: new Date(folder.createdAt).toISOString() })
    });
    existingFolderIds.add(folder.id);
  }
  for (const song of localSongs) {
    if (existingSongIds.has(song.id)) continue;
    const storagePath = `${userId}/${song.id}`;
    await uploadCloudAudio(song.file, storagePath);
    const coverPath = song.coverBlob ? `${userId}/covers/${song.id}` : null;
    if (song.coverBlob) await uploadCloudAudio(song.coverBlob, coverPath);
    try {
      await requestSupabase("/rest/v1/songs", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({
          id: song.id,
          user_id: userId,
          title: song.title,
          folder_id: existingFolderIds.has(song.folderId) ? song.folderId : null,
          storage_path: storagePath,
          file_size: song.file.size,
          content_type: song.file.type || "application/octet-stream",
          cover_path: coverPath,
          created_at: new Date(song.createdAt).toISOString()
        })
      });
    } catch (error) {
      await deleteCloudAudio(storagePath);
      if (coverPath) await deleteCloudAudio(coverPath);
      throw error;
    }
    existingSongIds.add(song.id);
  }
  return localSongs.length > 0 || localFolders.length > 0 || Boolean(localSettings?.blob);
}

async function refreshLibrary() {
  if (isCloudConnected()) {
    await ensureFreshSession();
    const [remoteSongs, remoteFolders] = await Promise.all([
      requestSupabase("/rest/v1/songs?select=id,title,folder_id,storage_path,file_size,content_type,cover_path,created_at&order=created_at.desc"),
      requestSupabase("/rest/v1/folders?select=id,name,created_at&order=created_at.asc")
    ]);
    songs = await Promise.all(remoteSongs.map(async song => ({
      ...song,
      folderId: song.folder_id || "",
      storagePath: song.storage_path,
      file: { size: song.file_size || 0 },
      coverUrl: song.cover_path ? await createCloudSignedUrl(song.cover_path) : "",
      createdAt: Date.parse(song.created_at),
      cloud: true
    })));
    folders = remoteFolders.map(folder => ({ ...folder, createdAt: Date.parse(folder.created_at) }));
    await readCloudSettings();
  } else {
    [songs, folders] = await Promise.all([getAll("songs"), getAll("folders")]);
    const setting = await getRecord("settings", "default-cover");
    defaultCoverBlob = setting?.blob || null;
    defaultCoverUrl = "";
  }
  songs.sort((a, b) => b.createdAt - a.createdAt);
  folders.sort((a, b) => a.createdAt - b.createdAt);
  renderLibrary();
}

function makeFolderButton(folder, index) {
  const item = document.createElement("div");
  item.className = `folder-item${activeFilter === folder.id ? " is-active" : ""}`;

  const button = document.createElement("button");
  button.className = "folder-select";
  button.dataset.folderFilter = folder.id;
  button.type = "button";
  const icon = document.createElement("span");
  icon.className = `folder-icon folder-color-${index % 4}`;
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = ["♫", "✧", "♪", "❀"][index % 4];
  const name = document.createElement("span");
  name.className = "folder-name";
  name.textContent = folder.name;
  const count = document.createElement("span");
  count.className = "folder-song-count";
  count.textContent = String(songs.filter(song => song.folderId === folder.id).length);
  const remove = document.createElement("button");
  remove.className = "folder-delete";
  remove.type = "button";
  remove.setAttribute("aria-label", `Delete ${folder.name} folder`);
  remove.dataset.deleteFolder = folder.id;
  remove.textContent = "×";

  button.append(icon, name, count);
  item.append(button, remove);
  return item;
}

function renderFolders() {
  elements.folderList.replaceChildren(...folders.map(makeFolderButton));
  document.querySelector('[data-folder-filter="all"]').classList.toggle("is-active", activeFilter === "all");
  elements.folderCount.textContent = `${folders.length} / ${MAX_FOLDERS}`;
  elements.newFolderButton.disabled = folders.length >= MAX_FOLDERS;
  elements.newFolderButton.title = folders.length >= MAX_FOLDERS ? `You have reached the ${MAX_FOLDERS}-folder limit` : "";
  const previousValue = elements.songFolder.value;
  elements.songFolder.replaceChildren(new Option("No folder", ""));
  folders.forEach(folder => elements.songFolder.add(new Option(folder.name, folder.id)));
  if (folders.some(folder => folder.id === previousValue)) elements.songFolder.value = previousValue;
}

function folderTitle() {
  if (activeFilter === "all") return "All songs";
  return folders.find(folder => folder.id === activeFilter)?.name || "All songs";
}

function renderLibrary() {
  renderFolders();
  const filteredSongs = songs.filter(song => activeFilter === "all" || song.folderId === activeFilter);
  const searchText = elements.search.value.trim().toLocaleLowerCase();
  const visibleSongs = filteredSongs.filter(song => song.title.toLocaleLowerCase().includes(searchText));
  elements.songCount.textContent = `${songs.length} ${songs.length === 1 ? "song" : "songs"}`;
  elements.allCount.textContent = String(songs.length);
  elements.collectionTitle.textContent = folderTitle();
  elements.collectionSubtitle.textContent = activeFilter === "all" ? "A home for every melody" : "A little collection of songs";

  elements.songList.replaceChildren(...visibleSongs.map(createSongRow));
  const isEmpty = filteredSongs.length === 0;
  elements.emptyState.classList.toggle("is-visible", isEmpty);
  elements.noResults.hidden = isEmpty || visibleSongs.length > 0;
  elements.songList.hidden = isEmpty || visibleSongs.length === 0;
  if (playingId) updatePlayerDetails(songs.find(song => song.id === playingId));
}

function coverUrlFor(song) {
  if (song?.coverUrl) return song.coverUrl;
  const blob = song?.coverBlob || defaultCoverBlob;
  if (!blob) return defaultCoverUrl;
  if (!coverObjectUrls.has(blob)) coverObjectUrls.set(blob, URL.createObjectURL(blob));
  return coverObjectUrls.get(blob);
}

function createSongRow(song) {
  const row = document.createElement("article");
  row.className = "song-row";
  const art = document.createElement("div");
  art.className = "song-art";
  art.setAttribute("aria-hidden", "true");
  const coverUrl = coverUrlFor(song);
  if (coverUrl) {
    art.classList.add("has-cover");
    const image = document.createElement("img");
    image.src = coverUrl;
    image.alt = "";
    art.append(image);
  } else {
    art.textContent = song.content_type?.startsWith("video/") || song.file.type?.startsWith("video/")
      ? "▶"
      : "♫";
  }
  const meta = document.createElement("div");
  meta.className = "song-meta";
  const title = document.createElement("span");
  title.className = "song-title";
  title.textContent = song.title;
  const detail = document.createElement("span");
  detail.className = "song-detail";
  detail.textContent = `${formatFileSize(song.file.size)} · ${formatDate(song.createdAt)}`;
  meta.append(title, detail);

  const folder = folders.find(item => item.id === song.folderId);
  const tag = document.createElement("span");
  tag.className = "song-folder-tag";
  tag.textContent = folder?.name || "No folder";
  tag.title = tag.textContent;

  const play = document.createElement("button");
  play.className = `play-heart${playingId === song.id ? " is-playing" : ""}`;
  play.type = "button";
  play.dataset.playSong = song.id;
  play.setAttribute("aria-label", `${playingId === song.id ? "Pause" : "Play"} ${song.title}`);
  play.setAttribute("aria-pressed", String(playingId === song.id));
  play.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="heartGradient" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffb3df"/><stop offset=".5" stop-color="#ff66b3"/><stop offset="1" stop-color="#c254dc"/></linearGradient></defs><path class="heart-fill" d="M16 27S3.5 19.3 3.5 10.8A6.3 6.3 0 0 1 16 9a6.3 6.3 0 0 1 12.5 1.8C28.5 19.3 16 27 16 27Z"/><path class="heart-shine" d="M7.2 11.4c.4-2 1.7-3 3.5-3.2"/></svg><span class="play-icon"></span>`;

  const menuWrap = document.createElement("div");
  menuWrap.className = "song-menu-wrap";
  const menuButton = document.createElement("button");
  menuButton.className = "song-menu-button";
  menuButton.type = "button";
  menuButton.dataset.songMenu = song.id;
  menuButton.setAttribute("aria-label", `More options for ${song.title}`);
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.textContent = "⋮";
  const menu = document.createElement("div");
  menu.className = "song-menu";
  menu.hidden = true;
  menu.innerHTML = `<button type="button" data-edit-song="${song.id}">Edit song &amp; cover</button><button type="button" data-remove-song="${song.id}">Remove song</button>`;
  menuWrap.append(menuButton, menu);
  row.append(art, meta, tag, play, menuWrap);
  return row;
}

function formatFileSize(bytes) {
  if (!bytes) return "Audio file";
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size >= 10 || unit === 0 ? Math.round(size) : size.toFixed(1)} ${units[unit]}`;
}

function formatDate(timestamp) {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(timestamp);
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainder}`;
}

function isSupportedMedia(file) {
  return file.type.startsWith("audio/")
    || file.type === "video/mp4"
    || /\.(mp3|mp4|m4a|wav|ogg|oga|webm|aac|flac)$/i.test(file.name);
}

function cropElements(scope) {
  return scope === "song"
    ? {
      editor: elements.songCropEditor,
      window: elements.songCropWindow,
      image: elements.songCropImage,
      zoom: elements.songCropZoom,
      x: elements.songCropX,
      y: elements.songCropY
    }
    : {
      editor: elements.editCropEditor,
      window: elements.editCropWindow,
      image: elements.editCropImage,
      zoom: elements.editCropZoom,
      x: elements.editCropX,
      y: elements.editCropY
    };
}

function clearCropPreview(scope) {
  const state = cropPreviews.get(scope);
  if (state?.url) URL.revokeObjectURL(state.url);
  cropPreviews.delete(scope);
  cropElements(scope).editor.hidden = true;
}

function updateCropPreview(scope) {
  const state = cropPreviews.get(scope);
  if (!state) return;
  const crop = cropElements(scope);
  const zoom = Number(crop.zoom.value);
  const side = Math.min(state.width, state.height) / zoom;
  const left = (state.width - side) * Number(crop.x.value) / 100;
  const top = (state.height - side) * Number(crop.y.value) / 100;
  crop.window.setAttribute("viewBox", `${left} ${top} ${side} ${side}`);
}

async function setCropPreview(scope, file) {
  clearCropPreview(scope);
  const crop = cropElements(scope);
  const bitmap = await createImageBitmap(file);
  const url = URL.createObjectURL(file);
  cropPreviews.set(scope, { width: bitmap.width, height: bitmap.height, url });
  bitmap.close();
  crop.image.setAttribute("href", url);
  crop.image.setAttribute("width", String(cropPreviews.get(scope).width));
  crop.image.setAttribute("height", String(cropPreviews.get(scope).height));
  crop.zoom.value = "1";
  crop.x.value = "50";
  crop.y.value = "50";
  crop.editor.hidden = false;
  updateCropPreview(scope);
}

async function cropCoverFile(file, scope) {
  const bitmap = await createImageBitmap(file);
  const controls = cropElements(scope);
  const zoom = Number(controls.zoom.value);
  const side = Math.min(bitmap.width, bitmap.height) / zoom;
  const left = (bitmap.width - side) * Number(controls.x.value) / 100;
  const top = (bitmap.height - side) * Number(controls.y.value) / 100;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("This browser cannot crop the cover photo.");
  }
  context.drawImage(bitmap, left, top, side, side, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(result => result ? resolve(result) : reject(new Error("The cover photo could not be cropped.")), "image/jpeg", .92);
  });
  return new File([blob], "song-cover.jpg", { type: "image/jpeg" });
}

function updatePlayerDetails(song = songs.find(item => item.id === currentSongId)) {
  if (!song) {
    elements.playerDock.hidden = true;
    return;
  }
  elements.playerDock.hidden = false;
  applySavedPlayerPosition();
  elements.playerTitle.textContent = song.title;
  elements.playerCaption.textContent = song.content_type?.startsWith("video/") || song.file?.type?.startsWith("video/")
    ? "MP4 video"
    : "Now in your song garden";
  const isVideo = (song.content_type || song.file?.type || "").startsWith("video/");
  elements.playerDock.classList.toggle("is-video", isVideo);
  elements.playerDock.classList.toggle("is-playing", Boolean(audioPlayer && !audioPlayer.paused));
  elements.playerVideo.hidden = !isVideo;
  const coverUrl = coverUrlFor(song);
  elements.playerCover.hidden = !coverUrl || isVideo;
  elements.playerCoverFrame.hidden = !coverUrl || isVideo;
  if (coverUrl) elements.playerCover.src = coverUrl;
  elements.playerPlay.classList.toggle("is-playing", Boolean(audioPlayer && !audioPlayer.paused));
  elements.playerPlay.setAttribute("aria-label", audioPlayer && !audioPlayer.paused ? "Pause song" : "Play song");
}

function setPlayerPosition(x, y) {
  const dock = elements.playerDock;
  const margin = 8;
  const maxX = Math.max(margin, window.innerWidth - dock.offsetWidth - margin);
  const pendant = dock.querySelector(".player-clover");
  const pendantOverhang = Math.max(0, pendant.getBoundingClientRect().bottom - dock.getBoundingClientRect().bottom);
  const maxY = Math.max(margin, window.innerHeight - dock.offsetHeight - margin - pendantOverhang);
  const left = Math.min(Math.max(margin, x), maxX);
  const top = Math.min(Math.max(margin, y), maxY);
  dock.style.left = `${left}px`;
  dock.style.top = `${top}px`;
  dock.style.right = "auto";
  dock.style.bottom = "auto";
  dock.style.transform = "none";
  playerPosition = { x: left, y: top };
}

function applySavedPlayerPosition() {
  if (!playerPosition) return;
  setPlayerPosition(playerPosition.x, playerPosition.y);
}

function savePlayerPosition() {
  try {
    localStorage.setItem(PLAYER_POSITION_KEY, JSON.stringify(playerPosition));
  } catch (error) {
    showToast(`The player moved, but its position could not be saved: ${error.message}`);
  }
}

function stopPlayerDrag(event) {
  if (!playerDragState || playerDragState.pointerId !== event.pointerId) return;
  if (elements.playerDock.hasPointerCapture(event.pointerId)) {
    elements.playerDock.releasePointerCapture(event.pointerId);
  }
  if (playerDragState.moved) savePlayerPosition();
  playerDragState = null;
  elements.playerDock.classList.remove("is-dragging");
}

function updatePlayerProgress() {
  if (!audioPlayer) return;
  const duration = Number.isFinite(audioPlayer.duration) ? audioPlayer.duration : 0;
  elements.playerSeek.max = String(duration || 100);
  elements.playerSeek.value = String(duration ? audioPlayer.currentTime : 0);
  elements.playerTime.textContent = formatTime(audioPlayer.currentTime);
  elements.playerDuration.textContent = formatTime(duration);
}

function scatterClovers() {
  const now = performance.now();
  if (now - lastCloverBurst < 110) return;
  lastCloverBurst = now;
  const layer = elements.playerDisc.querySelector(".clover-particles");
  const path = "M12 13C8 11 5 9 5 6c0-3 3-4 5-1 2-3 5-2 5 1 0 3-2 5-3 7Zm0 0c2-4 4-7 7-7 3 0 4 3 1 5 3 2 2 5-1 5-3 0-5-2-7-3Zm0 0c4 2 7 4 7 7 0 3-3 4-5 1-2 3-5 2-5-1 0-3 2-5 3-7Zm0 0c-2 4-4 7-7 7-3 0-4-3-1-5-3-2-2-5 1-5 3 0 5 2 7 3Z";
  for (let index = 0; index < 4; index += 1) {
    const angle = (Math.PI / 2) * index - Math.PI / 4;
    const particle = document.createElement("span");
    particle.className = "clover-spark";
    particle.style.setProperty("--dx", `${Math.cos(angle) * 34}px`);
    particle.style.setProperty("--dy", `${Math.sin(angle) * 34}px`);
    particle.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/><path d="M12 13c0 4-1 6-3 8" fill="none" stroke="#e8ffdc" stroke-width="1" stroke-linecap="round"/></svg>`;
    layer.append(particle);
    setTimeout(() => particle.remove(), 820);
  }
}

function showToast(message) {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("is-visible");
  toastTimer = setTimeout(() => elements.toast.classList.remove("is-visible"), 2800);
}

function openSongDialog() {
  elements.songError.hidden = true;
  elements.songForm.reset();
  elements.fileName.textContent = "Choose audio or MP4 files";
  updateSongSelection();
  elements.songCoverName.textContent = "Use your garden cover";
  elements.newCoverScope.value = "song";
  clearCropPreview("song");
  elements.songDialog.showModal();
  elements.songTitle.focus();
}

function updateSongSelection() {
  const files = [...elements.songFile.files];
  const count = files.length;
  const isBatch = count > 1;
  elements.fileName.textContent = count
    ? `${count} file${count === 1 ? "" : "s"} selected`
    : "Choose audio or MP4 files";
  elements.songTitleLabel.textContent = isBatch ? "Song name (set automatically)" : "Song name";
  elements.songTitle.required = count <= 1;
  elements.songTitle.disabled = isBatch;
  elements.batchNameHint.hidden = !isBatch;
  elements.songSubmitLabel.textContent = isBatch
    ? `Add ${count} songs to my garden`
    : "Save to my garden";
}

function openEditDialog(song) {
  activeEditSongId = song.id;
  elements.editTitle.value = song.title;
  elements.editFolder.replaceChildren(new Option("No folder", ""));
  folders.forEach(folder => elements.editFolder.add(new Option(folder.name, folder.id)));
  elements.editFolder.value = song.folderId || "";
  elements.editCover.value = "";
  elements.editCoverName.textContent = "Choose a photo";
  clearCropPreview("edit");
  elements.coverScope.value = "song";
  elements.editError.hidden = true;
  elements.qrResult.hidden = true;
  elements.qrImage.replaceChildren();
  activeQrUrl = "";
  elements.generateQr.title = song.cloud ? "" : "Sign in to cloud sync before creating a QR that works on other devices.";
  elements.editDialog.showModal();
}

function openFolderDialog() {
  if (folders.length >= MAX_FOLDERS) {
    showToast(`Your garden already has all ${MAX_FOLDERS} folders.`);
    return;
  }
  elements.folderError.hidden = true;
  elements.folderForm.reset();
  elements.folderDialog.showModal();
  elements.folderName.focus();
}

function openAccountDialog() {
  elements.supabaseUrl.value = cloudConfig?.url || "";
  elements.supabaseKey.value = cloudConfig?.anonKey || "";
  elements.accountEmail.value = authSession?.user?.email || "";
  elements.accountPassword.value = "";
  const connected = isCloudConnected();
  elements.supabaseUrl.disabled = connected;
  elements.supabaseKey.disabled = connected;
  elements.saveCloudConfig.disabled = connected;
  elements.signOutButton.hidden = !connected;
  accountMessage(connected
    ? "Your cloud library is connected on this device."
    : cloudConfig
      ? "Sign in with the same account on each device to sync your library."
      : "Connect your Supabase project, then create or sign in to your account.");
  elements.accountDialog.showModal();
}

function saveCloudConfiguration() {
  const projectUrl = elements.supabaseUrl.value.trim().replace(/\/+$/, "");
  const anonKey = elements.supabaseKey.value.trim();
  let parsedUrl;
  try {
    parsedUrl = new URL(projectUrl);
  } catch {
    throw new Error("Enter a valid Supabase project URL.");
  }
  if (parsedUrl.protocol !== "https:" && !(parsedUrl.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsedUrl.hostname))) {
    throw new Error("Use an HTTPS Supabase URL.");
  }
  if (!anonKey) throw new Error("Enter the project's publishable (anon) key.");
  if (isCloudConnected() && (cloudConfig.url !== projectUrl || cloudConfig.anonKey !== anonKey)) {
    throw new Error("Sign out before changing the connected project.");
  }
  cloudConfig = { url: projectUrl, anonKey };
  localStorage.setItem("lucky-notes-supabase-config", JSON.stringify(cloudConfig));
  updateCloudStatus();
  accountMessage("Project settings saved. Create an account or sign in to start syncing.");
}

async function completeCloudSignIn(session) {
  saveAuthSession(session);
  const imported = await migrateBrowserLibrary();
  if (imported) await clearBrowserLibrary();
  await refreshLibrary();
  updateCloudStatus();
  elements.accountDialog.close();
  showToast(imported ? "Your library is now syncing across devices." : "Your cloud library is ready.");
}

async function signInToCloud() {
  if (!cloudConfig) throw new Error("Save your Supabase project settings first.");
  const email = elements.accountEmail.value.trim();
  const password = elements.accountPassword.value;
  if (!email || !password) throw new Error("Enter your email and password.");
  const session = await authRequest("token?grant_type=password", { email, password });
  if (!session.access_token) throw new Error("Supabase did not return a session. Check your email verification settings.");
  await completeCloudSignIn(session);
}

async function createCloudAccount() {
  if (!cloudConfig) throw new Error("Save your Supabase project settings first.");
  const email = elements.accountEmail.value.trim();
  const password = elements.accountPassword.value;
  if (!email || !password) throw new Error("Enter your email and choose a password.");
  if (password.length < 8) throw new Error("Use a password with at least 8 characters.");
  const session = await authRequest("signup", { email, password });
  if (!session.access_token) {
    accountMessage("Check your email to confirm your new account, then return here to sign in.");
    return;
  }
  await completeCloudSignIn(session);
}

async function signOutOfCloud() {
  try {
    await requestSupabase("/auth/v1/logout", { method: "POST" });
  } catch (error) {
    accountMessage(`Signed out here, but cloud sign-out could not be confirmed: ${error.message}`, true);
  }
  if (audioPlayer) {
    audioPlayer.pause();
    if (audioPlayer.dataset.localUrl) URL.revokeObjectURL(audioPlayer.dataset.localUrl);
    if (audioPlayer === elements.playerVideo) audioPlayer.removeAttribute("src");
    audioPlayer = null;
    playingId = null;
    currentSongId = null;
  }
  authSession = null;
  localStorage.removeItem("lucky-notes-supabase-session");
  updateCloudStatus();
  await refreshLibrary();
  elements.signOutButton.hidden = true;
  elements.supabaseUrl.disabled = false;
  elements.supabaseKey.disabled = false;
  elements.saveCloudConfig.disabled = false;
  accountMessage("Signed out. Cloud songs remain in your Supabase account; this browser-only library is separate.");
}

async function playSong(id) {
  if (currentSongId === id && audioPlayer) {
    if (audioPlayer.paused) {
      try {
        await audioPlayer.play();
      } catch (error) {
        playingId = null;
        renderLibrary();
        throw error;
      }
    } else {
      audioPlayer.pause();
      playingId = null;
    }
    renderLibrary();
    updatePlayerDetails(songs.find(song => song.id === currentSongId));
    return;
  }

  const song = isCloudConnected()
    ? songs.find(item => item.id === id)
    : await getSong(id);
  if (!song) throw new Error("This song is no longer in your library.");
  if (audioPlayer) {
    audioPlayer.pause();
    if (audioPlayer.dataset.localUrl) URL.revokeObjectURL(audioPlayer.dataset.localUrl);
  }
  let audioUrl;
  if (song.cloud) {
    audioUrl = await createCloudSignedUrl(song.storagePath);
  } else {
    audioUrl = URL.createObjectURL(song.file);
  }
  const isVideo = (song.content_type || song.file.type || "").startsWith("video/");
  audioPlayer = isVideo ? elements.playerVideo : new Audio();
  audioPlayer.dataset.localUrl = song.cloud ? "" : audioUrl;
  audioPlayer.src = audioUrl;
  if (isVideo) {
    audioPlayer.load();
  }
  currentSongId = id;
  playingId = id;
  audioPlayer.addEventListener("ended", () => {
    playingId = null;
    currentSongId = null;
    if (audioPlayer?.dataset.localUrl) URL.revokeObjectURL(audioPlayer.dataset.localUrl);
    audioPlayer = null;
    renderLibrary();
    updatePlayerDetails(null);
  });
  audioPlayer.addEventListener("error", () => {
    playingId = null;
    currentSongId = null;
    renderLibrary();
    updatePlayerDetails(null);
    showToast("This audio file could not be played.");
  }, { once: true });
  audioPlayer.addEventListener("timeupdate", updatePlayerProgress);
  audioPlayer.addEventListener("loadedmetadata", updatePlayerProgress, { once: true });
  audioPlayer.addEventListener("pause", () => {
    if (currentSongId === id) {
      playingId = null;
      updatePlayerDetails(song);
      renderLibrary();
    }
  });
  try {
    await audioPlayer.play();
  } catch (error) {
    playingId = null;
    currentSongId = null;
    if (audioPlayer.dataset.localUrl) URL.revokeObjectURL(audioPlayer.dataset.localUrl);
    if (isVideo) audioPlayer.removeAttribute("src");
    audioPlayer = null;
    renderLibrary();
    updatePlayerDetails(null);
    throw error;
  }
  renderLibrary();
  updatePlayerDetails(song);
}

async function deleteSong(id) {
  const song = songs.find(item => item.id === id);
  if (!song || !window.confirm(`Remove "${song.title}" from your song garden?`)) return;
  if (currentSongId === id && audioPlayer) {
    audioPlayer.pause();
    if (audioPlayer.dataset.localUrl) URL.revokeObjectURL(audioPlayer.dataset.localUrl);
    if (audioPlayer === elements.playerVideo) audioPlayer.removeAttribute("src");
    audioPlayer = null;
    playingId = null;
    currentSongId = null;
    updatePlayerDetails(null);
  }
  if (song.cloud) {
    await requestSupabase(`/rest/v1/songs?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
    await deleteCloudAudio(song.storagePath);
    if (song.cover_path) await deleteCloudAudio(song.cover_path);
  } else {
    await deleteRecord("songs", id);
  }
  await refreshLibrary();
  showToast("Song removed from your garden.");
}

async function deleteFolder(id) {
  const folder = folders.find(item => item.id === id);
  if (!folder || !window.confirm(`Delete "${folder.name}"? Songs in it will stay in All songs.`)) return;
  if (isCloudConnected()) {
    await requestSupabase(`/rest/v1/folders?id=eq.${encodeURIComponent(id)}`, { method: "DELETE" });
    if (activeFilter === id) activeFilter = "all";
    await refreshLibrary();
    showToast("Folder deleted. Your songs are still safe.");
    return;
  }
  const transaction = database.transaction(["songs", "folders"], "readwrite");
  const songStore = transaction.objectStore("songs");
  songs.filter(song => song.folderId === id).forEach(song => {
    song.folderId = "";
    songStore.put(song);
  });
  transaction.objectStore("folders").delete(id);
  await new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error("The folder could not be deleted."));
    transaction.onabort = () => reject(transaction.error || new Error("The folder deletion was cancelled."));
  });
  if (activeFilter === id) activeFilter = "all";
  await refreshLibrary();
  showToast("Folder deleted. Your songs are still safe.");
}

async function saveSong(song, coverFile = null, coverScope = "song") {
  if (isCloudConnected()) {
    const storagePath = `${authSession.user.id}/${song.id}`;
    let coverPath = null;
    if (coverFile && coverScope === "all") {
      await saveCloudDefaultCover(coverFile);
    } else if (coverFile) {
      coverPath = `${authSession.user.id}/covers/${song.id}-${crypto.randomUUID()}`;
      await uploadCloudAudio(coverFile, coverPath);
    }
    await uploadCloudAudio(song.file, storagePath);
    try {
      await requestSupabase("/rest/v1/songs", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({
          id: song.id,
          user_id: authSession.user.id,
          title: song.title,
          folder_id: song.folderId || null,
          storage_path: storagePath,
          file_size: song.file.size,
          content_type: song.file.type || "application/octet-stream",
          cover_path: coverPath,
          created_at: new Date(song.createdAt).toISOString()
        })
      });
    } catch (error) {
      await deleteCloudAudio(storagePath);
      if (coverPath) await deleteCloudAudio(coverPath);
      throw error;
    }
    song.cloud = true;
    song.storagePath = storagePath;
    song.cover_path = coverPath;
  } else {
    if (coverFile && coverScope === "all") {
      await putRecord("settings", { key: "default-cover", blob: coverFile });
      defaultCoverBlob = coverFile;
      defaultCoverUrl = "";
      const localSongs = await getAll("songs");
      await Promise.all(localSongs.map(item => {
        item.coverBlob = null;
        return putRecord("songs", item);
      }));
    } else if (coverFile) {
      song.coverBlob = coverFile;
    }
    await putRecord("songs", song);
  }
}

async function saveEditedSong(event) {
  event.preventDefault();
  const song = songs.find(item => item.id === activeEditSongId);
  if (!song) return;
  const originalCover = elements.editCover.files?.[0] || null;
  const coverScope = elements.coverScope.value;
  try {
    if (!elements.editTitle.value.trim()) throw new Error("Enter a song name.");
    if (originalCover && !originalCover.type.startsWith("image/")) throw new Error("Choose an image for the song cover.");
    const coverFile = originalCover ? await cropCoverFile(originalCover, "edit") : null;
    if (song.cloud) {
      const updates = {
        title: elements.editTitle.value.trim(),
        folder_id: elements.editFolder.value || null
      };
      if (coverFile && coverScope === "all") {
        await saveCloudDefaultCover(coverFile);
        updates.cover_path = null;
      } else if (coverFile) {
        await setCloudSongCover(song, coverFile);
        updates.cover_path = song.cover_path;
      }
      await requestSupabase(`/rest/v1/songs?id=eq.${encodeURIComponent(song.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify(updates)
      });
    } else {
      const updated = await getSong(song.id);
      updated.title = elements.editTitle.value.trim();
      updated.folderId = elements.editFolder.value;
      if (coverFile && coverScope === "all") {
        await putRecord("settings", { key: "default-cover", blob: coverFile });
        defaultCoverBlob = coverFile;
        defaultCoverUrl = "";
        const localSongs = await getAll("songs");
        await Promise.all(localSongs.map(item => {
          item.coverBlob = null;
          return putRecord("songs", item);
        }));
        updated.coverBlob = null;
      } else if (coverFile) {
        updated.coverBlob = coverFile;
      }
      await putRecord("songs", updated);
    }
    elements.editDialog.close();
    await refreshLibrary();
    showToast("Song details saved.");
  } catch (error) {
    elements.editError.textContent = `The song could not be updated: ${error.message}`;
    elements.editError.hidden = false;
  }
}

function qrMultiply(x, y) {
  let result = 0;
  for (let i = 0; i < 8; i += 1) {
    if (y & 1) result ^= x;
    const carry = x & 0x80;
    x = (x << 1) & 0xff;
    if (carry) x ^= 0x1d;
    y >>>= 1;
  }
  return result;
}

function qrDivisor(degree) {
  const result = Array(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i += 1) {
    for (let j = 0; j < degree; j += 1) {
      result[j] = qrMultiply(result[j], root);
      if (j + 1 < degree) result[j] ^= result[j + 1];
    }
    root = qrMultiply(root, 2);
  }
  return result;
}

function qrRemainder(data, divisor) {
  const result = Array(divisor.length).fill(0);
  for (const byte of data) {
    const factor = byte ^ result.shift();
    result.push(0);
    divisor.forEach((coefficient, index) => {
      result[index] ^= qrMultiply(coefficient, factor);
    });
  }
  return result;
}

function qrCodewords(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const dataLength = 523;
  if (bytes.length > dataLength - 3) throw new Error("This song link is too long for a QR code.");
  const bits = [];
  const append = (value, length) => {
    for (let shift = length - 1; shift >= 0; shift -= 1) bits.push((value >>> shift) & 1);
  };
  append(0b0100, 4);
  append(bytes.length, 16);
  bytes.forEach(byte => append(byte, 8));
  for (let i = 0; i < Math.min(4, dataLength * 8 - bits.length); i += 1) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) {
    data.push(bits.slice(i, i + 8).reduce((value, bit) => (value << 1) | bit, 0));
  }
  for (let pad = 0; data.length < dataLength; pad += 1) data.push(pad % 2 === 0 ? 0xec : 0x11);

  const blocks = [];
  let offset = 0;
  for (const length of [87, 87, 87, 87, 87, 88]) {
    const block = data.slice(offset, offset + length);
    offset += length;
    blocks.push({ data: block, ecc: qrRemainder(block, qrDivisor(22)) });
  }
  const result = [];
  for (let i = 0; i < 88; i += 1) blocks.forEach(block => { if (i < block.data.length) result.push(block.data[i]); });
  for (let i = 0; i < 22; i += 1) blocks.forEach(block => result.push(block.ecc[i]));
  return result;
}

function createQrMatrix(text) {
  const version = 15;
  const size = version * 4 + 17;
  const modules = Array.from({ length: size }, () => Array(size).fill(false));
  const functions = Array.from({ length: size }, () => Array(size).fill(false));
  const setFunction = (x, y, value) => {
    if (x >= 0 && y >= 0 && x < size && y < size) {
      modules[y][x] = value;
      functions[y][x] = true;
    }
  };

  const drawFinder = (centerX, centerY) => {
    for (let dy = -1; dy <= 7; dy += 1) {
      for (let dx = -1; dx <= 7; dx += 1) {
        const distance = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
        setFunction(centerX + dx, centerY + dy, distance !== 2 && distance !== 4);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(size - 7, 0);
  drawFinder(0, size - 7);

  const alignment = [6, 26, 48, 70];
  for (const y of alignment) {
    for (const x of alignment) {
      if (functions[y][x]) continue;
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          setFunction(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
  }
  for (let i = 8; i < size - 8; i += 1) {
    setFunction(i, 6, i % 2 === 0);
    setFunction(6, i, i % 2 === 0);
  }

  const formatData = 0b01000;
  let formatRemainder = formatData;
  for (let i = 0; i < 10; i += 1) {
    formatRemainder = (formatRemainder << 1) ^ ((formatRemainder >>> 9) * 0x537);
  }
  const formatBits = ((formatData << 10) | formatRemainder) ^ 0x5412;
  const getBit = (value, index) => ((value >>> index) & 1) !== 0;
  for (let i = 0; i <= 5; i += 1) setFunction(8, i, getBit(formatBits, i));
  setFunction(8, 7, getBit(formatBits, 6));
  setFunction(8, 8, getBit(formatBits, 7));
  setFunction(7, 8, getBit(formatBits, 8));
  for (let i = 9; i < 15; i += 1) setFunction(14 - i, 8, getBit(formatBits, i));
  for (let i = 0; i < 8; i += 1) setFunction(size - 1 - i, 8, getBit(formatBits, i));
  for (let i = 8; i < 15; i += 1) setFunction(8, size - 15 + i, getBit(formatBits, i));
  setFunction(8, size - 8, true);

  let versionRemainder = version;
  for (let i = 0; i < 12; i += 1) {
    versionRemainder = (versionRemainder << 1) ^ ((versionRemainder >>> 11) * 0x1f25);
  }
  const versionBits = (version << 12) | versionRemainder;
  for (let i = 0; i < 18; i += 1) {
    const dark = getBit(versionBits, i);
    const a = size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    setFunction(a, b, dark);
    setFunction(b, a, dark);
  }

  const codewords = qrCodewords(text);
  let bitIndex = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vertical = 0; vertical < size; vertical += 1) {
      const y = ((right + 1) & 2) === 0 ? size - 1 - vertical : vertical;
      for (let side = 0; side < 2; side += 1) {
        const x = right - side;
        if (functions[y][x]) continue;
        let dark = bitIndex < codewords.length * 8
          && ((codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) !== 0;
        bitIndex += 1;
        if ((x + y) % 2 === 0) dark = !dark;
        modules[y][x] = dark;
      }
    }
  }
  return modules;
}

function drawQrCode(text, target) {
  const matrix = createQrMatrix(text);
  const quietZone = 4;
  const scale = 4;
  const size = (matrix.length + quietZone * 2) * scale;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, size, size);
  context.fillStyle = "#241830";
  matrix.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) context.fillRect((x + quietZone) * scale, (y + quietZone) * scale, scale, scale);
  }));
  target.replaceChildren(canvas);
}

async function generateSongQr() {
  const song = songs.find(item => item.id === activeEditSongId);
  if (!song?.cloud || !isCloudConnected()) {
    elements.qrMessage.textContent = "Sign in to cloud sync to make a QR that works on other devices.";
    elements.qrResult.hidden = false;
    return;
  }
  try {
    const url = await createCloudSignedUrl(song.storagePath, 31536000);
    drawQrCode(url, elements.qrImage);
    activeQrUrl = url;
    elements.qrMessage.textContent = "Anyone with this QR can play this song. The link is private to anyone who has it and expires in one year.";
    elements.qrResult.hidden = false;
  } catch (error) {
    elements.qrMessage.textContent = `The song QR could not be created: ${error.message}`;
    elements.qrResult.hidden = false;
  }
}

function openRecordDialog() {
  elements.recordForm.reset();
  elements.recordFolder.replaceChildren(new Option("No folder", ""));
  folders.forEach(folder => elements.recordFolder.add(new Option(folder.name, folder.id)));
  elements.recordStatus.textContent = "Use your microphone to record a song. Your browser will ask for microphone permission.";
  elements.recordError.hidden = true;
  elements.recordPreview.hidden = true;
  elements.startRecording.disabled = false;
  elements.stopRecording.disabled = true;
  elements.saveRecording.disabled = true;
  recordedFile = null;
  if (recordPreviewUrl) URL.revokeObjectURL(recordPreviewUrl);
  recordPreviewUrl = "";
  elements.recordDialog.showModal();
}

async function beginRecording() {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    throw new Error("Audio recording is not supported in this browser. Open the site over HTTPS and try a supported browser.");
  }
  recordingStream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mimeType = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"].find(type => MediaRecorder.isTypeSupported(type));
  recorder = mimeType ? new MediaRecorder(recordingStream, { mimeType }) : new MediaRecorder(recordingStream);
  recordedChunks = [];
  recorder.addEventListener("dataavailable", event => {
    if (event.data.size) recordedChunks.push(event.data);
  });
  recorder.addEventListener("stop", () => {
    recordingStream?.getTracks().forEach(track => track.stop());
    recordingStream = null;
    const type = recorder.mimeType || "audio/webm";
    recordedFile = new File(recordedChunks, `recording.${type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : "webm"}`, { type });
    recordPreviewUrl = URL.createObjectURL(recordedFile);
    elements.recordPreview.src = recordPreviewUrl;
    elements.recordPreview.hidden = false;
    elements.recordStatus.textContent = `Recording ready (${formatFileSize(recordedFile.size)}). Listen back, name it, then save it to your garden.`;
    elements.startRecording.disabled = false;
    elements.stopRecording.disabled = true;
    elements.saveRecording.disabled = false;
  });
  recorder.start();
  elements.startRecording.disabled = true;
  elements.stopRecording.disabled = false;
  elements.recordStatus.textContent = "Recording… Sing your song, then press Stop.";
}

async function saveRecording(event) {
  event.preventDefault();
  if (!recordedFile) return;
  const title = elements.recordTitle.value.trim();
  if (!title) {
    elements.recordError.textContent = "Give your recording a name before saving.";
    elements.recordError.hidden = false;
    return;
  }
  if (isCloudConnected() && recordedFile.size > 50 * 1024 * 1024) {
    elements.recordError.textContent = "Cloud recordings must be 50 MB or smaller.";
    elements.recordError.hidden = false;
    return;
  }
  try {
    await saveSong({
      id: crypto.randomUUID(),
      title,
      file: recordedFile,
      folderId: elements.recordFolder.value,
      createdAt: Date.now()
    });
    elements.recordDialog.close();
    await refreshLibrary();
    showToast("Your recording is saved in your song garden.");
  } catch (error) {
    elements.recordError.textContent = `The recording could not be saved: ${error.message}`;
    elements.recordError.hidden = false;
  }
}

document.querySelectorAll("#add-song-button, #add-song-secondary, #empty-add-button").forEach(button => {
  button.addEventListener("click", openSongDialog);
});
elements.newFolderButton.addEventListener("click", openFolderDialog);
elements.recordButton.addEventListener("click", openRecordDialog);
elements.editForm.addEventListener("submit", saveEditedSong);
elements.generateQr.addEventListener("click", generateSongQr);
elements.copyQrLink.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(activeQrUrl);
    showToast("Song link copied.");
  } catch {
    showToast("Copying is unavailable here. Scan the QR code to open the song.");
  }
});
elements.editCover.addEventListener("change", () => {
  const file = elements.editCover.files?.[0];
  elements.editCoverName.textContent = file?.name || "Choose a photo";
  if (!file) {
    clearCropPreview("edit");
    return;
  }
  setCropPreview("edit", file).catch(error => {
    elements.editError.textContent = `The photo preview could not be opened: ${error.message}`;
    elements.editError.hidden = false;
  });
});
elements.songCover.addEventListener("change", () => {
  const file = elements.songCover.files?.[0];
  elements.songCoverName.textContent = file?.name || "Use your garden cover";
  if (!file) {
    clearCropPreview("song");
    return;
  }
  setCropPreview("song", file).catch(error => {
    elements.songError.textContent = `The photo preview could not be opened: ${error.message}`;
    elements.songError.hidden = false;
  });
});
[
  [elements.songCropZoom, "song"],
  [elements.songCropX, "song"],
  [elements.songCropY, "song"],
  [elements.editCropZoom, "edit"],
  [elements.editCropX, "edit"],
  [elements.editCropY, "edit"]
].forEach(([control, scope]) => control.addEventListener("input", () => updateCropPreview(scope)));
elements.recordForm.addEventListener("submit", saveRecording);
elements.startRecording.addEventListener("click", async () => {
  elements.recordError.hidden = true;
  try {
    await beginRecording();
  } catch (error) {
    elements.recordError.textContent = error.message;
    elements.recordError.hidden = false;
  }
});
elements.stopRecording.addEventListener("click", () => {
  if (recorder?.state === "recording") recorder.stop();
});
elements.playerPlay.addEventListener("click", async () => {
  if (!currentSongId) return;
  try {
    await playSong(currentSongId);
  } catch (error) {
    showToast(error.message);
  }
});
elements.playerDock.addEventListener("pointerdown", event => {
  if (event.button !== 0 || event.target.closest("button, input, video, a")) return;
  const bounds = elements.playerDock.getBoundingClientRect();
  playerDragState = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    left: bounds.left,
    top: bounds.top,
    moved: false
  };
  elements.playerDock.setPointerCapture(event.pointerId);
});
elements.playerDock.addEventListener("pointermove", event => {
  if (!playerDragState || playerDragState.pointerId !== event.pointerId) return;
  const deltaX = event.clientX - playerDragState.startX;
  const deltaY = event.clientY - playerDragState.startY;
  if (!playerDragState.moved && Math.hypot(deltaX, deltaY) < 4) return;
  playerDragState.moved = true;
  elements.playerDock.classList.add("is-dragging");
  event.preventDefault();
  setPlayerPosition(playerDragState.left + deltaX, playerDragState.top + deltaY);
});
elements.playerDock.addEventListener("pointerup", stopPlayerDrag);
elements.playerDock.addEventListener("pointercancel", stopPlayerDrag);
window.addEventListener("resize", () => {
  if (playerPosition && !elements.playerDock.hidden) {
    setPlayerPosition(playerPosition.x, playerPosition.y);
  }
});
elements.playerSeek.addEventListener("input", () => {
  if (audioPlayer && Number.isFinite(audioPlayer.duration)) {
    audioPlayer.currentTime = Number(elements.playerSeek.value);
  }
});
elements.playerClose.addEventListener("click", () => {
  const player = audioPlayer;
  currentSongId = null;
  playingId = null;
  audioPlayer = null;
  if (player) {
    player.pause();
    if (player.dataset.localUrl) URL.revokeObjectURL(player.dataset.localUrl);
    if (player === elements.playerVideo) {
      player.removeAttribute("src");
      player.load();
    }
  }
  elements.playerDock.hidden = true;
  renderLibrary();
});
elements.playerDisc.addEventListener("pointerenter", scatterClovers);
elements.playerDisc.addEventListener("pointermove", scatterClovers);
elements.accountButton.addEventListener("click", openAccountDialog);
elements.saveCloudConfig.addEventListener("click", () => {
  try {
    saveCloudConfiguration();
  } catch (error) {
    accountMessage(error.message, true);
  }
});
elements.signInButton.addEventListener("click", async () => {
  accountMessage("Connecting to your cloud library...");
  try {
    await signInToCloud();
  } catch (error) {
    accountMessage(error.message, true);
    updateCloudStatus(true);
  }
});
elements.signUpButton.addEventListener("click", async () => {
  accountMessage("Creating your account...");
  try {
    await createCloudAccount();
  } catch (error) {
    accountMessage(error.message, true);
    updateCloudStatus(true);
  }
});
elements.signOutButton.addEventListener("click", async () => {
  try {
    await signOutOfCloud();
  } catch (error) {
    accountMessage(error.message, true);
  }
});

document.querySelectorAll("[data-close-dialog]").forEach(button => {
  button.addEventListener("click", () => button.closest("dialog").close());
});
elements.recordDialog.addEventListener("close", () => {
  if (recorder?.state === "recording") recorder.stop();
});

document.querySelectorAll("[data-folder-filter]").forEach(button => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.folderFilter;
    renderLibrary();
  });
});

elements.folderList.addEventListener("click", async event => {
  const deleteButton = event.target.closest("[data-delete-folder]");
  if (deleteButton) {
    event.stopPropagation();
    try {
      await deleteFolder(deleteButton.dataset.deleteFolder);
    } catch (error) {
      showToast(error.message);
    }
    return;
  }
  const folderButton = event.target.closest("[data-folder-filter]");
  if (folderButton) {
    activeFilter = folderButton.dataset.folderFilter;
    renderLibrary();
  }
});

elements.songList.addEventListener("click", async event => {
  const playButton = event.target.closest("[data-play-song]");
  const menuButton = event.target.closest("[data-song-menu]");
  const editButton = event.target.closest("[data-edit-song]");
  const deleteButton = event.target.closest("[data-remove-song]");
  try {
    if (playButton) await playSong(playButton.dataset.playSong);
    if (deleteButton) await deleteSong(deleteButton.dataset.removeSong);
    if (editButton) openEditDialog(songs.find(song => song.id === editButton.dataset.editSong));
    if (menuButton) {
      const menu = menuButton.nextElementSibling;
      const isOpen = menu.hidden;
      elements.songList.querySelectorAll(".song-menu").forEach(item => { item.hidden = true; });
      elements.songList.querySelectorAll("[data-song-menu]").forEach(item => item.setAttribute("aria-expanded", "false"));
      menu.hidden = !isOpen;
      menuButton.setAttribute("aria-expanded", String(isOpen));
    }
  } catch (error) {
    showToast(error.message);
  }
});

elements.search.addEventListener("input", renderLibrary);
elements.songFile.addEventListener("change", () => {
  const files = [...elements.songFile.files];
  updateSongSelection();
  const unsupportedFile = files.find(file => !isSupportedMedia(file));
  if (unsupportedFile) {
    elements.songError.textContent = `"${unsupportedFile.name}" is not a supported audio file or MP4 video.`;
    elements.songError.hidden = false;
  } else {
    elements.songError.hidden = true;
  }
});

elements.songForm.addEventListener("submit", async event => {
  event.preventDefault();
  const files = [...elements.songFile.files];
  const originalCover = elements.songCover.files?.[0] || null;
  const title = elements.songTitle.value.trim();
  if (!files.length || (files.length === 1 && !title)) {
    elements.songError.textContent = "Choose at least one song file and enter a name when adding a single song.";
    elements.songError.hidden = false;
    return;
  }
  const unsupportedFile = files.find(file => !isSupportedMedia(file));
  if (unsupportedFile) {
    elements.songError.textContent = `"${unsupportedFile.name}" is not a supported audio file or MP4 video.`;
    elements.songError.hidden = false;
    return;
  }
  if (originalCover && !originalCover.type.startsWith("image/")) {
    elements.songError.textContent = "Choose an image for the song cover.";
    elements.songError.hidden = false;
    return;
  }
  const oversizedFile = isCloudConnected() && files.find(file => file.size > 50 * 1024 * 1024);
  if (oversizedFile) {
    elements.songError.textContent = `"${oversizedFile.name}" is larger than the 50 MB cloud file limit.`;
    elements.songError.hidden = false;
    return;
  }
  let savedCount = 0;
  try {
    const coverFile = originalCover ? await cropCoverFile(originalCover, "song") : null;
    const coverScope = elements.newCoverScope.value;
    for (const [index, file] of files.entries()) {
      const fileTitle = file.name.replace(/\.[^.]+$/, "").trim().slice(0, 80) || "Untitled song";
      const song = {
        id: crypto.randomUUID(),
        title: files.length === 1 ? title : fileTitle,
        file,
        folderId: elements.songFolder.value,
        createdAt: Date.now() + index
      };
      await saveSong(song, index === 0 ? coverFile : coverScope === "all" ? null : coverFile, index === 0 ? coverScope : "song");
      savedCount += 1;
    }
    elements.songDialog.close();
    await refreshLibrary();
    showToast(isCloudConnected()
      ? `${savedCount} song${savedCount === 1 ? "" : "s"} saved to your cloud library.`
      : `${savedCount} song${savedCount === 1 ? "" : "s"} tucked safely into the garden.`);
  } catch (error) {
    if (savedCount > 0) {
      const selection = new DataTransfer();
      files.slice(savedCount).forEach(file => selection.items.add(file));
      elements.songFile.files = selection.files;
      updateSongSelection();
    }
    await refreshLibrary();
    elements.songError.textContent = savedCount
      ? `Saved ${savedCount} of ${files.length} songs. The remaining files are still selected. ${error.message}`
      : `The song could not be saved: ${error.message}`;
    elements.songError.hidden = false;
  }
});

elements.folderForm.addEventListener("submit", async event => {
  event.preventDefault();
  const name = elements.folderName.value.trim();
  if (!name) return;
  if (folders.length >= MAX_FOLDERS) {
    elements.folderError.textContent = `You can create up to ${MAX_FOLDERS} folders.`;
    elements.folderError.hidden = false;
    return;
  }
  if (folders.some(folder => folder.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
    elements.folderError.textContent = "A folder with that name already exists.";
    elements.folderError.hidden = false;
    return;
  }
  try {
    const folder = { id: crypto.randomUUID(), name, createdAt: Date.now() };
    if (isCloudConnected()) {
      await requestSupabase("/rest/v1/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({
          id: folder.id,
          user_id: authSession.user.id,
          name: folder.name,
          created_at: new Date(folder.createdAt).toISOString()
        })
      });
    } else {
      await putRecord("folders", folder);
    }
    elements.folderDialog.close();
    await refreshLibrary();
    activeFilter = folder.id;
    renderLibrary();
    showToast(`"${folder.name}" folder is ready.`);
  } catch (error) {
    elements.folderError.textContent = `The folder could not be created: ${error.message}`;
    elements.folderError.hidden = false;
  }
});

async function start() {
  try {
    if (!("indexedDB" in window)) throw new Error("This browser does not support local music storage.");
    database = await openDatabase();
    if (isCloudConnected()) await ensureFreshSession();
    await refreshLibrary();
    updateCloudStatus();
  } catch (error) {
    updateCloudStatus(true);
    elements.emptyState.classList.add("is-visible");
    elements.emptyState.querySelector("h3").textContent = "Your library could not be opened";
    elements.emptyState.querySelector("p").textContent = `${error.message} Open cloud settings to reconnect, or sign out to use this browser's saved library.`;
    document.querySelectorAll("#add-song-button, #add-song-secondary, #empty-add-button, #new-folder-button").forEach(button => {
      button.disabled = true;
    });
  }
}

start();
