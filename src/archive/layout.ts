export const hall = {
	image: "/media/entrance-hall.webp",
	width: 1942,
	height: 809,
	frames: Array.from({ length: 9 }, (_, i) => [
		187 + (i % 3) * 146,
		71 + Math.floor(i / 3) * 162,
		90,
		111,
	]),
	cabinet: [1424, 85, 470, 685],
	shelves: [1734, 173, 127, 475],
	slots: [
		[1467, 243, 252, 180],
		[1467, 423, 252, 208],
		[1475, 665, 368, 68],
		[1736, 174, 123, 141],
		[1736, 336, 123, 130],
		[1736, 485, 123, 141],
	],
};
export const slots = [
	"상의",
	"하의",
	"신발",
	"장신구 1",
	"장신구 2",
	"장신구 3",
];
export function position([x, y, w, h]: number[]) {
	return {
		left: `${(x / hall.width) * 100}%`,
		top: `${(y / hall.height) * 100}%`,
		width: `${(w / hall.width) * 100}%`,
		height: `${(h / hall.height) * 100}%`,
	};
}

export interface Entry {
	dateSource?: "exif" | "filename" | "modified" | "printed" | "manual";
	title: string;
	date: string;
	image: string;
	pdf?: string;
	memo: string;
	analysis: string;
	visible: boolean;
	showMemo: boolean;
}
export interface Item extends Entry {
	kind?: string;
	depth?: string;
	id: string;
	slot: number;
	source: string;
	prices: { date: string; price: number; currency?: string }[];
	reviews: { title: string; url: string }[];
}
export interface Look {
	name: string;
	ids: string[];
	visible: boolean;
}
export interface Catalog {
	frames: Record<string, Entry>;
	items: Item[];
	looks: Look[];
}
export function blank(): Entry {
	return {
		title: "",
		date: "",
		image: "",
		memo: "",
		analysis: "",
		visible: false,
		showMemo: false,
	};
}
export function outfit(catalog: Catalog, index: number) {
	return slots.map((_, slot) =>
		catalog.items.find(
			(item) =>
				item.slot === Math.min(slot, 3) &&
				item.id === catalog.looks[index]?.ids[slot],
		),
	);
}
