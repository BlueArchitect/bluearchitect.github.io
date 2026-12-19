# 코드로 따라가는 주크박스

블로그 상단에서 **Home → About → Archive → Music** 탭을 고를 수 있습니다. 음악 화면에서 ▶를 누른 뒤 다른 탭으로 나가도 음악은 이어지고, Music 탭 옆 유리창에 제목이 오른쪽에서 왼쪽으로 흘러갑니다. **My World**를 켜면 같은 재생기를 비 오는 작업실에서 조작하게 됩니다.

## 버튼을 누른 뒤 코드에서 일어나는 일

1. **화면과 데이터가 만납니다.** [jukebox-tracks.ts](../src/jukebox-tracks.ts)의 곡 한 줄은 제목과 음원 주소를 갖고 있습니다. [Jukebox.astro](../src/components/Jukebox.astro)는 이 목록을 곡 버튼으로 바꾸고, 각 버튼에 `data-track` 같은 속성으로 주소를 적어 둡니다. 화면에 보이지 않지만 브라우저의 스크립트가 읽을 수 있는 정보예요.
2. **클릭이 오디오를 움직입니다.** [jukebox.ts](../src/scripts/jukebox.ts)에서 ▶나 곡 버튼을 누르면 `selectTrack()`이 곡을 고릅니다. `loadTrack()`이 그 곡의 주소를 단 하나의 `<audio>`에 넣고, `playTrack()`이 브라우저에 실제 재생을 요청합니다. 첫 재생을 누르기 전에는 28 MiB짜리 FLAC에 접근하지 않습니다.
3. **화면은 오디오의 실제 상태를 따라갑니다.** 브라우저가 `play`, `pause`, `timeupdate` 이벤트를 보내면 버튼 아이콘과 진행 막대가 갱신됩니다. 예를 들어 파일이 재생에 실패했는데 화면만 ‘재생 중’으로 바뀌지 않도록, 버튼 클릭과 재생 상태 갱신을 분리했습니다.
4. **다음 곡을 고릅니다.** `trackIndex`는 현재 곡의 순번입니다. 다음 곡은 `trackIndex + 1`이며 곡이 끝났을 때도 같은 경로로 넘어갑니다. 마지막 곡이 끝나면 정지합니다. 화면을 열어 둔 채 곡을 바꾸면 이전 CD가 파우치 오른쪽으로 빠지고 새 CD가 들어옵니다. 지금은 곡이 하나라 이전·다음 버튼이 비활성화되어 있습니다. 뒤의 두 CD는 재생목록에 없는 곡이 아니라 겹쳐 보이는 디자인입니다.

## 화면은 바뀌는데 왜 음악은 안 끊길까요?

- **블로그 안에서 페이지 이동:** [astro.config.mjs](../astro.config.mjs)의 `containers`를 보면 페이지 이동 때 Swup이 교체하는 영역은 `#swup-container`와 `#toc`입니다. [MainGridLayout.astro](../src/layouts/MainGridLayout.astro)에서 상단바와 오디오는 두 영역 바깥에 있어요. 탭을 바꿔도 둘 다 새로 만들지 않습니다. 새로고침은 문서 전체를 새로 여는 동작이라 이와 달리 재생이 멈춥니다.
- **탭 순서가 이동 방향을 정하는 이유:** [MainGridLayout.astro](../src/layouts/MainGridLayout.astro)는 상단 링크를 화면에 그려진 순서대로 읽습니다. 새 탭의 순번이 더 크면 [transition.css](../src/styles/transition.css)가 기존 화면을 왼쪽으로 보내고 다음 화면을 오른쪽에서 들여옵니다. 순번이 더 작으면 반대로 움직입니다. 상단바는 움직이는 영역에 속하지 않고, 현재 탭은 `aria-current`로 표시합니다.
- **유리 파우치:** [jukebox.css](../src/styles/jukebox.css)에서 뒷면 → 겹친 CD → 앞 CD → 반투명 앞면 순으로 쌓습니다. 앞면 너비를 줄여 앞 CD의 오른쪽이 밖으로 나오게 했습니다.
- **같은 DOM, 다시 실행되는 스크립트:** 빌드된 사이트에서는 페이지가 바뀔 때 스크립트가 다시 실행되는 경우도 있습니다. 플레이어에 `data-jukebox-ready` 표시를 남겨 두면, 같은 버튼에 클릭 이벤트를 두 번 붙이지 않습니다. 이 표시가 없으면 클릭 한 번에 ‘일시 정지’ 다음 ‘재생’이 연달아 실행될 수 있어요.
- **My World 전환:** [jukebox.ts](../src/scripts/jukebox.ts)의 `setupMyWorld()`는 창에 `data-world` 속성을 붙이거나 뗍니다. [jukebox.css](../src/styles/jukebox.css)가 그 속성을 보고 같은 재생기를 전체 화면 작업실로 배치합니다. 오디오를 건드리지 않으므로 ON/OFF 전환도 음악을 끊지 않습니다.
- **모바일 상단바:** [MainGridLayout.astro](../src/layouts/MainGridLayout.astro)의 스크롤 코드가 현재 위치와 직전 기준점을 비교합니다. 12px 미만의 작은 움직임은 무시하고, 아래로 충분히 움직이면 `navbar-collapsed`를 붙입니다. [main.css](../src/styles/main.css)는 이 클래스를 보고 바 전체를 위로 보내고 44px 높이의 손잡이만 남깁니다. 위로 스크롤하거나 손잡이를 누르면 바가 다시 열립니다.

## 직접 해 보기: 곡 한 개 추가하기

1. 사이트에서 재생해도 되는 음원 파일을 [주크박스 미디어 폴더](../public/media/jukebox/)에 넣습니다. 예를 들어 `second-track.mp3`라는 이름을 사용합니다.
2. [jukebox-tracks.ts](../src/jukebox-tracks.ts)의 배열 끝에 새 항목을 추가합니다. `src`는 브라우저 주소이므로 앞에 `public`을 붙이지 않습니다. 표지와 제작자(`artist`), 곡 길이(`duration`, 예: `"2:11"`)는 선택 항목입니다. 오른쪽 목록은 이 정보를 바로 표시하고, CD 아래 진행 바는 재생 파일을 읽은 후 실제 길이를 사용합니다.

   ```ts
   {
       title: "Second Track",
       src: "/media/jukebox/second-track.mp3",
   },
   ```

3. `pnpm dev`로 블로그를 열어 ▶를 누른 뒤 **다음 곡**을 눌러 봅니다. 제목과 CD가 함께 바뀌면 성공입니다. 두 항목의 순서를 바꿔 보고 재생 순서까지 달라지는지 확인해 보세요.

글이 삭제된 브랜치를 통합한 뒤 빌드가 예전 글이나 표지를 계속 찾는다면, `pnpm astro sync --force`로 로컬 콘텐츠 캐시를 다시 만든 다음 빌드해 보세요. 이미 삭제한 글을 다시 넣을 필요는 없습니다.

## 작업실 배경

[listening-room.webp](../public/media/jukebox/listening-room.webp)는 내장 ImageGen에서 생성하고 웹용으로 압축했습니다. 생성 프롬프트의 핵심은 “비 오는 밤, 호두나무 책상을 약간 내려다보는 1인칭 고정 시점. 청록색 창과 따뜻한 램프, 소품은 양옆에만, 주크박스를 놓을 중앙은 비워 두고 글자나 인물은 넣지 않기”였습니다. 화면 속 버튼과 CD는 사진에 그려진 것이 아니라 브라우저가 별도로 배치하는 요소입니다.
