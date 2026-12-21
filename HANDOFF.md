# 칼림바 정원 (kalimba-practice) — 프로젝트 인수인계

- 기준 저장소: `https://github.com/dallalan2277-lab/kalimba-practice` (공개 주소: `https://dallalan2277-lab.github.io/kalimba-practice/`)
- 최종 갱신: 2026-12-21 · 작업 PC: `DESKTOP-MAN9I5U` · 작업 경로: `C:\Users\JWK\projects\kalimba-practice`

## 1. 다음 할 일과 미해결 문제

1. **실제 저사양 기기(학교 태블릿·구형 스마트폰) 현장 검증**: 공개 사이트 반영 후 실제 기기에서 `자동(기기 맞춤)` / `기본` / `가볍게(저사양)` 모드별 체감 프레임, 손가락 터치→스피커 출력 지연, 칼림바 17키 음색 청감, STEP 2 경량 배율(1.5×) 숫자 가독성, 장시간 발열·메모리 안정성을 확인해야 한다(현재 검증은 Windows Chrome CPU 4×/6× 감속 모의 환경 기준).
2. **잔여 개선·관찰 항목**:
   - **기존 조건부 결함(최적화 이전 `f7cfee3`부터 존재)**: HTTP `Range`(206) 요청을 지원하지 않는 단순 서버에서 반주 음원 탐색이 0초로 되돌아가 마디 반복(`sectionLoop`) 주기가 어긋난다(`file://` 및 Range 지원 서버에서는 정상). 탐색 실패 감지 보호 로직 보강을 추후 검토할 수 있다.
   - **메인 스레드 장기 정지 시 오디오 예약**: 박자·안내음 예약을 rAF에서 분리(25ms 타이머, 160ms 선예약)했으나 타이머도 메인 스레드를 쓰므로, 간헐적 160ms 초과 정지(모의 전체 32조건 중 `auto`·`lite` 각 1회 관측, 실제 누락 여부는 미확인)를 완전히 없애려면 추후 AudioWorklet 또는 Web Worker 타이머 검토 여지가 있다.
   - **STEP 1 판정선 기준**: 원본 `f7cfee3`과 최종본 모두 `.note` 하단이 `.bridge`(높이 4px) 하단에 맞는다(원본 대비 오차 ≤0.00016px). 기존 동작 보존을 위해 유지했다.
   - **STEP 2 연속 오류 타일**: 단일 타일 이미지 로드가 3회 연속 실패하면 다음 `resize`까지 해당 타일이 비어 있을 수 있다(1회 오류 재시도·복구는 통과).

## 2. 현재 개발 상태

- **브랜치·커밋·배포 상태**:
  - 브랜치: `main` (직전 공개 커밋 `f7cfee3` 위에 저사양 기기 성능 최적화 커밋·푸시, GitHub Pages 자동 반영 대상)
  - 반영 파일(8개): `index.html`, `css/score-modes.css`, `js/score-converter.js`, `js/score-modes.js`, `js/staff-glyphs.js`, `js/step2-scroll-renderer.js`, `js/step3-fixed-renderer.js`, `HANDOFF.md`
  - 미사용 레거시 7개 파일(`app.js`, `modes.js`, `redesign.js`, `songs.js`, `style.css`, `modes.css`, `redesign.css`) 무변경.
  - `<script id="songchart">` 바이트 무결성 100% 유지(본문 SHA-256 `857197ee8d85f2273dffb58e57b06b1491d9739009a1bade31f9548d605b35a0`, 태그 포함 `92d0698e7c2f8ad40d8a8c716f861ed8600b67649ee507e8e19ad1992c89b7da`).
- **검증 완료 항목 (모의 환경 · 로컬 자동화)**:
  - **공식 단위 테스트**: `node tests/standard-kalimba.test.js`(16곡 2,871음 62단계 통과), `node tests/score-converter.test.js`(C-01~C-13 + O-03 통과).
  - **Chrome 159 헤드리스 + CDP CPU 4×/6× 감속 전후 비교** (동일 곡 `bamyanggang` 160 BPM 171음 · `grandfather-clock` full 66 BPM 434음, 폰 390×844 / 탭 820×1180, DPR 2, 기존 → 최종 `auto` → 최종 `lite`):
    - **STEP 1 가상 연타(44타/7.2s) 6× CPU**: 평균 FPS **28.8 → 57.3 → 73.7**, 프레임 p95 **95.3 → 51.7 → 34.5ms**, 터치→다음 콜백 p95 **167.1 → 114.3 → 75.2ms**, 긴 작업 **128 → 58 → 7건**, 배치 **257 → 119.8 → 118.8회**, 스타일 재계산 **1,407.5 → 713.1 → 512.1ms**, AudioNode 생성 **86.8 → 17.3 → 17.3개/초(-80%)**, 오디오 95ms 초과 **25 → 11 → 0회**.
    - **STEP 1 가상 연타 4× CPU**: 평균 FPS **66.8 → 91.3 → 119.0**, 프레임 p95 **37.7 → 26.0 → 17.4ms**, 터치 p95 **90.1 → 65.5 → 49.8ms**, 스타일 재계산 **1,373.9 → 634.0 → 417.9ms**.
    - **STEP 2 캔버스 악보**: 6× 가상 준비 **442.4 → 274.1 → 255.6ms**(최장 탭6× 시계 실물 **607.8 → 288.7 → 262.8ms**), 62조합 248조건 모의 검증에서 단일 타일 최대 물리 폭 **8,300px → ≤2,048px(일반) / ≤1,536px(경량)**, 첫 화면 픽셀 메모리 **60.86 → ≤10.81 MiB(일반) / ≤4.32 MiB(경량)**.
    - **STEP 3 & 초기 로딩**: STEP 3 시계 문서 요소 **3,808~4,162 → 2,018~2,372개**, 미리 만든 다음 쪽 동기 전환 **11.1 → 3.4 → 2.4ms**, 초기 CDP 노드 **11,512 → 2,499개(-78%)**, `score-converter` 447음 캐시 적중 1,000회 **107.43 → 14.12ms(-87%)**.
    - **오디오 파형·좌표·회귀**: 17키 사전 합성 버퍼와 원 5-발진기 파형 정규화 상관 **≥0.99999998**(44.1/48kHz), STEP 1 음표 19,849표본·박자선 17,136표본의 원본 대비 세로 오차 **≤0.00016px**, 회귀 20/20 항목(`routes`, `judge`, `steps`, `pages`, `real_mode`, `loops`, `loops-file`, `audio_controls`, `grip`, `effects`, `qr`, `tiles`, `timbre`, `teacher`, `file://`, 4개 뷰포트, `layout`) 전부 PASS, 콘솔 오류 0건.
- **미검증 항목**: 실제 저사양 태블릿/스마트폰의 GPU·발열·메모리 압박·장시간 연속 사용, 실제 스피커 청감 및 물리 터치 지연, 공개 GitHub Pages 서버의 `Range` 응답.

## 3. 사용자의 요구·결정·피드백

- **2026-12-21**: 학교 저사양 태블릿·구형 스마트폰 렉 해소를 위한 근본 성능 최적화 요청. STEP 1·2·3 및 가상/실물 모드 모두 고려, 자동 경량화 + 수동 저사양 모드 도입, 기존 UI/UX·악보 데이터·칼림바 음색·반주·판정 정확성·부가 기능·모바일 반응형 100% 보존.
- **기존 확정 사항 (과거 세션, `업무현황/kalimba-practice/STATUS.md` 참조)**: `index.html` 단일 진입점 + `songchart` 무변경 원칙, C조 17키 실물 연주 기준(`AGENTS.md`), 커밋·푸시는 사용자 명시 승인 시에만 수행.

## 4. 주요 설계 결정과 그 이유

1. **QR 중복 닫기·리플로우 연쇄 제거 (`index.html`, `js/score-modes.js`)**: 매 타건마다 닫힌 `QrDock.close()`가 `pop.hidden`을 재기록해 `MutationObserver → space() → measure() → placeSwitch()` 강제 리플로우를 유발하던 경로를 상태 가드와 시그니처 캐시, rAF 병합으로 차단.
2. **STEP 1 동적 풀링 + 단일 GPU 스크롤 트랙 + CSS 격리 (`index.html`)**: 447음 전체 DOM(1,788노드)을 STEP 2·3에서는 아예 생성하지 않고, STEP 1에서는 정렬 이진 탐색 윈도잉 + 동적 풀링(상한 고정 없음) + `#noteTrack`/`#beatTrack` 단일 트랙 이동(24박 주기 원점 재정렬)과 `contain: strict`/`layout style`로 매 프레임 스타일·배치 비용을 대폭 축소.
3. **오디오 스케줄러 rAF 분리 + 17키 사전 합성 `AudioBuffer` (`index.html`)**: 박자·안내음 예약을 25ms 독립 타이머(160ms 선예약)로 분리하고 `guideBus`/`mainBus`를 나눠 안내음 끄기가 박자음·손 타건을 끊지 않게 함. 17키는 기존 5배음·글라이드·지수 감쇠 공식을 그대로 계산한 버퍼로 캐시해 타격당 AudioNode를 10→2개로 80% 절감(실패 시 5발진기 폴백).
4. **STEP 2 지연 단일 조판 + 물리 타일 상한·메모리 예산 (`js/staff-glyphs.js`, `js/step2-scroll-renderer.js`)**: `G.engrave`의 선택적 `metaOut`으로 임시 전체 조판·DOM 역파싱을 제거하고, 물리 폭 상한(2048/1536px) 기반 동적 분할·DPR 상한(2.0/1.5)·바이트 예산(14/7 MiB)·동시 래스터 제한(2/1)·오류 재시도 복구 적용.
5. **STEP 3 유휴 다음 쪽 사전 조판 + `outcomesVersion` O(1) 스킵 + 변환기 LRU (`js/step3-fixed-renderer.js`, `js/score-converter.js`)**: 다중 쪽 점프를 단발 교체로 바꾸고 다음 1쪽만 유휴 시간 사전 조립, 판정 변경 버전으로 미변경 프레임 비교 생략, 변환기는 무할당 입력 비교 + 16개 LRU 적용.
6. **자동/수동 저사양 모드 (`kalimbaGardenPerf_v1`)**: `연주 설정` 창에 `화면 효과`(`auto` / `normal` / `lite`) 추가. `auto`는 저사양 하드웨어 지표(`deviceMemory`/`hardwareConcurrency`) 또는 재생 중 3초 구간 2연속 지연(>33.3ms 20% 초과) 감지 시 비영구적으로 `body.perf-lite` 및 렌더러 경량화 적용.

## 5. 실패하거나 폐기한 접근법과 그 이유

- **1차 STEP 1 풀링에서 개별 음표/박자선 `style.transform` 유지**: 풀링으로 DOM 수를 447→10~25개로 줄였으나 매 프레임 ~24개 요소의 인라인 `transform`·`classList` 쓰기가 남아 6× CPU 스타일 재계산이 여전히 1,316ms(FPS 39.5)였다. 2차에서 `#noteTrack`/`#beatTrack` 단일 GPU 스크롤 트랙 + CSS `contain`으로 전환해 스타일 재계산을 713ms(자동)/512ms(경량), 6× FPS를 57.3/73.7로 끌어올렸다.

## 6. 프로젝트 목적

16곡과 자유 연주를 제공하는 17음 C조 가상·실물 칼림바 웹 연습실(STEP 1 떨어지는 노트 · STEP 2 흐르는 악보 · STEP 3 고정 악보, 오프라인 `file://` 및 GitHub Pages 지원). 자세한 곡·반주·사용 안내는 [README.md](README.md)와 [AGENTS.md](AGENTS.md)를 참고한다.
