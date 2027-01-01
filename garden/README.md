# 칼림바 정원(Kalimba Garden) 공개판 — 운영 및 배포 안내

누구나 로그인 없이 무료로 연주·학습할 수 있는 공개판 칼림바 정원: **https://kalimba-garden.pages.dev/**  
기존 학교 수업판(`https://dallalan2277-lab.github.io/kalimba-practice/`)과 **같은 저장소(`dallalan2277-lab/kalimba-practice`)** 를 공유하면서도, 수업판 원본 파일은 한 글자도 건드리지 않고 공개판만 자동 빌드·배포하도록 분리했습니다.

## 공개판 인계

- 2027-01-01 · DESKTOP-8T236UK · main. 첫 연습곡 시연과 휴대폰 자동 확대는 165b64a로 공개 배포하고 확인했다. 사용자 제보로 STEP 2 시연 끊김을 수정했고 Neon 검수와 커밋·푸시 요청을 받았다. main 푸시 시 공개 배포된다. Neon 지적 중 Alt·메뉴 이동 시 의도하지 않은 단계 저장을 재현해 수정했다. 자동 시연 중 원래 악보 선택과 주소를 유지하고 직접 연주로 전환할 때만 해당 단계를 선택한다. 뒤로 가기·곡 변경·설정·Esc·완료·Enter·터치 확인. 실물 모드의 가상 건반 미리보기는 의도한 동작으로 유지했다. 7초 시연에 맞춘 초/박을 전달하고 STEP 2에서만 매 프레임 그린다. 크기 재측정 시 대기 박자로 덮어쓰지 않는다. Chromium 나비야 7초의 getShift() 역행 횟수는 1620×960에서 39→0회, 390×844에서 40→0회. 실제 휴대폰 터치와 장시간 메모리는 미확인. 학교판 저장·제출은 해당 없음.
- 2027-01-01 사용자 요청으로 첫 곡 안내에 건반 전환을 추가했다. 17음 미만인 곡은 기존 배치와 반대 배치를 2.4초씩 실제 버튼으로 보여 주고 원래대로 돌린다. 실물 설정은 유지하며 가상 모드에서 직접 조작하면 보던 배치를 유지한다. 이어서 같은 구절을 4·7·5초간 무음으로 보여 준다. garden/tour.js에서 실제 STEP 버튼과 draw를 사용하며 채점하지 않는다. 끝나면 원래 단계로 돌아가고 조작하면 해당 단계에서 직접 연주한다. 준비 상태에서 ‘연주 방법 → 화면 둘러보기’로 다시 본다. 동작 줄이기, 구간 반복, 연주 도중은 시연을 생략한다.
- 공개판 변환에서 휴대폰 첫 방문은 가상 악기, 저장한 악기 선택이 우선이다. 휴대폰 가상 연주는 연습 단계에서 실제 쓰는 음만 원래 좌우 순서로 표시한다. PC·태블릿·실물·자유 연주는 17음 기본. 가로가 좁아 전환 버튼이 숨으면 연주 설정의 ‘17음 전체 보기’를 쓴다.
- 통과 — 공개판 빌드·검사, 16곡 62단계 건반 순서와 수, Chromium 320×568·390×844·667×375·844×390·768×1024·1280×800, 시연 완료·터치 중단·설정 복원·동작 줄이기. 변경 전후 비교 390×844·1280×800. 건반 시연은 Chromium 시계 가속으로 나비야 1280×800·390×844·667×375의 전환, 복원과 안내 문구, 가상 연주 터치 중단 확인. 미리보기 실행 중 dist 폴더가 잠기면 창을 닫고 빌드한다. 성능 검사 시 dist를 서버 루트로 지정해야 /play/ 자산이 열린다. 첫 화면 1396ms, 화면 오류 없음.

- 2027-01-01 · DESKTOP-8T236UK · main. 교사가 도전 8곡 채택과 혼잣말 끝부분 수정 후 커밋·푸시를 요청했고 8곡 모두의 공개 게시 범위를 확인했다. 이 변경은 main 푸시로 공개 배포한다. 로컬 “도전 8곡 새 편곡 듣기.cmd”에서 기존·새 편곡·추가 악기만 비교할 수 있다. 실제 교실 스피커와 태블릿에서 실물 칼림바와의 균형을 확인하는 일이 남았다.
- 도전 8곡은 강약 보정만으로 부족하다는 피드백에 따라 새 악기를 더했다. 캐논은 점층적 현악, 그린슬리브스는 하프와 목관, 회전목마는 왈츠와 클라리넷, 바다가 보이는 마을은 아코디언과 기타, 언제나 몇 번이라도는 나일론 기타와 현악, 밤양갱은 콘트라베이스와 마림바, 꿈꾸던 어른은 하프와 현악, 혼잣말은 짧은 악기 응답을 중심으로 구성했다.
- 검수자 셋이 8곡을 나눠 전곡 청취했다. 혼잣말 88.45초에 남던 현악기 타격 하나를 빼고 기타 여운을 확인했다. 비교본에서 Chrome 기본·느린 재생과 안내음 전환을 확인했다. 8곡 모두 원본 길이와 파일 기준 통합 음량을 유지했다. 새 음원에는 기존 공개판 음색 보정과 밤양갱의 안내음별 배율을 그대로 적용한다.
- 도전 단계는 9곡이다. 난이도만으로 선택하면 기존 반주를 유지할 ‘할아버지의 낡은 시계’까지 포함된다. 공개판은 garden/sound/의 승인된 편곡 8곡과 수업판 sound/의 나머지 8곡을 합쳐 배포한다. 악보·타이밍·수업판 파일을 보존한다. 공개판 검사에서 승인 명단과 배포 파일을 출처별로 대조한다. 샘플과 검수용 파일은 저장소에 넣지 않는다.

- 다음 확인은 전곡의 음색·음량 차이, 밤양갱 첫 두 음과 예비박을 실제 교실 스피커·모바일에서 듣는 것. 기기별 음량과 지연은 미확인. 기존 화면 안내 위치와 터치도 현장 확인 대상이다. 배포된 버전은 공개 주소의 version.txt와 main 커밋으로 대조한다.
- 2027-01-01, DESKTOP-8T236UK, main 작업 폴더. 기존 화면 안내 변경의 커밋·푸시·공개 배포를 사용자가 승인했다. main 푸시 시 Cloudflare Pages가 자동 배포한다. 통과 — 공개판 빌드·검사(16곡 62단계, 악보 원본 일치), Chromium 1280×800·768×1024·390×844·320×568·844×390에서 첫 안내, 설정 적용, 건너뛰기, 재호출, 로고, 직접 링크, 자유 연주 및 키보드 확인. 실제 모바일 기기는 미확인. 공개 서버는 배포 후 4절 참고. 해당 없음 — 수업판 제출·교사 기능.
- 2027-01-01 DESKTOP-8T236UK main, 사용자가 전곡 반주와 밤양갱 안내음 수정의 커밋·푸시·공개 배포를 승인했다. 이 변경을 담은 main 커밋을 푸시하면 Cloudflare Pages에서 자동 배포한다. 사용자는 시작 안내음 수정과 6.3 아스트라 미디움 병렬 재검수를 요청했다. 공개판 빌드·검사와 npm test 통과(16곡 62단계). 16개 반주 측정과 음표 시점 점검 완료. 기존 악보·MP3는 동일하다.
- 2027-01-01 사용자가 나머지 15곡의 음량·음색 조정과 재검수를 요청했다. 공개판 빌드와 check:public 통과. garden/backing-mix.js를 play-transform.mjs에서 삽입한다. 반주 요소 하나에 Web Audio 필터(210·850·1450Hz)와 음량 조절을 연결해 곡 전환마다 설정을 교체한다. 연결 불가 시 기존 재생 방식으로 돌아간다. Safari는 새 곡을 기다릴 때 이전 곡의 주소를 제거한다.
- FFmpeg에서 동일 설정을 적용해 전곡 측정(48kHz, 원속, 반주 단독, 공통 슬라이더 적용 전). 15곡 모두 약 −21.6 LUFS, 최대 −4.8 dBTP. 밤양갱은 안내를 켠 상태에서 같은 수준이다. 크롬에서 16곡 시작 재생·반주 출력·안내음 예약·곡 전환과 음소거 확인. Safari 분기는 크롬 모의 시험만 했다. 실제 기기와 합주 전체의 청감 미확인. 로컬 빌드의 version.txt에는 미커밋 변경이 표시되지 않는다.
- 공개판 변환에서 밤양갱 안내가 켜질 때만 반주 ×0.55, 안내 ×1.5를 적용한다. 반주가 16곡 중앙보다 약 5dB 크며 첫 같은 건반 두 타격은 원속 160ms 간격이라 두 번째 직전에 첫 잔향을 줄였다. 화면 건반도 예비박을 들려준다. 크롬에서 첫 타격 250ms 전부터 475ms 동안 화면 처리를 막으면 기존 160ms 선예약으로 첫 음이 빠졌다. 곡 시작 전 안내음 예약을 550ms로 늘린 뒤 같은 조건에서 96·128·160 BPM 모두 첫 두 음 예약 확인. 안내 끄기·재시작·다른 곡 전환 확인. 실제 제보 당시 지연 여부는 알 수 없다.
- 사용자 결정(2027-01-01)으로 긴 인트로와 중복 목록을 없애고, 실제 조작할 곳을 강조하는 안내를 곡 목록과 첫 연습곡에서 한 번씩 표시한다. 건너뛰기나 Esc는 이후 자동 안내도 끈다. ‘연주 방법 → 화면 둘러보기’로 언제든 다시 열 수 있다.
- 브라우저별 `kalimbaGardenTour_v1`은 미설정 → hall → done 순서. 곡 직접 링크와 자유 연주에서는 자동 실행하지 않는다. 테스트는 새 브라우저 컨텍스트에서 시작한다. `kalimbaGardenInstrument_v1`은 연주 설정과 첫 화면 도움말의 악기 선택을 공유한다.
- 곡별 도움말은 현재 악보에 맞춰 표시한다. 기존 긴 설명 대신 단축키와 출처를 접어 두며, 실물 모드는 채점이 없음을 안내한다. 수업판 인계 파일은 아래 원칙에 따라 수정하지 않는다.

## 1. 한눈에 보는 이중 구조

```text
kalimba-practice (단일 저장소 · main 브랜치)
 ├─ 루트 index.html, js/, css/, sound/      → GitHub Pages (학교 수업판: 기존 주소·기능 100% 보존)
 └─ npm run build:public                    → dist/ (gitignored) → Cloudflare Pages (공개판)
      ├─ /              (곡 목록과 화면 둘러보기)
      ├─ /play/         (공개 연습실 · 16곡 2,871음 62단계 바이트 동일 보존 · 학교 전용 기능만 제거)
      ├─ /info/         (이용 안내 · 방문 집계 · 권리 고지)
      └─ /404.html, /licenses.txt, /version.txt, /_headers, /icon.png, /og.jpg
```

### 절대 원칙
1. **수업판 원본 보호**: 루트의 `index.html`, `js/*`, `css/*`, `sound/*`, `tests/*`, `AGENTS.md`, `README.md`, `HANDOFF.md`는 공개판 작업 때문에 수정하지 않습니다.
2. **악보 바이트 동일성**: `<script id="songchart">` (16곡 · 2,871음 · 62단계)는 빌드 시 SHA-256 해시로 검증하며 1바이트라도 달라지면 빌드가 즉시 중단됩니다.
3. **수업 전용 기능 자동 분리**: `garden/play-transform.mjs`는 공개판에서만 학교 전용 기능을 제거하고 공유 QR, 홈 로고와 이용 안내를 연결합니다.
4. **기존 링크 유지**: `/`와 `/play/`는 같은 연습실을 열고, 두 주소의 곡 링크가 모두 동작하도록 악보 표시 코드 및 반주 경로를 `/play/` 아래로 통일합니다.

| 폴더 · 파일 | 역할 |
|---|---|
| `garden/site.json` | 공개 주소(`https://kalimba-garden.pages.dev/`), 메타 제목·설명 |
| `garden/intro/` | 기존 인트로 보관. 이용 안내 글꼴과 문자 목록만 사용 |
| `garden/tour.*` | 곡 목록·연주 화면의 강조 안내와 자동 시작 조건 |
| `garden/welcome.*` · `garden/practice-help.html` | 악보·악기 선택과 곡별 도움말 |
| `garden/play-transform.mjs` | 루트 `index.html`에서 공개판 연습실을 파생하는 텍스트 변환기 |
| `garden/_headers` | 정적 보안 헤더·캐시 규칙 템플릿 (빌드 시 인라인 스크립트 SHA-256 CSP 자동 계산) |
| `garden/info.html` · `404.html` · `guide.css` | 이용 안내 · 없는 주소 페이지 · 공통 문서 스타일 |
| `garden/pic/` | 파비콘(`icon.png`, `icon-180.png`)과 소셜 미리보기(`og.jpg`, 1200×630) |
| `garden/licenses.txt` | 권리 고지와 가상악기 출처, QRCode.js(MIT), Pretendard(OFL 1.1) 전문 (빌드 시 Bravura OFL 자동 병합) |
| `scripts/build-public.mjs` | `dist/` 공개판 생성 (esbuild 번들 + 해시 자산 + `/play/` 파생 + `_headers` 생성) |
| `scripts/check-public.mjs` | 배포 전 자동 검증 (유닛 테스트 + 악보 SHA-256 + CSP 해시 + 학교 문구 누출 차단 + 파일 참조) |
| `scripts/live-check.mjs` | 배포 후 실제 공개 URL 검증 (`version.txt`, 전 파일 해시, CSP, 404, MP3 206 구간 응답) |

## 2. 로컬 빌드 및 검증 명령

```powershell
# 최초 1회 의존성 설치
npm ci

# 1) 원본 악보·표준 17키 유닛 테스트
npm test

# 2) 공개판 dist/ 빌드
npm run build:public

# 3) 배포 전 보안·악보·분리 자동 검증
npm run check:public
```

로컬에서 공개판(`dist/`)을 직접 열어 보려면 저장소 루트에서:

```powershell
npx wrangler pages dev dist
```

(다시 빌드한 뒤에는 `_headers` 재적용을 위해 개발 서버를 재시작합니다. `.wrangler/`는 저장소에 커밋하지 않습니다.)

## 3. Cloudflare Pages 자동 배포 설정값

들어가는 경로: Cloudflare 대시보드 → **Workers & Pages** → **Create application** → 화면 **맨 아래**의 Pages 링크(`Get started` / `Continue to Pages`) → **Import an existing Git repository** → GitHub 앱 권한은 **Only select repositories**에서 `dallalan2277-lab/kalimba-practice`만 선택 → **Begin setup**.

> **주의:** Direct Upload(`wrangler pages deploy`)로 만든 프로젝트는 나중에 Git 자동 배포로 전환할 수 없습니다. 반드시 Cloudflare 대시보드에서 Git 연결로 생성하세요.

| 항목 | 입력값 |
|---|---|
| Project name | `kalimba-garden` (공개 주소가 `https://kalimba-garden.pages.dev/`가 됩니다) |
| Git repository | `dallalan2277-lab/kalimba-practice` (GitHub 앱 권한: **Only select repositories**) |
| Production branch | `main` |
| Framework preset | `None` |
| Build command | `npm ci && npm run build:public && npm run check:public` |
| Build output directory | `dist` |
| Root directory | 비움 |
| Environment variables | 없음 (비밀값 미사용) |
| Settings → Build → Branch control | `None` (자동 브랜치 프리뷰 끄기, 운영 브랜치 `main` 자동 배포만 켬) |

- **Cloudflare Web Analytics 켜기 (선택)**: 프로젝트 생성 후 `kalimba-garden` → **Metrics** → Web Analytics **Enable**. 다음 배포부터 자동 삽입되며, `_headers` CSP에 Cloudflare Analytics 도메인 2개만 최소 허용되어 있습니다.
- **`functions/`·`_worker.js` 금지**: 정적 사이트 무제한 요청 혜택을 유지하기 위해 서버리스 함수 경로를 두지 않습니다(`check:public`이 자동 차단).

## 4. 배포 후 실서버 검증

`main`에 푸시하고 Cloudflare 빌드가 완료(약 30~60초)되면 다음 명령으로 실서버를 검증합니다.

```powershell
npm run check:live -- https://kalimba-garden.pages.dev/ <커밋-해시-앞-12자>
```

확인 항목: `version.txt` 커밋 일치, 모든 HTML/JS/CSS/자산 일치, `_headers` CSP 적용, `/assets/*` 불변 캐시, `404.html` 404 상태코드, 연습실 반주 MP3 `Range` 206 구간 응답.

## 5. 롤백(긴급 되돌리기)

- **즉시 복구(3~5초)**: Cloudflare 대시보드 → `kalimba-garden` → **Deployments** → 직전 정상 배포의 `⋯` → **Rollback to this deployment**.
- **근본 복구**: 다음 `main` 푸시 시 최신 코드가 다시 올라가므로 Git에서도 `git revert <문제-커밋>` 후 푸시합니다.
- 수업판(`github.io`)은 GitHub Pages이므로 문제가 생기면 `git revert`로 되돌립니다.

## 6. 무료 한도 및 공개 전 확인 사항

- **Cloudflare Pages 무료 한도**: 정적 요청 무제한, 월 500회 빌드, 파일 20,000개 이하, 단일 파일 25MiB 이하.
  - 현재 `dist/`: 총 35개 파일, 최대 단일 파일 4.67MB(`carousel-mr.mp3`).
- **곡·편곡·반주 권리 확인** 2027-01-01 교사가 이번 도전 8곡의 새 편곡 모두 공개 GitHub와 사이트에 게시할 수 있는 범위를 확인했다고 알렸다. 이 확인은 나머지 8곡이나 제3자의 재사용까지 포함하지 않는다. 기존 자료의 곡별 확인 기록은 docs/C17_REVIEW.md를 참조한다. 가상악기 출처와 이용 조건은 licenses.txt에 있다.
- **학교 기기·네트워크 실측**: 헤드리스 Chrome(일반·4배 CPU 감속·저사양 모드)에서 검증을 마쳤으나, 실제 학교 태블릿·전자칠판에서의 스피커 음향·장시간 발열·교육청 방화벽(`pages.dev` 허용 여부)은 공개 직후 현장에서 한 번 확인하는 것을 권장합니다.
