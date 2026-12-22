# 현관 인트로: 다이얼 한 번으로 빛을 바꾸는 방법

홈 주소 끝에 `?intro=1`을 붙이면 이미 들어간 브라우저에서도 다시 볼 수 있습니다. 예를 들어 로컬 개발 서버가 4325번 포트라면 `http://127.0.0.1:4325/?intro=1`입니다. 일반 홈에서는 문을 열거나 건너뛴 뒤부터 다시 나오지 않습니다. 다른 페이지의 직접 링크는 가리지 않습니다.

## 처음 볼 코드 세 곳

1. [MainGridLayout.astro](../src/layouts/MainGridLayout.astro): 홈에서만 입구를 넣습니다. 탭 전환으로 갈아 끼우는 본문 밖에 있어서 글을 오갈 때마다 로고가 다시 나오지 않습니다.
2. [IntroGate.astro](../src/components/IntroGate.astro): 다이얼과 문은 그림 위에 겹친 실제 버튼입니다. 다이얼을 누르면 `turnDial()`이 `turns`에 1을 더하고 `updateRoom()`을 호출합니다. 예를 들어 다섯 번 돌리면 `5 % 4 = 1`이라 목록의 두 번째인 16시를 선택합니다. 회전 각도는 나머지를 쓰지 않고 `5 × 90 = 450`도로 계산해요. 그래야 네 번째 클릭에서 원판이 뒤로 세 칸 돌아가지 않습니다.
3. [intro.css](../src/styles/intro.css): 선택한 시각이 `data-hour="16"`으로 바뀌면 색, 밝기, 빛이 닿는 지점이 함께 변합니다. 같은 [현관 원화](../public/media/entrance-hall.webp)를 계속 쓰기 때문에 액자나 문고리의 위치가 변하지 않습니다.

## 왜 창과 바닥은 따로 움직일까요?

네 색이 칠해진 청동 원판이 한 칸 돌아갈 때 위쪽 철사 바늘은 잠깐 좌우로 떨리다가 제자리로 돌아옵니다. 가운데 축과 금속 표면의 반사광은 함께 돌지 않습니다.

로고가 끝나면 5초마다 자동으로 한 칸씩 움직입니다. 다이얼을 직접 누르면 그 방문 동안 자동 회전이 멈춥니다. 다른 곳을 누르거나 화면을 밀어도 멈추지 않습니다. 액자나 옷장이 열려 있거나 탭이 숨겨졌을 때는 회전을 건너뜁니다. 동작 줄이기가 켜져 있으면 시작하지 않습니다.

페인트칠한 창 위에 반투명한 빛을 얹고, 창에서 시작하는 사다리꼴을 흐리게 만들어 공기 중의 햇빛을 표현했습니다. 바닥에는 납작한 타원형 반사광을 둡니다. 창은 바로 반응하고 광선과 바닥은 조금 늦게 움직여 다이얼을 돌린 방향이 눈에 들어옵니다. 실제 광선을 추적하는 3D 렌더링은 아니고, 그림 위의 여러 레이어를 합성하는 방식입니다.

문과 다이얼의 위치는 모니터가 아니라 원화의 너비와 높이에 대한 비율입니다. 모바일에서 양옆이 잘려도 클릭 영역이 문고리와 따로 움직이지 않는 이유예요. 문을 열 때는 같은 그림의 문 부분만 떼어 왼쪽 경첩을 축으로 회전시킵니다.

## 액자와 옷장 열람

작은 화면에서는 현관을 좌우로 밀어 양쪽 벽을 봅니다. 액자는 왼쪽 위부터 가로 순서로 1~9번입니다. PDF는 페이지 이동, 확대와 다운로드를 지원합니다. 옷장에서는 칸을 선택하고 보관된 제품을 입혀 볼 수 있습니다. 제품을 누르면 드래그로 회전하고 휠이나 두 손가락으로 확대합니다. Esc나 뒤로가기로 한 단계씩 돌아옵니다. 방문자의 변경은 저장하지 않습니다.

## 소유자 편집과 공개

1. 저장소에서 `pnpm studio`를 실행하고 **터미널이 출력한 Hall Studio 전용 주소**를 엽니다. 주소의 임시 키는 다른 사람에게 공유하지 마세요. 일반 개발 서버나 배포본에서는 편집 API가 실행되지 않습니다.
2. 오른쪽 위의 잠금 스위치를 연필로 옮겨 엽니다. 액자 안쪽을 클릭하거나 사진·PDF를 놓고 제목, 날짜, 메모를 제자리에서 편집합니다. 다시 잠그면 저장되고 현관에도 표시됩니다. 날짜는 촬영 정보 → 파일명 → 수정일 순으로 추정합니다. 기록 아이콘에서 이전 버전을 불러오거나 삭제할 수 있습니다. 복원 후 다시 잠가야 반영됩니다.
3. 옷장의 빈칸을 누르면 오른쪽에 쇼핑 웹페이지가 열립니다. 스튜디오에서는 상품 사진을 칸으로 끌어 놓거나, 사진을 한 번 눌러 선택한 칸에 배치합니다. 검색창 왼쪽에서 페플·언더70·더액션·Olive를 바꿀 수 있습니다. 상품명은 상세 페이지로, ↗는 원본 사이트로 연결됩니다. 일반 열람 화면에서는 개인 옷장을 편집하지 않습니다.
4. SegFormer로 의류 영역을 분리하고 사진과 Depth Anything의 깊이 추정값을 착장용 3D 형태에 적용합니다. 옆면과 뒷면은 추정이며 실제 재단을 복원하지 않습니다. 스튜디오에서 옷장을 열 때 오늘 가격 기록이 없는 상품의 원문을 조회합니다. 통화별로 가격을 누적하며 수집 전 과거 가격을 추정하지 않습니다.
5. 언어와 생성형 분석은 기존 전역 값 `hall-language`와 `hall-generate`를 따릅니다. 생성형 분석을 켜면 SmolVLM과 한·영 OCR이 사진을 설명하고 제목과 추정 날짜를 보정합니다. 모델은 최초 사용 시 다운로드되며 처리는 로컬에서 이뤄집니다.
6. 개인 자료와 수정 기록은 홈 디렉터리의 `.bluearchitect`에만 저장됩니다. 수정 기록 팝업의 **전시 설정**에서 공개할 자료와 메모를 선택하고 **공개본 만들기**를 누르면 [전시 목록](../src/archive/catalog.json)과 공개 미디어가 생성됩니다. 원본 PDF와 공개한 메모는 누구나 볼 수 있습니다. 배포는 기존 절차를 따릅니다.

블로그 상단의 열린 문 아이콘으로 현관에 다시 들어갑니다. 원화 변경 시 [배치 설정](../src/archive/layout.ts)의 이미지, 가로·세로 픽셀, 액자·옷장·선반·소품의 사각형(x, y, 폭, 높이)을 맞춥니다. 문·다이얼과 빛의 위치가 바뀌면 [intro.css](../src/styles/intro.css)의 해당 좌표도 조정합니다.

## 문에서 재생기까지

노란 칸에서 문을 누르면 `finish(true)`가 `intro:enter` 이벤트를 보냅니다. [jukebox.ts](../src/scripts/jukebox.ts)는 이 신호를 받자마자 기존 재생기로 곡을 시작합니다. 커튼이 열릴 때까지 기다리지 않는 이유는 브라우저가 사용자의 클릭과 재생 요청을 같은 동작으로 인식하도록 하기 위해서입니다. 건너뛰기와 Esc는 음악을 시작하지 않습니다.

**직접 실험:** 16시 설정의 `--floor-x`를 `25%`에서 `70%`로 바꾼 뒤 다이얼을 한 번 눌러 보세요. 창은 그대로인데 바닥 반사광만 오른쪽으로 이동합니다. 실험이 끝나면 원래 값으로 돌려놓으세요.

## 배경 제작 기록

내장 ImageGen으로 이전 현관을 수정한 뒤 WebP로 압축했습니다. 수정 프롬프트:

> Edit this original painted entrance background, same exact ultra-wide 2.4:1 composition, straight-on. Preserve its enchanting hand-painted gouache anime art, rich tones of faded teal botanical wallpaper and reddish walnut wainscoting. NO lights inside, no lamps, the fanlight is the ONLY light source. Three precise architectural changes:
> CENTER: A deep short recessed passage. Keep the large wooden arched casing at the front plane, but recess the single closed rectangular wooden door and its radial semicircular fanlight a full meter BACK into the wall. Show the depth with a wide pale textured plaster vaulted soffit all around inside the arch, clearly visible thick side reveals on both sides, shadows and a receding plank floor at threshold. Door is straight-on, hinges on left, brass knob on right. Door leaf itself ~15% of total picture width. No steps, no barrier. Leave the wallpaper area to immediate RIGHT of the arch clear, blank from x=63% to 73% for a separate mechanism to be overlaid later. Do not draw mechanism, pipe or dial.
> LEFT: Completely remove books, ivy, chest and props. Instead hang EXACTLY NINE equal elegant small walnut picture frames in one precise regular 3 columns x 3 rows gallery on the wall at left. Frames are portrait orientation, aligned straight, beveled dark walnut, thin old brass inner trim and flat BLANK muted dark teal linen inserts, absolutely no imagery, prints or writing. This is a display wall for the owner to fill later. Place all nine frames left of arch, occupying the area x=8% to 30% of canvas and y=7% to 73%. Identical sizes, not touching. 
> RIGHT: Completely remove coat stand, umbrella, scarf and bag. Build one beautiful empty open-faced dark carved wooden hall wardrobe against the far right wall occupying x=75% to 96%, extending to floor. A long hanging compartment with a single bare clothes hanger and brass rail; an adjacent stack of empty open display cubbies for hats and dolls; low empty shoe shelf. Emphasize tiny brass details, tactile edge wear and shadowed recesses. Absolutely no clothing, dolls or accessories already in place. 
> Preserve finely observed brushwork, atmospheric overcast light, intriguing quiet mood, inviting animated film quality. Edge-to-edge full bleed environment only. No text or people.

이전 현관의 프롬프트:

> Original hand-painted Japanese anime background art for an interactive website, wide panoramic 2.4:1 landscape, edge to edge, no letterbox or text. Perfectly straight-on symmetrical frontal view inside the entrance hall of an old European locksmith's cottage, looking directly at the INSIDE of a single CLOSED tall dark reddish walnut front door precisely at image center. Above door is one luminous semicircular arched fanlight window with fine dark radial muntins, pale cool sky, the ONLY light source. The door has simple carved rectangular panels, small brass knob on right, dark iron hinges. Door and its integral arch occupy about 24 percent of composition width and 80 percent height. Show whole arch, threshold and strip of worn wooden floor at bottom. Leave a plain bare patch of wallpaper immediately right of the door for an interactive dial to be installed later; do not paint a dial. Muted dusty teal vintage botanical wallpaper above rich dark wood wainscoting, carved moldings. Small antique chest with botanical specimen books and trailing ivy on far left, tall old dark wooden coat stand with a russet scarf, umbrella and leather satchel on far right. Everything quietly lived in, tactile, detailed with deliberate brushstrokes and layered gouache pigment, sophisticated theatrical anime film background painting, soft pencil outlines, subtle grain, elegant subdued jewel tones, atmospheric depth, dreamlike stillness. Soft overcast outdoor daylight from the fanlight only; dim cool shadows and restrained natural reflected light. No artificial light, no candles, no lamps, no illuminated props, no other windows, no bright light shafts, no people, no lettering, no UI, no borders. Not photorealistic, not CGI. Horizontal panoramic cinematic framing.
