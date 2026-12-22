import type { Candidate } from "./media";

function productAt(
	event: PointerEvent,
	address: string,
): Candidate | undefined {
	const target = event.target as Element;
	const card = target.closest<HTMLElement>("[data-hall-product]");
	const photo = card?.querySelector<HTMLImageElement>("[data-hall-photo]");
	const image = photo || target.closest("img");
	if (!image) return;
	const rect = image.getBoundingClientRect();
	if (
		event.clientX < rect.left ||
		event.clientX > rect.right ||
		event.clientY < rect.top ||
		event.clientY > rect.bottom
	)
		return;
	const url = card?.dataset.hallProduct || address;
	const src = image.currentSrc || image.src;
	if (
		!src.startsWith("https:") ||
		(!card &&
			(url.includes("/product/search.html") ||
				!/\/product\/|\/products\/|\/men\/|\/women\//.test(url)))
	)
		return;
	return { url, image: src, title: "" };
}

// Attach before all of a large shop's images finish loading. An embedded
// document may release pointer capture when the pointer enters the parent.
export function connectShop(
	frame: HTMLIFrameElement,
	address: string,
	place: (product: Candidate, slot?: number) => void,
	navigate: (url: string) => void,
) {
	const listeners = new AbortController();
	const { signal } = listeners;
	let cancel: (() => void) | undefined;
	let bound: Document | undefined;
	let suppressClick = false;

	function attach() {
		const doc = frame.contentDocument;
		if (!doc || !doc.querySelector("base[href]") || doc === bound) return;
		bound = doc;
		doc.addEventListener("dragstart", (event) => event.preventDefault(), {
			capture: true,
			signal,
		});
		doc.addEventListener(
			"click",
			(event) => {
				event.preventDefault();
				if (suppressClick) return;
				const link = (event.target as Element).closest("a");
				if (link?.href.startsWith("https:")) navigate(link.href);
			},
			{ signal },
		);
		doc.addEventListener(
			"pointerdown",
			(event) => {
				if (!event.isPrimary || event.button !== 0) return;
				const product = productAt(event, address);
				if (!product) return;
				cancel?.();
				const target = event.target as Element;
				const dialog = frame.closest("dialog");
				const slots = Array.from(
					dialog?.querySelectorAll<HTMLElement>(".case button") || [],
				);
				if (!dialog || !slots.length) return;
				event.preventDefault();
				suppressClick = true;
				const gesture = new AbortController();
				const options = { signal: gesture.signal, capture: true };
				let ghost: HTMLImageElement | undefined;
				let active: HTMLElement | undefined;
				function position(e: PointerEvent) {
					if (e.currentTarget === document) return [e.clientX, e.clientY];
					const box = frame.getBoundingClientRect();
					return [
						box.left + (e.clientX * box.width) / frame.clientWidth,
						box.top + (e.clientY * box.height) / frame.clientHeight,
					];
				}
				const [startX, startY] = position(event);
				const move = (e: PointerEvent) => {
					if (e.pointerId !== event.pointerId) return;
					const [x, y] = position(e);
					if (!ghost && Math.hypot(x - startX, y - startY) < 5) return;
					if (!ghost) {
						ghost = new Image();
						ghost.src = product.image;
						ghost.className = "drag-photo";
						dialog.append(ghost);
					}
					ghost.style.left = `${x}px`;
					ghost.style.top = `${y}px`;
					active?.classList.remove("receiving");
					active = slots.find((slot) => {
						const rect = slot.getBoundingClientRect();
						return (
							x >= rect.left &&
							x <= rect.right &&
							y >= rect.top &&
							y <= rect.bottom
						);
					});
					active?.classList.add("receiving");
				};
				const cleanup = () => {
					gesture.abort();
					active?.classList.remove("receiving");
					ghost?.remove();
					if (target.hasPointerCapture(event.pointerId))
						target.releasePointerCapture(event.pointerId);
					cancel = undefined;
					setTimeout(() => {
						suppressClick = false;
					}, 100);
				};
				cancel = cleanup;
				const end = (e: PointerEvent) => {
					if (e.pointerId !== event.pointerId) return;
					move(e);
					cleanup();
					if (active) place(product, slots.indexOf(active));
					else if (!ghost) place(product);
				};
				for (const surface of [doc, document]) {
					surface.addEventListener("pointermove", move, options);
					surface.addEventListener("pointerup", end, options);
					surface.addEventListener("pointercancel", cleanup, options);
				}
				if (target.isConnected) target.setPointerCapture(event.pointerId);
			},
			{ signal, capture: true },
		);
	}
	const poll = window.setInterval(() => {
		attach();
		if (bound) clearInterval(poll);
	}, 60);
	frame.addEventListener("load", attach, { signal });
	return {
		destroy() {
			clearInterval(poll);
			cancel?.();
			listeners.abort();
		},
	};
}
