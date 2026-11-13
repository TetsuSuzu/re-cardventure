// サーバー側モックデータ（src/systems/mockData.js と同一内容）
// Docker ビルドコンテキストを server/ に限定するため、コピーして保持する。
// フロント側を変更したらこちらも同期すること。
// モックデータ: API未接続時に使用

export const MOCK_LIFEFORMS = [
  {
    id: 'mock-lf-1',
    name: 'エクシア',
    appearance: '青白い光を纏う、半透明な存在。瞳は夜空の星のように輝いている。',
    stats: { power: 50, speed: 50, wisdom: 50, bond: 50 },
    traits: [],
    element: null,
    avatarUrl: null,
  },
  {
    id: 'mock-lf-2',
    name: 'ルーナ',
    appearance: '銀色の霧に包まれた小さな存在。月明かりを受けると体が淡く輝く。',
    stats: { power: 40, speed: 60, wisdom: 60, bond: 40 },
    traits: [],
    element: null,
    avatarUrl: null,
  },
  {
    id: 'mock-lf-3',
    name: 'ヴェルト',
    appearance: '大地の色をした、どっしりとした体格のAI生命体。目に宿る炎が意志の強さを示す。',
    stats: { power: 70, speed: 30, wisdom: 40, bond: 60 },
    traits: [],
    element: null,
    avatarUrl: null,
  },
]

export const MOCK_SCENES = [
  {
    sceneId: 0,
    title: '嵐の夜',
    narrative:
      '暗雲立ち込める夜、激しい雨の中でエクシアと出会った。行く手には増水した川が立ちはだかっている。対岸には光が見える——目的地はあそこだ。エクシアは不安そうに川の流れを見つめ、あなたの判断を待っている。',
    choices: [
      { id: 'a', text: '川を迂回して安全な浅瀬を探す', type: 'cautious' },
      { id: 'b', text: '大木を倒して橋にする', type: 'brave' },
      { id: 'c', text: 'エクシアに方法を考えてもらう', type: 'bond' },
    ],
  },
  {
    sceneId: 1,
    title: '霧の森',
    narrative:
      '翌朝、二人は深い霧に包まれた森に踏み込んだ。木々の間から奇妙な音が聞こえ、方角さえも失われていく。エクシアは「何かが近くにいる」とささやいた。焦りとともに、選択の時が来た。',
    choices: [
      { id: 'a', text: '霧の中を全速力で突き抜ける', type: 'swift' },
      { id: 'b', text: 'エクシアの感覚を信じてゆっくり進む', type: 'bond' },
      { id: 'c', text: '木に登って全体の地形を把握する', type: 'wise' },
    ],
  },
  {
    sceneId: 2,
    title: '廃墟の塔',
    narrative:
      '森を抜けると、崩れかけた石の塔が現れた。内部に何かが隠されているようで、エクシアが反応している。しかし今にも崩れそうな危うさがある。時間は限られていた。',
    choices: [
      { id: 'a', text: '危険を承知で塔の中へ踏み込む', type: 'brave' },
      { id: 'b', text: '外から慎重に手がかりを探す', type: 'wise' },
      { id: 'c', text: '先を急ぐ。塔には近づかない', type: 'cautious' },
    ],
  },
  {
    sceneId: 3,
    title: '最後の試練',
    narrative:
      '目的地の目前、巨大な岩が道を完全に塞いでいた。エクシアが静かに体を光らせ始める。長い旅の終わりが近い——これが最後の試練だ。あなたとエクシアはどう立ち向かうか。',
    choices: [
      { id: 'a', text: 'エクシアと力を合わせて岩を砕く', type: 'bond' },
      { id: 'b', text: '全力で岩を力ずくで退かす', type: 'wild' },
      { id: 'c', text: '岩の弱点を冷静に分析して崩す', type: 'wise' },
    ],
  },
]

export const MOCK_CPU_CARDS = [
  {
    id: 'cpu-1',
    name: '鉄壁のゴーレム',
    element: '土',
    rarity: 'R',
    hp: 150,
    atk: 40,
    def: 70,
    spd: 20,
    skill: {
      name: '岩盤防御',
      effect: 'wisdom_barrier',
      description: '被ダメージを1ターン半減する。',
    },
    flavorText: '「動かぬものこそ、最強。」',
    imageUrl: null,
  },
  {
    id: 'cpu-2',
    name: '風刃のシルフ',
    element: '風',
    rarity: 'SR',
    hp: 90,
    atk: 80,
    def: 30,
    spd: 95,
    skill: {
      name: '疾風連撃',
      effect: 'speed_boost',
      description: '素早さが2ターン大幅にアップする。',
    },
    flavorText: '「風より速く、刃より鋭く。」',
    imageUrl: null,
  },
  {
    id: 'cpu-3',
    name: '炎帝フレイア',
    element: '炎',
    rarity: 'SR',
    hp: 110,
    atk: 90,
    def: 40,
    spd: 65,
    skill: {
      name: '業火の奔流',
      effect: 'power_strike',
      description: '防御を半分貫く強烈な一撃を放つ。',
    },
    flavorText: '「燃え尽きるまで、前へ。」',
    imageUrl: null,
  },
]
