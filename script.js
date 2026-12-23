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

  function populateSelects() {
    NOTES.forEach((note, idx) => {
      const opt = document.createElement("option");
      opt.value = idx;
      opt.textContent = note;
      rootSelect.appendChild(opt);
    });
    rootSelect.value = 0; // C

    Object.keys(TUNINGS).forEach((name) => {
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
    const source = mode === "scale" ? SCALES : CHORDS;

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
    const source = mode === "scale" ? SCALES : CHORDS;
    return source[pattern] || [];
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
    const rootIdx = parseInt(rootSelect.value, 10);
    const intervals = getActiveIntervals();
    const showAll = showAllNotesCheckbox.checked;
    const showIntervals = showIntervalsCheckbox.checked;
    const tuningNotes = TUNINGS[tuningSelect.value];

    activeLabel.textContent = `${NOTES[rootIdx]} ${patternSelect.value}`;

    // Render from high e string (top) to low E string (bottom)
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
        dot.textContent = showIntervals ? INTERVAL_NAMES[interval] : NOTES[noteIdx];

        if (isRoot && intervals.length > 0) {
          dot.classList.add("is-root");
        } else if (inPattern) {
          dot.classList.add("in-pattern");
        } else if (showAll) {
          dot.classList.add("visible");
        }

        fretCell.addEventListener("click", () => {
          if (typeof playNote === "function") {
            playNote(midi);
          }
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
    const rootIdx = parseInt(rootSelect.value, 10);
    const intervals = getActiveIntervals();
    if (!intervals.length || typeof playNote !== "function") return;

    const baseMidi = 48 + rootIdx; // C3 octave base
    const isChord = modeSelect.value === "chord";
    const stepMs = isChord ? 75 : 260;

    intervals.forEach((semi, i) => {
      setTimeout(() => {
        playNote(baseMidi + semi);
      }, i * stepMs);
    });

    // Add octave at top for scales
    if (!isChord) {
      setTimeout(() => {
        playNote(baseMidi + 12);
      }, intervals.length * stepMs);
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
      const avgMs = totalDiff / (tapTimes.length - 1);
      updateBpm(60000 / avgMs);
    }
  }

  function tick() {
    beatDots.forEach((dot, i) => {
      dot.classList.remove("active", "accent-beat");
      if (i === currentBeat) {
        dot.classList.add(i === 0 ? "accent-beat" : "active");
      }
    });

    if (typeof playClick === "function") {
      playClick(currentBeat === 0);
    }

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

  // Event listeners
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
