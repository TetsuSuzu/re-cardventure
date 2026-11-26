# Implementation Plan: Image Generation with Stable Image Core

## Overview

All tasks are complete. They are listed with the commits that implemented them, so that the work can be traced. The feature was implemented before this plan was written (see the note in `requirements.md`).

## Tasks

- [x] 1. Request and response functions
  - [x] 1.1 Create `server/stableImage.js`
    - Add the constants, `buildImageRequest`, and `parseImageResponse`. Check the field names and the allowed `output_format` values in the AWS and Stability AI documentation first.
    - Commit `b37320e`.
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 3.1, 3.2, 3.3, 3.4, 6.1_
  - [x] 1.2 Create `server/stableImage.test.js`
    - Cover defaults, the request body, prompt limits, finish reasons, and missing images, with two fast-check tests. Do not call Bedrock.
    - Commit `b37320e`.
    - _Requirements: 6.2, 6.3, 6.4_

- [x] 2. Switch the Bedrock call
  - [x] 2.1 Change `server/bedrock.js`
    - Add the lazily created Image_Client with `BEDROCK_IMAGE_REGION`, and make `invokeImage` use the two pure functions. Leave the Text_Client unchanged.
    - Commit `b37320e`.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 5.1, 5.3_
  - [x] 2.2 Update `server/.env.example`
    - Set `BEDROCK_IMAGE_MODEL` and add `BEDROCK_IMAGE_REGION`.
    - Commit `b37320e`.
    - _Requirements: 7.1_

- [x] 3. JPEG output
  - [x] 3.1 Change the output format to JPEG
    - Set `output_format` to `'jpeg'`, return `data:image/jpeg;base64,...`, and update the test expectations. Confirm that the Game has no PNG-specific code.
    - Commit `eafd1eb`.
    - _Requirements: 4.1, 4.2, 4.3_

- [x] 4. Documentation
  - [x] 4.1 Update comments and documents
    - Update the comment of `invokeText`, `tech.md`, `structure.md`, `README.md`, and `docs/`.
    - Commit `226fda3`.
    - _Requirements: 7.2, 7.3_

- [x] 5. Checkpoint - tests and build
  - `npx vitest run` passed with 61 tests and `npm run build` succeeded. The spec was merged by PR #9 (`8c48be5`).

## Notes

- Not verified: a real image generation against Bedrock in production, and the IAM permissions of the ECS task role.
- A later change (`fix/adventure-images`, see the spec `adventure-illustration-and-partner-panel`) changes who calls `/api/image/illustration` and what it sends. It does not change this feature.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2", "2.1", "2.2"] },
    { "id": 2, "tasks": ["3.1"] },
    { "id": 3, "tasks": ["4.1"] },
    { "id": 4, "tasks": ["5"] }
  ]
}
```
