# Architecture Overview (Ghost)

Goal: A lightweight, extensible marketing automation toolkit that can be white-labeled and sold.

Core components
- Backend API (Express): Campaigns, Actions, Leads, and Configuration.
- Engine: Executes campaign sequences (email, social posts) according to a schedule or trigger.
- Adapters: Email adapter (SMTP or API), Social adapter (mock by default, pluggable for real APIs).
- Data store: JSON-based store (lowdb) for simplicity; replace with DB in production.
- Frontend: Static UI demo and API explorer; can be replaced with any frontend stack.

Design principles
- Clear separation of concerns; easy to replace adapters.
- Stateless API surface; optimistic local state is stored in the JSON DB.
- Simple, extensible schema for campaigns and sequences.

Key data models (high level)
- Campaign: { id, name, type, createdAt, sequences: [Sequence], status, owner }
- Sequence: { id, kind: 'email'|'social', content, schedule, status }
- Lead: { id, email, score, status, campaignId }
- Config: { smtp, socialTokens }

Notes
- This is a design placeholder. For production, consider migrations, versioning, and schema evolution.
