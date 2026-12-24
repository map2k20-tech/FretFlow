document.addEventListener("DOMContentLoaded", () => {
  // ---- Audio Engine ----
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

  // ---- Navigation Tabs ----
  const navBtns = document.querySelectorAll(".nav-btn");
  const tabViews = document.querySelectorAll(".tab-view");

  function switchTab(tabName) {
    navBtns.forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
    tabViews.forEach((v) => v.classList.toggle("active", v.id === `tab-${tabName}`));
    if (tabName === "stats") renderStats();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  navBtns.forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  // ---- LocalStorage Progress (Local Date) ----
  const STORAGE_KEY = "fretflow_progress_v2";
  const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  function getLocalDateStr(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  const todayStr = getLocalDateStr();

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
    const yesterday = getLocalDateStr(new Date(Date.now() - 86400000));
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

  document.querySelectorAll(".lesson-card[data-goto-tab]").forEach((card) => {
    card.addEventListener("click", () => {
      const target = card.dataset.gotoTab;
      if (card.dataset.filter) {
        switchLibSubtab("chords");
        setDifficulty(card.dataset.filter);
      }
      switchTab(target);
    });
  });

  // ---- Library Sub-Tab Switch ----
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
  }

  subtabChordsBtn.addEventListener("click", () => switchLibSubtab("chords"));
  subtabSongsBtn.addEventListener("click", () => switchLibSubtab("songs"));

  // ---- Chords Library + Alternate Voicings Modal ----
  const STANDARD_OPEN_MIDI = [40, 45, 50, 55, 59, 64];
  const CHORD_LIBRARY = [
    {
      name: "C", full: "C Major", diff: "beginner",
      frets: [-1, 3, 2, 0, 1, 0],
      alternates: [
        { label: "Open (Standard)", frets: [-1, 3, 2, 0, 1, 0] },
        { label: "Barre (3rd fret)", frets: [-1, 3, 5, 5, 5, 3] },
        { label: "High Triad (8th)", frets: [8, 10, 10, 9, 8, 8] }
      ]
    },
    {
      name: "G", full: "G Major", diff: "beginner",
      frets: [3, 2, 0, 0, 0, 3],
      alternates: [
        { label: "Open (3-finger)", frets: [3, 2, 0, 0, 0, 3] },
        { label: "Open (4-finger)", frets: [3, 2, 0, 0, 3, 3] },
        { label: "Barre (3rd fret)", frets: [3, 5, 5, 4, 3, 3] }
      ]
    },
    {
      name: "D", full: "D Major", diff: "beginner",
      frets: [-1, -1, 0, 2, 3, 2],
      alternates: [
        { label: "Open (Standard)", frets: [-1, -1, 0, 2, 3, 2] },
        { label: "A-shape Barre (5th)", frets: [-1, 5, 7, 7, 7, 5] },
        { label: "Compact Triad", frets: [-1, -1, 0, 7, 7, 5] }
      ]
    },
    {
      name: "Em", full: "E Minor", diff: "beginner",
      frets: [0, 2, 2, 0, 0, 0],
      alternates: [
        { label: "Open (Standard)", frets: [0, 2, 2, 0, 0, 0] },
        { label: "Em7 Open", frets: [0, 2, 2, 0, 3, 0] },
        { label: "Barre (7th fret)", frets: [-1, 7, 9, 9, 8, 7] }
      ]
    },
    {
      name: "Am", full: "A Minor", diff: "beginner",
      frets: [-1, 0, 2, 2, 1, 0],
      alternates: [
        { label: "Open (Standard)", frets: [-1, 0, 2, 2, 1, 0] },
        { label: "Barre (5th fret)", frets: [5, 7, 7, 5, 5, 5] },
        { label: "Am7 Open", frets: [-1, 0, 2, 0, 1, 0] }
      ]
    },
    {
      name: "E", full: "E Major", diff: "beginner",
      frets: [0, 2, 2, 1, 0, 0],
      alternates: [
        { label: "Open (Standard)", frets: [0, 2, 2, 1, 0, 0] },
        { label: "Barre (7th fret)", frets: [-1, 7, 9, 9, 9, 7] }
      ]
    },
    {
      name: "F", full: "F Major (Barre)", diff: "intermediate",
      frets: [1, 3, 3, 2, 1, 1],
      alternates: [
        { label: "Full Barre (1st)", frets: [1, 3, 3, 2, 1, 1] },
        { label: "Easy Mini F", frets: [-1, -1, 3, 2, 1, 1] },
        { label: "Fmaj7 Open", frets: [-1, -1, 3, 2, 1, 0] }
      ]
    },
    {
      name: "Bm", full: "B Minor (Barre)", diff: "intermediate",
      frets: [-1, 2, 4, 4, 3, 2],
      alternates: [
        { label: "Full Barre (2nd)", frets: [-1, 2, 4, 4, 3, 2] },
        { label: "Easy Bm (no barre)", frets: [-1, -1, 4, 4, 3, 2] },
        { label: "High Barre (7th)", frets: [7, 9, 9, 7, 7, 7] }
      ]
    },
    {
      name: "Cadd9", full: "C Add 9", diff: "intermediate",
      frets: [-1, 3, 2, 0, 3, 3],
      alternates: [
        { label: "Open Pop Shape", frets: [-1, 3, 2, 0, 3, 3] },
        { label: "Light Open", frets: [-1, 3, 2, 0, 3, 0] }
      ]
    },
    {
      name: "D7", full: "D Dominant 7", diff: "intermediate",
      frets: [-1, -1, 0, 2, 1, 2],
      alternates: [
        { label: "Open (Standard)", frets: [-1, -1, 0, 2, 1, 2] },
        { label: "C7-shape (3rd)", frets: [-1, 5, 4, 5, 3, -1] }
      ]
    },
    {
      name: "Cmaj7", full: "C Major 7", diff: "advanced",
      frets: [-1, 3, 2, 0, 0, 0],
      alternates: [
        { label: "Open (Standard)", frets: [-1, 3, 2, 0, 0, 0] },
        { label: "Barre (3rd fret)", frets: [-1, 3, 5, 4, 5, 3] }
      ]
    },
    {
      name: "F#m7", full: "F# Minor 7", diff: "advanced",
      frets: [2, 4, 2, 2, 2, 2],
      alternates: [
        { label: "Full Barre (2nd)", frets: [2, 4, 2, 2, 2, 2] },
        { label: "Open Ringing", frets: [2, 0, 2, 2, 2, 0] }
      ]
    },
    {
      name: "G13", full: "G13 Voicing", diff: "advanced",
      frets: [3, -1, 3, 4, 5, -1],
      alternates: [
        { label: "Jazz Shell (3rd)", frets: [3, -1, 3, 4, 5, -1] }
      ]
    },
    {
      name: "Am9", full: "A Minor 9", diff: "advanced",
      frets: [-1, 0, 2, 4, 1, 3],
      alternates: [
        { label: "Open Voicing", frets: [-1, 0, 2, 4, 1, 3] },
        { label: "5th Fret Voicing", frets: [5, -1, 5, 5, 5, 7] }
      ]
    }
  ];

  function createChordSVG(frets) {
    const posFrets = frets.filter((f) => f > 0);
    const maxFret = posFrets.length ? Math.max(...posFrets) : 4;
    const minFret = posFrets.length ? Math.min(...posFrets) : 1;
    const baseFret = maxFret <= 4 ? 1 : minFret;

    const w = 110, h = 110, left = 18, top = 22, strGap = 15, fretGap = 18;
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
      if (f === -1) svg += `<text x="${x}" y="13" text-anchor="middle" fill="#94a3b8" font-size="10" font-weight="700">×</text>`;
      else if (f === 0) svg += `<circle cx="${x}" cy="10" r="3.5" fill="none" stroke="#f5b942" stroke-width="1.4"/>`;
      else {
        const y = top + (f - baseFret + 0.5) * fretGap;
        svg += `<circle cx="${x}" cy="${y}" r="5.5" fill="#f5b942"/>`;
      }
    });
    return svg + `</svg>`;
  }

  function strumChord(frets) {
    frets.forEach((f, s) => {
      if (f >= 0) setTimeout(() => playNote(STANDARD_OPEN_MIDI[s] + f, 1.1), s * 42);
    });
  }

  const chordGrid = document.getElementById("chord-grid");
  const diffPills = document.querySelectorAll("#difficulty-pills .pill");
  const chordModal = document.getElementById("chord-modal");
  const modalChordTitle = document.getElementById("modal-chord-title");
  const modalVoicingsGrid = document.getElementById("modal-voicings-grid");
  const closeChordModal = document.getElementById("close-chord-modal");

  function openChordModal(chord) {
    modalChordTitle.textContent = `${chord.name} — Alternate Voicings`;
    modalVoicingsGrid.innerHTML = "";
    const list = chord.alternates || [{ label: chord.full, frets: chord.frets }];
    list.forEach((v) => {
      const card = document.createElement("div");
      card.className = "chord-card";
      card.innerHTML = `<div class="chord-name">${chord.name}</div>${createChordSVG(v.frets)}<div class="chord-sub">${v.label}</div>`;
      card.addEventListener("click", () => {
        strumChord(v.frets);
        progress.chordsPlayed = (progress.chordsPlayed || 0) + 1;
        saveProgress(progress);
      });
      modalVoicingsGrid.appendChild(card);
    });
    chordModal.style.display = "flex";
    strumChord(chord.frets);
  }

  closeChordModal.addEventListener("click", () => { chordModal.style.display = "none"; });
  chordModal.addEventListener("click", (e) => { if (e.target === chordModal) chordModal.style.display = "none"; });

  function renderChordLibrary(diff) {
    chordGrid.innerHTML = "";
    CHORD_LIBRARY.filter((c) => c.diff === diff).forEach((chord) => {
      const card = document.createElement("div");
      card.className = "chord-card";
      card.innerHTML = `<div class="chord-name">${chord.name}</div>${createChordSVG(chord.frets)}<div class="chord-sub">${chord.full} • ${chord.alternates ? chord.alternates.length : 1} shapes</div>`;
      card.addEventListener("click", () => openChordModal(chord));
      chordGrid.appendChild(card);
    });
  }

  function setDifficulty(diff) {
    diffPills.forEach((p) => p.classList.toggle("active", p.dataset.diff === diff));
    renderChordLibrary(diff);
  }

  diffPills.forEach((pill) => {
    pill.addEventListener("click", () => setDifficulty(pill.dataset.diff));
  });

  // ---- Song Library (YouTube + Transpose + Capo + Auto-Scroll + Backup) ----
  const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const FLAT_TO_SHARP = { Db: "C#", Eb: "D#", Gb: "F#", Ab: "G#", Bb: "A#" };
  const SONGS_KEY = "fretflow_songs_v2";

  const newSongBtn = document.getElementById("new-song-btn");
  const songEditorCard = document.getElementById("song-editor-card");
  const songTitleInput = document.getElementById("song-title-input");
  const songArtistInput = document.getElementById("song-artist-input");
  const songYtInput = document.getElementById("song-yt-input");
  const songContentInput = document.getElementById("song-content-input");
  const saveSongBtn = document.getElementById("save-song-btn");
  const cancelSongBtn = document.getElementById("cancel-song-btn");
  const songsListEl = document.getElementById("songs-list");
  const songSearchInput = document.getElementById("song-search-input");
  const exportDataBtn = document.getElementById("export-data-btn");
  const importDataInput = document.getElementById("import-data-input");

  const songReaderCard = document.getElementById("song-reader-card");
  const readerTitleEl = document.getElementById("reader-title");
  const readerArtistEl = document.getElementById("reader-artist");
  const ytEmbedWrap = document.getElementById("yt-embed-wrap");
  const transposeDownBtn = document.getElementById("transpose-down-btn");
  const transposeUpBtn = document.getElementById("transpose-up-btn");
  const transposeValEl = document.getElementById("transpose-val");
  const capoSelect = document.getElementById("capo-select");
  const editSongBtn = document.getElementById("edit-song-btn");
  const deleteSongBtn = document.getElementById("delete-song-btn");
  const scrollToggleBtn = document.getElementById("scroll-toggle-btn");
  const scrollSpeedSlider = document.getElementById("scroll-speed-slider");
  const scrollSpeedVal = document.getElementById("scroll-speed-val");
  const scrollTopBtn = document.getElementById("scroll-top-btn");
  const songSheetView = document.getElementById("song-sheet-view");

  let songs = loadSongs();
  let editingSongId = null;
  let activeSongId = null;
  let transposeSteps = 0;
  let capoFret = 0;
  let scrollTimer = null;

  function loadSongs() {
    try {
      const raw = localStorage.getItem(SONGS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return [
      {
        id: "sample-1",
        title: "Sample Progression",
        artist: "Key of C • Beginner",
        youtubeUrl: "",
        content: "[C]              [G]\nKeep a steady down-up strum\n[Am]             [F]\nTap any [Chord] to view its diagram!\n\n[C]              [G]\nUse Edit to attach a YouTube video\n[Am]             [F]\nTry Transpose, Capo & Auto-Scroll above"
      }
    ];
  }

  function saveSongs() { localStorage.setItem(SONGS_KEY, JSON.stringify(songs)); }

  function extractYouTubeId(url) {
    if (!url) return "";
    const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/);
    return match ? match[1] : "";
  }

  function transposeSingleChord(chord, semitones) {
    if (!semitones) return chord;
    return chord.replace(/^([A-G][#b]?)/, (m) => {
      const norm = FLAT_TO_SHARP[m] || m;
      const idx = NOTES.indexOf(norm);
      return idx === -1 ? m : NOTES[(idx + semitones + 120) % 12];
    });
  }

  function formatChordSheet(text, netShift) {
    const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return escaped.replace(/\[([^\]]+)\]/g, (_, ch) => {
      const shifted = transposeSingleChord(ch.trim(), netShift);
      return `<span class="chord-token">[${shifted}]</span>`;
    });
  }

  function renderActiveSongSheet() {
    const song = songs.find((s) => s.id === activeSongId);
    if (!song) return;
    transposeValEl.textContent = transposeSteps > 0 ? `+${transposeSteps}` : `${transposeSteps}`;
    songSheetView.innerHTML = formatChordSheet(song.content, transposeSteps - capoFret);
  }

  function stopAutoScroll() {
    if (scrollTimer) { clearInterval(scrollTimer); scrollTimer = null; }
    scrollToggleBtn.textContent = "▶ Auto-Scroll";
  }

  function startAutoScroll() {
    stopAutoScroll();
    scrollToggleBtn.textContent = "⏸ Pause Scroll";
    scrollTimer = setInterval(() => {
      const speed = parseInt(scrollSpeedSlider.value, 10) || 2;
      songSheetView.scrollTop += speed * 0.6;
      if (songSheetView.scrollTop + songSheetView.clientHeight >= songSheetView.scrollHeight - 2) {
        stopAutoScroll();
      }
    }, 35);
  }

  function openSongReader(songId) {
    const song = songs.find((s) => s.id === songId);
    if (!song) return;
    activeSongId = song.id;
    transposeSteps = 0;
    capoFret = 0;
    capoSelect.value = "0";
    stopAutoScroll();
    songEditorCard.style.display = "none";
    songReaderCard.style.display = "flex";
    readerTitleEl.textContent = song.title;
    readerArtistEl.textContent = song.artist || "";
    const ytId = extractYouTubeId(song.youtubeUrl);
    if (ytId) {
      ytEmbedWrap.style.display = "block";
      ytEmbedWrap.innerHTML = `<iframe src="https://www.youtube.com/embed/${ytId}" allowfullscreen></iframe>`;
    } else {
      ytEmbedWrap.style.display = "none";
      ytEmbedWrap.innerHTML = "";
    }
    renderActiveSongSheet();
    songSheetView.scrollTop = 0;
  }

  function renderSongsList() {
    songsListEl.innerHTML = "";
    if (!songs.length) {
      songsListEl.innerHTML = `<div class="empty-songs">No saved songs yet. Tap <strong>+ New Song</strong> to add lyrics, chords &amp; a YouTube link.</div>`;
      return;
    }
    songs.forEach((song) => {
      const card = document.createElement("div");
      card.className = "lesson-card";
      const hasYt = extractYouTubeId(song.youtubeUrl) ? " • YouTube" : "";
      card.innerHTML = `<div class="lesson-icon">♪</div><div class="lesson-meta"><h3>${song.title}</h3><p>${song.artist || "Custom chord sheet"}${hasYt}</p></div><span class="chevron">›</span>`;
      card.addEventListener("click", () => openSongReader(song.id));
      songsListEl.appendChild(card);
    });
  }

  songSheetView.addEventListener("click", (e) => {
    const token = e.target.closest(".chord-token");
    if (!token) return;
    const raw = token.textContent.replace(/[\[\]]/g, "").trim();
    const match = CHORD_LIBRARY.find((c) => c.name.toLowerCase() === raw.toLowerCase());
    if (match) return openChordModal(match);
    const rootOnly = raw.match(/^([A-G][#b]?m?)/);
    const fallback = rootOnly ? CHORD_LIBRARY.find((c) => c.name === rootOnly[1]) : null;
    if (fallback) openChordModal(fallback);
  });

  songSearchInput.addEventListener("input", () => {
    const q = songSearchInput.value.trim().toLowerCase();
    songsListEl.querySelectorAll(".lesson-card").forEach((card) => {
      card.style.display = card.textContent.toLowerCase().includes(q) ? "flex" : "none";
    });
  });

  exportDataBtn.addEventListener("click", () => {
    const backup = { progress, songs, exportedAt: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fretflow-backup-${todayStr}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  importDataInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (Array.isArray(data.songs)) { songs = data.songs; saveSongs(); renderSongsList(); }
        if (data.progress) { Object.assign(progress, data.progress); saveProgress(progress); renderDashboard(); renderStats(); }
        alert("Backup restored!");
      } catch { alert("Invalid backup file."); }
    };
    reader.readAsText(file);
  });

  transposeDownBtn.addEventListener("click", () => { transposeSteps -= 1; renderActiveSongSheet(); });
  transposeUpBtn.addEventListener("click", () => { transposeSteps += 1; renderActiveSongSheet(); });
  capoSelect.addEventListener("change", () => { capoFret = parseInt(capoSelect.value, 10) || 0; renderActiveSongSheet(); });
  newSongBtn.addEventListener("click", () => {
    editingSongId = null; stopAutoScroll();
    songTitleInput.value = ""; songArtistInput.value = ""; songYtInput.value = ""; songContentInput.value = "";
    songEditorCard.style.display = "flex"; songReaderCard.style.display = "none";
  });
  cancelSongBtn.addEventListener("click", () => { songEditorCard.style.display = "none"; });
  saveSongBtn.addEventListener("click", () => {
    const title = songTitleInput.value.trim(), artist = songArtistInput.value.trim(), youtubeUrl = songYtInput.value.trim(), content = songContentInput.value.trim();
    if (!title || !content) return;
    if (editingSongId) {
      const idx = songs.findIndex((s) => s.id === editingSongId);
      if (idx !== -1) songs[idx] = { ...songs[idx], title, artist, youtubeUrl, content };
    } else {
      const newSong = { id: `song-${Date.now()}`, title, artist, youtubeUrl, content };
      songs.unshift(newSong); activeSongId = newSong.id;
    }
    saveSongs(); renderSongsList(); songEditorCard.style.display = "none";
    if (activeSongId) openSongReader(activeSongId);
  });
  editSongBtn.addEventListener("click", () => {
    const song = songs.find((s) => s.id === activeSongId); if (!song) return;
    stopAutoScroll(); editingSongId = song.id;
    songTitleInput.value = song.title; songArtistInput.value = song.artist || ""; songYtInput.value = song.youtubeUrl || ""; songContentInput.value = song.content;
    songReaderCard.style.display = "none"; songEditorCard.style.display = "flex";
  });
  deleteSongBtn.addEventListener("click", () => {
    if (!activeSongId) return; stopAutoScroll();
    songs = songs.filter((s) => s.id !== activeSongId); activeSongId = null;
    saveSongs(); songReaderCard.style.display = "none"; ytEmbedWrap.innerHTML = ""; renderSongsList();
  });
  scrollToggleBtn.addEventListener("click", () => (scrollTimer ? stopAutoScroll() : startAutoScroll()));
  scrollSpeedSlider.addEventListener("input", () => { scrollSpeedVal.textContent = scrollSpeedSlider.value; });
  scrollTopBtn.addEventListener("click", () => { stopAutoScroll(); songSheetView.scrollTop = 0; });

  // ---- Song Timeline Player ----
  const PROGRESSIONS = {
    pop:    [{ label: "C", frets: [-1, 3, 2, 0, 1, 0] }, { label: "G", frets: [3, 2, 0, 0, 0, 3] }, { label: "Am", frets: [-1, 0, 2, 2, 1, 0] }, { label: "F", frets: [1, 3, 3, 2, 1, 1] }],
    ballad: [{ label: "G", frets: [3, 2, 0, 0, 0, 3] }, { label: "D", frets: [-1, -1, 0, 2, 3, 2] }, { label: "Em", frets: [0, 2, 2, 0, 0, 0] }, { label: "C", frets: [-1, 3, 2, 0, 1, 0] }],
    minor:  [{ label: "Am", frets: [-1, 0, 2, 2, 1, 0] }, { label: "F", frets: [1, 3, 3, 2, 1, 1] }, { label: "C", frets: [-1, 3, 2, 0, 1, 0] }, { label: "G", frets: [3, 2, 0, 0, 0, 3] }],
    blues:  [{ label: "E", frets: [0, 2, 2, 1, 0, 0] }, { label: "A", frets: [-1, 0, 2, 2, 2, 0] }, { label: "E", frets: [0, 2, 2, 1, 0, 0] }, { label: "B7", frets: [-1, 2, 1, 2, 0, 2] }]
  };
  const progSelect = document.getElementById("prog-select");
  const progPlayBtn = document.getElementById("prog-play-btn");
  const timelineBlocks = document.getElementById("timeline-blocks");
  let progTimer = null, progIndex = 0, bpm = 100;

  function renderTimelineBlocks() {
    timelineBlocks.innerHTML = "";
    PROGRESSIONS[progSelect.value].forEach((ch) => {
      const div = document.createElement("div");
      div.className = "chord-block"; div.textContent = ch.label;
      div.addEventListener("click", () => strumChord(ch.frets));
      timelineBlocks.appendChild(div);
    });
  }
  function stepTimeline() {
    const chords = PROGRESSIONS[progSelect.value];
    timelineBlocks.querySelectorAll(".chord-block").forEach((b, i) => b.classList.toggle("active-chord", i === progIndex));
    strumChord(chords[progIndex].frets);
    progIndex = (progIndex + 1) % chords.length;
  }
  function startTimeline() { progIndex = 0; stepTimeline(); progTimer = setInterval(stepTimeline, (60 / bpm) * 4 * 1000); progPlayBtn.textContent = "Stop Loop"; }
  function stopTimeline() { clearInterval(progTimer); progTimer = null; timelineBlocks.querySelectorAll(".chord-block").forEach((b) => b.classList.remove("active-chord")); progPlayBtn.textContent = "Play Loop"; }
  progSelect.addEventListener("change", () => { renderTimelineBlocks(); if (progTimer) { stopTimeline(); startTimeline(); } });
  progPlayBtn.addEventListener("click", () => (progTimer ? stopTimeline() : startTimeline()));

  // ---- Interactive Vertical Fretboard (Blinking Play Pattern) ----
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
    "Major": [0, 4, 7], "Minor": [0, 3, 7], "Dominant 7": [0, 4, 7, 10],
    "Major 7": [0, 4, 7, 11], "Minor 7": [0, 3, 7, 10], "Sus2": [0, 2, 7],
    "Sus4": [0, 5, 7], "Power (5)": [0, 7]
  };
  const INTERVAL_NAMES = { 0: "R", 1: "b2", 2: "2", 3: "b3", 4: "3", 5: "4", 6: "b5", 7: "5", 8: "b6", 9: "6", 10: "b7", 11: "7" };

  const rootSelect = document.getElementById("root-select");
  const modeSelect = document.getElementById("mode-select");
  const patternSelect = document.getElementById("pattern-select");
  const tuningSelect = document.getElementById("tuning-select");
  const showAllCheckbox = document.getElementById("show-all-notes");
  const showIntervalsCheckbox = document.getElementById("show-intervals");
  const activeLabel = document.getElementById("active-label");
  const fretNumbers = document.getElementById("fret-numbers");
  const fretboard = document.getElementById("fretboard");
  const INLAY_FRETS = [3, 5, 7, 9, 12];

  function populateSelects() {
    NOTES.forEach((n, i) => { const o = document.createElement("option"); o.value = i; o.textContent = n; rootSelect.appendChild(o); });
    rootSelect.value = 0;
    Object.keys(TUNINGS).forEach((t) => { const o = document.createElement("option"); o.value = t; o.textContent = t; tuningSelect.appendChild(o); });
    populatePatterns();
  }
  function populatePatterns() {
    patternSelect.innerHTML = "";
    const src = modeSelect.value === "scale" ? SCALES : CHORDS;
    Object.keys(src).forEach((k) => { const o = document.createElement("option"); o.value = k; o.textContent = k; patternSelect.appendChild(o); });
  }
  function getActiveIntervals() {
    const src = modeSelect.value === "scale" ? SCALES : CHORDS;
    return src[patternSelect.value] || [];
  }
  function renderFretNumbers() {
    fretNumbers.innerHTML = "";
    for (let f = 0; f <= 12; f++) { const d = document.createElement("div"); d.textContent = f === 0 ? "Open" : f; fretNumbers.appendChild(d); }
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
        const cell = document.createElement("div");
        cell.className = "fret-cell";
        cell.style.setProperty("--string-gauge", 3.4 - sIdx * 0.45);

        const dot = document.createElement("div");
        dot.className = "note-dot";
        dot.dataset.noteIdx = noteIdx;
        dot.textContent = showIntervals ? INTERVAL_NAMES[interval] : NOTES[noteIdx];
        if (interval === 0 && intervals.length) dot.classList.add("is-root");
        else if (intervals.includes(interval)) dot.classList.add("in-pattern");
        else if (showAll) dot.classList.add("visible");

        cell.addEventListener("click", () => {
          playNote(midi);
          dot.classList.remove("playing"); void dot.offsetWidth; dot.classList.add("playing");
          setTimeout(() => dot.classList.remove("playing"), 360);
        });
        cell.appendChild(dot); row.appendChild(cell);
      });
      fretboard.appendChild(row);
    }
  }

  document.getElementById("play-pattern-btn").addEventListener("click", () => {
    const rootIdx = parseInt(rootSelect.value, 10) || 0;
    const intervals = getActiveIntervals();
    const baseMidi = 48 + rootIdx;
    const isChord = modeSelect.value === "chord";
    const step = isChord ? 90 : 280;
    const blinkNote = (nIdx) => {
      document.querySelectorAll("#fretboard .note-dot").forEach((dot) => {
        if (parseInt(dot.dataset.noteIdx, 10) === nIdx) {
          dot.classList.remove("playing"); void dot.offsetWidth; dot.classList.add("playing");
          setTimeout(() => dot.classList.remove("playing"), 360);
        }
      });
    };
    intervals.forEach((semi, i) => setTimeout(() => { playNote(baseMidi + semi); blinkNote((baseMidi + semi) % 12); }, i * step));
    if (!isChord) setTimeout(() => { playNote(baseMidi + 12); blinkNote((baseMidi + 12) % 12); }, intervals.length * step);
  });

  document.getElementById("clear-btn").addEventListener("click", () => { showAllCheckbox.checked = false; showIntervalsCheckbox.checked = false; renderFretboard(); });
  rootSelect.addEventListener("change", renderFretboard);
  modeSelect.addEventListener("change", () => { populatePatterns(); renderFretboard(); });
  patternSelect.addEventListener("change", renderFretboard);
  tuningSelect.addEventListener("change", renderFretboard);
  showAllCheckbox.addEventListener("change", renderFretboard);
  showIntervalsCheckbox.addEventListener("change", renderFretboard);

  // ---- Metronome + Speed Trainer + Strumming Guide + 60s Challenge ----
  const bpmDown = document.getElementById("bpm-down");
  const bpmUp = document.getElementById("bpm-up");
  const bpmDisplay = document.getElementById("bpm-display");
  const bpmSlider = document.getElementById("bpm-slider");
  const tapTempoBtn = document.getElementById("tap-tempo-btn");
  const metroToggle = document.getElementById("metro-toggle");
  const beatDots = document.querySelectorAll(".beat-dot");
  const speedTrainerToggle = document.getElementById("speed-trainer-toggle");
  let metroTimer = null, currentBeat = 0, barCount = 0, tapTimes = [];

  function updateBpm(val) {
    bpm = Math.max(40, Math.min(220, Math.round(val)));
    bpmDisplay.textContent = `${bpm} BPM`; bpmSlider.value = bpm;
    if (metroTimer) { stopMetro(); startMetro(); }
    if (progTimer) { stopTimeline(); startTimeline(); }
  }
  function tick() {
    beatDots.forEach((d, i) => { d.classList.remove("active", "accent-beat"); if (i === currentBeat) d.classList.add(i === 0 ? "accent-beat" : "active"); });
    playClick(currentBeat === 0);
    if (currentBeat === 0) {
      barCount += 1;
      if (speedTrainerToggle.checked && barCount > 1 && (barCount - 1) % 4 === 0 && bpm < 220) {
        updateBpm(bpm + 2);
      }
    }
    currentBeat = (currentBeat + 1) % 4;
  }
  function startMetro() { currentBeat = 0; barCount = 0; tick(); metroTimer = setInterval(tick, (60 / bpm) * 1000); metroToggle.textContent = "Stop"; }
  function stopMetro() { clearInterval(metroTimer); metroTimer = null; beatDots.forEach((d) => d.classList.remove("active", "accent-beat")); metroToggle.textContent = "Start"; }
  bpmDown.addEventListener("click", () => updateBpm(bpm - 1));
  bpmUp.addEventListener("click", () => updateBpm(bpm + 1));
  bpmSlider.addEventListener("input", (e) => updateBpm(parseInt(e.target.value, 10)));
  metroToggle.addEventListener("click", () => (metroTimer ? stopMetro() : startMetro()));
  tapTempoBtn.addEventListener("click", () => {
    const now = performance.now();
    if (tapTimes.length && now - tapTimes[tapTimes.length - 1] > 2000) tapTimes = [];
    tapTimes.push(now); if (tapTimes.length > 5) tapTimes.shift();
    if (tapTimes.length >= 2) {
      let sum = 0; for (let i = 1; i < tapTimes.length; i++) sum += tapTimes[i] - tapTimes[i - 1];
      updateBpm(60000 / (sum / (tapTimes.length - 1)));
    }
  });

  const STRUM_PATTERNS = {
    island: ["↓", "·", "↓", "↑", "·", "↑", "↓", "↑"],
    pop:    ["↓", "·", "↓", "·", "↓", "↑", "↓", "↑"],
    ballad: ["↓", "·", "↓", "↑", "·", "↑", "↓", "↑"],
    folk:   ["↓", "·", "↓", "↑", "↓", "·", "↓", "↑"]
  };
  const strumSelect = document.getElementById("strum-select");
  const strumDisplay = document.getElementById("strum-display");
  function renderStrumPattern() {
    strumDisplay.innerHTML = "";
    STRUM_PATTERNS[strumSelect.value].forEach((sym) => {
      const div = document.createElement("div"); div.className = "strum-step"; div.textContent = sym; strumDisplay.appendChild(div);
    });
  }
  strumSelect.addEventListener("change", renderStrumPattern);

  const challengeStartBtn = document.getElementById("challenge-start-btn");
  const challengeTapBtn = document.getElementById("challenge-tap-btn");
  const challengeTimerEl = document.getElementById("challenge-timer");
  const challengeCountEl = document.getElementById("challenge-count");
  let chTimer = null, chSecs = 60, chCount = 0;
  challengeStartBtn.addEventListener("click", () => {
    if (chTimer) clearInterval(chTimer);
    chSecs = 60; chCount = 0; challengeCountEl.textContent = "0"; challengeTimerEl.textContent = "60s";
    challengeTapBtn.disabled = false; challengeStartBtn.textContent = "Restart";
    chTimer = setInterval(() => {
      chSecs -= 1; challengeTimerEl.textContent = `${chSecs}s`;
      if (chSecs <= 0) { clearInterval(chTimer); chTimer = null; challengeTapBtn.disabled = true; challengeStartBtn.textContent = "Start 60s"; }
    }, 1000);
  });
  challengeTapBtn.addEventListener("click", () => { chCount += 1; challengeCountEl.textContent = chCount; playClick(chCount % 4 === 0); });

  // ---- Smart Auto Tuner ----
  const GUITAR_STRINGS = [
    { name: "E2", label: "E", freq: 82.41, midi: 40 },
    { name: "A2", label: "A", freq: 110.0, midi: 45 },
    { name: "D3", label: "D", freq: 146.83, midi: 50 },
    { name: "G3", label: "G", freq: 196.0, midi: 55 },
    { name: "B3", label: "B", freq: 246.94, midi: 59 },
    { name: "E4", label: "E", freq: 329.63, midi: 64 }
  ];
  const tunerToggleBtn = document.getElementById("tuner-toggle-btn");
  const tunerNoteEl = document.getElementById("tuner-note");
  const tunerFreqEl = document.getElementById("tuner-freq");
  const tunerStatusEl = document.getElementById("tuner-status");
  const gtBubble = document.getElementById("gt-bubble");
  const autoToggle = document.getElementById("tuner-auto-toggle");
  const stringBtns = document.querySelectorAll(".string-btn");
  let tunerStream = null, tunerAnalyser = null, tunerRaf = null, tunerRunning = false, lockedString = null;

  stringBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const midi = parseInt(btn.dataset.midi, 10);
      playNote(midi, 1.4);
      if (!autoToggle.checked) lockedString = GUITAR_STRINGS.find((s) => s.midi === midi) || null;
      stringBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      setTimeout(() => btn.classList.remove("active"), 1200);
    });
  });

  function findClosestString(freq) {
    if (!autoToggle.checked && lockedString) return lockedString;
    let best = GUITAR_STRINGS[0], minDiff = Math.abs(Math.log2(freq / best.freq));
    for (let i = 1; i < GUITAR_STRINGS.length; i++) {
      const diff = Math.abs(Math.log2(freq / GUITAR_STRINGS[i].freq));
      if (diff < minDiff) { minDiff = diff; best = GUITAR_STRINGS[i]; }
    }
    return best;
  }

  function autoCorrelate(buf, sampleRate) {
    let size = buf.length, rms = 0;
    for (let i = 0; i < size; i++) rms += buf[i] * buf[i];
    if (Math.sqrt(rms / size) < 0.015) return -1;
    let r1 = 0, r2 = size - 1, thres = 0.2;
    for (let i = 0; i < size / 2; i++) if (Math.abs(buf[i]) < thres) { r1 = i; break; }
    for (let i = 1; i < size / 2; i++) if (Math.abs(buf[size - i]) < thres) { r2 = size - i; break; }
    const slice = buf.slice(r1, r2); size = slice.length;
    const c = new Float32Array(size);
    for (let i = 0; i < size; i++) for (let j = 0; j < size - i; j++) c[i] += slice[j] * slice[j + i];
    let d = 0; while (c[d] > c[d + 1]) d++;
    let maxval = -1, maxpos = -1;
    for (let i = d; i < size; i++) if (c[i] > maxval) { maxval = c[i]; maxpos = i; }
    return maxpos <= 0 ? -1 : sampleRate / maxpos;
  }

  function updateTuner() {
    if (!tunerRunning || !tunerAnalyser) return;
    const buf = new Float32Array(tunerAnalyser.fftSize);
    tunerAnalyser.getFloatTimeDomainData(buf);
    const freq = autoCorrelate(buf, audioCtx.sampleRate);

    if (freq > 65 && freq < 420) {
      const target = findClosestString(freq);
      const cents = Math.round(1200 * Math.log2(freq / target.freq));
      const clamped = Math.max(-50, Math.min(50, cents));
      gtBubble.textContent = target.label;
      gtBubble.style.left = `${50 + (clamped / 50) * 40}%`;
      gtBubble.classList.remove("in-tune", "sharp", "flat");
      tunerNoteEl.textContent = target.name;
      tunerFreqEl.textContent = `${freq.toFixed(1)} Hz (target ${target.freq.toFixed(1)} Hz)`;
      stringBtns.forEach((b) => b.classList.toggle("detected", b.dataset.name === target.name));

      tunerStatusEl.classList.remove("in-tune", "sharp", "flat");
      if (Math.abs(cents) <= 5) {
        tunerStatusEl.textContent = "In Tune ✓"; tunerStatusEl.classList.add("in-tune"); gtBubble.classList.add("in-tune");
      } else if (cents > 5) {
        tunerStatusEl.textContent = `Too High (+${cents} cents) — Tune down`; tunerStatusEl.classList.add("sharp"); gtBubble.classList.add("sharp");
      } else {
        tunerStatusEl.textContent = `Too Low (${cents} cents) — Tune up`; tunerStatusEl.classList.add("flat"); gtBubble.classList.add("flat");
      }
    }
    tunerRaf = requestAnimationFrame(updateTuner);
  }

  async function startTuner() {
    try {
      ensureAudio();
      tunerStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const source = audioCtx.createMediaStreamSource(tunerStream);
      tunerAnalyser = audioCtx.createAnalyser(); tunerAnalyser.fftSize = 2048;
      source.connect(tunerAnalyser);
      tunerRunning = true; progress.usedTuner = true; saveProgress(progress);
      tunerToggleBtn.textContent = "Stop Mic"; tunerStatusEl.textContent = "Listening… pluck any string";
      updateTuner();
    } catch { tunerStatusEl.textContent = "Mic permission denied"; }
  }
  function stopTuner() {
    tunerRunning = false; if (tunerRaf) cancelAnimationFrame(tunerRaf);
    if (tunerStream) { tunerStream.getTracks().forEach((t) => t.stop()); tunerStream = null; }
    tunerToggleBtn.textContent = "Start Mic"; tunerStatusEl.textContent = "Mic stopped";
    tunerStatusEl.classList.remove("in-tune", "sharp", "flat");
    gtBubble.classList.remove("in-tune", "sharp", "flat"); gtBubble.style.left = "50%"; gtBubble.textContent = "--";
  }
  tunerToggleBtn.addEventListener("click", () => (tunerRunning ? stopTuner() : startTuner()));

  // ---- Stats & Badges ----
  const statTotalMinsEl = document.getElementById("stat-total-mins");
  const statStreakEl = document.getElementById("stat-streak");
  const statBadgesEl = document.getElementById("stat-badges");
  const weeklyChartEl = document.getElementById("weekly-chart");
  const weeklyTotalLabelEl = document.getElementById("weekly-total-label");
  const badgesGridEl = document.getElementById("badges-grid");

  function renderStats() {
    statTotalMinsEl.textContent = progress.totalMins || 0;
    statStreakEl.textContent = `${progress.streak}d`;
    const days = []; let weeklyTotal = 0;
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = getLocalDateStr(d);
      const val = progress.history[key] || 0;
      weeklyTotal += val;
      days.push({ label: DAY_LABELS[d.getDay()], val, isToday: i === 0 });
    }
    const maxVal = Math.max(30, ...days.map((d) => d.val));
    weeklyTotalLabelEl.textContent = `${weeklyTotal} mins`;
    weeklyChartEl.innerHTML = "";
    days.forEach((d) => {
      const pct = Math.round((d.val / maxVal) * 100);
      const col = document.createElement("div"); col.className = "bar-col";
      col.innerHTML = `<span class="bar-val">${d.val > 0 ? d.val : ""}</span><div class="bar-track"><div class="bar-fill" style="height:${pct}%"></div></div><span class="bar-day ${d.isToday ? "today" : ""}">${d.label}</span>`;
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
    statBadgesEl.textContent = `${BADGES.filter((b) => b.unlocked).length}/${BADGES.length}`;
    badgesGridEl.innerHTML = "";
    BADGES.forEach((b) => {
      const card = document.createElement("div"); card.className = `badge-card ${b.unlocked ? "unlocked" : ""}`;
      card.innerHTML = `<div class="badge-card-icon">${b.icon}</div><div><h3>${b.title}</h3><p>${b.desc}</p></div>`;
      badgesGridEl.appendChild(card);
    });
  }

  // ---- Init ----
  renderDashboard();
  renderChordLibrary("beginner");
  renderSongsList();
  renderTimelineBlocks();
  populateSelects();
  renderFretNumbers();
  renderFretboard();
  renderStrumPattern();
  renderStats();
});
