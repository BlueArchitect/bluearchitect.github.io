import exifr from "exifr";
import { cutout } from "./cutout";
import type { Entry, Item } from "./layout";
import { openPdf, renderPage } from "./pdf";
import { request } from "./studio";

function localDay(date: Date) {
	return [
		date.getFullYear(),
		String(date.getMonth() + 1).padStart(2, "0"),
		String(date.getDate()).padStart(2, "0"),
	].join("-");
}

export async function photoDate(file: File) {
	const tags = await exifr
		.parse(file, ["DateTimeOriginal", "CreateDate", "ModifyDate"])
		.catch(() => null);
	for (const date of [
		tags?.DateTimeOriginal,
		tags?.CreateDate,
		tags?.ModifyDate,
	]) {
		if (date instanceof Date && Number.isFinite(date.getTime()))
			return { date: localDay(date), dateSource: "exif" as const };
	}
	const match = file.name.match(/((?:19|20)\d{2})[-_. ]?(\d{2})[-_. ]?(\d{2})/);
	if (match) {
		const iso = match.slice(1, 4).join("-");
		const date = new Date(iso);
		if (Number.isFinite(date.getTime()) && date.toISOString().startsWith(iso))
			return { date: iso, dateSource: "filename" as const };
	}
	return {
		date: localDay(new Date(file.lastModified)),
		dateSource: "modified" as const,
	};
}

export async function readFile(file: File) {
	if (file.size > 12 * 1024 * 1024)
		throw new Error("파일 크기 제한 / File limit: 12 MB");
	return new Promise<string>((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result));
		reader.onerror = () => reject(reader.error);
		reader.readAsDataURL(file);
	});
}

export async function readFrame(file: File) {
	const src = await readFile(file);
	const dates = await photoDate(file);
	const metadata = await exifr
		.parse(file, ["ImageDescription", "XPTitle", "DocumentName", "Title"])
		.catch(() => null);
	const title =
		[
			metadata?.XPTitle,
			metadata?.Title,
			metadata?.DocumentName,
			metadata?.ImageDescription,
		]
			.find((value) => typeof value === "string" && value.trim())
			?.trim() || file.name.replace(/\.[^.]+$/, "");
	if (
		file.type === "application/pdf" ||
		file.name.toLowerCase().endsWith(".pdf")
	) {
		const doc = await openPdf(src);
		try {
			const canvas = document.createElement("canvas");
			await renderPage(doc, 1, canvas, 1280);
			return {
				...dates,
				title,
				image: canvas.toDataURL("image/webp", 0.93),
				pdf: src,
			};
		} finally {
			await doc.loadingTask.destroy();
		}
	}
	return { ...dates, title, image: await cutout(src, 0), pdf: "" };
}

export async function describePhoto(
	entry: Entry,
	clothing = false,
	image = entry.image,
) {
	const result = await request("analyze", { image, clothing });
	if (!clothing || !entry.title) entry.title = result.title;
	if (result.analysis) entry.analysis = result.analysis;
	if (
		!clothing &&
		result.date &&
		entry.dateSource !== "manual" &&
		entry.dateSource !== "exif"
	) {
		entry.date = result.date;
		entry.dateSource = "printed";
	}
	return result.partial;
}

export interface Candidate {
	title: string;
	image: string;
	url: string;
	price?: Item["prices"][number];
}

export async function garment(
	input: Candidate | string | File,
	slot: number,
	generate: boolean,
) {
	const candidate =
		typeof input === "object" && !(input instanceof File) ? input : undefined;
	const url = typeof input === "string" ? input : candidate?.url;
	const result =
		input instanceof File
			? { image: await readFile(input) }
			: await request("import", { url, image: candidate?.image });
	const { image, kind, depth } = await request("segment", {
		image: result.image,
		slot,
		generate,
	});
	const price = result.price || candidate?.price;
	const names: Record<string, string> = {
		"Upper-clothes": "상의",
		Dress: "원피스",
		Pants: "바지",
		Skirt: "치마",
		"Left-shoe": "신발",
		"Right-shoe": "신발",
		Hat: "모자",
		Bag: "가방",
		Belt: "벨트",
		Scarf: "스카프",
		Sunglasses: "선글라스",
	};
	const english = document.documentElement.dataset.hallLanguage === "en";
	const item: Item = {
		title: candidate?.title || result.title || (english ? kind : names[kind]),
		image,
		kind,
		depth,
		source: result.source || url || "",
		prices: price ? [price] : [],
		date: "",
		memo: "",
		analysis: "",
		visible: false,
		showMemo: false,
		id: crypto.randomUUID(),
		slot: Math.min(slot, 3),
		reviews: [],
	};
	if (generate) await describePhoto(item, true, image);
	return item;
}
