# Requirements Document

## Introduction

This feature fixes two problems on the adventure screen.

1. **Scene illustrations almost never appear.** The Game used to request an illustration after the player chose an option. By the time the image arrived, the Game had already moved on to the next scene, the battle, or the town, so the image was shown in the wrong place or not at all. Each generated image costs money, so most of the cost was wasted.
2. **The right-hand panel does not show the partner.** The panel read `lifeform.avatarUrl`, which is always `null`, so it never showed an image, and the player could not see the other partners in the party.

The Game now requests the illustration right after the scene text arrives, from the title and the text of that scene, shows it while the player is still in the scene, and drops responses that arrive late. The panel shows the card image of the partner who will fight the next battle, a heading that says so, and a small list of the other partners.

> **How this document was written.** This feature was implemented first, through chat with Kiro (vibe coding). This specification was written afterwards, on 2026-11-26, from the commit history and the code. Implementation: commits `6a6ab81` (illustration) and `6353d53` (panel), merged by PR #10 (merge commit `ac9dc23`). The later change of the illustration prompt order (Requirement 4.3) was implemented in a local working tree of the same branch. It is not committed and `master` does not contain it yet, so Requirement 4.3 is not satisfied by `master` until it is merged.

Out of scope: pre-generating the next scene's illustration, caching illustrations, changing the image model (see the spec `image-generation-stable-core`), and layouts narrower than 700 px.

## Glossary

- **Game**: The Re:Cardventure frontend application (React app in `src/`).
- **API_Server**: The Express server in `server/` that calls Amazon Bedrock.
- **Mock_Mode**: The mode in which the Game runs without the API_Server, active when `VITE_USE_MOCK` is not `'false'`.
- **Scene_Data**: The title, narrative text, and choices of one adventure scene.
- **Illustration**: The image shown in the illustration area of the adventure screen for one scene.
- **Illustration_Request**: The call `POST /api/image/illustration` with the fields `sceneTitle`, `narrative`, `lifeformAppearance`, and `element`.
- **Stale_Response**: A response that arrives after the Game has left the scene it was requested for.
- **Adventure_Log**: `state.adventureLog.scenes`, the list of entries that record the scenes of the chapter, each with an `illustrationUrl`.
- **Battle_Partner**: The partner at `state.activeIndex`, mirrored as `state.card` and `state.lifeform`. It is the partner who fights the next battle.
- **Partner_Panel**: The right-hand panel of the adventure screen (`LifeformPanel`).
- **Party_List**: The small list under the Partner_Panel with the other members of the party.
- **Placeholder**: The element icon (for a partner) or the scene title with an icon (for an illustration) shown when there is no image.
- **Test_Suite**: The automated tests run by `npm test` (Vitest and fast-check).

## Requirements

### Requirement 1: Request the illustration when the scene text arrives

**User Story:** As a player, I want the illustration of a scene to be requested while I read it, so that it can appear before I move on.

#### Acceptance Criteria

1. WHEN the Game receives the Scene_Data of an adventure scene from the API_Server, THE Game SHALL send one Illustration_Request for that scene, without waiting for the player to choose an option.
2. THE Game SHALL send at most one Illustration_Request for each scene, because each generated image has a cost.
3. WHILE the Game runs in Mock_Mode, THE Game SHALL NOT send an Illustration_Request.
4. IF the Game could not load the Scene_Data and uses the built-in fallback scene, THEN THE Game SHALL NOT send an Illustration_Request.
5. THE Game SHALL build the Illustration_Request from the scene title, the scene narrative, the appearance of the partner, and the element of the partner, and SHALL NOT include the option the player chooses.

### Requirement 2: Show the illustration, drop late responses

**User Story:** As a player, I want an illustration to appear in the scene it belongs to and never in another scene.

#### Acceptance Criteria

1. WHEN an illustration arrives while the player is still in the scene it was requested for, THE Game SHALL show it in the illustration area.
2. IF a response arrives after the Game has left the scene (the player chose an option, or the Game moved to the next scene, the battle, or the town), THEN THE Game SHALL discard it, and the discarded response SHALL NOT change the illustration or the loading display of any scene.
3. WHILE an Illustration_Request is pending, THE Game SHALL show "Generating illustration…" with the palette icon in the illustration area.
4. IF the request fails, or the API_Server answers with `imageBase64: null`, THEN THE Game SHALL show the Placeholder and SHALL NOT show an error message.
5. WHEN a new scene starts, THE Game SHALL clear the illustration and the loading display of the previous scene.

### Requirement 3: Record the illustration with its scene

**User Story:** As a developer, I want the adventure log to keep the illustration that belonged to each scene.

#### Acceptance Criteria

1. WHEN the player chooses an option, THE Game SHALL store the illustration that was shown in that scene (or `null`) as `illustrationUrl` of the new Adventure_Log entry, through the payload of `CHOOSE_OPTION`.
2. THE Game SHALL NOT attach an illustration to the Adventure_Log entry of an earlier scene. The action `SET_ILLUSTRATION`, which did this, SHALL be removed.

### Requirement 4: Illustration prompt on the server

**User Story:** As a player, I want the illustration to match the scene I am reading.

#### Acceptance Criteria

1. THE API_Server SHALL accept `sceneTitle`, `narrative`, `lifeformAppearance`, and `element` at `POST /api/image/illustration`, and SHALL keep answering `{ imageBase64 }` or the fallback response `{ imageBase64: null, _fallback: true }`.
2. THE API_Server SHALL write the prompt in English, SHALL cut the narrative to 800 characters, and SHALL use `a glowing ethereal being` when the partner has no appearance text.
3. THE API_Server SHALL put the scene first, in this order: `scene "<title>"`, `scene description: <narrative>`, `featuring <appearance>`, `<element> element magic`, `Fantasy storybook illustration`, and then the fixed style and composition text, so that the scene is not buried behind the style words.
4. THE API_Server SHALL leave out every part that is empty, without stray commas, empty fragments, or the words `undefined` and `null`.
5. THE fixed style and composition text SHALL ask for a centered subject, so that the 1:1 image can be cropped to the wide illustration area.
6. THE fixed wording of the prompt SHALL NOT contain words that tend to trigger content filters (for example kill, destroy, defeat, slaughter, blood, weapon).
7. WHEN `buildIllustrationPrompt` receives no argument or an empty object, THE API_Server SHALL NOT throw.

### Requirement 5: Partner panel image and heading

**User Story:** As a player, I want the panel to show my partner and tell me it is the partner for the next battle.

#### Acceptance Criteria

1. THE Partner_Panel SHALL show the card image `card.imageUrl` of the Battle_Partner, and SHALL NOT use `lifeform.avatarUrl`.
2. IF the Battle_Partner has no card image, or no card is passed, THEN THE Partner_Panel SHALL show the element icon as before.
3. THE adventure screen SHALL show the heading "Next Battle Partner" on the Partner_Panel.
4. WHERE no heading is passed to the Partner_Panel, THE Partner_Panel SHALL render without a heading element.

### Requirement 6: Party list under the panel

**User Story:** As a player with several partners, I want to see who else is in my party.

#### Acceptance Criteria

1. WHEN the party has members other than the Battle_Partner, THE Partner_Panel SHALL show the Party_List under the panel with the heading "Also in your party".
2. THE Party_List SHALL show, for each other member, the element icon and the name of the card, and SHALL NOT include the Battle_Partner.
3. IF a member has no card name, THEN THE Party_List SHALL show the name of the lifeform. IF the element of the card is unknown, THEN THE Party_List SHALL show the default icon.
4. IF the party has only the Battle_Partner, or no party is passed, THEN THE Partner_Panel SHALL NOT render the Party_List.
5. THE Party_List SHALL show a long name on one line and cut it with an ellipsis, so that it stays inside the panel width.

### Requirement 7: English text and Mock_Mode

**User Story:** As a judge who does not read Japanese, I want the new text to be in English, and the screen to work without the API_Server.

#### Acceptance Criteria

1. THE Game SHALL show every new string in English, and the test that detects Japanese text in the source (`noJapanese.test.js`) SHALL pass.
2. WHILE the Game runs in Mock_Mode, THE adventure screen SHALL render without errors, with the scene title as the illustration Placeholder and the element icon in the Partner_Panel.

### Requirement 8: Automated tests

**User Story:** As a developer, I want tests that protect the request timing rules and the prompt.

#### Acceptance Criteria

1. THE Test_Suite SHALL verify that one call of the illustration function sends exactly one request to `/api/image/illustration` with the documented body.
2. THE Test_Suite SHALL verify that a response that arrives after the scene has changed is discarded, that fallback and invalid responses give `null`, and that a failing request does not throw.
3. THE Test_Suite SHALL verify the prompt: its fields, its order, the 800-character cut, the omission of empty parts without stray commas, the default hero, and the absence of the chosen option.
4. THE Test_Suite SHALL verify that `CHOOSE_OPTION` records the illustration passed in its payload, and records `null` otherwise.
5. THE Test_Suite SHALL render the Partner_Panel to HTML and verify the image source, the fallback icon, the heading, and the Party_List, and that the text `undefined` never appears.
6. THE Test_Suite SHALL NOT call Bedrock or the network.
