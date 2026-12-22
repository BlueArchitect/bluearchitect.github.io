import type { PDFDocumentProxy } from "pdfjs-dist";

export async function openPdf(src: string) {
	const [pdf, worker] = await Promise.all([
		import("pdfjs-dist"),
		import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
	]);
	pdf.GlobalWorkerOptions.workerSrc = worker.default;
	const task = pdf.getDocument(
		src.startsWith("data:")
			? {
					data: Uint8Array.from(atob(src.split(",")[1]), (c) =>
						c.charCodeAt(0),
					),
				}
			: { url: src },
	);
	try {
		return await task.promise;
	} catch (error) {
		await task.destroy();
		throw error;
	}
}
export async function renderPage(
	doc: PDFDocumentProxy,
	n: number,
	canvas: HTMLCanvasElement,
	size: number,
) {
	const page = await doc.getPage(n);
	const base = page.getViewport({ scale: 1 });
	const viewport = page.getViewport({
		scale: size / Math.max(base.width, base.height),
	});
	canvas.width = viewport.width;
	canvas.height = viewport.height;
	await page.render({ canvas, viewport }).promise;
}
