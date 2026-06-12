/* ============================================================
   HISTOIRE DU QUÉBEC ET DU CANADA — SIMULATEUR D'EXAMEN
   Application Logic (app.js) — v2 with Documents & Horizontal Schema
   ============================================================ */

const app = (() => {
  // ── State ──────────────────────────────────────────────────
  let data = null;
  let docsData = null;
  let questions = [];
  let currentIndex = 0;
  let answers = {};
  let scores = {};
  let checked = {};
  let timerInterval = null;
  let timeRemaining = 0;

  // ── Initialization ─────────────────────────────────────────
  async function init() {
    try {
      const [qResp, dResp] = await Promise.all([
        fetch('data/questions.json'),
        fetch('data/documents.json')
      ]);
      data = await qResp.json();
      docsData = await dResp.json();
      questions = data.questions;
      timeRemaining = data.exam.duration * 60;
      renderDossier();
    } catch (err) {
      console.error('Failed to load data:', err);
      document.body.innerHTML = '<p style="color:red;padding:2rem;">Erreur de chargement des données.</p>';
    }
  }

  // ── Screen Management ──────────────────────────────────────
  function showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
  }

  // ── Start Exam ─────────────────────────────────────────────
  function startExam() {
    showScreen('exam');
    buildNavGrid();
    renderQuestion(0);
    startTimer();
  }

  // ── Timer ──────────────────────────────────────────────────
  function startTimer() {
    updateTimerDisplay();
    timerInterval = setInterval(() => {
      timeRemaining--;
      if (timeRemaining <= 0) {
        clearInterval(timerInterval);
        timeRemaining = 0;
        submitExam();
      }
      updateTimerDisplay();
    }, 1000);
  }

  function updateTimerDisplay() {
    const h = Math.floor(timeRemaining / 3600);
    const m = Math.floor((timeRemaining % 3600) / 60);
    const s = timeRemaining % 60;
    document.getElementById('timer-display').textContent =
      `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    const timerEl = document.getElementById('timer');
    if (timeRemaining < 1800) {
      timerEl.style.color = 'var(--accent-gold)';
      timerEl.style.borderColor = 'rgba(245,158,11,0.3)';
    }
    if (timeRemaining < 600) {
      timerEl.style.color = 'var(--accent-red)';
      timerEl.style.borderColor = 'rgba(239,68,68,0.3)';
    }
  }

  // ── Navigation Grid ────────────────────────────────────────
  function buildNavGrid() {
    const grid = document.getElementById('nav-grid');
    grid.innerHTML = '';
    let lastSection = '';
    questions.forEach((q, i) => {
      if (q.section !== lastSection) {
        if (lastSection) {
          const sep = document.createElement('div');
          sep.className = 'nav-separator';
          grid.appendChild(sep);
        }
        lastSection = q.section;
      }
      const btn = document.createElement('button');
      btn.className = 'nav-btn' + (i === 0 ? ' active' : '');
      btn.textContent = q.id;
      btn.id = `nav-${q.id}`;
      btn.addEventListener('click', () => goToQuestion(i));
      grid.appendChild(btn);
    });
  }

  function updateNavGrid() {
    questions.forEach((q, i) => {
      const btn = document.getElementById(`nav-${q.id}`);
      if (!btn) return;
      btn.className = 'nav-btn';
      if (i === currentIndex) btn.classList.add('active');
      if (checked[q.id] !== undefined) {
        const earned = scores[q.id] || 0;
        btn.classList.add('graded');
        if (earned === 0) btn.classList.add('graded-zero');
        else if (earned < q.points) btn.classList.add('graded-partial');
      } else if (hasAnswered(q, answers[q.id])) {
        btn.classList.add('answered');
      }
    });
  }

  function toggleNav() {
    document.getElementById('question-nav').classList.toggle('collapsed');
  }

  // ── Navigate ───────────────────────────────────────────────
  function goToQuestion(index) {
    saveCurrentAnswer();
    currentIndex = index;
    renderQuestion(index);
  }
  function prevQuestion() { if (currentIndex > 0) goToQuestion(currentIndex - 1); }
  function nextQuestion() { if (currentIndex < questions.length - 1) goToQuestion(currentIndex + 1); }

  // ── Save Current Answer ────────────────────────────────────
  function saveCurrentAnswer() {
    const q = questions[currentIndex];
    if (!q) return;
    switch (q.type) {
      case 'chronology': {
        const order = {};
        document.querySelectorAll('.chrono-select').forEach(s => { order[s.dataset.key] = s.value; });
        answers[q.id] = order;
        break;
      }
      case 'short_answer':
      case 'multi_part': {
        const fields = {};
        (q.fields || []).forEach(f => {
          const el = document.getElementById(`field-${q.id}-${f.key}`);
          if (el) fields[f.key] = el.value;
        });
        answers[q.id] = fields;
        break;
      }
      case 'matching': {
        const matches = {};
        q.items.forEach(item => {
          const sel = document.getElementById(`match-${q.id}-${item.key}`);
          if (sel) matches[item.key] = sel.value;
        });
        answers[q.id] = matches;
        break;
      }
      case 'before_after': {
        const ba = {};
        q.items.forEach(item => {
          const sel = document.querySelector(`input[name="ba-${q.id}-${item.key}"]:checked`);
          if (sel) ba[item.key] = sel.value;
        });
        answers[q.id] = ba;
        break;
      }
      case 'schema_b': {
        const values = {};
        document.querySelectorAll('.schema-box-input').forEach(inp => {
          values[inp.dataset.key] = inp.value;
        });
        answers[q.id] = values;
        break;
      }
      case 'development': {
        const values = {};
        q.columns.forEach(col => {
          const a = document.getElementById(`dev-action-${q.id}-${col.key}`);
          const e = document.getElementById(`dev-expl-${q.id}-${col.key}`);
          values[`${col.key}_action`] = a ? a.value : '';
          values[`${col.key}_explanation`] = e ? e.value : '';
        });
        const essay = document.getElementById(`dev-essay-${q.id}`);
        values.essay = essay ? essay.value : '';
        answers[q.id] = values;
        break;
      }
    }
  }

  // ── Answer Checking Logic ──────────────────────────────────
  function hasAnswered(q, ans) {
    if (!ans) return false;
    let hasValue = false;
    Object.values(ans).forEach(val => {
      if (val && String(val).trim() !== '') hasValue = true;
    });
    return hasValue;
  }

  // ── Dossier Documentaire Modal ─────────────────────────────
  function renderDossier() {
    if (!docsData || !docsData.periods) return;
    const tabsContainer = document.getElementById('dossier-tabs');
    const bodyContainer = document.getElementById('dossier-body');
    
    let tabsHtml = '';
    let bodyHtml = '';

    docsData.periods.forEach((period, idx) => {
      tabsHtml += `<div class="dossier-tab ${idx === 0 ? 'active' : ''}" onclick="app.switchDossierTab('${period.id}')" data-target="${period.id}">${period.title}</div>`;
      
      bodyHtml += `<div class="dossier-period-content ${idx === 0 ? '' : 'hidden'}" id="dossier-${period.id}">`;
      
      period.documents.forEach(docId => {
        const doc = docsData.documents.find(d => d.id === docId);
        if (doc) {
          const typeBadge = doc.type === 'table' ? 'table' : doc.type === 'quote' ? 'quote' : 'text';
          bodyHtml += `
            <div class="doc-card">
              <div class="doc-card-header">
                <span class="doc-badge">Doc ${doc.id}</span>
                <span class="doc-title">${doc.title}</span>
                <span class="doc-type-badge ${typeBadge}">${doc.type}</span>
              </div>
              <div class="doc-source">${doc.source}</div>
              <div class="doc-content">${doc.content}</div>
            </div>`;
        }
      });
      bodyHtml += `</div>`;
    });

    tabsContainer.innerHTML = tabsHtml;
    bodyContainer.innerHTML = bodyHtml;
  }

  function toggleDossierModal() {
    document.getElementById('dossier-modal').classList.toggle('hidden');
  }

  function switchDossierTab(periodId) {
    document.querySelectorAll('.dossier-tab').forEach(t => t.classList.remove('active'));
    document.querySelector(`.dossier-tab[data-target="${periodId}"]`).classList.add('active');
    
    document.querySelectorAll('.dossier-period-content').forEach(c => c.classList.add('hidden'));
    document.getElementById(`dossier-${periodId}`).classList.remove('hidden');
  }

  // ── Render Question ────────────────────────────────────────
  function renderQuestion(index) {
    const q = questions[index];
    const container = document.getElementById('question-content');

    // Update header
    document.getElementById('header-section').textContent = `Section ${q.section}`;
    document.getElementById('progress-bar').style.width = `${((index + 1) / questions.length) * 100}%`;
    document.getElementById('progress-text').textContent = `Question ${index + 1} / ${questions.length}`;
    document.getElementById('period-badge').textContent = q.period;
    document.getElementById('operation-badge').textContent = q.operation;

    // Nav buttons
    document.getElementById('btn-prev').disabled = (index === 0);
    document.getElementById('btn-next').classList.toggle('hidden', index === questions.length - 1);
    document.getElementById('submit-container').classList.toggle('hidden', index !== questions.length - 1);

    const btnCheck = document.getElementById('btn-check');
    btnCheck.classList.toggle('hidden', !!checked[q.id]);
    btnCheck.disabled = false;

    document.getElementById('assessment-panel').classList.add('hidden');
    document.getElementById('autograde-panel').classList.add('hidden');

    // Build HTML
    let html = '';
    html += `<div class="question-number">Question ${q.id} <span class="question-points">${q.points} pt${q.points > 1 ? 's' : ''}</span></div>`;
    html += `<div class="question-text">${q.text}</div>`;

    switch (q.type) {
      case 'chronology': html += renderChronology(q); break;
      case 'short_answer': html += renderShortAnswer(q); break;
      case 'multi_part': html += renderMultiPart(q); break;
      case 'matching': html += renderMatching(q); break;
      case 'before_after': html += renderBeforeAfter(q); break;
      case 'schema_b': html += renderSchemaB(q); break;
      case 'development': html += renderDevelopment(q); break;
    }

    container.innerHTML = html;
    restoreAnswer(q);
    if (checked[q.id]) showGradeResult(q);
    updateNavGrid();

    // Word counter for development
    if (q.type === 'development') {
      const essayEl = document.getElementById(`dev-essay-${q.id}`);
      if (essayEl) {
        essayEl.addEventListener('input', () => {
          const words = essayEl.value.trim().split(/\s+/).filter(w => w.length > 0).length;
          const counter = document.getElementById(`word-count-${q.id}`);
          if (counter) counter.textContent = `${words} mot${words !== 1 ? 's' : ''}`;
        });
      }
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ── Render: Chronology ─────────────────────────────────────
  function renderChronology(q) {
    let html = '<div class="chronology-items">';
    q.items.forEach(item => {
      html += `
        <div class="chrono-item">
          <span class="chrono-key">${item.key})</span>
          <span class="chrono-label">${item.label}</span>
          <select class="chrono-select" data-key="${item.key}">
            <option value="">—</option>
            ${q.items.map((_, i) => `<option value="${i + 1}">${i + 1}${i === 0 ? 'er' : 'e'}</option>`).join('')}
          </select>
        </div>`;
    });
    html += '</div>';
    return html;
  }

  // ── Render: Short Answer ───────────────────────────────────
  function renderShortAnswer(q) {
    let html = '';
    q.fields.forEach(f => {
      html += `
        <div class="field-group">
          <label class="field-label" for="field-${q.id}-${f.key}">${f.label}</label>
          <textarea class="field-input" id="field-${q.id}-${f.key}" rows="${f.lines || 3}" placeholder="Rédigez votre réponse ici..."></textarea>
        </div>`;
    });
    return html;
  }

  // ── Render: Multi-Part ─────────────────────────────────────
  function renderMultiPart(q) {
    let html = '';
    q.fields.forEach(f => {
      html += `
        <div class="field-group">
          <label class="field-label" for="field-${q.id}-${f.key}">${f.label}</label>
          <textarea class="field-input" id="field-${q.id}-${f.key}" rows="${f.lines || 2}" placeholder="Rédigez votre réponse ici..."></textarea>
        </div>`;
    });
    return html;
  }

  // ── Render: Matching ───────────────────────────────────────
  function renderMatching(q) {
    let html = '';
    q.items.forEach(item => {
      html += `
        <div class="matching-item">
          <div class="matching-label">${item.label}</div>
          <select class="matching-select" id="match-${q.id}-${item.key}">
            <option value="">— Choisir —</option>
            ${q.categories.map(c => `<option value="${c}">${c}</option>`).join('')}
          </select>
        </div>`;
    });
    return html;
  }

  // ── Render: Before/After ───────────────────────────────────
  function renderBeforeAfter(q) {
    let html = '<div class="ba-items">';
    q.items.forEach(item => {
      html += `
        <div class="ba-item">
          <span class="chrono-key">${item.key})</span>
          <span class="ba-label-text">${item.label}</span>
          <div class="ba-buttons">
            <label class="ba-btn">
              <input type="radio" name="ba-${q.id}-${item.key}" value="AVANT" style="display:none">
              AVANT ${q.pivot}
            </label>
            <label class="ba-btn">
              <input type="radio" name="ba-${q.id}-${item.key}" value="APRÈS" style="display:none">
              APRÈS ${q.pivot}
            </label>
          </div>
        </div>`;
    });
    html += '</div>';
    return html;
  }

  // ── Render: Schema B (HORIZONTAL LAYOUT) ───────────────────
  function renderSchemaB(q) {
    const s = q.schema;
    let html = '<div class="schema-b-container">';
    html += '<div class="schema-horizontal" id="schema-h">';

    // COLUMN 1: Root (Objet de la description) — LEFT
    html += '<div class="schema-col schema-col-root">';
    html += `
      <div class="schema-box schema-box-root">
        <div class="schema-box-label">${s.root.label}</div>
        <div class="schema-box-prompt">${s.root.prompt}</div>
        <textarea class="schema-box-input" data-key="${s.root.key}" placeholder="Votre réponse..."></textarea>
      </div>`;
    html += '</div>';

    // CONNECTOR 1: Root → Central elements
    html += '<div class="schema-connector-col" id="conn1"></div>';

    // COLUMN 2: Central elements — MIDDLE
    html += '<div class="schema-col schema-col-central">';
    s.branches.forEach(branch => {
      html += `
        <div class="schema-box schema-box-central">
          <div class="schema-box-label">${branch.central.label}</div>
          <div class="schema-box-prompt">${branch.central.prompt}</div>
          <textarea class="schema-box-input" data-key="${branch.central.key}" placeholder="Votre réponse..."></textarea>
        </div>`;
    });
    html += '</div>';

    // CONNECTOR 2: Central → Children
    html += '<div class="schema-connector-col" id="conn2"></div>';

    // COLUMN 3: Children — RIGHT
    html += '<div class="schema-col schema-col-children">';
    s.branches.forEach(branch => {
      html += '<div class="schema-branch-group">';
      branch.children.forEach(child => {
        html += `
          <div class="schema-box schema-box-child">
            <div class="schema-box-prompt">${child.prompt}</div>
            <textarea class="schema-box-input" data-key="${child.key}" placeholder="Votre réponse..."></textarea>
          </div>`;
      });
      html += '</div>';
    });
    html += '</div>';

    html += '</div>'; // schema-horizontal
    html += '</div>'; // schema-b-container

    // Draw connectors after render
    setTimeout(() => drawSchemaConnectors(), 50);

    return html;
  }

  // ── Draw SVG connectors for horizontal schema ──────────────
  function drawSchemaConnectors() {
    const container = document.getElementById('schema-h');
    if (!container) return;

    const root = container.querySelector('.schema-col-root .schema-box-root');
    const centrals = container.querySelectorAll('.schema-col-central .schema-box-central');
    const childGroups = container.querySelectorAll('.schema-branch-group');

    // Connector 1: Root → Centrals
    const conn1 = document.getElementById('conn1');
    if (conn1 && root && centrals.length === 2) {
      const rect = conn1.getBoundingClientRect();
      const rootRect = root.getBoundingClientRect();
      const c1Rect = centrals[0].getBoundingClientRect();
      const c2Rect = centrals[1].getBoundingClientRect();

      const startY = rootRect.top + rootRect.height / 2 - rect.top;
      const endY1 = c1Rect.top + c1Rect.height / 2 - rect.top;
      const endY2 = c2Rect.top + c2Rect.height / 2 - rect.top;

      conn1.innerHTML = `<svg width="100%" height="100%" style="position:absolute;top:0;left:0;overflow:visible">
        <line x1="0" y1="${startY}" x2="${rect.width}" y2="${endY1}" class="connector-line"/>
        <line x1="0" y1="${startY}" x2="${rect.width}" y2="${endY2}" class="connector-line"/>
      </svg>`;
    }

    // Connector 2: Centrals → Children
    const conn2 = document.getElementById('conn2');
    if (conn2 && centrals.length === 2 && childGroups.length === 2) {
      const rect = conn2.getBoundingClientRect();
      let svgContent = '<svg width="100%" height="100%" style="position:absolute;top:0;left:0;overflow:visible">';

      centrals.forEach((central, idx) => {
        const cRect = central.getBoundingClientRect();
        const startY = cRect.top + cRect.height / 2 - rect.top;
        const children = childGroups[idx].querySelectorAll('.schema-box-child');

        children.forEach(child => {
          const chRect = child.getBoundingClientRect();
          const endY = chRect.top + chRect.height / 2 - rect.top;
          svgContent += `<line x1="0" y1="${startY}" x2="${rect.width}" y2="${endY}" class="connector-line"/>`;
        });
      });

      svgContent += '</svg>';
      conn2.innerHTML = svgContent;
    }
  }

  // Redraw on resize
  window.addEventListener('resize', () => {
    if (questions[currentIndex] && questions[currentIndex].type === 'schema_b') {
      drawSchemaConnectors();
    }
  });

  // ── Render: Development ────────────────────────────────────
  function renderDevelopment(q) {
    let html = '<div class="development-container">';
    html += '<div class="dev-schema">';
    q.columns.forEach(col => {
      html += `
        <div class="dev-column">
          <div class="dev-column-title">${col.title}</div>
          <div class="dev-field">
            <div class="dev-field-label">${col.actionPrompt}</div>
            <textarea class="dev-field-input" id="dev-action-${q.id}-${col.key}" placeholder="Nommez l'action..."></textarea>
          </div>
          <div class="dev-field">
            <div class="dev-field-label">${col.explanationPrompt}</div>
            <textarea class="dev-field-input" id="dev-expl-${q.id}-${col.key}" placeholder="Expliquez pourquoi..."></textarea>
          </div>
        </div>`;
    });
    html += '</div>';
    html += `
      <div class="dev-essay-section">
        <div class="dev-essay-label">${q.essayPrompt}</div>
        <textarea class="dev-essay-input" id="dev-essay-${q.id}" placeholder="Rédigez votre texte explicatif ici (environ 150 mots)..."></textarea>
        <div class="dev-word-count" id="word-count-${q.id}">0 mot</div>
      </div>`;
    html += '</div>';
    return html;
  }

  // ── Restore Saved Answer ───────────────────────────────────
  function restoreAnswer(q) {
    const saved = answers[q.id];
    if (!saved) return;
    switch (q.type) {
      case 'chronology': {
        document.querySelectorAll('.chrono-select').forEach(s => {
          if (saved[s.dataset.key]) s.value = saved[s.dataset.key];
        });
        break;
      }
      case 'short_answer':
      case 'multi_part': {
        (q.fields || []).forEach(f => {
          const el = document.getElementById(`field-${q.id}-${f.key}`);
          if (el && saved[f.key]) el.value = saved[f.key];
        });
        break;
      }
      case 'matching': {
        q.items.forEach(item => {
          const sel = document.getElementById(`match-${q.id}-${item.key}`);
          if (sel && saved[item.key]) sel.value = saved[item.key];
        });
        break;
      }
      case 'before_after': {
        q.items.forEach(item => {
          if (saved[item.key]) {
            const radio = document.querySelector(`input[name="ba-${q.id}-${item.key}"][value="${saved[item.key]}"]`);
            if (radio) { radio.checked = true; radio.closest('.ba-btn').classList.add('selected'); }
          }
        });
        break;
      }
      case 'schema_b': {
        document.querySelectorAll('.schema-box-input').forEach(inp => {
          if (saved[inp.dataset.key]) inp.value = saved[inp.dataset.key];
        });
        break;
      }
      case 'development': {
        q.columns.forEach(col => {
          const a = document.getElementById(`dev-action-${q.id}-${col.key}`);
          const e = document.getElementById(`dev-expl-${q.id}-${col.key}`);
          if (a && saved[`${col.key}_action`]) a.value = saved[`${col.key}_action`];
          if (e && saved[`${col.key}_explanation`]) e.value = saved[`${col.key}_explanation`];
        });
        const essay = document.getElementById(`dev-essay-${q.id}`);
        if (essay && saved.essay) {
          essay.value = saved.essay;
          const words = saved.essay.trim().split(/\s+/).filter(w => w.length > 0).length;
          const counter = document.getElementById(`word-count-${q.id}`);
          if (counter) counter.textContent = `${words} mot${words !== 1 ? 's' : ''}`;
        }
        break;
      }
    }
  }

  // ── Check Answer ───────────────────────────────────────────
  function checkAnswer() {
    saveCurrentAnswer();
    const q = questions[currentIndex];
    if (checked[q.id]) return;
    const isAutoGradeable = ['chronology', 'matching', 'before_after'].includes(q.type);
    if (isAutoGradeable) autoGrade(q);
    else showSelfAssessment(q);
    document.getElementById('btn-check').classList.add('hidden');
  }

  // ── Auto-Grade ─────────────────────────────────────────────
  function autoGrade(q) {
    const ua = answers[q.id];
    let earned = 0, isCorrect = false, details = '';

    switch (q.type) {
      case 'chronology': {
        if (!ua) break;
        const uo = [];
        let valid = true;
        q.items.forEach(item => {
          const pos = parseInt(ua[item.key]);
          if (!pos || pos < 1 || pos > q.items.length) valid = false;
          else uo.push({ key: item.key, pos });
        });
        if (valid) {
          uo.sort((a, b) => a.pos - b.pos);
          if (JSON.stringify(uo.map(u => u.key)) === JSON.stringify(q.correctOrder)) {
            earned = q.points; isCorrect = true;
          }
        }
        details = `L'ordre correct est : ${q.correctOrder.join(' → ')}. ${q.explanation || ''}`;
        break;
      }
      case 'matching': {
        if (!ua) break;
        let cc = 0;
        const total = Object.keys(q.correctMatches).length;
        Object.entries(q.correctMatches).forEach(([k, v]) => { if (ua[k] === v) cc++; });
        earned = cc === total ? q.points : (cc > 0 ? 1 : 0);
        isCorrect = (cc === total);
        details = Object.entries(q.correctMatches).map(([k, v]) => {
          const item = q.items.find(i => i.key === k);
          return `« ${item.label} » → ${v}`;
        }).join('\n') + '\n\n' + (q.explanation || '');
        break;
      }
      case 'before_after': {
        if (!ua) break;
        let cc = 0;
        const total = Object.keys(q.correctAnswers).length;
        Object.entries(q.correctAnswers).forEach(([k, v]) => { if (ua[k] === v) cc++; });
        earned = cc === total ? q.points : (cc > 0 ? 1 : 0);
        isCorrect = (cc === total);
        details = Object.entries(q.correctAnswers).map(([k, v]) => {
          const item = q.items.find(i => i.key === k);
          return `${k}) ${item.label} → ${v} ${q.pivot}`;
        }).join('\n') + '\n\n' + (q.explanation || '');
        break;
      }
    }

    scores[q.id] = earned;
    checked[q.id] = true;

    const panel = document.getElementById('autograde-panel');
    panel.classList.remove('hidden');
    const el = document.getElementById('autograde-result');
    const partial = earned > 0 && earned < q.points;
    if (isCorrect) { el.className = 'autograde-result is-correct'; el.innerHTML = `✓ Correct — ${earned}/${q.points} pts`; }
    else if (partial) { el.className = 'autograde-result is-partial'; el.innerHTML = `~ Partiel — ${earned}/${q.points} pts`; }
    else { el.className = 'autograde-result is-incorrect'; el.innerHTML = `✗ Incorrect — 0/${q.points} pts`; }
    document.getElementById('autograde-explanation').textContent = details;
    updateNavGrid();
  }

  // ── Self-Assessment ────────────────────────────────────────
  function showSelfAssessment(q) {
    const panel = document.getElementById('assessment-panel');
    panel.classList.remove('hidden');

    const expectedEl = document.getElementById('expected-answer');
    let html = '<div class="expected-answer-title">Réponse attendue</div>';

    if (q.type === 'short_answer' && q.expectedAnswer) {
      html += `<div class="expected-answer-text">${q.expectedAnswer}</div>`;
    } else if (q.type === 'multi_part' && q.expectedAnswers) {
      Object.entries(q.expectedAnswers).forEach(([key, val]) => {
        const field = q.fields.find(f => f.key === key);
        html += `<div class="expected-answer-part"><div class="expected-answer-part-label">${field ? field.label : key} :</div><div class="expected-answer-text">${val}</div></div>`;
      });
    } else if (q.type === 'schema_b' && q.expectedAnswers) {
      Object.entries(q.expectedAnswers).forEach(([key, val]) => {
        html += `<div class="expected-answer-part"><div class="expected-answer-part-label">${key} :</div><div class="expected-answer-text">${val}</div></div>`;
      });
    } else if (q.type === 'development') {
      q.columns.forEach(col => {
        html += `<div class="expected-answer-part"><div class="expected-answer-part-label">${col.title} — Action :</div><div class="expected-answer-text">${col.expectedAction}</div></div>`;
        html += `<div class="expected-answer-part"><div class="expected-answer-part-label">${col.title} — Explication :</div><div class="expected-answer-text">${col.expectedExplanation}</div></div>`;
      });
    }
    expectedEl.innerHTML = html;

    const criteriaEl = document.getElementById('assessment-criteria');
    if (q.criteria) {
      criteriaEl.innerHTML = `
        <div class="criteria-item"><span class="criteria-label c-correct">Correct :</span><span>${q.criteria.correct}</span></div>
        <div class="criteria-item"><span class="criteria-label c-partial">Partiel :</span><span>${q.criteria.partial}</span></div>
        <div class="criteria-item"><span class="criteria-label c-incorrect">Incorrect :</span><span>${q.criteria.incorrect}</span></div>`;
    } else { criteriaEl.innerHTML = ''; }

    const fp = q.points, hp = Math.floor(q.points / 2);
    document.getElementById('pts-correct').textContent = `(${fp} pt${fp > 1 ? 's' : ''})`;
    document.getElementById('pts-partial').textContent = `(${hp} pt${hp > 1 ? 's' : ''})`;
    document.getElementById('pts-incorrect').textContent = '(0 pt)';
  }

  function selfAssess(level) {
    const q = questions[currentIndex];
    const fp = q.points, hp = Math.floor(q.points / 2);
    scores[q.id] = level === 'correct' ? fp : level === 'partial' ? hp : 0;
    checked[q.id] = true;
    document.querySelectorAll('.assess-btn').forEach(b => { b.disabled = true; b.style.opacity = '0.5'; });
    const sel = document.querySelector(`.assess-btn.${level}`);
    if (sel) { sel.style.opacity = '1'; sel.style.transform = 'scale(1.05)'; }
    updateNavGrid();
  }

  // ── Show Grade Result (revisiting) ─────────────────────────
  function showGradeResult(q) {
    const isAuto = ['chronology', 'matching', 'before_after'].includes(q.type);
    if (isAuto) {
      const panel = document.getElementById('autograde-panel');
      panel.classList.remove('hidden');
      const earned = scores[q.id] || 0;
      const el = document.getElementById('autograde-result');
      if (earned === q.points) { el.className = 'autograde-result is-correct'; el.innerHTML = `✓ Correct — ${earned}/${q.points} pts`; }
      else if (earned > 0) { el.className = 'autograde-result is-partial'; el.innerHTML = `~ Partiel — ${earned}/${q.points} pts`; }
      else { el.className = 'autograde-result is-incorrect'; el.innerHTML = `✗ Incorrect — 0/${q.points} pts`; }

      let d = '';
      if (q.type === 'chronology') d = `L'ordre correct est : ${q.correctOrder.join(' → ')}. ${q.explanation || ''}`;
      else if (q.type === 'matching') d = Object.entries(q.correctMatches).map(([k,v]) => { const i = q.items.find(x=>x.key===k); return `« ${i.label} » → ${v}`; }).join('\n');
      else if (q.type === 'before_after') d = Object.entries(q.correctAnswers).map(([k,v]) => { const i = q.items.find(x=>x.key===k); return `${k}) ${i.label} → ${v} ${q.pivot}`; }).join('\n');
      document.getElementById('autograde-explanation').textContent = d;
    } else {
      showSelfAssessment(q);
      document.querySelectorAll('.assess-btn').forEach(b => { b.disabled = true; b.style.opacity = '0.5'; });
      const earned = scores[q.id] || 0;
      let cls = earned === q.points ? '.correct' : earned > 0 ? '.partial' : '.incorrect';
      const b = document.querySelector(`.assess-btn${cls}`);
      if (b) { b.style.opacity = '1'; b.style.transform = 'scale(1.05)'; }
    }
  }

  // ── Submit & Results ───────────────────────────────────────
  function submitExam() {
    saveCurrentAnswer();
    clearInterval(timerInterval);
    showResults();
  }

  function showResults() {
    showScreen('results');
    let total = 0, sA = 0, sB = 0, sC = 0;
    questions.forEach(q => {
      const p = scores[q.id] || 0; total += p;
      if (q.section === 'A') sA += p;
      else if (q.section === 'B') sB += p;
      else sC += p;
    });

    document.getElementById('score-value').textContent = total;
    document.getElementById('score-a').textContent = `${sA} / 44`;
    document.getElementById('score-b').textContent = `${sB} / 8`;
    document.getElementById('score-c').textContent = `${sC} / 8`;

    const pct = Math.round((total / 60) * 100);
    document.getElementById('score-percentage').textContent = `${pct}%`;

    let v = '';
    if (pct >= 80) v = '🌟 Excellent! Tu es bien préparé(e) pour l\'examen.';
    else if (pct >= 60) v = '✅ Bien! Tu maîtrises les bases, continue à réviser.';
    else if (pct >= 50) v = '⚠️ Passable. Certains concepts nécessitent plus de travail.';
    else v = '📚 Reprends les périodes où tu as perdu des points.';
    document.getElementById('score-verdict').textContent = v;

    const circ = 2 * Math.PI * 88;
    setTimeout(() => {
      document.getElementById('score-circle-fill').style.strokeDashoffset = circ - (total / 60) * circ;
    }, 100);

    const svg = document.querySelector('.score-circle');
    if (svg && !svg.querySelector('defs')) {
      const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
      defs.innerHTML = `<linearGradient id="score-gradient" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" style="stop-color:#4f8cff"/><stop offset="50%" style="stop-color:#a855f7"/><stop offset="100%" style="stop-color:#ec4899"/></linearGradient>`;
      svg.insertBefore(defs, svg.firstChild);
    }

    const detailEl = document.getElementById('results-detail');
    let dh = '<h3>Détail par question</h3>';
    questions.forEach(q => {
      const p = scores[q.id] || 0;
      const g = checked[q.id];
      let sc = 'not-graded';
      if (g) sc = p === q.points ? 'full' : p > 0 ? 'partial-score' : 'zero';
      dh += `<div class="result-item"><span class="result-q">Q${q.id}. ${q.operation} (${q.period})</span><span class="result-score ${sc}">${g ? p + '/' + q.points : 'Non évalué'}</span></div>`;
    });
    detailEl.innerHTML = dh;
  }

  function restart() {
    currentIndex = 0; answers = {}; scores = {}; checked = {};
    timeRemaining = data.exam.duration * 60;
    document.getElementById('score-circle-fill').style.strokeDashoffset = 553;
    showScreen('landing');
  }

  function reviewAnswers() {
    showScreen('exam');
    goToQuestion(0);
    clearInterval(timerInterval);
    document.getElementById('timer-display').textContent = 'Révision';
  }

  // ── Event delegation ───────────────────────────────────────
  document.addEventListener('click', (e) => {
    const baBtn = e.target.closest('.ba-btn');
    if (baBtn) {
      const radio = baBtn.querySelector('input[type="radio"]');
      if (!radio) return;
      document.querySelectorAll(`input[name="${radio.name}"]`).forEach(r => {
        r.closest('.ba-btn').classList.remove('selected');
      });
      radio.checked = true;
      baBtn.classList.add('selected');
    }
  });

  // ── Boot ───────────────────────────────────────────────────
  init();

  return {
    startExam, prevQuestion, nextQuestion, checkAnswer,
    selfAssess, submitExam, restart, reviewAnswers,
    toggleNav, toggleDossierModal, switchDossierTab
  };
})();
