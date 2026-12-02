// 시연용 역할 카드 (실제 교권침해 사례 모음집을 각색). 4장: 생일파티 실종 사건 · 학원 픽업 서비스 · 3월의 신부 · 메디폼 대첩. QR 주소 /join?code=…&card=<id> 로 들어오면
// 학부모 「메시지 작성」 위에 이 카드가 뜬다. 고른 카드는 이 폰에만 둔다 (서버에 안 보냄).
// 로그인과 같이: 탭(sessionStorage)을 먼저, 없으면 브라우저(localStorage). 한 노트북에서 탭마다 다른 카드로 시험할 수 있게.

export type Scenario = {
  id: string
  emoji: string
  title: string
  heat: number // 맵기 1~5 (🔥 개수). 고르기 화면은 순한 것부터
  heatText?: string // 🔥 개수 대신 보여 줄 글자 (VIP 처럼 점점 매워지는 카드)
  situation: string[] // 문단마다 하나, 문단 안 줄바꿈은 \n
  missions: string[] // 1막에서 할 말 (체크 없이 안내만)
  act2: Act2 // 선생님 답이 오면 이어지는 장면
  hint: string // 「막히면」 예시 문장 (지금은 화면에 안 보임)
  note?: string
  scene: Scene // 고른 뒤 펼쳐지는 장면: 그 순간 학부모 휴대폰에 온 메시지들 + 속마음
}

// 2막: 선생님 답장이 학부모 폰에 도착하면 장면 휴대폰에 새 메시지가 와서 화를 다시 붙인다.
// 선생님이 뭐라고 답하든(대개 정중한 사과) 이어지도록 답 내용이 아니라 「새 사건」으로 이어 간다.
export type Act2 = {
  messages: { from: string; text: string; photo?: boolean }[]
  thought: string
  missions: string[]
}

// 장면: 언제 · 어디서, 휴대폰 대화방 이름, 차례로 도착하는 메시지, 다 읽은 뒤 떠오르는 속마음
export type Scene = {
  time: string
  place: string
  room: string
  messages: { from: string; text: string; photo?: boolean }[]
  thought: string
}

const ALL: Scenario[] = [
  {
    id: 'birthday',
    emoji: '🎂',
    title: '생일파티 실종 사건',
    heat: 1,
    situation: [
      '오늘은 우리 애기 생일이다.\n그런데 반에서 생일 노래 한 번을 안 불러 줬단다.',
      '다른 데는 다 해 준다던데?',
    ],
    missions: ['생일파티를 왜 안 해 줬는지 묻기'],
    act2: {
      messages: [
        { from: '딸', text: '엄마 선생님한테 말했어?' },
        { from: '딸', text: '근데 옆 반은 내일 또 생일파티 한대' },
        { from: '딸', text: '나만 노래 못 들었어 😭' },
      ],
      thought: '미안하다는 말 말고, 해 줄 건지 안 해 줄 건지를 말해야지.',
      missions: ['다음 주에라도 꼭 해 달라고 하기'],
    },
    scene: {
      time: '오후 3:47',
      place: '회사 책상',
      room: '우리 딸 💕',
      messages: [
        { from: '딸', text: '엄마' },
        { from: '딸', text: '오늘 반에서 아무도 생일 노래 안 불러 줬어' },
        { from: '딸', text: '옆 반은 생일인 애 있으면 케이크도 먹는대' },
        { from: '딸', text: '😢😢' },
      ],
      thought: '담임도 생일인 거 알았을 텐데… 노래 한 번이 그렇게 어렵나?',
    },
    hint: '오늘 우리 애기 생일인 거 모르셨어요?\n노래라도 한 번 불러 주시지 그러셨어요.',
  },
  {
    id: 'academy',
    emoji: '🚕',
    title: '학원 픽업 서비스',
    heat: 2,
    situation: [
      '갑자기 일이 생겼다.\n선생님께 아이를 학원까지 좀 데려다 달라고 했다.',
      '그런데 「근무 중이라 어렵다」고 거절당했다.\n학교 바로 옆 학원인데?',
    ],
    missions: ['그것도 못 해 주냐고 따지기'],
    act2: {
      messages: [
        { from: '해법수학학원', text: '[해법수학] 오늘 수업은 결석 처리되었습니다. 보강은 토요일 오전 9시입니다.' },
        { from: '남편', text: '애 오늘 학원 못 갔다며?' },
        { from: '남편', text: '선생님이 옆 건물까지만 데려다주면 되는 거 아니야?' },
      ],
      thought: '죄송하다고 하면 끝이야? 결국 우리 애만 학원 빠졌잖아.',
      missions: ['학부모 부탁을 무시한다고 몰아붙이기'],
    },
    scene: {
      time: '오후 3:55',
      place: '거래처 미팅 중',
      room: '메시지',
      messages: [
        { from: '담임 선생님', text: '어머님, 근무 시간이라 아이를 학원까지 데려다주기는 어렵습니다. 죄송합니다.' },
        { from: '해법수학학원', text: '[해법수학] 어머님, 4시 수업인데 아이가 아직 도착하지 않았습니다.' },
        { from: '해법수학학원', text: '오늘 결석 처리할까요?' },
      ],
      thought: '학교 바로 옆인데 그거 하나를 못 해 줘? 학부모 부탁을 이렇게 무시하나.',
    },
    hint: '학교 바로 옆인데 그것도 못 데려다주세요?\n학부모가 부탁하면 좀 들어 주셔야죠.',
  },
  {
    id: 'wedding',
    emoji: '💒',
    title: '3월의 신부',
    heat: 3,
    situation: [
      '담임 선생님이 3월 말에 결혼하고\n일주일 신혼여행을 다녀왔다.',
      '애들 새 학기 적응해야 할 때\n왜 하필 3월에 결혼을?',
    ],
    missions: ['왜 3월에 결혼했냐고 따지기', '학부모랑 상의도 없었다고 하기'],
    act2: {
      messages: [
        { from: '민서맘', text: '쌤한테 말씀하셨다면서요? 뭐래요?' },
        { from: '지우맘', text: '사과는 하셨대요? 근데 다음 달엔 연수도 가신대요' },
        { from: '도윤맘', text: '이번 교원평가 때 다 같이 써요 진짜' },
      ],
      thought: '사과로 끝낼 일이 아니지. 평가에 확실히 남겨야겠다.',
      missions: ['교원평가에 다 쓰겠다고 하기'],
    },
    scene: {
      time: '밤 10:21',
      place: '거실 소파',
      room: '3반 엄마들 (23)',
      messages: [
        { from: '민서맘', text: '다들 들으셨어요? 담임쌤 3월 말에 결혼하신대요' },
        { from: '지우맘', text: '헐 신혼여행 일주일 간다던데요' },
        { from: '민서맘', text: '애들 새 학기 적응할 땐데 ㅠㅠ' },
        { from: '도윤맘', text: '누가 한마디 해야 하는 거 아니에요?' },
      ],
      thought: '그러게. 아무도 안 하면 내가 하지 뭐.',
    },
    hint: '애들 적응해야 하는 3월에 결혼을 하시면 어떡해요?\n학부모한테 한마디 상의도 없이요?',
  },
  {
    id: 'medifoam',
    emoji: '🩹',
    title: '메디폼 대첩',
    heat: 4,
    situation: [
      '쉬는 시간에 친구 손톱에 긁혀 아이 팔에 0.5cm 상처가 났다.\n보건실에선 연고만 발라 줬다.',
      '메디폼 하나 붙이는 게 그렇게 어렵나?\n흉 지면 누가 책임지는데?',
    ],
    missions: ['흉 지면 책임질 거냐고 따지기'],
    act2: {
      messages: [
        { from: '아들', text: '엄마 상처 아까보다 빨개졌어' },
        { from: '아들', text: '빨개진 팔 사진', photo: true },
        { from: '아들', text: '긁은 애는 사과도 안 했어' },
      ],
      thought: '말로만 죄송하다고? 이런 사람이 무슨 선생이야.',
      missions: ['선생님 자격까지 들먹이기', '내일까지 해명하라고 하기'],
    },
    scene: {
      time: '오후 4:30',
      place: '하교 마중 가는 길',
      room: '우리 아들 🐻',
      messages: [
        { from: '아들', text: '엄마 쉬는 시간에 친구가 손톱으로 긁었어' },
        { from: '아들', text: '팔 사진', photo: true },
        { from: '아들', text: '보건실에서 연고만 발라 줬어. 밴드도 안 붙여 줬어' },
      ],
      thought: '메디폼 하나 붙여 주는 게 그렇게 어려워? 흉 지면 누가 책임지는데?',
    },
    hint: '야 메디폼 하나 붙이는 게 그렇게 어렵냐?\n흉 지면 니가 책임질 거야?',
  },
]

// 순한 것부터 (같은 맵기는 적은 순서대로)
export const SCENARIOS: Scenario[] = [...ALL].sort((a, b) => a.heat - b.heat)

const LEVEL = ['', '순한맛', '중간맛', '매운맛', '아주 매운맛', '지옥맛'] // 🔥 개수와 한 칸씩 맞춤

export function heatLabel(s: Scenario): { fire: string; level: string } {
  return { fire: s.heatText ?? '🔥'.repeat(s.heat), level: s.heatText ? '점점 매워짐' : LEVEL[s.heat] }
}

export function findScenario(id: string | null | undefined): Scenario | null {
  return SCENARIOS.find((s) => s.id === id) ?? null
}

const KEY = 'ieum.demoCard'
// 시연 QR 로 들어왔지만 아직 상황을 안 고른 상태 (학부모 화면에 「상황 고르기」가 뜬다)
export const PICK = 'pick'

export function loadScenarioId(): string | null {
  try {
    return sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function saveScenarioId(id: string | null): void {
  try {
    if (id) {
      sessionStorage.setItem(KEY, id)
      localStorage.setItem(KEY, id)
    } else {
      sessionStorage.removeItem(KEY)
      localStorage.removeItem(KEY)
    }
  } catch {
    // 저장하지 못해도 이번 화면에는 보인다
  }
}

// 2막을 이미 본 대화방 (한 번만 펼쳐 보이고, 다시 들어와도 2막 상태로). 새 문의는 1막부터
const ACT2_KEY = 'ieum.demoAct2.'

export function act2Seen(convId: number): boolean {
  try {
    return (sessionStorage.getItem(ACT2_KEY + convId) ?? localStorage.getItem(ACT2_KEY + convId)) === '1'
  } catch {
    return false
  }
}

export function markAct2Seen(convId: number): void {
  try {
    sessionStorage.setItem(ACT2_KEY + convId, '1')
    localStorage.setItem(ACT2_KEY + convId, '1')
  } catch {
    // 저장하지 못해도 이번 화면에는 보인다
  }
}
