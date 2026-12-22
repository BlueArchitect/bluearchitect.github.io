// Remove only backdrop pixels connected to an edge, keeping light prints inside the garment.
export async function cutout(src: string, tolerance: number) {
	const img = new Image();
	img.src = src;
	await img.decode();
	const canvas = document.createElement("canvas");
	const ratio = Math.min(1, 1024 / Math.max(img.width, img.height));
	const w = Math.max(1, Math.round(img.width * ratio));
	const h = Math.max(1, Math.round(img.height * ratio));
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext("2d", { willReadFrequently: true });
	if (!ctx) throw new Error("사진을 처리할 수 없습니다.");
	ctx.drawImage(img, 0, 0, w, h);
	const pixels = ctx.getImageData(0, 0, w, h);
	const data = pixels.data;
	if (tolerance && data[3] > 200) {
		const queue = new Int32Array(w * h);
		let end = 0;
		const visit = (i: number) => {
			const p = 4 * i;
			if (!data[p + 3]) return;
			if (
				Math.max(
					Math.abs(data[p] - data[0]),
					Math.abs(data[p + 1] - data[1]),
					Math.abs(data[p + 2] - data[2]),
				) > tolerance
			)
				return;
			data[p + 3] = 0;
			queue[end++] = i;
		};
		for (let i = 0; i < w; i++) {
			visit(i);
			visit(w * (h - 1) + i);
		}
		for (let i = 0; i < h; i++) {
			visit(i * w);
			visit(i * w + w - 1);
		}
		for (let k = 0; k < end; k++) {
			const i = queue[k];
			if (i % w) visit(i - 1);
			if (i % w !== w - 1) visit(i + 1);
			visit(i - w);
			visit(i + w);
		}
	}
	let l = w;
	let r = 0;
	let t = h;
	let b = 0;
	for (let i = 0; i < w * h; i++)
		if (data[4 * i + 3] > 100) {
			const x = i % w;
			const y = Math.floor(i / w);
			l = Math.min(l, x);
			r = Math.max(r, x);
			t = Math.min(t, y);
			b = Math.max(b, y);
		}
	if (r <= l || b <= t)
		throw new Error("윤곽을 찾지 못했습니다. 배경 제거 강도를 낮추세요.");
	ctx.putImageData(pixels, 0, 0);
	const crop = ctx.getImageData(l, t, r - l + 1, b - t + 1);
	canvas.width = crop.width;
	canvas.height = crop.height;
	ctx.putImageData(crop, 0, 0);
	return canvas.toDataURL("image/webp", 0.92);
}
