document.addEventListener("DOMContentLoaded", () => {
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

  // ---- LocalStorage Progress, Weekly History & Badges (Phase 3) ----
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
    if (progress.todayMins >= 30) {
      goalStatusEl.textContent = "Daily goal complete! Great work.";
    } else {
      goalStatusEl.textContent = `${30 - progress.todayMins} mins left to hit your goal`;
    }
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
      if (card.dataset.filter) setDifficulty(card.dataset.filter);
      switchTab(target);
    });
  });

  // ---- Chord Library (SVG Diagrams) ----
  const STANDARD_OPEN_MIDI = [40, 45, 50, 55, 59, 64];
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
        const y = top + (relFret - 0.5) * fretGap;
        svg += `<circle cx="${x}" cy="${y}" r="5.5" fill="#f5b942"/>`;
      }
    });
    svg += `</svg>`;
    return svg;
  }

  const chordGrid = document.getElementById("chord-grid");
  const diffPills = document.querySelectorAll("#difficulty-pills .pill");

  function strumChord(frets) {
    frets.forEach((f, s) => {
      if (f >= 0) setTimeout(() => playNote(STANDARD_OPEN_MIDI[s] + f, 1.1), s * 42);
    });
  }

  function renderChordLibrary(diff) {
    chordGrid.innerHTML = "";
    CHORD_LIBRARY.filter((c) => c.diff === diff).forEach((chord) => {
      const card = document.createElement("div");
      card.className = "chord-card";
      card.innerHTML = `
        <div class="chord-name">${chord.name}</div>
        ${createChordSVG(chord.frets)}
        <div class="chord-sub">${chord.full}</div>
      `;
      card.addEventListener("click", () => {
        strumChord(chord.frets);
        progress.chordsPlayed = (progress.chordsPlayed || 0) + 1;
        saveProgress(progress);
      });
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

  // ---- Song Timeline Player (Phase 3) ----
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
    const barMs = (60 / bpm) * 4 * 1000;
    progTimer = setInterval(stepTimeline, barMs);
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
  const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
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

  const INLAY_FRETS = [3, 5, 7, 9, 12];
  let bpm = 100;
  let metroTimer = null;
  let currentBeat = 0;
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
          dot.style.transform = "scale(1.2)";
          setTimeout(() => (dot.style.transform = ""), 140);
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
  modeSelect.addEventListener("change", () => {
    populatePatterns();
    renderFretboard();
  });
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
    currentBeat = (currentBeat + 1) % 4;
  }

  function startMetro() {
    currentBeat = 0;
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

  // ---- Smart Tuner (Phase 2: Web Audio Pitch Detection) ----
  const tunerToggleBtn = document.getElementById("tuner-toggle-btn");
  const tunerNoteEl = document.getElementById("tuner-note");
  const tunerFreqEl = document.getElementById("tuner-freq");
  const tunerStatusEl = document.getElementById("tuner-status");
  const tunerNeedle = document.getElementById("tuner-needle");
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

      const angle = Math.max(-48, Math.min(48, cents * 0.96));
      tunerNeedle.setAttribute("transform", `rotate(${angle} 120 122)`);

      tunerStatusEl.classList.remove("in-tune", "sharp", "flat");
      if (Math.abs(cents) <= 5) {
        tunerStatusEl.textContent = "In Tune ✓";
        tunerStatusEl.classList.add("in-tune");
      } else if (cents > 5) {
        tunerStatusEl.textContent = `Sharp (+${cents} cents) — Tune down`;
        tunerStatusEl.classList.add("sharp");
      } else {
        tunerStatusEl.textContent = `Flat (${cents} cents) — Tune up`;
        tunerStatusEl.classList.add("flat");
      }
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
    tunerNeedle.setAttribute("transform", "rotate(0 120 122)");
  }

  tunerToggleBtn.addEventListener("click", () => {
    if (tunerRunning) stopTuner();
    else startTuner();
  });

  // ---- Progress & Stats Rendering (Phase 3) ----
  const statTotalMinsEl = document.getElementById("stat-total-mins");
  const statStreakEl = document.getElementById("stat-streak");
  const statBadgesEl = document.getElementById("stat-badges");
  const weeklyChartEl = document.getElementById("weekly-chart");
  const weeklyTotalLabelEl = document.getElementById("weekly-total-label");
  const badgesGridEl = document.getElementById("badges-grid");

  function renderStats() {
    statTotalMinsEl.textContent = progress.totalMins || 0;
    statStreakEl.textContent = `${progress.streak}d`;

    // Build last 7 days bar chart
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

    // Achievement Badges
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
  renderDashboard();
  renderChordLibrary("beginner");
  renderTimelineBlocks();
  populateSelects();
  renderFretNumbers();
  renderFretboard();
  renderStats();
});
