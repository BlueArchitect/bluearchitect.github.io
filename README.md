# BlueArchitect 블로그 — 게시글 작성법

[블로그 홈](https://bluearchitect.github.io/) · [GitHub 프로필](https://github.com/BlueArchitect)

게시글은 [`src/content/posts/`](./src/content/posts/) 아래의 Markdown 파일입니다. 이 README는 저장소 문서이며 블로그 글로 발행되지 않습니다.

## 새 글 만들기

1. 저장소 루트에서 `pnpm install`로 의존성을 설치합니다. [`package.json`](./package.json)의 `packageManager`에 지정된 pnpm 버전을 사용합니다.
2. `pnpm new-post my-first-post`를 실행하거나 `src/content/posts/my-first-post.md`를 직접 만듭니다. 생성 스크립트는 기본값을 `draft: false`로 넣으므로 작성 중인 글은 `true`로 바꿉니다.
3. 파일 맨 위에 아래처럼 YAML 메타데이터(frontmatter)를 적고, 닫는 `---` 아래에 Markdown 본문을 작성합니다. 글 제목은 테마가 표시하므로 본문 소제목은 `##`부터 사용합니다.

```markdown
---
title: "첫 번째 게시글"
published: 2026-12-15
description: "이 글에서 다루는 내용을 한 문장으로 설명합니다."
tags: ["기록"]
category: "블로그"
draft: true
lang: "ko"
---

이 글을 쓰는 이유와 독자가 얻어 갈 내용을 소개합니다.

## 본문

예제, 설명, 참고 링크를 적습니다.
```

예시 날짜는 실제 최초 게시일로 바꿉니다. 파일명에는 영문 소문자와 하이픈을 권장합니다. 위 예시의 글 주소는 `/posts/my-first-post/`이므로, 발행 후 파일명을 바꾸면 기존 주소도 달라집니다.

## 메타데이터

정확한 필드 정의는 [콘텐츠 스키마](./src/content/config.ts)를 기준으로 합니다.

| 필드 | 값과 용도 |
| --- | --- |
| `title` | 필수 문자열. 콜론이 들어가는 제목은 따옴표로 감쌉니다. |
| `published` | 필수 날짜. `YYYY-MM-DD` 형식으로 작성합니다. |
| `updated` | 선택 날짜. 게시 후 내용을 수정한 날짜입니다. |
| `description` | 선택 문자열. 글 목록과 페이지 설명에 쓰이는 짧은 요약입니다. |
| `tags` | 선택 문자열 배열. 예: `["Astro", "기록"]`. |
| `category` | 선택 문자열. 글을 분류하며, 없으면 생략합니다. |
| `image` | 선택 문자열. 대표 이미지 경로입니다. 글 옆의 파일을 쓰려면 `./cover.png`처럼 적습니다. |
| `draft` | 선택 불리언. `true`면 개발 서버에서는 보이지만 배포용 빌드에서 제외됩니다. 생략 시 `false`입니다. |
| `lang` | 선택 문자열. 한국어 글에는 `"ko"`를 씁니다. 생략하면 사이트 언어를 따릅니다. |

이미지를 함께 관리할 때는 `src/content/posts/my-first-post/index.md`와 같은 폴더에 `cover.png`를 둡니다. 대표 이미지에 `/images/cover.png`를 쓰면 `public/images/cover.png`를, `https://` 또는 `http://`로 시작하는 URL을 쓰면 외부 이미지를 가리킵니다. 자동으로 계산되는 이전·다음 글 필드(`prevTitle`, `prevSlug`, `nextTitle`, `nextSlug`)는 작성하지 않습니다.

## 본문 문법: Markdown과 수식

| 용도 | 문법 |
| --- | --- |
| 제목·문단 | `#`, `##`, `###`으로 제목 수준을 지정하고, 문단 사이에 빈 줄을 둡니다. |
| 강조·인라인 코드 | `_기울임_`, `**굵게**`, 백틱으로 감싼 인라인 코드. 한글과 유니코드도 그대로 쓸 수 있습니다. |
| 목록·인용·구분선 | `- 항목`, `1. 항목`, 들여쓴 하위 목록, `> 인용`, 앞뒤를 비운 줄의 `---`. 목록 항목의 계속 문단은 본문 시작 위치에 맞춰 들여씁니다. 여러 문단을 인용할 때는 빈 줄에도 `>`를 붙입니다. |
| 링크·이미지 | `[이름](https://example.com)`, `[이름](./other-page/)`, `[이름](#문서-내-제목)`, `![대체 텍스트](./diagram.png "이미지 제목")`. 상대 링크는 실제 게시 주소에서 확인합니다. |
| 각주 | 본문에서 `[^note]`, 문단 아래에 `[^note]: 각주 내용`을 씁니다. |
| 코드 블록 | 세 백틱으로 감싸고 시작 줄에 `python`, `js` 같은 언어를 붙일 수 있습니다. 네 칸 들여쓰기로도 코드 블록을 만들 수 있지만, 언어 지정이나 아래 옵션에는 백틱 블록을 사용합니다. |
| 수식 | 인라인은 `$\omega = d\phi / dt$`, 독립 수식은 시작·끝 줄의 `$$` 사이에 LaTeX를 씁니다. 예제의 `\begin{equation*} … \end{equation*}` 같은 환경은 복사 후 KaTeX 미리보기로 확인합니다. |
| 특수 문자 | `\*`처럼 역슬래시로 Markdown 기호를 문자 그대로 표시합니다. 문장 부호는 `—`, `–`, `…`를 직접 쓰면 렌더러의 `---`, `--`, `...` 자동 변환 여부에 의존하지 않습니다. |

표는 아래처럼 GFM 파이프 문법을 사용합니다.

```markdown
| 옵션 | 기본값 |
| --- | --- |
| 테마 | 자동 |
```

원본 Markdown 예제에는 **Pandoc 전용 표·표 캡션·여러 줄 표, 정의 목록, 줄 블록**도 있었습니다. 이 블로그에서는 해당 문법의 렌더링을 보장하지 않으므로 표에는 위 파이프 문법을, 캡션에는 표 앞뒤의 일반 문단을, 정의에는 목록을 사용합니다. 줄을 그대로 나누려면 줄 끝에 공백 두 개를 두거나 코드 블록을 사용합니다.

## Fuwari 확장 문법

아래 예제는 **게시글 본문용**입니다. GitHub에서 이 README를 열었을 때 예제 코드가 블로그처럼 렌더링되지는 않습니다.

```markdown
::github{repo="BlueArchitect/bluearchitect.github.io"}

:::note[직접 지정한 제목]
알아둘 내용입니다.
:::

> [!TIP]
> GitHub 방식의 강조 박스도 사용할 수 있습니다.

정답은 :spoiler[**여기**에 있습니다].
```

- 저장소 카드는 페이지 로드 시 GitHub에서 공개 저장소 정보를 가져옵니다.
- 강조 박스 유형은 `note`(참고), `tip`(팁), `important`(중요), `warning`(경고), `caution`(주의)입니다. `:::note`처럼 제목을 생략할 수 있고, GitHub 인용 문법에서는 대문자 유형을 사용합니다.
- 스포일러 안에도 굵게 등 인라인 Markdown을 쓸 수 있습니다.

## 코드 블록 옵션: Expressive Code

여는 백틱 뒤에 언어와 옵션을 적습니다. 한 블록에 여러 옵션을 조합할 수 있고, 줄 지정은 **코드 블록 안의 줄**을 기준으로 합니다.

````markdown
```js title="example.js" {1} del={2} ins={3-4} showLineNumbers startLineNumber=5
const message = "안녕하세요";
console.log("이전 출력");
console.log(message);
console.log("새 줄");
```
````

| 기능 | 여는 백틱 뒤에 적을 예시 |
| --- | --- |
| 언어 색상 강조·ANSI 출력 | `js`, `python` 등. 기본 ANSI 색상, 256색, RGB나 굵기·밑줄 등을 표시하려면 `ansi`와 실제 ANSI 이스케이프 시퀀스를 사용합니다. 문자로 입력한 `\u001b`는 실제 ESC가 아닙니다. |
| 편집기·터미널 프레임 | `js title="example.js"`를 쓰거나 파일명을 첫 줄 주석(예: HTML의 `<!-- src/index.html -->`)으로 적습니다. `bash`나 `powershell title="터미널 예제"`는 터미널 프레임으로 표시됩니다. `frame="none"`으로 프레임을 숨기거나 `frame="code"`로 편집기 프레임을 지정합니다. |
| 줄 강조·삽입·삭제 | `{1, 4, 7-8}`, `mark={6}`, `ins={3-4}`, `del={2}`. 짧은 라벨은 `{"A":5}`, 긴 라벨은 `del={"2. 이전 구현 제거:":7-8}`처럼 씁니다. |
| diff | `diff` 블록에서 `+`·`-`로 변경 줄을 표시합니다. 일반 diff 헤더(`---`, `+++`, `@@`)도 사용할 수 있고, `diff lang="js"`로 JavaScript 강조를 함께 적용할 수 있습니다. |
| 줄 안의 일부 강조 | `js "문자열" ins="추가" del="삭제"` 또는 `ts /ye[sp]/`. 정규식에서 슬래시 자체는 `\/`로 이스케이프합니다. |
| 줄바꿈 | 현재 테마 기본값은 `wrap: true`입니다. `wrap=false`로 끄고, `wrap preserveIndent=false`로 줄바꿈 시 들여쓰기를 유지하지 않도록 할 수 있습니다. `wrap preserveIndent`는 들여쓰기를 유지합니다. |
| 접기 | `collapse={1-5, 12-14}`는 지정 범위를 처음에 접어 둡니다. |
| 줄 번호 | `showLineNumbers` 또는 `showLineNumbers=false`. `startLineNumber=5`는 표시 번호를 5부터 시작합니다. 현재 설정에서 `shellsession`은 줄 번호가 기본으로 꺼져 있습니다. |

## 영상 삽입

YouTube나 Bilibili의 공유 메뉴에서 **임베드 코드**를 복사하고, YAML 메타데이터 아래 **본문에 코드 블록 없이** 붙여 넣습니다. 재생이 허용된 영상의 임베드 주소를 사용합니다.

```html
<iframe width="100%" height="360" src="https://www.youtube.com/embed/VIDEO_ID"
  title="영상 제목" loading="lazy" allowfullscreen></iframe>
```

Bilibili는 `https://player.bilibili.com/player.html?bvid=VIDEO_ID&amp;p=1` 형태를 사용합니다. `VIDEO_ID`를 실제 영상 ID로 바꾼 뒤 미리보기에서 재생을 확인합니다.

## 미리보기와 발행

- **작성 중:** `pnpm dev`를 실행하고 터미널에 표시된 로컬 주소에서 본문, 링크, 이미지를 확인합니다.
- **발행 준비:** `draft: false`로 바꾼 뒤 `pnpm build`로 정적 페이지와 검색 인덱스를 생성합니다. `pnpm preview`에서 배포용 결과를 확인합니다.
- **발행:** 변경사항이 `main`에 반영되면 [GitHub Pages 워크플로](./.github/workflows/deploy.yml)가 배포합니다. 초안은 배포에서 제외되지만, 공개 저장소에 올린 원본 파일은 GitHub에서 볼 수 있습니다.

삭제한 글이나 이미지가 로컬 빌드에 계속 잡히면 `pnpm exec astro sync --force`로 콘텐츠 캐시를 갱신하고 `pnpm build`를 다시 실행합니다.

## AI와 함께 작성할 때

- 새 글은 위 템플릿을 따라 `src/content/posts/`에 Markdown으로 작성합니다. 기존 글 수정은 해당 파일을 그대로 편집하고 파일명, 최초 게시일, 기존 메타데이터를 불필요하게 바꾸지 않습니다.
- 새 글의 공개 여부가 명시되지 않으면 `draft: true`로 둡니다. 확인하지 못한 출처, 실행 결과, 버전은 추측해서 넣지 않습니다.
- 글에 필요한 이미지와 Markdown만 변경합니다. 작성 후 `pnpm build`로 확인하고, 변경한 파일 경로와 초안 여부를 알려 줍니다.

테마: [Fuwari](https://github.com/saicaca/fuwari).
