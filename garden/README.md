# 칼림바 정원(Kalimba Garden) 공개판 — 운영 및 배포 안내

누구나 로그인 없이 무료로 연주·학습할 수 있는 공개판 칼림바 정원: **https://kalimba-garden.pages.dev/**  
기존 학교 수업판(`https://dallalan2277-lab.github.io/kalimba-practice/`)과 **같은 저장소(`dallalan2277-lab/kalimba-practice`)** 를 공유하면서도, 수업판 원본 파일은 한 글자도 건드리지 않고 공개판만 자동 빌드·배포하도록 분리했습니다.

## 1. 한눈에 보는 이중 구조

```text
kalimba-practice (단일 저장소 · main 브랜치)
 ├─ 루트 index.html, js/, css/, sound/      → GitHub Pages (학교 수업판: 기존 주소·기능 100% 보존)
 └─ npm run build:public                    → dist/ (gitignored) → Cloudflare Pages (공개판)
      ├─ /              (브랜드 인트로 · 1-draw WebGL 3D 칼림바 + 저사양 2D 폴백 + 4막 체험)
      ├─ /play/         (공개 연습실 · 16곡 2,871음 62단계 바이트 동일 보존 · 학교 전용 기능만 제거)
      ├─ /info/         (이용 안내 · 방문 집계 · 권리 고지)
      └─ /404.html, /licenses.txt, /version.txt, /_headers, /icon.png, /og.jpg
```

### 절대 원칙
1. **수업판 원본 보호**: 루트의 `index.html`, `js/*`, `css/*`, `sound/*`, `tests/*`, `AGENTS.md`, `README.md`, `HANDOFF.md`는 공개판 작업 때문에 수정하지 않습니다.
2. **악보 바이트 동일성**: `<script id="songchart">` (16곡 · 2,871음 · 62단계)는 빌드 시 SHA-256 해시로 검증하며 1바이트라도 달라지면 빌드가 즉시 중단됩니다.
3. **수업 전용 기능 자동 분리**: `garden/play-transform.mjs`가 공개판 `/play/index.html`을 생성할 때만 `?teacher`, `학생용 QR`, `#offline`, `classroom.js` 연동을 제거하고, 깔끔한 공개 **공유 QR**과 **정원 홈(`/`)** 링크를 추가합니다. 연습실 본체의 렌더링·오디오 최적화는 그대로 유지합니다.
4. **저사양 우선 설계**: 인트로(`/`)는 단일 WebGL 드로콜(1 draw) + 유휴 시 rAF 0회 정지 + 자동/수동 저사양(`kalimbaGardenPerf_v1`) 전환 + 저사양/모션 축소 시 GLB 미요청(41.7KB WebP 정지 화면 즉시 표시)을 적용해 연습실과 저사양 설정을 공유합니다.

| 폴더 · 파일 | 역할 |
|---|---|
| `garden/site.json` | 공개 주소(`https://kalimba-garden.pages.dev/`), 메타 제목·설명 |
| `garden/intro/` | 공개판 첫 화면(`index.html`, `main.js`, `engine.js`, `style.css`, `kalimba.glb`, WebP/PNG/woff2 자산) |
| `garden/play-transform.mjs` | 루트 `index.html`에서 공개판 `/play/index.html`을 안전하게 파생하는 AST/텍스트 변환기 |
| `garden/_headers` | 정적 보안 헤더·캐시 규칙 템플릿 (빌드 시 인라인 스크립트 SHA-256 CSP 자동 계산) |
| `garden/info.html` · `404.html` · `guide.css` | 이용 안내 · 없는 주소 페이지 · 공통 문서 스타일 |
| `garden/pic/` | 파비콘(`icon.png`, `icon-180.png`)과 소셜 미리보기(`og.jpg`, 1200×630) |
| `garden/licenses.txt` | 권리 고지, QRCode.js(MIT), Pretendard(OFL 1.1) 전문 (빌드 시 Bravura OFL 자동 병합) |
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
  - 현재 `dist/`: 총 44개 파일, 최대 단일 파일 4.67MB(`carousel-mr.mp3`).
  - 인트로(`/`) 초기 전송: 일반 3D 모드 약 681KB(GLB 361KB 포함), 저사양 2D 모드 약 320KB(GLB 미요청).
- **곡·편곡·반주 권리 확인 (공개 배포 전 필수)**: `AGENTS.md` 원칙에 따라 공개 범위 확인 전에는 교사용 로컬 검수본으로만 유지해야 합니다. 공개판은 선생님이 제작한 기존 16곡 악보(2,871음)와 반주 MP3를 기술적으로 그대로 보존하고 `info.html`과 `licenses.txt`에 권리 귀속을 고지했으나, **기존 16곡(특히 현대곡·편곡·반주 MP3)의 일반 대중 대상 공개 이용 허락은 현재 미확인 상태**입니다. `main` 푸시 및 공개 출시 전에 선생님이 곡별 공개 게시 범위를 최종 결정해 주세요.
- **학교 기기·네트워크 실측**: 헤드리스 Chrome(일반·4배 CPU 감속·저사양 모드)에서 검증을 마쳤으나, 실제 학교 태블릿·전자칠판에서의 스피커 음향·장시간 발열·교육청 방화벽(`pages.dev` 허용 여부)은 공개 직후 현장에서 한 번 확인하는 것을 권장합니다.
