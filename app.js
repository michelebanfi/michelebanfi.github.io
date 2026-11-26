/**
 * Michele Banfi — Academic Portfolio
 * Interactive Margin QEC Stabilizer Lattice (idle-aware & toggleable),
 * Expandable Abstract/BibTeX Drawers, and Clipboard Utilities
 */

(function () {
  'use strict';

  // -------------------------------------------------------------------------
  // 1. Subtle QEC Stabilizer Lattice Canvas (Desktop Margins, Idle-Aware)
  // -------------------------------------------------------------------------
  const bgCanvas = document.getElementById('qec-canvas');
  const toggleLatticeBtn = document.getElementById('toggle-lattice-btn');
  const toggleLatticeLabel = document.getElementById('lattice-toggle-label');
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let bgCtx = null;
  let bgWidth = 0;
  let bgHeight = 0;
  let rafId = null;
  let latticeEnabled = true;
  let nodes = [];
  let links = [];
  const mouse = { x: -1000, y: -1000, active: false };

  // Allow URL query ?lattice=off or saved preference to compare with/without cleanly
  try {
    const params = new URLSearchParams(window.location.search);
    const paramVal = params.get('lattice');
    if (paramVal === 'off' || paramVal === '0' || paramVal === 'false') {
      latticeEnabled = false;
    } else if (paramVal === 'on' || paramVal === '1' || paramVal === 'true') {
      latticeEnabled = true;
    } else {
      const saved = window.localStorage.getItem('qec-lattice');
      if (saved === 'off') latticeEnabled = false;
    }
  } catch (_) {
    // Ignore storage errors in restricted environments
  }

  function updateLatticeUI() {
    document.body.classList.toggle('no-lattice', !latticeEnabled);
    if (toggleLatticeBtn) {
      toggleLatticeBtn.setAttribute('aria-pressed', String(latticeEnabled));
    }
    if (toggleLatticeLabel) {
      toggleLatticeLabel.textContent = latticeEnabled ? 'Lattice: On' : 'Lattice: Off';
    }
  }

  function drawLatticeFrame() {
    if (!bgCtx) return;
    bgCtx.clearRect(0, 0, bgWidth, bgHeight);

    // Draw links
    bgCtx.lineWidth = 1;
    for (let i = 0; i < links.length; i++) {
      const p1 = links[i].source;
      const p2 = links[i].target;
      const avgPulse = (p1.pulse + p2.pulse) * 0.5;

      bgCtx.strokeStyle =
        avgPulse > 0.03
          ? `rgba(29, 78, 216, ${0.06 + avgPulse * 0.22})`
          : 'rgba(15, 23, 42, 0.045)';

      bgCtx.beginPath();
      bgCtx.moveTo(p1.x, p1.y);
      bgCtx.lineTo(p2.x, p2.y);
      bgCtx.stroke();
    }

    // Draw data and ancilla check nodes
    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const hasPulse = node.pulse > 0.03;

      bgCtx.beginPath();
      bgCtx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);

      if (node.type === 'data') {
        bgCtx.fillStyle = hasPulse
          ? `rgba(29, 78, 216, ${0.28 + node.pulse * 0.42})`
          : 'rgba(100, 116, 139, 0.25)';
        bgCtx.fill();
      } else {
        bgCtx.fillStyle = '#ffffff';
        bgCtx.fill();
        bgCtx.strokeStyle = hasPulse
          ? `rgba(29, 78, 216, ${0.35 + node.pulse * 0.35})`
          : 'rgba(148, 163, 184, 0.32)';
        bgCtx.lineWidth = 1;
        bgCtx.stroke();
      }
    }
  }

  function stepLattice() {
    rafId = null;
    if (!latticeEnabled || !bgCtx || window.innerWidth <= 960) return;

    const springK = 0.05;
    const damping = 0.86;
    const interactionRadius = 135;
    let stillMoving = false;

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];

      if (mouse.active && !prefersReducedMotion) {
        const dx = mouse.x - node.x;
        const dy = mouse.y - node.y;
        const dist = Math.hypot(dx, dy);

        if (dist < interactionRadius && dist > 0.1) {
          const force = (1 - dist / interactionRadius) * 14;
          node.vx -= (dx / dist) * force * 0.1;
          node.vy -= (dy / dist) * force * 0.1;
          node.pulse = Math.min(1, node.pulse + 0.09);
        }
      }

      const fx = (node.baseX - node.x) * springK;
      const fy = (node.baseY - node.y) * springK;

      node.vx = (node.vx + fx) * damping;
      node.vy = (node.vy + fy) * damping;
      node.x += node.vx;
      node.y += node.vy;
      node.pulse *= 0.93;

      if (node.pulse < 0.005) node.pulse = 0;

      if (
        Math.abs(node.vx) > 0.015 ||
        Math.abs(node.vy) > 0.015 ||
        Math.abs(node.baseX - node.x) > 0.05 ||
        Math.abs(node.baseY - node.y) > 0.05 ||
        node.pulse > 0.005
      ) {
        stillMoving = true;
      } else {
        node.x = node.baseX;
        node.y = node.baseY;
        node.vx = 0;
        node.vy = 0;
      }
    }

    drawLatticeFrame();

    if (stillMoving || mouse.active) {
      rafId = requestAnimationFrame(stepLattice);
    }
  }

  function wakeLattice() {
    if (!latticeEnabled || !bgCtx || rafId !== null || window.innerWidth <= 960) return;
    rafId = requestAnimationFrame(stepLattice);
  }

  function initLattice() {
    if (!bgCanvas) return;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }

    if (window.innerWidth <= 960) {
      nodes = [];
      links = [];
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    bgCtx = bgCanvas.getContext('2d');
    bgWidth = window.innerWidth;
    bgHeight = window.innerHeight;
    bgCanvas.width = Math.floor(bgWidth * dpr);
    bgCanvas.height = Math.floor(bgHeight * dpr);
    bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    nodes = [];
    links = [];

    const spacing = Math.max(76, Math.min(98, Math.floor(bgWidth / 15)));
    const cols = Math.ceil(bgWidth / spacing) + 2;
    const rows = Math.ceil(bgHeight / spacing) + 2;
    const offsetX = (bgWidth - (cols - 1) * spacing) / 2;
    const offsetY = (bgHeight - (rows - 1) * spacing) / 2;

    const grid = [];
    for (let r = 0; r < rows; r++) {
      grid[r] = [];
      for (let c = 0; c < cols; c++) {
        const baseX = offsetX + c * spacing;
        const baseY = offsetY + r * spacing;
        const isData = (r + c) % 2 === 0;
        const node = {
          x: baseX,
          y: baseY,
          baseX,
          baseY,
          vx: 0,
          vy: 0,
          type: isData ? 'data' : 'check',
          radius: isData ? 2.1 : 1.7,
          pulse: 0
        };
        nodes.push(node);
        grid[r][c] = node;
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const curr = grid[r][c];
        if (c + 1 < cols) links.push({ source: curr, target: grid[r][c + 1] });
        if (r + 1 < rows) links.push({ source: curr, target: grid[r + 1][c] });
      }
    }

    drawLatticeFrame();
  }

  updateLatticeUI();

  if (bgCanvas) {
    initLattice();

    window.addEventListener(
      'mousemove',
      (e) => {
        mouse.x = e.clientX;
        mouse.y = e.clientY;
        mouse.active = true;
        wakeLattice();
      },
      { passive: true }
    );

    window.addEventListener('mouseleave', () => {
      mouse.active = false;
    });

    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(initLattice, 150);
    });
  }

  if (toggleLatticeBtn) {
    toggleLatticeBtn.addEventListener('click', () => {
      latticeEnabled = !latticeEnabled;
      updateLatticeUI();
      try {
        window.localStorage.setItem('qec-lattice', latticeEnabled ? 'on' : 'off');
      } catch (_) {
        // Ignore storage errors
      }
      if (latticeEnabled) {
        initLattice();
      } else if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    });
  }

  // -------------------------------------------------------------------------
  // 2. Expandable Drawers (Abstract & BibTeX) & Clipboard Actions
  // -------------------------------------------------------------------------
  document.addEventListener('click', (e) => {
    const abstractBtn = e.target.closest('.btn-toggle-abstract');
    if (abstractBtn) {
      const workRow = abstractBtn.closest('.work-row');
      const drawer = workRow.querySelector('.abstract-drawer');
      const isOpen = drawer.classList.toggle('open');
      abstractBtn.setAttribute('aria-expanded', String(isOpen));
      abstractBtn.classList.toggle('active', isOpen);
      return;
    }

    const bibtexBtn = e.target.closest('.btn-toggle-bibtex');
    if (bibtexBtn) {
      const workRow = bibtexBtn.closest('.work-row');
      const drawer = workRow.querySelector('.bibtex-drawer');
      const isOpen = drawer.classList.toggle('open');
      bibtexBtn.setAttribute('aria-expanded', String(isOpen));
      bibtexBtn.classList.toggle('active', isOpen);
      return;
    }

    const copyBibBtn = e.target.closest('.bibtex-copy-btn');
    if (copyBibBtn) {
      const bibText = copyBibBtn.closest('.code-box').querySelector('.bibtex-content').textContent;
      copyToClipboard(bibText, 'BibTeX copied to clipboard');
      flashButtonLabel(copyBibBtn, 'Copied');
      return;
    }

    const pipCopyBtn = e.target.closest('.pip-copy');
    if (pipCopyBtn) {
      const cmd = pipCopyBtn.closest('.install-bar').querySelector('.pip-cmd').textContent.trim();
      copyToClipboard(cmd, 'Install command copied');
      flashButtonLabel(pipCopyBtn, 'Copied');
    }
  });

  function flashButtonLabel(btn, tempLabel) {
    const original = btn.dataset.originalLabel || btn.textContent;
    btn.dataset.originalLabel = original;
    btn.textContent = tempLabel;
    clearTimeout(btn._resetTimer);
    btn._resetTimer = setTimeout(() => {
      btn.textContent = original;
    }, 1800);
  }

  // -------------------------------------------------------------------------
  // 3. Clipboard & Toast Notification
  // -------------------------------------------------------------------------
  const toast = document.getElementById('toast');
  let toastTimeout;

  function showToast(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toast.classList.remove('show');
    }, 2400);
  }

  function copyToClipboard(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => showToast(successMsg))
        .catch(() => fallbackCopy(text, successMsg));
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      showToast(successMsg);
    } catch (_) {
      showToast('Could not copy to clipboard');
    }
    document.body.removeChild(textarea);
  }

  // -------------------------------------------------------------------------
  // 4. Current Year
  // -------------------------------------------------------------------------
  const yearEl = document.getElementById('year');
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }
})();
