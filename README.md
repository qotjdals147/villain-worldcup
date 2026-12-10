# 32강 빌런 월드컵 (villain-worldcup)

앱팩(AppPack) 스낵 시리즈 — 최악의 연애 빌런·직장인 극대노 순간·야식 최강자 세 주제,
후보 32개씩 총 96개로 하는 32강(또는 16강) 1:1 토너먼트 웹앱입니다.

- 배포: https://villain-worldcup.pages.dev (Cloudflare Pages, 앱팩 공용 계정)
- 저장소: `qotjdals147/villain-worldcup` (public)
- 포탈: https://apppack.pages.dev

## 기능
- 주제 3종 × 후보 32개, 32강(31경기)·16강(15경기) 선택
- 1:1 토너먼트 — 마음이 가는 쪽을 누르면 다음 경기, 진행률·라운드 표시
- 우승·준우승·4강 결과, 주제별 역대 우승 기록
- 결과 카드 PNG + Web Share API(모바일 공유 시트), PC는 다운로드 + 결과 문구 복사
- 주제별 색상 테마, 라이트/다크 자동, 한 손 조작(카드 전체가 버튼)
- 저장 키 `ap_villain_worldcup_v1` (localStorage)

## 구조
```
index.html          화면 + SEO 메타 + JSON-LD + 애드센스 슬롯
styles.css          스타일(주제 색상 변수, 라이트/다크 자동)
app.js              토너먼트 엔진(대진·진행·결과 카드)
data.js             생성 파일 — tools/content.py 원본에서 build.py가 생성
privacy/ terms/     개인정보처리방침 / 이용약관
tools/content.py    주제와 후보 원본
tools/build.py      data.js 생성 + index.html 후보 목록 갱신
robots.txt sitemap.xml ads.txt
```

## 후보 추가·수정
`tools/content.py`의 THEMES에서 해당 주제 `items`에 `{"t": 제목, "d": 설명}`을 넣고
```bash
python3 tools/build.py     # data.js와 index.html 후보 목록 갱신
```
후보가 32개를 넘겨도 되고, 모자라면 그만큼만(2의 거듭제곱) 토너먼트가 돕니다. 최소 4개.

## 수익화·검색
- Google AdSense 게시자 ID `ca-pub-1889583966867923` (배성민 님 본인 계정, 2026-12-10부터 적용)
- `ads.txt`, `robots.txt`, `sitemap.xml`, Open Graph, canonical, JSON-LD(WebApplication·BreadcrumbList·FAQPage)

## 콘텐츠 기준
후보는 커뮤니티에서 실제로 찬반·공감이 갈렸던 구체적 장면을 각색해 씁니다. 실존 인물을 지목하지 않습니다.
