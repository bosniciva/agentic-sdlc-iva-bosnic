# PacMan Kata

A browser PacMan game with a score leaderboard, built with the Agentic SDLC
software factory: arc42 architecture, user stories with Given-When-Then
scenarios, strict TDD/BDD, and CI/CD evidence on every push.

**Documentation:** https://bosniciva.github.io/agentic-sdlc-iva-bosnic/

## What it does

- **Game (web):** React + TypeScript SPA. PacMan, maze, pellets, power pellets,
  scoring, ghosts with distinct behaviours, lives, game over, new game.
- **Sign-in and leaderboard (api):** FastAPI service. Verifies the Google ID token
  against Google's signing keys, applies plausibility checks to submitted scores
  and stores them in SQLite. The web app shows the ranking as a table.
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
Stop and remove: `docker compose down` (add `-v` to delete the stored scores).

### Google sign-in

Submitting a score needs a Google account. `compose.yaml` already contains the
project's public OAuth client ID, so the command above works without extra setup.
The OAuth app is in testing mode: only Google accounts added as test users can
sign in. If your account cannot sign in, ask the author to add it. Playing the
game and viewing the leaderboard need no sign-in.

To use your own OAuth client, copy `.env.example` to `.env`, set
`VITE_GOOGLE_CLIENT_ID` to your client ID (authorized JavaScript origin
`http://localhost:8080`) and rebuild with
`docker compose up --build --force-recreate`.

| Variable                | Meaning                                                   |
|-------------------------|-----------------------------------------------------------|
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth client ID, baked into the web build          |
| `OIDC_CLIENT_ID`        | Same value; the api checks it as the token audience       |
| `OIDC_ISSUER`           | Default `https://accounts.google.com`                     |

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
.kiro/agents/        Kiro CLI agent configurations
.opencode/agents/    OpenCode agent configurations
.github/workflows/   CI and docs deploy
compose.yaml         api + web on localhost
.env.example         example configuration (copy to .env)
```

## How it was built

Every user story has a bundle of INFRA, BE and FE sub-stories. Each scenario has
an ID (`{STORY-ID}-S{N}`) and goes through RED, GREEN and REFACTOR, with a
commit on every GREEN that carries the Story and Scenario ID. See the
[commit history](../../commits/main) and the
[user stories](docs/user-stories/README.md) for the evidence.

### Story orchestrator (bonus)

`.opencode/agents/story-orchestrator.md` drives the agents story by story: it reads
`docs/user-stories/README.md`, queues the `Approved` stories in inventory order, hands one story at a time
(scenario IDs in order) to the subagents, verifies the commits and tests itself, marks the story
`Implemented`, and stops on the first failing scenario. It has a dry-run mode and never edits code or tests.
Run logs: `orchestrator-runs/`.

## Documentation site

Built with Sphinx and deployed to GitHub Pages by
`.github/workflows/docs-deploy.yml` on changes to `README.md` and `docs/**`.

```bash
pip install -r docs/requirements.txt
cp README.md docs/README.md
sphinx-build -W --keep-going -b html docs docs/_build/html
```

## Course progress

- [x] Module 1: Git workflow agent (Kiro CLI)
- [x] Module 2: Architecture (arc42, C4)
- [x] Module 3: Requirements (user stories)
- [x] Module 4: CI/CD
- [x] Module 5: TDD/BDD multi-agent implementation
- [x] Module 6: Final project

## Authorship

Developed with AI agents (Kiro CLI and OpenCode). Commits authored by Claude
carry a `Co-authored-by` trailer.

## License

[MIT](LICENSE)
