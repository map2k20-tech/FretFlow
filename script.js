document.addEventListener("DOMContentLoaded", () => {
  const rootSelect = document.getElementById("root-select");
  const modeSelect = document.getElementById("mode-select");
  const patternSelect = document.getElementById("pattern-select");
  const tuningSelect = document.getElementById("tuning-select");
  const showAllNotesCheckbox = document.getElementById("show-all-notes");
  const showIntervalsCheckbox = document.getElementById("show-intervals");
  const playPatternBtn = document.getElementById("play-pattern-btn");
  const clearBtn = document.getElementById("clear-btn");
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

  // Use data/music.js if globals match, otherwise use built-in defaults
  const SAFE_NOTES =
    typeof NOTES !== "undefined" && Array.isArray(NOTES)
      ? NOTES
      : ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

  const SAFE_TUNINGS =
    typeof TUNINGS !== "undefined" && TUNINGS
      ? TUNINGS
      : {
          "Standard (EADGBE)": [40, 45, 50, 55, 59, 64],
          "Drop D (DADGBE)": [38, 45, 50, 55, 59, 64],
          "Half Step Down (Eb)": [39, 44, 49, 54, 58, 63],
          "Open G (DGDGBD)": [38, 43, 50, 55, 59, 62]
        };

  const SAFE_SCALES =
    typeof SCALES !== "undefined" && SCALES
      ? SCALES
      : {
          "Major (Ionian)": [0, 2, 4, 5, 7, 9, 11],
          "Minor (Aeolian)": [0, 2, 3, 5, 7, 8, 10],
          "Major Pentatonic": [0, 2, 4, 7, 9],
          "Minor Pentatonic": [0, 3, 5, 7, 10],
          "Blues": [0, 3, 5, 6, 7, 10],
          "Dorian": [0, 2, 3, 5, 7, 9, 10],
          "Mixolydian": [0, 2, 4, 5, 7, 9, 10]
        };

  const SAFE_CHORDS =
    typeof CHORDS !== "undefined" && CHORDS
      ? CHORDS
      : {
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
    0: "R",
    1: "b2",
    2: "2",
    3: "b3",
    4: "3",
    5: "4",
    6: "b5",
    7: "5",
    8: "b6",
    9: "6",
    10: "b7",
    11: "7"
  };

  const INLAY_FRETS = [3, 5, 7, 9, 12];
  const NUM_FRETS = 12;

  let bpm = 100;
  let metroTimer = null;
  let currentBeat = 0;
  let tapTimes = [];
  let fallbackAudioCtx = null;

  function triggerNote(midi) {
    if (typeof playNote === "function") {
      playNote(midi);
      return;
    }
    // Fallback Web Audio synth
    if (!fallbackAudioCtx) {
      fallbackAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (fallbackAudioCtx.state === "suspended") fallbackAudioCtx.resume();
    const osc = fallbackAudioCtx.createOscillator();
    const gain = fallbackAudioCtx.createGain();
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, fallbackAudioCtx.currentTime);
    gain.gain.setValueAtTime(0.25, fallbackAudioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, fallbackAudioCtx.currentTime + 0.8);
    osc.connect(gain);
    gain.connect(fallbackAudioCtx.destination);
    osc.start();
    osc.stop(fallbackAudioCtx.currentTime + 0.85);
  }

  function triggerClick(isAccent) {
    if (typeof playClick === "function") {
      playClick(isAccent);
      return;
    }
    if (!fallbackAudioCtx) {
      fallbackAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (fallbackAudioCtx.state === "suspended") fallbackAudioCtx.resume();
    const osc = fallbackAudioCtx.createOscillator();
    const gain = fallbackAudioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(isAccent ? 1000 : 750, fallbackAudioCtx.currentTime);
    gain.gain.setValueAtTime(0.3, fallbackAudioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, fallbackAudioCtx.currentTime + 0.05);
    osc.connect(gain);
    gain.connect(fallbackAudioCtx.destination);
    osc.start();
    osc.stop(fallbackAudioCtx.currentTime + 0.06);
  }

  function populateSelects() {
    rootSelect.innerHTML = "";
    SAFE_NOTES.forEach((note, idx) => {
      const opt = document.createElement("option");
      opt.value = idx;
      opt.textContent = note;
      rootSelect.appendChild(opt);
    });
    rootSelect.value = 0; // C

    tuningSelect.innerHTML = "";
    Object.keys(SAFE_TUNINGS).forEach((name) => {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      tuningSelect.appendChild(opt);
    });

    populatePatterns();
  }

  function populatePatterns() {
    patternSelect.innerHTML = "";
    const mode = modeSelect.value;
    const source = mode === "scale" ? SAFE_SCALES : SAFE_CHORDS;

    Object.keys(source).forEach((name) => {
      const opt = document.createElement("option");
      opt.value = name;
      opt.textContent = name;
      patternSelect.appendChild(opt);
    });
  }

  function getActiveIntervals() {
    const mode = modeSelect.value;
    const pattern = patternSelect.value;
    const source = mode === "scale" ? SAFE_SCALES : SAFE_CHORDS;
    const entry = source[pattern];
    if (Array.isArray(entry)) return entry;
    if (entry && Array.isArray(entry.intervals)) return entry.intervals;
    return [];
  }

  function renderFretNumbers() {
    fretNumbers.innerHTML = "";
    for (let f = 0; f <= NUM_FRETS; f++) {
      const div = document.createElement("div");
      div.textContent = f === 0 ? "Open" : f;
      fretNumbers.appendChild(div);
    }
  }

  function renderFretboard() {
    fretboard.innerHTML = "";
    const rootIdx = parseInt(rootSelect.value, 10) || 0;
    const intervals = getActiveIntervals();
    const showAll = showAllNotesCheckbox.checked;
    const showIntervals = showIntervalsCheckbox.checked;
    const tuningRaw = SAFE_TUNINGS[tuningSelect.value];
    const tuningNotes = Array.isArray(tuningRaw) ? tuningRaw : [40, 45, 50, 55, 59, 64];

    activeLabel.textContent = `${SAFE_NOTES[rootIdx]} ${patternSelect.value}`;

    const stringsTopDown = [...tuningNotes].reverse();

    stringsTopDown.forEach((openMidi, sIdx) => {
      const row = document.createElement("div");
      row.className = "string-row";
      row.style.setProperty("--string-gauge", 1.2 + sIdx * 0.55);

      for (let f = 0; f <= NUM_FRETS; f++) {
        const midi = openMidi + f;
        const noteIdx = midi % 12;
        const interval = (noteIdx - rootIdx + 12) % 12;
        const isRoot = interval === 0;
        const inPattern = intervals.includes(interval);

        const fretCell = document.createElement("div");
        fretCell.className = "fret";
        if (f === 0) fretCell.classList.add("nut");
        if (INLAY_FRETS.includes(f) && sIdx === 2) {
          fretCell.classList.add("inlay");
        }

        const dot = document.createElement("div");
        dot.className = "note-dot";
        dot.textContent = showIntervals ? INTERVAL_NAMES[interval] : SAFE_NOTES[noteIdx];

        if (isRoot && intervals.length > 0) {
          dot.classList.add("is-root");
        } else if (inPattern) {
          dot.classList.add("in-pattern");
        } else if (showAll) {
          dot.classList.add("visible");
        }

        fretCell.addEventListener("click", () => {
          triggerNote(midi);
          dot.style.transform = "scale(1.2)";
          setTimeout(() => {
            dot.style.transform = "";
          }, 150);
        });

        fretCell.appendChild(dot);
        row.appendChild(fretCell);
      }

      fretboard.appendChild(row);
    });
  }

  function playActivePattern() {
    const rootIdx = parseInt(rootSelect.value, 10) || 0;
    const intervals = getActiveIntervals();
    if (!intervals.length) return;

    const baseMidi = 48 + rootIdx;
    const isChord = modeSelect.value === "chord";
    const stepMs = isChord ? 75 : 260;

    intervals.forEach((semi, i) => {
      setTimeout(() => triggerNote(baseMidi + semi), i * stepMs);
    });

    if (!isChord) {
      setTimeout(() => triggerNote(baseMidi + 12), intervals.length * stepMs);
    }
  }

  function updateBpm(newBpm) {
    bpm = Math.max(40, Math.min(220, Math.round(newBpm)));
    bpmDisplay.textContent = `${bpm} BPM`;
    bpmSlider.value = bpm;
    if (metroTimer) {
      stopMetronome();
      startMetronome();
    }
  }

  function handleTapTempo() {
    const now = performance.now();
    if (tapTimes.length > 0 && now - tapTimes[tapTimes.length - 1] > 2000) {
      tapTimes = [];
    }
    tapTimes.push(now);
    if (tapTimes.length > 5) tapTimes.shift();

    if (tapTimes.length >= 2) {
      let totalDiff = 0;
      for (let i = 1; i < tapTimes.length; i++) {
        totalDiff += tapTimes[i] - tapTimes[i - 1];
      }
      updateBpm(60000 / (totalDiff / (tapTimes.length - 1)));
    }
  }

  function tick() {
    beatDots.forEach((dot, i) => {
      dot.classList.remove("active", "accent-beat");
      if (i === currentBeat) {
        dot.classList.add(i === 0 ? "accent-beat" : "active");
      }
    });
    triggerClick(currentBeat === 0);
    currentBeat = (currentBeat + 1) % 4;
  }

  function startMetronome() {
    currentBeat = 0;
    tick();
    metroTimer = setInterval(tick, (60 / bpm) * 1000);
    metroToggle.textContent = "Stop";
  }

  function stopMetronome() {
    clearInterval(metroTimer);
    metroTimer = null;
    beatDots.forEach((dot) => dot.classList.remove("active", "accent-beat"));
    metroToggle.textContent = "Start";
  }

  rootSelect.addEventListener("change", renderFretboard);
  modeSelect.addEventListener("change", () => {
    populatePatterns();
    renderFretboard();
  });
  patternSelect.addEventListener("change", renderFretboard);
  tuningSelect.addEventListener("change", renderFretboard);
  showAllNotesCheckbox.addEventListener("change", renderFretboard);
  showIntervalsCheckbox.addEventListener("change", renderFretboard);
  playPatternBtn.addEventListener("click", playActivePattern);

  clearBtn.addEventListener("click", () => {
    showAllNotesCheckbox.checked = false;
    showIntervalsCheckbox.checked = false;
    renderFretboard();
  });

  bpmDown.addEventListener("click", () => updateBpm(bpm - 1));
  bpmUp.addEventListener("click", () => updateBpm(bpm + 1));
  bpmSlider.addEventListener("input", (e) => updateBpm(parseInt(e.target.value, 10)));
  tapTempoBtn.addEventListener("click", handleTapTempo);
  metroToggle.addEventListener("click", () => {
    if (metroTimer) stopMetronome();
    else startMetronome();
  });

  populateSelects();
  renderFretNumbers();
  renderFretboard();
});
