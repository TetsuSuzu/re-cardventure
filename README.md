# Re:Cardventure

Submission for [Kiroween 2026](https://kiroween.devpost.com/).

## Overview

A browser game that fuses a text adventure with a trading card game, using generative AI. You start with a partner (an AI-generated lifeform), and raise it as you adventure together. Each chapter has four scenes; your choices grow the partner's stats and can change its element. After the second scene you battle a CPU opponent, and when you reach town your partner evolves. Up to three partners can join your party, and each partner becomes a card that exists only once in the world.

## Category

Resurrection (reviving the classic text-adventure genre, such as *Kamaitachi no Yoru*)

## Demo

- Live app: https://main.d34mg3yliypua2.amplifyapp.com/

- Demo video (under 3 minutes, YouTube): <https://youtu.be/rUKTwiFUo24>

- No account or password is needed. Open the URL and play right away.

---

> **"Your adventure creates a card that exists only once in the world."**

A web game that fuses a text adventure with a trading card game, using generative AI.

---

## Game flow

You start with a partner (an AI lifeform) and raise it as you adventure together. The adventure is based in a "town" and repeats chapter by chapter.

1. **Encounter** — Meet your first partner (its rarity is drawn from R / SR / SSR) and set out on the adventure right away
2. **Adventure** — One chapter = 4 scenes. Your choices raise the partner's stats
3. **Battle on the road** — After the 2nd scene, you battle a CPU opponent (the adventure continues even if you lose)
4. **Arrive in town** — The partner you sent into battle evolves (Hatchling → Juvenile → Adult → Perfect → Ultimate). The chapter score is shown
5. **Town** — Pick the next destination and go on to the next chapter. Progress is saved automatically in the browser

When a save exists, the title screen shows "Continue", which resumes from the town. Choosing "New Game" at that point erases the save after a confirmation and starts over. When there is no save, the only button is "Start Adventure". All UI text is in English.

- The party holds up to 3 partners. In town you can meet a new companion (once per chapter). When the party is full, you choose a partner to release
- For the battle on the road, if the party has 2 or more partners, you see the opponent's card (Opponent) and then choose which partner to send out
- Rarity (R / SR / SSR) is decided at the encounter and never changes. What rises through evolution is the growth stage
- The further you progress through the chapters, the stronger the CPU gets
- Elements have advantages: water beats fire, fire beats wind, wind beats earth, earth beats water, and light and dark beat each other. A strong attack deals ×1.3 damage and a weak one ×0.8, and the battle log says "It's super effective!" or "It's not very effective...". The party select screen shows Strong, Weak, or Clash (light against dark) for each partner. In chapter 1, you never meet an opponent that is strong against your partner
- Save data is stored in the browser's `localStorage` (it is not carried over to other devices or browsers)
- In API mode, illustrations for the adventure scenes and card images are also generated. If an image cannot be created, the game continues without it and the card shows an element icon
- There is no sign-in. The title screen appears as soon as the site opens
- In API mode, if `/api/health` does not respond, a maintenance screen (with a Retry button) is shown

---

## Tech stack

| Area | Technology |
|------|------------|
| Frontend | React 18 + Vite |
| Styling | Plain CSS (`.css` files imported) + CSS variables |
| State management | useReducer + useContext |
| Backend | Node.js + Express |
| AI (text) | Amazon Bedrock / Claude Haiku 4.5 (changeable with `BEDROCK_TEXT_MODEL`) |
| AI (image) | Amazon Bedrock / Stable Image Core (us-west-2) |
| Tests | Vitest + fast-check |

---

## Setup

### Frontend

```bash
npm install
npm run dev
```

It starts at `http://localhost:5173`. Requests to `/api` are forwarded to `http://localhost:3001` by the proxy in `vite.config.js`.

### Backend (when using the Bedrock API)

```bash
cd server
npm install
# Create server/.env and set the AWS credentials
cp .env.example .env
node index.js
```

You can also start it with `npm run server` from the root. To run against the API, set `VITE_USE_MOCK=false` in the root `.env`.

### Run in mock mode (no API key needed)

It works with the frontend only. When `VITE_USE_MOCK` is anything other than `false` (including unset), the game runs in mock mode and needs neither the server nor AWS. If the API fails, the game also continues with mock data.

### Tests and build

```bash
npm test          # Vitest (runs the tests under src/ and server/ together)
npm run build     # Output to dist/
```

### Win rate simulation

```bash
node scripts/simulate-win-rate.mjs
```

It plays whole adventures with the game's own reducer and battle engine (no server and no AWS account needed) and prints the win rate of every chapter for two kinds of player: one who chooses the partner by the element relation to the opponent, and one who chooses at random. It also prints the win rate by skill, by opponent, by rarity, and by element relation.

- `RUNS`: the number of adventures for each kind of player (default 20000).
- `SEED`: the seed of the random numbers (default 1). The same `RUNS` and `SEED` always give the same output.
- In PowerShell, set them first: `$env:RUNS = 50000; $env:SEED = 7; node scripts/simulate-win-rate.mjs`.

---

## Environment variables

### Frontend (`.env`)

```
VITE_USE_MOCK=true          # Anything other than false uses mock data (mock when unset, too)
VITE_API_BASE_URL=http://localhost:3001   # Relative path when unset (via the Vite proxy in development)
```

Variables that start with `VITE_` are included in the build output, so do not put secrets in them.

### Backend (`server/.env`)

```
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
AWS_REGION=ap-northeast-1
BEDROCK_TEXT_MODEL=jp.anthropic.claude-haiku-4-5-20251001-v1:0
BEDROCK_IMAGE_MODEL=stability.stable-image-core-v1:1
BEDROCK_IMAGE_REGION=us-west-2
PORT=3001
```

- `AWS_REGION` is for text generation, and `BEDROCK_IMAGE_REGION` is for image generation.
- `FRONTEND_ORIGINS` (comma-separated) lists the frontend origins that CORS allows. It is not in `.env.example`. `http://localhost:5173` and `http://127.0.0.1:5173` are allowed even when it is not set.
- The text generation client reads `AWS_REGION` when `server/bedrock.js` is loaded. That happens before `server/.env` is loaded, so `AWS_REGION` in `server/.env` is not applied. To use a region other than the default `ap-northeast-1`, pass it as an OS environment variable (this explanation comes from reading the code and has not been verified on a real machine).

---

## AWS deployment architecture

The app runs on AWS without always-on resources. The SAM template `infra/template.yaml` creates everything, and `infra/deploy.sh` deploys it. See [docs/deploy.md](./docs/deploy.md) for the steps.

1. The browser loads the React screens from AWS Amplify Hosting (uploaded as a zip by `infra/deploy.sh`, no Git connection).
2. The screens call `/api/*` on the same Amplify site. A rewrite rule of the Amplify app forwards these requests to an API Gateway HTTP API.
3. API Gateway invokes a Lambda function that runs the Express app of `server/` (`server/lambda.js` wraps it with `serverless-http`).
4. The Express app calls Amazon Bedrock and returns the result.

### Architecture overview

```mermaid
flowchart LR
    user["Browser"]

    subgraph AWS["AWS (ap-northeast-1)"]
        amp["AWS Amplify Hosting<br/>React / Vite static files<br/>rewrite /api/* to API Gateway"]
        api["API Gateway HTTP API<br/>throttling"]
        fn["AWS Lambda<br/>Express app (serverless-http)"]
        logs[("CloudWatch Logs")]
        bedrock["Amazon Bedrock<br/>Claude Haiku 4.5 (inference profile jp.)"]
    end

    bedrockImg["Amazon Bedrock (us-west-2)<br/>Stable Image Core"]

    user -- "1. Screens and /api/* (same origin)" --> amp
    amp -- "2. /api/* rewrite" --> api
    api -- "3. Invoke" --> fn
    fn -- "Logs" --> logs
    fn -- "4. InvokeModel (text)" --> bedrock
    fn -- "InvokeModel (image)" --> bedrockImg
```

| Component | Role | Notes |
|-----------|------|-------|
| AWS Amplify Hosting | Serves the React screens, and forwards `/api/*` to API Gateway | Manual deployment of a zip of `dist/`. The front end is built in API mode with `VITE_API_BASE_URL` empty (same origin). Public, with no authentication |
| API Gateway HTTP API | HTTPS entry point of the API | No authentication. Protected by throttling (`ThrottleRate` / `ThrottleBurst`, default 5 requests per second, burst 10) |
| AWS Lambda | Runs the Express API (Node.js 22, 512 MB, 30-second timeout) | `lambda.handler`. The package is built by `infra/build.sh` into `build/server`. Reserved concurrency can be set with `ReservedConcurrency` to cap parallel Bedrock calls |
| CloudWatch Logs | Logs of the Lambda function | Created by Lambda |
| Amazon Bedrock | Text generation (Claude Haiku 4.5) and image generation (Stable Image Core, us-west-2) | The Lambda execution role allows `bedrock:InvokeModel`; no access keys are used |

**Image generation**: Stable Image Core (`stability.stable-image-core-v1:1`) is called in us-west-2. This model is not available in the Tokyo region, so only image generation uses a different region, set with `BEDROCK_IMAGE_REGION`. This model is LEGACY and is available until 2027-05-09. On failure, the game continues without an image (the card shows an element icon).

**Public access**: the site has no authentication, so anyone with the URL can play. The Bedrock cost is limited by API Gateway throttling and, optionally, the reserved concurrency of the Lambda function. See [docs/deploy.md](./docs/deploy.md).

**Maintenance screen**: when the front end cannot reach `/api/health`, it shows the maintenance screen with a Retry button.

The `/api` proxy in `vite.config.js` is for local development and is not used on AWS. CORS (`http://localhost:5173`, `http://127.0.0.1:5173`, and `FRONTEND_ORIGINS`) matters only when the front end and the API are on different origins, as in local development; on Amplify the API is on the same origin.

### Handling credentials

- On AWS, Bedrock is called with the Lambda execution role; do not embed long-term access keys in the app.
- Pass account IDs, role ARNs, URLs, and passwords to `infra/deploy.sh` as environment variables, and do not write them into files of this repository.
- If you use an API key issued by a service other than Bedrock, use it only from the Express API and manage it with AWS Secrets Manager or similar.
- Do not include API keys or AWS credentials in React code, in environment variables delivered to the browser (variables that start with `VITE_`), or in the Git repository.
- The API Gateway URL has no authentication; it is protected only by throttling. Do not share it, and keep an eye on the Bedrock cost.

Before using an AWS account, check with your AWS administrator about permission to use Bedrock, the available models and regions, whether IAM roles can be configured, and the budget limit.

---

## How Kiro was used

### Specs

[`.kiro/specs/`](./.kiro/specs/) holds a spec (requirements, design, tasks) for each feature.

| Spec | Content | How it was made |
|------|---------|-----------------|
| [`english-localization`](./.kiro/specs/english-localization/) | Converts every on-screen string, AI-generated text, mock data, and page metadata to English, and replaces Japanese domain values with English internal identifiers plus a display-name table | Spec-driven: the spec was written first, then implemented task by task |
| [`battle-balance-and-elements`](./.kiro/specs/battle-balance-and-elements/) | Adds element advantages, makes the barrier, speed boost, and bond surge skills work as described, and tunes the CPU strength and rarity multipliers to a target win rate in every chapter | Spec-driven: requirements, design, and tasks were written first, then implemented. [`balance-results.md`](./.kiro/specs/battle-balance-and-elements/balance-results.md) records the win rates measured with `node scripts/simulate-win-rate.mjs` before and after the tuning |
| [`adventure-illustration-and-partner-panel`](./.kiro/specs/adventure-illustration-and-partner-panel/) | Requests each scene illustration as soon as the scene text arrives so it appears in the right scene, and shows the next battle partner's card and the rest of the party in the side panel | Implemented first through chat with Kiro (vibe coding); the spec was written afterwards from the commit history and the code |
| [`image-generation-stable-core`](./.kiro/specs/image-generation-stable-core/) | Switches image generation from Titan Image Generator v2, which was not available in Tokyo, to Stable Image Core in `us-west-2`, returning JPEG images | Implemented first through chat with Kiro (vibe coding); the spec was written afterwards from the commit history and the code |
| [`party-select-opponent-preview`](./.kiro/specs/party-select-opponent-preview/) | Draws the road battle opponent when the party select screen opens and shows it, so the player fights exactly the opponent that was shown | Implemented first through chat with Kiro (vibe coding); the spec was written afterwards from the commit history and the code |

Each spec written afterwards says so in the "How this document was written" note of its `requirements.md`.

### Steering

[`.kiro/steering/`](./.kiro/steering/) gives Kiro the premises of the project in every session. The files are updated whenever the code changes, and the code is the source of truth when they differ.

| Steering | Content |
|----------|---------|
| [`product.md`](./.kiro/steering/product.md) | Game flow and scenes, partners (stats, choice effects, traits, elements, cards), battle rules, town and score, save, access, maintenance, and AI generation |
| [`tech.md`](./.kiro/steering/tech.md) | Frontend and backend stacks, Bedrock models and regions, API routes, the SAM infrastructure, commands, Kiro hooks, and environment variables |
| [`structure.md`](./.kiro/steering/structure.md) | Folder structure, tests, division of responsibilities, naming conventions, code style, and checkpoints when making changes |

### Hooks

[`.kiro/hooks/`](./.kiro/hooks/) runs checks automatically.

| Hook | Trigger | Content |
|------|---------|---------|
| Run tests after the agent finishes | `Stop` | Runs `npm test` (`vitest run`), which ends by itself |
| Check the build after the agent finishes | `Stop` | Runs `npm run build` to catch syntax errors in `.jsx` files that the tests never import. Added because tests alone missed a build error during the English localization |
| Keep .kiro out of .gitignore | `PostFileSave` on `.gitignore` | Runs `node .kiro/hooks/check-gitignore.mjs`, which reports any line that lists `.kiro`. The Kiroween rules say that listing `/.kiro` or its subfolders in `.gitignore` can disqualify a submission |

---
## Documentation

- [Basic design](./docs/basic-design.md)
- [Detailed design](./docs/detailed-design.md)
- [`.kiro/steering/`](./.kiro/steering/): Product overview, tech stack, and folder structure. Kept in line with the current code
- [`.kiro/specs/`](./.kiro/specs/): Requirements, design, and tasks for each feature
- [Deploying to AWS (SAM)](./docs/deploy.md): Amplify + API Gateway + Lambda + Bedrock with `infra/template.yaml` and `infra/deploy.sh`

The basic design and detailed design documents still contain old descriptions that differ from the implementation. When they differ, treat the code (`src/systems/` and `server/`) and `.kiro/steering/` as the source of truth.

---

## Development phases

- [x] Phase 1: Write the basic design and detailed design documents
- [x] Phase 2: Implement the MVP with mock data
- [x] Phase 3: Bedrock API integration (text generation)
- [x] Phase 4: Bedrock API integration (image generation)
- [ ] Phase 5: UI/UX improvements and balance tuning
