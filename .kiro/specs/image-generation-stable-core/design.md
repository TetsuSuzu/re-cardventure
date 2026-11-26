# Design Document

## Overview

This feature replaces the image model behind `invokeImage` in `server/bedrock.js`. The route handlers, the prompts, and the Game are not changed. Only three things change: the model ID, the region of the client that calls it, and the format of the request and response.

The request and response handling is moved into a small module, `server/stableImage.js`, that does not import the AWS SDK. `bedrock.js` stays a thin layer that sends the command. This keeps the format logic testable from the repository root.

> This design was written after the implementation (2026-11-26) from the code and the commits `b37320e`, `eafd1eb`, `226fda3`.

## Architecture

```mermaid
flowchart LR
    G["Game (browser)"] -->|"POST /api/image/card or /illustration"| R["routes/image.js"]
    R --> P["prompts.js: build prompt"]
    R --> B["bedrock.js: invokeImage"]
    B --> Q["stableImage.js: buildImageRequest"]
    B -->|"InvokeModel in us-west-2"| M["Stable Image Core"]
    M --> B
    B --> S["stableImage.js: parseImageResponse"]
    S -->|"Data_URL (JPEG)"| R
    R -->|"imageBase64, or null with _fallback"| G
    T["Text generation (Claude Haiku 4.5)"] -->|"Text_Client, ap-northeast-1"| BR["Bedrock"]
```

## Components and Interfaces

### 1. `server/stableImage.js` (new)

| Export | Description |
|---|---|
| `DEFAULT_IMAGE_MODEL` | `'stability.stable-image-core-v1:1'` (LEGACY, available until 2027-05-09) |
| `DEFAULT_IMAGE_REGION` | `'us-west-2'` (this model is not available in Tokyo) |
| `MAX_PROMPT_LENGTH` | `10000` (the documented limit) |
| `buildImageRequest(prompt)` | Validates the prompt and returns `{ prompt, aspect_ratio: '1:1', output_format: 'jpeg' }`. Throws `TypeError` or `RangeError` for invalid prompts. |
| `parseImageResponse(parsed)` | Takes the parsed response body. Throws if `finish_reasons[0]` is set or the image is missing. Returns `data:image/jpeg;base64,<image>`. |

### 2. `server/bedrock.js` (changed)

- `client` (Text_Client): unchanged. Created at module load with `process.env.AWS_REGION ?? 'ap-northeast-1'`.
- `getImageClient()`: creates the Image_Client on first use with `process.env.BEDROCK_IMAGE_REGION ?? DEFAULT_IMAGE_REGION`. It is lazy because `index.js` calls `dotenv.config()` after its imports are evaluated, so a module-level client would not see values from `server/.env`.
- `invokeImage(prompt)`: sends an `InvokeModelCommand` with `modelId = process.env.BEDROCK_IMAGE_MODEL ?? DEFAULT_IMAGE_MODEL` and `body = JSON.stringify(buildImageRequest(prompt))`, then returns `parseImageResponse(JSON.parse(...))`.

### 3. `server/routes/image.js` (unchanged)

Both routes already catch every error and answer `{ imageBase64: null, _fallback: true }`. Because `invokeImage` throws for invalid prompts, filtered requests, and missing images, all failures use this existing path.

### 4. `server/.env.example` and documents

`BEDROCK_IMAGE_MODEL` and `BEDROCK_IMAGE_REGION` were added to the example file. `tech.md`, `structure.md`, `README.md`, and `docs/` were updated in `226fda3`.

## Data Models

### Image_Request

```json
{ "prompt": "<text, 1 to 10000 characters>", "aspect_ratio": "1:1", "output_format": "jpeg" }
```

### Image_Response (fields used)

```json
{ "seeds": [123], "finish_reasons": [null], "images": ["<base64 JPEG>"] }
```

`finish_reasons[0]` is `null` on success. Documented non-null values: "Filter reason: prompt", "Filter reason: output image", "Filter reason: input image", "Inference error".

### Data_URL

`data:image/jpeg;base64,<images[0]>`. The Game stores it as `card.imageUrl`, and `saveData.js` writes it to `localStorage`. When storage is full, `saveGame` retries without images.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system. Properties 1 and 2 are checked with fast-check (100 runs each). Properties 3 and 4 are checked with example-based tests that list every documented case.*

### Property 1: The request body keeps the prompt and has exactly three fields

*For any* prompt that is not blank and has at most 10,000 characters, `buildImageRequest(prompt)` returns an object whose keys are exactly `aspect_ratio`, `output_format`, and `prompt`, whose `prompt` equals the input, and which is unchanged after a JSON round trip.

**Validates: Requirements 2.1, 2.2**

### Property 2: A successful response becomes a JPEG Data_URL

*For any* non-empty base64 string `image`, `parseImageResponse({ finish_reasons: [null], images: [image] })` returns `data:image/jpeg;base64,` followed by `image`.

**Validates: Requirements 3.1, 4.2**

### Property 3: Every non-null finish reason is rejected

*For each* documented `finish_reasons[0]` value, `parseImageResponse` throws an `Error` whose message contains that value, even when `images[0]` is present.

**Validates: Requirements 3.2**

### Property 4: Invalid prompts and missing images are rejected before use

Blank and non-string prompts raise `TypeError`, prompts over 10,000 characters raise `RangeError`, a prompt of exactly 10,000 characters is accepted, and a missing, empty, or non-string image makes `parseImageResponse` throw.

**Validates: Requirements 2.3, 2.4, 2.5, 3.3, 3.4**

## Error Handling

| Situation | Where it is detected | Result |
|---|---|---|
| Blank, non-string, or too long prompt | `buildImageRequest` | Exception, route returns Fallback_Response |
| Model not available, access denied, throttling | AWS SDK call in `invokeImage` | Exception, route returns Fallback_Response |
| Content filter or inference error | `parseImageResponse` (`finish_reasons`) | Exception, route returns Fallback_Response |
| Empty or missing image | `parseImageResponse` | Exception, route returns Fallback_Response |
| `localStorage` full | `saveGame` in the Game | Saves again without images |

The Game never shows an error for a failed image. It keeps the Placeholder.

## Testing Strategy

- `server/stableImage.test.js` has 11 tests: defaults, the exact request body, Property 1 and Property 2 with fast-check, the prompt length limits, blank and non-string prompts, each documented finish reason, and the missing-image variants.
- No test calls Bedrock, because every call costs money. The suite runs with `npm test` from the repository root.
- At the time of the last commit of this feature, the whole suite had 61 tests, and `npm run build` succeeded.
- Not verified: a real image generation against Bedrock from the production environment.

## Design Decisions

| Decision | Reason | Alternative |
|---|---|---|
| Use Stable Image Core in `us-west-2` | Titan Image Generator v2 was not available in Tokyo or in N. Virginia, and the same account already uses Stable Image Core in `us-west-2` | Keep Titan and accept that no image is ever generated |
| A separate, lazily created Image_Client | The model lives in another region than the text model, and `.env` is loaded after the module is evaluated | One client for both, which would force the text model into `us-west-2` |
| Pure functions in `stableImage.js` | `server/node_modules` is not installed in the repository root, so the root Vitest cannot import `bedrock.js` | Test through `bedrock.js` with a mocked SDK |
| JPEG output | PNG is too large for `localStorage` | Keep PNG and rely on the existing "retry without images" fallback, which loses the images after a reload |
| Throw on `finish_reasons` and missing images | Reuses the existing route fallback | Return `null` from `invokeImage` |

## Known Limits and Risks

- The model is LEGACY. After 2027-05-09 it must be replaced.
- The ECS task role must allow `bedrock:InvokeModel` for this model in `us-west-2`. The role is not defined in this repository, so this was not verified.
- Calling another region adds network latency. It was not measured.
- The "1 to 2 MB per PNG" figure is an estimate written in the code comment, not a measurement.
