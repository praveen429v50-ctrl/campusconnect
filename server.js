import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  scoreOpportunity,
  scoreClub,
  scoreStudentPeer,
  scoreTeamForStudent,
  buildDreamTeam,
  parseSmartQuery,
  normalizeSet
} from './ai/engine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = path.join(__dirname, 'data');
const SEED_PATH = path.join(DATA_DIR, 'seed.json');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

const PORT = Number(process.env.PORT) || 3000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function addDaysIso(days) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function hydrateSeedDates(seed) {
  return {
    ...seed,
    opportunities: seed.opportunities.map((opp) => {
      const { daysFromNow = 10, createdDaysAgo = 2, ...rest } = opp;
      return {
        ...rest,
        deadline: opp.deadline || addDaysIso(daysFromNow),
        postedAt: opp.postedAt || addDaysIso(-createdDaysAgo)
      };
    })
  };
}

function loadStore() {
  if (fs.existsSync(STORE_PATH)) {
    try {
      return JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
    } catch {
      // Fallback to seed if corrupted
    }
  }
  const seed = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));
  const hydrated = hydrateSeedDates(seed);
  saveStore(hydrated);
  return hydrated;
}

function saveStore(store) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
}

let db = loadStore();

function getStudent(studentId) {
  return db.students.find((s) => s.id === studentId) || db.students[0];
}

function pickInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'CC';
}

function makeId(prefix) {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function formatNowLabel() {
  const now = new Date();
  return `Today · ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
}

function buildBootstrap(studentId) {
  const activeStudent = getStudent(studentId);
  const studentMap = Object.fromEntries(db.students.map((s) => [s.id, s]));

  const opportunities = db.opportunities
    .map((opp) => ({
      ...opp,
      match: scoreOpportunity(activeStudent, opp),
      saved: (activeStudent.savedOpportunities || []).includes(opp.id),
      applicationStatus: activeStudent.applications?.[opp.id] || null
    }))
    .sort((a, b) => b.match.score - a.match.score);

  const clubs = db.clubs
    .map((club) => ({
      ...club,
      match: scoreClub(activeStudent, club),
      joined: (activeStudent.clubs || []).includes(club.id)
    }))
    .sort((a, b) => b.match.score - a.match.score);

  const peers = db.students
    .filter((s) => s.id !== activeStudent.id)
    .map((s) => ({
      ...s,
      complementaryMatch: scoreStudentPeer(activeStudent, s, 'complementary'),
      similarMatch: scoreStudentPeer(activeStudent, s, 'similar'),
      connected: (activeStudent.connections || []).includes(s.id)
    }))
    .sort((a, b) => b.complementaryMatch.score - a.complementaryMatch.score);

  const teams = db.teams
    .map((team) => ({
      ...team,
      lead: studentMap[team.leadId] || null,
      memberProfiles: team.members.map((id) => studentMap[id]).filter(Boolean),
      match: scoreTeamForStudent(activeStudent, team),
      isMember: team.members.includes(activeStudent.id),
      hasRequested: (team.requests || []).includes(activeStudent.id)
    }))
    .sort((a, b) => b.match.score - a.match.score);

  const messages = db.messages.filter(
    (m) => m.fromId === activeStudent.id || m.toId === activeStudent.id
  );

  const notifications = db.notifications.filter(
    (n) => !n.studentId || n.studentId === activeStudent.id
  );

  const stats = {
    highMatchOpportunities: opportunities.filter((o) => o.match.score >= 70).length,
    closingSoon: opportunities.filter((o) => o.match.daysLeft >= 0 && o.match.daysLeft <= 5).length,
    openTeams: teams.filter((t) => t.members.length < t.maxMembers).length,
    joinedClubs: (activeStudent.clubs || []).length,
    savedCount: (activeStudent.savedOpportunities || []).length,
    appliedCount: Object.keys(activeStudent.applications || {}).length,
    unreadNotifications: notifications.filter((n) => !n.read).length
  };

  return {
    activeStudent,
    students: db.students.map(({ id, name, initials, color, department, year, goal }) => ({
      id,
      name,
      initials,
      color,
      department,
      year,
      goal
    })),
    opportunities,
    clubs,
    peers,
    teams,
    messages,
    notifications,
    stats
  };
}

function addNotification({ studentId = null, type, title, body }) {
  db.notifications.unshift({
    id: makeId('notif'),
    studentId,
    type,
    title,
    body,
    read: false,
    timestamp: formatNowLabel()
  });
  db.notifications = db.notifications.slice(0, 40);
}

function safeCleanList(value) {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

async function handleApi(req, res, url) {
  const method = req.method || 'GET';
  const pathname = url.pathname;

  try {
    // Health check
    if (method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, service: 'CampusConnect', students: db.students.length });
    }

    // Bootstrap all personalized data for active student
    if (method === 'GET' && pathname === '/api/bootstrap') {
      const studentId = url.searchParams.get('studentId') || db.students[0].id;
      return sendJson(res, 200, buildBootstrap(studentId));
    }

    // Smart natural-language search across opportunities
    if (method === 'GET' && pathname === '/api/search') {
      const q = url.searchParams.get('q') || '';
      const studentId = url.searchParams.get('studentId') || db.students[0].id;
      const activeStudent = getStudent(studentId);
      const parsed = parseSmartQuery(q);
      const termSet = normalizeSet(parsed.tokens);

      const results = db.opportunities
        .map((opp) => {
          const match = scoreOpportunity(activeStudent, opp);
          const haystack = `${opp.title} ${opp.organization} ${opp.description} ${opp.category} ${opp.mode} ${(opp.skills || []).join(' ')} ${(opp.tags || []).join(' ')}`.toLowerCase();
          let relevance = 0;
          if (parsed.categories.includes(opp.category)) relevance += 40;
          if (parsed.modes.includes(opp.mode)) relevance += 25;
          for (const token of termSet) {
            if (haystack.includes(token)) relevance += 18;
          }
          return {
            ...opp,
            match,
            relevance,
            saved: (activeStudent.savedOpportunities || []).includes(opp.id),
            applicationStatus: activeStudent.applications?.[opp.id] || null
          };
        })
        .filter((o) => !q.trim() || o.relevance > 0)
        .sort((a, b) => b.relevance - a.relevance || b.match.score - a.match.score);

      return sendJson(res, 200, { parsed, results });
    }

    // Update student profile (recalculates AI matches immediately)
    const profileMatch = pathname.match(/^\/api\/students\/([^/]+)$/);
    if (method === 'PUT' && profileMatch) {
      const student = db.students.find((s) => s.id === profileMatch[1]);
      if (!student) return sendJson(res, 404, { error: 'Student not found' });
      const body = await parseBody(req);
      if (body.name) {
        student.name = String(body.name).trim();
        student.initials = pickInitials(student.name);
      }
      if (body.department) student.department = String(body.department).trim();
      if (body.year) student.year = Math.max(1, Math.min(4, Number(body.year) || student.year));
      if (typeof body.bio === 'string') student.bio = body.bio.trim();
      if (body.goal) student.goal = String(body.goal).trim();
      if (body.availability) student.availability = String(body.availability).trim();
      if (typeof body.github === 'string') student.github = body.github.trim();
      if (body.skills !== undefined) student.skills = safeCleanList(body.skills);
      if (body.interests !== undefined) student.interests = safeCleanList(body.interests);
      saveStore(db);
      return sendJson(res, 200, buildBootstrap(student.id));
    }

    // Create new student profile
    if (method === 'POST' && pathname === '/api/students') {
      const body = await parseBody(req);
      if (!body.name || !String(body.name).trim()) {
        return sendJson(res, 400, { error: 'Student name is required' });
      }
      const palette = ['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6', '#14B8A6'];
      const newStudent = {
        id: makeId('stu'),
        name: String(body.name).trim(),
        initials: pickInitials(body.name),
        color: palette[db.students.length % palette.length],
        email: `${String(body.name).trim().toLowerCase().replace(/\s+/g, '.')}@campus.edu`,
        department: String(body.department || 'Computer Science').trim(),
        year: Math.max(1, Math.min(4, Number(body.year) || 2)),
        bio: String(body.bio || 'Student builder exploring CampusConnect.').trim(),
        skills: safeCleanList(body.skills),
        interests: safeCleanList(body.interests),
        goal: String(body.goal || 'Summer Internship').trim(),
        availability: String(body.availability || 'Evenings & Weekends').trim(),
        github: String(body.github || '').trim(),
        clubs: [],
        savedOpportunities: [],
        applications: {},
        connections: []
      };
      db.students.push(newStudent);
      addNotification({
        studentId: newStudent.id,
        type: 'opportunity',
        title: `Welcome to CampusConnect, ${newStudent.name.split(' ')[0]}!`,
        body: 'Your AI feed is personalized based on your skills, year, and interests.'
      });
      saveStore(db);
      return sendJson(res, 201, buildBootstrap(newStudent.id));
    }

    // Post a new opportunity
    if (method === 'POST' && pathname === '/api/opportunities') {
      const body = await parseBody(req);
      if (!body.title || !body.organization) {
        return sendJson(res, 400, { error: 'Title and organization are required' });
      }
      const poster = getStudent(body.studentId);
      const opp = {
        id: makeId('opp'),
        title: String(body.title).trim(),
        organization: String(body.organization).trim(),
        category: String(body.category || 'Internship').trim(),
        mode: String(body.mode || 'Hybrid').trim(),
        location: String(body.location || 'Campus / Online').trim(),
        stipend: String(body.stipend || 'See details').trim(),
        deadline: body.deadline || addDaysIso(14),
        verifiedBy: String(body.verifiedBy || poster.name).trim(),
        description: String(body.description || 'Shared directly on CampusConnect for everyone to discover.').trim(),
        skills: safeCleanList(body.skills),
        tags: safeCleanList(body.tags),
        eligibleYears: Array.isArray(body.eligibleYears) && body.eligibleYears.length
          ? body.eligibleYears.map(Number)
          : [1, 2, 3, 4],
        departments: safeCleanList(body.departments).length ? safeCleanList(body.departments) : ['All'],
        link: String(body.link || '').trim(),
        postedBy: poster.name,
        postedAt: addDaysIso(0)
      };
      db.opportunities.unshift(opp);

      // Alert students with high match score
      for (const s of db.students) {
        if (s.id === poster.id) continue;
        const m = scoreOpportunity(s, opp);
        if (m.score >= 65) {
          addNotification({
            studentId: s.id,
            type: 'opportunity',
            title: `New ${m.score}% Match: ${opp.title}`,
            body: `Shared by ${poster.name} (${opp.organization}) · Deadline ${opp.deadline}`
          });
        }
      }
      saveStore(db);
      return sendJson(res, 201, { opportunity: opp, bootstrap: buildBootstrap(poster.id) });
    }

    // Save / unsave opportunity
    const saveOppMatch = pathname.match(/^\/api\/opportunities\/([^/]+)\/save$/);
    if (method === 'POST' && saveOppMatch) {
      const body = await parseBody(req);
      const student = getStudent(body.studentId);
      const oppId = saveOppMatch[1];
      student.savedOpportunities = student.savedOpportunities || [];
      if (student.savedOpportunities.includes(oppId)) {
        student.savedOpportunities = student.savedOpportunities.filter((id) => id !== oppId);
      } else {
        student.savedOpportunities.push(oppId);
      }
      saveStore(db);
      return sendJson(res, 200, buildBootstrap(student.id));
    }

    // Apply to opportunity
    const applyOppMatch = pathname.match(/^\/api\/opportunities\/([^/]+)\/apply$/);
    if (method === 'POST' && applyOppMatch) {
      const body = await parseBody(req);
      const student = getStudent(body.studentId);
      const oppId = applyOppMatch[1];
      const opp = db.opportunities.find((o) => o.id === oppId);
      if (!opp) return sendJson(res, 404, { error: 'Opportunity not found' });
      student.applications = student.applications || {};
      student.applications[oppId] = body.status || 'Applied';
      if (!student.savedOpportunities.includes(oppId)) {
        student.savedOpportunities.push(oppId);
      }
      addNotification({
        studentId: student.id,
        type: 'opportunity',
        title: `Application tracked: ${opp.title}`,
        body: `Status updated to "${student.applications[oppId]}". We'll alert you before ${opp.deadline}.`
      });
      saveStore(db);
      return sendJson(res, 200, buildBootstrap(student.id));
    }

    // Join / leave club
    const clubJoinMatch = pathname.match(/^\/api\/clubs\/([^/]+)\/toggle$/);
    if (method === 'POST' && clubJoinMatch) {
      const body = await parseBody(req);
      const student = getStudent(body.studentId);
      const clubId = clubJoinMatch[1];
      const club = db.clubs.find((c) => c.id === clubId);
      if (!club) return sendJson(res, 404, { error: 'Club not found' });
      student.clubs = student.clubs || [];
      if (student.clubs.includes(clubId)) {
        student.clubs = student.clubs.filter((id) => id !== clubId);
        club.members = Math.max(1, club.members - 1);
      } else {
        student.clubs.push(clubId);
        club.members += 1;
        addNotification({
          studentId: student.id,
          type: 'club',
          title: `Joined ${club.name}`,
          body: `Next meetup: ${club.schedule} at ${club.location}.`
        });
      }
      saveStore(db);
      return sendJson(res, 200, buildBootstrap(student.id));
    }

    // Create new team pitch
    if (method === 'POST' && pathname === '/api/teams') {
      const body = await parseBody(req);
      if (!body.title) return sendJson(res, 400, { error: 'Team title is required' });
      const lead = getStudent(body.studentId);
      const team = {
        id: makeId('team'),
        title: String(body.title).trim(),
        event: String(body.event || 'Campus Project / Hackathon').trim(),
        leadId: lead.id,
        description: String(body.description || 'Looking for complementary teammates to build together.').trim(),
        existingSkills: safeCleanList(body.existingSkills).length ? safeCleanList(body.existingSkills) : lead.skills.slice(0, 4),
        neededSkills: safeCleanList(body.neededSkills),
        tags: safeCleanList(body.tags),
        members: [lead.id],
        maxMembers: Math.max(2, Math.min(6, Number(body.maxMembers) || 4)),
        status: 'Recruiting',
        requests: []
      };
      db.teams.unshift(team);
      saveStore(db);
      return sendJson(res, 201, buildBootstrap(lead.id));
    }

    // Request to join team
    const teamJoinMatch = pathname.match(/^\/api\/teams\/([^/]+)\/join$/);
    if (method === 'POST' && teamJoinMatch) {
      const body = await parseBody(req);
      const student = getStudent(body.studentId);
      const team = db.teams.find((t) => t.id === teamJoinMatch[1]);
      if (!team) return sendJson(res, 404, { error: 'Team not found' });
      team.requests = team.requests || [];
      if (!team.members.includes(student.id) && !team.requests.includes(student.id)) {
        team.requests.push(student.id);
        addNotification({
          studentId: team.leadId,
          type: 'team',
          title: `${student.name} requested to join "${team.title}"`,
          body: `Skills: ${student.skills.slice(0, 4).join(', ')}`
        });
        addNotification({
          studentId: student.id,
          type: 'team',
          title: `Join request sent to ${team.title}`,
          body: `The team lead will review your complementary skill match.`
        });
      }
      saveStore(db);
      return sendJson(res, 200, buildBootstrap(student.id));
    }

    // AI Dream Team Generator
    if (method === 'POST' && pathname === '/api/teams/dream') {
      const body = await parseBody(req);
      const leadStudent = getStudent(body.studentId);
      const requiredSkills = safeCleanList(body.requiredSkills);
      const interests = safeCleanList(body.interests).length ? safeCleanList(body.interests) : leadStudent.interests;
      const teamSize = Math.max(1, Math.min(4, Number(body.teamSize) || 3));
      const result = buildDreamTeam({
        leadStudent,
        requiredSkills,
        interests,
        teamSize,
        candidates: db.students
      });
      return sendJson(res, 200, result);
    }

    // Connect with student peer
    const connectMatch = pathname.match(/^\/api\/students\/([^/]+)\/connect$/);
    if (method === 'POST' && connectMatch) {
      const body = await parseBody(req);
      const me = getStudent(body.studentId);
      const other = db.students.find((s) => s.id === connectMatch[1]);
      if (!other) return sendJson(res, 404, { error: 'Peer not found' });
      me.connections = me.connections || [];
      other.connections = other.connections || [];
      if (!me.connections.includes(other.id)) {
        me.connections.push(other.id);
        if (!other.connections.includes(me.id)) other.connections.push(me.id);
        addNotification({
          studentId: other.id,
          type: 'network',
          title: `${me.name} connected with you`,
          body: `${me.department} · Year ${me.year}`
        });
      }
      saveStore(db);
      return sendJson(res, 200, buildBootstrap(me.id));
    }

    // Send message to peer
    if (method === 'POST' && pathname === '/api/messages') {
      const body = await parseBody(req);
      const from = getStudent(body.fromId);
      const to = db.students.find((s) => s.id === body.toId);
      if (!to || !body.text || !String(body.text).trim()) {
        return sendJson(res, 400, { error: 'Valid recipient and message text are required' });
      }
      db.messages.push({
        id: makeId('msg'),
        fromId: from.id,
        toId: to.id,
        text: String(body.text).trim(),
        timestamp: formatNowLabel()
      });
      from.connections = from.connections || [];
      to.connections = to.connections || [];
      if (!from.connections.includes(to.id)) from.connections.push(to.id);
      if (!to.connections.includes(from.id)) to.connections.push(from.id);
      addNotification({
        studentId: to.id,
        type: 'network',
        title: `New message from ${from.name}`,
        body: String(body.text).trim().slice(0, 90)
      });
      saveStore(db);
      return sendJson(res, 201, buildBootstrap(from.id));
    }

    // Mark notifications read
    if (method === 'POST' && pathname === '/api/notifications/read') {
      const body = await parseBody(req);
      const student = getStudent(body.studentId);
      for (const n of db.notifications) {
        if (!n.studentId || n.studentId === student.id) n.read = true;
      }
      saveStore(db);
      return sendJson(res, 200, buildBootstrap(student.id));
    }

    // Reset demo database to clean seed
    if (method === 'POST' && pathname === '/api/reset') {
      const seed = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));
      db = hydrateSeedDates(seed);
      saveStore(db);
      return sendJson(res, 200, buildBootstrap(db.students[0].id));
    }

    return sendJson(res, 404, { error: 'API endpoint not found' });
  } catch (err) {
    return sendJson(res, 500, { error: err.message || 'Internal server error' });
  }
}

function serveStatic(req, res, url) {
  let relPath = decodeURIComponent(url.pathname);
  if (relPath === '/') relPath = '/index.html';
  const filePath = path.join(PUBLIC_DIR, relPath);
  const resolved = path.resolve(filePath);

  if (!resolved.startsWith(path.resolve(PUBLIC_DIR))) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  let target = resolved;
  if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    target = path.join(PUBLIC_DIR, 'index.html');
  }

  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(target).pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/')) {
    return handleApi(req, res, url);
  }
  return serveStatic(req, res, url);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`CampusConnect server running at http://localhost:${PORT}`);
});
