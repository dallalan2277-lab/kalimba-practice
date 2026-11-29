(function () {
  "use strict";

  window.KALIMBA_CATEGORIES = [
    { key: "all", label: "전체" },
    { key: "basic", label: "1단계 기초" },
    { key: "ost", label: "음플릭스 OST" },
    { key: "extra", label: "추천 확장곡" },
    { key: "guide", label: "기초 강좌" },
    { key: "todo", label: "미완료" }
  ];

  window.KALIMBA_SONGS = [
    {
      slug: "nabiya",
      id: "gtR9AbMLksI",
      channel: "음플릭스",
      title: "나비야",
      category: "basic",
      order: 1,
      uploadRank: 6,
      durationSec: 204,
      introEndSec: 8,
      endSec: 192,
      subtitle: "1단계 연습곡 · 독일 민요",
      keyRange: "1(도) ~ 5(솔)",
      tip: "오른손 5(솔)·3(미)과 왼손 4(파)·2(레)를 번갈아 튕기며 엄지 교차 감각을 익혀요.",
      sections: [
        { label: "1. 아주 느리게", startSec: 8, endSec: 76, kind: "slow" },
        { label: "2. 조금 느리게", startSec: 76, endSec: 136, kind: "medium" },
        { label: "3. 원래 빠르기", startSec: 136, endSec: 184, kind: "normal" }
      ]
    },
    {
      slug: "airplane",
      id: "VcaaiYxRcUg",
      channel: "음플릭스",
      title: "비행기",
      category: "basic",
      order: 2,
      uploadRank: 5,
      durationSec: 125,
      introEndSec: 8,
      endSec: 109,
      subtitle: "1단계 연습곡 · 순차 진행 익히기",
      keyRange: "1(도) ~ 5(솔)",
      tip: "3(미)-2(레)-1(도)-2(레)-3(미)에서 오른손·왼손 엄지가 물 흐르듯 이어지게 연주해요.",
      sections: [
        { label: "1. 아주 느리게", startSec: 8, endSec: 48, kind: "slow" },
        { label: "2. 조금 느리게", startSec: 48, endSec: 79, kind: "medium" },
        { label: "3. 원래 빠르기", startSec: 79, endSec: 105, kind: "normal" }
      ]
    },
    {
      slug: "twinkle",
      id: "QIkWxoMDqHE",
      channel: "음플릭스",
      title: "작은 별",
      category: "basic",
      order: 3,
      uploadRank: 4,
      durationSec: 164,
      introEndSec: 8,
      endSec: 146,
      subtitle: "1단계 연습곡 · 6(라) 건반 확장",
      keyRange: "1(도) ~ 6(라)",
      tip: "중앙 1(도)에서 오른쪽 5(솔), 왼쪽 6(라)으로 넓게 건너뛰는 위치를 눈으로 먼저 익혀요.",
      sections: [
        { label: "1. 아주 느리게", startSec: 8, endSec: 64, kind: "slow" },
        { label: "2. 조금 느리게", startSec: 64, endSec: 107, kind: "medium" },
        { label: "3. 원래 빠르기", startSec: 107, endSec: 144, kind: "normal" }
      ]
    },
    {
      slug: "ode-to-joy",
      id: "jWlZwPRIlNE",
      channel: "음플릭스",
      title: "환희의 송가",
      category: "basic",
      order: 4,
      uploadRank: 3,
      durationSec: 204,
      introEndSec: 8,
      endSec: 186,
      subtitle: "1단계 연습곡 · 베토벤 교향곡 제9번",
      keyRange: "1(도) ~ 5(솔)",
      tip: "일정한 4분음표 박자를 흔들리지 않게 유지하며 끝까지 고른 소리를 내 보세요.",
      sections: [
        { label: "1. 아주 느리게", startSec: 8, endSec: 80, kind: "slow" },
        { label: "2. 조금 느리게", startSec: 80, endSec: 135, kind: "medium" },
        { label: "3. 원래 빠르기", startSec: 135, endSec: 184, kind: "normal" }
      ]
    },
    {
      slug: "london-bridge",
      id: "i4zgRQXVjSQ",
      channel: "음플릭스",
      title: "런던 다리",
      category: "basic",
      order: 5,
      uploadRank: 2,
      durationSec: 125,
      introEndSec: 8,
      endSec: 107,
      subtitle: "1단계 연습곡 · 영국 민요",
      keyRange: "1(도) ~ 6(라)",
      tip: "길고 짧은 점음표 리듬에 맞춰 타일이 기준선에 닿는 순간을 정확히 노려 튕겨요.",
      sections: [
        { label: "1. 아주 느리게", startSec: 8, endSec: 47, kind: "slow" },
        { label: "2. 조금 느리게", startSec: 47, endSec: 79, kind: "medium" },
        { label: "3. 원래 빠르기", startSec: 79, endSec: 105, kind: "normal" }
      ]
    },
    {
      slug: "old-macdonald",
      id: "tkRcUspxkX8",
      channel: "음플릭스",
      title: "할아버지의 농장",
      category: "basic",
      order: 6,
      uploadRank: 1,
      durationSec: 116,
      introEndSec: 8,
      endSec: 98,
      subtitle: "1단계 연습곡 · 미국 민요",
      keyRange: "1(도) ~ 6(라)",
      tip: "같은 음을 연속으로 튕길 때 손톱 끝으로 가볍고 탄력 있게 튕겨 울림을 살려요.",
      sections: [
        { label: "1. 아주 느리게", startSec: 8, endSec: 42, kind: "slow" },
        { label: "2. 조금 느리게", startSec: 42, endSec: 73, kind: "medium" },
        { label: "3. 원래 빠르기", startSec: 73, endSec: 96, kind: "normal" }
      ]
    },
    {
      slug: "suzume",
      id: "bFXVRCF3mA8",
      channel: "음플릭스",
      title: "스즈메",
      category: "ost",
      order: 7,
      uploadRank: 8,
      durationSec: 235,
      introEndSec: 7,
      endSec: 231,
      subtitle: "스즈메의 문단속 OST · 단선율 & MR",
      keyRange: "단선율 · 반주(MR)",
      tip: "단선율 타일로 선율을 익힌 뒤, 반주만(MR) 구간에서 타일 도움 없이 실전 연주에 도전해 보세요.",
      sections: [
        { label: "단선율 연주", startSec: 7, endSec: 121, kind: "normal" },
        { label: "반주만 (MR)", startSec: 121, endSec: 231, kind: "mr" }
      ]
    },
    {
      slug: "grandfather-clock",
      id: "ujl4oVqk9TA",
      channel: "음플릭스",
      title: "할아버지의 낡은 시계",
      category: "ost",
      order: 8,
      uploadRank: 15,
      durationSec: 429,
      introEndSec: 6,
      endSec: 410,
      subtitle: "미국 가곡 · 단선율 & 글리산도",
      keyRange: "단선율 · 글리산도 · MR",
      tip: "단선율 완주 후 이웃한 건반을 엄지로 부드럽게 훑는 글리산도 주법에 도전해 보세요.",
      sections: [
        { label: "단선율 (EASY)", startSec: 6, endSec: 83, kind: "slow" },
        { label: "단선율 부분 연습", startSec: 83, endSec: 104, kind: "drill" },
        { label: "글리산도 (NORMAL)", startSec: 104, endSec: 183, kind: "normal" },
        { label: "글리산도 부분 연습", startSec: 183, endSec: 222, kind: "drill" },
        { label: "보너스 연주", startSec: 222, endSec: 260, kind: "normal" },
        { label: "단선율 MR", startSec: 260, endSec: 338, kind: "mr" },
        { label: "글리산도 MR", startSec: 338, endSec: 410, kind: "mr" }
      ]
    },
    {
      slug: "always-with-me",
      id: "fY-oO82uyyQ",
      channel: "음플릭스",
      title: "언제나 몇 번이라도",
      category: "ost",
      order: 9,
      uploadRank: 13,
      durationSec: 445,
      introEndSec: 6,
      endSec: 430,
      subtitle: "센과 치히로의 행방불명 OST",
      keyRange: "단선율 · 글리산도 · MR",
      tip: "왈츠풍 3박자 흐름을 느끼며 어려운 도약 구간은 '부분 연습' 구간 반복으로 먼저 익혀요.",
      sections: [
        { label: "단선율 (EASY)", startSec: 6, endSec: 83, kind: "slow" },
        { label: "단선율 부분 연습", startSec: 83, endSec: 104, kind: "drill" },
        { label: "글리산도 (NORMAL)", startSec: 104, endSec: 183, kind: "normal" },
        { label: "글리산도 부분 연습", startSec: 183, endSec: 222, kind: "drill" },
        { label: "보너스 연주", startSec: 222, endSec: 260, kind: "normal" },
        { label: "단선율 MR", startSec: 260, endSec: 338, kind: "mr" },
        { label: "글리산도 MR", startSec: 338, endSec: 430, kind: "mr" }
      ]
    },
    {
      slug: "edelweiss",
      id: "vWDCLZZhHcA",
      channel: "음플릭스",
      title: "에델바이스",
      category: "ost",
      order: 10,
      uploadRank: 12,
      durationSec: 616,
      introEndSec: 6,
      endSec: 601,
      subtitle: "사운드 오브 뮤직 OST · 3단계 편곡",
      keyRange: "낮은음 · 1옥타브 위 · 글리산도",
      tip: "낮은 단선율부터 높은 옥타브(1') 버전, 글리산도 화음까지 단계를 올리며 연습할 수 있어요.",
      sections: [
        { label: "낮은 단선율 (EASY)", startSec: 6, endSec: 85, kind: "slow" },
        { label: "낮은음 부분 연습", startSec: 85, endSec: 109, kind: "drill" },
        { label: "1옥타브 UP", startSec: 109, endSec: 192, kind: "medium" },
        { label: "높은음 부분 연습", startSec: 192, endSec: 232, kind: "drill" },
        { label: "글리산도 (NORMAL)", startSec: 232, endSec: 315, kind: "normal" },
        { label: "글리산도 부분 연습", startSec: 315, endSec: 357, kind: "drill" },
        { label: "낮은 단선율 MR", startSec: 357, endSec: 437, kind: "mr" },
        { label: "높은 단선율 MR", startSec: 437, endSec: 519, kind: "mr" },
        { label: "글리산도 MR", startSec: 519, endSec: 601, kind: "mr" }
      ]
    },
    {
      slug: "moon-represents-my-heart",
      id: "vaweVknGUEU",
      channel: "음플릭스",
      title: "월량대표아적심",
      category: "ost",
      order: 11,
      uploadRank: 11,
      durationSec: 541,
      introEndSec: 10,
      endSec: 526,
      subtitle: "영화 첨밀밀 OST · 서정 선율",
      keyRange: "단선율 · 글리산도 · MR",
      tip: "긴 음의 여운이 끊기지 않도록 칼림바 뒷면이나 앞면 울림구멍을 가볍게 여닫아 비브라토를 넣어 보세요.",
      sections: [
        { label: "단선율 (EASY)", startSec: 10, endSec: 125, kind: "slow" },
        { label: "글리산도 (NORMAL)", startSec: 125, endSec: 248, kind: "normal" },
        { label: "글리산도 부분 연습", startSec: 248, endSec: 286, kind: "drill" },
        { label: "단선율 MR", startSec: 286, endSec: 406, kind: "mr" },
        { label: "글리산도 MR", startSec: 406, endSec: 526, kind: "mr" }
      ]
    },
    {
      slug: "town-with-ocean-view",
      id: "MwF889hNhC8",
      channel: "음플릭스",
      title: "바다가 보이는 마을",
      category: "ost",
      order: 12,
      uploadRank: 10,
      durationSec: 659,
      introEndSec: 7,
      endSec: 643,
      subtitle: "마녀 배달부 키키 OST · 단선율 & 화음",
      keyRange: "단선율 · 2성 화음 · MR",
      tip: "양손 엄지를 동시에 튕기는 화음 구간은 두 음이 한 몸처럼 동시에 울리도록 맞춰 보세요.",
      sections: [
        { label: "단선율 (EASY)", startSec: 7, endSec: 136, kind: "slow" },
        { label: "단선율 부분 연습", startSec: 136, endSec: 199, kind: "drill" },
        { label: "화음 버전 (NORMAL)", startSec: 199, endSec: 328, kind: "normal" },
        { label: "화음 부분 연습", startSec: 328, endSec: 390, kind: "drill" },
        { label: "단선율 MR", startSec: 390, endSec: 518, kind: "mr" },
        { label: "화음 버전 MR", startSec: 518, endSec: 643, kind: "mr" }
      ]
    },
    {
      slug: "moon-river",
      id: "-GnRzsNnKeQ",
      channel: "음플릭스",
      title: "문 리버",
      category: "ost",
      order: 13,
      uploadRank: 9,
      durationSec: 551,
      introEndSec: 6,
      endSec: 537,
      subtitle: "티파니에서 아침을 OST · 3단계 난이도",
      keyRange: "EASY · NORMAL · HARD · MR",
      tip: "단선율(EASY) → 1옥타브 위(NORMAL) → 화음(HARD) 순서로 실력에 맞는 단계를 골라 연습해요.",
      sections: [
        { label: "단선율 (EASY)", startSec: 6, endSec: 95, kind: "slow" },
        { label: "1옥타브 UP (NORMAL)", startSec: 95, endSec: 183, kind: "medium" },
        { label: "화음 추가 (HARD)", startSec: 183, endSec: 271, kind: "normal" },
        { label: "단선율 MR", startSec: 271, endSec: 360, kind: "mr" },
        { label: "1옥타브 UP MR", startSec: 360, endSec: 448, kind: "mr" },
        { label: "화음 추가 MR", startSec: 448, endSec: 537, kind: "mr" }
      ]
    },
    {
      slug: "first-step",
      id: "eyFbmQRUC2w",
      channel: "음플릭스",
      title: "도전! 칼림바 첫 걸음",
      category: "guide",
      order: 0,
      uploadRank: 7,
      durationSec: 529,
      introEndSec: 8,
      endSec: 495,
      subtitle: "칼림바 첫 수업 · 구조·자세·숫자악보",
      keyRange: "입문 필수 강좌",
      tip: "칼림바를 처음 잡는다면 구조·자세와 좌우 교차 음배열 설명부터 순서대로 확인해 보세요.",
      sections: [
        { label: "1차시 열기", startSec: 8, endSec: 33, kind: "lesson" },
        { label: "칼림바 유래", startSec: 33, endSec: 77, kind: "lesson" },
        { label: "구조와 연주 자세", startSec: 77, endSec: 152, kind: "lesson" },
        { label: "음배열 · 숫자악보", startSec: 152, endSec: 355, kind: "lesson" },
        { label: "나비야 손가락 익히기", startSec: 355, endSec: 385, kind: "drill" },
        { label: "나비야 첫 타일 연주", startSec: 385, endSec: 429, kind: "slow" },
        { label: "마무리 확인 퀴즈", startSec: 429, endSec: 495, kind: "lesson" }
      ]
    },
    {
      slug: "tile-tutorial",
      id: "iIzjz39WWw8",
      channel: "음플릭스",
      title: "칼림바 타일 튜토리얼",
      category: "guide",
      order: 14,
      uploadRank: 16,
      durationSec: 256,
      introEndSec: 6,
      endSec: 244,
      subtitle: "OST형 칼림바 타일 화면 읽는 법",
      keyRange: "타일 기호 · 글리산도 표시",
      tip: "명곡·OST 시리즈의 타일 화면과 화음(글리산도) 표시를 읽는 방법을 안내합니다.",
      sections: [
        { label: "오프닝 안내", startSec: 6, endSec: 51, kind: "lesson" },
        { label: "타일 보는 법 튜토리얼", startSec: 51, endSec: 167, kind: "lesson" },
        { label: "낡은 시계 맛보기 연주", startSec: 167, endSec: 244, kind: "slow" }
      ]
    },
    {
      slug: "kalimba-types",
      id: "XCzsXDmhCSg",
      channel: "음플릭스",
      title: "칼림바 종류와 주법 소개",
      category: "guide",
      order: 15,
      uploadRank: 14,
      durationSec: 716,
      introEndSec: 4,
      endSec: 699,
      subtitle: "실물 주법(글리산도·비브라토) & 앱 활용",
      keyRange: "주법 시연 · 앱 활용",
      tip: "실제 손 모양으로 글리산도와 비브라토 주법을 확인하고, 악기가 없을 때 앱 활용법도 볼 수 있어요.",
      sections: [
        { label: "실물 구조 · 글리산도 · 비브라토", startSec: 4, endSec: 249, kind: "lesson" },
        { label: "스마트폰 칼림바 앱", startSec: 249, endSec: 378, kind: "lesson" },
        { label: "비행기 연주 실습", startSec: 378, endSec: 699, kind: "slow" }
      ]
    },
    {
      slug: "all-flowers",
      id: "VGq-fPT-6lY",
      channel: "칼림바 앨리스",
      title: "모두 다 꽃이야",
      category: "extra",
      order: 16,
      uploadRank: 17,
      durationSec: 76,
      introEndSec: 8,
      endSec: 72,
      subtitle: "창작 동요 · 칼림바 앨리스 시각 튜토리얼",
      keyRange: "17음 다장조 · 단선율",
      tip: "하단 건반 위로 떨어지는 흰색 노트 공이 닿는 순간에 맞춰 튕겨 보세요. 빠르면 0.75× 배속을 추천해요.",
      sections: [
        { label: "1구간 (도입·전반)", startSec: 8, endSec: 40, kind: "normal" },
        { label: "2구간 (후렴·마무리)", startSec: 40, endSec: 72, kind: "normal" }
      ]
    },
    {
      slug: "child-i-seek",
      id: "BXuvovbS9Gg",
      channel: "현쌤뮤직TV",
      title: "내가 찾는 아이",
      category: "extra",
      order: 17,
      uploadRank: 18,
      durationSec: 59,
      introEndSec: 12,
      endSec: 55,
      subtitle: "교과서 동요 · 현쌤뮤직TV 숫자 타일",
      keyRange: "왼손 파랑 · 오른손 분홍",
      tip: "왼손(파랑)과 오른손(분홍) 색깔로 구분된 숫자 타일을 보며 양손 엄지를 번갈아 튕겨요.",
      sections: [
        { label: "전반부 연습", startSec: 12, endSec: 34, kind: "slow" },
        { label: "후반부 연습", startSec: 34, endSec: 55, kind: "normal" }
      ]
    },
    {
      slug: "totoro-stroll",
      id: "eEJMdMchUpU",
      channel: "현쌤뮤직TV",
      title: "이웃집 토토로 (산책·주제가)",
      category: "extra",
      order: 18,
      uploadRank: 19,
      durationSec: 117,
      introEndSec: 8,
      endSec: 112,
      subtitle: "이웃집 토토로 OST · 현쌤뮤직TV 숫자 타일",
      keyRange: "왼손 파랑 · 오른손 분홍",
      tip: "통통 튀는 행진곡 리듬입니다. 0.75× 배속과 구간 반복으로 손에 익힌 뒤 1.0×에 도전해 보세요.",
      sections: [
        { label: "1구간 (도입·A파트)", startSec: 8, endSec: 45, kind: "normal" },
        { label: "2구간 (전개·B파트)", startSec: 45, endSec: 80, kind: "normal" },
        { label: "3구간 (후렴·마무리)", startSec: 80, endSec: 112, kind: "normal" }
      ]
    },
    {
      slug: "soda-pop",
      id: "6EoOfOIzfsU",
      channel: "Kalimba Songs",
      title: "Soda Pop (케이팝 데몬 헌터스 OST)",
      category: "extra",
      order: 19,
      uploadRank: 20,
      durationSec: 168,
      introEndSec: 2,
      endSec: 162,
      subtitle: "케이팝 데몬 헌터스 OST · 폴링 노트",
      keyRange: "17음 다장조 · 3D 레인",
      tip: "세로 레인을 따라 내려오는 노란·초록 노트가 하단 건반에 닿을 때 연주해요. 처음엔 0.75× 배속으로 시작하세요.",
      sections: [
        { label: "1구간 (도입·1절)", startSec: 2, endSec: 56, kind: "normal" },
        { label: "2구간 (후렴·중반)", startSec: 56, endSec: 112, kind: "normal" },
        { label: "3구간 (후반·엔딩)", startSec: 112, endSec: 162, kind: "normal" }
      ]
    },
    {
      slug: "ponyo",
      id: "7hPwIRLtZjY",
      channel: "Kalimba Songs",
      title: "벼랑 위의 포뇨",
      category: "extra",
      order: 20,
      uploadRank: 21,
      durationSec: 171,
      introEndSec: 2,
      endSec: 165,
      subtitle: "지브리 애니메이션 OST · 폴링 노트",
      keyRange: "17음 다장조 · 숫자+음이름",
      tip: "밝고 경쾌한 주제가 선율입니다. 후렴 도약 구간은 2구간을 선택해 구간 반복으로 연습해 보세요.",
      sections: [
        { label: "1구간 (도입부)", startSec: 2, endSec: 58, kind: "normal" },
        { label: "2구간 (메인 테마)", startSec: 58, endSec: 115, kind: "normal" },
        { label: "3구간 (마무리)", startSec: 115, endSec: 165, kind: "normal" }
      ]
    },
    {
      slug: "path-of-the-wind",
      id: "ESY719zbV9A",
      channel: "Kalimba Songs",
      title: "바람이 지나가는 길",
      category: "extra",
      order: 21,
      uploadRank: 22,
      durationSec: 176,
      introEndSec: 2,
      endSec: 170,
      subtitle: "이웃집 토토로 OST · 폴링 노트",
      keyRange: "17음 다장조 · 서정 선율",
      tip: "서정적인 반복 선율이라 칼림바 음색과 아주 잘 어울립니다. 0.75× 배속으로 차분히 익혀 보세요.",
      sections: [
        { label: "1구간 (주제 제시)", startSec: 2, endSec: 60, kind: "normal" },
        { label: "2구간 (중반 전개)", startSec: 60, endSec: 118, kind: "normal" },
        { label: "3구간 (후반 마무리)", startSec: 118, endSec: 170, kind: "normal" }
      ]
    },
    {
      slug: "howls-moving-castle",
      id: "d_sK2FXZUvk",
      channel: "Y Kalimba",
      title: "인생의 회전목마",
      category: "extra",
      order: 22,
      uploadRank: 23,
      durationSec: 222,
      introEndSec: 8,
      endSec: 212,
      subtitle: "하울의 움직이는 성 OST · EASY 신세시아",
      keyRange: "17음 다장조 · 숫자 막대",
      tip: "3박자 왈츠 리듬의 EASY 편곡입니다. 막대 길이를 보며 음 길이를 충분히 울려 연주하세요.",
      sections: [
        { label: "1구간 (도입·전반)", startSec: 8, endSec: 78, kind: "slow" },
        { label: "2구간 (메인 왈츠)", startSec: 78, endSec: 148, kind: "normal" },
        { label: "3구간 (후반·마무리)", startSec: 148, endSec: 212, kind: "normal" }
      ]
    },
    {
      slug: "minecraft-lullaby",
      id: "IINcmMjlzdk",
      channel: "Kalimba Songs",
      title: "Subwoofer Lullaby (마인크래프트)",
      category: "extra",
      order: 23,
      uploadRank: 24,
      durationSec: 169,
      introEndSec: 2,
      endSec: 163,
      subtitle: "Minecraft OST (C418) · 폴링 노트",
      keyRange: "17음 다장조 · 잔잔한 템포",
      tip: "박자가 느리고 여유로워 칼림바 특유의 맑은 잔향을 느끼며 입문자가 연주하기 좋은 곡입니다.",
      sections: [
        { label: "1구간 (전반부)", startSec: 2, endSec: 82, kind: "slow" },
        { label: "2구간 (후반부)", startSec: 82, endSec: 163, kind: "normal" }
      ]
    },
    {
      slug: "canon-in-d",
      id: "5d7s_WLtYUg",
      channel: "Y Kalimba",
      title: "캐논 (Canon in C 편곡)",
      category: "extra",
      order: 24,
      uploadRank: 25,
      durationSec: 262,
      introEndSec: 14,
      endSec: 250,
      subtitle: "파헬벨 · 17음 다장조 EASY 신세시아",
      keyRange: "17음 다장조 · EASY",
      tip: "별도 조율 없이 기본 다장조(C) 칼림바로 바로 연주할 수 있게 옮긴 쉬운 캐논 편곡입니다.",
      sections: [
        { label: "1구간 (주제 선율)", startSec: 14, endSec: 92, kind: "slow" },
        { label: "2구간 (변주 진행)", startSec: 92, endSec: 172, kind: "normal" },
        { label: "3구간 (후반 마무리)", startSec: 172, endSec: 250, kind: "normal" }
      ]
    },
    {
      slug: "cant-help-falling-in-love",
      id: "1n7BkWilv6U",
      channel: "Y Kalimba",
      title: "Can't Help Falling in Love",
      category: "extra",
      order: 25,
      uploadRank: 26,
      durationSec: 184,
      introEndSec: 14,
      endSec: 174,
      subtitle: "엘비스 프레슬리 · EASY 신세시아",
      keyRange: "17음 다장조 · 느린 발라드",
      tip: "느린 템포에 긴 음이 많아 1단계 연습곡을 마친 직후 화음 감각을 익히기에 가장 좋습니다.",
      sections: [
        { label: "1구간 (1절·전반)", startSec: 14, endSec: 94, kind: "slow" },
        { label: "2구간 (중반·마무리)", startSec: 94, endSec: 174, kind: "normal" }
      ]
    },
    {
      slug: "greensleeves",
      id: "h0sdp9Fxl4g",
      channel: "Extreme Kalimba",
      title: "그린슬리브스 (Greensleeves)",
      category: "extra",
      order: 26,
      uploadRank: 27,
      durationSec: 119,
      introEndSec: 4,
      endSec: 113,
      subtitle: "영국 전통 민요 · 60fps 숫자 폴링 노트",
      keyRange: "17음 다장조 · 멜로디+반주",
      tip: "반주와 멜로디 노트가 구분되어 내려옵니다. 처음엔 오른손 높은 멜로디 숫자만 골라 튕겨도 좋습니다.",
      sections: [
        { label: "1구간 (전반 테마)", startSec: 4, endSec: 60, kind: "normal" },
        { label: "2구간 (후반 변주)", startSec: 60, endSec: 113, kind: "normal" }
      ]
    },
    {
      slug: "experience",
      id: "77wqOV74K4A",
      channel: "Kalimba Basics",
      title: "Experience",
      category: "extra",
      order: 27,
      uploadRank: 28,
      durationSec: 121,
      introEndSec: 6,
      endSec: 115,
      subtitle: "루도비코 에이나우디 · 음이름(C~B) 폴링 타일",
      keyRange: "17음 다장조 · 음이름 표기",
      tip: "영문 음이름(C4~E6) 타일이 내려오므로 상단 '건반 배치 · 소리' 패널의 음이름과 대조하며 익혀 보세요.",
      sections: [
        { label: "1구간 (도입·반복 선율)", startSec: 6, endSec: 60, kind: "slow" },
        { label: "2구간 (고조·마무리)", startSec: 60, endSec: 115, kind: "normal" }
      ]
    }
  ];
})();
