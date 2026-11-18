/** Bedrockへ送るプロンプトテンプレート群 */

export function buildLifeformPrompt() {
  return `あなたはファンタジーゲームのAI生命体デザイナーです。
以下のJSONフォーマットで、ユニークなAI生命体を1体生成してください。
名前は2〜5文字のカタカナ、外見は詩的な日本語で2〜3文で表現してください。

出力形式（JSONのみ、説明文不要）:
{
  "name": "カタカナの名前",
  "appearance": "外見の説明文"
}`
}

export function buildScenePrompt({ sceneIndex, lifeform, previousChoices, chapter, destination }) {
  const prevText = previousChoices?.length
    ? previousChoices.map(p => `シーン${p.sceneId + 1}: 「${p.chosenText}」を選択`).join('、')
    : 'なし'

  return `あなたはテキストアドベンチャーゲームのストーリーテラーです。
以下の条件でシーン${sceneIndex + 1}を生成してください。
${chapter ? `これは冒険の第${chapter}章です。` : ''}${destination ? `舞台は「${destination}」です。情景描写に反映してください。` : ''}

【AI生命体】
- 名前: ${lifeform.name}
- 特徴: ${lifeform.traits?.join('、') || 'なし'}
- 前回までの選択: ${prevText}

【ルール】
- ナラティブは200〜300文字の日本語
- 選択肢は3つ、それぞれ異なる方向性（勇敢/知的/素早い/絆/慎重/野生）
- 前回の選択内容を自然にストーリーに反映させる
- typeは以下のいずれか: brave / wise / swift / bond / cautious / wild

出力形式（JSONのみ）:
{
  "title": "シーンのタイトル（10文字以内）",
  "narrative": "ストーリーテキスト",
  "choices": [
    { "id": "a", "text": "選択肢テキスト", "type": "タイプ" },
    { "id": "b", "text": "選択肢テキスト", "type": "タイプ" },
    { "id": "c", "text": "選択肢テキスト", "type": "タイプ" }
  ]
}`
}

export function buildCardPrompt({ lifeform, adventureSummary }) {
  const dominantStat = Object.entries(lifeform.stats ?? {})
    .sort(([, a], [, b]) => b - a)[0]?.[0] ?? 'bond'
  const statLabel = { power: '力', speed: '速さ', wisdom: '知恵', bond: '絆' }

  return `あなたはトレーディングカードゲームのカードライターです。
以下の冒険の記録をもとに、カードのテキストを生成してください。

【AI生命体】
- 名前: ${lifeform.name}
- 特徴: ${lifeform.traits?.join('、') || 'なし'}
- 属性: ${lifeform.element ?? '未定'}
- 最も高いパラメータ: ${statLabel[dominantStat] ?? dominantStat}

【冒険のまとめ】
${adventureSummary}

【ルール】
- カード名は「形容詞 + の + 名前」形式（例: 嵐渡りのエクシア）
- フレーバーテキストは20〜40文字の詩的な一文（「」で囲む）
- スキル名は4〜8文字の印象的な名前
- スキル説明は30文字以内

出力形式（JSONのみ）:
{
  "cardName": "カード名",
  "flavorText": "「フレーバーテキスト」",
  "skillName": "スキル名",
  "skillDescription": "スキル説明文"
}`
}

export function buildIllustrationPrompt({ sceneTitle, chosenText, lifeformAppearance, element }) {
  return `Fantasy illustration, ${lifeformAppearance ?? 'glowing ethereal being'}, ${sceneTitle} scene, ${chosenText}, glowing energy, adventurous atmosphere, anime style, vibrant colors, detailed background, 16:9 aspect ratio, ${element ?? ''} element magic`
}

export function buildCardImagePrompt({ lifeformAppearance, element, traits }) {
  const traitText = traits?.join(', ') ?? ''
  return `Trading card game character art, ${lifeformAppearance ?? 'glowing ethereal being'}, ${element ?? 'magic'} element, traits: ${traitText}, full body portrait, dramatic lighting, fantasy RPG style, highly detailed, portrait orientation, clean background`
}
