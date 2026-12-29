import { icons } from './icons.js';

export function esc(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function ringColor(score) {
  if (score >= 78) return 'var(--success)';
  if (score >= 58) return 'var(--primary)';
  return 'var(--warning)';
}

function matchRing(score, label = 'Match') {
  const r = 20;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.max(0, Math.min(100, score)) / 100) * c;
  return `
    <div class="match-ring" title="${score}% AI ${esc(label)} Score">
      <svg width="50" height="50" viewBox="0 0 50 50">
        <circle cx="25" cy="25" r="${r}" fill="none" stroke="var(--surface-hover)" stroke-width="4.5" />
        <circle cx="25" cy="25" r="${r}" fill="none" stroke="${ringColor(score)}" stroke-width="4.5"
          stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" />
      </svg>
      <div class="match-ring-text">${score}%</div>
    </div>`;
}

function deadlineBadge(daysLeft, deadline) {
  if (daysLeft < 0) return `<span class="badge badge-danger">Closed</span>`;
  if (daysLeft === 0) return `<span class="badge badge-danger">Due today</span>`;
  if (daysLeft <= 3) return `<span class="badge badge-danger">${daysLeft}d left</span>`;
  if (daysLeft <= 7) return `<span class="badge badge-warning">${daysLeft}d left</span>`;
  return `<span class="badge">${esc(deadline)}</span>`;
}

function renderAvatar(person, sizeClass = '') {
  if (!person) return '';
  return `<div class="avatar ${sizeClass}" style="background:${esc(person.color || '#4F46E5')}" title="${esc(person.name)}">${esc(person.initials || 'CC')}</div>`;
}

export function renderOpportunityCard(opp) {
  const matchedSet = new Set(opp.match.matchedSkills.map((s) => s.toLowerCase()));
  return `
    <article class="card">
      <div class="card-head">
        <div>
          <div class="badge-row" style="margin-bottom:6px">
            <span class="badge badge-primary">${esc(opp.category)}</span>
            <span class="badge badge-accent">${esc(opp.mode)}</span>
            ${deadlineBadge(opp.match.daysLeft, opp.deadline)}
            ${opp.applicationStatus ? `<span class="badge badge-success">${esc(opp.applicationStatus)}</span>` : ''}
          </div>
          <h3 class="card-title">${esc(opp.title)}</h3>
          <p class="card-sub">${esc(opp.organization)} · ${esc(opp.stipend)}</p>
        </div>
        ${matchRing(opp.match.score)}
      </div>

      <p class="card-desc">${esc(opp.description)}</p>

      <div class="card-meta-row">
        <span class="card-meta-item">${icons.pin} ${esc(opp.location)}</span>
        <span class="verified-tag">${icons.check} Verified: ${esc(opp.verifiedBy)}</span>
      </div>

      <div class="badge-row">
        ${opp.skills
          .slice(0, 6)
          .map((skill) => {
            const hit = matchedSet.has(skill.toLowerCase());
            return `<span class="badge ${hit ? 'badge-success' : 'chip-missing'}" title="${hit ? 'You have this skill' : 'Skill to grow or cover with a teammate'}">${hit ? '✓ ' : ''}${esc(skill)}</span>`;
          })
          .join('')}
      </div>

      <div class="ai-why">
        <strong>${icons.spark} Why AI recommended this:</strong>
        <ul>
          ${opp.match.reasons.slice(0, 2).map((r) => `<li>${esc(r)}</li>`).join('')}
        </ul>
      </div>

      <div class="card-actions">
        <div class="action-group">
          <button class="btn btn-primary btn-sm" data-action="view-opp" data-id="${esc(opp.id)}">View details</button>
          <button class="btn ${opp.applicationStatus ? 'btn-success' : 'btn-soft'} btn-sm" data-action="apply-opp" data-id="${esc(opp.id)}">
            ${opp.applicationStatus ? 'Applied' : 'Quick Apply'}
          </button>
        </div>
        <button class="btn btn-ghost btn-sm" data-action="save-opp" data-id="${esc(opp.id)}">
          ${opp.saved ? '★ Saved' : '☆ Save'}
        </button>
      </div>
    </article>`;
}

export function renderDashboard(state) {
  const { activeStudent, opportunities, teams, clubs, stats } = state.data;
  const firstName = activeStudent.name.split(' ')[0];
  const topOpps = opportunities.slice(0, 3);
  const urgent = opportunities
    .filter((o) => o.match.daysLeft >= 0)
    .sort((a, b) => a.match.daysLeft - b.match.daysLeft)
    .slice(0, 5);
  const topTeam = teams[0];
  const topClubs = clubs.slice(0, 3);

  return `
    <section class="hero-banner">
      <div>
        <div class="hero-eyebrow">${icons.spark} AI Campus Intelligence</div>
        <h1 class="hero-title">Welcome back, ${esc(firstName)}</h1>
        <p class="hero-copy">
          One Campus, One Connected Ecosystem, Endless Opportunities. We matched <strong>${stats.highMatchOpportunities} verified opportunities</strong> and <strong>${stats.openTeams} recruiting teams</strong> directly to your ${esc(activeStudent.department)} profile.
        </p>
      </div>
      <div class="hero-actions">
        <button class="btn hero-btn-white" data-nav="opportunities">Explore Matches</button>
        <button class="btn hero-btn-outline" data-nav="teams">Find Teammates</button>
      </div>
    </section>

    <section class="kpi-grid">
      <div class="kpi-card">
        <div class="kpi-label">High-Match Opportunities</div>
        <div class="kpi-value">${stats.highMatchOpportunities}</div>
        <div class="kpi-meta">70%+ AI fit · ${stats.appliedCount} applied</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Closing Within 5 Days</div>
        <div class="kpi-value" style="color:${stats.closingSoon ? 'var(--warning)' : 'inherit'}">${stats.closingSoon}</div>
        <div class="kpi-meta">Zero missed WhatsApp forwards</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Recruiting Teams</div>
        <div class="kpi-value">${stats.openTeams}</div>
        <div class="kpi-meta">Complementary skill matching</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Clubs Joined</div>
        <div class="kpi-value">${stats.joinedClubs}</div>
        <div class="kpi-meta">${stats.savedCount} opportunities bookmarked</div>
      </div>
    </section>

    <div class="two-col-grid">
      <div class="stack-col">
        <div class="section-header">
          <h2 class="section-title">Top AI Recommendations for You</h2>
          <button class="btn btn-ghost btn-sm" data-nav="opportunities">See all (${opportunities.length}) →</button>
        </div>
        ${topOpps.map(renderOpportunityCard).join('')}
      </div>

      <div class="stack-col">
        <section class="card card-static">
          <div class="section-header" style="margin-bottom:4px">
            <h2 class="section-title">Deadline Radar</h2>
            <span class="badge badge-warning">Upcoming</span>
          </div>
          <div class="stack-col" style="gap:8px">
            ${urgent
              .map(
                (o) => `
              <div class="deadline-item" data-action="view-opp" data-id="${esc(o.id)}">
                <div style="min-width:0">
                  <div class="deadline-title">${esc(o.title)}</div>
                  <div class="deadline-org">${esc(o.organization)} · ${o.match.score}% match</div>
                </div>
                ${deadlineBadge(o.match.daysLeft, o.deadline)}
              </div>`
              )
              .join('')}
          </div>
        </section>

        ${
          topTeam
            ? `<section class="card card-static">
                <div class="section-header" style="margin-bottom:2px">
                  <h2 class="section-title">Best Team Fit</h2>
                  <button class="btn btn-ghost btn-sm" data-nav="teams">All teams →</button>
                </div>
                <div class="card-head">
                  <div>
                    <div class="card-title">${esc(topTeam.title)}</div>
                    <div class="card-sub">${esc(topTeam.event)}</div>
                  </div>
                  ${matchRing(topTeam.match.score, 'Fit')}
                </div>
                <p class="card-desc">${esc(topTeam.description)}</p>
                <div class="badge-row">
                  ${topTeam.neededSkills.slice(0, 4).map((s) => `<span class="badge badge-primary">Needs: ${esc(s)}</span>`).join('')}
                </div>
                <button class="btn btn-soft btn-sm" data-nav="teams">Open Team Finder</button>
              </section>`
            : ''
        }

        <section class="card card-static">
          <div class="section-header" style="margin-bottom:2px">
            <h2 class="section-title">Recommended Clubs</h2>
            <button class="btn btn-ghost btn-sm" data-nav="clubs">Browse →</button>
          </div>
          <div class="stack-col" style="gap:10px">
            ${topClubs
              .map(
                (c) => `
              <div class="deadline-item" data-nav="clubs">
                <div style="min-width:0">
                  <div class="deadline-title">${esc(c.name)}</div>
                  <div class="deadline-org">${esc(c.category)} · ${c.members} members</div>
                </div>
                <span class="badge badge-primary">${c.match.score}%</span>
              </div>`
              )
              .join('')}
          </div>
        </section>
      </div>
    </div>`;
}

export function renderOpportunities(state) {
  const { opportunities } = state.data;
  const { oppCategory, oppMode, oppSort } = state.filters;
  const categories = ['All', 'Internship', 'Hackathon', 'Research', 'Workshop', 'Competition', 'Scholarship'];
  const modes = ['All', 'Remote', 'Hybrid', 'On-Campus'];

  let list = state.searchResults !== null ? state.searchResults : opportunities;
  list = list.filter((o) => {
    const catOk = oppCategory === 'All' || o.category === oppCategory;
    const modeOk = oppMode === 'All' || o.mode === oppMode;
    return catOk && modeOk;
  });

  if (oppSort === 'deadline') {
    list = [...list].sort((a, b) => a.match.daysLeft - b.match.daysLeft);
  } else if (oppSort === 'newest') {
    list = [...list].sort((a, b) => (b.postedAt || '').localeCompare(a.postedAt || ''));
  } else if (state.searchResults === null) {
    list = [...list].sort((a, b) => b.match.score - a.match.score);
  }

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Centralized Opportunity Hub</h1>
        <p class="page-subtitle">Verified internships, hackathons, fellowships &amp; workshops ranked by your AI profile score.</p>
      </div>
      <button class="btn btn-primary" data-action="open-post-opp">+ Post Opportunity</button>
    </div>

    ${
      state.searchQuery
        ? `<div class="search-banner">
            <div>
              <strong>AI Smart Search:</strong> Showing ${list.length} result(s) for "<em>${esc(state.searchQuery)}</em>"
              ${
                state.searchParsed?.categories?.length
                  ? ` · Detected category: <strong>${esc(state.searchParsed.categories.join(', '))}</strong>`
                  : ''
              }
              ${
                state.searchParsed?.modes?.length
                  ? ` · Mode: <strong>${esc(state.searchParsed.modes.join(', '))}</strong>`
                  : ''
              }
            </div>
            <button class="btn btn-secondary btn-sm" data-action="clear-search">Clear search</button>
          </div>`
        : ''
    }

    <div class="toolbar">
      <div class="pill-group">
        ${categories
          .map(
            (cat) =>
              `<button class="pill ${oppCategory === cat ? 'active' : ''}" data-filter="oppCategory" data-value="${esc(cat)}">${esc(cat)}</button>`
          )
          .join('')}
      </div>
      <div class="action-group">
        <select class="select-inline" data-select="oppMode" aria-label="Filter by mode">
          ${modes.map((m) => `<option value="${esc(m)}" ${oppMode === m ? 'selected' : ''}>Mode: ${esc(m)}</option>`).join('')}
        </select>
        <select class="select-inline" data-select="oppSort" aria-label="Sort opportunities">
          <option value="match" ${oppSort === 'match' ? 'selected' : ''}>Sort: AI Match %</option>
          <option value="deadline" ${oppSort === 'deadline' ? 'selected' : ''}>Sort: Soonest Deadline</option>
          <option value="newest" ${oppSort === 'newest' ? 'selected' : ''}>Sort: Newly Posted</option>
        </select>
      </div>
    </div>

    ${
      list.length
        ? `<div class="cards-grid">${list.map(renderOpportunityCard).join('')}</div>`
        : `<div class="empty-state">
            <h3>No opportunities matched those filters</h3>
            <p>Try clearing your search or switching category/mode to see more campus opportunities.</p>
            <button class="btn btn-secondary" data-action="reset-opp-filters">Reset filters</button>
          </div>`
    }`;
}

export function renderTeams(state) {
  const { teams } = state.data;
  const dream = state.dreamTeam;

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Intelligent Team Finder</h1>
        <p class="page-subtitle">Match with students whose technical skills complement yours — no incomplete hackathon ideas.</p>
      </div>
      <button class="btn btn-primary" data-action="open-post-team">+ Post Project Idea</button>
    </div>

    <section class="dream-panel">
      <div class="section-header" style="margin-bottom:4px">
        <div>
          <h2 class="section-title">${icons.spark} AI Dream Team Generator</h2>
          <p class="card-sub">Enter the skills your idea needs and our greedy set-cover algorithm picks the most complementary campus teammates.</p>
        </div>
      </div>

      <form id="dream-team-form" class="dream-form">
        <div class="field">
          <label for="dream-skills">Required Project Skills (comma-separated)</label>
          <input id="dream-skills" name="skills" type="text" value="${esc(dream.skills)}" placeholder="React, Python, Machine Learning, UI/UX, IoT" required />
        </div>
        <div class="field">
          <label for="dream-idea">Idea / Theme</label>
          <input id="dream-idea" name="idea" type="text" value="${esc(dream.idea)}" placeholder="Smart Campus App" />
        </div>
        <div class="field">
          <label for="dream-size">Add Members</label>
          <select id="dream-size" name="size">
            ${[1, 2, 3, 4].map((n) => `<option value="${n}" ${Number(dream.size) === n ? 'selected' : ''}>${n} teammate${n > 1 ? 's' : ''}</option>`).join('')}
          </select>
        </div>
        <button class="btn btn-primary" type="submit">Generate Team</button>
      </form>

      ${dream.result ? renderDreamTeamResults(dream.result) : ''}
    </section>

    <div class="section-header">
      <h2 class="section-title">Active Recruiting Teams (${teams.length})</h2>
    </div>

    <div class="cards-grid">
      ${teams
        .map(
          (team) => `
        <article class="card">
          <div class="card-head">
            <div>
              <div class="badge-row" style="margin-bottom:6px">
                <span class="badge badge-primary">${esc(team.status)}</span>
                <span class="badge">${team.members.length}/${team.maxMembers} members</span>
              </div>
              <h3 class="card-title">${esc(team.title)}</h3>
              <p class="card-sub">${esc(team.event)}</p>
            </div>
            ${matchRing(team.match.score, 'Team Fit')}
          </div>

          <p class="card-desc">${esc(team.description)}</p>

          <div>
            <div class="card-sub" style="margin-bottom:5px"><strong>Covered skills:</strong></div>
            <div class="badge-row">
              ${team.existingSkills.map((s) => `<span class="badge badge-success">✓ ${esc(s)}</span>`).join('')}
            </div>
          </div>

          <div>
            <div class="card-sub" style="margin-bottom:5px"><strong>Looking for:</strong></div>
            <div class="badge-row">
              ${team.neededSkills
                .map((s) => {
                  const fills = team.match.fillsNeeded.some((f) => f.toLowerCase() === s.toLowerCase());
                  return `<span class="badge ${fills ? 'badge-primary' : 'chip-missing'}">${fills ? '★ ' : ''}${esc(s)}</span>`;
                })
                .join('')}
            </div>
          </div>

          <div class="ai-why">
            <strong>${icons.spark} Team AI Insight:</strong>
            <ul>
              ${team.match.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}
            </ul>
          </div>

          <div class="card-actions">
            <div class="avatar-stack">
              ${team.memberProfiles.map((m) => renderAvatar(m, 'avatar-sm')).join('')}
            </div>
            ${
              team.isMember
                ? `<span class="badge badge-success">✓ You're on this team</span>`
                : team.hasRequested
                  ? `<span class="badge badge-warning">Request sent</span>`
                  : `<button class="btn btn-primary btn-sm" data-action="join-team" data-id="${esc(team.id)}">Request to Join</button>`
            }
          </div>
        </article>`
        )
        .join('')}
    </div>`;
}

function renderDreamTeamResults(res) {
  return `
    <div class="dream-results">
      <div class="section-header" style="margin-bottom:10px">
        <div>
          <h3 class="card-title">Suggested Team Coverage: ${res.coveragePct}% · Synergy ${res.synergyScore}%</h3>
          <p class="card-sub">
            Covered: ${res.coveredSkills.length}/${res.requiredSkills.length} required skills
            ${res.uncoveredSkills.length ? ` · Still missing: ${esc(res.uncoveredSkills.join(', '))}` : ' · 100% stack covered!'}
          </p>
        </div>
      </div>
      <div class="progress-track" style="margin-bottom:14px">
        <div class="progress-fill" style="width:${res.coveragePct}%"></div>
      </div>

      <div class="cards-grid-tight">
        <div class="card card-static" style="padding:14px">
          <div class="card-head" style="align-items:center">
            <div class="action-group" style="gap:10px">
              ${renderAvatar(res.lead.student)}
              <div>
                <div class="card-title">${esc(res.lead.student.name)} (You)</div>
                <div class="card-sub">${esc(res.lead.roleSuggestion)}</div>
              </div>
            </div>
            <span class="badge badge-primary">Lead</span>
          </div>
          <div class="badge-row">
            ${(res.lead.covers.length ? res.lead.covers : res.lead.student.skills.slice(0, 3))
              .map((s) => `<span class="badge badge-success">${esc(s)}</span>`)
              .join('')}
          </div>
        </div>

        ${res.members
          .map(
            (m) => `
          <div class="card card-static" style="padding:14px">
            <div class="card-head" style="align-items:center">
              <div class="action-group" style="gap:10px">
                ${renderAvatar(m.student)}
                <div>
                  <div class="card-title">${esc(m.student.name)}</div>
                  <div class="card-sub">${esc(m.roleSuggestion)} · ${esc(m.student.department)}</div>
                </div>
              </div>
              <span class="badge badge-accent">${m.synergyScore}%</span>
            </div>
            <div class="card-sub">Fills gaps:</div>
            <div class="badge-row">
              ${(m.covers.length ? m.covers : m.student.skills.slice(0, 3))
                .map((s) => `<span class="badge badge-primary">+ ${esc(s)}</span>`)
                .join('')}
            </div>
            <button class="btn btn-soft btn-sm" data-action="open-chat" data-id="${esc(m.student.id)}">Invite / Message</button>
          </div>`
          )
          .join('')}
      </div>
    </div>`;
}

export function renderClubs(state) {
  const { clubs } = state.data;
  const categories = ['All', ...new Set(clubs.map((c) => c.category))];
  const selected = state.filters.clubCategory;
  const list = clubs.filter((c) => selected === 'All' || c.category === selected);

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Campus Clubs &amp; Communities</h1>
        <p class="page-subtitle">Discover communities matched to your learning goals, schedule, and technical stack.</p>
      </div>
    </div>

    <div class="toolbar">
      <div class="pill-group">
        ${categories
          .map(
            (cat) =>
              `<button class="pill ${selected === cat ? 'active' : ''}" data-filter="clubCategory" data-value="${esc(cat)}">${esc(cat)}</button>`
          )
          .join('')}
      </div>
    </div>

    <div class="cards-grid">
      ${list
        .map(
          (club) => `
        <article class="card">
          <div class="card-head">
            <div>
              <div class="badge-row" style="margin-bottom:6px">
                <span class="badge badge-primary">${esc(club.category)}</span>
                <span class="badge">${club.members} members</span>
              </div>
              <h3 class="card-title">${esc(club.name)}</h3>
              <p class="card-sub">${esc(club.schedule)} · ${esc(club.location)}</p>
            </div>
            ${matchRing(club.match.score, 'Fit')}
          </div>
          <p class="card-desc">${esc(club.description)}</p>
          <div class="badge-row">
            ${club.tags.map((t) => `<span class="badge">${esc(t)}</span>`).join('')}
          </div>
          <div class="ai-why">
            <strong>${icons.spark} Why join:</strong>
            <ul>
              ${club.match.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}
            </ul>
          </div>
          <div class="card-actions">
            <span class="card-sub">Next: <strong>${esc(club.featuredEvent)}</strong></span>
            <button class="btn ${club.joined ? 'btn-success' : 'btn-primary'} btn-sm" data-action="toggle-club" data-id="${esc(club.id)}">
              ${club.joined ? '✓ Joined' : 'Join Club'}
            </button>
          </div>
        </article>`
        )
        .join('')}
    </div>`;
}

export function renderNetwork(state) {
  const { peers } = state.data;
  const { peerMode, peerQuery } = state.filters;
  const q = peerQuery.trim().toLowerCase();

  let list = peers.filter((p) => {
    if (!q) return true;
    return `${p.name} ${p.department} ${p.bio} ${p.skills.join(' ')} ${p.interests.join(' ')}`
      .toLowerCase()
      .includes(q);
  });

  list = [...list].sort((a, b) => {
    const scoreA = peerMode === 'complementary' ? a.complementaryMatch.score : a.similarMatch.score;
    const scoreB = peerMode === 'complementary' ? b.complementaryMatch.score : b.similarMatch.score;
    return scoreB - scoreA;
  });

  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Student Network &amp; Peer Discovery</h1>
        <p class="page-subtitle">Switch between complementary teammates for hackathons or similar peers for study &amp; mentorship.</p>
      </div>
    </div>

    <div class="toolbar">
      <div class="pill-group">
        <button class="pill ${peerMode === 'complementary' ? 'active' : ''}" data-filter="peerMode" data-value="complementary">Complementary Skills (Teams)</button>
        <button class="pill ${peerMode === 'similar' ? 'active' : ''}" data-filter="peerMode" data-value="similar">Similar Interests (Peers)</button>
      </div>
      <input
        id="peer-filter-input"
        class="select-inline"
        style="min-width:240px"
        type="search"
        value="${esc(peerQuery)}"
        placeholder="Filter by name, skill, or dept…"
      />
    </div>

    <div class="cards-grid">
      ${list
        .map((peer) => {
          const m = peerMode === 'complementary' ? peer.complementaryMatch : peer.similarMatch;
          return `
            <article class="card">
              <div class="card-head">
                <div class="action-group" style="gap:11px; align-items:flex-start">
                  ${renderAvatar(peer)}
                  <div>
                    <h3 class="card-title">${esc(peer.name)}</h3>
                    <p class="card-sub">${esc(peer.department)} · Year ${peer.year} · ${esc(peer.availability)}</p>
                  </div>
                </div>
                ${matchRing(m.score, peerMode === 'complementary' ? 'Synergy' : 'Overlap')}
              </div>

              <p class="card-desc">${esc(peer.bio)}</p>

              <div class="badge-row">
                ${peer.skills
                  .map((s) => {
                    const isUnique = m.uniqueSkills.includes(s);
                    return `<span class="badge ${peerMode === 'complementary' && isUnique ? 'badge-primary' : 'badge'}">${peerMode === 'complementary' && isUnique ? '+ ' : ''}${esc(s)}</span>`;
                  })
                  .join('')}
              </div>

              <div class="ai-why">
                <strong>${icons.spark} Match insight:</strong>
                <ul>
                  ${m.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}
                </ul>
              </div>

              <div class="card-actions">
                <button class="btn ${peer.connected ? 'btn-success' : 'btn-primary'} btn-sm" data-action="connect-peer" data-id="${esc(peer.id)}">
                  ${peer.connected ? '✓ Connected' : 'Connect'}
                </button>
                <button class="btn btn-secondary btn-sm" data-action="open-chat" data-id="${esc(peer.id)}">Message</button>
              </div>
            </article>`;
        })
        .join('')}
    </div>`;
}

export function renderSaved(state) {
  const saved = state.data.opportunities.filter((o) => o.saved || o.applicationStatus);
  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Saved &amp; Application Tracker</h1>
        <p class="page-subtitle">Keep every bookmarked internship, hackathon, and active deadline in one place.</p>
      </div>
      <button class="btn btn-secondary" data-nav="opportunities">Discover more</button>
    </div>

    ${
      saved.length
        ? `<div class="cards-grid">${saved.map(renderOpportunityCard).join('')}</div>`
        : `<div class="empty-state">
            <h3>Nothing saved yet</h3>
            <p>Bookmark opportunities or click Quick Apply to track deadlines here.</p>
            <button class="btn btn-primary" data-nav="opportunities">Browse Opportunities</button>
          </div>`
    }`;
}

export function renderProfile(state) {
  const s = state.data.activeStudent;
  return `
    <div class="page-header">
      <div>
        <h1 class="page-title">Your Student Profile &amp; AI Vector</h1>
        <p class="page-subtitle">Update your skills, interests, or goal — every match score updates immediately.</p>
      </div>
      <button class="btn btn-secondary" data-action="open-new-student">+ Create New Student</button>
    </div>

    <div class="two-col-grid">
      <section class="card card-static">
        <div class="action-group" style="gap:14px; margin-bottom:6px">
          ${renderAvatar(s, 'avatar-lg')}
          <div>
            <h2 class="section-title" style="font-size:20px">${esc(s.name)}</h2>
            <p class="card-sub">${esc(s.email)} · ${esc(s.department)} · Year ${s.year}</p>
          </div>
        </div>

        <form id="profile-form" class="form-stack">
          <div class="form-grid-2">
            <div class="field">
              <label for="prof-name">Full Name</label>
              <input id="prof-name" name="name" value="${esc(s.name)}" required />
            </div>
            <div class="field">
              <label for="prof-dept">Department</label>
              <input id="prof-dept" name="department" value="${esc(s.department)}" required />
            </div>
          </div>

          <div class="form-grid-2">
            <div class="field">
              <label for="prof-year">Academic Year</label>
              <select id="prof-year" name="year">
                ${[1, 2, 3, 4].map((y) => `<option value="${y}" ${Number(s.year) === y ? 'selected' : ''}>Year ${y}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="prof-avail">Availability</label>
              <select id="prof-avail" name="availability">
                ${['Evenings & Weekends', 'Weekends', 'Flexible', 'Weekday Evenings']
                  .map((a) => `<option value="${esc(a)}" ${s.availability === a ? 'selected' : ''}>${esc(a)}</option>`)
                  .join('')}
              </select>
            </div>
          </div>

          <div class="field">
            <label for="prof-goal">Primary Goal</label>
            <input id="prof-goal" name="goal" value="${esc(s.goal)}" placeholder="e.g., Summer AI/SWE Internship" />
          </div>

          <div class="field">
            <label for="prof-skills">Technical &amp; Product Skills (comma-separated)</label>
            <input id="prof-skills" name="skills" value="${esc(s.skills.join(', '))}" />
          </div>

          <div class="field">
            <label for="prof-interests">Interests &amp; Domains (comma-separated)</label>
            <input id="prof-interests" name="interests" value="${esc(s.interests.join(', '))}" />
          </div>

          <div class="field">
            <label for="prof-bio">Short Bio</label>
            <textarea id="prof-bio" name="bio">${esc(s.bio)}</textarea>
          </div>

          <div class="field">
            <label for="prof-github">Portfolio / GitHub / LinkedIn</label>
            <input id="prof-github" name="github" value="${esc(s.github || '')}" />
          </div>

          <div class="action-group">
            <button class="btn btn-primary" type="submit">Save &amp; Recalculate AI Matches</button>
          </div>
        </form>
      </section>

      <section class="card card-static">
        <h2 class="section-title">How CampusConnect Scores Matches</h2>
        <p class="card-desc">Every recommendation uses an explainable weighted scoring model — no black-box randomness:</p>
        <div class="breakdown-list">
          <div class="breakdown-row"><span>Skill overlap</span><div class="progress-track"><div class="progress-fill" style="width:42%"></div></div><strong>42%</strong></div>
          <div class="breakdown-row"><span>Interests</span><div class="progress-track"><div class="progress-fill" style="width:22%"></div></div><strong>22%</strong></div>
          <div class="breakdown-row"><span>Dept &amp; year</span><div class="progress-track"><div class="progress-fill" style="width:18%"></div></div><strong>18%</strong></div>
          <div class="breakdown-row"><span>Goal fit</span><div class="progress-track"><div class="progress-fill" style="width:10%"></div></div><strong>10%</strong></div>
          <div class="breakdown-row"><span>Urgency</span><div class="progress-track"><div class="progress-fill" style="width:8%"></div></div><strong>8%</strong></div>
        </div>

        <hr style="border:0; border-top:1px solid var(--border); margin:6px 0" />
        <div class="card-sub"><strong>Tip for live demos:</strong> Try replacing your skills with <code>ESP32, IoT, C++, Computer Vision</code> and save — watch hardware research and Smart Mobility teams jump straight to the top!</div>
      </section>
    </div>`;
}

export function renderOpportunityDetailModal(opp) {
  const b = opp.match.breakdown;
  return `
    <div class="modal-header">
      <div>
        <div class="badge-row" style="margin-bottom:6px">
          <span class="badge badge-primary">${esc(opp.category)}</span>
          <span class="badge badge-accent">${esc(opp.mode)}</span>
          ${deadlineBadge(opp.match.daysLeft, opp.deadline)}
        </div>
        <h2 class="modal-title">${esc(opp.title)}</h2>
        <p class="card-sub">${esc(opp.organization)} · ${esc(opp.stipend)} · ${esc(opp.location)}</p>
      </div>
      <button class="icon-btn" data-action="close-modal" aria-label="Close">&times;</button>
    </div>

    <div class="stack-col">
      <p class="card-desc">${esc(opp.description)}</p>

      <div class="card-meta-row">
        <span class="verified-tag">${icons.check} Verified by ${esc(opp.verifiedBy)}</span>
        <span class="card-meta-item">${icons.calendar} Deadline: ${esc(opp.deadline)}</span>
        <span class="card-meta-item">Eligible Years: ${(opp.eligibleYears || [1, 2, 3, 4]).join(', ')}</span>
      </div>

      <div class="ai-why">
        <strong>${icons.spark} AI Match Breakdown (${opp.match.score}% overall)</strong>
        <div class="breakdown-list" style="margin-top:8px">
          <div class="breakdown-row"><span>Skills</span><div class="progress-track"><div class="progress-fill" style="width:${b.skills}%"></div></div><strong>${b.skills}%</strong></div>
          <div class="breakdown-row"><span>Interests</span><div class="progress-track"><div class="progress-fill" style="width:${b.interests}%"></div></div><strong>${b.interests}%</strong></div>
          <div class="breakdown-row"><span>Eligibility</span><div class="progress-track"><div class="progress-fill" style="width:${b.eligibility}%"></div></div><strong>${b.eligibility}%</strong></div>
          <div class="breakdown-row"><span>Goal fit</span><div class="progress-track"><div class="progress-fill" style="width:${b.goal}%"></div></div><strong>${b.goal}%</strong></div>
          <div class="breakdown-row"><span>Timeliness</span><div class="progress-track"><div class="progress-fill" style="width:${b.timeliness}%"></div></div><strong>${b.timeliness}%</strong></div>
        </div>
      </div>

      <div>
        <div class="card-sub" style="margin-bottom:6px"><strong>Skill gap check</strong></div>
        <div class="badge-row">
          ${opp.match.matchedSkills.map((s) => `<span class="badge badge-success">✓ ${esc(s)}</span>`).join('')}
          ${opp.match.missingSkills.map((s) => `<span class="badge chip-missing">Missing: ${esc(s)}</span>`).join('')}
        </div>
      </div>

      <div class="action-group" style="justify-content:space-between; padding-top:8px; border-top:1px solid var(--border)">
        <div class="action-group">
          <button class="btn btn-primary" data-action="apply-opp" data-id="${esc(opp.id)}">
            ${opp.applicationStatus ? `✓ ${esc(opp.applicationStatus)}` : 'Apply & Track Deadline'}
          </button>
          <button class="btn btn-secondary" data-action="save-opp" data-id="${esc(opp.id)}">
            ${opp.saved ? '★ Saved' : '☆ Save'}
          </button>
        </div>
        ${
          opp.match.missingSkills.length && opp.category === 'Hackathon'
            ? `<button class="btn btn-soft btn-sm" data-action="dream-for-opp" data-skills="${esc(opp.skills.join(', '))}" data-idea="${esc(opp.title)}">Find Teammates for This</button>`
            : ''
        }
      </div>
    </div>`;
}

export function renderPostOpportunityModal() {
  return `
    <div class="modal-header">
      <div>
        <h2 class="modal-title">Share a Verified Opportunity</h2>
        <p class="card-sub">Replace scattered WhatsApp forwards — high-match students are notified automatically.</p>
      </div>
      <button class="icon-btn" data-action="close-modal" aria-label="Close">&times;</button>
    </div>
    <form id="post-opp-form" class="form-stack">
      <div class="field">
        <label for="opp-title">Title</label>
        <input id="opp-title" name="title" required placeholder="e.g., AI Backend Engineering Intern" />
      </div>
      <div class="form-grid-2">
        <div class="field">
          <label for="opp-org">Organization / Club</label>
          <input id="opp-org" name="organization" required placeholder="e.g., Acme Labs" />
        </div>
        <div class="field">
          <label for="opp-cat">Category</label>
          <select id="opp-cat" name="category">
            <option>Internship</option>
            <option>Hackathon</option>
            <option>Research</option>
            <option>Workshop</option>
            <option>Competition</option>
            <option>Scholarship</option>
          </select>
        </div>
      </div>
      <div class="form-grid-2">
        <div class="field">
          <label for="opp-mode">Mode</label>
          <select id="opp-mode" name="mode">
            <option>Remote</option>
            <option>Hybrid</option>
            <option>On-Campus</option>
          </select>
        </div>
        <div class="field">
          <label for="opp-deadline">Deadline</label>
          <input id="opp-deadline" name="deadline" type="date" />
        </div>
      </div>
      <div class="form-grid-2">
        <div class="field">
          <label for="opp-location">Location</label>
          <input id="opp-location" name="location" placeholder="Remote / Campus Hall" />
        </div>
        <div class="field">
          <label for="opp-stipend">Stipend / Prize</label>
          <input id="opp-stipend" name="stipend" placeholder="₹25,000 / month" />
        </div>
      </div>
      <div class="field">
        <label for="opp-skills">Skills Required (comma-separated)</label>
        <input id="opp-skills" name="skills" placeholder="Python, React, Machine Learning" required />
      </div>
      <div class="field">
        <label for="opp-tags">Domain Tags (comma-separated)</label>
        <input id="opp-tags" name="tags" placeholder="AI, Web Development, Internships" />
      </div>
      <div class="field">
        <label for="opp-desc">Description</label>
        <textarea id="opp-desc" name="description" required placeholder="What students will build, learn, or win…"></textarea>
      </div>
      <div class="action-group" style="justify-content:flex-end">
        <button class="btn btn-secondary" type="button" data-action="close-modal">Cancel</button>
        <button class="btn btn-primary" type="submit">Publish &amp; Notify Matches</button>
      </div>
    </form>`;
}

export function renderPostTeamModal() {
  return `
    <div class="modal-header">
      <div>
        <h2 class="modal-title">Post a Hackathon / Project Idea</h2>
        <p class="card-sub">Tell the AI engine what skills you're missing so the right teammates discover your pitch.</p>
      </div>
      <button class="icon-btn" data-action="close-modal" aria-label="Close">&times;</button>
    </div>
    <form id="post-team-form" class="form-stack">
      <div class="field">
        <label for="team-title">Project / Team Name</label>
        <input id="team-title" name="title" required placeholder="e.g., TransitPulse — Live Bus Predictor" />
      </div>
      <div class="form-grid-2">
        <div class="field">
          <label for="team-event">Event / Goal</label>
          <input id="team-event" name="event" placeholder="Smart Campus 36-Hour Hackathon" />
        </div>
        <div class="field">
          <label for="team-max">Max Team Size</label>
          <select id="team-max" name="maxMembers">
            <option value="2">2 members</option>
            <option value="3">3 members</option>
            <option value="4" selected>4 members</option>
            <option value="5">5 members</option>
          </select>
        </div>
      </div>
      <div class="field">
        <label for="team-needed">Skills Needed (comma-separated)</label>
        <input id="team-needed" name="neededSkills" required placeholder="UI/UX, Flutter, Machine Learning" />
      </div>
      <div class="field">
        <label for="team-tags">Themes / Tags (comma-separated)</label>
        <input id="team-tags" name="tags" placeholder="AI, Hackathons, Smart Mobility" />
      </div>
      <div class="field">
        <label for="team-desc">Idea Pitch</label>
        <textarea id="team-desc" name="description" required placeholder="Describe what you're building and why teammates should join…"></textarea>
      </div>
      <div class="action-group" style="justify-content:flex-end">
        <button class="btn btn-secondary" type="button" data-action="close-modal">Cancel</button>
        <button class="btn btn-primary" type="submit">Publish Team Pitch</button>
      </div>
    </form>`;
}

export function renderChatModal(activeStudent, peer, messages) {
  const thread = messages.filter(
    (m) => (m.fromId === activeStudent.id && m.toId === peer.id) || (m.fromId === peer.id && m.toId === activeStudent.id)
  );
  return `
    <div class="modal-header">
      <div class="action-group" style="gap:10px">
        ${renderAvatar(peer)}
        <div>
          <h2 class="modal-title">${esc(peer.name)}</h2>
          <p class="card-sub">${esc(peer.department)} · Year ${peer.year}</p>
        </div>
      </div>
      <button class="icon-btn" data-action="close-modal" aria-label="Close">&times;</button>
    </div>

    <div class="chat-thread">
      ${
        thread.length
          ? thread
              .map(
                (m) => `
              <div class="chat-bubble ${m.fromId === activeStudent.id ? 'me' : ''}">
                <div>${esc(m.text)}</div>
                <div class="chat-meta">${esc(m.timestamp)}</div>
              </div>`
              )
              .join('')
          : `<div class="empty-state" style="padding:24px 10px">Start a conversation with ${esc(peer.name.split(' ')[0])} about teaming up or collaborating!</div>`
      }
    </div>

    <form id="chat-form" class="chat-form" data-peer-id="${esc(peer.id)}">
      <input name="text" type="text" placeholder="Say hi, pitch your hackathon idea, or share a role…" required autocomplete="off" />
      <button class="btn btn-primary" type="submit">Send</button>
    </form>`;
}

export function renderNewStudentModal() {
  return `
    <div class="modal-header">
      <div>
        <h2 class="modal-title">Create Student Profile</h2>
        <p class="card-sub">Onboard a new student to test personalized AI matching from scratch.</p>
      </div>
      <button class="icon-btn" data-action="close-modal" aria-label="Close">&times;</button>
    </div>
    <form id="new-student-form" class="form-stack">
      <div class="form-grid-2">
        <div class="field">
          <label for="ns-name">Full Name</label>
          <input id="ns-name" name="name" required placeholder="e.g., Priya Nair" />
        </div>
        <div class="field">
          <label for="ns-dept">Department</label>
          <input id="ns-dept" name="department" required placeholder="Computer Science" />
        </div>
      </div>
      <div class="form-grid-2">
        <div class="field">
          <label for="ns-year">Year</label>
          <select id="ns-year" name="year">
            <option value="1">Year 1</option>
            <option value="2" selected>Year 2</option>
            <option value="3">Year 3</option>
            <option value="4">Year 4</option>
          </select>
        </div>
        <div class="field">
          <label for="ns-goal">Primary Goal</label>
          <input id="ns-goal" name="goal" value="Hackathon Win" />
        </div>
      </div>
      <div class="field">
        <label for="ns-skills">Skills (comma-separated)</label>
        <input id="ns-skills" name="skills" required placeholder="Python, ESP32, Machine Learning" />
      </div>
      <div class="field">
        <label for="ns-interests">Interests (comma-separated)</label>
        <input id="ns-interests" name="interests" required placeholder="AI, Robotics, Hackathons" />
      </div>
      <div class="action-group" style="justify-content:flex-end">
        <button class="btn btn-secondary" type="button" data-action="close-modal">Cancel</button>
        <button class="btn btn-primary" type="submit">Create &amp; Switch Profile</button>
      </div>
    </form>`;
}

export function renderNotifications(state) {
  const { notifications, stats } = state.data;
  return `
    <div class="section-header" style="margin-bottom:10px">
      <strong style="font-size:14.5px">Alerts (${stats.unreadNotifications} unread)</strong>
      <button class="btn btn-ghost btn-sm" data-action="mark-read">Mark all read</button>
    </div>
    ${
      notifications.length
        ? notifications
            .slice(0, 10)
            .map(
              (n) => `
            <div class="notif-item ${n.read ? '' : 'unread'}">
              <div class="notif-item-title">${esc(n.title)}</div>
              <div class="notif-item-body">${esc(n.body)}</div>
              <div class="notif-item-time">${esc(n.timestamp)}</div>
            </div>`
            )
            .join('')
        : `<div class="empty-state" style="padding:24px 8px">You're all caught up!</div>`
    }`;
}
