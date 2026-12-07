# TenantFlow | Multi-tenant SaaS workspace

NestJS, Next.js, Expo, PostgreSQL, Redis, BullMQ. Local web http://localhost:3300; API http://localhost:3301/api. Copy `.env.example` to `.env`, then `docker compose up --build -d`.

## Demo

Register an organization. Add a reviewer using Employees (role REVIEWER, separate email and password). Create a workflow, obtain its ID from Workflows and submit it as the author. Attempt self-approval (forbidden), then sign in as the reviewer and approve. Check Audit and Notifications (asynchronous). Add a task with an employee UUID and ISO date, then complete it as the assigned employee or admin. Create a text document and change the simulated plan. Register another organization and verify it cannot see the first workspace's records.

Mobile client supports sign-in, reading workflows/tasks/notifications and basic actions. The Redis dashboard cache has a short TTL; stale counts can persist briefly. Notifications use a PostgreSQL outbox and BullMQ worker with stable job IDs and deduplicated inserts. Failed jobs after the retry budget require operational intervention; this is not a production queue.

Billing is a simulated FREE/PRO plan, not real subscriptions or invoicing. Documents are stored as text; no object storage, document versioning, or invites. Tenant isolation is enforced by API queries, not RLS. API smoke tests: `node ../scripts/smoke.mjs tenantflow`. Unit tests and build in `api` using npm.
