/* ============================================================
   Calendar App — app.js
   ============================================================ */

// ── State ──────────────────────────────────────────────────
const state = {
  today: new Date(),
  current: new Date(),        // month/week/day being displayed
  selectedDate: new Date(),
  view: 'month',              // 'month' | 'week' | 'day'
  events: loadEvents(),
  editingId: null,
  popoverId: null,
};

// ── Persistence ────────────────────────────────────────────
function loadEvents() {
  try {
    return JSON.parse(localStorage.getItem('cal_events') || '[]');
  } catch { return []; }
}

function saveEvents() {
  localStorage.setItem('cal_events', JSON.stringify(state.events));
}

// ── Utilities ──────────────────────────────────────────────
function genId() {
  return '_' + Math.random().toString(36).slice(2, 10);
}

function dateKey(d) {
  // "YYYY-MM-DD"
  return d.toISOString().slice(0, 10);
}

function parseDate(str) {
  // "YYYY-MM-DD" → local Date at midnight
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

function startOfWeek(d) {
  const copy = new Date(d);
  copy.setDate(d.getDate() - d.getDay());
  return copy;
}

function addDays(d, n) {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + n);
  return copy;
}

function formatDate(d) {
  return d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

function formatShortDate(d) {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTime(t) {
  // "HH:MM" → "12:30 PM"
  const [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${hour}:${m.toString().padStart(2, '0')} ${ampm}`;
}

function timeToMinutes(t) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

// ── DOM refs ──────────────────────────────────────────────
const $ = id => document.getElementById(id);

const els = {
  miniMonthYear: $('mini-month-year'),
  miniDays: $('mini-days'),
  miniPrev: $('mini-prev'),
  miniNext: $('mini-next'),
  upcomingList: $('upcoming-list'),
  prevBtn: $('prev-btn'),
  nextBtn: $('next-btn'),
  todayBtn: $('today-btn'),
  currentMonthYear: $('current-month-year'),
  calendarGrid: $('calendar-grid'),
  monthView: $('month-view'),
  weekView: $('week-view'),
  dayView: $('day-view'),
  newEventBtn: $('new-event-btn'),
  // modal
  eventModal: $('event-modal'),
  modalTitle: $('modal-title'),
  eventForm: $('event-form'),
  eventName: $('event-name'),
  eventDate: $('event-date'),
  eventColor: $('event-color'),
  allDay: $('all-day'),
  timeFields: $('time-fields'),
  eventStart: $('event-start'),
  eventEnd: $('event-end'),
  eventDesc: $('event-desc'),
  eventRecur: $('event-recur'),
  modalClose: $('modal-close'),
  cancelBtn: $('cancel-btn'),
  deleteEventBtn: $('delete-event-btn'),
  // popover
  eventPopover: $('event-popover'),
  popoverClose: $('popover-close'),
  popoverColorBar: $('popover-color-bar'),
  popoverTitle: $('popover-title'),
  popoverDate: $('popover-date'),
  popoverTime: $('popover-time'),
  popoverDesc: $('popover-desc'),
  popoverEdit: $('popover-edit'),
  popoverDelete: $('popover-delete'),
};

// ── Event helpers ─────────────────────────────────────────
/**
 * Returns all event instances (including recurrence) that fall on `dateStr`.
 */
function eventsOnDate(dateStr) {
  const target = parseDate(dateStr);
  return state.events.filter(ev => {
    if (ev.date === dateStr) return true;
    if (ev.recur === 'none' || !ev.recur) return false;
    const start = parseDate(ev.date);
    if (target < start) return false;
    if (ev.recur === 'daily') return true;
    if (ev.recur === 'weekly') return target.getDay() === start.getDay();
    if (ev.recur === 'monthly') return target.getDate() === start.getDate();
    return false;
  });
}

function colorVar(color) {
  return `var(--color-${color || 'blue'})`;
}

// ── Rendering ─────────────────────────────────────────────
function render() {
  renderMiniCalendar();
  renderUpcoming();
  if (state.view === 'month') renderMonthView();
  else if (state.view === 'week') renderWeekView();
  else renderDayView();
}

// ── Mini Calendar ──────────────────────────────────────────
function renderMiniCalendar() {
  const year = state.current.getFullYear();
  const month = state.current.getMonth();
  els.miniMonthYear.textContent = state.current.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const startDow = first.getDay();

  els.miniDays.innerHTML = '';
  // padding
  for (let i = 0; i < startDow; i++) {
    const prev = new Date(year, month, -startDow + i + 1);
    els.miniDays.appendChild(miniDayEl(prev, true));
  }
  for (let d = 1; d <= last.getDate(); d++) {
    els.miniDays.appendChild(miniDayEl(new Date(year, month, d), false));
  }
  // fill remainder
  const total = startDow + last.getDate();
  const remainder = (7 - (total % 7)) % 7;
  for (let d = 1; d <= remainder; d++) {
    els.miniDays.appendChild(miniDayEl(new Date(year, month + 1, d), true));
  }
}

function miniDayEl(date, otherMonth) {
  const el = document.createElement('span');
  el.className = 'mini-day';
  el.textContent = date.getDate();
  if (otherMonth) el.classList.add('other-month');
  if (sameDay(date, state.today)) el.classList.add('today');
  if (sameDay(date, state.selectedDate)) el.classList.add('selected');
  const key = dateKey(date);
  if (eventsOnDate(key).length) el.classList.add('has-events');
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    state.selectedDate = date;
    state.current = new Date(date);
    render();
  });
  return el;
}

// ── Upcoming ───────────────────────────────────────────────
function renderUpcoming() {
  const upcoming = [];
  // next 30 days
  for (let i = 0; i <= 30; i++) {
    const d = addDays(state.today, i);
    const key = dateKey(d);
    const evs = eventsOnDate(key);
    evs.forEach(ev => upcoming.push({ ev, date: d }));
  }
  upcoming.sort((a, b) => a.date - b.date);
  const top = upcoming.slice(0, 6);

  els.upcomingList.innerHTML = '';
  if (!top.length) {
    const li = document.createElement('li');
    li.className = 'upcoming-empty';
    li.textContent = 'No upcoming events';
    els.upcomingList.appendChild(li);
    return;
  }
  top.forEach(({ ev, date }) => {
    const li = document.createElement('li');
    li.className = 'upcoming-item';
    li.style.borderLeftColor = colorVar(ev.color);
    li.innerHTML = `<div class="ev-title">${escHtml(ev.title)}</div>
      <div class="ev-date">${formatShortDate(date)}${ev.allDay ? '' : ' · ' + formatTime(ev.startTime)}</div>`;
    li.addEventListener('click', () => {
      state.selectedDate = date;
      state.current = new Date(date);
      state.view = 'day';
      setActiveView('day');
      render();
    });
    els.upcomingList.appendChild(li);
  });
}

// ── Month View ─────────────────────────────────────────────
function renderMonthView() {
  const year = state.current.getFullYear();
  const month = state.current.getMonth();
  els.currentMonthYear.textContent = state.current.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const startDow = first.getDay();

  els.calendarGrid.innerHTML = '';
  const days = [];

  for (let i = 0; i < startDow; i++) {
    days.push({ date: new Date(year, month, -startDow + i + 1), current: false });
  }
  for (let d = 1; d <= last.getDate(); d++) {
    days.push({ date: new Date(year, month, d), current: true });
  }
  const remainder = (7 - (days.length % 7)) % 7;
  for (let d = 1; d <= remainder; d++) {
    days.push({ date: new Date(year, month + 1, d), current: false });
  }

  days.forEach(({ date, current }) => {
    const cell = document.createElement('div');
    cell.className = 'calendar-cell';
    if (!current) cell.classList.add('other-month');
    if (sameDay(date, state.today)) cell.classList.add('today');
    if (sameDay(date, state.selectedDate)) cell.classList.add('selected');

    const dateNum = document.createElement('div');
    dateNum.className = 'cell-date';
    dateNum.textContent = date.getDate();
    cell.appendChild(dateNum);

    const key = dateKey(date);
    const evs = eventsOnDate(key);
    const evContainer = document.createElement('div');
    evContainer.className = 'cell-events';

    const MAX = 3;
    evs.slice(0, MAX).forEach(ev => {
      const chip = document.createElement('div');
      chip.className = `event-chip ${ev.color || 'blue'}`;
      chip.textContent = ev.title;
      chip.addEventListener('click', e => { e.stopPropagation(); showPopover(ev, e, date); });
      evContainer.appendChild(chip);
    });
    if (evs.length > MAX) {
      const more = document.createElement('div');
      more.className = 'more-events';
      more.textContent = `+${evs.length - MAX} more`;
      more.addEventListener('click', e => { e.stopPropagation(); openDayFromMonth(date); });
      evContainer.appendChild(more);
    }
    cell.appendChild(evContainer);

    cell.addEventListener('click', () => {
      state.selectedDate = date;
      openModal(null, key);
    });
    els.calendarGrid.appendChild(cell);
  });
}

function openDayFromMonth(date) {
  state.selectedDate = date;
  state.current = new Date(date);
  state.view = 'day';
  setActiveView('day');
  render();
}

// ── Week View ──────────────────────────────────────────────
function renderWeekView() {
  const sw = startOfWeek(state.current);
  const endW = addDays(sw, 6);
  const fmt = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  els.currentMonthYear.textContent = `${fmt(sw)} – ${fmt(endW)}, ${sw.getFullYear()}`;

  // day headers
  const dhCont = $('week-day-headers');
  dhCont.innerHTML = '';
  for (let i = 0; i < 7; i++) {
    const d = addDays(sw, i);
    const cell = document.createElement('div');
    cell.className = 'week-day-header-cell';
    if (sameDay(d, state.today)) cell.classList.add('today');
    cell.innerHTML = `<div class="wh-name">${d.toLocaleDateString('en-US', { weekday: 'short' })}</div>
      <div class="wh-num">${d.getDate()}</div>`;
    dhCont.appendChild(cell);
  }

  // time labels
  const tlCont = $('week-time-labels');
  tlCont.innerHTML = '';
  for (let h = 0; h < 24; h++) {
    const lbl = document.createElement('div');
    lbl.className = 'week-time-label';
    lbl.textContent = h === 0 ? '' : (h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`);
    tlCont.appendChild(lbl);
  }

  // columns
  const colCont = $('week-columns');
  colCont.innerHTML = '';
  for (let i = 0; i < 7; i++) {
    const d = addDays(sw, i);
    const col = document.createElement('div');
    col.className = 'week-col';
    // hour slots
    for (let h = 0; h < 24; h++) {
      const slot = document.createElement('div');
      slot.className = 'week-col-hour';
      const hh = String(h).padStart(2, '0');
      slot.addEventListener('click', () => {
        state.selectedDate = d;
        openModal(null, dateKey(d), `${hh}:00`, `${String(h + 1).padStart(2, '0')}:00`);
      });
      col.appendChild(slot);
    }
    // events
    const key = dateKey(d);
    eventsOnDate(key).filter(ev => !ev.allDay).forEach(ev => {
      const el = createTimeEventEl(ev, 'week-event');
      col.appendChild(el);
    });
    colCont.appendChild(col);
  }
}

// ── Day View ───────────────────────────────────────────────
function renderDayView() {
  els.currentMonthYear.textContent = formatDate(state.current);
  $('day-view-title').textContent = formatDate(state.current);

  // time labels
  const tlCont = $('day-time-labels');
  tlCont.innerHTML = '';
  for (let h = 0; h < 24; h++) {
    const lbl = document.createElement('div');
    lbl.className = 'day-time-label';
    lbl.textContent = h === 0 ? '' : (h < 12 ? `${h} AM` : h === 12 ? '12 PM' : `${h - 12} PM`);
    tlCont.appendChild(lbl);
  }

  const col = $('day-column');
  col.innerHTML = '';
  for (let h = 0; h < 24; h++) {
    const slot = document.createElement('div');
    slot.className = 'day-col-hour';
    const hh = String(h).padStart(2, '0');
    slot.addEventListener('click', () => {
      openModal(null, dateKey(state.current), `${hh}:00`, `${String(h + 1).padStart(2, '0')}:00`);
    });
    col.appendChild(slot);
  }

  const key = dateKey(state.current);
  eventsOnDate(key).filter(ev => !ev.allDay).forEach(ev => {
    const el = createTimeEventEl(ev, 'day-event');
    col.appendChild(el);
  });

  // All-day banner at top
  const allDayEvs = eventsOnDate(key).filter(ev => ev.allDay);
  if (allDayEvs.length) {
    const banner = document.createElement('div');
    banner.style.cssText = 'background:#f0f3ff;padding:6px 8px;display:flex;flex-wrap:wrap;gap:4px;';
    allDayEvs.forEach(ev => {
      const chip = document.createElement('span');
      chip.className = `event-chip ${ev.color || 'blue'}`;
      chip.textContent = ev.title;
      chip.addEventListener('click', e => showPopover(ev, e, state.current));
      banner.appendChild(chip);
    });
    col.prepend(banner);
  }
}

function createTimeEventEl(ev, cls) {
  const start = timeToMinutes(ev.startTime || '00:00');
  const end = timeToMinutes(ev.endTime || '01:00');
  const topPct = (start / (24 * 60)) * 100;
  const heightPct = ((end - start) / (24 * 60)) * 100;
  const el = document.createElement('div');
  el.className = cls;
  el.style.background = colorVar(ev.color);
  el.style.top = `${topPct}%`;
  el.style.height = `${Math.max(heightPct, 1.5)}%`;
  el.textContent = ev.title;
  el.addEventListener('click', e => { e.stopPropagation(); showPopover(ev, e, parseDate(ev.date)); });
  return el;
}

// ── Popover ────────────────────────────────────────────────
function showPopover(ev, e, date) {
  closePopover();
  state.popoverId = ev.id;
  const p = els.eventPopover;
  els.popoverColorBar.style.background = colorVar(ev.color);
  els.popoverTitle.textContent = ev.title;
  els.popoverDate.textContent = formatShortDate(date);
  els.popoverTime.textContent = ev.allDay ? 'All day' : `${formatTime(ev.startTime)} – ${formatTime(ev.endTime)}`;
  els.popoverDesc.textContent = ev.description || '';
  els.popoverDesc.style.display = ev.description ? '' : 'none';

  p.classList.remove('hidden');
  // Position near click
  const rect = e.target.getBoundingClientRect();
  const pw = 280, ph = 200;
  let left = rect.right + 8;
  let top = rect.top;
  if (left + pw > window.innerWidth) left = rect.left - pw - 8;
  if (top + ph > window.innerHeight) top = window.innerHeight - ph - 10;
  p.style.left = `${left}px`;
  p.style.top = `${Math.max(top, 10)}px`;
}

function closePopover() {
  els.eventPopover.classList.add('hidden');
  state.popoverId = null;
}

els.popoverClose.addEventListener('click', closePopover);

els.popoverEdit.addEventListener('click', () => {
  const ev = state.events.find(e => e.id === state.popoverId);
  if (ev) { closePopover(); openModal(ev); }
});

els.popoverDelete.addEventListener('click', () => {
  deleteEvent(state.popoverId);
  closePopover();
});

document.addEventListener('click', (e) => {
  if (!els.eventPopover.classList.contains('hidden') &&
      !els.eventPopover.contains(e.target)) {
    closePopover();
  }
});

// ── Modal ──────────────────────────────────────────────────
function openModal(ev, dateStr, startTime, endTime) {
  closePopover();
  els.eventModal.classList.remove('hidden');
  els.deleteEventBtn.classList.add('hidden');

  if (ev) {
    // editing
    state.editingId = ev.id;
    els.modalTitle.textContent = 'Edit Event';
    els.eventName.value = ev.title;
    els.eventDate.value = ev.date;
    els.eventColor.value = ev.color || 'blue';
    els.allDay.checked = ev.allDay;
    els.eventStart.value = ev.startTime || '09:00';
    els.eventEnd.value = ev.endTime || '10:00';
    els.eventDesc.value = ev.description || '';
    els.eventRecur.value = ev.recur || 'none';
    els.deleteEventBtn.classList.remove('hidden');
  } else {
    state.editingId = null;
    els.modalTitle.textContent = 'New Event';
    els.eventForm.reset();
    els.eventDate.value = dateStr || dateKey(state.selectedDate);
    els.allDay.checked = !startTime;
    if (startTime) {
      els.eventStart.value = startTime;
      els.eventEnd.value = endTime || startTime;
    }
  }
  toggleTimeFields();
  els.eventName.focus();
}

function closeModal() {
  els.eventModal.classList.add('hidden');
  state.editingId = null;
}

function toggleTimeFields() {
  els.timeFields.classList.toggle('hidden', els.allDay.checked);
}

els.allDay.addEventListener('change', toggleTimeFields);
els.modalClose.addEventListener('click', closeModal);
els.cancelBtn.addEventListener('click', closeModal);
els.eventModal.addEventListener('click', e => { if (e.target === els.eventModal) closeModal(); });

els.eventForm.addEventListener('submit', e => {
  e.preventDefault();
  const ev = {
    id: state.editingId || genId(),
    title: els.eventName.value.trim(),
    date: els.eventDate.value,
    color: els.eventColor.value,
    allDay: els.allDay.checked,
    startTime: els.allDay.checked ? null : els.eventStart.value,
    endTime: els.allDay.checked ? null : els.eventEnd.value,
    description: els.eventDesc.value.trim(),
    recur: els.eventRecur.value,
  };
  if (!ev.title) return;

  if (state.editingId) {
    const idx = state.events.findIndex(e => e.id === state.editingId);
    if (idx !== -1) state.events[idx] = ev;
  } else {
    state.events.push(ev);
  }
  saveEvents();
  closeModal();
  render();
});

els.deleteEventBtn.addEventListener('click', () => {
  if (state.editingId) { deleteEvent(state.editingId); closeModal(); }
});

function deleteEvent(id) {
  state.events = state.events.filter(e => e.id !== id);
  saveEvents();
  render();
}

// ── Navigation ─────────────────────────────────────────────
els.prevBtn.addEventListener('click', navigate(-1));
els.nextBtn.addEventListener('click', navigate(1));

function navigate(dir) {
  return () => {
    if (state.view === 'month') {
      state.current.setMonth(state.current.getMonth() + dir);
    } else if (state.view === 'week') {
      state.current = addDays(state.current, dir * 7);
    } else {
      state.current = addDays(state.current, dir);
    }
    render();
  };
}

els.todayBtn.addEventListener('click', () => {
  state.current = new Date(state.today);
  state.selectedDate = new Date(state.today);
  render();
});

els.miniPrev.addEventListener('click', (e) => {
  e.stopPropagation();
  state.current.setMonth(state.current.getMonth() - 1);
  render();
});
els.miniNext.addEventListener('click', (e) => {
  e.stopPropagation();
  state.current.setMonth(state.current.getMonth() + 1);
  render();
});

// ── View switcher ──────────────────────────────────────────
document.querySelectorAll('.view-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    setActiveView(btn.dataset.view);
    render();
  });
});

function setActiveView(view) {
  state.view = view;
  document.querySelectorAll('.view-btn').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  els.monthView.classList.toggle('hidden', view !== 'month');
  els.weekView.classList.toggle('hidden', view !== 'week');
  els.dayView.classList.toggle('hidden', view !== 'day');
}

els.newEventBtn.addEventListener('click', () => openModal(null));

// ── Keyboard shortcuts ─────────────────────────────────────
document.addEventListener('keydown', e => {
  if (els.eventModal && !els.eventModal.classList.contains('hidden')) return;
  if (e.key === 'Escape') closePopover();
  if (e.key === 'ArrowLeft') navigate(-1)();
  if (e.key === 'ArrowRight') navigate(1)();
  if (e.key === 't') { state.current = new Date(state.today); state.selectedDate = new Date(state.today); render(); }
  if (e.key === 'm') { setActiveView('month'); render(); }
  if (e.key === 'w') { setActiveView('week'); render(); }
  if (e.key === 'd') { setActiveView('day'); render(); }
  if (e.key === 'n') openModal(null);
});

// ── HTML escape ────────────────────────────────────────────
function escHtml(s) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

// ── Seed demo events ───────────────────────────────────────
function seedDemoEvents() {
  if (state.events.length) return;
  const today = state.today;
  const fmt = d => dateKey(d);
  state.events = [
    { id: genId(), title: 'Team standup', date: fmt(today), color: 'blue', allDay: false, startTime: '09:00', endTime: '09:30', description: 'Daily sync', recur: 'daily' },
    { id: genId(), title: 'Product review', date: fmt(addDays(today, 1)), color: 'purple', allDay: false, startTime: '14:00', endTime: '15:00', description: 'Q3 review', recur: 'none' },
    { id: genId(), title: 'Lunch with Alex', date: fmt(addDays(today, 2)), color: 'green', allDay: false, startTime: '12:30', endTime: '13:30', description: '', recur: 'none' },
    { id: genId(), title: 'Deep Learning conference', date: fmt(addDays(today, 3)), color: 'orange', allDay: true, startTime: null, endTime: null, description: 'ML conference 2026', recur: 'none' },
    { id: genId(), title: 'Gym', date: fmt(today), color: 'red', allDay: false, startTime: '07:00', endTime: '08:00', description: '', recur: 'weekly' },
    { id: genId(), title: 'Release v2.0', date: fmt(addDays(today, 7)), color: 'teal', allDay: true, startTime: null, endTime: null, description: 'Launch day!', recur: 'none' },
  ];
  saveEvents();
}

// ── Boot ───────────────────────────────────────────────────
seedDemoEvents();
setActiveView('month');
render();
