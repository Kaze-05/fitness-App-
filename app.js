const App = {
  view: 'dashboard', workouts: [], habits: [], challenges: [], journal: [], habitEntriesCache: [],
  async init() {
    await DB.init(); await Challenge.seed(); await this.refresh(); this.bind(); this.render();
    if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  },
  async refresh() {
    const names = ['workouts', 'habits', 'challenges', 'journal', 'habitEntries'];
    const values = await Promise.all(names.map(s => DB.all(s)));
    [this.workouts, this.habits, this.challenges, this.journal, this.habitEntriesCache] = values;
  },
  bind() {
    document.addEventListener('click', async e => {
      const nav = e.target.closest('[data-view]');
      if (nav) { this.view = nav.dataset.view; await this.render(); return; }
      const el = e.target.closest('[data-action]');
      if (el) { try { await this.action(el.dataset.action, el); } catch (err) { this.toast(err.message || 'Aktion fehlgeschlagen'); } return; }
      const day = e.target.closest('[data-day]'); if (day) this.dayDetail(day.dataset.day);
      if (e.target.closest('[data-close]')) document.querySelector('#modal').close();
    });
    document.querySelector('#modal').addEventListener('click', e => { if (e.target.id === 'modal') e.target.close(); });
    document.addEventListener('submit', async e => {
      const form = e.target;
      try {
        if (form.id === 'workout-form') {
          e.preventDefault(); const fd = new FormData(form);
          const sets = String(fd.get('sets') || '').split(',').map(Number).filter(x => x > 0);
          await Challenge.logWorkout(fd.get('challenge'), dateKey(), Number(fd.get('reps')), sets, fd.get('effort'), fd.get('note'));
          document.querySelector('#modal').close(); await this.refresh(); this.render(); this.toast('Training gespeichert');
        } else if (form.id === 'habit-form') {
          e.preventDefault(); await Habits.save(new FormData(form).get('name'));
          document.querySelector('#modal').close(); await this.refresh(); this.render();
        } else if (form.id === 'journal-form') {
          e.preventDefault(); const fd = new FormData(form);
          await Journal.save(fd.get('date'), { energy: Number(fd.get('energy')), motivation: Number(fd.get('motivation')), sleep: Number(fd.get('sleep')), note: fd.get('note') });
          document.querySelector('#modal').close(); await this.refresh(); this.toast('Tagebuch gespeichert');
        }
      } catch (err) { e.preventDefault(); this.toast(err.message || 'Speichern fehlgeschlagen'); }
    });
  },
  isRestDay(date) {
    const c = this.challenges.find(x => x.status === 'active' && date >= x.startDate); if (!c) return false;
    const n = Challenge.dayNumber(c, date); return n >= 1 && n <= c.duration && Challenge.day(c, n) === 0;
  },
  async action(a, el) {
    if (a === 'toggle-habit') { await Habits.toggle(el.dataset.id, el.dataset.done !== 'true'); await this.refresh(); this.render(); }
    if (a === 'workout') {
      const c = this.challenges.find(x => x.id === el.dataset.id), n = Challenge.dayNumber(c), target = Challenge.day(c, n);
      if (target === 0) return this.toast('Regenerationstag: heute keine zusätzlichen Wiederholungen.');
      this.modal(`<div class="section-kicker">TRAINING ERFASSEN · TAG ${n}</div><h2 class="page-title">${target} Liegestütze</h2><form id="workout-form"><input type="hidden" name="challenge" value="${c.id}"><label class="form-label">Absolvierte Wiederholungen</label><input class="form-control" name="reps" type="number" min="0" max="999" value="${target}" required><label class="form-label">Sätze (Wiederholungen mit Komma trennen)</label><input class="form-control" name="sets" placeholder="z. B. 12, 10, 10"><label class="form-label">Tagesform</label><select class="form-control" name="effort"><option value="good">Gut</option><option value="normal" selected>Normal</option><option value="tired">Müde</option><option value="pain">Schmerzen</option></select><label class="form-label">Notiz</label><input class="form-control" name="note" placeholder="Optional"><button class="btn full">Training speichern</button></form>`);
    }
    if (a === 'add-habit') this.modal(`<h2 class="page-title">Gewohnheit hinzufügen</h2><form id="habit-form"><label class="form-label">Name</label><input class="form-control" name="name" maxlength="60" required placeholder="z. B. 10 Minuten lesen"><button class="btn full">Hinzufügen</button></form>`);
    if (a === 'journal') {
      const j = await Journal.get();
      this.modal(`<div class="section-kicker">TAGEBUCH · ${dateKey()}</div><h2 class="page-title">Tages-Check-in</h2><form id="journal-form"><input type="hidden" name="date" value="${dateKey()}"><label class="form-label">Energie (1–5)</label><input class="form-control" name="energy" type="number" min="1" max="5" value="${j?.energy || 3}"><label class="form-label">Motivation (1–5)</label><input class="form-control" name="motivation" type="number" min="1" max="5" value="${j?.motivation || 3}"><label class="form-label">Schlafqualität (1–5)</label><input class="form-control" name="sleep" type="number" min="1" max="5" value="${j?.sleep || 3}"><label class="form-label">Notiz</label><textarea class="form-control" name="note" rows="4">${this.esc(j?.note || '')}</textarea><button class="btn full">Eintrag speichern</button></form>`);
    }
    if (a === 'new-challenge') this.modal(`<h2 class="page-title">Challenge erstellen</h2><form id="challenge-form"><label class="form-label">Name</label><input class="form-control" id="new-c-name" required><label class="form-label">Beschreibung</label><input class="form-control" id="new-c-desc"><label class="form-label">Dauer in Tagen</label><input class="form-control" id="new-c-days" type="number" min="1" max="365" value="30"><label class="form-label">Tägliches Ziel</label><input class="form-control" id="new-c-goal" type="number" min="1" value="20"><button class="btn full" type="button" id="create-c">Challenge starten</button></form>`);
    if (a === 'pause' || a === 'resume') { const c = this.challenges.find(x => x.id === el.dataset.id); c.status = a === 'pause' ? 'paused' : 'active'; await DB.put('challenges', c); await this.refresh(); this.render(); }
    if (a === 'finish' && confirm('Challenge wirklich beenden?')) { const c = this.challenges.find(x => x.id === el.dataset.id); c.status = 'completed'; await DB.put('challenges', c); await Achievements.check(); await this.refresh(); this.render(); }
    if (a === 'export') { const data = await DB.exportAll(), blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), url = URL.createObjectURL(blob), link = document.createElement('a'); link.href = url; link.download = `pace-backup-${dateKey()}.json`; link.click(); URL.revokeObjectURL(url); }
    if (a === 'import') document.querySelector('#import-file').click();
    if (a === 'reset' && confirm('Alle App-Daten unwiderruflich löschen?')) { for (const s of DB.stores) await DB.replace(s, []); await Challenge.seed(); await this.refresh(); this.render(); }
    if (a === 'prev-month') { Calendar.month.setMonth(Calendar.month.getMonth() - 1); this.render(); }
    if (a === 'next-month') { Calendar.month.setMonth(Calendar.month.getMonth() + 1); this.render(); }
    if (a === 'save-name') { localStorage.setItem('pace_name', document.querySelector('#profile-name').value); this.toast('Name gespeichert'); }
  },
  modal(html) {
    document.querySelector('#modal-content').innerHTML = html; const d = document.querySelector('#modal'); d.showModal();
    const create = document.querySelector('#create-c');
    if (create) create.onclick = async () => {
      const name = document.querySelector('#new-c-name').value.trim(), desc = document.querySelector('#new-c-desc').value;
      const days = Number(document.querySelector('#new-c-days').value), goal = Number(document.querySelector('#new-c-goal').value);
      if (!name || days < 1 || days > 365 || goal < 1) return this.toast('Bitte gültige Angaben eingeben.');
      await Challenge.create({ name, description: desc, category: 'Eigene Challenge', type: 'reps', duration: days, startDate: dateKey(), plan: Array(days).fill(goal), adaptive: false });
      d.close(); await this.refresh(); this.render();
    };
    const file = document.querySelector('#import-file');
    if (file) file.onchange = async () => { const f = file.files[0]; if (!f) return; try { const data = JSON.parse(await f.text()); if (!data.version) throw Error(); await DB.importAll(data); await this.refresh(); this.render(); this.toast('Backup importiert'); } catch { this.toast('Datei konnte nicht importiert werden.'); } };
  },
  toast(t) { const el = document.querySelector('#toast'); el.textContent = t; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 2100); },
  async dayDetail(date) {
    const w = this.workouts.find(x => x.date === date), j = (await DB.all('journal')).find(x => x.date === date), es = (await DB.all('habitEntries')).filter(x => x.date === date);
    this.modal(`<div class="section-kicker">TAGESDETAIL</div><h2 class="page-title">${localDate(date).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</h2><div class="card"><div class="card-title">Training</div><p>${w ? `${w.reps} / ${w.target} Liegestütze · ${w.completed ? 'Ziel erreicht' : 'Ziel nicht erreicht'}` : 'Kein Training eingetragen'}</p></div><div class="card"><div class="card-title">Gewohnheiten</div><p>${es.filter(x => x.done).length} erledigt</p></div><div class="card"><div class="card-title">Tagebuch</div><p>${this.esc(j?.note || 'Kein Eintrag')}</p></div>`);
  },
  habitDone(id, date) { return this.habitEntriesCache.some(e => e.habitId === id && e.date === date && e.done); },
  esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
  async render() {
    document.querySelectorAll('.bottom-nav button').forEach(b => b.classList.toggle('active', b.dataset.view === this.view));
    const root = document.querySelector('#view'), today = dateKey(), active = this.challenges.find(c => c.status === 'active');
    const n = active ? Challenge.dayNumber(active) : 0, target = active && n >= 1 && n <= active.duration ? Challenge.day(active, n) : null;
    const work = this.workouts.find(w => w.date === today && w.challengeId === active?.id);
    if (this.view === 'dashboard') {
      const habits = this.habits.filter(h => h.active), done = habits.filter(h => this.habitDone(h.id, today)).length;
      root.innerHTML = `<div class="eyebrow">${new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</div><h1 class="page-title">Heute zählt.</h1><p class="sub">Konstanz entsteht durch Wiederholung.</p><div class="stats-grid"><div class="stat"><small>GEWOHNHEITEN</small><strong>${done}/${habits.length}</strong><small>heute erledigt</small></div><div class="stat"><small>TRAININGSTAGE</small><strong>${this.workouts.filter(w => w.completed).length}</strong><small>abgeschlossen</small></div></div>${active ? `<div class="card hero"><div class="hero-top"><span class="pill">CHALLENGE</span><span class="tiny">TAG ${Math.max(1, Math.min(n, active.duration))} / ${active.duration}</span></div><div class="hero-number">${target === 0 ? 'REST' : target ?? '—'} <span>${target === 0 ? 'Regeneration' : 'Liegestütze'}</span></div><div class="progress"><i style="width:${Math.max(0, Math.min(100, (n - 1) / active.duration * 100))}%"></i></div><div class="row between"><span class="tiny">${work ? `${work.reps} Wiederholungen erfasst` : target === 0 ? 'Erholung ist Teil des Plans' : 'Tagesziel noch offen'}</span>${target === 0 ? '<span class="tag rest">Regeneration</span>' : work?.completed ? '<span class="tag good">Erledigt</span>' : ''}</div><button class="btn full" style="margin-top:16px" ${target === 0 ? 'disabled' : ''} data-action="workout" data-id="${active.id}">${work ? 'Training bearbeiten' : 'Training erfassen'}</button></div>` : ''}<div class="section"><div class="card-head"><h2>Gewohnheiten</h2><button class="btn ghost" data-action="add-habit">+ Hinzufügen</button></div><div class="card">${habits.length ? habits.map(h => `<div class="habit"><button class="check ${this.habitDone(h.id, today) ? 'done' : ''}" data-action="toggle-habit" data-id="${h.id}" data-done="${this.habitDone(h.id, today)}">${this.habitDone(h.id, today) ? '✓' : ''}</button><div class="habit-name">${this.esc(h.name)}<div class="habit-meta">Tägliche Gewohnheit</div></div></div>`).join('') : '<div class="empty">Noch keine Gewohnheiten.</div>'}</div></div><div class="card"><div class="card-head"><span class="card-title">Tagesreflexion</span><button class="btn ghost" data-action="journal">Eintrag öffnen</button></div><p class="note">Halte Energie, Motivation und Schlaf fest, um Fortschritt und Belastung besser einzuordnen.</p></div>`;
    } else if (this.view === 'challenges') {
      root.innerHTML = `<h1 class="page-title">Challenges</h1><p class="sub">Ziele setzen. Fortschritt dokumentieren.</p><button class="btn full" data-action="new-challenge">+ Eigene Challenge erstellen</button>${this.challenges.map(c => `<div class="card"><div class="card-head"><div><div class="card-title">${this.esc(c.name)}</div><div class="tiny">${c.duration} Tage · ${this.esc(c.category)}</div></div><span class="tag ${c.status === 'active' ? 'good' : ''}">${c.status === 'active' ? 'Aktiv' : c.status === 'paused' ? 'Pausiert' : 'Beendet'}</span></div><p class="note">${this.esc(c.description || '')}</p><div class="progress"><i style="width:${Math.max(0, Math.min(100, (Challenge.dayNumber(c) - 1) / c.duration * 100))}%"></i></div><div class="row"><span class="tiny">${Math.max(0, Math.min(c.duration, Challenge.dayNumber(c) - 1))} / ${c.duration} Tage</span><span style="flex:1"></span>${c.status === 'active' ? `<button class="btn ghost" data-action="pause" data-id="${c.id}">Pausieren</button>` : c.status === 'paused' ? `<button class="btn ghost" data-action="resume" data-id="${c.id}">Fortsetzen</button>` : ''}<button class="btn ghost" data-action="finish" data-id="${c.id}">Beenden</button></div></div>`).join('')}`;
    } else if (this.view === 'calendar') {
      root.innerHTML = `<h1 class="page-title">Kalender</h1><p class="sub">Deine Aktivitäten im Überblick.</p><div class="card"><div class="card-head"><button class="btn ghost" data-action="prev-month">‹</button><strong>${Calendar.month.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}</strong><button class="btn ghost" data-action="next-month">›</button></div>${Calendar.render()}<p class="tiny">Grün: Ziel erreicht · Orange: Regeneration · Blau umrandet: Heute</p></div>`;
    } else if (this.view === 'statistics') {
      const total = this.workouts.reduce((n, w) => n + w.reps, 0), complete = this.workouts.filter(w => w.completed).length, sorted = [...this.workouts].sort((a, b) => a.date.localeCompare(b.date)).slice(-14);
      root.innerHTML = `<h1 class="page-title">Statistiken</h1><p class="sub">Nur dokumentierte Leistungen – keine Schätzwerte.</p><div class="stats-grid"><div class="stat"><small>WIEDERHOLUNGEN GESAMT</small><strong>${total}</strong></div><div class="stat"><small>TAGESDURCHSCHNITT</small><strong>${this.workouts.length ? Math.round(total / this.workouts.length) : 0}</strong></div><div class="stat"><small>BESTER TAG</small><strong>${this.workouts.length ? Math.max(...this.workouts.map(w => w.reps)) : 0}</strong></div><div class="stat"><small>ZIELERFÜLLUNG</small><strong>${this.workouts.length ? Math.round(complete / this.workouts.length * 100) : 0}%</strong></div></div><div class="card"><div class="card-title">Liegestütze · letzte Einträge</div>${Stats.chart(sorted)}</div>`;
    } else {
      root.innerHTML = `<h1 class="page-title">Profil</h1><p class="sub">Deine Daten und Einstellungen.</p><div class="card"><div class="card-title">Profil</div><label class="form-label">Name</label><input id="profile-name" class="form-control" value="${this.esc(localStorage.getItem('pace_name') || 'Athlet')}"><button class="btn secondary full" data-action="save-name">Namen speichern</button></div><div class="card"><div class="card-title">Datenverwaltung</div><p class="note">Deine Daten werden lokal auf diesem Gerät gespeichert. Erstelle regelmäßig ein Backup.</p><button class="btn full" data-action="export">Daten als JSON exportieren</button><button class="btn secondary full" style="margin-top:8px" data-action="import">Backup importieren</button><input id="import-file" type="file" accept="application/json" class="hidden"><button class="btn danger full" style="margin-top:8px" data-action="reset">Alle Daten zurücksetzen</button></div><div class="card"><div class="card-title">Erfolge</div>${(await DB.all('achievements')).map(a => `<div class="list-item"><strong>${ACHIEVEMENT_DEFS.find(d => d[0] === a.key)?.[1] || a.key}</strong><span class="tiny">${a.date}</span></div>`).join('') || '<div class="empty">Noch keine Erfolge freigeschaltet.</div>'}</div>`;
      const file = document.querySelector('#import-file'); if (file) file.onchange = async () => { const f = file.files[0]; if (!f) return; try { const data = JSON.parse(await f.text()); if (!data.version) throw Error(); await DB.importAll(data); await this.refresh(); this.render(); this.toast('Backup importiert'); } catch { this.toast('Datei konnte nicht importiert werden.'); } };
    }
  }
};
App.init().catch(e => console.error(e));
