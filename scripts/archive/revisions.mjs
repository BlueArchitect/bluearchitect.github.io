import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

function directory(frame) {
	if (!Number.isInteger(frame) || frame < -1 || frame > 8)
		throw new Error("Invalid selection");
	return join(homedir(), ".bluearchitect", "history", String(frame));
}

export function section(data, frame) {
	return frame === -1
		? { items: data.items, looks: data.looks }
		: data.frames[frame] || null;
}

export function assignSection(data, frame, value) {
	if (frame === -1) {
		data.items = value.items;
		data.looks = value.looks;
	} else if (value) data.frames[frame] = value;
	else delete data.frames[frame];
}

export async function record(current, next, frame) {
	const value = section(current, frame);
	if (JSON.stringify(value) === JSON.stringify(section(next, frame))) return;
	const path = directory(frame);
	await mkdir(path, { recursive: true, mode: 0o700 });
	await writeFile(
		join(path, `${Date.now()}-${randomUUID()}.json`),
		JSON.stringify(value),
		{ mode: 0o600 },
	);
}

export async function revision({ frame, id, remove }) {
	const path = directory(frame);
	const pattern = /^\d{13}-[a-f0-9-]{36}\.json$/;
	if (id) {
		if (!pattern.test(id)) throw new Error("Invalid revision");
		const file = join(path, id);
		if (remove) await unlink(file);
		else return { value: JSON.parse(await readFile(file, "utf8")) };
	}
	await mkdir(path, { recursive: true, mode: 0o700 });
	return (await readdir(path))
		.filter((name) => pattern.test(name))
		.sort()
		.reverse();
}
