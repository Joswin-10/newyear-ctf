/* ============================================================
   THE FORGOTTEN NORTH POLE ARCHIVE — Shared UI & State
   Handles: snowfall, progress stepper, Field Notebook dialog,
   clipboard helpers, and organizer progress reset.
   ============================================================ */

(() => {
  'use strict';

  const STORAGE_KEYS = {
    visited: 'npArchive_visited_v1',
    notes: 'npArchive_notes_v1',
    snow: 'npArchive_snow_v1',
  };

  // Safe localStorage wrapper (works even in strict privacy modes)
  const store = {
    get(key, fallback) {
      try {
        const raw = window.localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // Ignore storage quota or private-mode errors
      }
    },
    clearAll() {
      try {
        Object.values(STORAGE_KEYS).forEach((k) => window.localStorage.removeItem(k));
      } catch {
        // Ignore
      }
    },
  };

  // Track which steps this browser has genuinely visited.
  // URLs are recorded ONLY after the player actually arrives on that page.
  function initProgressTracker() {
    const currentStep = Number(document.body.dataset.step || 0);
    const currentFile = window.location.pathname.split('/').pop() || 'index.html';
    const visited = store.get(STORAGE_KEYS.visited, {});

    if (currentStep >= 1 && currentStep <= 4) {
      visited[currentStep] = currentFile;
      store.set(STORAGE_KEYS.visited, visited);
    }

    const stepperItems = document.querySelectorAll('[data-stepper-step]');
    stepperItems.forEach((el) => {
      const stepNum = Number(el.dataset.stepperStep);
      const isCurrent = stepNum === currentStep;
      const savedHref = visited[stepNum];

      el.classList.remove('is-current', 'is-unlocked', 'is-locked');

      if (isCurrent) {
        el.classList.add('is-current');
        el.setAttribute('aria-current', 'step');
      } else if (savedHref) {
        el.classList.add('is-unlocked');
        if (el.tagName === 'A') {
          el.setAttribute('href', savedHref);
        } else {
          // Turn span into a clean clickable link ONLY for previously visited steps
          const link = document.createElement('a');
          link.className = el.className;
          link.href = savedHref;
          link.dataset.stepperStep = String(stepNum);
          link.innerHTML = el.innerHTML;
          link.title = `Return to Step ${stepNum}`;
          el.replaceWith(link);
        }
      } else {
        el.classList.add('is-locked');
        el.setAttribute('aria-disabled', 'true');
        if (el.tagName === 'A') {
          el.removeAttribute('href');
        }
      }
    });
  }

  // Lightweight GPU-composited CSS snowfall
  function initSnowfall() {
    const container = document.getElementById('snow-container');
    const toggleBtn = document.querySelector('[data-snow-toggle]');
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let snowEnabled = store.get(STORAGE_KEYS.snow, !prefersReduced);
    if (prefersReduced) {
      snowEnabled = false;
    }

    function applySnowState() {
      document.body.classList.toggle('snow-paused', !snowEnabled);
      if (toggleBtn) {
        toggleBtn.setAttribute('aria-pressed', String(snowEnabled));
        toggleBtn.textContent = snowEnabled ? '❄ Snow: On' : '❄ Snow: Off';
      }
    }

    if (container && !prefersReduced) {
      const count = window.innerWidth < 680 ? 14 : 26;
      const frag = document.createDocumentFragment();

      for (let i = 0; i < count; i += 1) {
        const flake = document.createElement('span');
        flake.className = 'snowflake';
        const size = (Math.random() * 4.5 + 2.5).toFixed(1);
        const left = (Math.random() * 100).toFixed(2);
        const duration = (Math.random() * 11 + 10).toFixed(2);
        const delay = (-Math.random() * 20).toFixed(2);
        const drift = `${Math.round(Math.random() * 56 - 28)}px`;
        const opacity = (Math.random() * 0.45 + 0.3).toFixed(2);

        flake.style.width = `${size}px`;
        flake.style.height = `${size}px`;
        flake.style.left = `${left}%`;
        flake.style.opacity = opacity;
        flake.style.animationDuration = `${duration}s`;
        flake.style.animationDelay = `${delay}s`;
        flake.style.setProperty('--drift', drift);
        frag.appendChild(flake);
      }

      container.appendChild(frag);
    }

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        snowEnabled = !snowEnabled;
        store.set(STORAGE_KEYS.snow, snowEnabled);
        applySnowState();
      });
    }

    applySnowState();
  }

  // Copy text to clipboard with reliable fallback
  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fallback below
      }
    }

    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.left = '-9999px';
    document.body.appendChild(helper);
    helper.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    helper.remove();
    return ok;
  }

  function initCopyButtons() {
    document.addEventListener('click', async (event) => {
      const btn = event.target.closest('[data-copy-target], [data-copy-text]');
      if (!btn) return;

      let value = btn.dataset.copyText || '';
      if (!value && btn.dataset.copyTarget) {
        const target = document.getElementById(btn.dataset.copyTarget);
        if (target) {
          value = (target.textContent || '').trim();
        }
      }
      if (!value) return;

      const originalLabel = btn.dataset.originalLabel || btn.textContent;
      btn.dataset.originalLabel = originalLabel;

      const copied = await copyText(value);
      btn.textContent = copied ? '✓ Copied!' : 'Copy failed';
      window.setTimeout(() => {
        btn.textContent = originalLabel;
      }, 1800);
    });
  }

  // Investigator Field Notebook (<dialog>)
  function initNotebook() {
    const dialog = document.getElementById('notebook-dialog');
    const openBtns = document.querySelectorAll('[data-open-notebook]');
    if (!dialog) return;

    const f1Input = dialog.querySelector('#nb-frag1');
    const f2Input = dialog.querySelector('#nb-frag2');
    const f3Input = dialog.querySelector('#nb-frag3');
    const notesInput = dialog.querySelector('#nb-notes');
    const statusEl = dialog.querySelector('#nb-status');
    const saveBtn = dialog.querySelector('#nb-save-btn');
    const clearBtn = dialog.querySelector('#nb-clear-btn');

    function loadNotes() {
      const saved = store.get(STORAGE_KEYS.notes, {});
      if (f1Input) f1Input.value = saved.f1 || '';
      if (f2Input) f2Input.value = saved.f2 || '';
      if (f3Input) f3Input.value = saved.f3 || '';
      if (notesInput) notesInput.value = saved.notes || '';
    }

    function saveNotes(message = 'Notes saved locally in your browser.') {
      store.set(STORAGE_KEYS.notes, {
        f1: f1Input ? f1Input.value.trim() : '',
        f2: f2Input ? f2Input.value.trim() : '',
        f3: f3Input ? f3Input.value.trim() : '',
        notes: notesInput ? notesInput.value : '',
      });
      if (statusEl) {
        statusEl.textContent = message;
        window.setTimeout(() => {
          statusEl.textContent = '';
        }, 2200);
      }
      // Dispatch event so Step 4 can pull saved fragments if desired
      document.dispatchEvent(new CustomEvent('np:notes-updated'));
    }

    openBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        loadNotes();
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        } else {
          dialog.setAttribute('open', '');
        }
      });
    });

    dialog.querySelectorAll('[data-close-notebook]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (typeof dialog.close === 'function') {
          dialog.close();
        } else {
          dialog.removeAttribute('open');
        }
      });
    });

    // Click on backdrop closes dialog
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog && typeof dialog.close === 'function') {
        dialog.close();
      }
    });

    if (saveBtn) {
      saveBtn.addEventListener('click', () => saveNotes());
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        if (f1Input) f1Input.value = '';
        if (f2Input) f2Input.value = '';
        if (f3Input) f3Input.value = '';
        if (notesInput) notesInput.value = '';
        saveNotes('Notebook cleared.');
      });
    }

    // Auto-save gently on input change
    [f1Input, f2Input, f3Input, notesInput].forEach((field) => {
      if (field) {
        field.addEventListener('change', () => saveNotes('Auto-saved.'));
      }
    });

    loadNotes();
  }

  // Organizer / Tester Progress Reset
  function initResetButtons() {
    document.querySelectorAll('[data-reset-challenge]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const confirmed = window.confirm(
          'Reset all local investigation progress and Field Notebook notes? You will return to Step 1.'
        );
        if (!confirmed) return;
        store.clearAll();
        window.location.href = 'index.html';
      });
    });
  }

  // Expose tiny helper for puzzles.js
  window.NPArchive = {
    getNotes: () => store.get(STORAGE_KEYS.notes, {}),
    copyText,
  };

  document.addEventListener('DOMContentLoaded', () => {
    initProgressTracker();
    initSnowfall();
    initCopyButtons();
    initNotebook();
    initResetButtons();
  });
})();
