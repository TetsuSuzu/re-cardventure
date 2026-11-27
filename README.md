# Re:Cardventure

Submission for [Kiroween 2026](https://kiroween.devpost.com/).

## Overview

A browser game that fuses a text adventure with a trading card game, using generative AI. You start with a partner (an AI-generated lifeform), and raise it as you adventure together. Each chapter has four scenes; your choices grow the partner's stats and can change its element. After the second scene you battle a CPU opponent, and when you reach town your partner evolves. Up to three partners can join your party, and each partner becomes a card that exists only once in the world.

## Category

Resurrection (reviving the classic text-adventure genre, such as *Kamaitachi no Yoru*)

## Demo

- Live app: https://main.d34mg3yliypua2.amplifyapp.com/

- Demo video (under 3 minutes, YouTube): [link to be added]

- Test account: a login password is required. It is given in the submission form, not in this README.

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
- If `VITE_LOGIN_PASSWORD` is set, a password (passphrase) entry screen appears first. The check is done in the browser, so it is only a simple gate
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
VITE_LOGIN_PASSWORD=your_password_here    # No login screen when unset
```

Variables that start with `VITE_` are included in the build output, so `VITE_LOGIN_PASSWORD` is not confidential.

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

In production, the frontend and backend are deployed to AWS separately.

1. The browser fetches the React screens from AWS Amplify Hosting.
2. API requests from the screens go through CloudFront (HTTPS) and an Application Load Balancer, and reach the Express API on ECS Fargate.
3. The Express API calls Amazon Bedrock and returns the result to the browser.

### Architecture overview

```mermaid
flowchart LR
    user["Browser"]
    gh["GitHub<br/>TetsuSuzu/re-cardventure"]

    subgraph FE["Frontend delivery"]
        amp["AWS Amplify Hosting<br/>React / Vite static files"]
    end

    subgraph API["API (ap-northeast-1)"]
        cf["Amazon CloudFront<br/>HTTPS termination, no caching"]
        alb["Application Load Balancer<br/>HTTP 80 (allowed only from CloudFront)"]
        subgraph ECS["ECS Fargate cluster"]
            task["Express API task<br/>Port 3001 / non-root"]
        end
        ecr[("Amazon ECR<br/>re-cardventure-api")]
        logs[("CloudWatch Logs<br/>/ecs/re-cardventure-api")]
    end

    bedrock["Amazon Bedrock<br/>Claude Haiku 4.5 (inference profile jp.)"]
    bedrockImg["Amazon Bedrock (us-west-2)<br/>Stable Image Core"]

    gh -- "Automatic build on push" --> amp
    user -- "1. Fetch the screens" --> amp
    user -- "2. Call the API (HTTPS)" --> cf
    cf -- "3. Origin" --> alb
    alb -- "4. Health checks and forwarding via /api/health" --> task
    ecr -. "Pull the image (execution role)" .-> task
    task -- "Write logs (execution role)" --> logs
    task -- "InvokeModel (task role)" --> bedrock
    task -- "InvokeModel (image generation)" --> bedrockImg
```

| Component | Role | Notes |
|-----------|------|-------|
| GitHub | Source repository | Pushing to `master` makes Amplify rebuild and publish |
| AWS Amplify Hosting | Serves the React screens | Set the CloudFront URL as the production `VITE_API_BASE_URL` |
| Amazon CloudFront | HTTPS entry point for the API | Provides HTTPS without a custom domain. Caching is disabled and POST requests are forwarded as-is |
| Application Load Balancer | Load balancing and health checks | The target group health check is `/api/health` |
| ECS Fargate | Runs the Express API | No server management. The task accepts only port 3001 from the ALB |
| Amazon ECR | Stores the container images | Tags are immutable (IMMUTABLE), and images are scanned on push |
| CloudWatch Logs | Stores application and execution logs | 30-day retention |
| Amazon Bedrock | Text generation (Claude Haiku 4.5) and image generation (Stable Image Core, us-west-2) | Authentication uses the task role, and no access keys are used |

**Request flow**: The browser loads the screens from Amplify and sends API requests to CloudFront. CloudFront reaches the Fargate task through the ALB, and the task calls Bedrock and returns the result to the browser.

**IAM roles are split in two.** `re-cardventure-ecs-execution` (the execution role) is used only to pull from ECR and write to CloudWatch Logs. `re-cardventure-ecs-task` (the task role) allows only the Bedrock `InvokeModel` that the application calls.

**Network**: For verification, the task is placed in a public subnet and given a public IP. Inbound traffic is restricted to port 3001 from the ALB's security group only, so the task cannot be accessed directly. For production operation, consider moving to a NAT Gateway and private subnets (a NAT Gateway incurs charges).

**Image generation**: Stable Image Core (`stability.stable-image-core-v1:1`) is called in us-west-2. This model is not available in the Tokyo region, so only image generation uses a different region, set with the environment variable `BEDROCK_IMAGE_REGION`. This model is LEGACY and is available until 2027-05-09. The ECS task role needs `bedrock:InvokeModel` on the target model in us-west-2. On failure, the game continues without an image (the card shows an element icon).

- **Frontend:** The static files built with Vite (`dist`) are served by Amplify Hosting.
- **Backend:** The Express API in `server/` is containerized and runs on ECS Fargate. The API is exposed over HTTPS through the Application Load Balancer.
- **Generative AI:** The Express API calls Amazon Bedrock. On AWS, an IAM role is assigned to the ECS task and grants the permission to call Bedrock.

The URL of the API that the browser calls is specified with the environment variable `VITE_API_BASE_URL` (also set it in the Amplify environment variables). When it is not set, the API is called with a relative path. The `/api` proxy in `vite.config.js` is for local development and is not used in production.

CORS allows only `http://localhost:5173`, `http://127.0.0.1:5173`, and the origins listed in the environment variable `FRONTEND_ORIGINS` (comma-separated). In production, set the Amplify URL in `FRONTEND_ORIGINS` of the ECS task.

### Operating schedule

To keep API costs down, ECS runs only on weekdays from 9:00 to 21:00 (JST). It is defined in `infra/schedule.yaml` (CloudFormation).

- Every day at 21:00, EventBridge Scheduler sets the ECS service's `DesiredCount` to 0.
- Every day at 9:00, a Lambda function sets `DesiredCount` to 1, except on weekends and holidays (determined with the Cabinet Office holiday CSV). If fetching the holidays fails, starting up takes priority.
- The ALB, CloudFront, and Amplify are not stopped. While the API is stopped, the frontend fails the `/api/health` check and shows the maintenance screen.
- The parameters `ClusterName` (default `re-cardventure`) and `ServiceName` (default `re-cardventure-api`) specify the target service.

### Handling credentials

- For AWS authentication to Bedrock, do not embed long-term access keys in the app; use the ECS task's IAM role.
- If you use an API key issued by a service other than Bedrock, use it only from the Express API and manage it with AWS Secrets Manager or similar.
- Do not include API keys or AWS credentials in React code, in environment variables delivered to the browser (variables that start with `VITE_`), or in the Git repository.
- Before going public, also consider API authentication, limits on call counts and usage, and Bedrock budget management.

Before using an AWS account, check with your AWS administrator about permission to use Bedrock, the available models and regions, whether IAM roles can be configured, and the budget limit.

---

## Documentation

- [Basic design](./docs/basic-design.md)
- [Detailed design](./docs/detailed-design.md)
- [`.kiro/steering/`](./.kiro/steering/): Product overview, tech stack, and folder structure. Kept in line with the current code
- [`.kiro/specs/`](./.kiro/specs/): Requirements, design, and tasks for each feature
- [`infra/schedule.yaml`](./infra/schedule.yaml): The ECS operating schedule

The basic design and detailed design documents still contain old descriptions that differ from the implementation. When they differ, treat the code (`src/systems/` and `server/`) and `.kiro/steering/` as the source of truth.

---

## Development phases

- [x] Phase 1: Write the basic design and detailed design documents
- [x] Phase 2: Implement the MVP with mock data
- [x] Phase 3: Bedrock API integration (text generation)
- [x] Phase 4: Bedrock API integration (image generation)
- [ ] Phase 5: UI/UX improvements and balance tuning
