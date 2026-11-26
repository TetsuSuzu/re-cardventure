# Requirements Document

## Introduction

Re:Cardventure generates card art and scene illustrations through Amazon Bedrock. The image model used so far, Titan Image Generator v2 (`amazon.titan-image-generator-v2:0`), is not available in the Tokyo region (`ap-northeast-1`) where the API_Server runs. In production every image request failed with "The provided model identifier is invalid.", so the Game always showed the placeholder icon instead of generated images.

This feature switches image generation to Stable Image Core (`stability.stable-image-core-v1:1`) in `us-west-2`. The same AWS account already generates images with this model in another application. The model is LEGACY and is available until 2027-05-09. Text generation stays in Tokyo. Images are returned as JPEG so that the browser's `localStorage` does not overflow.

> **How this document was written.** This feature was implemented first, through chat with Kiro (vibe coding). This specification was written afterwards, on 2026-11-26, from the commit history and the code. Implementation commits: `b37320e`, `eafd1eb`, `226fda3` (merged by PR #9, merge commit `8c48be5`).

Out of scope: changing the image prompts, moving off the LEGACY model before its end date, and verifying the IAM permissions of the ECS task role.

## Glossary

- **Game**: The Re:Cardventure frontend application (React app in `src/`).
- **API_Server**: The Express server in `server/` that calls Amazon Bedrock.
- **Text_Client**: The Bedrock client that `bedrock.js` creates when the module is loaded, used for text generation.
- **Image_Client**: The separate Bedrock client used only for image generation.
- **Image_Model**: The Bedrock model ID used for image generation.
- **Image_Region**: The AWS region in which the Image_Client calls Bedrock.
- **Image_Request**: The JSON body sent to the Image_Model.
- **Image_Response**: The parsed JSON body returned by the Image_Model, with the fields `seeds`, `finish_reasons`, and `images`.
- **Data_URL**: A string of the form `data:image/jpeg;base64,<data>` that the Game can use as an `img` source.
- **Fallback_Response**: The route response `{ imageBase64: null, _fallback: true }` with HTTP status 200.
- **Placeholder**: The element icon that the Game shows instead of a generated image.
- **Test_Suite**: The automated tests run by `npm test` (Vitest and fast-check).

## Requirements

### Requirement 1: Image model and region

**User Story:** As the operator, I want images to be generated with a model that exists in a region the account can use, so that production image requests succeed.

#### Acceptance Criteria

1. THE API_Server SHALL use `stability.stable-image-core-v1:1` as the Image_Model by default.
2. THE API_Server SHALL use `us-west-2` as the Image_Region by default.
3. WHERE the environment variable `BEDROCK_IMAGE_MODEL` is set, THE API_Server SHALL use its value as the Image_Model.
4. WHERE the environment variable `BEDROCK_IMAGE_REGION` is set, THE API_Server SHALL use its value as the Image_Region.
5. THE API_Server SHALL keep using the Text_Client, with its existing region setting (`AWS_REGION`, default `ap-northeast-1`), for text generation.
6. THE API_Server SHALL create the Image_Client when the first image is requested, so that a `BEDROCK_IMAGE_REGION` value loaded from `server/.env` is applied.

### Requirement 2: Image request format

**User Story:** As a developer, I want the request body to follow the documented Stable Image Core format, so that Bedrock accepts every request.

#### Acceptance Criteria

1. THE API_Server SHALL build the Image_Request as an object with exactly the fields `prompt`, `aspect_ratio` with the value `'1:1'`, and `output_format` with the value `'jpeg'`.
2. THE API_Server SHALL keep the prompt text unchanged in the Image_Request.
3. IF the prompt is not a string or contains only whitespace, THEN THE API_Server SHALL throw a `TypeError` before calling Bedrock.
4. IF the prompt is longer than 10,000 characters, THEN THE API_Server SHALL throw a `RangeError` before calling Bedrock.
5. THE API_Server SHALL accept a prompt of exactly 10,000 characters.

### Requirement 3: Image response handling

**User Story:** As a developer, I want the response to be turned into a value the Game can display, and filtered or failed generations to be detected.

#### Acceptance Criteria

1. WHEN the Image_Response has no `finish_reasons[0]` value (or the value is `null`) and `images[0]` is a non-empty string, THE API_Server SHALL return the Data_URL built from `images[0]`.
2. IF `finish_reasons[0]` is a non-null value, such as "Filter reason: prompt", "Filter reason: output image", "Filter reason: input image", or "Inference error", THEN THE API_Server SHALL throw an `Error` whose message contains that value.
3. IF `images[0]` is missing, empty, or not a string, THEN THE API_Server SHALL throw an `Error` that states that the response contains no image data.
4. IF the Image_Response itself is missing, THEN THE API_Server SHALL throw an `Error` and SHALL NOT throw a `TypeError` caused by reading a missing field.

### Requirement 4: JPEG output

**User Story:** As a player, I want generated images to fit in my browser's storage, so that illustrations do not disappear after a reload.

#### Acceptance Criteria

1. THE API_Server SHALL request JPEG output from the Image_Model.
2. THE API_Server SHALL return Data_URLs whose media type is `image/jpeg`.
3. THE API_Server SHALL NOT return PNG images, because a 1:1 PNG from this model is estimated at 1 to 2 MB as base64 and the `localStorage` limit is about 5 MB, so two or three cards would overflow it.

### Requirement 5: Failure behavior stays the same

**User Story:** As a player, I want the game to keep working when an image cannot be generated.

#### Acceptance Criteria

1. IF image generation fails for any reason, THEN THE API_Server SHALL log the error message and respond to `POST /api/image/illustration` and `POST /api/image/card` with the Fallback_Response.
2. WHEN the Game receives `imageBase64: null`, THE Game SHALL continue without an error message and SHALL show the Placeholder.
3. THE API_Server SHALL keep the paths and the request fields of `POST /api/image/illustration` and `POST /api/image/card` unchanged.

### Requirement 6: Testable without calling Bedrock

**User Story:** As a developer, I want to test the request and response handling without paying for Bedrock calls.

#### Acceptance Criteria

1. THE API_Server SHALL implement request building and response parsing as pure functions in `server/stableImage.js`, a module that does not import the AWS SDK.
2. THE Test_Suite SHALL run these functions from the repository root without installing `server/node_modules`.
3. THE Test_Suite SHALL NOT call Bedrock.
4. THE Test_Suite SHALL verify the exact request body, the field set and prompt preservation over generated prompts, the prompt length limits, the Data_URL for generated base64 strings, each documented `finish_reasons` value, and every missing-image variant.

### Requirement 7: Configuration and documentation

**User Story:** As a developer, I want the configuration and the documents to describe the current image setup, so that nobody uses the removed model by mistake.

#### Acceptance Criteria

1. THE file `server/.env.example` SHALL list `BEDROCK_IMAGE_MODEL=stability.stable-image-core-v1:1` and `BEDROCK_IMAGE_REGION=us-west-2`.
2. THE documents `.kiro/steering/tech.md`, `.kiro/steering/structure.md`, `README.md`, and `docs/` SHALL describe Stable Image Core, the Image_Region, the two environment variables, and the end date 2027-05-09.
3. THE comment of `invokeText` in `server/bedrock.js` SHALL name the actual default text model, Claude Haiku 4.5.
