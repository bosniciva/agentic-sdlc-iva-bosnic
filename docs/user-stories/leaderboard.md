# LEADERBOARD-STORY-001: Submit a score

**Priority**: Core (Pareto 20%)

**Architecture References**:
- `01-introduction-and-goals.md` §"Key Requirements" items 4, 5, 6, 7, 8
- `03-context-and-scope.md` §"Business Context" (row "Player – submitting a score"); §"Technical Context" (rows "Score submission", "Player sign-in", "ID token verification")
- `05-building-block-view.md` §"Component View - Game API"; §"Building Block Responsibilities" — Score Endpoint, Auth Verification, Score Validation, Repository, API Client; §"Player Data Stored"
- `06-runtime-view.md` §"Log in with Google Sign-In"; §"Play a game and submit the score"
- `07-deployment-view.md` §"Local Development"; §"CI Environment"; §"Production Environment"; §"Container Mapping"
- `08-cross-cutting-concepts.md` §"Authentication and Authorization"; §"Error Handling"; §"Logging"; §"Input and Score Validation"; §"API Contract and Versioning"; §"Persistence Access"; §"Configuration and Secrets"
- `09-architecture-decisions.md` ADR-001 §"Consequences"; ADR-003; ADR-004; ADR-005
- `10-quality-requirements.md` Q3, Q4, Q5, Q6, Q7
- `11-risks-and-technical-debts.md` R1, R3, R4, R8

---

## Open Questions

**OQ-001** — Sign-in mechanism and game-state loss on redirect (carried from GAMEPLAY-STORY-001)

`06-runtime-view.md` §"Log in with Google Sign-In" states that the API Client "redirects the player to Google Sign-In using OAuth2/OIDC." `09-architecture-decisions.md` ADR-002 §"Consequences" states "game state is lost on reload." A full-page redirect navigates away from the SPA, losing any in-progress game state. The sign-in scenarios in this bundle are written neutrally: "the player completes Google Sign-In and returns to the SPA with a valid ID token" — without specifying whether this uses a full-page redirect, a pop-up window, or a silent token refresh.

**Decision (2026-12-01)**: The API Client uses a pop-up window for Google Sign-In, so the SPA page and any in-progress game state are not lost. This differs from `06-runtime-view.md`, which says "redirect"; that document needs updating.


---

## Independence Note

The INFRA, BE, and FE sub-stories in this bundle start from a submitted score payload (a valid or invalid ID token, a score value, and a play time). They do not require a played game to be built or running. Only the original story's end-to-end happy-path scenario (LEADERBOARD-STORY-001-S1) depends on GAMEPLAY-STORY-005 (Game over with final score) being complete.

---

## Architecture Gap Reference

**GAP-001** (raised in GAMEPLAY-STORY-002): No numeric point values are defined in the architecture. The "maximum possible score" referenced in Ch1 §"Key Requirements" item 6 and Q6 cannot therefore be given a concrete number in the Score Validation scenarios below. The scenarios use the named constant `MAX_SCORE` and `MIN_PLAY_TIME_SECONDS` in place of concrete bounds. These values must be decided before LEADERBOARD-BE-001.3 (Score Validation) can be implemented.

---

## Original Story

AS A player
I WANT to sign in with Google and submit my final score and play time to the API at the end of a game
SO THAT my score is recorded on the leaderboard and I can compete with other players

### SCENARIO 1: Player signs in and submits a valid score — score is stored (happy path, end-to-end)

**Scenario ID**: LEADERBOARD-STORY-001-S1

*Depends on GAMEPLAY-STORY-005 being complete (a real played game that produces a final score and play time).*

**GIVEN**
* The player has completed a game and GAMEPLAY-STORY-005 has produced a final score and play time
* The player completes Google Sign-In and returns to the SPA with a valid ID token (see OQ-001)
* The Game API is running with Google Sign-In configured

**WHEN**
* The API Client POSTs the final score, play time, and ID token to the Score Endpoint

**THEN**
* The Score Endpoint returns HTTP 201
* The Repository has written exactly one new row containing the player's Google subject ID, display name, score, and play time
* The player's email address is not stored
* The ID token is not stored
* The API log contains one line with method `POST`, the score submission path, status `201`, and a duration in ms — and does not contain the ID token or the request body

### SCENARIO 2: Player submits without signing in — submission is rejected

**Scenario ID**: LEADERBOARD-STORY-001-S2

**GIVEN**
* The Game API is running
* No ID token is present in the request

**WHEN**
* The API Client POSTs a score and play time to the Score Endpoint with no Authorization header

**THEN**
* The Score Endpoint returns HTTP 401 with a JSON body containing a `detail` field
* 0 rows are written to the database
* The API log records method `POST`, the score submission path, status `401`, and a duration — and does not contain any token value

---

## INFRA Sub-Stories

### LEADERBOARD-INFRA-001.1: Build the `kata-tests` test image locally and run the pytest suite inside the container

**Architecture References**:
- `07-deployment-view.md` §"Container Mapping" (`api` row: "Image built, tested")
- `09-architecture-decisions.md` ADR-001 §"Testing" (pytest and pytest-bdd for the backend); ADR-001 §"Packaging and CI/CD" (Docker image built and tested)
- `08-cross-cutting-concepts.md` §"Testing Approach" ("pytest and pytest-bdd, covering endpoints, auth verification against a fake identity provider, validation, and the repository against a temporary SQLite database")

AS A developer
I WANT to build the `kata-tests` test image with `docker build -t kata-tests .` and run the full pytest suite inside the container with `docker run --rm kata-tests`
SO THAT tests run in a clean, reproducible environment on any machine with Docker, without installing Python or dependencies on the host

#### SCENARIO 1: Image builds and all tests pass

**Scenario ID**: LEADERBOARD-INFRA-001.1-S1

**GIVEN**
* Docker is installed on the local machine
* The repository is checked out and contains `Dockerfile`, `requirements.txt`, `src/`, and `tests/`

**WHEN**
* The developer runs `docker build -t kata-tests .` followed by `docker run --rm kata-tests`

**THEN**
* The build step exits with code 0
* The run step prints pytest output and exits with code 0
* All pytest and pytest-bdd tests are discovered under `tests/` and pass
* No Python installation is required on the host

#### SCENARIO 2: A failing test causes `docker run` to exit non-zero

**Scenario ID**: LEADERBOARD-INFRA-001.1-S2

**GIVEN**
* The image has been built with `docker build -t kata-tests .`
* At least one test in `tests/` is failing

**WHEN**
* The developer runs `docker run --rm kata-tests`

**THEN**
* pytest outputs the failure details
* The container exits with a non-zero code
* No test result is silently swallowed

#### SCENARIO 3: `requirements.txt` dependencies are installed in the image

**Scenario ID**: LEADERBOARD-INFRA-001.1-S3

**GIVEN**
* `requirements.txt` lists the packages needed by the test suite (for example `pytest>=8.0` and pytest-bdd)

**WHEN**
* The image is built

**THEN**
* All packages from `requirements.txt` are present inside the image
* `pytest --collect-only tests/` exits with code 0 (all tests discovered, no import errors)

#### SCENARIO 4: Project layout supports pytest discovery inside the container

**Scenario ID**: LEADERBOARD-INFRA-001.1-S4

**GIVEN**
* The image has been built from the existing `Dockerfile`
* `src/` is the application package root; `tests/` contains the test modules
* `ENV PYTHONPATH=/app/src` is set in the `Dockerfile`

**WHEN**
* The developer runs `docker run --rm kata-tests pytest --collect-only tests/`

**THEN**
* pytest collects all test items without import errors
* The exit code is 0
* No test item requires a path outside `src/` or `tests/`

---

### LEADERBOARD-INFRA-001.2: One-command local start of `api` and `web` services (Q4)

> **Deferred: needs application code.** No `compose.yaml` or `docker-compose.yml` exists in the repository yet; the Compose files will be built in this module. This story cannot be verified until the `api` and `web` services are implemented and a Compose file is added.

**Architecture References**:
- `07-deployment-view.md` §"Local Development"; §"Container Mapping"
- `09-architecture-decisions.md` ADR-004 ("database file lives on a Docker volume in local development"); ADR-005
- `10-quality-requirements.md` Q4

AS A developer
I WANT both the `api` and `web` Docker Compose services to start with one command on a clean machine with no database server installed
SO THAT any developer can run the full system locally immediately after checkout, satisfying Q4

#### SCENARIO 1: Both services reach healthy status with one command (Q4)

**Scenario ID**: LEADERBOARD-INFRA-001.2-S1

**GIVEN**
* Docker and Docker Compose are installed on the local machine
* The repository is checked out
* No database server is installed on the host

**WHEN**
* The developer runs `docker compose up`

**THEN**
* `docker compose ps` reports both the `api` and `web` services as healthy within 60 seconds
* A GET request to `http://localhost:8080` returns HTTP 200 (SPA served by `web`)
* A GET request to `http://localhost:8000/openapi.json` returns HTTP 200 (API served by `api`, document per `08-cross-cutting-concepts.md` §"API Contract and Versioning"; the leaderboard GET route belongs to LEADERBOARD-STORY-002)
* 0 database servers are installed or started on the host machine

---

### LEADERBOARD-INFRA-001.3: SQLite database on a Docker volume — data survives restart

> **Deferred: needs application code.** This story cannot be verified until the Repository and the `api` service are implemented.

**Architecture References**:
- `07-deployment-view.md` §"Local Development" ("SQLite is a file on a local Docker volume"); §"Production Environment" ("SQLite is a file on a named Docker volume"); §"Container Mapping" (Game Database row)
- `09-architecture-decisions.md` ADR-004 §"Decision" ("database file lives on a Docker volume in local development and production"); ADR-004 §"Consequences" ("Backups are file or volume backups")
- `08-cross-cutting-concepts.md` §"Persistence Access"

AS A developer
I WANT the SQLite database file stored on a named Docker volume that persists across container restarts
SO THAT submitted scores survive service restarts in both local development and production, as required by ADR-004

#### SCENARIO 1: Score written before restart is readable after restart

**Scenario ID**: LEADERBOARD-INFRA-001.3-S1

**GIVEN**
* The `api` service is running under `docker compose up` with the SQLite file on the named Docker volume
* A score row has been written to the database (a POST to `http://localhost:8000/scores` returned HTTP 201)

**WHEN**
* The developer runs `docker compose restart api`

**THEN**
* `docker compose ps api` reports the service healthy again
* `docker compose exec api python -c "import sqlite3, os; con = sqlite3.connect(os.environ['DB_PATH']); print(con.execute('SELECT COUNT(*) FROM scores').fetchone()[0])"` prints `1` — the row written before the restart is still present in the SQLite database (the image has no sqlite3 CLI, so the check uses the Python `sqlite3` module inside the container)
* `docker volume inspect <volume>` shows the volume still attached to the `api` service, and the SQLite file path matches the path configured via environment variable

#### SCENARIO 2: Tests use a temporary database, not the volume

**Scenario ID**: LEADERBOARD-INFRA-001.3-S2

**GIVEN**
* The pytest suite is running inside the Docker container (via `docker run --rm kata-tests`, covered by LEADERBOARD-INFRA-001.1)

**WHEN**
* The test suite starts

**THEN**
* The Repository is configured with a temporary SQLite file path (not the production volume path)
* The temporary file is removed after the test run completes
* 0 database servers are installed or started

---

### LEADERBOARD-INFRA-001.4: Configuration via environment variables — no secrets in the repository

> **Deferred: needs application code.** This story cannot be verified until the `api` service reads configuration from environment variables.

**Architecture References**:
- `08-cross-cutting-concepts.md` §"Configuration and Secrets" ("Non-secret settings such as the API URL, OIDC issuer and client ID, database path, and port come from environment variables. No secrets are stored in the repository; the detect-secrets pre-commit hook enforces this.")
- `09-architecture-decisions.md` ADR-003 §"Consequences" ("Changing provider would change token verification configuration, not the API contract")
- `02-constraints.md` §"Conventions" — pre-commit hooks mandatory

AS A developer
I WANT the Game API and API Client to read all non-secret settings (OIDC issuer, client ID, database path, port, API URL) from environment variables and for no secret values to be committed to the repository
SO THAT configuration is separated from code and the OIDC provider can be changed without altering the API contract, as required by Ch8 §"Configuration and Secrets"

#### SCENARIO 1: API starts correctly when required environment variables are set

**Scenario ID**: LEADERBOARD-INFRA-001.4-S1

**GIVEN**
* The `api` container is started under `docker compose up` with environment variables set for OIDC issuer, client ID, database path, and port (port 8000 on `http://localhost`)

**WHEN**
* The `api` service starts

**THEN**
* `docker compose ps api` reports the service healthy
* A GET request to `http://localhost:8000/openapi.json` returns HTTP 200
* No hard-coded OIDC issuer, client ID, or database path is present in the application source files

#### SCENARIO 2: detect-secrets blocks a staged secret

**Scenario ID**: LEADERBOARD-INFRA-001.4-S2

**GIVEN**
* A file containing a string that detect-secrets classifies as a secret (for example an API key pattern) is present in the working tree
* The detect-secrets pre-commit hook is installed locally

**WHEN**
* The developer runs `pre-commit run detect-secrets --all-files`

**THEN**
* The command exits with a non-zero code and names the offending file and line
* With the offending file removed, `pre-commit run detect-secrets --all-files` exits with code 0
* No secret is stored in the repository

---

### LEADERBOARD-INFRA-001.5: Request logging — one line per request, ID tokens and bodies never logged

> **Deferred: needs application code.** This story cannot be verified until the `api` service emits structured request logs.

**Architecture References**:
- `08-cross-cutting-concepts.md` §"Logging" ("The Game API logs one line per request with method, path, status code, and duration. ID tokens, secrets, and full request bodies are never logged.")
- `11-risks-and-technical-debts.md` R3 ("return a clear 401 so the client can prompt re-sign-in")

AS AN operator
I WANT the Game API to emit one structured log line per request containing method, path, status code, and duration, and to never log ID tokens, secrets, or full request bodies
SO THAT requests can be traced and diagnosed without leaking sensitive player data

#### SCENARIO 1: Successful score submission produces one log line with the correct fields

**Scenario ID**: LEADERBOARD-INFRA-001.5-S1

**GIVEN**
* The `api` service is running under `docker compose up` with logging to container stdout
* A valid score submission request is POSTed to `http://localhost:8000/scores` and returns HTTP 201

**WHEN**
* The developer reads the request log with `docker logs <api-container>`

**THEN**
* Exactly one log line is emitted for that request
* The line contains: HTTP method (`POST`), the score submission path, status code `201`, and a numeric duration in ms
* The line does not contain the ID token value
* The line does not contain the full request body

#### SCENARIO 2: Rejected submission (401) is logged without the token

**Scenario ID**: LEADERBOARD-INFRA-001.5-S2

**GIVEN**
* A submission with no ID token is POSTed to `http://localhost:8000/scores` and returns HTTP 401

**WHEN**
* The developer reads the request log with `docker logs <api-container>`

**THEN**
* Exactly one log line is emitted containing method `POST`, the submission path, status `401`, and a duration
* No token value or request body appears in the `docker logs` output

---

INFRA Events: N/A — the Leaderboard context uses synchronous REST/JSON over HTTP for all local interactions between the SPA and the Game API (`03-context-and-scope.md` §"Technical Context"; `09-architecture-decisions.md` ADR-001 §"Backend API"). No message queues or event topics are part of this architecture.

INFRA Backend tests: covered by LEADERBOARD-INFRA-001.1 — pytest and pytest-bdd run inside the Docker container (`docker run --rm kata-tests`) with a temporary SQLite database and no Game Client, satisfying `08-cross-cutting-concepts.md` §"Testing Approach" ("0 browser processes; 0 configured database servers; all scenarios pass"). The same suite must pass locally before any image build is used.

---

## BE Sub-Stories

### LEADERBOARD-BE-001.1: Score Endpoint — accept a POST with score payload and return 201

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Score Endpoint ("Receives score submissions over REST/JSON"); §"Component View - Game API"
- `03-context-and-scope.md` §"Technical Context" (Score submission row: "REST/JSON over HTTPS, write request")
- `08-cross-cutting-concepts.md` §"API Contract and Versioning"; §"Error Handling"
- `09-architecture-decisions.md` ADR-001 §"Backend API"; ADR-004
- `10-quality-requirements.md` Q3, Q7

AS A developer
I WANT the Score Endpoint to accept a POST request with a JSON body containing a score, play time, and ID token and to return HTTP 201 on success
SO THAT the API Client has a tested, stable REST/JSON contract for score submission, satisfying Q7 and requirement 4

#### SCENARIO 1: Valid payload returns 201 (Q3)

**Scenario ID**: LEADERBOARD-BE-001.1-S1

**GIVEN**
* The pytest-bdd suite runs against a temporary SQLite database (no browser, no Game Client)
* A POST request is prepared with a JSON body `{"score": 100, "play_time_seconds": 30}` and a valid Authorization header

**WHEN**
* The request is sent to the Score Endpoint

**THEN**
* The response status code is `201`
* The response body is valid JSON

#### SCENARIO 2: Missing required field returns 422

**Scenario ID**: LEADERBOARD-BE-001.1-S2

**GIVEN**
* A POST request body is missing the `play_time_seconds` field

**WHEN**
* The request is sent to the Score Endpoint

**THEN**
* The response status code is `422`
* The response body contains a `detail` array describing the missing field (FastAPI standard 422 structure)
* 0 rows are written to the database

---

### LEADERBOARD-BE-001.2: Auth Verification — verify token signature, issuer, audience, and expiry (Q5)

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Auth Verification ("Verifies the OIDC ID token before a score is accepted")
- `08-cross-cutting-concepts.md` §"Authentication and Authorization" ("The API must check the token signature, issuer, audience, and expiry"); §"Error Handling" (401 for auth failures)
- `09-architecture-decisions.md` ADR-003 §"Consequences" ("The API must check the token signature, issuer, audience, and expiry")
- `10-quality-requirements.md` Q5 ("100% of unverified submissions rejected; 0 rows written; 0 passwords stored by the system")
- `11-risks-and-technical-debts.md` R3

AS A developer
I WANT Auth Verification to reject any submission whose ID token is missing, invalid, expired, issued by the wrong issuer, or intended for the wrong audience, returning HTTP 401 and writing 0 rows
SO THAT only verified players can submit scores, satisfying Q5 and requirement 5

#### SCENARIO 1: Valid ID token is accepted (Q3, Q5)

**Scenario ID**: LEADERBOARD-BE-001.2-S1

**GIVEN**
* The pytest-bdd suite runs with a fake identity provider that issues well-formed ID tokens
* A POST request carries an Authorization header with a valid, unexpired token signed by the fake provider, with the correct issuer and audience

**WHEN**
* Auth Verification processes the token

**THEN**
* Auth Verification passes control to Score Validation
* 0 rows are written at this stage by Auth Verification itself

#### SCENARIO 2: Missing token returns 401, 0 rows written (Q5)

**Scenario ID**: LEADERBOARD-BE-001.2-S2

**GIVEN**
* A POST request has no Authorization header

**WHEN**
* The Score Endpoint receives the request

**THEN**
* The response status code is `401`
* The response body contains a `detail` field
* 0 rows are written to the database

#### SCENARIO 3: Expired token returns 401, 0 rows written (Q5)

**Scenario ID**: LEADERBOARD-BE-001.2-S3

**GIVEN**
* The Authorization header contains a token whose expiry (`exp` claim) is in the past

**WHEN**
* Auth Verification processes the token

**THEN**
* The response status code is `401`
* 0 rows are written to the database

#### SCENARIO 4: Wrong audience returns 401, 0 rows written (Q5)

**Scenario ID**: LEADERBOARD-BE-001.2-S4

**GIVEN**
* The Authorization header contains a token with an `aud` claim that does not match the configured client ID

**WHEN**
* Auth Verification processes the token

**THEN**
* The response status code is `401`
* 0 rows are written to the database

#### SCENARIO 5: Bad signature returns 401, 0 rows written (Q5)

**Scenario ID**: LEADERBOARD-BE-001.2-S5

**GIVEN**
* The Authorization header contains a token whose signature has been tampered with

**WHEN**
* Auth Verification processes the token

**THEN**
* The response status code is `401`
* 0 rows are written to the database

---

### LEADERBOARD-BE-001.3: Score Validation — plausibility checks return 422, distinguishable from malformed request (Q6)

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Score Validation ("Applies plausibility checks to submitted scores")
- `08-cross-cutting-concepts.md` §"Input and Score Validation" ("Score Validation checks that a submitted score and play time are within plausible bounds before the Repository stores anything. This is a plausibility check, not anti-cheat.")
- `08-cross-cutting-concepts.md` §"Error Handling" ("422 shows a rejected score")
- `09-architecture-decisions.md` ADR-001 §"Consequences" ("the API can only run plausibility checks (e.g. maximum possible score, play time)")
- `10-quality-requirements.md` Q6 ("100% of implausible submissions rejected; 0 rows written")
- `11-risks-and-technical-debts.md` R1

> **GAP-001 applies here.** No numeric bounds for `MAX_SCORE` or `MIN_PLAY_TIME_SECONDS` are defined in the architecture. The scenarios use these named constants. Concrete values must be decided before this sub-story can be fully implemented.

AS A developer
I WANT Score Validation to reject submissions whose score exceeds `MAX_SCORE` or whose play time is below `MIN_PLAY_TIME_SECONDS`, returning HTTP 422 with a `detail` message that is distinguishable from a malformed-request 422
SO THAT implausible scores are rejected before storage and a client can tell a validation rejection from a schema error, satisfying Q6 and requirement 6

#### SCENARIO 1: Score within bounds passes validation (Q6)

**Scenario ID**: LEADERBOARD-BE-001.3-S1

**GIVEN**
* A valid ID token is present
* The request body has `score` ≤ `MAX_SCORE` and `play_time_seconds` ≥ `MIN_PLAY_TIME_SECONDS`

**WHEN**
* Score Validation runs

**THEN**
* Validation passes and control is handed to the Repository
* 0 rows are rejected at this stage by Score Validation

#### SCENARIO 2: Score above MAX_SCORE returns 422, 0 rows written (Q6)

**Scenario ID**: LEADERBOARD-BE-001.3-S2

**GIVEN**
* A valid ID token is present
* The request body has `score` > `MAX_SCORE`

**WHEN**
* Score Validation runs

**THEN**
* The response status code is `422`
* The response body contains a `detail` field that includes the word "score" and identifies it as a plausibility rejection (not a schema error)
* 0 rows are written to the database

#### SCENARIO 3: Play time below MIN_PLAY_TIME_SECONDS returns 422, 0 rows written (Q6)

**Scenario ID**: LEADERBOARD-BE-001.3-S3

**GIVEN**
* A valid ID token is present
* The request body has `play_time_seconds` < `MIN_PLAY_TIME_SECONDS`

**WHEN**
* Score Validation runs

**THEN**
* The response status code is `422`
* The response body `detail` field identifies the rejection as a plausibility failure and references `play_time_seconds`
* 0 rows are written to the database

---

### LEADERBOARD-BE-001.4: Repository — store Google subject ID and display name only (R8)

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Repository ("Reads and writes scores in SQLite behind a simple interface"); §"Player Data Stored" ("stores only the Google subject ID and display name. Email address is not stored, and the ID token is verified and then discarded; it is never persisted.")
- `08-cross-cutting-concepts.md` §"Persistence Access"; §"Authentication and Authorization" ("Only the Google subject ID and display name are stored for each player; email is not stored and the ID token is never persisted.")
- `09-architecture-decisions.md` ADR-004 §"Decision"
- `11-risks-and-technical-debts.md` R8 ("Store only the Google subject ID and display name; never store email or the ID token")

AS A developer
I WANT the Repository to write exactly the Google subject ID, display name, score, and play time for each submission, and never write the player's email or the ID token
SO THAT player data is minimised and R8 is mitigated

#### SCENARIO 1: Repository writes the correct fields (Q3)

**Scenario ID**: LEADERBOARD-BE-001.4-S1

**GIVEN**
* The pytest suite runs with a temporary SQLite database
* A score submission has passed Auth Verification and Score Validation
* The verified token yields Google subject ID `"sub-123"` and display name `"Alice"`
* The submission has score `200` and play time `45` seconds

**WHEN**
* The Repository writes the submission

**THEN**
* Exactly one row is present in the database
* The row contains subject ID `"sub-123"`, display name `"Alice"`, score `200`, play time `45`
* The row does not contain an email field value
* The row does not contain the ID token

#### SCENARIO 2: Repository does not receive or store the ID token

**Scenario ID**: LEADERBOARD-BE-001.4-S2

**GIVEN**
* Auth Verification has verified the token and extracted subject ID and display name

**WHEN**
* The Repository write method is called

**THEN**
* The write method signature accepts subject ID, display name, score, and play time only — no token parameter
* The database schema has no column for email or ID token

---

### LEADERBOARD-BE-001.5: REST/JSON contract test — shape is verified in CI (Q7, R4)

**Architecture References**:
- `08-cross-cutting-concepts.md` §"API Contract and Versioning" ("The REST/JSON contract between the API Client and the two endpoints is explicit and covered by tests. FastAPI's generated API document is the reference for that contract.")
- `09-architecture-decisions.md` ADR-001 §"Consequences" ("The frontend and backend use two languages (TypeScript and Python), so the API contract must be kept explicit and tested.")
- `10-quality-requirements.md` Q7 ("0 undetected breaking changes; 100% of contract tests pass on the main branch")
- `11-risks-and-technical-debts.md` R4

AS A developer
I WANT a contract test that verifies the Score Endpoint request and response JSON shapes in CI, failing the pipeline if the shape changes without a version bump
SO THAT TypeScript and Python cannot silently drift apart, satisfying Q7 and mitigating R4

#### SCENARIO 1: Contract test passes when shape matches the API document (Q7)

**Scenario ID**: LEADERBOARD-BE-001.5-S1

**GIVEN**
* The GitHub Actions pipeline is running
* The Score Endpoint request schema is `{"score": integer, "play_time_seconds": number}` and the success response schema is `{"id": integer}` (or equivalent documented shape)

**WHEN**
* The contract test suite runs

**THEN**
* All contract tests pass with exit code 0
* The FastAPI-generated API document matches the tested schema

#### SCENARIO 2: A breaking shape change fails the pipeline before image publication (Q7)

**Scenario ID**: LEADERBOARD-BE-001.5-S2

**GIVEN**
* A developer renames a request field (for example `play_time_seconds` → `duration_seconds`) without updating the contract test

**WHEN**
* The pipeline runs

**THEN**
* The contract test step exits with a non-zero code
* No Docker image is published to GitHub Container Registry

---

## FE Sub-Stories

### LEADERBOARD-FE-001.1: API Client — sign in with Google and hold the ID token for the current session

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — API Client ("Submits the score with the ID token and reads the leaderboard; translates between contexts")
- `06-runtime-view.md` §"Log in with Google Sign-In" ("The API Client redirects the player to Google Sign-In using OAuth2/OIDC; after the player authenticates, the signed ID token is returned and kept by the API Client.")
- `08-cross-cutting-concepts.md` §"Authentication and Authorization" ("The API Client starts sign-in and holds the resulting ID token"); §"Configuration and Secrets" ("The SPA stores no client secret and keeps the ID token only for the current session.")
- `09-architecture-decisions.md` ADR-003

*See OQ-001: the sign-in mechanism (redirect vs. pop-up) is unresolved. The scenarios below are written neutrally.*

AS A player
I WANT to complete Google Sign-In from within the game and have the resulting ID token held by the API Client for the rest of the session
SO THAT I can submit my score without managing a password and without the token being stored beyond the current session

#### SCENARIO 1: Player completes Google Sign-In and the token is held in-session

**Scenario ID**: LEADERBOARD-FE-001.1-S1

**GIVEN**
* The player selects the sign-in option in the SPA
* The player completes Google Sign-In and returns to the SPA with a valid ID token (mechanism per OQ-001)

**WHEN**
* The API Client receives the ID token from the sign-in flow

**THEN**
* `APIClient.isSignedIn()` returns `true`
* The ID token is held in-memory for the current browser session only
* The ID token is not written to `localStorage`, `sessionStorage`, or any cookie
* The raw token value is not rendered anywhere in the UI

#### SCENARIO 2: Session ends — token is no longer available

**Scenario ID**: LEADERBOARD-FE-001.1-S2

**GIVEN**
* The player has previously signed in and the ID token is held in-memory

**WHEN**
* The browser tab is closed and a new session is opened

**THEN**
* `APIClient.isSignedIn()` returns `false`
* The player must sign in again to submit a score

---

### LEADERBOARD-FE-001.2: API Client — submit score at game over and map the response to a user message

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — API Client; §"Component View - Game API"
- `06-runtime-view.md` §"Play a game and submit the score" ("At game over, Scoring hands the final score and play time to the API Client, which posts them with the ID token.")
- `08-cross-cutting-concepts.md` §"Error Handling" ("401 prompts a new sign-in on submission, 422 shows a rejected score, and network failures offer a retry. The client never displays raw stack traces or tokens.")
- `09-architecture-decisions.md` ADR-003; ADR-001 §"Consequences"
- `10-quality-requirements.md` Q5, Q6

AS A player
I WANT the API Client to POST my final score and play time with the ID token when my game ends, and to show me a clear message for every outcome — confirmation, re-sign-in prompt, rejection reason, or retry option — without displaying raw errors or token values
SO THAT I know whether my score was accepted and what to do if it was not

#### SCENARIO 1: Successful submission — confirmation shown

**Scenario ID**: LEADERBOARD-FE-001.2-S1

**GIVEN**
* The player has a valid ID token in-session
* The game has ended and a final score and play time are available

**WHEN**
* The API Client POSTs the score payload and receives HTTP 201

**THEN**
* A confirmation message is shown to the player (for example "Score submitted!")
* No raw HTTP status code, stack trace, or token value is displayed

#### SCENARIO 2: 401 response — player is prompted to sign in again

**Scenario ID**: LEADERBOARD-FE-001.2-S2

**GIVEN**
* The API Client POSTs the score payload and receives HTTP 401

**WHEN**
* The API Client processes the response

**THEN**
* The player sees a message prompting them to sign in again (for example "Please sign in to submit your score")
* No raw 401 status code, stack trace, or token value is displayed

#### SCENARIO 3: 422 response — rejection reason is shown

**Scenario ID**: LEADERBOARD-FE-001.2-S3

**GIVEN**
* The API Client POSTs the score payload and receives HTTP 422 with a `detail` message

**WHEN**
* The API Client processes the response

**THEN**
* The player sees the rejection reason from the `detail` field (for example "Score exceeds the maximum allowed value")
* No raw 422 status code or stack trace is displayed

#### SCENARIO 4: Network failure — retry option is offered

**Scenario ID**: LEADERBOARD-FE-001.2-S4

**GIVEN**
* The API Client attempts to POST the score payload and the network request fails (no response received)

**WHEN**
* The API Client processes the failure

**THEN**
* The player sees a message offering a retry option (for example "Submission failed. Try again?")
* No raw error object or stack trace is displayed

---

## Implementation Order

```
LEADERBOARD-INFRA-001.4   (env vars and secrets — no secrets in repo)      [deferred — needs app code]
LEADERBOARD-INFRA-001.3   (SQLite volume — data store and test database)   [deferred — needs app code]
LEADERBOARD-INFRA-001.1   (kata-tests image: build, run, pytest discovery — ready now)
LEADERBOARD-INFRA-001.2   (one-command local start, Q4)                    [deferred — no Compose file yet]
LEADERBOARD-INFRA-001.5   (request logging — one line, no tokens)          [deferred — needs app code]
       ↓
LEADERBOARD-BE-001.1      (Score Endpoint — POST, 201, 422 on bad schema)
LEADERBOARD-BE-001.2      (Auth Verification — Q5: missing/expired/wrong
                           audience/bad signature all return 401, 0 rows)
LEADERBOARD-BE-001.3      (Score Validation — Q6: MAX_SCORE and
                           MIN_PLAY_TIME_SECONDS, 422 distinguishable
                           from schema error; blocked on GAP-001 resolution)
LEADERBOARD-BE-001.4      (Repository — subject ID + display name only, R8)
LEADERBOARD-BE-001.5      (Contract test — shape verified in CI, Q7)
       ↓
LEADERBOARD-FE-001.1      (API Client sign-in — token in-session only;
                           blocked on OQ-001 resolution)
LEADERBOARD-FE-001.2      (API Client submit — 201/401/422/network mapping)
       ↓
LEADERBOARD-STORY-001     (end-to-end: player plays a full game
                           [requires GAMEPLAY-STORY-005], signs in,
                           submits score, sees confirmation,
                           row in DB with subject ID + display name only)
```

---

# LEADERBOARD-STORY-002: View the leaderboard

**Priority**: Supporting

**Architecture References**:
- `01-introduction-and-goals.md` §"Key Requirements" items 3 ("Any player can view a ranked list of submitted scores without logging in"), 8
- `03-context-and-scope.md` §"Business Context" (row "Player – viewing the leaderboard"); §"Technical Context" (leaderboard read row)
- `05-building-block-view.md` §"Building Block Responsibilities" — Leaderboard Endpoint ("Returns ranked scores without requiring login"), Repository ("Reads and writes scores in SQLite behind a simple interface"), API Client ("reads the leaderboard"); §"Component View - Game API" ("The Leaderboard Endpoint reads through the same Repository and needs no ID token")
- `06-runtime-view.md` §"View the leaderboard without login"
- `08-cross-cutting-concepts.md` §"Persistence Access"; §"API Contract and Versioning"; §"Authentication and Authorization" ("The Leaderboard Endpoint needs no token")
- `09-architecture-decisions.md` ADR-004
- `10-quality-requirements.md` Q3, Q7
- `12-glossary.md` §"Domain Terms" — Leaderboard

---

## Decisions (architecture-silent values)

1. **Top N.** `GET /leaderboard` returns the top `LEADERBOARD_SIZE` = 10 entries. No pagination, no query parameters.
2. **Ordering.** Entries are ordered by `score` DESC; ties are broken by `play_time_seconds` ASC (the faster game ranks higher); any remaining tie by earlier submission (`id` ASC).
3. **Response shape.** HTTP 200 with a JSON array of at most 10 objects: `{"rank": 1..10, "display_name": string, "score": integer, "play_time_seconds": integer}`. The Google subject ID and any token are never part of the response.
4. **Empty list.** With no stored submissions the endpoint returns HTTP 200 with `[]` (not 404).

---

## Original Story

AS A player
I WANT to view the ranked leaderboard of submitted scores without logging in
SO THAT I can see how my score compares with other players at any time

### SCENARIO 1: Player views the leaderboard without login (end-to-end)

**Scenario ID**: LEADERBOARD-STORY-002-S1

**GIVEN**
* The `api` and `web` services are running under `docker compose up` on `http://localhost:8000` / `http://localhost:8080`
* The database contains 3 submitted scores: 900, 500, 1200
* The player is not signed in (no ID token anywhere in the browser)

**WHEN**
* The player opens the leaderboard view in the SPA

**THEN**
* The API Client sends a GET to `http://localhost:8000/leaderboard` with no Authorization header
* The response is HTTP 200
* The SPA shows 3 entries ranked 1200 (rank 1), 900 (rank 2), 500 (rank 3) with display name and play time

### SCENARIO 2: Empty leaderboard returns 200 with an empty list

**Scenario ID**: LEADERBOARD-STORY-002-S2

**GIVEN**
* The `api` service is running and the database contains 0 submitted scores

**WHEN**
* A GET request is sent to `http://localhost:8000/leaderboard`

**THEN**
* The response is HTTP 200 with body `[]`
* No sign-in is requested anywhere in the flow

### SCENARIO 3: Only the top 10 entries are returned

**Scenario ID**: LEADERBOARD-STORY-002-S3

**GIVEN**
* The database contains 15 submitted scores with distinct values 100 through 1500

**WHEN**
* A GET request is sent to `http://localhost:8000/leaderboard`

**THEN**
* The response body is a JSON array with exactly 10 objects
* The first entry has rank 1 and score 1500; the last has rank 10 and score 600
* The scores 100 through 500 do not appear in the response

---

## INFRA Sub-Stories

INFRA Deployment: reference — LEADERBOARD-INFRA-001.2 (`docker compose up`, `api` on `http://localhost:8000`, `web` on `http://localhost:8080`); no additional deployment work is needed for this story.

INFRA Data store: reference — LEADERBOARD-INFRA-001.3 (SQLite on a named Docker volume; the Leaderboard Endpoint reads the same stored rows written by LEADERBOARD-STORY-001).

INFRA Events: N/A — the leaderboard is a synchronous REST/JSON read; the architecture has no message queues or event topics (`03-context-and-scope.md` §"Technical Context"; `09-architecture-decisions.md` ADR-001 §"Backend API").

INFRA Monitoring: reference — LEADERBOARD-INFRA-001.5 (one log line per request, read with `docker logs <api-container>`); the GET `/leaderboard` request is logged with method `GET`, the path, status `200`, and a duration, and never contains a token (there is none on this path).

---

## BE Sub-Stories

### LEADERBOARD-BE-002.1: Leaderboard Endpoint — public GET /leaderboard returning the top 10

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Leaderboard Endpoint
- `08-cross-cutting-concepts.md` §"Authentication and Authorization" ("The Leaderboard Endpoint needs no token"); §"API Contract and Versioning"
- `10-quality-requirements.md` Q3, Q7
- Decisions rules 1, 3, 4

AS A developer
I WANT a public `GET /leaderboard` route that requires no ID token and returns the top 10 ranked entries as JSON
SO THAT any player can view rankings without login, as required by Key Requirement 3

#### SCENARIO 1: GET without any token returns 200 and ranked entries (Q3)

**Scenario ID**: LEADERBOARD-BE-002.1-S1

**GIVEN**
* The pytest-bdd suite runs against a temporary SQLite database (no browser, no Game Client)
* The database contains 3 rows: Alice 1200/40s, Bob 900/50s, Carol 500/30s

**WHEN**
* A GET request is sent to `/leaderboard` with no Authorization header

**THEN**
* The response status is `200`
* The body is a JSON array of exactly 3 objects
* The first object is `{"rank": 1, "display_name": "Alice", "score": 1200, "play_time_seconds": 40}`
* No field of any object contains a Google subject ID

#### SCENARIO 2: Empty database returns 200 with [] (Q3)

**Scenario ID**: LEADERBOARD-BE-002.1-S2

**GIVEN**
* The temporary database contains 0 rows

**WHEN**
* A GET request is sent to `/leaderboard`

**THEN**
* The response status is `200` and the body equals `[]`

#### SCENARIO 3: More than 10 rows returns exactly 10, highest first (Q3)

**Scenario ID**: LEADERBOARD-BE-002.1-S3

**GIVEN**
* The temporary database contains 15 rows with distinct scores 100 through 1500

**WHEN**
* A GET request is sent to `/leaderboard`

**THEN**
* The body is an array of exactly 10 objects
* `response[0]["rank"] == 1` and `response[0]["score"] == 1500`
* `response[9]["rank"] == 10` and `response[9]["score"] == 600`

---

### LEADERBOARD-BE-002.2: Repository — ordered top-N read with tie-break

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Repository
- `08-cross-cutting-concepts.md` §"Persistence Access"
- `09-architecture-decisions.md` ADR-004
- `10-quality-requirements.md` Q3
- Decisions rule 2

AS A developer
I WANT the Repository to expose `topScores(limit = 10)` returning rows ordered by score DESC, then play time ASC, then id ASC
SO THAT the ranking is deterministic and reproducible, even on ties

#### SCENARIO 1: Same score, different play time — faster game first (Q3)

**Scenario ID**: LEADERBOARD-BE-002.2-S1

**GIVEN**
* The temporary database contains two rows with score 900: Dan 900/40s (id 1) and Erin 900/30s (id 2)

**WHEN**
* `Repository.topScores(10)` is called

**THEN**
* Erin is returned before Dan
* Erin has the lower rank of the two

#### SCENARIO 2: Same score and play time — earlier submission first (Q3)

**Scenario ID**: LEADERBOARD-BE-002.2-S2

**GIVEN**
* The temporary database contains two rows with score 900 and play time 30s: Fay (id 3) and Gil (id 4)

**WHEN**
* `Repository.topScores(10)` is called

**THEN**
* Fay is returned before Gil (id 3 < 4)

---

### LEADERBOARD-BE-002.3: Contract test — GET /leaderboard response shape is pinned

**Architecture References**:
- `08-cross-cutting-concepts.md` §"API Contract and Versioning"
- `09-architecture-decisions.md` ADR-001 §"Consequences"
- `10-quality-requirements.md` Q7

AS A developer
I WANT a contract test that fails when the `/leaderboard` response shape changes without a version bump
SO THAT the TypeScript API Client and the FastAPI endpoint cannot drift apart, satisfying Q7

#### SCENARIO 1: Shape change fails the contract test (Q7)

**Scenario ID**: LEADERBOARD-BE-002.3-S1

**GIVEN**
* The contract test asserts the entry schema `{"rank": integer, "display_name": string, "score": integer, "play_time_seconds": integer}`
* A developer renames `play_time_seconds` to `duration_seconds` in the endpoint without a version bump

**WHEN**
* The contract test suite runs

**THEN**
* The test exits with a non-zero code, naming the mismatching field

---

## FE Sub-Stories

### LEADERBOARD-FE-002.1: API Client — fetch the leaderboard without a token

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — API Client ("reads the leaderboard")
- `06-runtime-view.md` §"View the leaderboard without login" ("No ID token is sent and no sign-in is needed")
- `08-cross-cutting-concepts.md` §"API Contract and Versioning"
- `10-quality-requirements.md` Q7

AS A player
I WANT the API Client to fetch the leaderboard over HTTP with no ID token and no sign-in prompt
SO THAT I can view rankings without authenticating

#### SCENARIO 1: Fetch succeeds with no token in the request (Q7)

**Scenario ID**: LEADERBOARD-FE-002.1-S1

**GIVEN**
* The SPA is running and the player is not signed in
* The API returns the 3-entry payload from LEADERBOARD-BE-002.1-S1

**WHEN**
* `APIClient.loadLeaderboard()` is called

**THEN**
* The outgoing GET request to `http://localhost:8000/leaderboard` contains no Authorization header
* The returned array has 3 entries with `rank`, `display_name`, `score`, `play_time_seconds`
* No sign-in flow is triggered

### LEADERBOARD-FE-002.2: Leaderboard view — render the ranked list

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — API Client, Renderer context (SPA view)
- `06-runtime-view.md` §"View the leaderboard without login" ("returns them to the API Client for display")
- `08-cross-cutting-concepts.md` §"Error Handling"

AS A player
I WANT the SPA to render the ranked entries (rank, display name, score, play time) and to show an error message when the API is unreachable
SO THAT I can read the leaderboard or understand why it is not available

#### SCENARIO 1: The list renders the ranked entries

**Scenario ID**: LEADERBOARD-FE-002.2-S1

**GIVEN**
* `APIClient.loadLeaderboard()` returned the 3-entry payload (Vitest/React test environment)

**WHEN**
* The leaderboard view renders

**THEN**
* The view shows 3 rows, one per entry
* The first row shows rank 1, the display name of the 1200-score player, score 1200, and the play time

#### SCENARIO 2: API unreachable shows an error, not a crash

**Scenario ID**: LEADERBOARD-FE-002.2-S2

**GIVEN**
* `APIClient.loadLeaderboard()` rejects with a network error (API container stopped)

**WHEN**
* The leaderboard view renders

**THEN**
* The view shows an error message mentioning the leaderboard
* No uncaught exception occurs
* No token or sign-in prompt appears

---

## Implementation Order

```
LEADERBOARD-INFRA-001.1 (kata-tests image — ready now)
       ↓
LEADERBOARD-BE-002.2    (Repository topScores — ordered read)
       ↓
LEADERBOARD-BE-002.1    (Leaderboard Endpoint — public GET /leaderboard)
       ↓
LEADERBOARD-BE-002.3    (contract test — response shape pinned)
       ↓
LEADERBOARD-FE-002.1    (API Client fetch, no token)
LEADERBOARD-FE-002.2    (leaderboard view rendering)
       ↓
LEADERBOARD-STORY-002   (end-to-end: open leaderboard in a browser at
                        http://localhost:8080, no login, ranked list shown)
```

---

---

# LEADERBOARD-STORY-003: Reject an invalid or missing ID token

**Priority**: Supporting

**Architecture References**:
- `01-introduction-and-goals.md` §"Key Requirements" item 5 ("The API verifies the ID token sent with a score submission")
- `05-building-block-view.md` §"Building Block Responsibilities" — Auth Verification, Score Endpoint, API Client
- `06-runtime-view.md` §"Play a game and submit the score" ("a missing or invalid token returns 401 and prompts re-sign-in")
- `08-cross-cutting-concepts.md` §"Authentication and Authorization"; §"Error Handling" (401 for auth failures)
- `09-architecture-decisions.md` ADR-003
- `10-quality-requirements.md` Q5
- `11-risks-and-technical-debts.md` R3 ("return a clear 401 so the client can prompt re-sign-in")

---

## Coverage note (no re-specification)

The following cases are already implemented, tested, and approved in LEADERBOARD-STORY-001 and are only referenced here, not re-specified:

- Missing Authorization header → 401, 0 rows (LEADERBOARD-BE-001.2-S2)
- Expired token → 401, 0 rows (LEADERBOARD-BE-001.2-S3)
- Wrong audience → 401, 0 rows (LEADERBOARD-BE-001.2-S4)
- Bad signature → 401, 0 rows (LEADERBOARD-BE-001.2-S5)
- One 401 log line without the token (LEADERBOARD-INFRA-001.5-S2)

New in this bundle: a malformed Authorization header, a token from the wrong issuer, and the Game Client's reaction to a 401 (re-sign-in prompt, R3) — none of these is covered by the existing scenarios.

## Decisions (architecture-silent values)

1. **Header format.** The Authorization header must be exactly `Bearer <id-token>`. Any other shape — missing `Bearer ` prefix, an empty token, a non-JWT string — is a malformed header and returns HTTP 401 with body `{"detail": "invalid authorization header"}`.
2. **Issuer.** The token's `iss` claim must equal the configured OIDC issuer (environment variable, LEADERBOARD-INFRA-001.4); any other issuer returns 401 with 0 rows written.
3. **Client reaction.** On a 401 the API Client discards the in-memory token, `isSignedIn()` returns `false`, the SPA shows a re-sign-in prompt, and the submission is NOT retried automatically — the player chooses to sign in and resubmit.

---

## Original Story

AS A player
I WANT the API to reject score submissions made with a malformed, wrongly issued, or otherwise invalid ID token, and the game to prompt me to sign in again
SO THAT only verified players enter the leaderboard and I am not stuck after a failed submission

### SCENARIO 1: Submission with an expired token is rejected and the player is prompted (end-to-end; rejection itself per LEADERBOARD-BE-001.2-S3)

**Scenario ID**: LEADERBOARD-STORY-003-S1

**GIVEN**
* The `api` service is running on `http://localhost:8000` with the fake identity provider configured
* The player's in-memory ID token has expired
* A final score and play time exist (GAMEPLAY-STORY-005 complete)

**WHEN**
* The API Client POSTs to `http://localhost:8000/scores` with the expired token

**THEN**
* The response is HTTP 401 with a `detail` field
* 0 rows are written to the database
* The API Client discards the token: `APIClient.isSignedIn()` returns `false`
* The SPA shows a re-sign-in prompt (the submission is not retried automatically)

### SCENARIO 2: Submission with a malformed Authorization header is rejected

**Scenario ID**: LEADERBOARD-STORY-003-S2

**GIVEN**
* The `api` service is running
* A POST to `http://localhost:8000/scores` carries `Authorization: Token abc123` (no `Bearer` prefix)

**WHEN**
* The Score Endpoint processes the request

**THEN**
* The response is HTTP 401 with `detail` equal to `"invalid authorization header"`
* 0 rows are written to the database
* The log line for this request (read with `docker logs <api-container>`) contains status `401` and no token value

---

## INFRA Sub-Stories

INFRA Deployment: reference — LEADERBOARD-INFRA-001.1 (kata-tests image; the new 401 cases run under the same pytest suite) and LEADERBOARD-INFRA-001.2 (compose, `api` on `http://localhost:8000`).

INFRA Data store: reference — LEADERBOARD-INFRA-001.3; every scenario in this story asserts 0 rows written, so no new storage work is needed.

INFRA Events: N/A — synchronous REST/JSON only; no message queues or event topics in this architecture (`03-context-and-scope.md` §"Technical Context").

INFRA Monitoring: reference — LEADERBOARD-INFRA-001.5; each new 401 case (malformed header, wrong issuer) produces exactly one log line with method, path, status `401`, and duration, and never a token value or request body.

---

## BE Sub-Stories

### LEADERBOARD-BE-003.1: Auth Verification — malformed header and wrong issuer

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Auth Verification
- `08-cross-cutting-concepts.md` §"Authentication and Authorization" ("The API must check the token signature, issuer, audience, and expiry"); §"Configuration and Secrets" (OIDC issuer from environment variables)
- `10-quality-requirements.md` Q5
- Decisions rules 1 and 2

AS A developer
I WANT Auth Verification to return 401 with `detail: "invalid authorization header"` for any Authorization header that is not `Bearer <id-token>`, and 401 for a token whose `iss` claim does not match the configured issuer
SO THAT every malformed or wrongly issued submission is rejected with a clear reason, satisfying Q5

#### SCENARIO 1: Non-Bearer scheme returns 401, 0 rows (Q5)

**Scenario ID**: LEADERBOARD-BE-003.1-S1

**GIVEN**
* The pytest suite runs with the fake identity provider and a temporary SQLite database
* A POST to `/scores` carries `Authorization: Token abc123`

**WHEN**
* The request is processed

**THEN**
* The response status is `401`
* The response body `detail` is exactly `"invalid authorization header"`
* 0 rows are written to the database

#### SCENARIO 2: Empty token returns 401, 0 rows (Q5)

**Scenario ID**: LEADERBOARD-BE-003.1-S2

**GIVEN**
* A POST carries `Authorization: Bearer ` (empty token)

**WHEN**
* The request is processed

**THEN**
* The response status is `401` with `detail` `"invalid authorization header"`
* 0 rows are written

#### SCENARIO 3: Wrong issuer returns 401, 0 rows (Q5)

**Scenario ID**: LEADERBOARD-BE-003.1-S3

**GIVEN**
* The configured OIDC issuer (environment variable) is `https://accounts.google.com`
* A POST carries a well-formed, unexpired token whose `iss` claim is `https://evil.example.com`

**WHEN**
* Auth Verification processes the token

**THEN**
* The response status is `401`
* 0 rows are written to the database

---

## FE Sub-Stories

### LEADERBOARD-FE-003.1: API Client — react to a 401 by dropping the token and prompting re-sign-in

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — API Client
- `06-runtime-view.md` §"Play a game and submit the score" ("a missing or invalid token returns 401 and prompts re-sign-in")
- `08-cross-cutting-concepts.md` §"Error Handling"; §"Authentication and Authorization"
- `11-risks-and-technical-debts.md` R3
- Decision rule 3

AS A player
I WANT the API Client to discard the ID token and show a re-sign-in prompt when a submission is answered with 401
SO THAT I can recover from an expired or invalid token instead of being stuck, without automatic retries

#### SCENARIO 1: 401 clears the session token and shows the prompt (R3)

**Scenario ID**: LEADERBOARD-FE-003.1-S1

**GIVEN**
* The player is signed in (`APIClient.isSignedIn()` is `true`) and a submission was made

**WHEN**
* The API answers `401` with `{"detail": "..."}`

**THEN**
* `APIClient.isSignedIn()` returns `false` immediately after
* The in-memory token is discarded (a new submission attempt requires a new sign-in)
* The SPA shows a re-sign-in prompt to the player

#### SCENARIO 2: No automatic retry after a 401 (R3)

**Scenario ID**: LEADERBOARD-FE-003.1-S2

**GIVEN**
* A submission just failed with `401`

**WHEN**
* 5 seconds pass with no player action

**THEN**
* 0 further POST requests to `http://localhost:8000/scores` have been made
* The prompt remains visible until the player chooses to sign in again

#### SCENARIO 3: A re-sign-in and resubmission succeeds after a 401 (R3)

**Scenario ID**: LEADERBOARD-FE-003.1-S3

**GIVEN**
* A submission failed with `401` and the re-sign-in prompt is showing

**WHEN**
* The player completes sign-in (fresh ID token) and confirms resubmission

**THEN**
* The API Client POSTs the same score and play time once with the fresh token
* The response is HTTP 201 and the submission is confirmed

---

## Implementation Order

```
LEADERBOARD-INFRA-001.1 (kata-tests image — ready now)
       ↓
LEADERBOARD-BE-003.1    (malformed header + wrong issuer — extends the
                        approved LEADERBOARD-BE-001.2 suite)
       ↓
LEADERBOARD-FE-003.1    (401 handling: drop token, prompt, no auto-retry)
       ↓
LEADERBOARD-STORY-003   (end-to-end: expired token rejected with 401,
                        player prompted, re-sign-in and resubmission
                        returns 201 on http://localhost:8000)
```

---

---

# LEADERBOARD-STORY-004: Reject a plausibility-failing score

**Priority**: Supporting

**Architecture References**:
- `01-introduction-and-goals.md` §"Key Requirements" items 6 ("plausibility checks (for example, maximum possible score and play time)"), 4
- `05-building-block-view.md` §"Building Block Responsibilities" — Score Validation ("Applies plausibility checks to submitted scores"), API Client
- `06-runtime-view.md` §"Play a game and submit the score" ("A failed check rejects the submission and shows the reason to the player")
- `08-cross-cutting-concepts.md` §"Input and Score Validation" ("a plausibility check, not anti-cheat"); §"Error Handling"
- `09-architecture-decisions.md` ADR-001 §"Consequences" ("the API can only run plausibility checks (e.g. maximum possible score, play time)")
- `10-quality-requirements.md` Q6
- `11-risks-and-technical-debts.md` R1
- Decisions from GAMEPLAY-STORY-004 (point values) and GAMEPLAY-STORY-001/002 (maze layout)

---

## Coverage note (no re-specification)

`src/pacman/score_validation.py` already implements and its tests already cover LEADERBOARD-BE-001.3 S1–S3: a score above the maximum returns 422 and a play time below the minimum returns 422, both distinguishable from a malformed-request 422. Those cases are referenced, not re-specified. New in this bundle: the real `MAX_SCORE` replacing the `100_000` GAP-001 placeholder, the acceptance/rejection boundaries, the negative-score rule, and the Game Client's reaction to a 422.

## Decisions (architecture-silent values; these close GAP-001)

1. **Maze counts.** The fixed layout holds `PELLET_COUNT` = 240 standard pellets and `POWER_PELLET_COUNT` = 4 power pellets (the layout from GAMEPLAY-FE-001.2/002.2 does not fix numbers; these are the decided values).
2. **MAX_SCORE.** `MAX_SCORE = PELLET_COUNT*10 + POWER_PELLET_COUNT*50 + POWER_PELLET_COUNT*4*200 = 240*10 + 4*50 + 4*4*200 = 2400 + 200 + 3200 = 5800`. A ghost can only be eaten during a power-pellet window, so 4 windows × 4 ghosts × 200 points is the ceiling.
3. **Score bounds.** A plausible score is `0 ≤ score ≤ 5800`. Negative scores are rejected as plausibility failures (422, `detail` referencing `score`), not schema errors.
4. **Play time bounds.** `MIN_PLAY_TIME_SECONDS` = 30 (existing implementation): `play_time_seconds ≥ 30` passes; 29 fails. No upper bound on play time (a slow, careful game is plausible).
5. **Shared constants.** `MAX_SCORE` and `MIN_PLAY_TIME_SECONDS` move from `src/pacman/score_validation.py` (where they are today as the `100_000` GAP-001 placeholder) into a shared module `src/pacman/constants.py` (`MAX_SCORE = 5800`, `MIN_PLAY_TIME_SECONDS = 30`, plus `PELLET_COUNT = 240`, `POWER_PELLET_COUNT = 4` documenting the derivation). The client side carries the same numbers in `web/src/constants.ts` (`PELLET_POINTS = 10`, `POWER_PELLET_POINTS = 50`, `GHOST_EAT_POINTS = 200`, `PELLET_COUNT = 240`, `POWER_PELLET_COUNT = 4`, `MAX_SCORE = 5800`). The pytest suite pins the API-side values; changing either side requires updating both, per the Q7 contract habit. Note: the current `validate_score` has no `score < 0` branch — that check is added by BE-004.1-S3.
6. **Client reaction.** On a 422 the API Client shows the rejection reason from `detail` and does not retry; the player may start a new game (a resubmission of the same score would fail identically, so no retry path exists).

---

## Original Story

AS A player
I WANT the API to reject scores that are impossible for one game, with the reason shown to me
SO THAT the leaderboard contains only plausible results and I understand why a submission was refused

### SCENARIO 1: Score above the maximum is rejected and the reason is shown (end-to-end)

**Scenario ID**: LEADERBOARD-STORY-004-S1

**GIVEN**
* The `api` service is running on `http://localhost:8000`
* The player is signed in with a valid ID token
* The submission payload has `score = 6000` and `play_time_seconds = 120`

**WHEN**
* The API Client POSTs to `http://localhost:8000/scores`

**THEN**
* The response is HTTP 422 with a `detail` field that references `score` as a plausibility rejection
* 0 rows are written to the database
* The SPA shows the rejection message to the player
* 0 automatic retry POSTs follow

### SCENARIO 2: A maximum game is accepted

**Scenario ID**: LEADERBOARD-STORY-004-S2

**GIVEN**
* The player is signed in with a valid ID token
* The submission payload has `score = 5800` (every pellet, every power pellet, all 16 ghost eats) and `play_time_seconds = 600`

**WHEN**
* The API Client POSTs to `http://localhost:8000/scores`

**THEN**
* The response is HTTP 201 and exactly one row is written
* The row contains score `5800`

---

## INFRA Sub-Stories

INFRA Deployment: reference — LEADERBOARD-INFRA-001.1 (kata-tests image; the boundary tests run under the same pytest suite) and LEADERBOARD-INFRA-001.2 (compose, `api` on `http://localhost:8000`).

INFRA Data store: reference — LEADERBOARD-INFRA-001.3; rejected scenarios assert 0 rows written, the accepted boundary writes one row on the existing SQLite volume.

INFRA Events: N/A — synchronous REST/JSON only; no message queues or event topics (`03-context-and-scope.md` §"Technical Context").

INFRA Monitoring: reference — LEADERBOARD-INFRA-001.5; each 422 produces exactly one log line (method, path, status `422`, duration) with no request body, so the rejected score value is never logged.

---

## BE Sub-Stories

### LEADERBOARD-BE-004.1: Replace the MAX_SCORE placeholder and pin the boundaries

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — Score Validation
- `08-cross-cutting-concepts.md` §"Input and Score Validation"; §"Error Handling"
- `09-architecture-decisions.md` ADR-001 §"Consequences"
- `10-quality-requirements.md` Q6
- `11-risks-and-technical-debts.md` R1
- Decisions rules 2, 3, 4, 5

AS A developer
I WANT `src/pacman/constants.py` to define `MAX_SCORE = 5800` (replacing the `100_000` placeholder) and `MIN_PLAY_TIME_SECONDS = 30`, and the validation boundaries tested: 5800 accepted, 5801 rejected, negative rejected, play time 30 accepted, 29 rejected
SO THAT the plausibility window matches what one game can actually produce, satisfying Q6 and closing GAP-001

#### SCENARIO 1: Score exactly MAX_SCORE passes (Q6)

**Scenario ID**: LEADERBOARD-BE-004.1-S1

**GIVEN**
* The pytest suite runs against a temporary SQLite database
* A valid ID token is present and the payload is `{"score": 5800, "play_time_seconds": 600}`

**WHEN**
* Score Validation runs

**THEN**
* Validation passes and the Repository stores the row
* The stored row has score `5800`

#### SCENARIO 2: Score MAX_SCORE + 1 is rejected (Q6)

**Scenario ID**: LEADERBOARD-BE-004.1-S2

**GIVEN**
* The payload is `{"score": 5801, "play_time_seconds": 600}` with a valid token

**WHEN**
* Score Validation runs

**THEN**
* The response status is `422` and `detail` references `score` as a plausibility rejection
* 0 rows are written

#### SCENARIO 3: Negative score is rejected (Q6)

**Scenario ID**: LEADERBOARD-BE-004.1-S3

**GIVEN**
* The payload is `{"score": -10, "play_time_seconds": 60}` with a valid token

**WHEN**
* Score Validation runs

**THEN**
* The response status is `422` and `detail` references `score` (bounds `0..5800`)
* 0 rows are written

#### SCENARIO 4: Play time exactly 30 passes, 29 fails (Q6)

**Scenario ID**: LEADERBOARD-BE-004.1-S4

**GIVEN**
* Two payloads with valid tokens: `{"score": 500, "play_time_seconds": 30}` and `{"score": 500, "play_time_seconds": 29}`

**WHEN**
* Each is submitted

**THEN**
* The 30-second payload is accepted (HTTP 201, one row)
* The 29-second payload is rejected (HTTP 422, `detail` referencing `play_time_seconds`, 0 rows)

#### SCENARIO 5: The constants are pinned by the test suite (Q6)

**Scenario ID**: LEADERBOARD-BE-004.1-S5

**GIVEN**
* `src/pacman/constants.py` contains `MAX_SCORE` and `MIN_PLAY_TIME_SECONDS`

**WHEN**
* The pytest suite runs

**THEN**
* A test asserts `MAX_SCORE == 5800` and `MIN_PLAY_TIME_SECONDS == 30`, failing the suite if either value drifts
* The client-side `web/src/constants.ts` documents the same values in a comment block referencing this story

---

## FE Sub-Stories

### LEADERBOARD-FE-004.1: API Client — show the 422 rejection, never retry

**Architecture References**:
- `05-building-block-view.md` §"Building Block Responsibilities" — API Client
- `06-runtime-view.md` §"Play a game and submit the score" ("A failed check rejects the submission and shows the reason to the player")
- `08-cross-cutting-concepts.md` §"Error Handling"
- `10-quality-requirements.md` Q6
- Decision rule 6

AS A player
I WANT the API Client to display the rejection reason from the 422 `detail` field and to stop submitting
SO THAT I understand the refusal and the API is not spammed with a score that can never pass

#### SCENARIO 1: 422 shows the reason to the player (Q6)

**Scenario ID**: LEADERBOARD-FE-004.1-S1

**GIVEN**
* A submission with `score = 6000` was sent and the API answered `422` with `{"detail": "score is not plausible (max 5800)"}`

**WHEN**
* The API Client processes the response

**THEN**
* The SPA shows a rejection message containing the word "score" and the bound `5800`
* No uncaught exception occurs

#### SCENARIO 2: No automatic retry after a 422 (Q6)

**Scenario ID**: LEADERBOARD-FE-004.1-S2

**GIVEN**
* A submission just failed with `422`

**WHEN**
* 5 seconds pass with no player action

**THEN**
* 0 further POST requests to `http://localhost:8000/scores` have been made
* The rejection message remains visible

---

## Implementation Order

```
LEADERBOARD-INFRA-001.1 (kata-tests image — ready now)
       ↓
LEADERBOARD-BE-004.1    (real MAX_SCORE = 5800 + boundary tests —
                        extends the approved LEADERBOARD-BE-001.3 suite)
       ↓
LEADERBOARD-FE-004.1    (422 handling: show reason, no retry)
       ↓
LEADERBOARD-STORY-004   (end-to-end: implausible score rejected with the
                        reason shown; a 5800 maximum game accepted on
                        http://localhost:8000)
```

---
