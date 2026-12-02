# TeamBoard
Real-time collaborative Kanban board.

## Stack
- Backend: Django 5, Django REST Framework, Django Channels, channels-redis, SimpleJWT
- DB: PostgreSQL. Cache/broker: Redis
- Frontend: React (Vite) + TypeScript
- Infra: Docker Compose for local dev

## Structure
- backend/  (Django project "config", apps: accounts, boards)
- frontend/ (Vite React app)

## Conventions
- pytest + pytest-django, tests for every endpoint and consumer
- Type hints, black + ruff formatting
- Small commits, one feature per commit
- Config via environment variables (.env, never commit secrets)

## Rules
- Ask before adding dependencies or changing models
- Explain non-obvious decisions briefly
- Never skip tests to make things pass