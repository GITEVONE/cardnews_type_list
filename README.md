# 카드뉴스 디자인 유형 목록 (JSON 제공 저장소)

카드뉴스 디자인 유형 명칭 목록을 GitHub 웹에서 직접 편집(추가·삭제·공개 여부 설정)하고, GitHub Actions가 JSON 유효성을 자동 검증한 뒤 GitHub Pages를 통해 외부 프로그램용 JSON을 배포하는 저장소입니다.

## 저장소 구조

- `data/cardnews-types.json` — GitHub에서 직접 편집하는 원본 데이터 파일
- `schema/cardnews-types.schema.json` — JSON 스키마(편집기 자동완성·검증용)
- `scripts/build.mjs` — 유효성 검증 및 정적 JSON/HTML 생성 스크립트 (Node.js 20+, 외부 의존성 없음)
- `scripts/test.mjs` — 자동 테스트 스크립트
- `.github/workflows/deploy-pages.yml` — 검증·테스트·GitHub Pages 자동 배포 워크플로

---

## GitHub 웹에서 목록 직접 편집하기

1. GitHub 저장소에서 [`data/cardnews-types.json`](./data/cardnews-types.json) 파일을 엽니다.
2. 오른쪽 상단의 **연필 아이콘(Edit this file)** 을 클릭합니다.
3. 아래 규칙에 맞게 `items` 배열을 수정한 뒤 **Commit changes** 를 눌러 `main` 브랜치에 반영합니다.

### 항목 필드 설명

| 필드 | 필수 여부 | 타입 | 설명 |
| --- | --- | --- | --- |
| `id` | 필수 | string | 영문 소문자·숫자로 시작하고 `a-z`, `0-9`, `_`, `-`만 허용되는 고유 식별자 |
| `name` | 필수 | string | 다른 프로그램에 제공할 유형 명칭 (중복·빈 문자열 불가) |
| `enabled` | 필수 | boolean | 공개(제공) 여부 (`true`: 공개, `false`: 비공개) |
| `order` | 선택 | number | 정렬 순서 (숫자가 작을수록 앞에 배치, 생략 시 배열 위치 순번 사용) |

### 편집 예시

- **유형 추가**: `items` 배열에 새 객체를 추가합니다. (마지막 항목 뒤 쉼표 `,` 주의)
  ```json
  {
    "id": "collage",
    "name": "콜라주형",
    "enabled": true,
    "order": 7
  }
  ```
- **공개 / 비공개 전환**: 해당 항목의 `"enabled"` 값을 `true` 또는 `false`로 변경합니다. (`false`로 바꾸면 원본 파일에는 유지되지만 배포용 공개 JSON에서는 자동 제외됩니다.)
- **유형 삭제**: 해당 항목 객체 `{ ... }` 블록 전체를 삭제합니다. (앞뒤 쉼표 정리 필요)
- **순서 변경**: `"order"` 숫자를 수정합니다.

> **자동 검증**: 커밋 시 GitHub Actions가 JSON 문법, 중복 `id`/`name`, 잘못된 타입 등을 자동 검사합니다. 오류가 있으면 배포가 중단되고 Actions 탭에서 오류 내용을 확인할 수 있으므로, 기존 배포 JSON은 깨지지 않습니다.

---

## 외부 프로그램에서 JSON 사용하기

GitHub Pages 배포가 완료되면 아래 URL로 JSON을 바로 가져갈 수 있습니다. (`<username>`, `<repo>`는 본인 계정과 저장소 이름으로 바꿉니다.)

1. **공개 항목 상세 + 명칭 배열 (권장)**
   - URL: `https://<username>.github.io/<repo>/cardnews-types.json`
   - 예시 응답:
     ```json
     {
       "version": 1,
       "generatedAt": "2026-12-05T12:00:00.000Z",
       "count": 6,
       "items": [
         { "id": "illustration", "name": "일러스트형", "enabled": true, "order": 1 },
         { "id": "photo_editorial", "name": "사진·에디토리얼형", "enabled": true, "order": 2 },
         { "id": "hand_drawing", "name": "손그림형", "enabled": true, "order": 3 },
         { "id": "typography", "name": "타이포그래피형", "enabled": true, "order": 4 },
         { "id": "premium_brand", "name": "프리미엄·브랜드형", "enabled": true, "order": 5 },
         { "id": "infographic", "name": "인포그래픽형", "enabled": true, "order": 6 }
       ],
       "names": [
         "일러스트형",
         "사진·에디토리얼형",
         "손그림형",
         "타이포그래피형",
         "프리미엄·브랜드형",
         "인포그래픽형"
       ]
     }
     ```

2. **공개 명칭 문자열 배열 전용**
   - URL: `https://<username>.github.io/<repo>/cardnews-type-names.json`
   - 예시 응답:
     ```json
     [
       "일러스트형",
       "사진·에디토리얼형",
       "손그림형",
       "타이포그래피형",
       "프리미엄·브랜드형",
       "인포그래픽형"
     ]
     ```

3. **공개/비공개 전체 항목 목록**
   - URL: `https://<username>.github.io/<repo>/cardnews-types.all.json`
   - `enabled: false`인 비공개 항목까지 모두 포함합니다.

4. **현황 확인 페이지**
   - URL: `https://<username>.github.io/<repo>/`

### JavaScript / TypeScript 호출 예시

```js
const res = await fetch('https://<username>.github.io/<repo>/cardnews-types.json', {
  cache: 'no-store',
});
if (!res.ok) throw new Error(`HTTP ${res.status}`);
const data = await res.json();

// 명칭 목록만 필요할 때:
console.log(data.names);
// id와 함께 사용할 때:
console.log(data.items);
```

---

## 최초 GitHub 연결 및 Pages 활성화 방법

1. GitHub에서 새 저장소를 생성합니다 (예: `makecardnewstypelist`).
2. 로컬 폴더(`e:\DEV\gov\makecardnewstypelist`)에서 초기화 및 푸시를 실행합니다:
   ```powershell
   git init -b main
   git add .
   git commit -m "feat: initialize cardnews types JSON repository"
   git remote add origin https://github.com/<username>/<repo>.git
   git push -u origin main
   ```
3. GitHub 저장소 페이지에서 **Settings → Pages** 로 이동한 뒤, **Build and deployment → Source** 를 **GitHub Actions** 로 선택합니다.
4. 저장소의 **Actions** 탭에서 `Validate and Deploy Card News Types JSON` 워크플로가 완료되면 배포된 URL로 JSON을 바로 조회할 수 있습니다.

---

## 로컬 검증 및 테스트 명령어

Node.js 20 이상이 설치된 환경에서 실행할 수 있습니다.

```powershell
npm test      # 단위 테스트 실행
npm run validate  # data/cardnews-types.json 유효성 검증
npm run build     # dist/ 폴더에 배포용 JSON 및 index.html 생성
```

