/**
 * CampusConnect Explainable AI Recommendation & Team-Matching Engine
 *
 * Uses weighted feature vectors, TF-style skill weighting, Jaccard/cosine similarity,
 * complementary role coverage optimization, and natural-language query parsing.
 * Runs fully offline with deterministic, explainable match reasons.
 */

const SKILL_ALIASES = {
  js: 'javascript',
  ts: 'typescript',
  py: 'python',
  ml: 'machine learning',
  ai: 'artificial intelligence',
  dl: 'deep learning',
  cv: 'computer vision',
  nlp: 'nlp',
  ui: 'ui/ux',
  ux: 'ui/ux',
  'ui ux': 'ui/ux',
  react: 'react',
  reactjs: 'react',
  node: 'node.js',
  nodejs: 'node.js',
  next: 'next.js',
  nextjs: 'next.js',
  cpp: 'c++',
  postgres: 'postgresql',
  sql: 'sql',
  mongo: 'mongodb',
  esp: 'esp32',
  iot: 'iot',
  arduino: 'arduino',
  cloud: 'cloud',
  aws: 'aws',
  gcp: 'gcp',
  docker: 'docker',
  k8s: 'kubernetes',
  figma: 'figma',
  flutter: 'flutter',
  rn: 'react native',
  dsa: 'dsa',
  java: 'java',
  cyber: 'cybersecurity',
  security: 'cybersecurity',
  blockchain: 'blockchain',
  web3: 'blockchain',
  pitch: 'pitching',
  pm: 'product management'
};

export function normalizeToken(value = '') {
  const cleaned = String(value).trim().toLowerCase().replace(/\s+/g, ' ');
  return SKILL_ALIASES[cleaned] || cleaned;
}

export function normalizeSet(list = []) {
  const set = new Set();
  for (const item of list) {
    if (item && String(item).trim()) {
      set.add(normalizeToken(item));
    }
  }
  return set;
}

function clamp(num, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function daysUntil(isoDate) {
  if (!isoDate) return 30;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) return 30;
  target.setHours(0, 0, 0, 0);
  return Math.round((target - now) / (1000 * 60 * 60 * 24));
}

function formatOverlap(setA, originalList) {
  const hits = [];
  const seen = new Set();
  for (const item of originalList) {
    const norm = normalizeToken(item);
    if (setA.has(norm) && !seen.has(norm)) {
      hits.push(item);
      seen.add(norm);
    }
  }
  return hits;
}

function formatMissing(setA, targetList) {
  const missing = [];
  const seen = new Set();
  for (const item of targetList) {
    const norm = normalizeToken(item);
    if (!setA.has(norm) && !seen.has(norm)) {
      missing.push(item);
      seen.add(norm);
    }
  }
  return missing;
}

/**
 * Cosine similarity between two normalized token sets
 */
export function cosineSimilarity(setA, setB) {
  if (!setA.size || !setB.size) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  return intersection / Math.sqrt(setA.size * setB.size);
}

/**
 * Parse natural language query into structured filter signals
 */
export function parseSmartQuery(rawQuery = '') {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return { terms: [], categories: [], modes: [], tokens: [] };

  const categoryKeywords = {
    Internship: ['internship', 'intern', 'job', 'summer', 'stipend'],
    Hackathon: ['hackathon', 'hack', 'buildathon', 'sprint', 'ideathon'],
    Research: ['research', 'lab', 'paper', 'fellowship', 'ra'],
    Workshop: ['workshop', 'bootcamp', 'seminar', 'session', 'talk'],
    Competition: ['competition', 'contest', 'challenge', 'olympiad'],
    Scholarship: ['scholarship', 'grant', 'funding', 'award']
  };

  const modeKeywords = {
    Remote: ['remote', 'online', 'virtual', 'wfh'],
    Hybrid: ['hybrid'],
    'On-Campus': ['campus', 'offline', 'onsite', 'in-person', 'college']
  };

  const categories = [];
  for (const [cat, words] of Object.entries(categoryKeywords)) {
    if (words.some((w) => q.includes(w))) categories.push(cat);
  }

  const modes = [];
  for (const [mode, words] of Object.entries(modeKeywords)) {
    if (words.some((w) => q.includes(w))) modes.push(mode);
  }

  const stopWords = new Set([
    'for', 'the', 'and', 'with', 'near', 'me', 'in', 'on', 'at', 'a', 'an', 'of',
    'looking', 'find', 'want', 'show', 'best', 'good', 'students', 'student'
  ]);

  const rawTokens = q
    .replace(/[^a-z0-9+#./\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !stopWords.has(t));

  const tokens = rawTokens.map((t) => normalizeToken(t));
  return { terms: rawTokens, categories, modes, tokens };
}

/**
 * Score an opportunity for a specific student profile
 * Weights:
 *   - Skill overlap & coverage: 42%
 *   - Interest & domain alignment: 22%
 *   - Department & academic year fit: 18%
 *   - Goal alignment (career intent): 10%
 *   - Deadline freshness / urgency bonus: 8%
 */
export function scoreOpportunity(student, opportunity) {
  const studentSkills = normalizeSet(student.skills);
  const studentInterests = normalizeSet(student.interests);
  const oppSkills = normalizeSet(opportunity.skills);
  const oppTags = normalizeSet([...(opportunity.tags || []), opportunity.category || '']);

  const matchedSkills = formatOverlap(studentSkills, opportunity.skills || []);
  const missingSkills = formatMissing(studentSkills, opportunity.skills || []);
  const matchedInterests = formatOverlap(studentInterests, opportunity.tags || []);

  // Coverage weights how much of the opportunity's required skills the student has
  const skillCoverage = oppSkills.size ? matchedSkills.length / oppSkills.size : 0.6;
  const skillCosine = cosineSimilarity(studentSkills, oppSkills);
  const skillScore = (skillCoverage * 0.68 + skillCosine * 0.32) * 100;

  // Interest score checks tags + title/description overlap
  let interestScore = oppTags.size ? (matchedInterests.length / Math.max(1, Math.min(oppTags.size, 3))) * 100 : 50;
  interestScore = Math.min(100, interestScore);
  if (studentInterests.size > 0 && oppTags.size > 0) {
    const desc = `${opportunity.title} ${opportunity.description}`.toLowerCase();
    let bonus = 0;
    for (const interest of studentInterests) {
      if (desc.includes(interest)) bonus += 12;
    }
    interestScore = Math.min(100, interestScore + Math.min(bonus, 28));
  }

  // Academic eligibility fit
  const eligibleYears = opportunity.eligibleYears || [1, 2, 3, 4];
  const eligibleDepts = (opportunity.departments || []).map((d) => d.toLowerCase());
  const studentDept = (student.department || '').toLowerCase();
  const yearFit = eligibleYears.includes(Number(student.year)) ? 100 : 40;
  const deptFit =
    !eligibleDepts.length ||
    eligibleDepts.includes('all') ||
    eligibleDepts.some((d) => studentDept.includes(d) || d.includes(studentDept))
      ? 100
      : 55;
  const eligibilityScore = yearFit * 0.55 + deptFit * 0.45;

  // Goal alignment
  const goalMap = {
    internship: ['Internship', 'Workshop'],
    hackathon: ['Hackathon', 'Competition', 'Workshop'],
    research: ['Research', 'Fellowship', 'Scholarship'],
    startup: ['Hackathon', 'Competition', 'Scholarship'],
    placement: ['Internship', 'Competition', 'Workshop']
  };
  const studentGoal = (student.goal || '').toLowerCase();
  let goalScore = 55;
  for (const [key, preferredCats] of Object.entries(goalMap)) {
    if (studentGoal.includes(key) && preferredCats.includes(opportunity.category)) {
      goalScore = 100;
      break;
    }
  }

  // Deadline timeliness
  const daysLeft = daysUntil(opportunity.deadline);
  let urgencyScore = 70;
  if (daysLeft < 0) urgencyScore = 0;
  else if (daysLeft <= 3) urgencyScore = 100;
  else if (daysLeft <= 7) urgencyScore = 92;
  else if (daysLeft <= 14) urgencyScore = 82;
  else urgencyScore = 68;

  const rawScore =
    skillScore * 0.42 +
    interestScore * 0.22 +
    eligibilityScore * 0.18 +
    goalScore * 0.10 +
    urgencyScore * 0.08;

  const score = clamp(daysLeft < 0 ? rawScore * 0.4 : rawScore, 15, 99);

  const reasons = [];
  if (matchedSkills.length) {
    reasons.push(`Matches ${matchedSkills.length}/${opportunity.skills.length} skills (${matchedSkills.slice(0, 3).join(', ')})`);
  }
  if (matchedInterests.length) {
    reasons.push(`Aligns with your interest in ${matchedInterests.slice(0, 2).join(' & ')}`);
  }
  if (yearFit === 100 && deptFit === 100) {
    reasons.push(`Open to Year ${student.year} ${student.department} students`);
  } else if (yearFit < 100) {
    reasons.push(`Best suited for Years ${eligibleYears.join(', ')}`);
  }
  if (daysLeft >= 0 && daysLeft <= 5) {
    reasons.push(`Closing soon — ${daysLeft === 0 ? 'due today' : `${daysLeft}d left`}`);
  }
  if (goalScore === 100) {
    reasons.push(`Fits your "${student.goal}" goal`);
  }

  return {
    score,
    daysLeft,
    matchedSkills,
    missingSkills,
    matchedInterests,
    eligible: yearFit === 100,
    breakdown: {
      skills: clamp(skillScore),
      interests: clamp(interestScore),
      eligibility: clamp(eligibilityScore),
      goal: clamp(goalScore),
      timeliness: clamp(urgencyScore)
    },
    reasons: reasons.slice(0, 4)
  };
}

/**
 * Score a campus club for a student profile
 */
export function scoreClub(student, club) {
  const studentSkills = normalizeSet(student.skills);
  const studentInterests = normalizeSet(student.interests);
  const clubTags = normalizeSet([...(club.tags || []), club.category || '']);
  const clubSkills = normalizeSet(club.skills || []);

  const matchedInterests = formatOverlap(studentInterests, club.tags || []);
  const matchedSkills = formatOverlap(studentSkills, club.skills || []);

  const interestSim = clubTags.size ? cosineSimilarity(studentInterests, clubTags) : 0.4;
  const skillSim = clubSkills.size ? cosineSimilarity(studentSkills, clubSkills) : 0.4;
  const isMemberBonus = (student.clubs || []).includes(club.id) ? 8 : 0;

  const raw = (interestSim * 0.56 + skillSim * 0.34 + 0.1) * 100 + isMemberBonus;
  const score = clamp(raw, 28, 99);

  const reasons = [];
  if (matchedInterests.length) {
    reasons.push(`Shared interests: ${matchedInterests.slice(0, 3).join(', ')}`);
  }
  if (matchedSkills.length) {
    reasons.push(`Uses your skills: ${matchedSkills.slice(0, 3).join(', ')}`);
  }
  if (club.featuredEvent) {
    reasons.push(`Upcoming: ${club.featuredEvent}`);
  }
  if (!reasons.length) {
    reasons.push(`Great way to explore ${club.category}`);
  }

  return {
    score,
    matchedInterests,
    matchedSkills,
    reasons: reasons.slice(0, 3)
  };
}

/**
 * Score a student peer either for:
 *   - "complementary" (hackathon teammate synergy)
 *   - "similar" (study buddy / network peer)
 */
export function scoreStudentPeer(me, other, mode = 'complementary') {
  const mySkills = normalizeSet(me.skills);
  const otherSkills = normalizeSet(other.skills);
  const myInterests = normalizeSet(me.interests);
  const otherInterests = normalizeSet(other.interests);

  const sharedSkills = formatOverlap(mySkills, other.skills || []);
  const uniqueOtherSkills = formatMissing(mySkills, other.skills || []);
  const sharedInterests = formatOverlap(myInterests, other.interests || []);

  const interestSim = cosineSimilarity(myInterests, otherInterests);
  const skillSim = cosineSimilarity(mySkills, otherSkills);
  const deptDiversity = me.department !== other.department ? 1 : 0.35;
  const availabilityMatch = me.availability && other.availability && me.availability === other.availability ? 1 : 0.6;

  let raw;
  const reasons = [];

  if (mode === 'complementary') {
    const noveltyRatio = otherSkills.size ? uniqueOtherSkills.length / otherSkills.size : 0;
    raw =
      noveltyRatio * 42 +
      interestSim * 28 +
      deptDiversity * 15 +
      availabilityMatch * 10 +
      (sharedSkills.length > 0 ? 5 : 0);

    if (uniqueOtherSkills.length) {
      reasons.push(`Brings ${uniqueOtherSkills.slice(0, 3).join(', ')} you don't have yet`);
    }
    if (sharedInterests.length) {
      reasons.push(`Shared focus: ${sharedInterests.slice(0, 2).join(', ')}`);
    }
    if (me.department !== other.department) {
      reasons.push(`Cross-department synergy (${other.department})`);
    }
  } else {
    raw = skillSim * 45 + interestSim * 35 + availabilityMatch * 12 + (me.department === other.department ? 8 : 4);
    if (sharedSkills.length) {
      reasons.push(`Shared skills: ${sharedSkills.slice(0, 3).join(', ')}`);
    }
    if (sharedInterests.length) {
      reasons.push(`Mutual interests: ${sharedInterests.slice(0, 2).join(', ')}`);
    }
    if (me.department === other.department) {
      reasons.push(`Same department (${other.department})`);
    }
  }

  return {
    score: clamp(raw, 25, 99),
    sharedSkills,
    uniqueSkills: uniqueOtherSkills,
    sharedInterests,
    reasons: reasons.slice(0, 3)
  };
}

/**
 * Score how well a student fits a specific project team pitch
 */
export function scoreTeamForStudent(student, team) {
  const studentSkills = normalizeSet(student.skills);
  const studentInterests = normalizeSet(student.interests);
  const neededSkills = normalizeSet(team.neededSkills || []);
  const existingSkills = normalizeSet(team.existingSkills || []);
  const teamTags = normalizeSet(team.tags || []);

  const fillsNeeded = formatOverlap(studentSkills, team.neededSkills || []);
  const overlapExisting = formatOverlap(studentSkills, team.existingSkills || []);
  const matchedInterests = formatOverlap(studentInterests, team.tags || []);

  const gapCoverage = neededSkills.size ? fillsNeeded.length / neededSkills.size : 0.4;
  const interestScore = teamTags.size ? cosineSimilarity(studentInterests, teamTags) : 0.4;
  const uniquenessBonus = overlapExisting.length < studentSkills.size ? 12 : 4;
  const spotBonus = team.members.length < team.maxMembers ? 10 : -20;

  const raw = gapCoverage * 55 + interestScore * 28 + uniquenessBonus + spotBonus;
  const score = clamp(raw, 18, 99);

  const reasons = [];
  if (fillsNeeded.length) {
    reasons.push(`Fills needed gap: ${fillsNeeded.slice(0, 3).join(', ')}`);
  }
  if (matchedInterests.length) {
    reasons.push(`Matches project theme: ${matchedInterests.slice(0, 2).join(', ')}`);
  }
  if (team.members.length < team.maxMembers) {
    reasons.push(`${team.maxMembers - team.members.length} open spot(s) remaining`);
  }

  return {
    score,
    fillsNeeded,
    matchedInterests,
    remainingSkills: formatMissing(new Set([...existingSkills, ...studentSkills]), team.neededSkills || []),
    reasons: reasons.slice(0, 3)
  };
}

/**
 * Greedy Set-Cover AI Dream Team Builder
 * Given a lead student, required skills, and candidate pool, selects an optimal
 * complementary team of up to `teamSize` additional members that maximizes skill coverage
 * while keeping diversity and availability high.
 */
export function buildDreamTeam({ leadStudent, requiredSkills = [], interests = [], teamSize = 3, candidates = [] }) {
  const reqNorm = normalizeSet(requiredSkills);
  const reqList = Array.from(reqNorm);
  const interestNorm = normalizeSet(interests);
  const covered = normalizeSet(leadStudent.skills);

  const pool = candidates.filter((c) => c.id !== leadStudent.id);
  const selected = [];
  const usedIds = new Set([leadStudent.id]);

  while (selected.length < teamSize && pool.length) {
    let bestCandidate = null;
    let bestUtility = -1;
    let bestGain = [];

    for (const candidate of pool) {
      if (usedIds.has(candidate.id)) continue;

      const cSkills = normalizeSet(candidate.skills);
      const gainSkills = formatMissing(covered, reqList).filter((req) => cSkills.has(req));
      const cInterests = normalizeSet(candidate.interests);
      const interestAlign = interestNorm.size ? cosineSimilarity(interestNorm, cInterests) : 0.4;
      const deptBonus = selected.some((m) => m.student.department === candidate.department) ? 0.15 : 0.45;
      const availBonus = candidate.availability === leadStudent.availability ? 0.35 : 0.15;

      const utility = gainSkills.length * 3.2 + interestAlign * 1.4 + deptBonus + availBonus;
      if (utility > bestUtility) {
        bestUtility = utility;
        bestCandidate = candidate;
        bestGain = gainSkills;
      }
    }

    if (!bestCandidate) break;
    usedIds.add(bestCandidate.id);

    const bestNormSkills = normalizeSet(bestCandidate.skills);
    for (const s of bestNormSkills) covered.add(s);

    const peerMatch = scoreStudentPeer(leadStudent, bestCandidate, 'complementary');
    selected.push({
      student: bestCandidate,
      covers: bestGain,
      synergyScore: peerMatch.score,
      roleSuggestion: suggestRole(bestCandidate.skills, bestGain)
    });
  }

  const coveredReq = reqList.filter((s) => covered.has(s));
  const uncoveredReq = reqList.filter((s) => !covered.has(s));
  const coveragePct = reqList.length ? clamp((coveredReq.length / reqList.length) * 100) : 100;

  return {
    lead: {
      student: leadStudent,
      covers: reqList.filter((s) => normalizeSet(leadStudent.skills).has(s)),
      roleSuggestion: suggestRole(leadStudent.skills, reqList)
    },
    members: selected,
    requiredSkills: reqList,
    coveredSkills: coveredReq,
    uncoveredSkills: uncoveredReq,
    coveragePct,
    synergyScore: selected.length
      ? clamp(
          coveragePct * 0.65 +
            (selected.reduce((sum, m) => sum + m.synergyScore, 0) / selected.length) * 0.35
        )
      : coveragePct
  };
}

function suggestRole(skills = [], focus = []) {
  const classify = (list) => {
    const tokens = normalizeSet(list);
    const has = (...keys) => keys.some((k) => tokens.has(k));
    if (has('esp32', 'iot', 'arduino', 'embedded', 'robotics', 'raspberry pi')) {
      return 'Hardware & IoT Lead';
    }
    if (has('figma', 'ui/ux', 'design', 'canva', 'prototyping')) {
      return 'Product & UI/UX Designer';
    }
    if (has('machine learning', 'deep learning', 'computer vision', 'nlp', 'data science', 'tensorflow', 'pytorch')) {
      return 'AI / ML Engineer';
    }
    if (has('react', 'next.js', 'flutter', 'react native', 'html/css', 'typescript', 'javascript')) {
      return 'Frontend / Mobile Dev';
    }
    if (has('node.js', 'python', 'fastapi', 'postgresql', 'mongodb', 'aws', 'docker', 'sql')) {
      return 'Backend & Cloud Dev';
    }
    if (has('pitching', 'product management', 'marketing', 'finance')) {
      return 'Product & Pitch Lead';
    }
    return null;
  };
  return (focus.length && classify(focus)) || classify(skills) || 'Full-Stack Builder';
}
