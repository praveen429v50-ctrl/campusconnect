async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  bootstrap: (studentId) =>
    request(`/api/bootstrap${studentId ? `?studentId=${encodeURIComponent(studentId)}` : ''}`),
  search: (q, studentId) =>
    request(`/api/search?q=${encodeURIComponent(q)}&studentId=${encodeURIComponent(studentId)}`),
  updateStudent: (studentId, payload) =>
    request(`/api/students/${encodeURIComponent(studentId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),
  createStudent: (payload) =>
    request('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  createOpportunity: (payload) =>
    request('/api/opportunities', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  toggleSaveOpportunity: (oppId, studentId) =>
    request(`/api/opportunities/${encodeURIComponent(oppId)}/save`, {
      method: 'POST',
      body: JSON.stringify({ studentId })
    }),
  applyOpportunity: (oppId, studentId, status = 'Applied') =>
    request(`/api/opportunities/${encodeURIComponent(oppId)}/apply`, {
      method: 'POST',
      body: JSON.stringify({ studentId, status })
    }),
  toggleClub: (clubId, studentId) =>
    request(`/api/clubs/${encodeURIComponent(clubId)}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ studentId })
    }),
  createTeam: (payload) =>
    request('/api/teams', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  joinTeam: (teamId, studentId) =>
    request(`/api/teams/${encodeURIComponent(teamId)}/join`, {
      method: 'POST',
      body: JSON.stringify({ studentId })
    }),
  dreamTeam: (payload) =>
    request('/api/teams/dream', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  connectPeer: (peerId, studentId) =>
    request(`/api/students/${encodeURIComponent(peerId)}/connect`, {
      method: 'POST',
      body: JSON.stringify({ studentId })
    }),
  sendMessage: (fromId, toId, text) =>
    request('/api/messages', {
      method: 'POST',
      body: JSON.stringify({ fromId, toId, text })
    }),
  markNotificationsRead: (studentId) =>
    request('/api/notifications/read', {
      method: 'POST',
      body: JSON.stringify({ studentId })
    }),
  resetDemo: () =>
    request('/api/reset', {
      method: 'POST'
    })
};
