import { copyFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import {
	AutoModelForVision2Seq,
	AutoProcessor,
	RawImage,
} from "@huggingface/transformers";
import english from "@tesseract.js-data/eng";
import korean from "@tesseract.js-data/kor";
import sharp from "sharp";
import { createWorker } from "tesseract.js";

let modelPromise;
async function loadModel() {
	const id = "HuggingFaceTB/SmolVLM-256M-Instruct";
	const processor = await AutoProcessor.from_pretrained(id);
	const model = await AutoModelForVision2Seq.from_pretrained(id, {
		dtype: {
			embed_tokens: "q8",
			vision_encoder: "q4",
			decoder_model_merged: "q4",
		},
	});
	return { processor, model, RawImage };
}

async function describe(bytes, clothing) {
	modelPromise ??= loadModel().catch((error) => {
		modelPromise = undefined;
		throw error;
	});
	const { processor, model, RawImage } = await modelPromise;
	const preview = await sharp(bytes)
		.resize(512, 512, { fit: "inside" })
		.png()
		.toBuffer();
	const image = await RawImage.fromBlob(
		new Blob([preview], { type: "image/png" }),
	);
	const prompt = processor.apply_chat_template(
		[
			{
				role: "user",
				content: [
					{ type: "image" },
					{
						type: "text",
						text: clothing
							? "What is in the photo? Describe the clothing or accessory, including its colors, if present."
							: "Describe this image in one concise sentence. Mention visible details only.",
					},
				],
			},
		],
		{ add_generation_prompt: true },
	);
	// Use a single 512px view; OCR reads the higher-resolution source separately.
	const inputs = await processor(prompt, [image], {
		do_image_splitting: false,
	});
	const out = await model.generate({
		...inputs,
		do_sample: false,
		max_new_tokens: 52,
	});
	return processor
		.batch_decode(out.slice(null, [inputs.input_ids.dims[1], null]), {
			skip_special_tokens: true,
		})[0]
		.trim();
}

async function recognize(bytes) {
	const directory = join(process.cwd(), "node_modules", ".cache", "hall-ocr");
	await mkdir(directory, { recursive: true });
	for (const { code, langPath } of [korean, english]) {
		const file = `${code}.traineddata.gz`;
		await copyFile(join(langPath, file), join(directory, file));
	}
	const worker = await createWorker(["kor", "eng"], 1, {
		langPath: directory,
		cacheMethod: "none",
	});
	try {
		const { data } = await worker.recognize(bytes);
		return data.lines?.map((line) => line.text).join("\n") || data.text;
	} finally {
		await worker.terminate();
	}
}

export function printedDate(text) {
	const dates = new Set();
	for (const match of text.matchAll(
		/\b((?:19|20)\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})(?!\d)/gu,
	)) {
		const iso = [
			match[1],
			match[2].padStart(2, "0"),
			match[3].padStart(2, "0"),
		].join("-");
		const date = new Date(iso);
		if (Number.isFinite(date.getTime()) && date.toISOString().startsWith(iso))
			dates.add(iso);
	}
	return dates.size === 1 ? [...dates][0] : "";
}

export async function analyze({ image, clothing = false }) {
	if (!/^data:image\/(webp|jpeg|png);base64,/.test(image))
		throw new Error("Invalid photo");
	const bytes = await sharp(Buffer.from(image.split(",")[1], "base64"), {
		limitInputPixels: 25000000,
	})
		.flatten({ background: "#ffffff" })
		.resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
		.png()
		.toBuffer();
	const [description, ocr] = await Promise.allSettled([
		describe(bytes, clothing),
		clothing ? "" : recognize(bytes),
	]);
	const caption = description.status === "fulfilled" ? description.value : "";
	const text = ocr.status === "fulfilled" ? ocr.value : "";
	const heading = text
		.split("\n")
		.map((line) => line.trim())
		.find(
			(line) =>
				line.length >= 3 &&
				line.length <= 65 &&
				/[가-힣a-zA-Z]{2}/.test(line) &&
				!printedDate(line),
		);
	if (!caption && !heading)
		throw new Error(
			"분석을 완료하지 못했습니다. 사진과 모델 연결을 확인하세요. / Analysis unavailable.",
		);
	return {
		title: heading || caption.replace(/[.]$/, ""),
		analysis: caption,
		date: printedDate(text),
		partial: description.status === "rejected" || ocr.status === "rejected",
	};
}
