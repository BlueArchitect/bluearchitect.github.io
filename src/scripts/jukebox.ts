function setupJukebox(player: HTMLElement, launcher: HTMLAnchorElement) {
	const ticker = launcher.querySelector<HTMLElement>("[data-ticker]")!;
	const audio = player.querySelector("audio")!;
	const tracks = Array.from(
		player.querySelectorAll<HTMLButtonElement>("[data-track]"),
	);
	const tickerTitle = launcher.querySelector<HTMLElement>(
		"[data-ticker-title]",
	)!;
	const previous = player.querySelector<HTMLButtonElement>("[data-previous]")!;
	const next = player.querySelector<HTMLButtonElement>("[data-next]")!;
	const playback = player.querySelector<HTMLButtonElement>("[data-play]")!;
	const playIcon = player.querySelector<HTMLElement>("[data-play-icon]")!;
	const pauseIcon = player.querySelector<HTMLElement>("[data-pause-icon]")!;
	const seek = player.querySelector<HTMLInputElement>("[data-seek]")!;
	const elapsed = player.querySelector<HTMLElement>("[data-elapsed]")!;
	const duration = player.querySelector<HTMLElement>("[data-duration]")!;
	const disc = player.querySelector<HTMLElement>("[data-disc]")!;
	const discCover =
		player.querySelector<HTMLImageElement>("[data-disc-cover]")!;
	const playerStatus = player.querySelector<HTMLElement>(
		"[data-player-status]",
	)!;
	const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
	let trackIndex = 0;
	let playbackRequest = 0;
	let outgoingDisc: HTMLElement | undefined;

	function formatTime(seconds: number) {
		const wholeSeconds = Math.floor(seconds);
		return `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, "0")}`;
	}

	function showPlayerStatus(message: string) {
		playerStatus.textContent = message;
		playerStatus.hidden = !message;
	}

	function syncTimeline() {
		const canSeek = Number.isFinite(audio.duration) && audio.duration > 0;
		seek.disabled = !canSeek;
		seek.max = canSeek ? String(audio.duration) : "0";
		seek.value = canSeek ? String(audio.currentTime) : "0";
		elapsed.textContent = formatTime(audio.currentTime);
		duration.textContent = canSeek
			? formatTime(audio.duration)
			: (tracks[trackIndex].dataset.trackDuration ?? "–:––");
		seek.setAttribute(
			"aria-valuetext",
			`${elapsed.textContent} / ${duration.textContent}`,
		);
	}

	function syncPlayback() {
		const playing = !audio.paused && !audio.ended;
		player.toggleAttribute("data-playing", playing);
		launcher.toggleAttribute("data-playing", playing);
		playback.setAttribute("aria-label", playing ? "Pause" : "Play");
		playIcon.hidden = playing;
		pauseIcon.hidden = !playing;
	}

	function syncTrack() {
		const track = tracks[trackIndex];
		tracks.forEach((item) => {
			if (item === track) item.setAttribute("aria-current", "true");
			else item.removeAttribute("aria-current");
		});
		previous.disabled = trackIndex === 0;
		next.disabled = trackIndex === tracks.length - 1;

		const cover = track.dataset.cover;
		if (cover) discCover.src = cover;
		else discCover.removeAttribute("src");
		discCover.hidden = !cover;

		const title = track.dataset.title ?? "";
		tickerTitle.textContent = title;
		ticker.hidden = !title;
		launcher.setAttribute("aria-label", `Music: ${title}`);
	}

	function loadTrack(index: number) {
		const track = tracks[index];
		if (!track?.dataset.track) return;
		playbackRequest++;
		audio.pause();
		trackIndex = index;
		audio.src = track.dataset.track;
		audio.load();
		showPlayerStatus("");
		syncTrack();
		syncTimeline();
		syncPlayback();
	}

	async function playTrack() {
		const request = ++playbackRequest;
		showPlayerStatus("");
		try {
			await audio.play();
		} catch {
			if (request === playbackRequest) {
				showPlayerStatus("Playback could not start. Press Play to retry.");
				syncPlayback();
			}
		}
	}

	function selectTrack(index: number, autoplay: boolean) {
		if (index < 0 || index >= tracks.length) return;
		if (index !== trackIndex || !audio.getAttribute("src") || audio.error) {
			if (
				index !== trackIndex &&
				!reduceMotion.matches &&
				player.getClientRects().length > 0
			) {
				outgoingDisc?.remove();
				disc.getAnimations().forEach((animation) => animation.cancel());
				const ejected = disc.cloneNode(true) as HTMLElement;
				outgoingDisc = ejected;
				disc.before(ejected);
				ejected.animate(
					[
						{ transform: "translateX(0)", opacity: 1 },
						{ transform: "translateX(45%)", opacity: 0 },
					],
					{ duration: 240, easing: "ease-in", fill: "forwards" },
				).onfinish = () => ejected.remove();
				disc.animate(
					[
						{ transform: "translateX(45%)", opacity: 0 },
						{ transform: "translateX(0)", opacity: 1 },
					],
					{ delay: 240, duration: 280, easing: "ease-out", fill: "backwards" },
				);
			}
			loadTrack(index);
		}
		if (autoplay) void playTrack();
	}

	previous.addEventListener("click", () =>
		selectTrack(trackIndex - 1, !audio.paused),
	);
	next.addEventListener("click", () =>
		selectTrack(trackIndex + 1, !audio.paused),
	);
	tracks.forEach((track, index) =>
		track.addEventListener("click", () => selectTrack(index, true)),
	);
	document.addEventListener("intro:enter", () => {
		if (audio.paused) selectTrack(trackIndex, true);
	});

	playback.addEventListener("click", () => {
		if (audio.paused || audio.ended) {
			selectTrack(trackIndex, true);
		} else {
			playbackRequest++;
			audio.pause();
		}
	});
	seek.addEventListener("input", () => {
		if (!seek.disabled) audio.currentTime = seek.valueAsNumber;
	});
	for (const event of ["durationchange", "timeupdate", "emptied"]) {
		audio.addEventListener(event, syncTimeline);
	}
	audio.addEventListener("play", syncPlayback);
	audio.addEventListener("pause", syncPlayback);
	audio.addEventListener("playing", () => showPlayerStatus(""));
	audio.addEventListener("ended", () => {
		syncPlayback();
		selectTrack(trackIndex + 1, true);
	});
	audio.addEventListener("error", () => {
		showPlayerStatus("Audio could not load. Press Play to retry.");
		syncPlayback();
	});
	discCover.addEventListener("error", () => {
		discCover.hidden = true;
	});
}

function setupMyWorld(player: HTMLElement) {
	const toggle = player.querySelector<HTMLButtonElement>(
		"[data-world-toggle]",
	)!;
	const mode = player.querySelector<HTMLElement>("[data-world-state]")!;
	const room = player.querySelector<HTMLImageElement>("[data-room]")!;
	const loading = player.querySelector<HTMLElement>("[data-room-loading]")!;
	const error = player.querySelector<HTMLElement>("[data-room-error]")!;
	let roomState: "idle" | "loading" | "ready" | "error" = "idle";

	function syncRoom() {
		const enabled = player.hasAttribute("data-world");
		toggle.setAttribute("aria-pressed", String(enabled));
		mode.textContent = enabled ? "ON" : "OFF";
		room.hidden = !enabled || roomState !== "ready";
		loading.hidden = !enabled || roomState !== "loading";
		error.hidden = !enabled || roomState !== "error";
	}

	toggle.addEventListener("click", () => {
		const enabled = player.toggleAttribute("data-world");
		if (enabled && roomState === "idle" && room.dataset.src) {
			roomState = "loading";
			room.src = room.dataset.src;
		}
		syncRoom();
	});
	room.addEventListener("load", () => {
		roomState = "ready";
		syncRoom();
	});
	room.addEventListener("error", () => {
		roomState = "error";
		syncRoom();
	});
}

const player = document.querySelector<HTMLElement>("#jukebox-view");
const launcher = document.querySelector<HTMLAnchorElement>("#jukebox-launch");
if (player && launcher && !player.hasAttribute("data-jukebox-ready")) {
	player.setAttribute("data-jukebox-ready", "");
	setupJukebox(player, launcher);
	setupMyWorld(player);
}
