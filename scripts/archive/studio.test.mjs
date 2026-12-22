import assert from "node:assert/strict";
import test from "node:test";
import { product } from "./remote.mjs";
import { mergeQuotes, published } from "./studio.mjs";
import { printedDate } from "./vision.mjs";

test("choose one valid printed date, never guess between dates", () => {
	assert.equal(printedDate("2024년 2월 29일"), "2024-02-29");
	assert.equal(printedDate("2023.02.29"), "");
	assert.equal(printedDate("2024. 05. 06 / 2024-05-07"), "");
});

test("refresh replaces only the same day and currency, retaining old KRW observations", () => {
	const item = {
		id: "coat",
		title: "Coat",
		prices: [{ date: "2026-01-01", price: 9000 }],
	};
	const observations = [
		{ id: "coat", price: { date: "2026-01-01", price: 8000, currency: "KRW" } },
		{ id: "coat", price: { date: "2026-01-01", price: 8, currency: "USD" } },
		{ id: "coat", price: { date: "2026-01-02", price: 9, currency: "USD" } },
	];
	mergeQuotes([item], observations);
	mergeQuotes([item], observations);
	assert.deepEqual(
		item.prices,
		observations.map((row) => row.price),
	);
});

test("publish excludes private files, notes, outfits and dangling slot IDs", async () => {
	const assets = new Map();
	const shared = {
		visible: true,
		memo: "hidden",
		showMemo: false,
		title: "public",
		image: "data:image/webp;base64,YWJj",
	};
	const privateEntry = {
		visible: false,
		title: "hidden",
		pdf: "data:application/pdf;base64,QUJD",
	};
	const out = await published(
		{
			frames: { 0: shared, 1: privateEntry },
			items: [
				{ ...shared, id: "pin", slot: 3 },
				{ ...privateEntry, id: "hidden", slot: 2 },
			],
			looks: [
				{ visible: false, name: "hidden", ids: [] },
				{ visible: true, name: "A", ids: ["pin", "", "hidden", "", "", "pin"] },
			],
		},
		assets,
	);
	assert.equal(assets.size, 1);
	assert.equal(out.items[0].image, out.frames[0].image);
	assert.equal(JSON.stringify(out).includes("hidden"), false);
	assert.deepEqual(out.looks[0].ids, ["", "", "", "", "", "pin"]);
	assert.equal(shared.memo, "hidden");
});

test("publish includes only explicitly shared notes and the associated PDF", async () => {
	const assets = new Map();
	const out = await published(
		{
			frames: {
				8: {
					visible: true,
					memo: "shared",
					showMemo: true,
					pdf: "data:application/pdf;base64,QUJD",
				},
			},
			items: [],
			looks: [],
		},
		assets,
	);
	assert.equal(out.frames[8].memo, "shared");
	assert.match(out.frames[8].pdf, /^\/media\/hall\/[a-f0-9]{64}\.pdf$/);
	assert.equal(assets.size, 1);
});

test("remote import refuses local addresses and non-HTTPS requests", async () => {
	for (const link of [
		"https://127.0.0.1/",
		"https://192.168.1.1/",
		"http://example.org/",
		"file:///etc/hosts",
	]) {
		await assert.rejects(product(link), /허용되지|HTTPS/);
	}
});
