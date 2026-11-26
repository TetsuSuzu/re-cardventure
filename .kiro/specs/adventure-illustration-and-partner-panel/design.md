# Design Document

## Overview

The illustration is now requested by the effect that loads the scene text. The same effect already has a `cancelled` flag that turns `true` when the scene index changes. The illustration request reuses this flag, so a late response is dropped without any extra state.

The request logic lives in a small module, `src/systems/illustrationService.js`, with an injectable `post` function and an `isStale()` callback. This makes the "one request" and "drop late responses" rules testable without a browser or a network.

The Partner_Panel is split into two small components inside `LifeformPanel.jsx`: the existing panel (now `LifeformCard`, with an image and a heading) and a new `PartyList`. A thin default export combines them.

> This design was written after the implementation (2026-11-26) from the code and the commits `6a6ab81` and `6353d53` (merged by PR #10), plus the prompt reorder in a local working tree. The reordered prompt (Requirement 4.3) is not in `master` yet; `master` still builds the prompt in the first order.

## Architecture

```mermaid
sequenceDiagram
    participant S as AdventureScene
    participant IS as illustrationService
    participant API as Illustration API
    S->>S: "scene text arrives (title, narrative)"
    S->>IS: "fetchSceneIllustration(scene, lifeform, isStale)"
    IS->>API: "POST sceneTitle, narrative, lifeformAppearance, element"
    API-->>IS: "imageBase64 or null"
    IS-->>S: "image, or null if stale or failed"
    S->>S: "show the image if still in the scene"
    Note over S: "When the scene index changes, the effect cleanup sets cancelled, so isStale() is true"
```

## Components and Interfaces

### 1. `src/systems/illustrationService.js` (new)

| Export | Description |
|---|---|
| `buildIllustrationBody(scene, lifeform)` | Returns `{ sceneTitle, narrative, lifeformAppearance, element }`. Missing scene fields become empty strings. It never includes a chosen option. |
| `fetchSceneIllustration(scene, lifeform, isStale = () => false, post = defaultPost)` | Calls `post('/api/image/illustration', body)` once. Returns the `imageBase64` string, or `null` when `isStale()` is true after the response, when the value is not a non-empty string, or when the call throws. It never throws. |

### 2. `src/scenes/AdventureScene.jsx` (changed)

- The scene effect defines `requestIllustration(scene)`: set the loading flag, call `fetchSceneIllustration(scene, lifeform, () => cancelled)`, and in `.then`, return if `cancelled`, otherwise set the illustration and clear the loading flag.
- It calls `requestIllustration(data)` right after `setSceneData(data)` and `dispatch({ type: 'SET_SCENE_DATA' })`, only when not in Mock_Mode. The `catch` branch (fallback scene) does not call it.
- `loadScene` clears the illustration and the loading flag when a scene starts.
- `handleChoose` no longer fetches. It passes `illustrationUrl: illustration` in the `CHOOSE_OPTION` payload.
- The panel is rendered with `card={state.card}`, `party={state.party}`, `activeIndex={state.activeIndex}`, and `heading="Next Battle Partner"`.

### 3. `src/systems/gameState.js` (changed)

`CHOOSE_OPTION` reads `illustrationUrl` from the payload and stores it in the new log entry (`illustrationUrl ?? null`). `SET_ILLUSTRATION` is removed.

### 4. `server/prompts.js` and `server/routes/image.js`

- `buildIllustrationPrompt({ sceneTitle, narrative, lifeformAppearance, element } = {})` joins the non-empty parts with `, ` in this order: `scene "<title>"`, `scene description: <narrative, first 800 characters>`, `featuring <hero>`, `<element> element magic`, `Fantasy storybook illustration`, and the fixed text `glowing energy, adventurous atmosphere, gentle and family-friendly, anime style, vibrant colors, detailed background, subject centered so the image can be cropped to a wide frame`. The hero is `a glowing ethereal being` when the appearance is blank.
- The first version of the prompt (commit `6a6ab81`) started with `Fantasy storybook illustration` and had the hero before the narrative. The reorder (scene first) moves the scene description to the front. It was requested because generated illustrations sometimes did not match the scene, and the assumed cause was that the style words and the hero appearance came first. This cause was assumed and has not been verified with real image generation.
- `routes/image.js` is unchanged. It passes `req.body` to the prompt builder and answers the fallback response on any error.

### 5. `src/components/LifeformPanel.jsx` and `.css` (changed)

- `LifeformCard({ lifeform, image, heading })`: the former panel. It shows `image` (the card image) or the element icon, and an optional heading `lifeform-panel__heading`.
- `PartyList({ members })`: renders nothing for an empty list. Otherwise it shows "Also in your party" and one row per member with the icon (`ELEMENT_ICONS[element] ?? '🌟'`) and the name (`card.name ?? lifeform.name`). The CSS cuts long names with an ellipsis.
- Default export `LifeformPanel({ lifeform, card, party, activeIndex, heading })`: `others = party.filter((_, i) => i !== activeIndex)`, then renders `LifeformCard` and `PartyList`.

### 6. Test setup

`vitest.config.js` gets `esbuild: { jsx: 'automatic' }` so that `.jsx` components can be imported by tests. The panel test renders with `react-dom/server` (`renderToStaticMarkup`), so no browser environment is needed.

## Data Models

### Illustration_Request body

```json
{ "sceneTitle": "The Misty Forest", "narrative": "Fog curls between the old trees...", "lifeformAppearance": "A small fox made of starlight", "element": "light" }
```

### Adventure_Log entry (changed field)

`{ sceneId, title, chosenId, chosenText, choiceType, illustrationUrl }`, where `illustrationUrl` is the image shown in that scene or `null`.

### Prompt example (for the body above)

`scene "The Misty Forest", scene description: Fog curls between the old trees..., featuring A small fox made of starlight, light element magic, Fantasy storybook illustration, glowing energy, adventurous atmosphere, gentle and family-friendly, anime style, vibrant colors, detailed background, subject centered so the image can be cropped to a wide frame`

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system. The properties below are verified by example-based unit tests that list the cases. This feature does not use fast-check.*

### Property 1: One call sends one request

One call of `fetchSceneIllustration` calls `post` exactly once, with the path `/api/image/illustration` and the body from `buildIllustrationBody`.

**Validates: Requirements 1.1, 1.2, 1.5**

### Property 2: A response that arrives after the scene changed is never returned

If `isStale()` is true when the response arrives, `fetchSceneIllustration` returns `null`, whatever the response contains.

**Validates: Requirements 2.2**

### Property 3: Failures never reach the player as errors

A fallback response, an empty or non-string image, a missing response, or a thrown error all give `null` and never throw.

**Validates: Requirements 2.4**

### Property 4: The scene comes before the hero

In the prompt, the position of the narrative is before the position of `featuring <hero>`, which is before `<element> element magic`, which is before `Fantasy storybook illustration`. The prompt starts with `scene "<title>"` and not with `Fantasy`.

**Validates: Requirements 4.3**

### Property 5: Empty parts leave no trace

For a missing title, narrative, or element, for blank values, and for no argument, the prompt has no `,,`, no leading or trailing comma or space, no empty fragment, no `scene ""`, and no `undefined` or `null`.

**Validates: Requirements 4.4, 4.7**

### Property 6: The narrative is cut at 800 characters

For narratives of 5000, 800, and 799 characters, the longest run of the narrative in the prompt is 800, 800, and 799 characters.

**Validates: Requirements 4.2**

### Property 7: The panel image comes from the card

The rendered panel contains the card image source and not `lifeform.avatarUrl`. Without a card image it contains no `img` element and shows the element icon. The Party_List lists the other members and not the Battle_Partner.

**Validates: Requirements 5.1, 5.2, 6.1, 6.2, 6.4**

## Error Handling

| Situation | Behavior |
|---|---|
| Illustration request fails or the server answers the fallback response | `null`: the Placeholder stays, no message |
| Response arrives after the scene changed | Dropped; the new scene's state is untouched |
| Scene text cannot be loaded (fallback scene) | No illustration request |
| Mock_Mode | No illustration request |
| Narrative longer than 800 characters | Cut in the prompt |
| Member without a card or element | Lifeform name and the default icon |

## Testing Strategy

- `src/systems/illustrationService.test.js` (7 tests): body fields, no chosen option, one request, stale response, fallback, invalid images, and a failing request.
- `server/prompts.test.js` (5 tests in `master`; 11 with the uncommitted prompt reorder): the fields, no chosen option, the 800-character cut, missing fields, content-filter words, the start of the prompt, the order, the exact documented prompt, empty parts, partial input, and the exact cut.
- `src/systems/gameState.test.js` (2 added tests): the illustration is recorded in the log entry, and `null` is recorded when none arrived.
- `src/components/LifeformPanel.test.js` (9 tests): image source, fallback icon, no card, heading, no heading, party list, active member excluded, no list for one member or no party, and no `undefined` in the output.
- Counts of the whole suite: 75 tests after `6a6ab81`, 84 after `6353d53`, and 90 with the prompt reorder. `npm run build` succeeded each time.
- Not verified: the illustration quality with a real image generation, the timing in production (an image can take several seconds, so a player who chooses quickly gets no image and the request is wasted), and the layout in a real browser. Below 700 px the right column moves under the text.

## Design Decisions

| Decision | Reason | Alternative |
|---|---|---|
| Request when the scene text arrives | The image has time to arrive while the player reads | Request after the choice (the old behavior, which almost never showed) |
| Drop late responses | Showing an old scene's image in a new scene is wrong | Show it anyway, or attach it to the log only |
| Reuse the effect's `cancelled` flag | It already marks scene changes, so no new state is needed | A request counter in a ref |
| Record the image through `CHOOSE_OPTION` and remove `SET_ILLUSTRATION` | `SET_ILLUSTRATION` wrote to the last log entry, which is the previous scene once the image arrives before the choice | Keep the action and find the entry by scene id |
| Service with injected `post` | Testable without a network | Test the component with a mocked `fetch` |
| `LifeformCard` plus `PartyList` behind one default export | Keeps the existing panel markup and its indentation, so the diff stays small, and `AdventureScene` has a single import | One large component |
| Render tests with `renderToStaticMarkup` | No browser environment or new test library is needed | Add a DOM testing library |
