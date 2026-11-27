/** Prompt templates sent to Bedrock */

export function buildLifeformPrompt() {
  return `You are a creature designer for a gentle, family-friendly fantasy adventure game.
Create one unique AI lifeform that will become the player's companion.
Give it a name of 1 to 2 words that sounds like a classic English-language fantasy name (for example "Elowen" or "Brightfern").
Describe its appearance in 2 to 3 poetic, warm sentences.

Output format (JSON only, no explanation):
{
  "name": "Fantasy-style English name",
  "appearance": "Description of its appearance"
}`
}

export function buildScenePrompt({ sceneIndex, lifeform, previousChoices, chapter, destination }) {
  const prevText = previousChoices?.length
    ? previousChoices.map(p => `Scene ${p.sceneId + 1}: chose "${p.chosenText}"`).join('; ')
    : 'None'

  return `You are the storyteller of a gentle, family-friendly fantasy text adventure game.
Write scene ${sceneIndex + 1} using the conditions below. Write everything in English.
${chapter ? `This is chapter ${chapter} of the journey. ` : ''}${destination ? `The setting is "${destination}". Reflect it in the scenery.` : ''}

[AI lifeform]
- Name: ${lifeform.name}
- Traits: ${lifeform.traits?.join(', ') || 'None'}
- Previous choices: ${prevText}

[Rules]
- The narrative is 80 to 120 words of calm, natural English
- Offer exactly 3 choices, each with a different direction (brave / wise / swift / bond / cautious / wild)
- Naturally reflect the previous choices in the story
- Each choice "type" must be exactly one of: brave, wise, swift, bond, cautious, wild
- Keep the tone warm and adventurous, suitable for all ages

Output format (JSON only):
{
  "title": "Scene title (up to 5 words)",
  "narrative": "Story text",
  "choices": [
    { "id": "a", "text": "Choice text", "type": "one of brave/wise/swift/bond/cautious/wild" },
    { "id": "b", "text": "Choice text", "type": "one of brave/wise/swift/bond/cautious/wild" },
    { "id": "c", "text": "Choice text", "type": "one of brave/wise/swift/bond/cautious/wild" }
  ]
}`
}

export function buildCardPrompt({ lifeform, adventureSummary }) {
  const dominantStat = Object.entries(lifeform.stats ?? {})
    .sort(([, a], [, b]) => b - a)[0]?.[0] ?? 'bond'
  const statLabel = { power: 'Power', speed: 'Speed', wisdom: 'Wisdom', bond: 'Bond' }

  return `You are a card writer for a fantasy trading card game.
Based on the adventure record below, write the text for a card. Write everything in English.

[AI lifeform]
- Name: ${lifeform.name}
- Traits: ${lifeform.traits?.join(', ') || 'None'}
- Element: ${lifeform.element ?? 'undecided'} (element ids are: fire, water, wind, earth, light, dark)
- Highest stat: ${statLabel[dominantStat] ?? dominantStat}

[Adventure summary]
${adventureSummary}

[Rules]
- The card name is 2 to 4 words (for example "Stormwalker Exia")
- The flavor text is one poetic sentence, wrapped in double quotes
- The skill name is 2 to 3 words and sounds memorable
- The skill description is one short sentence
- Keep the tone gentle and family-friendly
- If you mention the element or traits in the text, use only these ids: element is one of fire, water, wind, earth, light, dark; trait is one of brave, wise, swift, bond, cautious, wild

Output format (JSON only):
{
  "cardName": "Card name",
  "flavorText": "\"Flavor text\"",
  "skillName": "Skill name",
  "skillDescription": "Skill description"
}`
}
/** Maximum number of characters of the body put into the illustration prompt (cut because a body that is too long scatters the picture) */
const MAX_ILLUSTRATION_NARRATIVE_CHARS = 800

/**
 * Prompt for an adventure scene illustration. Based on the scene title and body.
 * The scene specification (title, body) goes first, and the partner appearance, element, and art style come after (so that the picture fits the scene).
 * The image comes back as 1:1, so the closing instruction makes the subject sit in the center so that it remains even if cropped to a wide frame.
 */
export function buildIllustrationPrompt({ sceneTitle, narrative, lifeformAppearance, element } = {}) {
  const title = String(sceneTitle ?? '').trim()
  const story = String(narrative ?? '').trim().slice(0, MAX_ILLUSTRATION_NARRATIVE_CHARS)
  const hero = String(lifeformAppearance ?? '').trim() || 'a glowing ethereal being'
  return [
    title && `scene "${title}"`,
    story && `scene description: ${story}`,
    `featuring ${hero}`,
    element && `${element} element magic`,
    'Fantasy storybook illustration',
    'glowing energy, adventurous atmosphere, gentle and family-friendly, anime style, vibrant colors, detailed background, subject centered so the image can be cropped to a wide frame',
  ].filter(Boolean).join(', ')
}

export function buildCardImagePrompt({ lifeformAppearance, element, traits }) {
  const traitText = traits?.join(', ') ?? ''
  return `Trading card game character art, ${lifeformAppearance ?? 'glowing ethereal being'}, ${element ?? 'magic'} element, traits: ${traitText}, full body portrait, dramatic lighting, fantasy RPG style, highly detailed, portrait orientation, clean background`
}
