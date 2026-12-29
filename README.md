# CampusConnect

**AI-Powered Smart Student Community and Opportunity Recommendation Platform**

> *One Campus, One Connected Ecosystem, Endless Opportunities.*

CampusConnect centralizes verified internships, hackathons, research assistantships, workshops, clubs, and student collaboration into one responsive web app — replacing scattered WhatsApp groups and helping students find complementary hackathon teammates instantly.

---

## Features

- **Explainable AI Opportunity Recommendations** — Scores every opportunity against the active student's skills, interests, department, academic year, career goal, and deadline urgency, showing matched vs. missing skills and human-readable reasons.
- **Natural-Language Smart Search** — Queries like `"remote python ml internship"` or `"on-campus hackathon"` automatically detect category, mode, and skill aliases (`ml → machine learning`, `py → python`, `ui → ui/ux`, `ts → typescript`, etc.).
- **Intelligent Team Finder & Dream Team Generator** — Browse recruiting teams ranked by complementary gap fit, or enter required project skills and let the greedy set-cover algorithm assemble an optimal cross-department team with skill coverage %.
- **Centralized Verified Opportunity Hub** — Post new opportunities (automatically alerting high-match students), filter by category/mode, sort by match score or deadline, bookmark, and track applications.
- **Campus Clubs & Communities** — AI-recommended clubs with one-click join/leave and upcoming event previews.
- **Student Networking & Direct Messages** — Toggle between **Complementary Skills** (hackathon teammates) and **Similar Interests** (study buddies/mentors), connect, and message peers with persistent threads.
- **Live Persona Switcher & Profile Editor** — Edit skills/interests or create a new student profile to watch every AI recommendation recalculate in real time.
- **Light / Dark Mode & Mobile Responsive UI** — Zero external runtime dependencies or CDN requirements; runs completely offline.

---

## Quick Start

Requires **Node.js 18+** (zero `npm install` needed).

```bash
node server.js
```

Or on Windows PowerShell with npm:

```powershell
npm.cmd start
```

Then open **http://localhost:3000** in your browser.

For auto-reload while editing:

```bash
node --watch server.js
```

---

## Project Structure

```text
├── package.json         # Scripts (start, dev, check) — zero external dependencies
├── server.js            # Node HTTP REST API + static file server + JSON persistence
├── ai/
│   └── engine.js        # Explainable recommendation, team-matching & NL query engine
├── data/
│   ├── seed.json        # Campus demo dataset (auto-hydrates upcoming deadlines)
│   └── store.json       # Auto-generated persistent state (created on first run)
└── public/
    ├── index.html       # Responsive SPA shell
    ├── styles.css       # Design system (light & dark themes)
    └── js/
        ├── api.js       # REST API client
        ├── app.js       # Navigation, events, modals, search & theme controller
        ├── icons.js     # Inline SVG icon set
        ├── render.js    # View and modal renderers
        └── state.js     # Client state store
```

---

## AI Scoring Weights

| Factor | Weight | Purpose |
| :--- | :---: | :--- |
| Skill Overlap & Coverage | 42% | Prioritizes opportunities you can execute today |
| Interest & Domain Alignment | 22% | Matches tags and descriptions to your focus areas |
| Department & Year Eligibility | 18% | Surfaces eligible internships, labs, and grants |
| Career Goal Alignment | 10% | Aligns category with your stated goal |
| Deadline Timeliness | 8% | Elevates high-fit opportunities closing soon |

---

## REST API Overview

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/bootstrap?studentId=` | Personalized opportunities, teams, clubs, peers, messages & alerts |
| `GET` | `/api/search?q=&studentId=` | Natural-language smart search |
| `POST` | `/api/students` | Create new student profile |
| `PUT` | `/api/students/:id` | Update profile (recalculates AI matches) |
| `POST` | `/api/opportunities` | Publish opportunity & notify matching students |
| `POST` | `/api/opportunities/:id/save` | Toggle bookmark |
| `POST` | `/api/opportunities/:id/apply` | Track application status |
| `POST` | `/api/teams` | Post new hackathon/project team pitch |
| `POST` | `/api/teams/:id/join` | Request to join a team |
| `POST` | `/api/teams/dream` | Run AI Dream Team Generator (set-cover) |
| `POST` | `/api/clubs/:id/toggle` | Join / leave a club |
| `POST` | `/api/students/:id/connect` | Connect with a peer |
| `POST` | `/api/messages` | Send persistent direct message |
| `POST` | `/api/notifications/read` | Mark all alerts read |
| `POST` | `/api/reset` | Reset demo database to seed state |

---

## Demo Tip

Switch between **Ananya Sharma (CS)**, **Rohan Verma (ECE/IoT)**, and **Meera Nair (Design)** using the top-right dropdown, or open **My Profile** and swap your skills to `ESP32, IoT, C++, Computer Vision` — watch the entire feed, deadlines, clubs, and Dream Team suggestions adapt immediately.
