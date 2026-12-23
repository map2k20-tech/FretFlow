// script.js — FretFlow UI, fretboard rendering & metronome logic
(function () {
  const Data = window.FretFlowData;
  const Audio = window.FretFlowAudio;

  const NUM_FRETS = 12;

  // DOM elements
  const rootSelect = document.getElementById("root-select");
  const modeSelect = document.getElementById("mode-select");
  const patternSelect = document.getElementById("pattern-select");
  const tuningSelect = document.getElementById("tuning-select");
  const showAllNotesCheckbox = document.getElementById("show-all-notes");
  const clearBtn = document.getElementById("clear-btn");
  const activeLabel = document.getElementById("active-label");
  const fretboardEl = document.getElementById("fretboard");
  const fretNumbersEl = document.getElementById("fret-numbers");

  // Metronome DOM
  const bpmDisplay = document.getElementById("bpm-display");
  const bpmSlider = document.getElementById("bpm-slider");
  const bpmDown = document.getElementById("bpm-down");
  const bpmUp = document.getElementById("bpm-up");
  const metroToggle = document.getElementById("metro-toggle");
  const beatDots = Array.from(document.querySelectorAll(".beat-dot"));

  let isCleared = false;
  let metroTimer = null;
  let currentBeat = 0;

  // Populate dropdowns
  function initControls() {
    Data.NOTES.forEach((note) => {
      const opt = document.createElement("option");
      opt.value = note;
      opt.textContent = note;
      rootSelect.appendChild(opt);
    });
    rootSelect.value = "C";

    Object.entries(Data.TUNINGS).forEach(([key, tuning]) => {
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = tuning.label;
      tuningSelect.appendChild(opt);
    });
    tuningSelect.value = "standard";

    populatePatterns();
  }

  function populatePatterns() {
    const mode = modeSelect.value;
    const source = mode === "chord" ? Data.CHORDS : Data.SCALES;
    patternSelect.innerHTML = "";

    Object.entries(source).forEach(([key, item]) => {
      const opt = document.createElement("option");
      opt.value = key;
      opt.textContent = item.label;
      patternSelect.appendChild(opt);
    });
  }

  // Render fret numbers (0 to 12)
  function renderFretNumbers() {
    fretNumbersEl.innerHTML = "";
    for (let f = 0; f <= NUM_FRETS; f++) {
      const num = document.createElement("div");
      num.textContent = f === 0 ? "Open" : f;
      fretNumbersEl.appendChild(num);
    }
  }

  // Render fretboard grid
  function renderFretboard() {
    const rootNote = rootSelect.value;
    const mode = modeSelect.value;
    const patternKey = patternSelect.value;
    const tuning = Data.TUNINGS[tuningSelect.value];
    const showAll = showAllNotesCheckbox.checked;

    const patternNotes = isCleared ? [] : Data.getPatternNotes(rootNote, mode, patternKey);
    const source = mode === "chord" ? Data.CHORDS : Data.SCALES;
    const patternLabel = source[patternKey] ? source[patternKey].label : "";

    activeLabel.textContent = isCleared
      ? "Free Play"
      : `${rootNote} ${patternLabel}`;

    fretboardEl.innerHTML = "";

    tuning.strings.forEach((str, stringIdx) => {
      const row = document.createElement("div");
      row.className = "string-row";
      row.style.setProperty("--string-gauge", str.gauge);

      for (let fret = 0; fret <= NUM_FRETS; fret++) {
        const midi = str.midi + fret;
        const noteName = Data.getNoteName(midi);
        const frequency = Data.midiToFrequency(midi);

        const fretEl = document.createElement("div");
        fretEl.className = "fret";
        if (fret === 0) fretEl.classList.add("nut");

        // Place inlay dots on the middle string gap (between strings 3 and 4)
        if (stringIdx === 2 && Data.INLAY_FRETS.includes(fret)) {
          fretEl.classList.add("inlay");
        }

        const dot = document.createElement("span");
        dot.className = "note-dot";
        dot.textContent = noteName;

        const isRoot = !isCleared && noteName === rootNote;
        const inPattern = !isCleared && patternNotes.includes(noteName);

        if (isRoot) {
          dot.classList.add("is-root");
        } else if (inPattern) {
          dot.classList.add("in-pattern");
        } else if (showAll) {
          dot.classList.add("visible");
        }

        fretEl.addEventListener("click", () => {
          Audio.playNote(frequency);
          dot.style.transform = "scale(1.25)";
          setTimeout(() => {
            dot.style.transform = "";
          }, 150);
        });

        fretEl.appendChild(dot);
        row.appendChild(fretEl);
      }

      fretboardEl.appendChild(row);
    });
  }

  // Metronome
  function updateBpmDisplay() {
    bpmDisplay.textContent = `${bpmSlider.value} BPM`;
    if (metroTimer) {
      stopMetronome();
      startMetronome();
    }
  }

  function tick() {
    const isAccent = currentBeat === 0;
    Audio.playClick(isAccent);

    beatDots.forEach((dot, idx) => {
      dot.classList.toggle("active", idx === currentBeat);
      dot.classList.toggle("accent-beat", idx === 0 && currentBeat === 0);
    });

    currentBeat = (currentBeat + 1) % 4;
  }

  function startMetronome() {
    const intervalMs = 60000 / Number(bpmSlider.value);
    currentBeat = 0;
    tick();
    metroTimer = setInterval(tick, intervalMs);
    metroToggle.textContent = "Stop";
  }

  function stopMetronome() {
    clearInterval(metroTimer);
    metroTimer = null;
    beatDots.forEach((dot) => dot.classList.remove("active", "accent-beat"));
    metroToggle.textContent = "Start";
  }

  // Event listeners
  rootSelect.addEventListener("change", () => {
    isCleared = false;
    renderFretboard();
  });

  modeSelect.addEventListener("change", () => {
    isCleared = false;
    populatePatterns();
    renderFretboard();
  });

  patternSelect.addEventListener("change", () => {
    isCleared = false;
    renderFretboard();
  });

  tuningSelect.addEventListener("change", renderFretboard);
  showAllNotesCheckbox.addEventListener("change", renderFretboard);

  clearBtn.addEventListener("click", () => {
    isCleared = !isCleared;
    clearBtn.textContent = isCleared ? "Show Pattern" : "Clear";
    renderFretboard();
  });

  bpmSlider.addEventListener("input", updateBpmDisplay);
  bpmDown.addEventListener("click", () => {
    bpmSlider.value = Math.max(40, Number(bpmSlider.value) - 5);
    updateBpmDisplay();
  });
  bpmUp.addEventListener("click", () => {
    bpmSlider.value = Math.min(220, Number(bpmSlider.value) + 5);
    updateBpmDisplay();
  });
  metroToggle.addEventListener("click", () => {
    if (metroTimer) {
      stopMetronome();
    } else {
      startMetronome();
    }
  });

  // Initialize app
  initControls();
  renderFretNumbers();
  renderFretboard();
})();
