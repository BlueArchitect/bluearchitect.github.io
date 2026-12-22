import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { collect, product, storePage } from "./remote.mjs";
import { assignSection, record, revision, section } from "./revisions.mjs";
import { extract } from "./segment.mjs";
import { analyze } from "./vision.mjs";

const draft = join(homedir(), ".bluearchitect", "hall.json");
const manifest = "src/archive/catalog.json";
const folder = "public/media/hall";
const mediaPath = /^\/media\/hall\/[0-9a-f]{64}\.(webp|png|pdf)$/;

async function save(file, data) {
	const temp = `${file}.${randomUUID()}`;
	await writeFile(temp, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
	await rename(temp, file);
}
async function snapshot(entry, assets) {
	const { title, date, memo, analysis, showMemo } = entry;
	const output = {
		title,
		date,
		memo: showMemo ? memo : "",
		analysis,
		showMemo,
		visible: true,
	};
	for (const field of ["image", "pdf"]) {
		const src = entry[field];
		if (!src) continue;
		if (mediaPath.test(src)) {
			output[field] = src;
			continue;
		}
		const match =
			/^data:(image\/webp|image\/png|application\/pdf);base64,([a-zA-Z0-9+/=]+)$/.exec(
				src,
			);
		if (!match) throw new Error("지원하지 않는 파일입니다.");
		const bytes = Buffer.from(match[2], "base64");
		const name =
			createHash("sha256").update(bytes).digest("hex") +
			"." +
			match[1].split("/")[1];
		assets.set(name, bytes);
		output[field] = `/media/hall/${name}`;
	}
	return output;
}
export async function published(data, assets) {
	const frames = {};
	const items = [];
	for (const [key, entry] of Object.entries(data.frames)) {
		if (entry.visible && /^[0-8]$/.test(key))
			frames[key] = await snapshot(entry, assets);
	}
	for (const item of data.items) {
		if (!item.visible) continue;
		const { slot, id, source, prices, reviews } = item;
		items.push({
			...(await snapshot(item, assets)),
			kind: item.kind,
			depth: item.depth,
			slot,
			id,
			source,
			prices,
			reviews,
		});
	}
	const looks = data.looks
		.filter((l) => l.visible)
		.map((l) => ({
			name: l.name,
			visible: true,
			ids: l.ids.map((id, i) =>
				items.some((item) => item.id === id && item.slot === Math.min(i, 3))
					? id
					: "",
			),
		}));
	return { frames, items, looks };
}
function paths(catalog) {
	return new Set(
		[...Object.values(catalog.frames), ...catalog.items]
			.flatMap((entry) => [entry.image, entry.pdf])
			.filter((path) => mediaPath.test(path)),
	);
}
async function publish(data) {
	const before = JSON.parse(await readFile(manifest, "utf8"));
	const assets = new Map();
	const next = await published(data, assets);
	await mkdir(folder, { recursive: true });
	for (const [name, bytes] of assets)
		await writeFile(join(folder, name), bytes);
	await save(manifest, next);
	const keep = paths(next);
	for (const path of paths(before))
		if (!keep.has(path)) await rm(`public${path}`, { force: true });
}
let writes = Promise.resolve();
function serialize(operation) {
	const result = writes.then(operation);
	writes = result.catch(() => {});
	return result;
}

async function store(data, publishNow) {
	await mkdir(join(homedir(), ".bluearchitect"), {
		recursive: true,
		mode: 0o700,
	});
	await save(draft, data);
	if (publishNow) await publish(data);
}

export function mergeQuotes(items, observations) {
	for (const { id, price, title } of observations) {
		const item = items.find((item) => item.id === id);
		if (!item) continue;
		if (!item.title) item.title = title;
		item.prices = item.prices.filter(
			(old) =>
				old.date !== price.date || (old.currency || "KRW") !== price.currency,
		);
		item.prices.push(price);
	}
}

async function refreshPrices(force) {
	const data = await run("load");
	const today = new Date().toLocaleDateString("sv-SE", {
		timeZone: "Asia/Seoul",
	});
	const pending = data.items.filter(
		(item) =>
			item.source?.startsWith("https://") &&
			(force || !item.prices.some((p) => p.date === today)),
	);
	const observations = await collect(
		pending.map(({ id, source }) => ({ id, source })),
	);
	if (observations.length) {
		await serialize(async () => {
			const latest = await run("load");
			mergeQuotes(latest.items, observations);
			await store(latest, false);
		});
	}
	return { observations, checked: pending.length };
}

async function run(action, input) {
	switch (action) {
		case "load":
			try {
				return JSON.parse(await readFile(draft, "utf8"));
			} catch (error) {
				if (error.code !== "ENOENT") throw error;
				const initial = JSON.parse(await readFile(manifest, "utf8"));
				// Copy public assets into the private draft before a later unpublish removes them.
				for (const entry of [
					...Object.values(initial.frames),
					...initial.items,
				]) {
					for (const field of ["image", "pdf"]) {
						const path = entry[field];
						if (!mediaPath.test(path)) continue;
						const mime =
							field === "pdf"
								? "application/pdf"
								: `image/${path.split(".").pop()}`;
						entry[field] =
							"data:" +
							mime +
							";base64," +
							(await readFile(`public${path}`, "base64"));
					}
				}
				return initial;
			}
		case "save":
		case "publish":
			await serialize(async () => {
				const latest = await run("load");
				const data = input.data || input;
				for (const item of data.items) {
					const previous = latest.items.find((old) => old.id === item.id);
					if (previous) item.prices = previous.prices;
				}
				if (input.data) {
					await record(latest, data, input.frame);
					assignSection(latest, input.frame, section(data, input.frame));
				}
				await store(input.data ? latest : data, action === "publish");
			});
			return {};
		case "import":
			return product(input.url, input.image);
		case "history":
			return revision(input);
		case "segment":
			return extract(input);
		case "page":
			return storePage(input.url);
		case "collect":
			return refreshPrices(input?.force === true);
		case "analyze":
			return analyze(input);
		default:
			throw new Error("알 수 없는 작업입니다.");
	}
}
export function studio() {
	const key = randomUUID();
	return {
		name: "local-hall-studio",
		apply: "serve",
		configureServer(server) {
			server.httpServer?.once("listening", () => {
				const port = server.httpServer.address().port;
				console.log(
					`\nHall Studio: http://127.0.0.1:${port}/?intro=1&decorate=1#${key}\n`,
				);
			});
			server.middlewares.use("/__hall", async (req, res) => {
				res.setHeader("Cache-Control", "no-store");
				res.setHeader("Content-Type", "application/json");
				if (
					req.method !== "POST" ||
					req.socket.remoteAddress !== "127.0.0.1" ||
					req.headers.origin !== `http://127.0.0.1:${req.socket.localPort}` ||
					req.headers["x-hall-key"] !== key
				) {
					res.statusCode = 403;
					return res.end(
						JSON.stringify({
							error: "터미널의 Hall Studio 주소로 접속하세요.",
						}),
					);
				}
				try {
					const chunks = [];
					let size = 0;
					for await (const chunk of req) {
						size += chunk.length;
						if (size > 96 * 1024 * 1024)
							throw new Error("보관함이 96 MB를 넘었습니다.");
						chunks.push(chunk);
					}
					const { action, input } = JSON.parse(
						Buffer.concat(chunks).toString(),
					);
					res.end(JSON.stringify(await run(action, input)));
				} catch (error) {
					res.statusCode = 400;
					res.end(JSON.stringify({ error: error.message }));
				}
			});
		},
	};
}
