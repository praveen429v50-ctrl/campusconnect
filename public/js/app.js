import { api } from './api.js';
import { icons } from './icons.js';
import { state } from './state.js';
import {
  esc,
  renderDashboard,
  renderOpportunities,
  renderTeams,
  renderClubs,
  renderNetwork,
  renderSaved,
  renderProfile,
  renderOpportunityDetailModal,
  renderPostOpportunityModal,
  renderPostTeamModal,
  renderChatModal,
  renderNewStudentModal,
  renderNotifications
} from './render.js';

const viewRoot = document.getElementById('view-root');
const navList = document.getElementById('nav-list');
const personaSelect = document.getElementById('persona-select');
const notifBtn = document.getElementById('notif-btn');
const notifDrawer = document.getElementById('notif-drawer');
const themeToggle = document.getElementById('theme-toggle');
const menuToggle = document.getElementById('menu-toggle');
const sidebar = document.getElementById('sidebar');
const sidebarBackdrop = document.getElementById('sidebar-backdrop');
const modalRoot = document.getElementById('modal-root');
const modalCard = document.getElementById('modal-card');
const toastRoot = document.getElementById('toast-root');
const searchForm = document.getElementById('global-search-form');
const searchInput = document.getElementById('global-search-input');
const searchClear = document.getElementById('search-clear');

document.getElementById('search-icon').innerHTML = icons.search;
menuToggle.innerHTML = icons.menu;

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  toastRoot.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 2800);
}

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
  themeToggle.innerHTML = state.theme === 'dark' ? icons.sun : icons.moon;
  localStorage.setItem('cc_theme', state.theme);
}

function openModal(html) {
  modalCard.innerHTML = html;
  modalRoot.classList.remove('hidden');
}

function closeModal() {
  modalRoot.classList.add('hidden');
  modalCard.innerHTML = '';
}

function closeMobileSidebar() {
  sidebar.classList.remove('open');
  sidebarBackdrop.classList.remove('open');
}

function renderChrome() {
  const stats = state.data.stats;
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: icons.dashboard },
    { id: 'opportunities', label: 'Opportunities', icon: icons.opportunities, badge: state.data.opportunities.length },
    { id: 'teams', label: 'Team Finder', icon: icons.teams, badge: stats.openTeams },
    { id: 'clubs', label: 'Clubs', icon: icons.clubs, badge: state.data.clubs.length },
    { id: 'network', label: 'Student Network', icon: icons.network },
    { id: 'saved', label: 'Saved & Tracker', icon: icons.saved, badge: stats.savedCount || '' },
    { id: 'profile', label: 'My Profile', icon: icons.profile }
  ];

  navList.innerHTML = navItems
    .map(
      (item) => `
      <button class="nav-item ${state.view === item.id ? 'active' : ''}" data-nav="${item.id}" type="button">
        <span class="nav-item-left">${item.icon}<span>${esc(item.label)}</span></span>
        ${item.badge !== undefined && item.badge !== '' ? `<span class="nav-badge">${esc(item.badge)}</span>` : ''}
      </button>`
    )
    .join('');

  personaSelect.innerHTML = state.data.students
    .map(
      (s) =>
        `<option value="${esc(s.id)}" ${s.id === state.data.activeStudent.id ? 'selected' : ''}>${esc(s.name)} (Yr ${s.year})</option>`
    )
    .join('');

  notifBtn.innerHTML = `${icons.bell}${stats.unreadNotifications ? `<span class="notif-dot">${stats.unreadNotifications}</span>` : ''}`;
  if (state.notifOpen) {
    notifDrawer.innerHTML = renderNotifications(state);
  }
}

function renderView() {
  renderChrome();
  switch (state.view) {
    case 'opportunities':
      viewRoot.innerHTML = renderOpportunities(state);
      break;
    case 'teams':
      viewRoot.innerHTML = renderTeams(state);
      break;
    case 'clubs':
      viewRoot.innerHTML = renderClubs(state);
      break;
    case 'network':
      viewRoot.innerHTML = renderNetwork(state);
      break;
    case 'saved':
      viewRoot.innerHTML = renderSaved(state);
      break;
    case 'profile':
      viewRoot.innerHTML = renderProfile(state);
      break;
    default:
      viewRoot.innerHTML = renderDashboard(state);
  }
}

async function loadBootstrap(studentId = state.studentId) {
  try {
    state.data = await api.bootstrap(studentId);
    state.studentId = state.data.activeStudent.id;
    localStorage.setItem('cc_student_id', state.studentId);
    renderView();
  } catch (err) {
    viewRoot.innerHTML = `<div class="empty-state"><h3>Unable to reach CampusConnect API</h3><p>${esc(err.message)}</p></div>`;
  }
}

async function runSmartSearch(query) {
  state.searchQuery = query.trim();
  searchClear.classList.toggle('hidden', !state.searchQuery);
  if (!state.searchQuery) {
    state.searchResults = null;
    state.searchParsed = null;
    renderView();
    return;
  }
  const res = await api.search(state.searchQuery, state.studentId);
  state.searchParsed = res.parsed;
  state.searchResults = res.results;
  state.view = 'opportunities';
  renderView();
}

function formToObject(form) {
  const fd = new FormData(form);
  return Object.fromEntries(fd.entries());
}

// Event delegation for clicks
document.addEventListener('click', async (e) => {
  const navTarget = e.target.closest('[data-nav]');
  if (navTarget) {
    state.view = navTarget.dataset.nav;
    closeMobileSidebar();
    renderView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  const filterTarget = e.target.closest('[data-filter]');
  if (filterTarget) {
    state.filters[filterTarget.dataset.filter] = filterTarget.dataset.value;
    renderView();
    return;
  }

  const actionEl = e.target.closest('[data-action]');
  if (actionEl) {
    const action = actionEl.dataset.action;
    const id = actionEl.dataset.id;

    try {
      if (action === 'close-modal') {
        closeModal();
      } else if (action === 'view-opp') {
        const opp = state.data.opportunities.find((o) => o.id === id);
        if (opp) openModal(renderOpportunityDetailModal(opp));
      } else if (action === 'save-opp') {
        state.data = await api.toggleSaveOpportunity(id, state.studentId);
        renderView();
        if (!modalRoot.classList.contains('hidden')) {
          const opp = state.data.opportunities.find((o) => o.id === id);
          if (opp) openModal(renderOpportunityDetailModal(opp));
        }
        toast('Updated saved opportunities');
      } else if (action === 'apply-opp') {
        state.data = await api.applyOpportunity(id, state.studentId, 'Applied');
        renderView();
        if (!modalRoot.classList.contains('hidden')) {
          const opp = state.data.opportunities.find((o) => o.id === id);
          if (opp) openModal(renderOpportunityDetailModal(opp));
        }
        toast('Application tracked! Deadline alert enabled.');
      } else if (action === 'toggle-club') {
        state.data = await api.toggleClub(id, state.studentId);
        renderView();
        toast('Club membership updated');
      } else if (action === 'join-team') {
        state.data = await api.joinTeam(id, state.studentId);
        renderView();
        toast('Join request sent to team lead!');
      } else if (action === 'connect-peer') {
        state.data = await api.connectPeer(id, state.studentId);
        renderView();
        toast('Connected!');
      } else if (action === 'open-chat') {
        const peer = state.data.peers.find((p) => p.id === id);
        if (peer) openModal(renderChatModal(state.data.activeStudent, peer, state.data.messages));
      } else if (action === 'open-post-opp') {
        openModal(renderPostOpportunityModal());
      } else if (action === 'open-post-team') {
        openModal(renderPostTeamModal());
      } else if (action === 'open-new-student') {
        openModal(renderNewStudentModal());
      } else if (action === 'clear-search') {
        searchInput.value = '';
        await runSmartSearch('');
      } else if (action === 'reset-opp-filters') {
        state.filters.oppCategory = 'All';
        state.filters.oppMode = 'All';
        state.filters.oppSort = 'match';
        searchInput.value = '';
        await runSmartSearch('');
      } else if (action === 'mark-read') {
        state.data = await api.markNotificationsRead(state.studentId);
        notifDrawer.innerHTML = renderNotifications(state);
        renderChrome();
        toast('All alerts marked as read');
      } else if (action === 'dream-for-opp') {
        closeModal();
        state.dreamTeam.skills = actionEl.dataset.skills;
        state.dreamTeam.idea = actionEl.dataset.idea;
        state.view = 'teams';
        state.dreamTeam.result = await api.dreamTeam({
          studentId: state.studentId,
          requiredSkills: state.dreamTeam.skills,
          interests: state.data.activeStudent.interests,
          teamSize: state.dreamTeam.size
        });
        renderView();
        toast('Generated your complementary hackathon team!');
      }
    } catch (err) {
      toast(`Error: ${err.message}`);
    }
    return;
  }

  // Close notification drawer if clicking outside
  if (state.notifOpen && !e.target.closest('#notif-drawer') && !e.target.closest('#notif-btn')) {
    state.notifOpen = false;
    notifDrawer.classList.add('hidden');
  }
});

// Change handlers for inline selects
document.addEventListener('change', (e) => {
  const sel = e.target.closest('[data-select]');
  if (sel) {
    state.filters[sel.dataset.select] = sel.value;
    renderView();
  }
});

// Peer filter input
document.addEventListener('input', (e) => {
  if (e.target.id === 'peer-filter-input') {
    state.filters.peerQuery = e.target.value;
    const pos = e.target.selectionStart;
    renderView();
    const restored = document.getElementById('peer-filter-input');
    if (restored) {
      restored.focus();
      restored.setSelectionRange(pos, pos);
    }
  }
});

// Forms
document.addEventListener('submit', async (e) => {
  const form = e.target;
  try {
    if (form.id === 'profile-form') {
      e.preventDefault();
      state.data = await api.updateStudent(state.studentId, formToObject(form));
      state.dreamTeam.result = null;
      renderView();
      toast('Profile saved — AI matches recalculated!');
    } else if (form.id === 'new-student-form') {
      e.preventDefault();
      state.data = await api.createStudent(formToObject(form));
      state.studentId = state.data.activeStudent.id;
      localStorage.setItem('cc_student_id', state.studentId);
      state.dreamTeam.result = null;
      closeModal();
      renderView();
      toast(`Switched to ${state.data.activeStudent.name}`);
    } else if (form.id === 'post-opp-form') {
      e.preventDefault();
      const payload = { ...formToObject(form), studentId: state.studentId };
      const res = await api.createOpportunity(payload);
      state.data = res.bootstrap;
      closeModal();
      state.view = 'opportunities';
      renderView();
      toast('Opportunity published & high-match students notified!');
    } else if (form.id === 'post-team-form') {
      e.preventDefault();
      const payload = { ...formToObject(form), studentId: state.studentId };
      state.data = await api.createTeam(payload);
      closeModal();
      state.view = 'teams';
      renderView();
      toast('Team pitch published!');
    } else if (form.id === 'dream-team-form') {
      e.preventDefault();
      const vals = formToObject(form);
      state.dreamTeam.skills = vals.skills;
      state.dreamTeam.idea = vals.idea;
      state.dreamTeam.size = Number(vals.size) || 3;
      state.dreamTeam.result = await api.dreamTeam({
        studentId: state.studentId,
        requiredSkills: vals.skills,
        interests: state.data.activeStudent.interests,
        teamSize: state.dreamTeam.size
      });
      renderView();
      toast(`Team generated with ${state.dreamTeam.result.coveragePct}% skill coverage!`);
    } else if (form.id === 'chat-form') {
      e.preventDefault();
      const peerId = form.dataset.peerId;
      const text = form.elements.text.value.trim();
      if (!text) return;
      state.data = await api.sendMessage(state.studentId, peerId, text);
      const peer = state.data.peers.find((p) => p.id === peerId);
      if (peer) openModal(renderChatModal(state.data.activeStudent, peer, state.data.messages));
      renderChrome();
    }
  } catch (err) {
    toast(`Error: ${err.message}`);
  }
});

// Topbar & Sidebar controls
searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  runSmartSearch(searchInput.value);
});

searchClear.addEventListener('click', () => {
  searchInput.value = '';
  runSmartSearch('');
});

document.getElementById('quick-post-btn').addEventListener('click', () => {
  openModal(renderPostOpportunityModal());
});

notifBtn.addEventListener('click', () => {
  state.notifOpen = !state.notifOpen;
  notifDrawer.classList.toggle('hidden', !state.notifOpen);
  if (state.notifOpen && state.data) {
    notifDrawer.innerHTML = renderNotifications(state);
  }
});

themeToggle.addEventListener('click', () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  applyTheme();
});

personaSelect.addEventListener('change', async (e) => {
  state.studentId = e.target.value;
  state.dreamTeam.result = null;
  state.searchResults = null;
  state.searchQuery = '';
  searchInput.value = '';
  searchClear.classList.add('hidden');
  await loadBootstrap(state.studentId);
  toast(`Viewing CampusConnect as ${state.data.activeStudent.name}`);
});

menuToggle.addEventListener('click', () => {
  sidebar.classList.toggle('open');
  sidebarBackdrop.classList.toggle('open');
});

sidebarBackdrop.addEventListener('click', closeMobileSidebar);

modalRoot.addEventListener('click', (e) => {
  if (e.target === modalRoot) closeModal();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeModal();
    state.notifOpen = false;
    notifDrawer.classList.add('hidden');
  }
});

document.getElementById('reset-demo-btn').addEventListener('click', async () => {
  state.data = await api.resetDemo();
  state.studentId = state.data.activeStudent.id;
  localStorage.setItem('cc_student_id', state.studentId);
  state.dreamTeam.result = null;
  state.searchResults = null;
  state.searchQuery = '';
  searchInput.value = '';
  renderView();
  toast('Demo data reset to fresh seed');
});

// Boot
applyTheme();
loadBootstrap();
