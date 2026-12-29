export const state = {
  view: 'dashboard',
  studentId: localStorage.getItem('cc_student_id') || 'stu-ananya',
  theme: localStorage.getItem('cc_theme') || 'light',
  data: null,
  searchQuery: '',
  searchParsed: null,
  searchResults: null,
  filters: {
    oppCategory: 'All',
    oppMode: 'All',
    oppSort: 'match',
    clubCategory: 'All',
    peerMode: 'complementary',
    peerQuery: ''
  },
  dreamTeam: {
    idea: 'Smart Campus AI Companion',
    skills: 'React, Python, Machine Learning, UI/UX, IoT',
    size: 3,
    result: null
  },
  notifOpen: false
};
