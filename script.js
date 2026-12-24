document.addEventListener("DOMContentLoaded", () => {
  // ---- Helpers ----
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ---- Built-in Audio Engine ----
  let audioCtx = null;

  function ensureAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
  }

  function playNote(midi, duration = 0.85) {
    ensureAudio();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.22, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration + 0.05);
  }

  function playClick(isAccent) {
    ensureAudio();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(isAccent ? 1050 : 760, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.28, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.05);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.06);
  }

  // ---- Navigation Tabs (Forces single-tab display safely) ----
  const navBtns = document.querySelectorAll(".nav-btn");
  const tabViews = document.querySelectorAll(".tab-view");

  function switchTab(tabName) {
    navBtns.forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
    tabViews.forEach((v) => {
      const isActive = v.id === `tab-${tabName}`;
      v.classList.toggle("active", isActive);
      v.style.display = isActive ? "flex" : "none";
    });
    if (tabName === "stats") renderStats();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  navBtns.forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  // ---- Library Sub-tabs (Chords / Songs) ----
  const subtabChordsBtn = document.getElementById("subtab-chords-btn");
  const subtabSongsBtn = document.getElementById("subtab-songs-btn");
  const libChordsView = document.getElementById("lib-chords-view");
  const libSongsView = document.getElementById("lib-songs-view");

  function switchLibSubtab(which) {
    const isChords = which === "chords";
    subtabChordsBtn.classList.toggle("active", isChords);
    subtabSongsBtn.classList.toggle("active", !isChords);
    libChordsView.classList.toggle("active", isChords);
    libSongsView.classList.toggle("active", !isChords);
    libChordsView.style.display = isChords ? "flex" : "none";
    libSongsView.style.display = isChords ? "none" : "flex";
  }

  subtabChordsBtn.addEventListener("click", () => switchLibSubtab("chords"));
  subtabSongsBtn.addEventListener("click", () => switchLibSubtab("songs"));

  // ---- LocalStorage Progress, Weekly History & Badges ----
  const STORAGE_KEY = "fretflow_progress_v2";
  const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const todayStr = new Date().toISOString().slice(0, 10);

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      streak: 1,
      lastDate: todayStr,
      todayMins: 0,
      totalMins: 0,
      chordsPlayed: 0,
      usedTuner: false,
      history: { [todayStr]: 0 }
    };
  }

  function saveProgress(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  const progress = loadProgress();
  if (!progress.history) progress.history = {};
  if (progress.lastDate !== todayStr) {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    progress.streak = progress.lastDate === yesterday ? progress.streak + 1 : 1;
    progress.lastDate = todayStr;
    progress.todayMins = progress.history[todayStr] || 0;
    saveProgress(progress);
  }

  const todayMinsEl = document.getElementById("today-mins");
  const streakCountEl = document.getElementById("streak-count");
  const badgeStreakNumEl = document.getElementById("badge-streak-num");
  const goalStatusEl = document.getElementById("goal-status");

  function renderDashboard() {
    todayMinsEl.textContent = progress.todayMins;
    streakCountEl.textContent = progress.streak;
    badgeStreakNumEl.textContent = progress.streak;
    goalStatusEl.textContent =
      progress.todayMins >= 30
        ? "Daily goal complete! Great work."
        : `${30 - progress.todayMins} mins left to hit your goal`;
  }

  document.querySelectorAll("[data-add-mins]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mins = parseInt(btn.dataset.addMins, 10);
      progress.todayMins += mins;
      progress.totalMins = (progress.totalMins || 0) + mins;
      progress.history[todayStr] = progress.todayMins;
      saveProgress(progress);
      renderDashboard();
      renderStats();
    });
  });

  document.getElementById("continue-lesson-btn").addEventListener("click", () => {
    switchTab("library");
  });

  document.querySelectorAll(".lesson-card").forEach((card) => {
    card.addEventListener("click", () => {
      const target = card.dataset.gotoTab;
      if (card.dataset.filter) {
        switchLibSubtab("chords");
        setDifficulty(card.dataset.filter);
      }
      switchTab(target);
    });
  });

  // ---- Chord Library + Full GitHub Chords-DB + Alternate Voicings Modal ----
  const STANDARD_OPEN_MIDI = [40, 45, 50, 55, 59, 64];
  const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const FLAT_TO_SHARP = { Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#" };
  const DB_KEY_MAP = {
    C: "C", "C#": "Csharp", D: "D", "D#": "Eb",
    E: "E", F: "F", "F#": "Fsharp", G: "G",
    "G#": "Ab", A: "A", "A#": "Bb", B: "B"
  };

  const CHORD_LIBRARY = [
    { name: "C", full: "C Major", diff: "beginner", frets: [-1, 3, 2, 0, 1, 0] },
    { name: "G", full: "G Major", diff: "beginner", frets: [3, 2, 0, 0, 0, 3] },
    { name: "D", full: "D Major", diff: "beginner", frets: [-1, -1, 0, 2, 3, 2] },
    { name: "Em", full: "E Minor", diff: "beginner", frets: [0, 2, 2, 0, 0, 0] },
    { name: "Am", full: "A Minor", diff: "beginner", frets: [-1, 0, 2, 2, 1, 0] },
    { name: "E", full: "E Major", diff: "beginner", frets: [0, 2, 2, 1, 0, 0] },
    { name: "F", full: "F Major (Barre)", diff: "intermediate", frets: [1, 3, 3, 2, 1, 1] },
    { name: "Bm", full: "B Minor (Barre)", diff: "intermediate", frets: [-1, 2, 4, 4, 3, 2] },
    { name: "Cadd9", full: "C Add 9", diff: "intermediate", frets: [-1, 3, 2, 0, 3, 3] },
    { name: "D7", full: "D Dominant 7", diff: "intermediate", frets: [-1, -1, 0, 2, 1, 2] },
    { name: "Cmaj7", full: "C Major 7", diff: "advanced", frets: [-1, 3, 2, 0, 0, 0] },
    { name: "F#m7", full: "F# Minor 7", diff: "advanced", frets: [2, 4, 2, 2, 2, 2] },
    { name: "G13", full: "G13 Voicing", diff: "advanced", frets: [3, -1, 3, 4, 5, -1] },
    { name: "Am9", full: "A Minor 9", diff: "advanced", frets: [-1, 0, 2, 4, 1, 3] }
  ];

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

  function createChordSVG(frets) {
    const posFrets = frets.filter((f) => f > 0);
    const maxFret = posFrets.length ? Math.max(...posFrets) : 4;
    const minFret = posFrets.length ? Math.min(...posFrets) : 1;
    const baseFret = maxFret <= 4 ? 1 : minFret;

    const w = 110;
    const h = 110;
    const left = 18;
    const top = 22;
    const strGap = 15;
    const fretGap = 18;

    let svg = `<svg viewBox="0 0 ${w} ${h}" width="110" height="110">`;
    if (baseFret === 1) {
      svg += `<line x1="${left}" y1="${top}" x2="${left + strGap * 5}" y2="${top}" stroke="#e2e8f0" stroke-width="4"/>`;
    } else {
      svg += `<text x="6" y="${top + 13}" fill="#94a3b8" font-size="10" font-weight="700">${baseFret}</text>`;
      svg += `<line x1="${left}" y1="${top}" x2="${left + strGap * 5}" y2="${top}" stroke="#64748b" stroke-width="1.5"/>`;
    }
    for (let f = 1; f <= 4; f++) {
      const y = top + f * fretGap;
      svg += `<line x1="${left}" y1="${y}" x2="${left + strGap * 5}" y2="${y}" stroke="#475569" stroke-width="1.2"/>`;
    }
    for (let s = 0; s < 6; s++) {
      const x = left + s * strGap;
      svg += `<line x1="${x}" y1="${top}" x2="${x}" y2="${top + fretGap * 4}" stroke="#94a3b8" stroke-width="1.2"/>`;
    }
    frets.forEach((f, s) => {
      const x = left + s * strGap;
      if (f === -1) {
        svg += `<text x="${x}" y="13" text-anchor="middle" fill="#94a3b8" font-size="10" font-weight="700">×</text>`;
      } else if (f === 0) {
        svg += `<circle cx="${x}" cy="10" r="3.5" fill="none" stroke="#f5b942" stroke-width="1.4"/>`;
      } else {
        const relFret = f - baseFret + 1;
        if (relFret >= 1 && relFret <= 4) {
          const y = top + (relFret - 0.5) * fretGap;
          svg += `<circle cx="${x}" cy="${y}" r="5.5" fill="#f5b942"/>`;
        }
      }
    });
    svg += `</svg>`;
    return svg;
  }

  function strumChord(frets) {
    frets.forEach((f, s) => {
      if (f >= 0) setTimeout(() => playNote(STANDARD_OPEN_MIDI[s] + f, 1.1), s * 42);
    });
  }

  const chordGrid = document.getElementById("chord-grid");
  const diffPills = document.querySelectorAll("#difficulty-pills .pill");
  const dbKeyBar = document.getElementById("db-key-bar");
  let activeDbKey = "C";

  const chordModal = document.getElementById("chord-modal");
  const modalChordTitle = document.getElementById("modal-chord-title");
  const modalVoicingsGrid = document.getElementById("modal-voicings-grid");
  const closeChordModal = document.getElementById("close-chord-modal");

  function openChordModal(chord) {
    modalChordTitle.textContent = chord.full || chord.name;
    modalVoicingsGrid.innerHTML = "";
    const shapes = chord.alternates && chord.alternates.length
      ? chord.alternates
      : [{ label: "Standard", frets: chord.frets }];

    shapes.forEach((alt) => {
      const card = document.createElement("div");
      card.className = "chord-card";
      card.innerHTML = `
        <div class="chord-name">${escapeHtml(chord.name)}</div>
        ${createChordSVG(alt.frets)}
        <div class="chord-sub">${escapeHtml(alt.label)}</div>
      `;
      card.addEventListener("click", () => {
        strumChord(alt.frets);
        progress.chordsPlayed = (progress.chordsPlayed || 0) + 1;
        saveProgress(progress);
      });
      modalVoicingsGrid.appendChild(card);
    });
    chordModal.style.display = "flex";
  }

  closeChordModal.addEventListener("click", () => (chordModal.style.display = "none"));
  chordModal.addEventListener("click", (e) => {
    if (e.target === chordModal) chordModal.style.display = "none";
  });

  function renderChordLibrary(diff) {
    chordGrid.innerHTML = "";
    CHORD_LIBRARY.filter((c) => c.diff === diff).forEach((chord) => {
      const card = document.createElement("div");
      card.className = "chord-card";
      card.innerHTML = `
        <div class="chord-name">${escapeHtml(chord.name)}</div>
        ${createChordSVG(chord.frets)}
        <div class="chord-sub">${escapeHtml(chord.full)}</div>
      `;
      card.addEventListener("click", () => {
        strumChord(chord.frets);
        progress.chordsPlayed = (progress.chordsPlayed || 0) + 1;
        saveProgress(progress);
        openChordModal(chord);
      });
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
    chordGrid.innerHTML = `<div class="empty-songs" style="grid-column: 1 / -1;">Loading ${escapeHtml(keyLabel)} chords...</div>`;
    const db = await ensureExternalChordsDb();
    if (!db || !db.chords) {
      chordGrid.innerHTML = `<div class="empty-songs" style="grid-column: 1 / -1;">Offline — connect once to cache the full chords database.</div>`;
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
      card.innerHTML = `
        <div class="chord-name">${escapeHtml(displayName)}</div>
        ${createChordSVG(chordObj.frets)}
        <div class="chord-sub">${escapeHtml(item.suffix)} • ${alternates.length} shapes</div>
      `;
      card.addEventListener("click", () => {
        strumChord(chordObj.frets);
        openChordModal(chordObj);
      });
      chordGrid.appendChild(card);
    });
  }

  function setDifficulty(diff) {
    diffPills.forEach((p) => p.classList.toggle("active", p.dataset.diff === diff));
    if (diff === "alldb") {
      if (dbKeyBar) { dbKeyBar.style.display = "flex"; renderDbKeyBar(); }
      renderAllDbChords(activeDbKey);
    } else {
      if (dbKeyBar) dbKeyBar.style.display = "none";
      renderChordLibrary(diff);
    }
  }

  diffPills.forEach((pill) => {
    pill.addEventListener("click", () => setDifficulty(pill.dataset.diff));
  });

  // ---- Song Library (Bracket-Free Parser, Draft Auto-Save, Export/Import, Auto-Scroll) ----
  const SONGS_KEY = "fretflow_songs_v1";
  const DRAFT_KEY = "fretflow_editor_draft_v1";
  let songs = [];
  let activeSongId = null;
  let editingSongId = null;
  let transposeVal = 0;
  let capoVal = 0;
  let scrollTimer = null;

  try { songs = JSON.parse(localStorage.getItem(SONGS_KEY) || "[]"); } catch (e) { songs = []; }
  function saveSongs() { localStorage.setItem(SONGS_KEY, JSON.stringify(songs)); }

  const songSearchInput = document.getElementById("song-search-input");
  const exportDataBtn = document.getElementById("export-data-btn");
  const importDataInput = document.getElementById("import-data-input");
  const newSongBtn = document.getElementById("new-song-btn");
  const songEditorCard = document.getElementById("song-editor-card");
  const songTitleInput = document.getElementById("song-title-input");
  const songArtistInput = document.getElementById("song-artist-input");
  const songYtInput = document.getElementById("song-yt-input");
  const songContentInput = document.getElementById("song-content-input");
  const findChordsWebBtn = document.getElementById("find-chords-web-btn");
  const saveSongBtn = document.getElementById("save-song-btn");
  const cancelSongBtn = document.getElementById("cancel-song-btn");
  const songsList = document.getElementById("songs-list");

  const songReaderCard = document.getElementById("song-reader-card");
  const readerTitle = document.getElementById("reader-title");
  const readerArtist = document.getElementById("reader-artist");
  const ytEmbedWrap = document.getElementById("yt-embed-wrap");
  const editSongBtn = document.getElementById("edit-song-btn");
  const deleteSongBtn = document.getElementById("delete-song-btn");
  const transposeDownBtn = document.getElementById("transpose-down-btn");
  const transposeUpBtn = document.getElementById("transpose-up-btn");
  const transposeValEl = document.getElementById("transpose-val");
  const capoSelect = document.getElementById("capo-select");
  const scrollToggleBtn = document.getElementById("scroll-toggle-btn");
  const scrollSpeedSlider = document.getElementById("scroll-speed-slider");
  const scrollSpeedVal = document.getElementById("scroll-speed-val");
  const scrollTopBtn = document.getElementById("scroll-top-btn");
  const songSheetView = document.getElementById("song-sheet-view");

  function saveEditorDraft() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({
        editingSongId,
        title: songTitleInput.value,
        artist: songArtistInput.value,
        youtubeUrl: songYtInput.value,
        content: songContentInput.value
      }));
    } catch (e) {}
  }

  function clearEditorDraft() {
    try { localStorage.removeItem(DRAFT_KEY); } catch (e) {}
  }

  function restoreEditorDraftIfAny() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (!d || (!d.title && !d.artist && !d.youtubeUrl && !d.content)) return;
      editingSongId = d.editingSongId || null;
      songTitleInput.value = d.title || "";
      songArtistInput.value = d.artist || "";
      songYtInput.value = d.youtubeUrl || "";
      songContentInput.value = d.content || "";
      switchTab("library");
      switchLibSubtab("songs");
      songReaderCard.style.display = "none";
      songEditorCard.style.display = "flex";
    } catch (e) {}
  }

  [songTitleInput, songArtistInput, songYtInput, songContentInput].forEach((el) => {
    if (el) el.addEventListener("input", saveEditorDraft);
  });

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
      return `<span style="color:var(--text-muted)">No lyrics added yet — tap Edit to paste chords &amp; lyrics.</span>`;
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

  function extractYouTubeEmbed(url) {
    if (!url) return null;
    const m = url.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{11})/);
    return m ? `https://www.youtube.com/embed/${m[1]}` : null;
  }

  function renderSongsList() {
    const q = (songSearchInput.value || "").trim().toLowerCase();
    const list = q
      ? songs.filter((s) => `${s.title} ${s.artist || ""}`.toLowerCase().includes(q))
      : songs;
    songsList.innerHTML = "";
    if (!list.length) {
      songsList.innerHTML = `<div class="empty-songs">No saved songs yet. Tap <strong>+ New Song</strong> to add your first chart.</div>`;
      return;
    }
    list.forEach((s) => {
      const card = document.createElement("div");
      card.className = "lesson-card";
      card.innerHTML = `
        <div class="lesson-icon">📄</div>
        <div class="lesson-meta">
          <h3>${escapeHtml(s.title)}</h3>
          <p>${escapeHtml(s.artist || "Chord sheet")}</p>
        </div>
        <span class="chevron">›</span>
      `;
      card.addEventListener("click", () => openSongReader(s.id));
      songsList.appendChild(card);
    });
  }

  function stopAutoScroll() {
    clearInterval(scrollTimer);
    scrollTimer = null;
    scrollToggleBtn.textContent = "▶ Auto-Scroll";
  }

  function openSongReader(id) {
    const song = songs.find((s) => s.id === id);
    if (!song) return;
    activeSongId = id;
    transposeVal = 0;
    capoVal = 0;
    capoSelect.value = "0";
    stopAutoScroll();
    updateReaderDisplay(song);
    songEditorCard.style.display = "none";
    songReaderCard.style.display = "flex";
  }

  function updateReaderDisplay(song) {
    readerTitle.textContent = song.title;
    readerArtist.textContent = song.artist || "";
    const embedUrl = extractYouTubeEmbed(song.youtubeUrl);
    if (embedUrl) {
      ytEmbedWrap.style.display = "block";
      ytEmbedWrap.innerHTML = `<iframe src="${embedUrl}" allowfullscreen allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe>`;
    } else {
      ytEmbedWrap.style.display = "none";
      ytEmbedWrap.innerHTML = "";
    }
    transposeValEl.textContent = transposeVal > 0 ? `+${transposeVal}` : `${transposeVal}`;
    songSheetView.innerHTML = formatChordSheet(song.content || "", transposeVal - capoVal);
  }

  songSearchInput.addEventListener("input", renderSongsList);

  if (findChordsWebBtn) {
    findChordsWebBtn.addEventListener("click", () => {
      saveEditorDraft();
      const q = encodeURIComponent(`${songTitleInput.value.trim()} ${songArtistInput.value.trim()} guitar chords`.trim());
      window.location.href = `https://www.google.com/search?q=${q}`;
    });
  }

  newSongBtn.addEventListener("click", () => {
    stopAutoScroll();
    editingSongId = null;
    songTitleInput.value = "";
    songArtistInput.value = "";
    songYtInput.value = "";
    songContentInput.value = "";
    saveEditorDraft();
    songReaderCard.style.display = "none";
    songEditorCard.style.display = "flex";
  });

  editSongBtn.addEventListener("click", () => {
    const song = songs.find((s) => s.id === activeSongId);
    if (!song) return;
    stopAutoScroll();
    editingSongId = song.id;
    songTitleInput.value = song.title;
    songArtistInput.value = song.artist || "";
    songYtInput.value = song.youtubeUrl || "";
    songContentInput.value = song.content || "";
    saveEditorDraft();
    ytEmbedWrap.innerHTML = "";
    songReaderCard.style.display = "none";
    songEditorCard.style.display = "flex";
  });

  cancelSongBtn.addEventListener("click", () => {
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
    stopAutoScroll();
    ytEmbedWrap.innerHTML = "";
    songs = songs.filter((s) => s.id !== activeSongId);
    activeSongId = null;
    saveSongs();
    songReaderCard.style.display = "none";
    renderSongsList();
  });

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
  capoSelect.addEventListener("change", () => {
    const song = songs.find((s) => s.id === activeSongId);
    if (!song) return;
    capoVal = parseInt(capoSelect.value, 10) || 0;
    updateReaderDisplay(song);
  });

  scrollSpeedSlider.addEventListener("input", () => {
    scrollSpeedVal.textContent = scrollSpeedSlider.value;
  });
  scrollTopBtn.addEventListener("click", () => {
    songSheetView.scrollTo({ top: 0, behavior: "smooth" });
  });
  scrollToggleBtn.addEventListener("click", () => {
    if (scrollTimer) {
      stopAutoScroll();
    } else {
      scrollToggleBtn.textContent = "❚❚ Pause";
      scrollTimer = setInterval(() => {
        songSheetView.scrollTop += parseInt(scrollSpeedSlider.value, 10) * 0.6;
      }, 45);
    }
  });

  exportDataBtn.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify({ songs, progress }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "fretflow-backup.json";
    a.click();
  });

  importDataInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (Array.isArray(parsed.songs)) {
          songs = parsed.songs;
          saveSongs();
          renderSongsList();
        }
      } catch (err) {}
    };
    reader.readAsText(file);
  });

  songSheetView.addEventListener("click", async (e) => {
    const token = e.target.closest(".chord-token");
    if (!token) return;
    const raw = (token.dataset.chord || token.textContent).replace(/[\[\]]/g, "").trim();
    const localMatch = CHORD_LIBRARY.find((c) => c.name.toLowerCase() === raw.toLowerCase());
    if (localMatch) { strumChord(localMatch.frets); return openChordModal(localMatch); }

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
          strumChord(alternates[0].frets);
          return openChordModal({ name: raw, full: `${normRoot} ${found.suffix}`, frets: alternates[0].frets, alternates });
        }
      }
    }

    const rootOnly = raw.match(/^([A-G][#b]?m?)/);
    const fallback = rootOnly ? CHORD_LIBRARY.find((c) => c.name === rootOnly[1]) : null;
    if (fallback) { strumChord(fallback.frets); openChordModal(fallback); }
  });

  // ---- Song Timeline Player ----
  const PROGRESSIONS = {
    pop: [
      { label: "C", frets: [-1, 3, 2, 0, 1, 0] },
      { label: "G", frets: [3, 2, 0, 0, 0, 3] },
      { label: "Am", frets: [-1, 0, 2, 2, 1, 0] },
      { label: "F", frets: [1, 3, 3, 2, 1, 1] }
    ],
    ballad: [
      { label: "G", frets: [3, 2, 0, 0, 0, 3] },
      { label: "D", frets: [-1, -1, 0, 2, 3, 2] },
      { label: "Em", frets: [0, 2, 2, 0, 0, 0] },
      { label: "C", frets: [-1, 3, 2, 0, 1, 0] }
    ],
    minor: [
      { label: "Am", frets: [-1, 0, 2, 2, 1, 0] },
      { label: "F", frets: [1, 3, 3, 2, 1, 1] },
      { label: "C", frets: [-1, 3, 2, 0, 1, 0] },
      { label: "G", frets: [3, 2, 0, 0, 0, 3] }
    ],
    blues: [
      { label: "E", frets: [0, 2, 2, 1, 0, 0] },
      { label: "A", frets: [-1, 0, 2, 2, 2, 0] },
      { label: "E", frets: [0, 2, 2, 1, 0, 0] },
      { label: "B7", frets: [-1, 2, 1, 2, 0, 2] }
    ]
  };

  const progSelect = document.getElementById("prog-select");
  const progPlayBtn = document.getElementById("prog-play-btn");
  const timelineBlocks = document.getElementById("timeline-blocks");
  let progTimer = null;
  let progIndex = 0;

  function renderTimelineBlocks() {
    timelineBlocks.innerHTML = "";
    PROGRESSIONS[progSelect.value].forEach((chord, idx) => {
      const div = document.createElement("div");
      div.className = "chord-block";
      div.textContent = chord.label;
      div.dataset.idx = idx;
      div.addEventListener("click", () => strumChord(chord.frets));
      timelineBlocks.appendChild(div);
    });
  }

  function stepTimeline() {
    const chords = PROGRESSIONS[progSelect.value];
    const blocks = timelineBlocks.querySelectorAll(".chord-block");
    blocks.forEach((b, i) => b.classList.toggle("active-chord", i === progIndex));
    strumChord(chords[progIndex].frets);
    progIndex = (progIndex + 1) % chords.length;
  }

  function startTimeline() {
    progIndex = 0;
    stepTimeline();
    progTimer = setInterval(stepTimeline, (60 / bpm) * 4 * 1000);
    progPlayBtn.textContent = "Stop Loop";
  }

  function stopTimeline() {
    clearInterval(progTimer);
    progTimer = null;
    timelineBlocks.querySelectorAll(".chord-block").forEach((b) => b.classList.remove("active-chord"));
    progPlayBtn.textContent = "Play Loop";
  }

  progSelect.addEventListener("change", () => {
    renderTimelineBlocks();
    if (progTimer) { stopTimeline(); startTimeline(); }
  });
  progPlayBtn.addEventListener("click", () => (progTimer ? stopTimeline() : startTimeline()));

  // ---- Interactive Vertical Fretboard & Metronome ----
  const TUNINGS = {
    "Standard (EADGBE)": [40, 45, 50, 55, 59, 64],
    "Drop D (DADGBE)": [38, 45, 50, 55, 59, 64],
    "Half Step Down (Eb)": [39, 44, 49, 54, 58, 63],
    "Open G (DGDGBD)": [38, 43, 50, 55, 59, 62]
  };
  const SCALES = {
    "Major (Ionian)": [0, 2, 4, 5, 7, 9, 11],
    "Minor (Aeolian)": [0, 2, 3, 5, 7, 8, 10],
    "Major Pentatonic": [0, 2, 4, 7, 9],
    "Minor Pentatonic": [0, 3, 5, 7, 10],
    "Blues": [0, 3, 5, 6, 7, 10],
    "Dorian": [0, 2, 3, 5, 7, 9, 10],
    "Mixolydian": [0, 2, 4, 5, 7, 9, 10]
  };
  const CHORDS = {
    "Major": [0, 4, 7],
    "Minor": [0, 3, 7],
    "Dominant 7": [0, 4, 7, 10],
    "Major 7": [0, 4, 7, 11],
    "Minor 7": [0, 3, 7, 10],
    "Sus2": [0, 2, 7],
    "Sus4": [0, 5, 7],
    "Power (5)": [0, 7]
  };
  const INTERVAL_NAMES = {
    0: "R", 1: "b2", 2: "2", 3: "b3", 4: "3", 5: "4",
    6: "b5", 7: "5", 8: "b6", 9: "6", 10: "b7", 11: "7"
  };

  const rootSelect = document.getElementById("root-select");
  const modeSelect = document.getElementById("mode-select");
  const patternSelect = document.getElementById("pattern-select");
  const tuningSelect = document.getElementById("tuning-select");
  const showAllCheckbox = document.getElementById("show-all-notes");
  const showIntervalsCheckbox = document.getElementById("show-intervals");
  const activeLabel = document.getElementById("active-label");
  const fretNumbers = document.getElementById("fret-numbers");
  const fretboard = document.getElementById("fretboard");

  const bpmDown = document.getElementById("bpm-down");
  const bpmUp = document.getElementById("bpm-up");
  const bpmDisplay = document.getElementById("bpm-display");
  const bpmSlider = document.getElementById("bpm-slider");
  const tapTempoBtn = document.getElementById("tap-tempo-btn");
  const metroToggle = document.getElementById("metro-toggle");
  const beatDots = document.querySelectorAll(".beat-dot");
  const speedTrainerToggle = document.getElementById("speed-trainer-toggle");

  const INLAY_FRETS = [3, 5, 7, 9, 12];
  let bpm = 100;
  let metroTimer = null;
  let currentBeat = 0;
  let barCount = 0;
  let tapTimes = [];

  function populateSelects() {
    NOTES.forEach((n, i) => {
      const opt = document.createElement("option");
      opt.value = i;
      opt.textContent = n;
      rootSelect.appendChild(opt);
    });
    rootSelect.value = 0;

    Object.keys(TUNINGS).forEach((t) => {
      const opt = document.createElement("option");
      opt.value = t;
      opt.textContent = t;
      tuningSelect.appendChild(opt);
    });
    populatePatterns();
  }

  function populatePatterns() {
    patternSelect.innerHTML = "";
    const src = modeSelect.value === "scale" ? SCALES : CHORDS;
    Object.keys(src).forEach((k) => {
      const opt = document.createElement("option");
      opt.value = k;
      opt.textContent = k;
      patternSelect.appendChild(opt);
    });
  }

  function getActiveIntervals() {
    const src = modeSelect.value === "scale" ? SCALES : CHORDS;
    return src[patternSelect.value] || [];
  }

  function renderFretNumbers() {
    fretNumbers.innerHTML = "";
    for (let f = 0; f <= 12; f++) {
      const div = document.createElement("div");
      div.textContent = f === 0 ? "Open" : f;
      fretNumbers.appendChild(div);
    }
  }

  function renderFretboard() {
    fretboard.innerHTML = "";
    const rootIdx = parseInt(rootSelect.value, 10) || 0;
    const intervals = getActiveIntervals();
    const showAll = showAllCheckbox.checked;
    const showIntervals = showIntervalsCheckbox.checked;
    const stringsLeftToRight = TUNINGS[tuningSelect.value];

    activeLabel.textContent = `${NOTES[rootIdx]} ${patternSelect.value}`;

    for (let f = 0; f <= 12; f++) {
      const row = document.createElement("div");
      row.className = "fret-row";
      if (f === 0) row.classList.add("nut-row");
      if (INLAY_FRETS.includes(f)) row.classList.add("inlay");

      stringsLeftToRight.forEach((openMidi, sIdx) => {
        const midi = openMidi + f;
        const noteIdx = midi % 12;
        const interval = (noteIdx - rootIdx + 12) % 12;
        const isRoot = interval === 0;
        const inPattern = intervals.includes(interval);

        const cell = document.createElement("div");
        cell.className = "fret-cell";
        cell.style.setProperty("--string-gauge", 3.4 - sIdx * 0.45);

        const dot = document.createElement("div");
        dot.className = "note-dot";
        dot.textContent = showIntervals ? INTERVAL_NAMES[interval] : NOTES[noteIdx];

        if (isRoot && intervals.length) dot.classList.add("is-root");
        else if (inPattern) dot.classList.add("in-pattern");
        else if (showAll) dot.classList.add("visible");

        cell.addEventListener("click", () => {
          playNote(midi);
          dot.classList.add("playing");
          setTimeout(() => dot.classList.remove("playing"), 320);
        });

        cell.appendChild(dot);
        row.appendChild(cell);
      });

      fretboard.appendChild(row);
    }
  }

  document.getElementById("play-pattern-btn").addEventListener("click", () => {
    const rootIdx = parseInt(rootSelect.value, 10) || 0;
    const intervals = getActiveIntervals();
    const baseMidi = 48 + rootIdx;
    const isChord = modeSelect.value === "chord";
    const step = isChord ? 75 : 240;
    intervals.forEach((semi, i) => setTimeout(() => playNote(baseMidi + semi), i * step));
    if (!isChord) setTimeout(() => playNote(baseMidi + 12), intervals.length * step);
  });

  document.getElementById("clear-btn").addEventListener("click", () => {
    showAllCheckbox.checked = false;
    showIntervalsCheckbox.checked = false;
    renderFretboard();
  });

  rootSelect.addEventListener("change", renderFretboard);
  modeSelect.addEventListener("change", () => { populatePatterns(); renderFretboard(); });
  patternSelect.addEventListener("change", renderFretboard);
  tuningSelect.addEventListener("change", renderFretboard);
  showAllCheckbox.addEventListener("change", renderFretboard);
  showIntervalsCheckbox.addEventListener("change", renderFretboard);

  function updateBpm(val) {
    bpm = Math.max(40, Math.min(220, Math.round(val)));
    bpmDisplay.textContent = `${bpm} BPM`;
    bpmSlider.value = bpm;
    if (metroTimer) { stopMetro(); startMetro(); }
    if (progTimer) { stopTimeline(); startTimeline(); }
  }

  function tick() {
    beatDots.forEach((d, i) => {
      d.classList.remove("active", "accent-beat");
      if (i === currentBeat) d.classList.add(i === 0 ? "accent-beat" : "active");
    });
    playClick(currentBeat === 0);
    if (currentBeat === 3 && speedTrainerToggle && speedTrainerToggle.checked) {
      barCount++;
      if (barCount % 4 === 0) updateBpm(bpm + 2);
    }
    currentBeat = (currentBeat + 1) % 4;
  }

  function startMetro() {
    currentBeat = 0;
    barCount = 0;
    tick();
    metroTimer = setInterval(tick, (60 / bpm) * 1000);
    metroToggle.textContent = "Stop";
  }

  function stopMetro() {
    clearInterval(metroTimer);
    metroTimer = null;
    beatDots.forEach((d) => d.classList.remove("active", "accent-beat"));
    metroToggle.textContent = "Start";
  }

  bpmDown.addEventListener("click", () => updateBpm(bpm - 1));
  bpmUp.addEventListener("click", () => updateBpm(bpm + 1));
  bpmSlider.addEventListener("input", (e) => updateBpm(parseInt(e.target.value, 10)));
  metroToggle.addEventListener("click", () => (metroTimer ? stopMetro() : startMetro()));
  tapTempoBtn.addEventListener("click", () => {
    const now = performance.now();
    if (tapTimes.length && now - tapTimes[tapTimes.length - 1] > 2000) tapTimes = [];
    tapTimes.push(now);
    if (tapTimes.length > 5) tapTimes.shift();
    if (tapTimes.length >= 2) {
      let sum = 0;
      for (let i = 1; i < tapTimes.length; i++) sum += tapTimes[i] - tapTimes[i - 1];
      updateBpm(60000 / (sum / (tapTimes.length - 1)));
    }
  });

  // ---- Strumming Guide ----
  const STRUMS = {
    island: ["↓", "·", "↓", "↑", "·", "↑", "↓", "↑"],
    pop:    ["↓", "·", "↓", "↓", "↑", "·", "↓", "↑"],
    ballad: ["↓", "·", "↓", "↑", "·", "↑", "↓", "↑"],
    folk:   ["↓", "·", "↓", "↑", "↓", "·", "↓", "↑"]
  };
  const strumSelect = document.getElementById("strum-select");
  const strumDisplay = document.getElementById("strum-display");

  function renderStrum() {
    if (!strumDisplay || !strumSelect) return;
    strumDisplay.innerHTML = "";
    (STRUMS[strumSelect.value] || []).forEach((step) => {
      const div = document.createElement("div");
      div.className = "strum-step";
      div.textContent = step;
      strumDisplay.appendChild(div);
    });
  }
  if (strumSelect) strumSelect.addEventListener("change", renderStrum);

  // ---- 1-Minute Chord Change Challenge ----
  const challengeStartBtn = document.getElementById("challenge-start-btn");
  const challengeTapBtn = document.getElementById("challenge-tap-btn");
  const challengeTimerEl = document.getElementById("challenge-timer");
  const challengeCountEl = document.getElementById("challenge-count");
  let chInterval = null;
  let chTime = 60;
  let chCount = 0;

  if (challengeStartBtn) {
    challengeStartBtn.addEventListener("click", () => {
      clearInterval(chInterval);
      chTime = 60;
      chCount = 0;
      challengeTimerEl.textContent = "60s";
      challengeCountEl.textContent = "0";
      challengeTapBtn.disabled = false;
      chInterval = setInterval(() => {
        chTime--;
        challengeTimerEl.textContent = `${chTime}s`;
        if (chTime <= 0) {
          clearInterval(chInterval);
          challengeTapBtn.disabled = true;
        }
      }, 1000);
    });
  }
  if (challengeTapBtn) {
    challengeTapBtn.addEventListener("click", () => {
      chCount++;
      challengeCountEl.textContent = `${chCount}`;
    });
  }

  // ---- Smart Auto Tuner (GuitarTuna-style Bubble) ----
  const tunerToggleBtn = document.getElementById("tuner-toggle-btn");
  const tunerNoteEl = document.getElementById("tuner-note");
  const tunerFreqEl = document.getElementById("tuner-freq");
  const tunerStatusEl = document.getElementById("tuner-status");
  const gtBubble = document.getElementById("gt-bubble");
  const stringBtns = document.querySelectorAll(".string-btn");

  let tunerStream = null;
  let tunerAnalyser = null;
  let tunerRaf = null;
  let tunerRunning = false;

  stringBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const midi = parseInt(btn.dataset.midi, 10);
      playNote(midi, 1.4);
      stringBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      setTimeout(() => btn.classList.remove("active"), 1200);
    });
  });

  function autoCorrelate(buf, sampleRate) {
    let size = buf.length;
    let rms = 0;
    for (let i = 0; i < size; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / size);
    if (rms < 0.015) return -1;

    let r1 = 0;
    let r2 = size - 1;
    const thres = 0.2;
    for (let i = 0; i < size / 2; i++) {
      if (Math.abs(buf[i]) < thres) { r1 = i; break; }
    }
    for (let i = 1; i < size / 2; i++) {
      if (Math.abs(buf[size - i]) < thres) { r2 = size - i; break; }
    }

    const slice = buf.slice(r1, r2);
    size = slice.length;
    const c = new Float32Array(size);
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size - i; j++) {
        c[i] += slice[j] * slice[j + i];
      }
    }

    let d = 0;
    while (c[d] > c[d + 1]) d++;
    let maxval = -1;
    let maxpos = -1;
    for (let i = d; i < size; i++) {
      if (c[i] > maxval) { maxval = c[i]; maxpos = i; }
    }
    if (maxpos <= 0) return -1;
    return sampleRate / maxpos;
  }

  function updateTuner() {
    if (!tunerRunning || !tunerAnalyser) return;
    const buf = new Float32Array(tunerAnalyser.fftSize);
    tunerAnalyser.getFloatTimeDomainData(buf);
    const freq = autoCorrelate(buf, audioCtx.sampleRate);

    if (freq > 60 && freq < 1000) {
      const midiFloat = 12 * (Math.log(freq / 440) / Math.log(2)) + 69;
      const midiRound = Math.round(midiFloat);
      const cents = Math.round((midiFloat - midiRound) * 100);
      const noteName = NOTES[((midiRound % 12) + 12) % 12];
      const octave = Math.floor(midiRound / 12) - 1;

      tunerNoteEl.textContent = `${noteName}${octave}`;
      tunerFreqEl.textContent = `${freq.toFixed(1)} Hz`;

      if (gtBubble) {
        const pct = Math.max(8, Math.min(92, 50 + cents * 0.8));
        gtBubble.style.left = `${pct}%`;
        gtBubble.textContent = noteName;
        gtBubble.classList.remove("in-tune", "sharp", "flat");
      }

      tunerStatusEl.classList.remove("in-tune", "sharp", "flat");
      if (Math.abs(cents) <= 5) {
        tunerStatusEl.textContent = "In Tune ✓";
        tunerStatusEl.classList.add("in-tune");
        if (gtBubble) gtBubble.classList.add("in-tune");
      } else if (cents > 5) {
        tunerStatusEl.textContent = `Sharp (+${cents} cents) — Tune down`;
        tunerStatusEl.classList.add("sharp");
        if (gtBubble) gtBubble.classList.add("sharp");
      } else {
        tunerStatusEl.textContent = `Flat (${cents} cents) — Tune up`;
        tunerStatusEl.classList.add("flat");
        if (gtBubble) gtBubble.classList.add("flat");
      }

      stringBtns.forEach((b) => {
        const m = parseInt(b.dataset.midi, 10);
        b.classList.toggle("detected", m === midiRound);
      });
    }

    tunerRaf = requestAnimationFrame(updateTuner);
  }

  async function startTuner() {
    try {
      ensureAudio();
      tunerStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const source = audioCtx.createMediaStreamSource(tunerStream);
      tunerAnalyser = audioCtx.createAnalyser();
      tunerAnalyser.fftSize = 2048;
      source.connect(tunerAnalyser);
      tunerRunning = true;
      progress.usedTuner = true;
      saveProgress(progress);
      tunerToggleBtn.textContent = "Stop Mic";
      tunerStatusEl.textContent = "Listening… pluck a string";
      updateTuner();
    } catch (err) {
      tunerStatusEl.textContent = "Mic permission denied";
    }
  }

  function stopTuner() {
    tunerRunning = false;
    if (tunerRaf) cancelAnimationFrame(tunerRaf);
    if (tunerStream) {
      tunerStream.getTracks().forEach((t) => t.stop());
      tunerStream = null;
    }
    tunerToggleBtn.textContent = "Start Mic";
    tunerStatusEl.textContent = "Mic stopped";
    tunerStatusEl.classList.remove("in-tune", "sharp", "flat");
    if (gtBubble) {
      gtBubble.style.left = "50%";
      gtBubble.textContent = "--";
      gtBubble.classList.remove("in-tune", "sharp", "flat");
    }
    stringBtns.forEach((b) => b.classList.remove("detected"));
  }

  tunerToggleBtn.addEventListener("click", () => {
    if (tunerRunning) stopTuner();
    else startTuner();
  });

  // ---- Progress & Stats Rendering ----
  const statTotalMinsEl = document.getElementById("stat-total-mins");
  const statStreakEl = document.getElementById("stat-streak");
  const statBadgesEl = document.getElementById("stat-badges");
  const weeklyChartEl = document.getElementById("weekly-chart");
  const weeklyTotalLabelEl = document.getElementById("weekly-total-label");
  const badgesGridEl = document.getElementById("badges-grid");

  function renderStats() {
    statTotalMinsEl.textContent = progress.totalMins || 0;
    statStreakEl.textContent = `${progress.streak}d`;

    const days = [];
    let weeklyTotal = 0;
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const val = progress.history[key] || 0;
      weeklyTotal += val;
      days.push({ label: DAY_LABELS[d.getDay()], val, isToday: i === 0 });
    }

    const maxVal = Math.max(30, ...days.map((d) => d.val));
    weeklyTotalLabelEl.textContent = `${weeklyTotal} mins`;
    weeklyChartEl.innerHTML = "";
    days.forEach((d) => {
      const pct = Math.round((d.val / maxVal) * 100);
      const col = document.createElement("div");
      col.className = "bar-col";
      col.innerHTML = `
        <span class="bar-val">${d.val > 0 ? d.val : ""}</span>
        <div class="bar-track">
          <div class="bar-fill" style="height: ${pct}%"></div>
        </div>
        <span class="bar-day ${d.isToday ? "today" : ""}">${d.label}</span>
      `;
      weeklyChartEl.appendChild(col);
    });

    const BADGES = [
      { icon: "🎸", title: "First Session", desc: "Log 5+ mins", unlocked: (progress.totalMins || 0) >= 5 },
      { icon: "🔥", title: "3-Day Streak", desc: "Practice 3 days", unlocked: progress.streak >= 3 },
      { icon: "🏆", title: "Goal Crusher", desc: "30 mins in a day", unlocked: progress.todayMins >= 30 },
      { icon: "🎵", title: "Chord Explorer", desc: "Play 5 chords", unlocked: (progress.chordsPlayed || 0) >= 5 },
      { icon: "⏱️", title: "60-Min Club", desc: "Log 60 total mins", unlocked: (progress.totalMins || 0) >= 60 },
      { icon: "🎛️", title: "Tuning Pro", desc: "Use Smart Tuner", unlocked: !!progress.usedTuner }
    ];

    const unlockedCount = BADGES.filter((b) => b.unlocked).length;
    statBadgesEl.textContent = `${unlockedCount}/${BADGES.length}`;

    badgesGridEl.innerHTML = "";
    BADGES.forEach((b) => {
      const card = document.createElement("div");
      card.className = `badge-card ${b.unlocked ? "unlocked" : ""}`;
      card.innerHTML = `
        <div class="badge-card-icon">${b.icon}</div>
        <div>
          <h3>${b.title}</h3>
          <p>${b.desc}</p>
        </div>
      `;
      badgesGridEl.appendChild(card);
    });
  }

  // ---- Init ----
  switchTab("home");
  switchLibSubtab("chords");
  renderDashboard();
  renderChordLibrary("beginner");
  renderSongsList();
  renderTimelineBlocks();
  populateSelects();
  renderFretNumbers();
  renderFretboard();
  renderStrum();
  renderStats();
  restoreEditorDraftIfAny();
});
