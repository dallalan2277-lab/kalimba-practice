# AGENTS.md — 칼림바 정원 (AI 작업자 공통)

- 곡을 새로 넣거나 채보(도트)를 고치기 전에 [docs/FALLING_SCORE_DIGITIZING_GUIDE.md](docs/FALLING_SCORE_DIGITIZING_GUIDE.md)를 먼저 읽고 그 순서를 따른다.
- 오선·숫자 악보를 옮기거나 반주를 만들고 고칠 때는 [악보 판독과 반주 검수](docs/SCORE_AND_ACCOMPANIMENT.md)도 읽는다. 반주만 고칠 때는 기존 도트를 보존하고 ‘혼자 연주’에서 박자가 들리는지 확인한다.
- 사이트는 `index.html` 하나로 돈다(채보는 그 안의 `<script id="songchart">`). `songs.js`는 불러오지 않는 옛 파일이다.
- 원본 영상·음원과 채보 전체 덤프는 이 저장소에 넣지 않는다.
- commit·push는 선생님이 요청할 때만 한다. push하면 바로 공개 사이트에 반영된다.
