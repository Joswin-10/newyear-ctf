/* ============================================================
   THE FORGOTTEN NORTH POLE ARCHIVE — Puzzle Mechanics
   IMPORTANT: No plaintext final key, answer, or next-stage
   route name is stored in this file. All checks use salted
   SHA-256 digests so inspecting source code does not spoil
   the challenge or leak the final CTF key.
   ============================================================ */

(() => {
  'use strict';

  const ROUTE_SALT = 'np-route-2026';
  const VAULT_SALT = 'np-archive-v2-2026';

  // Salted SHA-256 digests for route validation (Steps 1 -> 2 -> 3 -> 4)
  const ROUTE_HASHES = {
    2: '8af6d2c90a31168d2bf0a96d3d75ccfef5411e87607d2a667aa1c8cdd5a7c9af',
    3: '702464e1775006e99fa125d140336ab5386e59de33485abeddad503aae1b9da8',
    4: '976b1fac4ab952cd7916b50b75d312de21af008d4ed61bfb94b56822707c8a45',
  };

  // Salted SHA-256 digest of the combined 3-fragment answer phrase
  const VAULT_ANSWER_HASH =
    '3168e494fc33b9cba2f9d40163702f08aeef7c799e8ee196fe267c16b16ba09f';

  // Compact pure-JS SHA-256 fallback (used only if crypto.subtle is unavailable,
  // e.g., when someone opens HTML files directly via file://).
  function sha256Fallback(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }

    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    const lengthProperty = 'length';
    let i;
    let j;
    let result = '';

    const words = [];
    const asciiBitLength = ascii[lengthProperty] * 8;
    const hash = [];
    const k = [];
    let primeCounter = 0;
    const isComposite = {};

    for (let candidate = 2; primeCounter < 64; candidate += 1) {
      if (!isComposite[candidate]) {
        for (i = 0; i < 313; i += candidate) {
          isComposite[i] = candidate;
        }
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
        primeCounter += 1;
      }
    }

    ascii += '\x80';
    while ((ascii[lengthProperty] % 64) - 56) ascii += '\x00';
    for (i = 0; i < ascii[lengthProperty]; i += 1) {
      j = ascii.charCodeAt(i);
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words[lengthProperty]] = (asciiBitLength / maxWord) | 0;
    words[words[lengthProperty]] = asciiBitLength;

    for (j = 0; j < words[lengthProperty]; ) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash.slice(0);
      for (i = 0; i < 64; i += 1) {
        const w15 = w[i - 15];
        const w2 = w[i - 2];
        const a = hash[0];
        const e = hash[4];
        const temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
                0);
        const temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash.unshift((temp1 + temp2) | 0);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }
      for (i = 0; i < 8; i += 1) {
        hash[i] = (hash[i] + oldHash[i]) | 0;
      }
    }

    for (i = 0; i < 8; i += 1) {
      for (j = 3; j + 1; j -= 1) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  async function sha256Hex(message) {
    if (window.crypto && window.crypto.subtle && typeof TextEncoder !== 'undefined') {
      try {
        const bytes = new TextEncoder().encode(message);
        const digest = await window.crypto.subtle.digest('SHA-256', bytes);
        return Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      } catch {
        // Fall through to pure-JS fallback
      }
    }
    return sha256Fallback(unescape(encodeURIComponent(message)));
  }

  function setFeedback(el, type, message) {
    if (!el) return;
    el.className = `feedback is-visible feedback-${type}`;
    el.textContent = message;
  }

  // ------------------------------------------------------------
  // Route Navigator (Steps 1 -> 2, 2 -> 3, 3 -> 4)
  // ------------------------------------------------------------
  function initRouteNavigator() {
    const form = document.querySelector('[data-route-form]');
    if (!form) return;

    const targetStep = Number(form.dataset.targetStep);
    const input = form.querySelector('[data-route-input]');
    const feedback = form.querySelector('[data-route-feedback]');
    const overlay = document.getElementById('route-overlay');
    const expectedHash = ROUTE_HASHES[targetStep];

    if (!input || !expectedHash) return;

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      let candidate = input.value.trim().toLowerCase();
      // Allow players to paste a leading slash or omit .html
      candidate = candidate.replace(/^\.?\//, '').split('?')[0].split('#')[0];

      if (!candidate) {
        setFeedback(feedback, 'error', 'Enter the decoded file route before connecting.');
        input.focus();
        return;
      }

      if (!candidate.includes('.')) {
        candidate = `${candidate}.html`;
      }

      // Guard against arbitrary external navigation attempts
      if (!/^[a-z0-9_-]+\.html$/.test(candidate)) {
        setFeedback(
          feedback,
          'error',
          'That does not look like a North Pole node filename (expected something like example.html).'
        );
        return;
      }

      const digest = await sha256Hex(`${ROUTE_SALT}:${candidate}`);
      if (digest === expectedHash) {
        setFeedback(feedback, 'success', 'Route verified! Establishing secure link to the next node…');
        if (overlay) {
          overlay.classList.add('is-visible');
        }
        window.setTimeout(() => {
          window.location.href = candidate;
        }, 650);
      } else {
        const hintMap = {
          2: 'Route not found in North Pole DNS. Decode the Base64 LAST_KNOWN_LOG_URI above and try again.',
          3: 'Node rejected that path. Shift every letter in the corrupted redirect record back by 3 positions (Caesar cipher).',
          4: 'Vault path mismatch. Convert all 10 8-bit binary bytes from the authentic Final Archive Lock Seal record to ASCII text.',
        };
        setFeedback(feedback, 'error', hintMap[targetStep] || 'Route not recognized. Double-check your decoding.');
      }
    });
  }

  // ------------------------------------------------------------
  // Step 2: Cloud Log Filtering & Search
  // ------------------------------------------------------------
  function initCloudLogFilters() {
    const table = document.getElementById('cloud-log-table');
    if (!table) return;

    const rows = Array.from(table.querySelectorAll('tbody tr'));
    const pillButtons = Array.from(document.querySelectorAll('[data-log-filter]'));
    const searchInput = document.getElementById('log-search');
    const countEl = document.getElementById('log-count');
    let activeLevel = 'ALL';

    function applyFilters() {
      const term = (searchInput ? searchInput.value : '').trim().toLowerCase();
      let visible = 0;

      rows.forEach((row) => {
        const level = row.dataset.level || '';
        const text = (row.textContent || '').toLowerCase();
        const matchesLevel = activeLevel === 'ALL' || level === activeLevel;
        const matchesSearch = !term || text.includes(term);
        const show = matchesLevel && matchesSearch;

        row.hidden = !show;
        if (show) visible += 1;
      });

      if (countEl) {
        countEl.textContent = `Showing ${visible} of ${rows.length} log entries`;
      }
    }

    pillButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        activeLevel = btn.dataset.logFilter || 'ALL';
        pillButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        applyFilters();
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', applyFilters);
    }

    applyFilters();
  }

  // ------------------------------------------------------------
  // Step 3: Archive Record Filtering & Search
  // ------------------------------------------------------------
  function initArchiveFilters() {
    const grid = document.getElementById('archive-grid');
    if (!grid) return;

    const cards = Array.from(grid.querySelectorAll('[data-record]'));
    const sectorSelect = document.getElementById('filter-sector');
    const tierSelect = document.getElementById('filter-tier');
    const searchInput = document.getElementById('archive-search');
    const resetBtn = document.getElementById('archive-reset-filters');
    const countEl = document.getElementById('archive-count');
    const emptyEl = document.getElementById('archive-empty');

    function applyFilters() {
      const sector = sectorSelect ? sectorSelect.value : 'ALL';
      const tier = tierSelect ? tierSelect.value : 'ALL';
      const term = (searchInput ? searchInput.value : '').trim().toLowerCase();
      let visible = 0;

      cards.forEach((card) => {
        const matchSector = sector === 'ALL' || card.dataset.sector === sector;
        const matchTier = tier === 'ALL' || card.dataset.tier === tier;
        const matchTerm = !term || (card.textContent || '').toLowerCase().includes(term);
        const show = matchSector && matchTier && matchTerm;

        card.classList.toggle('is-hidden', !show);
        if (show) visible += 1;
      });

      if (countEl) {
        countEl.textContent = `Showing ${visible} of ${cards.length} archived records`;
      }
      if (emptyEl) {
        emptyEl.hidden = visible !== 0;
      }
    }

    [sectorSelect, tierSelect].forEach((sel) => {
      if (sel) sel.addEventListener('change', applyFilters);
    });
    if (searchInput) {
      searchInput.addEventListener('input', applyFilters);
    }
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (sectorSelect) sectorSelect.value = 'ALL';
        if (tierSelect) tierSelect.value = 'ALL';
        if (searchInput) searchInput.value = '';
        applyFilters();
      });
    }

    applyFilters();
  }

  // ------------------------------------------------------------
  // Celebration Confetti (respects prefers-reduced-motion)
  // ------------------------------------------------------------
  function launchConfetti() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const layer = document.createElement('div');
    layer.className = 'confetti-layer';
    const colors = ['#f5c451', '#2ee59d', '#e85164', '#5ce1e6', '#ffffff'];

    for (let i = 0; i < 42; i += 1) {
      const piece = document.createElement('span');
      piece.className = 'confetti-piece';
      piece.style.left = `${(Math.random() * 100).toFixed(2)}%`;
      piece.style.backgroundColor = colors[i % colors.length];
      piece.style.animationDelay = `${(Math.random() * 0.6).toFixed(2)}s`;
      piece.style.animationDuration = `${(Math.random() * 1.1 + 2.1).toFixed(2)}s`;
      piece.style.setProperty('--cx', `${Math.round(Math.random() * 180 - 90)}px`);
      layer.appendChild(piece);
    }

    document.body.appendChild(layer);
    window.setTimeout(() => layer.remove(), 3800);
  }

  // ------------------------------------------------------------
  // Step 4: Final Gift Vault Verification
  // ------------------------------------------------------------
  function initFinalVault() {
    const form = document.getElementById('vault-form');
    if (!form) return;

    const f1Input = document.getElementById('frag-1');
    const f2Input = document.getElementById('frag-2');
    const f3Input = document.getElementById('frag-3');
    const previewEl = document.getElementById('assembly-preview');
    const feedbackEl = document.getElementById('vault-feedback');
    const pullNotesBtn = document.getElementById('pull-notes-btn');
    const vaultCard = document.getElementById('vault-card');
    const victoryPanel = document.getElementById('victory-panel');
    const finalKeyCode = document.getElementById('final-key-output');
    const copyKeyBtn = document.getElementById('copy-final-key-btn');
    const unlockAgainBtn = document.getElementById('show-vault-again-btn');

    function normalizeWord(val) {
      return (val || '').trim().toUpperCase().replace(/\s+/g, '');
    }

    function updatePreview() {
      const a = normalizeWord(f1Input.value) || 'PART1';
      const b = normalizeWord(f2Input.value) || 'PART2';
      const c = normalizeWord(f3Input.value) || 'PART3';
      if (previewEl) {
        previewEl.textContent = `SANTA{${a}_${b}_${c}}`;
      }
    }

    [f1Input, f2Input, f3Input].forEach((el) => {
      if (el) el.addEventListener('input', updatePreview);
    });

    if (pullNotesBtn && window.NPArchive) {
      pullNotesBtn.addEventListener('click', () => {
        const saved = window.NPArchive.getNotes();
        if (!saved.f1 && !saved.f2 && !saved.f3) {
          setFeedback(
            feedbackEl,
            'info',
            'Your Field Notebook is currently empty. Save fragments in the Notebook button in the header as you investigate!'
          );
          return;
        }
        if (saved.f1) f1Input.value = saved.f1;
        if (saved.f2) f2Input.value = saved.f2;
        if (saved.f3) f3Input.value = saved.f3;
        updatePreview();
        setFeedback(feedbackEl, 'info', 'Loaded saved fragments from your Field Notebook.');
      });
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const a = normalizeWord(f1Input.value);
      const b = normalizeWord(f2Input.value);
      const c = normalizeWord(f3Input.value);

      if (!a || !b || !c) {
        setFeedback(feedbackEl, 'error', 'Please fill in all three archive fragments before unsealing the vault.');
        return;
      }

      if (!/^[A-Z]+$/.test(a)) {
        setFeedback(
          feedbackEl,
          'error',
          'Fragment 1 (Relay Codename) should contain letters only — check the SIGNAL_MATCH initials on Step 1.'
        );
        f1Input.focus();
        return;
      }

      if (!/^[A-Z]+$/.test(b)) {
        setFeedback(
          feedbackEl,
          'error',
          'Fragment 2 (Beacon Passphrase) should contain letters only — decode the SENSOR_ANOMALY ASCII codes on Step 2.'
        );
        f2Input.focus();
        return;
      }

      if (!/^\d{4}$/.test(c)) {
        setFeedback(
          feedbackEl,
          'error',
          'Fragment 3 (Vault Sync Code) should be a 4-digit number — filter Step 3 using the Audit Rule from Step 2.'
        );
        f3Input.focus();
        return;
      }

      const combined = `${a}_${b}_${c}`;
      const digest = await sha256Hex(`${VAULT_SALT}:${combined}`);
      const saved = await window.Hub.play('santas-sleigh-tracker', 2, 'vault', { a, b, c });
      if (saved.error) {
        setFeedback(feedbackEl, 'error', saved.error);
        return;
      }

      if (digest === VAULT_ANSWER_HASH) {
        // Key is assembled purely from the participant's own verified input —
        // never hardcoded anywhere in HTML, CSS, or JavaScript.
        const assembledKey = `SANTA{${combined}}`;
        if (finalKeyCode) finalKeyCode.textContent = assembledKey;
        if (copyKeyBtn) copyKeyBtn.dataset.copyText = assembledKey;
        if (feedbackEl) feedbackEl.className = 'feedback';
        if (vaultCard) vaultCard.hidden = true;
        if (victoryPanel) {
          victoryPanel.classList.add('is-visible');
          victoryPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        launchConfetti();
      } else {
        setFeedback(
          feedbackEl,
          'error',
          'The North Pole Vault seals did not align. Double-check: (1) SIGNAL_MATCH relay initials from Step 1, (2) SENSOR_ANOMALY ASCII decimal values from Step 2, and (3) the 4 shards in Step 3 matching Step 2\'s Audit Rule.'
        );
      }
    });

    if (unlockAgainBtn) {
      unlockAgainBtn.addEventListener('click', () => {
        if (victoryPanel) victoryPanel.classList.remove('is-visible');
        if (vaultCard) vaultCard.hidden = false;
      });
    }

    updatePreview();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initRouteNavigator();
    initCloudLogFilters();
    initArchiveFilters();
    initFinalVault();
  });
})();
