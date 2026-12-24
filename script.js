(() => {
  // ---- Service Worker Registration ----
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    });
  }

  // ---- Navigation Tabs ----
  const navButtons = document.querySelectorAll(".nav-btn");
  const views = document.querySelectorAll(".view");

  navButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.view;
      navButtons.forEach((b) => b.classList.toggle("active", b === btn));
      views.forEach((v) => {
        const active = v.id === target;
        v.classList.toggle("active", active);
        v.style.display = active ? "block" : "none";
      });
    });
  });

  // ---- Helpers ----
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ---- Music Theory Helpers ----
  const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const FLAT_TO_SHARP = { Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#" };
  const DB_KEY_MAP = {
    C: "C", "C#": "Csharp", D: "D", "D#": "Eb",
    E: "E", F: "F", "F#": "Fsharp", G: "G",
    "G#": "Ab", A: "A", "A#": "Bb", B: "B"
  };

  function transposeSingleChord(chord, semitones) {
    if (!semitones) return chord;
    return chord.replace(/^([A-G][#b]?)(.*)$/, (_, root, rest) => {
      const norm = FLAT_TO_SHARP[root] || root;
      const idx = NOTES.indexOf(norm);
      if (idx === -1) return chord;
      const nextRoot = NOTES[(idx + semitones + 120) % 12];
      const shiftedRest = rest.replace(/\/([A-G][#b]?)/g, (__, bass) => {
        const bNorm = FLAT_TO_SHARP[bass] || bass;
        const bIdx = NOTES.indexOf(bNorm);
        return bIdx === -1 ? `/${bass}` : `/${NOTES[(bIdx + semitones + 120) % 12]}`;
      });
      return `${nextRoot}${shiftedRest}`;
    });
  }

  // ---- Local Curated Chords Library ----
  const CHORD_LIBRARY = [
    { name: "C", full: "C Major", diff: "beginner", frets: [-1, 3, 2, 0, 1, 0] },
    { name: "G", full: "G Major", diff: "beginner", frets: [3, 2, 0, 0, 0, 3] },
    { name: "D", full: "D Major", diff: "beginner", frets: [-1, -1, 0, 2, 3, 2] },
    { name: "A", full: "A Major", diff: "beginner", frets: [-1, 0, 2, 2, 2, 0] },
    { name: "E", full: "E Major", diff: "beginner", frets: [0, 2, 2, 1, 0, 0] },
    { name: "Em", full: "E Minor", diff: "beginner", frets: [0, 2, 2, 0, 0, 0] },
    { name: "Am", full: "A Minor", diff: "beginner", frets: [-1, 0, 2, 2, 1, 0] },
    { name: "Dm", full: "D Minor", diff: "beginner", frets: [-1, -1, 0, 2, 3, 1] },
    { name: "F", full: "F Major (Barre)", diff: "intermediate", frets: [1, 3, 3, 2, 1, 1] },
    { name: "Bm", full: "B Minor", diff: "intermediate", frets: [-1, 2, 4, 4, 3, 2] },
    { name: "C#m", full: "C# Minor", diff: "intermediate", frets: [-1, 4, 6, 6, 5, 4] },
    { name: "F#m", full: "F# Minor", diff: "intermediate", frets: [2, 4, 4, 2, 2, 2] },
    { name: "G7", full: "G Dominant 7", diff: "intermediate", frets: [3, 2, 0, 0, 0, 1] },
    { name: "B7", full: "B Dominant 7", diff: "intermediate", frets: [-1, 2, 1, 2, 0, 2] },
    { name: "Cmaj7", full: "C Major 7", diff: "advanced", frets: [-1, 3, 2, 0, 0, 0] },
    { name: "Fmaj7", full: "F Major 7", diff: "advanced", frets: [-1, -1, 3, 2, 1, 0] },
    { name: "Am7", full: "A Minor 7", diff: "advanced", frets: [-1, 0, 2, 0, 1, 0] },
    { name: "Dsus4", full: "D Suspended 4", diff: "advanced", frets: [-1, -1, 0, 2, 3, 3] },
    { name: "Gsus4", full: "G Suspended 4", diff: "advanced", frets: [3, 2, 0, 0, 1, 3] }
  ];

  // ---- SVG Chord Diagram Generator ----
  function createChordSVG(frets) {
    const validFrets = frets.filter((f) => f > 0);
    const minFret = validFrets.length ? Math.min(...validFrets) : 1;
    const maxFret = validFrets.length ? Math.max(...validFrets) : 1;
    const startFret = maxFret > 4 ? minFret : 1;

    const width = 120;
    const height = 135;
    const left = 20;
    const top = 28;
    const stringGap = 16;
    const fretGap = 20;

    let svg = `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">`;

    if (startFret > 1) {
      svg += `<text x="6" y="${top + fretGap * 0.7}" fill="#F5B942" font-size="11" font-family="sans-serif">${startFret}fr</text>`;
    }

    for (let f = 0; f <= 4; f++) {
      const y = top + f * fretGap;
      const strokeWidth = f === 0 && startFret === 1 ? 3 : 1;
      svg += `<line x1="${left}" y1="${y}" x2="${left + stringGap * 5}" y2="${y}" stroke="#9CA3AF" stroke-width="${strokeWidth}" />`;
    }

    for (let s = 0; s < 6; s++) {
      const x = left + s * stringGap;
      svg += `<line x1="${x}" y1="${top}" x2="${x}" y2="${top + fretGap * 4}" stroke="#6B7280" stroke-width="1.2" />`;
    }

    frets.forEach((fret, s) => {
      const x = left + s * stringGap;
      if (fret === -1) {
        svg += `<text x="${x}" y="${top - 9}" fill="#EF4444" font-size="11" text-anchor="middle" font-family="sans-serif">×</text>`;
      } else if (fret === 0) {
        svg += `<circle cx="${x}" cy="${top - 12}" r="4" fill="none" stroke="#10B981" stroke-width="1.5" />`;
      } else {
        const rel = fret - startFret + 1;
        if (rel >= 1 && rel <= 4) {
          const y = top + (rel - 0.5) * fretGap;
          svg += `<circle cx="${x}" cy="${y}" r="6" fill="#F5B942" />`;
        }
      }
    });

    svg += `</svg>`;
    return svg;
  }

  // ---- Chords Library + Full GitHub Chords-DB + Alternate Voicings ----
  const CHORDS_DB_URL = "https://raw.githubusercontent.com/tombatossals/chords-db/master/lib/guitar.json";
  const CHORDS_DB_CACHE_KEY = "fretflow_guitar_db_v1";
  let externalGuitarDb = null;

  async function ensureExternalChordsDb() {
    if (externalGuitarDb) return externalGuitarDb;
    try {
      const cached = localStorage.getItem(CHORDS_DB_CACHE_KEY);
      if (cached) {
        externalGuitarDb = JSON.parse(cached);
        return externalGuitarDb;
      }
    } catch (e) {}
    try {
      const res = await fetch(CHORDS_DB_URL);
      if (res.ok) {
        externalGuitarDb = await res.json();
        try { localStorage.setItem(CHORDS_DB_CACHE_KEY, JSON.stringify(externalGuitarDb)); } catch (e) {}
        return externalGuitarDb;
      }
    } catch (e) {}
    return null;
  }

  function convertDbPositions(positions) {
    return (positions || []).map((pos, idx) => {
      const base = pos.baseFret || 1;
      const frets = (pos.frets || []).map((f) => {
        if (f === -1 || f === 0) return f;
        return base > 1 ? f + base - 1 : f;
      });
      return {
        label: base > 1 ? `Pos ${idx + 1} (Fret ${base})` : `Open / Pos ${idx + 1}`,
        frets
      };
    });
  }

  const diffPills = document.querySelectorAll("#difficulty-pills .pill");
  const dbKeyBar = document.getElementById("db-key-bar");
  const chordGrid = document.getElementById("chord-grid");
  let activeDbKey = "C";

  function renderChordLibrary(diff) {
    chordGrid.innerHTML = "";
    const filtered = CHORD_LIBRARY.filter((c) => c.diff === diff);
    filtered.forEach((chord) => {
      const card = document.createElement("div");
      card.className = "chord-card";
      card.innerHTML = `<div class="chord-name">${escapeHtml(chord.name)}</div>${createChordSVG(chord.frets)}<div class="chord-sub">${escapeHtml(chord.full)}</div>`;
      card.addEventListener("click", () => openChordModal(chord));
      chordGrid.appendChild(card);
    });
  }

  function renderDbKeyBar() {
    if (!dbKeyBar) return;
    dbKeyBar.innerHTML = "";
    Object.keys(DB_KEY_MAP).forEach((k) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `pill ${k === activeDbKey ? "active" : ""}`;
      btn.style.padding = "0.3rem 0.65rem";
      btn.style.fontSize = "0.78rem";
      btn.textContent = k;
      btn.addEventListener("click", () => {
        activeDbKey = k;
        renderDbKeyBar();
        renderAllDbChords(k);
      });
      dbKeyBar.appendChild(btn);
    });
  }

  async function renderAllDbChords(keyLabel) {
    chordGrid.innerHTML = `<div class="empty-songs" style="grid-column: 1 / -1;">Loading ${escapeHtml(keyLabel)} chords from GitHub database...</div>`;
    const db = await ensureExternalChordsDb();
    if (!db || !db.chords) {
      chordGrid.innerHTML = `<div class="empty-songs" style="grid-column: 1 / -1;">Offline or unable to fetch chords database. Connect once to cache offline.</div>`;
      return;
    }
    const dbKey = DB_KEY_MAP[keyLabel] || "C";
    const list = db.chords[dbKey] || [];
    chordGrid.innerHTML = "";
    list.forEach((item) => {
      const suffix = item.suffix === "major" ? "" : item.suffix === "minor" ? "m" : item.suffix;
      const displayName = `${keyLabel}${suffix}`;
      const alternates = convertDbPositions(item.positions);
      if (!alternates.length) return;
      const chordObj = {
        name: displayName,
        full: `${keyLabel} ${item.suffix}`,
        frets: alternates[0].frets,
        alternates
      };
      const card = document.createElement("div");
      card.className = "chord-card";
      card.innerHTML = `<div class="chord-name">${escapeHtml(displayName)}</div>${createChordSVG(chordObj.frets)}<div class="chord-sub">${escapeHtml(item.suffix)} • ${alternates.length} shapes</div>`;
      card.addEventListener("click", () => openChordModal(chordObj));
      chordGrid.appendChild(card);
    });
  }

  diffPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const diff = pill.dataset.diff;
      diffPills.forEach((p) => p.classList.toggle("active", p === pill));
      if (diff === "alldb") {
        if (dbKeyBar) { dbKeyBar.style.display = "flex"; renderDbKeyBar(); }
        renderAllDbChords(activeDbKey);
      } else {
        if (dbKeyBar) dbKeyBar.style.display = "none";
        renderChordLibrary(diff);
      }
    });
  });

  // ---- Chord Modal ----
  const chordModal = document.getElementById("chord-modal");
  const modalChordName = document.getElementById("modal-chord-name");
  const modalChordFull = document.getElementById("modal-chord-full");
  const modalChordSvg = document.getElementById("modal-chord-svg");
  const modalVoicingBar = document.getElementById("modal-voicing-bar");
  const closeModalBtn = document.getElementById("close-modal-btn");

  function openChordModal(chord) {
    modalChordName.textContent = chord.name;
    modalChordFull.textContent = chord.full || "";
    modalChordSvg.innerHTML = createChordSVG(chord.frets);
    modalVoicingBar.innerHTML = "";

    const alternates = chord.alternates || [];
    if (alternates.length > 1) {
      alternates.forEach((alt, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `pill ${idx === 0 ? "active" : ""}`;
        btn.style.fontSize = "0.75rem";
        btn.style.padding = "0.25rem 0.6rem";
        btn.textContent = alt.label;
        btn.addEventListener("click", () => {
          modalVoicingBar.querySelectorAll(".pill").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          modalChordSvg.innerHTML = createChordSVG(alt.frets);
        });
        modalVoicingBar.appendChild(btn);
      });
    }
    chordModal.style.display = "flex";
  }

  closeModalBtn.addEventListener("click", () => {
    chordModal.style.display = "none";
  });
  chordModal.addEventListener("click", (e) => {
    if (e.target === chordModal) chordModal.style.display = "none";
  });

  // ---- Songs Storage, Drafts & UI ----
  const SONGS_KEY = "fretflow_songs_v1";
  const DRAFT_KEY = "fretflow_editor_draft_v1";
  let songs = [];
  let activeSongId = null;
  let editingSongId = null;
  let transposeVal = 0;
  let capoVal = 0;

  try {
    songs = JSON.parse(localStorage.getItem(SONGS_KEY) || "[]");
  } catch (e) {
    songs = [];
  }

  function saveSongs() {
    localStorage.setItem(SONGS_KEY, JSON.stringify(songs));
  }

  function saveEditorDraft() {
    try {
      const draft = {
        editingSongId,
        title: songTitleInput.value,
        artist: songArtistInput.value,
        youtubeUrl: songYtInput.value,
        content: songContentInput.value
      };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch (e) {}
  }

  function clearEditorDraft() {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch (e) {}
  }

  function restoreEditorDraftIfAny() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (!draft || (!draft.title && !draft.artist && !draft.youtubeUrl && !draft.content)) return;
      editingSongId = draft.editingSongId || null;
      editorHeading.textContent = editingSongId ? "Edit Song" : "Add Song";
      songTitleInput.value = draft.title || "";
      songArtistInput.value = draft.artist || "";
      songYtInput.value = draft.youtubeUrl || "";
      songContentInput.value = draft.content || "";
      songReaderCard.style.display = "none";
      songEditorCard.style.display = "block";
    } catch (e) {}
  }

  const songsList = document.getElementById("songs-list");
  const newSongBtn = document.getElementById("new-song-btn");
  const songEditorCard = document.getElementById("song-editor-card");
  const editorHeading = document.getElementById("editor-heading");
  const songTitleInput = document.getElementById("song-title-input");
  const songArtistInput = document.getElementById("song-artist-input");
  const songYtInput = document.getElementById("song-yt-input");
  const songContentInput = document.getElementById("song-content-input");
  const saveSongBtn = document.getElementById("save-song-btn");
  const cancelEditBtn = document.getElementById("cancel-edit-btn");
  const findChordsWebBtn = document.getElementById("find-chords-web-btn");

  const songReaderCard = document.getElementById("song-reader-card");
  const readerTitle = document.getElementById("reader-title");
  const readerArtist = document.getElementById("reader-artist");
  const readerYtWrap = document.getElementById("reader-yt-wrap");
  const readerYtFrame = document.getElementById("reader-yt-frame");
  const songSheetView = document.getElementById("song-sheet-view");
  const editSongBtn = document.getElementById("edit-song-btn");
  const deleteSongBtn = document.getElementById("delete-song-btn");

  const transposeDownBtn = document.getElementById("transpose-down-btn");
  const transposeUpBtn = document.getElementById("transpose-up-btn");
  const transposeValEl = document.getElementById("transpose-val");
  const capoDownBtn = document.getElementById("capo-down-btn");
  const capoUpBtn = document.getElementById("capo-up-btn");
  const capoValEl = document.getElementById("capo-val");

  [songTitleInput, songArtistInput, songYtInput, songContentInput].forEach((el) => {
    if (el) el.addEventListener("input", saveEditorDraft);
  });

  function renderSongsList() {
    songsList.innerHTML = "";
    if (!songs.length) {
      songsList.innerHTML = `<div class="empty-songs">No songs yet. Tap <strong>+ New Song</strong> to add your first chart.</div>`;
      return;
    }
    songs.forEach((s) => {
      const item = document.createElement("div");
      item.className = `song-item ${s.id === activeSongId ? "active" : ""}`;
      item.innerHTML = `<strong>${escapeHtml(s.title)}</strong>${s.artist ? `<div class="muted">${escapeHtml(s.artist)}</div>` : ""}`;
      item.addEventListener("click", () => openSongReader(s.id));
      songsList.appendChild(item);
    });
  }

  function extractYouTubeEmbed(url) {
    if (!url) return null;
    const match = url.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{11})/);
    return match ? `https://www.youtube.com/embed/${match[1]}` : null;
  }

  function stopYouTubePlayback() {
    readerYtWrap.style.display = "none";
    readerYtFrame.src = "";
  }

  // ---- Bracket-Free Chord Sheet Parser ----
  const CHORD_TOKEN_REGEX = /\b([A-G][#b]?(?:maj7|min7|m7|m9|maj9|sus2|sus4|dim7|dim|aug|add9|m|7|9|11|13|6|5)?(?:\/[A-G][#b]?)?)\b/g;

  function isChordLine(line) {
    const tokens = line.trim().split(/\s+/).filter(Boolean);
    if (!tokens.length) return false;
    const chordCount = tokens.filter((t) =>
      /^\[?[A-G][#b]?(?:maj7|min7|m7|m9|maj9|sus2|sus4|dim7|dim|aug|add9|m|7|9|11|13|6|5)?(?:\/[A-G][#b]?)?\]?$/.test(t)
    ).length;
    return chordCount / tokens.length >= 0.6;
  }

  function formatChordSheet(text, netShift) {
    if (!text.trim()) {
      return `<span class="muted">No lyrics added yet — tap Edit to paste chords &amp; lyrics.</span>`;
    }
    return text.split("\n").map((rawLine) => {
      const escaped = escapeHtml(rawLine);
      if (escaped.includes("[")) {
        return escaped.replace(/\[([^\]]+)\]/g, (_, ch) => {
          const shifted = transposeSingleChord(ch.trim(), netShift);
          return `<span class="chord-token" data-chord="${escapeHtml(shifted)}">${escapeHtml(shifted)}</span>`;
        });
      }
      if (isChordLine(rawLine)) {
        return escaped.replace(CHORD_TOKEN_REGEX, (ch) => {
          const shifted = transposeSingleChord(ch, netShift);
          return `<span class="chord-token" data-chord="${escapeHtml(shifted)}">${escapeHtml(shifted)}</span>`;
        });
      }
      return escaped;
    }).join("\n");
  }

  function openSongReader(id) {
    const song = songs.find((s) => s.id === id);
    if (!song) return;
    activeSongId = id;
    transposeVal = 0;
    capoVal = 0;
    updateReaderDisplay(song);
    songEditorCard.style.display = "none";
    songReaderCard.style.display = "block";
    renderSongsList();
  }

  function updateReaderDisplay(song) {
    readerTitle.textContent = song.title;
    readerArtist.textContent = song.artist || "";
    const embedUrl = extractYouTubeEmbed(song.youtubeUrl);
    if (embedUrl) {
      readerYtWrap.style.display = "block";
      readerYtFrame.src = embedUrl;
    } else {
      stopYouTubePlayback();
    }
    transposeValEl.textContent = transposeVal > 0 ? `+${transposeVal}` : `${transposeVal}`;
    capoValEl.textContent = `${capoVal}`;
    const netShift = transposeVal - capoVal;
    songSheetView.innerHTML = formatChordSheet(song.content || "", netShift);
  }

  // Transpose & Capo Buttons
  transposeDownBtn.addEventListener("click", () => {
    const song = songs.find((s) => s.id === activeSongId);
    if (!song) return;
    transposeVal--;
    updateReaderDisplay(song);
  });
  transposeUpBtn.addEventListener("click", () => {
    const song = songs.find((s) => s.id === activeSongId);
    if (!song) return;
    transposeVal++;
    updateReaderDisplay(song);
  });
  capoDownBtn.addEventListener("click", () => {
    const song = songs.find((s) => s.id === activeSongId);
    if (!song || capoVal <= 0) return;
    capoVal--;
    updateReaderDisplay(song);
  });
  capoUpBtn.addEventListener("click", () => {
    const song = songs.find((s) => s.id === activeSongId);
    if (!song || capoVal >= 11) return;
    capoVal++;
    updateReaderDisplay(song);
  });

  // 1-Tap Find Chords (saves draft, then loads inside the same WebView frame)
  if (findChordsWebBtn) {
    findChordsWebBtn.addEventListener("click", () => {
      saveEditorDraft();
      const title = songTitleInput.value.trim();
      const artist = songArtistInput.value.trim();
      const q = encodeURIComponent(`${title} ${artist} guitar chords`.trim());
      window.location.href = `https://www.google.com/search?q=${q}`;
    });
  }

  // Editor Actions
  newSongBtn.addEventListener("click", () => {
    stopYouTubePlayback();
    editingSongId = null;
    editorHeading.textContent = "Add Song";
    songTitleInput.value = "";
    songArtistInput.value = "";
    songYtInput.value = "";
    songContentInput.value = "";
    saveEditorDraft();
    songReaderCard.style.display = "none";
    songEditorCard.style.display = "block";
  });

  editSongBtn.addEventListener("click", () => {
    const song = songs.find((s) => s.id === activeSongId);
    if (!song) return;
    stopYouTubePlayback();
    editingSongId = song.id;
    editorHeading.textContent = "Edit Song";
    songTitleInput.value = song.title;
    songArtistInput.value = song.artist || "";
    songYtInput.value = song.youtubeUrl || "";
    songContentInput.value = song.content || "";
    saveEditorDraft();
    songReaderCard.style.display = "none";
    songEditorCard.style.display = "block";
  });

  cancelEditBtn.addEventListener("click", () => {
    clearEditorDraft();
    songEditorCard.style.display = "none";
    if (activeSongId) openSongReader(activeSongId);
  });

  saveSongBtn.addEventListener("click", () => {
    const title = songTitleInput.value.trim();
    const artist = songArtistInput.value.trim();
    const youtubeUrl = songYtInput.value.trim();
    const content = songContentInput.value.trim();
    if (!title) return;
    if (editingSongId) {
      const idx = songs.findIndex((s) => s.id === editingSongId);
      if (idx !== -1) songs[idx] = { ...songs[idx], title, artist, youtubeUrl, content };
    } else {
      const newSong = { id: `song-${Date.now()}`, title, artist, youtubeUrl, content };
      songs.unshift(newSong);
      activeSongId = newSong.id;
    }
    clearEditorDraft();
    saveSongs();
    renderSongsList();
    songEditorCard.style.display = "none";
    if (activeSongId) openSongReader(activeSongId);
  });

  deleteSongBtn.addEventListener("click", () => {
    if (!activeSongId) return;
    stopYouTubePlayback();
    songs = songs.filter((s) => s.id !== activeSongId);
    activeSongId = null;
    saveSongs();
    songReaderCard.style.display = "none";
    renderSongsList();
  });

  // Tap any chord in a song sheet -> local library first, then GitHub chords-db
  songSheetView.addEventListener("click", async (e) => {
    const token = e.target.closest(".chord-token");
    if (!token) return;
    const raw = (token.dataset.chord || token.textContent).replace(/[\[\]]/g, "").trim();
    const localMatch = CHORD_LIBRARY.find((c) => c.name.toLowerCase() === raw.toLowerCase());
    if (localMatch) return openChordModal(localMatch);

    const db = await ensureExternalChordsDb();
    const m = raw.match(/^([A-G][#b]?)(.*)$/);
    if (db && db.chords && m) {
      const normRoot = FLAT_TO_SHARP[m[1]] || m[1];
      const dbKey = DB_KEY_MAP[normRoot];
      const suffixRaw = m[2] === "" ? "major" : m[2] === "m" ? "minor" : m[2];
      const found = (db.chords[dbKey] || []).find((item) => item.suffix === suffixRaw);
      if (found) {
        const alternates = convertDbPositions(found.positions);
        if (alternates.length) {
          return openChordModal({
            name: raw,
            full: `${normRoot} ${found.suffix}`,
            frets: alternates[0].frets,
            alternates
          });
        }
      }
    }

    const rootOnly = raw.match(/^([A-G][#b]?m?)/);
    const fallback = rootOnly ? CHORD_LIBRARY.find((c) => c.name === rootOnly[1]) : null;
    if (fallback) openChordModal(fallback);
  });

  // ---- Initial Render ----
  renderSongsList();
  renderChordLibrary("beginner");
  restoreEditorDraftIfAny();
})();
