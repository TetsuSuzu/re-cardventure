# Requirements Document

## Introduction

Re:Cardventure is a browser game that combines a text adventure with card battles. The game currently shows Japanese text everywhere. The judges of the game are non-Japanese speakers, so this feature converts the game to English only. A language switcher is out of scope.

The feature covers every on-screen string, AI-generated text, mock data, and the page metadata in `index.html`. Several domain values (elements, growth stage names, traits) are currently Japanese strings that the game logic and save data use directly as values. This feature replaces them with English internal identifiers and defines display names in a separate table, so that a Japanese table can be added later.

Code comments stay in Japanese. Existing save data is not migrated.

During the judging period the API_Server runs continuously, so the maintenance screen no longer shows operating hours. Changing the ECS schedule in `infra/schedule.yaml` is an infrastructure operation outside the scope of this feature.

The feature also introduces automated tests (Vitest and fast-check) to verify the correctness properties of the localization.

The completion criterion is that, in mock mode, a player can play from the title screen to the clearing of a chapter and no Japanese text appears on any screen.

## Glossary

- **Game**: The Re:Cardventure frontend application (React app in `src/`).
- **API_Server**: The Express server in `server/` that calls Amazon Bedrock.
- **Mock_Mode**: The mode in which the Game runs without the API_Server, active when `VITE_USE_MOCK` is not `'false'`.
- **Scene**: A screen of the Game registered in `SCENES` of `App.jsx`, plus MaintenanceScene and LoginScene.
- **Component**: A shared UI component in `src/components/` (CardViewer, LifeformPanel, StoryText, ChoiceButtons).
- **Battle_Log**: The list of text lines that BattleScene shows to describe battle events.
- **Element**: The attribute of a Lifeform or Card. The six Elements are Fire, Water, Wind, Earth, Light, and Dark.
- **Element_Id**: The English internal identifier of an Element: `fire`, `water`, `wind`, `earth`, `light`, `dark`.
- **Stage**: A growth stage of a Card. The five Stages are Hatchling, Juvenile, Adult, Perfect, and Ultimate, from `STAGES` in the Game.
- **Stage_Id**: The English internal identifier of a Stage, used as the value in logic and save data.
- **Trait**: A characteristic tag that a Lifeform gains from adventure choices (up to five per Lifeform).
- **Trait_Id**: The English internal identifier of a Trait.
- **Display_Name_Table**: A single module in `src/systems/` that maps each Element_Id, Stage_Id, Trait_Id, Rarity, and skill effect to its English display text.
- **Rarity**: The card rarity (`R`, `SR`, `SSR`) with its description text.
- **Lifeform**: The AI-generated companion creature with a name, description, stats, and Traits.
- **Card**: The battle card of a Lifeform, with a name, flavor text, stats, Element, Stage, Rarity, and a skill.
- **Skill**: The battle ability of a Card, with a name, a description, and an effect identifier (`power_strike`, `speed_boost`, `wisdom_barrier`, `bond_surge`).
- **Prompt_Set**: The prompts defined in `server/prompts.js` that instruct the AI to generate a Lifeform, an adventure scene, and Card text.
- **Mock_Data**: The fixed data in `src/systems/mockData.js` and `server/mockData.js`.
- **Save_Data**: The save record stored in `localStorage` under the key `re-cardventure:save:v1`, handled by `saveData.js`.
- **Save_Version**: The `VERSION` constant in `saveData.js`.
- **Japanese_Text**: Any character in the Unicode ranges Hiragana (U+3040–U+309F), Katakana (U+30A0–U+30FF), CJK Unified Ideographs (U+4E00–U+9FFF), or full-width punctuation (U+3000–U+303F).
- **Player_Visible_Text**: Any text that a player can see in the browser UI, including text from Mock_Data, the API_Server, and `index.html`.
- **Test_Suite**: The automated tests run by the `npm test` script, written with Vitest and fast-check.
- **Property_Test**: A Test_Suite test written with fast-check that checks a correctness property over many generated inputs, with at least 100 runs per property.
- **Correctness_Property**: A property listed in the "Correctness Properties" section of the design document of this feature.

## Requirements

### Requirement 1: English text in all Scenes and Components

**User Story:** As a non-Japanese-speaking judge, I want every screen to be in English, so that I can understand and evaluate the game without translation.

#### Acceptance Criteria

1. THE Game SHALL display every label, button, heading, message, and tooltip of TitleScene, EncounterScene, AdventureScene, PartySelectScene, BattleScene, ResultScene, EvolutionScene, and TownScene in English.
2. THE Game SHALL display every label, button, heading, message, and tooltip of CardViewer, LifeformPanel, StoryText, and ChoiceButtons in English.
3. THE Game SHALL display every loading message, error message, and fallback message in English.
4. THE Game SHALL display the game title, chapter names, and the three destination names of TownScene in English.
5. THE Game SHALL display every score label, party management message, and confirmation prompt in English.
6. THE Game SHALL use natural, idiomatic English game wording instead of word-for-word translation of the Japanese text.
7. THE Game SHALL use one consistent English term for each game concept across all Scenes and Components.

### Requirement 2: English maintenance and login screens

**User Story:** As a judge, I want the maintenance and login screens to be in English, so that I understand why I cannot play and how to sign in.

#### Acceptance Criteria

1. WHILE the `/api/health` check fails in API mode, THE Game SHALL show MaintenanceScene with all text in English.
2. WHILE MaintenanceScene is shown, THE MaintenanceScene SHALL display the message "The game is temporarily unavailable. Please try again later." and SHALL display no operating hours or time zone.
3. WHERE `VITE_LOGIN_PASSWORD` is set, THE Game SHALL show LoginScene with all labels, placeholders, buttons, and messages in English.
4. IF the entered password does not match `VITE_LOGIN_PASSWORD`, THEN THE LoginScene SHALL show an error message in English.

### Requirement 3: English Battle_Log

**User Story:** As a judge, I want the battle log to read naturally in English, so that I can follow what happens in a battle.

#### Acceptance Criteria

1. WHEN a normal attack is resolved, THE Game SHALL add an English entry to the Battle_Log that names the attacker and states the damage dealt.
2. WHEN a Skill is used, THE Game SHALL add an English entry to the Battle_Log that names the user and the Skill.
3. WHEN a battle ends, THE Game SHALL add an English entry to the Battle_Log that states the result (victory or defeat).
4. THE Game SHALL display the battle action buttons, the remaining Skill uses, the turn indicator, and the HP labels in English.
5. THE Game SHALL display the contents of ResultScene (outcome, score gain, and the continue button) in English.

### Requirement 4: English internal identifiers for domain values

**User Story:** As a developer, I want logic and save data to use English identifiers instead of Japanese strings, so that display language can change without touching game rules.

#### Acceptance Criteria

1. THE Game SHALL represent each Element in logic, state, and Save_Data by its Element_Id (`fire`, `water`, `wind`, `earth`, `light`, `dark`).
2. THE Game SHALL represent each Stage in logic, state, and Save_Data by its Stage_Id.
3. THE Game SHALL represent each Trait in logic, state, and Save_Data by its Trait_Id.
4. THE Game SHALL keep the existing English identifiers for Rarity (`R`, `SR`, `SSR`), Skill effect, choice type, stats keys, and battle `status` unchanged.
5. THE `determineElement` function SHALL return an Element_Id and SHALL apply the same decision order and thresholds as before the change.
6. THE Game SHALL keep the stat formulas, Stage multipliers, Rarity multipliers, and battle calculations unchanged.
7. WHEN the Game compares or looks up an Element, a Stage, or a Trait, THE Game SHALL use the identifier and SHALL NOT use display text.

### Requirement 5: Display_Name_Table

**User Story:** As a developer, I want display names defined in one separate table, so that I can add Japanese later without changing logic.

#### Acceptance Criteria

1. THE Display_Name_Table SHALL define an English display name for each of the six Element_Ids.
2. THE Display_Name_Table SHALL define an English display name for each of the five Stage_Ids.
3. THE Display_Name_Table SHALL define an English display name for each Trait_Id used by `CHOICE_EFFECTS`.
4. THE Display_Name_Table SHALL define an English display name and an English description for each of the three Rarity values.
5. THE Display_Name_Table SHALL define an English default name and description for each of the four Skill effects.
6. WHEN a Scene or Component shows an Element, a Stage, a Trait, a Rarity, or a Skill effect, THE Game SHALL obtain the display text from the Display_Name_Table.
7. IF an identifier has no entry in the Display_Name_Table, THEN THE Game SHALL display the identifier itself instead of an empty value.
8. THE Display_Name_Table SHALL be structured as a mapping keyed by identifier, so that a second language can be added as another mapping without changing the callers.

### Requirement 6: Save_Data version and discarding old saves

**User Story:** As a developer, I want old saves to be discarded, so that Japanese string values from older versions never reach the English game.

#### Acceptance Criteria

1. THE Game SHALL increase the Save_Version above its current value of 2.
2. WHEN `loadGame` reads Save_Data whose version is lower than the Save_Version, THE Game SHALL ignore that data and start a new game from the title screen.
3. WHEN `loadGame` reads Save_Data that cannot be parsed, THE Game SHALL start a new game from the title screen.
4. WHEN the old Save_Data is discarded, THE Game SHALL remove the old record from `localStorage` or overwrite the old record at the next save.
5. THE Game SHALL remove the `migrateV1` migration path, because old data is not migrated.
6. WHEN `saveGame` is called, THE Game SHALL write Save_Data that contains the new Save_Version and only identifier-based domain values.
7. FOR ALL valid game states, saving and then loading SHALL produce a game state equivalent to the original (round-trip consistency), and THE Test_Suite SHALL verify this round-trip with a Property_Test that uses a `localStorage` implementation provided by jsdom or happy-dom.

### Requirement 7: English Mock_Data

**User Story:** As a judge testing without AWS, I want the mock mode to be fully in English, so that I can play the whole game offline.

#### Acceptance Criteria

1. THE `src/systems/mockData.js` SHALL contain only English Player_Visible_Text for Lifeforms, adventure scenes (title, body, and three choices), Cards, Skills, and CPU opponents.
2. THE `server/mockData.js` SHALL contain only English Player_Visible_Text for the fallback data of every route.
3. THE Game SHALL name the three CPU Cards "Ironwall Golem", "Windblade Sylph", and "Freya, the Flame Empress".
4. THE Display_Name_Table SHALL name the five Stages "Hatchling", "Juvenile", "Adult", "Perfect", and "Ultimate", in growth order.
5. THE Mock_Data SHALL use Element_Ids, Stage_Ids, and Trait_Ids for all domain values.
6. WHEN a Scene needs Player_Visible_Text from Mock_Data, THE Game SHALL show English text that has the same meaning as the Japanese original, with idiomatic wording.

### Requirement 8: English AI-generated text

**User Story:** As a judge, I want AI-generated content to be in English, so that the story, the creatures, and the cards read naturally.

#### Acceptance Criteria

1. THE Prompt_Set SHALL instruct the AI to write Lifeform names, descriptions, and Traits in English.
2. THE Prompt_Set SHALL instruct the AI to write adventure scene titles, body text, and the three choices in English.
3. THE Prompt_Set SHALL instruct the AI to write Card names, flavor text, and Skill names and descriptions in English.
4. THE Prompt_Set SHALL write its instructions in English or in a form that makes the AI output English, and SHALL keep the required JSON output structure unchanged.
5. THE Prompt_Set SHALL instruct the AI to return Element values as Element_Ids and Trait values as Trait_Ids from a stated list.
6. WHEN the AI returns an Element, a Stage, or a Trait that is not in the allowed identifier list, THE API_Server SHALL replace it with a valid identifier or use the fallback data.
7. WHEN the AI returns a response that `extractJson` cannot parse, THE API_Server SHALL return the English fallback data with `_fallback: true` and HTTP status 200.
8. WHEN the Skill effect of AI-generated Skill text differs from the effect of the Card, THE Game SHALL use the English default Skill name and description from the Display_Name_Table.
9. THE Prompt_Set SHALL keep the image prompts in English.

### Requirement 9: English API errors and fallback messages

**User Story:** As a judge, I want error messages from the server to be in English, so that failures are understandable.

#### Acceptance Criteria

1. IF an API request is invalid, THEN THE API_Server SHALL return an error message in English.
2. IF a Bedrock call fails, THEN THE API_Server SHALL return the English fallback data with `_fallback: true`.
3. IF the Game fails to call the API_Server, THEN THE Game SHALL use the English Mock_Data and show any related message in English.

### Requirement 10: Page metadata

**User Story:** As a judge, I want the browser tab and page language to be English, so that the page is correctly identified.

#### Acceptance Criteria

1. THE `index.html` SHALL set the `lang` attribute of the `html` element to `en`.
2. THE `index.html` SHALL set the page `title` to an English game title.
3. WHERE `index.html` contains a meta description, THE `index.html` SHALL write that description in English.

### Requirement 11: Layout tolerance for longer English text

**User Story:** As a judge, I want the layout to stay intact with English text, so that I can read and press every control.

#### Acceptance Criteria

1. WHEN English text is longer than the former Japanese text, THE Game SHALL wrap or truncate the text inside its container and SHALL keep buttons, cards, and panels inside the viewport.
2. THE Game SHALL render every button label fully visible or with a tooltip that shows the full label.
3. WHILE the viewport width is 360 px or larger, THE Game SHALL show the Card, the Lifeform panel, and the choice buttons without horizontal page scrolling.
4. WHEN an AI-generated Card name, Lifeform name, or Skill description is long, THE CardViewer SHALL wrap the text or truncate it with an ellipsis and SHALL keep the card frame size.
5. THE Game SHALL use a font stack in `index.css` that renders Latin text clearly, in the `--font-base` and `--font-title` variables.

### Requirement 12: No Japanese text remains in Mock_Mode play

**User Story:** As a judge, I want to play a full chapter in mock mode without seeing any Japanese, so that I can evaluate the game fully in English.

#### Acceptance Criteria

1. WHILE the Game runs in Mock_Mode, THE Game SHALL show no Japanese_Text in Player_Visible_Text on any Scene from the title screen to the clearing of one chapter.
2. WHEN a player plays one full chapter in Mock_Mode (title, encounter, four adventure scenes, one battle, result, evolution, and town), THE Game SHALL complete the flow without a missing text, an `undefined` label, or an empty display name.
3. WHEN a player recruits a companion in TownScene, THE Game SHALL show the encounter, the party select, and the release confirmation in English.
4. WHEN a player loads the Game with no Save_Data, THE Game SHALL show a title screen in English.
5. THE source files under `src/` and `server/` SHALL contain no Japanese_Text in string literals or JSX text, except for text in comments.
6. FOR ALL elements, stages, traits, rarities, and skill effects defined by the Game, looking up the display name SHALL return a non-empty string that contains no Japanese_Text.

### Requirement 13: Documentation consistency

**User Story:** As a developer, I want the project documentation to match the English game, so that the next developer is not misled by identifier names.

#### Acceptance Criteria

1. THE steering file `.kiro/steering/product.md` SHALL describe Elements, Stages, and Traits by their identifiers and English display names.
2. THE steering file `.kiro/steering/structure.md` SHALL describe the domain value rule as English identifiers with display names in the Display_Name_Table.
3. THE steering file `.kiro/steering/product.md` SHALL state the new Save_Version.
4. THE steering file `.kiro/steering/product.md` SHALL describe the maintenance screen as a general "temporarily unavailable" message without operating hours.
5. THE steering file `.kiro/steering/tech.md` SHALL list Vitest, fast-check, and the `npm test` command, and SHALL no longer state that no test setup exists.

### Requirement 14: Automated tests

**User Story:** As a developer, I want automated tests for the localization rules, so that regressions in identifiers, display names, and save data are caught without manual play.

#### Acceptance Criteria

1. THE `package.json` SHALL list `vitest` and `fast-check` in `devDependencies`.
2. THE `package.json` SHALL define the script `"test": "vitest run"`.
3. WHERE a test needs `localStorage`, THE Test_Suite SHALL run that test in a jsdom or happy-dom environment, and SHALL run tests of pure functions in the default environment.
4. THE Test_Suite SHALL contain one Property_Test for each Correctness_Property.
5. THE Test_Suite SHALL verify that `determineElement` returns an Element_Id for all stats within 10 to 100, and that its decision order and thresholds match those defined before the change.
6. THE Test_Suite SHALL verify that the Display_Name_Table returns a non-empty string without Japanese_Text for every defined identifier, and returns the identifier itself for an unknown identifier.
7. THE Test_Suite SHALL verify that `loadGame` ignores Save_Data with a version lower than the Save_Version and Save_Data that cannot be parsed.
8. THE Test_Suite SHALL verify that no string literal or JSX text in `src/` and `server/` contains Japanese_Text, ignoring comments.
9. WHEN `npm test` runs, THE Test_Suite SHALL complete without starting a development server, calling the API_Server, or calling Amazon Bedrock.
10. IF a Property_Test fails, THEN THE Test_Suite SHALL report the failing input generated by fast-check.
