Marketing Automation Toolkit (MA-TK)
-------------------------------------

- A starter, pre-made project skeleton to automate marketing emails, social media posting, and lead nurturing.
- Designed to be sold as a white-label SaaS-like package or a standalone on-prem solution.

What’s included
- A Node.js backend (Express) with a simple, JSON-file based datastore (lowdb).
- Email sequencing engine (configurable SMTP; mock mode by default).
- Social posting engine (mock, pluggable for real APIs).
- Lead nurturing logic and simple scoring funnel.
- Lightweight frontend (static HTML) to demo campaigns and actions.
- Design docs and architecture notes to speed up packaging and sales.

Running locally
- Prereqs: Node.js (18+), npm
- From repo root: cd marketing-automation-tool/backend && npm install
- Start dev server: npm start
- Frontend: open http://localhost:8080/static/index.html in a browser

Docker deployment (recommended for sellable packaging)
- Run: docker-compose up --build -d
- Backend on http://localhost:3000
- Frontend UI on http://localhost:8080
- Data persistence via mounted volume (backend_data)

Notes
- This is a starter kit. For a sold product, you’ll want to add authentication, a real database, HTTPS, deployment scripts, CI, per-tenant isolation, and a monetization model.
- We’ve designed a clean separation of concerns: core engine (campaigns, sequences, leads), adapters (email/social), and UI.

Next steps
- Add authentication and multi-tenant support.
- Replace json DB with a proper DB.
- Implement real API integrations (SendGrid/MlexMail, LinkedIn/Twitter posting, etc).
- Build and publish a branded package with license gating.
