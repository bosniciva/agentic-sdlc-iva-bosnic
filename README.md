# PacMan Kata

A browser PacMan game with a score leaderboard, built with the Agentic SDLC
software factory: arc42 architecture, user stories with Given-When-Then
scenarios, strict TDD/BDD, and CI/CD evidence on every push.

**Documentation:** https://bosniciva.github.io/agentic-sdlc-iva-bosnic/

## What it does

- **Game (web):** React + TypeScript SPA. PacMan, maze, pellets, power pellets,
  scoring, ghosts and lives.
- **Leaderboard (api):** FastAPI service. Verifies the Google ID token, applies
  plausibility checks to submitted scores and stores them in SQLite.
- **Deployment:** everything runs on localhost in Docker containers.

## Run it

Requires Docker with the Compose plugin.

```bash
docker compose up --build
```

| Service | URL                              |
|---------|----------------------------------|
| web     | http://localhost:8080            |
| api     | http://localhost:8000            |
| api docs| http://localhost:8000/docs       |

Scores are kept in the `gamedb` Docker volume and survive
`docker compose restart api`. Logs: `docker compose logs -f api`.

Optional environment variables (defaults are for local development):

| Variable         | Default                         |
|------------------|---------------------------------|
| `OIDC_ISSUER`    | `https://accounts.google.com`   |
| `OIDC_CLIENT_ID` | `local-dev-client-id`           |

Stop and remove: `docker compose down` (add `-v` to delete the stored scores).

## Run the tests

```bash
# backend (pytest), via the repo Dockerfile
docker build -t kata-api-tests . && docker run --rm kata-api-tests

# frontend (tsc + Vitest)
docker build -t kata-web-tests web && docker run --rm kata-web-tests
```

## Project layout

```
src/                 FastAPI backend
tests/               pytest unit and e2e tests
web/                 React + Vite SPA and Vitest tests
docs/architecture/   arc42 architecture documentation
docs/user-stories/   stories, scenarios and status
.kiro/agents/        AI agent configurations
.github/workflows/   CI and docs deploy
compose.yaml         api + web on localhost
```

## How it was built

Every user story has a bundle of INFRA, BE and FE sub-stories. Each scenario has
an ID (`{STORY-ID}-S{N}`) and goes through RED, GREEN and REFACTOR, with a
commit on every GREEN that carries the Story and Scenario ID. See the
[commit history](../../commits/main) and the
[user stories](docs/user-stories/README.md) for the evidence.

## Documentation site

Built with Sphinx and deployed to GitHub Pages by
`.github/workflows/docs-deploy.yml` on changes to `README.md` and `docs/**`.

```bash
pip install -r docs/requirements.txt
cp README.md docs/README.md
sphinx-build -W --keep-going -b html docs docs/_build/html
```

## Course progress

- [x] Module 1: Architecture
- [x] Module 2: Requirements
- [x] Module 3: Git and PR workflow
- [x] Module 4: CI/CD
- [x] Module 5: TDD/BDD multi-agent implementation
- [ ] Module 6: Final project

## Authorship

Developed with AI agents (Kiro CLI). Commits authored by Claude carry a
`Co-authored-by` trailer.

## License

[MIT](LICENSE)
