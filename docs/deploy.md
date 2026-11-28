# Deploying Re:Cardventure to your own AWS account (SAM)

This guide deploys the whole app into **your own** AWS account with the SAM template in `infra/template.yaml`:

| Part | AWS service |
|---|---|
| Front end (React + Vite, static) | AWS Amplify Hosting (manual zip deployment) |
| API (the Express app in `server/`) | AWS Lambda behind an API Gateway HTTP API |
| Text and image generation | Amazon Bedrock |

`/api/*` is same-origin: the Amplify site rewrites it to API Gateway, so no CORS setup is needed.
There are no always-on resources, so an idle environment costs almost nothing; you pay per request and for Bedrock calls.

The same Express code runs locally and on Lambda: `server/lambda.js` wraps the app with `serverless-http`, and
`server/index.js` does not open a port when `AWS_LAMBDA_FUNCTION_NAME` is set (that is, on Lambda).

## 1. Prerequisites

- An AWS account you are allowed to deploy to, and a CLI profile for it (`aws login --profile <name>` or SSO)
- Node.js 22+ and npm, Python 3 (used to zip the front end), AWS SAM CLI, `curl`, bash (Git Bash on Windows)
- IAM permissions to create CloudFormation stacks, Lambda, API Gateway, Amplify, IAM roles, and an S3 bucket for SAM

## 2. Check Bedrock model access (do this first)

Model access is **per account**. Check before deploying:

```bash
export AWS_PROFILE=<name> AWS_REGION=ap-northeast-1
aws bedrock-runtime converse --model-id jp.anthropic.claude-haiku-4-5-20251001-v1:0 \
  --messages '[{"role":"user","content":[{"text":"hi"}]}]' --inference-config maxTokens=10
aws bedrock get-foundation-model-availability --model-id stability.stable-image-core-v1:1 --region us-west-2
```

Notes:

- Anthropic models need the one-time first-use form (Bedrock console, model catalog). See
  [Request access to models](https://docs.aws.amazon.com/bedrock/latest/userguide/model-access.html).
- `stability.stable-image-core-v1:1` is marked **Legacy**. A new account may be refused with
  "you have not been actively using the model in the last 30 days". Image generation is optional:
  on failure the API returns `imageBase64: null` and the game continues with the element-icon placeholder.
- If text generation fails, the API falls back to built-in mock data (`_fallback: true`); check the Lambda log
  (CloudWatch Logs) for `AccessDeniedException`.

## 3. Deploy

`infra/deploy.sh` builds the Lambda package (`infra/build.sh`, output in `build/server`), deploys the SAM stack, builds
the front end in API mode, and uploads it to Amplify. Settings are read from environment variables:

```bash
export AWS_PROFILE=<name>                       # required
export STACK_NAME=re-cardventure PREFIX=re-cardventure   # optional
export BEDROCK_TEXT_MODEL=jp.anthropic.claude-haiku-4-5-20251001-v1:0
export BEDROCK_IMAGE_MODEL=stability.stable-image-core-v1:1 BEDROCK_IMAGE_REGION=us-west-2
export ROLE_ARN=arn:aws:iam::<account-id>:role/<existing-role>   # optional: reuse an existing Lambda role
export ROLE_NAME=my-cardventure-role            # optional: name of the role created by the stack
export VITE_LOGIN_PASSWORD=<passphrase>         # passphrase of the in-game login screen (empty = Enter alone passes)
export BASIC_AUTH_USER=<user> BASIC_AUTH_PASSWORD=<strong-password>   # optional: Amplify basic auth
bash infra/deploy.sh
```

- If `ROLE_ARN` is empty, the stack creates the Lambda execution role (Bedrock `InvokeModel` + basic logging).
  An existing role must allow `bedrock:InvokeModel` on your models and include `AWSLambdaBasicExecutionRole`.
- Set `SKIP_FRONTEND=1` to skip the front-end build and Amplify upload.
- The script prints the site URL at the end. Stack outputs: `SiteUrl`, `ApiUrl`, `AmplifyAppId`, `FunctionRoleArn`.
- Do not write account IDs, ARNs, URLs, or passwords into files of this repository. Pass them as environment variables.

Template parameters (see `infra/template.yaml`): `Prefix`, `BedrockTextModel`, `BedrockImageModel`,
`BedrockImageRegion`, `ExistingRoleArn`, `RoleName`, `BasicAuthUser`/`BasicAuthPassword`, `ThrottleRate`/`ThrottleBurst`.

### Choosing how to protect the site

The in-game login screen is always shown. Amplify basic auth is an optional second gate and is not used now:

- `VITE_LOGIN_PASSWORD`: the passphrase of the in-game login screen. The screen is shown until the player passes it once
  in the browser session. When the value is empty, the screen is still shown and Enter alone passes it (for development).
  The production build passes the passphrase, so production requires it.
  The value is built into the front-end bundle, so it is only a simple gate and not a secret.
- `BASIC_AUTH_USER` / `BASIC_AUTH_PASSWORD`: Amplify basic auth (a browser dialog). Some company browsers do not show the
  basic auth dialog, so this is not used now. If you turn it on, the player sees both the basic auth dialog and the
  login screen. Use a strong password and never commit it.

> **Turning basic auth off.** Removing the `BasicAuthUser` / `BasicAuthPassword` parameters from the stack does **not**
> turn basic auth off on an Amplify app where it was already enabled: the setting stays on the app. To turn it off, also run
> `aws amplify update-app --app-id <AmplifyAppId> --no-enable-basic-auth`.

## 4. Verify

```bash
SITE=<SiteUrl>
curl "$SITE/api/health"                         # {"status":"ok"}
curl -X POST "$SITE/api/story/lifeform" -H 'content-type: application/json' -d '{}'
# With Amplify basic auth, add: -u '<user>:<password>'
```

A response containing `"_fallback": true` means Bedrock text generation failed and mock data was used.

## 5. Cost and safety

- Each generated image costs about $0.04 with Stable Image Core. Text generation is billed per token.
- **The API Gateway URL has no authentication.** Neither the in-game login screen nor Amplify basic auth protects it:
  anyone who knows the URL can call the API (and the Bedrock calls behind it). It is protected only by throttling
  (`ThrottleRate` / `ThrottleBurst`, default 5 requests per second, burst 10). Do not share the API URL, and keep an eye on
  the Bedrock cost.
- When the API cannot be reached, the front end shows the maintenance screen ("The game is temporarily unavailable.
  Please try again later." with a Retry button).
- Delete everything with `aws cloudformation delete-stack --stack-name re-cardventure`.

## 6. Automatic deployment

`.github/workflows/deploy.yml` deploys on every push to `master` (it can also be started by hand with `workflow_dispatch`).
The workflow is disabled until someone enables it in the repository's Actions settings.

1. `test`: `npm ci` in the root and in `server/`, then `npm test`.
2. `deploy-api`: packages `server/` with production dependencies and updates the Lambda function code.
3. `deploy-frontend`: builds the front end in API mode (`VITE_USE_MOCK=false`, `VITE_API_BASE_URL` empty), zips the
   contents of `dist/`, and uploads it to the Amplify app as a manual deployment on branch `main`
   (`create-deployment` → upload to `zipUploadUrl` → `start-deployment`). It then checks the job every 30 seconds:
   `SUCCEED` passes; `FAILED`, `CANCELLED`, or no result within 30 minutes fails the workflow.

The Amplify app is not connected to Git. Deploy the stack once with `infra/deploy.sh` (section 3) before enabling the
workflow, so that the Lambda function and the Amplify app with branch `main` exist.

### First-time setup

1. In IAM, add the OpenID Connect provider `token.actions.githubusercontent.com` (audience `sts.amazonaws.com`) if the
   account does not have it yet.
2. Create a role for GitHub Actions. Trust policy: allow `sts:AssumeRoleWithWebIdentity` from that provider, with
   `token.actions.githubusercontent.com:aud` = `sts.amazonaws.com` and `token.actions.githubusercontent.com:sub` limited to
   this repository's `master` branch (`repo:<owner>/<repo>:ref:refs/heads/master`). Permissions, scoped to the stack's
   function and app:
   - `lambda:UpdateFunctionCode`, `lambda:GetFunctionConfiguration` on the function
   - `amplify:CreateDeployment`, `amplify:StartDeployment`, `amplify:GetJob` on the app and its branch `main`
3. In the repository settings (Secrets and variables → Actions), register the variables and the secret below.
4. Enable the workflow.

### Variables and secret

| Name | Kind | Value |
|---|---|---|
| `AWS_ROLE_ARN` | variable | ARN of the role from step 2 |
| `AWS_REGION` | variable | Region of the stack (for example `ap-northeast-1`) |
| `LAMBDA_FUNCTION_NAME` | variable | Name of the API function (`<Prefix>-api`, default `re-cardventure-api`) |
| `AMPLIFY_APP_ID` | variable | Stack output `AmplifyAppId` |
| `VITE_LOGIN_PASSWORD` | secret | Passphrase of the in-game login screen |
