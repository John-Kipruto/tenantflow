<div align="center">
  <!-- Add the supplied thumbnail to assets/readme/tenantflow_neon_enterprise_dashboard.png before publishing. -->
  <img src="assets/readme/tenantflow_neon_enterprise_dashboard.png" alt="TenantFlow project concept banner" width="100%" />
  <br /><br />
  <img alt="Next.js" src="https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" />
  <img alt="NestJS" src="https://img.shields.io/badge/NestJS-E0234E?style=for-the-badge&logo=nestjs&logoColor=white" />
  <img alt="React Native" src="https://img.shields.io/badge/React_Native-087EA4?style=for-the-badge&logo=react&logoColor=white" />
  <img alt="Expo" src="https://img.shields.io/badge/Expo-000020?style=for-the-badge&logo=expo&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
  <img alt="PostgreSQL" src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" />
  <img alt="Redis" src="https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white" />
  <img alt="BullMQ" src="https://img.shields.io/badge/BullMQ-B91C1C?style=for-the-badge&logo=redis&logoColor=white" />
  <img alt="Docker" src="https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white" />
  <h1>TenantFlow | Enterprise SaaS Platform</h1>
  <p>A multi-tenant business workspace for employee administration, workflow approvals, tasks and operational reporting.</p>
  <p><a href="https://github.com/John-Kipruto">John Kipruto</a> · Software Engineering Portfolio</p>
</div>

## 📋 Table of Contents

1. [Introduction](#introduction)
2. [Tech Stack](#tech-stack)
3. [Features](#features)
4. [Architecture](#architecture)
5. [Quick Start](#quick-start)
6. [Demo Walkthrough](#demo-walkthrough)
7. [Testing](#testing)
8. [Deployment](#deployment)
9. [Project Status](#project-status)
10. [Assets](#assets)
11. [Author](#author)

## ✨ <a id="introduction"></a>Introduction

A multi-tenant business workspace for employee administration, workflow approvals, tasks and operational reporting.

This project explores practical software engineering decisions using a TypeScript-first stack. It is part of a four-project engineering portfolio covering financial systems, SaaS, applied AI and real-time logistics.

## ⚙️ <a id="tech-stack"></a>Tech Stack

- **Next.js** — React framework for the web interface and routing.
- **NestJS** — Node.js framework for the REST API and application services.
- **React Native** — Cross-platform mobile interface.
- **Expo** — Mobile development and build tooling.
- **TypeScript** — Shared typed language across the application.
- **PostgreSQL** — Relational persistence and transactional integrity.
- **Redis** — Caching, rate limiting or event distribution as appropriate.
- **BullMQ** — Redis-backed background job processing.
- **Docker** — Repeatable local service orchestration with Compose.

## 🔋 <a id="features"></a>Features

- **Organizations:** Register independent workspaces with tenant-scoped data.
- **Employee management:** Create employees and assign roles.
- **Approval workflows:** Submit, approve or reject requests with separation of duties.
- **Task management:** Assign tasks and track completion.
- **Audit trail:** Record workflow changes and actor activity.
- **Documents and plans:** Store text documents and switch simulated subscription plans.
- **Background notifications:** Use an outbox and BullMQ with stable job IDs and deduplicated inserts.
- **Dashboard and mobile:** Access cached aggregates and basic workflow actions on web and mobile.

## 🏗️ <a id="architecture"></a>Architecture

```text
Web / Mobile --> NestJS --> PostgreSQL; Redis cache; PostgreSQL outbox --> BullMQ --> Notification worker.
```

```text
api/          # NestJS API and domain logic
web/          # Next.js web application
mobile/       # Expo mobile application
db/           # Database initialization SQL
compose.yaml  # Local services
.env.example  # Configuration template
```

## 🤸 <a id="quick-start"></a>Quick Start

**Prerequisites:** [Node.js](https://nodejs.org/) 22+, npm and [Git](https://git-scm.com/). Install [Docker](https://docs.docker.com/get-docker/) with Compose.

Open this project directory after extracting the suite or cloning your repository.

```bash
cp .env.example .env
```

On PowerShell, use `Copy-Item .env.example .env`.

**Environment configuration**

```env
DB_PASSWORD=replace-with-a-strong-url-safe-password
JWT_SECRET=replace-with-at-least-32-random-characters
```

Replace placeholder credentials before starting. Keep `.env` out of version control. Use a URL-safe database password or encode it correctly in the connection string.

```bash
docker compose up --build -d
docker compose ps
docker compose logs -f api
```

Open [http://localhost:3300](http://localhost:3300).

API base: `http://localhost:3301/api`. Check readiness with `curl http://localhost:3301/api/health`. Register through the web interface. Stop with `docker compose down` (retains database volumes).

**Mobile application**

```bash
cd mobile
npm install
npx expo start
```

Android emulator default: `http://10.0.2.2:3301/api`. Set `EXPO_PUBLIC_API_URL` to the reachable API base for other devices. Physical phones require a reachable host address and a deliberate change to the localhost-only Compose binding for development; restrict access to your trusted network. Use HTTPS for hosted demos.

## 🎯 <a id="demo-walkthrough"></a>Demo Walkthrough

Register an organization, add a REVIEWER with separate credentials, create a workflow and submit it as the author. Attempt self-approval, then sign in as the reviewer and approve. Inspect Audit and Notifications. Assign a task and register a second organization to exercise isolation.

**API reference** (all routes under `/api`; protected routes require a bearer token).

| Method | Path |
| --- | --- |
| GET | `/health` |
| POST | `/register` |
| POST | `/login` |
| GET | `/dashboard` |
| GET | `/employees` |
| POST | `/employees` |
| GET | `/workflows` |
| POST | `/workflows` |
| PATCH | `/workflows/:id` |
| GET | `/documents` |
| POST | `/documents` |
| GET | `/notifications` |
| GET | `/audit` |
| GET | `/subscription` |
| POST | `/subscription` |
| GET | `/tasks` |
| POST | `/tasks` |
| PATCH | `/tasks/:id` |

## 🧪 <a id="testing"></a>Testing

```bash
cd api
npm install
npm test
npm run build
```

From the project root, within the original suite, run `node ../scripts/smoke.mjs tenantflow` after services start. This shared script is not part of an independently extracted project unless copied with it.

## 🚀 <a id="deployment"></a>Deployment

Host the NestJS API and its backing services on a Docker VPS or a compatible managed platform. Keep databases and internal services private; expose only the API behind HTTPS. Configure strong secrets, backups, rate limits and allowed origins.

For Vercel, select `web` as the project root and set `API_INTERNAL_URL` to the public HTTPS API **origin**, without `/api`. The existing Next.js rewrite adds `/api` automatically. Set the backend `CORS_ORIGINS` to the appropriate web origins.
For Expo builds, set `EXPO_PUBLIC_API_URL` to the HTTPS API base including `/api`.

## 🚧 <a id="project-status"></a>Project Status

Billing is simulated FREE/PRO, not real payments. Documents are text only. Tenant isolation is enforced through API queries, not database RLS. Cache counts can lag briefly; exhausted queue retries require intervention.

Full dependency-backed builds and end-to-end deployment were not verified during initial assembly. Run the tests and validate the deployed flows before treating this as a public demo.

## 🖼️ <a id="assets"></a>Assets

The hero image is a conceptual product illustration, not a captured application screenshot. Place the previously generated `tenantflow_neon_enterprise_dashboard.png` in `assets/readme/` in the repository. Replace it with real screenshots when available.

## 👨‍💻 <a id="author"></a>Author

**John Kipruto** — Software Engineer · [GitHub](https://github.com/John-Kipruto)

README layout inspired by [Recurrly](https://github.com/adrianhajdin/react-native-recurrly).
