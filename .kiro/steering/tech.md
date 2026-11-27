# Tech stack

## Frontend (repository root)
- React 18 (`react` / `react-dom` `^18.3.1`) + Vite 5 (`vite` `^5.4.10`, `@vitejs/plugin-react` `^4.3.1`). JavaScript (`.jsx` / `.js`) only; TypeScript is not used.
- ESM (`"type": "module"`).
- State management is `useReducer` + `createContext` (`gameReducer` in `src/systems/gameState.js`, `GameContext` / `useGame` in `App.jsx`). No external state management library is used.
- Styles are plain `.css` files imported for their side effects. This is not CSS Modules (the descriptions in README/docs are old).
- There is no linter or formatter configuration.
- Tests use Vitest (`^3.2.7`) + fast-check (`^4.11.0`) + jsdom (`^31.0.1`). Run them with `npm test` (`vitest run`). The configuration is `vitest.config.js` (`esbuild.jsx` is `'automatic'` in order to read `.jsx`). Components are tested by rendering them with `react-dom/server`.

## Backend (`server/`)
- Node.js 22 (the Lambda runtime is `nodejs22.x`) + Express 4 (`^4.19.2`). ESM with its own `package.json`.
- Dependencies: `@aws-sdk/client-bedrock-runtime` (`^3.600.0`), `cors` (`^2.8.5`), `dotenv` (`^16.4.5`), `express` (`^4.19.2`), `serverless-http` (`^3.2.0`).
- The same Express app runs locally and on AWS Lambda. `server/index.js` exports the app (`export default app`) and opens a port only when `AWS_LAMBDA_FUNCTION_NAME` is not set. `server/lambda.js` wraps the app with `serverless-http` and exports `handler` (the Lambda handler is `lambda.handler`).
- Amazon Bedrock (the default region for text is `ap-northeast-1`)
  - Text: `jp.anthropic.claude-haiku-4-5-20251001-v1:0` (changeable with `BEDROCK_TEXT_MODEL`). The Claude 3.5 Sonnet in README/docs is an old description.
  - The text client reads `AWS_REGION` when `bedrock.js` is loaded. `dotenv.config()` in `index.js` runs after that, so `AWS_REGION` in `server/.env` is not applied to the text client (an OS environment variable is applied. This comes from reading the code and has not been verified on a real machine).
  - Image: Stable Image Core in us-west-2 (`stability.stable-image-core-v1:1`). The request body is `{ prompt, aspect_ratio: '1:1', output_format: 'jpeg' }`, and the return value is a string `data:image/jpeg;base64,...`. The resolution (width and height) is not specified in the code.
    - The model can be changed with `BEDROCK_IMAGE_MODEL` and the region with `BEDROCK_IMAGE_REGION` (default `us-west-2`). It is called with a client separate from text generation (`server/bedrock.js`). The image client is created on the first call, so `BEDROCK_IMAGE_REGION` in `server/.env` is applied.
    - This model is LEGACY and is available until 2027-05-09 (a comment on a constant in `stableImage.js`). Move to another model before the deadline.
    - Building the request and parsing the response are in `server/stableImage.js` (pure functions that do not depend on the AWS SDK. Tested by `stableImage.test.js`). It throws an exception when `finish_reasons[0]` is anything other than `null` (a filter or an inference error) or when there is no image.
    - JPEG is used because a PNG becomes 1–2 MB per image in base64 and quickly overflows localStorage (about 5 MB) (an estimate from a comment in `stableImage.js`, not a measurement).
    - On failure (a filter, no access to the model, and so on), it continues without an image. The route returns `imageBase64: null`, and the card shows the element-icon placeholder.
    - The Lambda execution role needs `bedrock:InvokeModel` on the target model in us-west-2. The role created by `infra/template.yaml` allows it; an existing role passed with `ROLE_ARN` must allow it as well.
    - Titan Image Generator v2, which was used before, was removed because it could not be used in either Tokyo or N. Virginia.
- API (`server/index.js` mounts `routes/` at `/api/story`, `/api/card`, and `/api/image`):
  - `GET  /api/health` (returns `{ status: 'ok' }`)
  - `POST /api/story/lifeform`
  - `POST /api/story/scene`
  - `POST /api/card/generate`
  - `POST /api/image/illustration`
  - `POST /api/image/card`
- When Bedrock fails, each route attaches `_fallback: true` and returns mock data with 200 (for images, `imageBase64: null`). `/api/story/scene` also treats the AI response as invalid and falls back when `choices` is not an array or has fewer than 3 items. The fallback of `/api/card/generate` is fixed English text (`Hand of Fate` and so on).
- `POST /api/image/illustration` receives `sceneTitle` / `narrative` / `lifeformAppearance` / `element` (the chosen option is not sent). The prompt is built by `buildIllustrationPrompt`, and the body is cut at 800 characters.
- The prompts are in `server/prompts.js` (all English; the image prompt is also English). The AI response is turned into JSON by `extractJson`.
- The prompts avoid violent words that tend to trigger Bedrock guardrails.
- The AI is made to return the element and the choice type as internal identifiers, and `server/validators.js` (`sanitizeElement` / `sanitizeChoiceType` / `sanitizeTrait`) corrects them against the allow lists.
- JSON body limit is 10mb. CORS allows localhost:5173, 127.0.0.1:5173, and `FRONTEND_ORIGINS` (comma-separated). On Amplify the API is on the same origin, so CORS matters only for local development.

## Infrastructure
- Defined by the SAM template `infra/template.yaml` and deployed by `infra/deploy.sh` (steps in `docs/deploy.md`). There are no always-on resources.
- Frontend: AWS Amplify Hosting, deployed manually as a zip of `dist/` (no Git connection). `infra/deploy.sh` builds it in API mode (`VITE_USE_MOCK=false`, `VITE_API_BASE_URL` empty, `VITE_LOGIN_PASSWORD` from the environment). A rewrite rule of the Amplify app forwards `/api/*` to the API Gateway URL, so the API is on the same origin. Amplify basic auth is optional (parameters `BasicAuthUser` / `BasicAuthPassword`).
- API: API Gateway HTTP API (route `ANY /{proxy+}`, throttling `ThrottleRate` 5 / `ThrottleBurst` 10 by default, no authentication) → AWS Lambda (`${Prefix}-api`, Node.js 22, 512 MB, 30-second timeout) → Amazon Bedrock. Lambda uses its execution role; no AWS keys are needed on AWS. The role is created by the stack, or an existing one is passed with `ROLE_ARN`.
- `infra/build.sh` builds the Lambda package into `build/server` (the `.js` files and `routes/` of `server/` without tests, and `npm ci --omit=dev`). `build/` is ignored by git. `*.sh` files keep LF line endings (`.gitattributes`).
- Removing the basic auth parameters from the stack does not turn basic auth off on an Amplify app where it was enabled; run `aws amplify update-app --app-id <id> --no-enable-basic-auth` as well.
- Do not write account IDs, ARNs, URLs, or passwords into the repository. `infra/deploy.sh` takes them from environment variables.

## Commands

| Purpose | Command | Where |
|---|---|---|
| Install dependencies | `npm install` | Both the root and `server/` |
| Frontend dev server | `npm run dev` (5173) | Root |
| Build | `npm run build` | Root (output is `dist/`) |
| Check the build | `npm run preview` | Root |
| Run tests | `npm test` (`vitest run`) | Root |
| Win rate simulation | `node scripts/simulate-win-rate.mjs` | Root |
| Start the API server | `npm run server` or `node index.js` | Root / `server/` |
| Build the Lambda package | `bash infra/build.sh` | Root (output is `build/server`) |
| Deploy to AWS (do not run without being asked) | `bash infra/deploy.sh` | Root (settings from environment variables, see `docs/deploy.md`) |

- The dev server proxies `/api` to `http://localhost:3001` (`vite.config.js`. `base` is `'./'`).
- Dev servers and watch-type commands stay running, so the agent does not run them and leaves them to the user.
- `npm test` (`vitest run`) is a command that runs and exits, so the agent may also run it.
- Tests use the `node` environment by default. A test that needs `localStorage` writes `// @vitest-environment jsdom` at the top of the file to switch to jsdom.
- `server/lambda.test.js` loads the Express app, so the server dependencies must be installed (`npm install` in `server/`). It never opens a port (it replaces `http.Server.prototype.listen` with a spy).
- `bash infra/deploy.sh` and `sam deploy` change an AWS account, so the agent does not run them unless the user asks.
- `scripts/simulate-win-rate.mjs` plays whole adventures with `gameReducer` and prints the win rate by chapter for the best-choice player and the random-choice player, with breakdowns by skill, opponent, rarity, and element relation. It exits by itself, so the agent may run it. `RUNS` (adventures per player type, default 20000) and `SEED` (default 1; the same `RUNS` and `SEED` give the same output) control it. For tuning only, `CPU_SCALE_BASE`, `CPU_SCALE_STEP`, `CPU_SCALE_CAP`, `RARITY_SR_MUL`, `RARITY_SSR_MUL`, `ELEMENT_STRONG_MUL`, and `ELEMENT_WEAK_MUL` overwrite `CPU_SCALE`, `RARITIES`, and `EFFECTIVENESS` (elements.js) in memory; the game files are not changed. The old untracked `scripts/simulate-battle.mjs` is not used.
- Tests do not use the dev server, the API, or Bedrock. `server/*.test.js` is also run by the root vitest (there is no need to run it separately in `server/`).

## Kiro hooks (`.kiro/hooks/`)
- Put a JSON file with `version: "v1"` in `.kiro/hooks/*.json` for the configuration.
- `run-tests-and-build.json`: runs `npm test` and `npm run build` every time the agent finishes a response (`Stop`). This was added because, during the English localization, there was a defect where the build failed even though the tests passed (a string in `BattleScene.jsx`). Both are commands that exit by themselves and do not stay running. In a working tree without dependencies installed, `npm test` fails, so in that case set `enabled: false` or run `npm install` first.
- `guard-gitignore.json`: when `.gitignore` is saved (`PostFileSave`, with `matcher` being the path of `.gitignore`), runs `node .kiro/hooks/check-gitignore.mjs`. If there is a line containing `.kiro` (excluding comments and lines that start with `!`), it reports it with the line number and exits with code 1. This is because, under the Kiroween rules, putting `.kiro` or a subfolder in `.gitignore` can lead to disqualification. Do not put `.kiro/` in `.gitignore`.
- `check-gitignore.mjs` was checked against 10 sample `.gitignore` files.

## Environment variables

Frontend (the root `.env`, template `.env.example`. The template values are `VITE_USE_MOCK=true`, `VITE_API_BASE_URL=http://localhost:3001`, `VITE_LOGIN_PASSWORD=your_password_here`):
- `VITE_USE_MOCK`: mock mode if anything other than `'false'` (no server or AWS needed). Mock even when unset.
- `VITE_API_BASE_URL`: the API endpoint (a trailing slash is removed). A relative path when unset (dev uses the Vite proxy).
- `VITE_LOGIN_PASSWORD`: no login when unset. It is embedded in the client, so it is not confidential.

Server (`server/.env`, template `server/.env.example`):
- `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `AWS_REGION`
- `BEDROCK_TEXT_MODEL` / `BEDROCK_IMAGE_MODEL` / `BEDROCK_IMAGE_REGION` (the region for image generation. Default `us-west-2`. `AWS_REGION` is for text generation)
- `PORT` (default 3001)
- `FRONTEND_ORIGINS` (not listed in `.env.example`)

## Notes for development
- To run locally without AWS, set `VITE_USE_MOCK=true` in the root `.env`.
- To run against the real API, set `VITE_USE_MOCK=false`, set the AWS credentials in `server/.env`, and start the API server.
- `.env` contains secrets, so do not commit it.
