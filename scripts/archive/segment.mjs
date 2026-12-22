import { pipeline, RawImage } from "@huggingface/transformers";
import sharp from "sharp";

const classes = [
	["Upper-clothes", "Dress"],
	["Pants", "Skirt"],
	["Left-shoe", "Right-shoe"],
	["Hat", "Bag", "Belt", "Scarf", "Sunglasses"],
];
let ready;
let depthModel;
async function depthField(bytes) {
	depthModel ??= pipeline(
		"depth-estimation",
		"onnx-community/depth-anything-v2-small",
		{ dtype: "q8" },
	).catch((error) => {
		depthModel = undefined;
		throw error;
	});
	const net = await depthModel;
	const input = await sharp(bytes)
		.flatten({ background: "#fafafa" })
		.png()
		.toBuffer();
	const { depth } = await net(
		await RawImage.fromBlob(new Blob([input], { type: "image/png" })),
	);
	const field = await sharp(depth.data, {
		raw: { width: depth.width, height: depth.height, channels: 1 },
	})
		.resize(32, 32, { fit: "fill" })
		.greyscale()
		.raw()
		.toBuffer();
	return field.toString("base64");
}
async function classify(bytes) {
	ready ??= pipeline("image-segmentation", "Xenova/segformer_b2_clothes", {
		dtype: "q8",
	}).catch((error) => {
		ready = undefined;
		throw error;
	});
	const model = await ready;
	const photo = await RawImage.fromBlob(
		new Blob([bytes], { type: "image/png" }),
	);
	return model(photo);
}

// Fill occlusions from matching fabric across the garment centreline.
// Never borrow pixels outside the model's clothing mask.
function completeFabric(data, width, height) {
	for (let y = 0; y < height; y++) {
		const start = y * width;
		let left = 0;
		let right = width - 1;
		while (left < right && !data[(start + left) * 4 + 3]) left++;
		while (right > left && !data[(start + right) * 4 + 3]) right--;
		for (let x = left + 1; x < right; x++) {
			const dest = (start + x) * 4;
			if (data[dest + 3]) continue;
			const src = (start + left + right - x) * 4;
			if (data[src + 3]) data.copy(data, dest, src, src + 4);
		}
	}
}

export async function extract({ image, slot, generate }) {
	const accepted = classes[Math.min(slot, 3)];
	if (!accepted || !/^data:image\/(webp|jpeg|png|avif);base64,/.test(image))
		throw new Error("Invalid photo");
	const bytes = await sharp(Buffer.from(image.split(",")[1], "base64"), {
		limitInputPixels: 25000000,
	})
		.rotate()
		.resize(1024, 1024, { fit: "inside", withoutEnlargement: true })
		.flatten({ background: "white" })
		.png()
		.toBuffer();
	const {
		data,
		info: { width, height },
	} = await sharp(bytes)
		.ensureAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true });
	const masks = await classify(bytes);
	const pieces = masks
		.filter((part) => accepted.includes(part.label))
		.map(({ label, mask }) => ({
			label,
			mask: mask.data,
			count: mask.data.reduce((sum, pixel) => sum + (pixel > 0), 0),
		}))
		.sort((a, b) => b.count - a.count);
	const chosen = pieces[0];
	if (!chosen || chosen.count < width * height * (slot < 2 ? 0.012 : 0.002))
		throw new Error(
			"이 칸에 맞는 의류가 보이지 않아요. / No matching garment in this photo.",
		);
	for (let i = 0; i < width * height; i++) {
		if (!chosen.mask[i]) data.fill(0, i * 4, i * 4 + 4);
	}
	if (generate && slot < 2) completeFabric(data, width, height);
	const alpha = await sharp(data, { raw: { width, height, channels: 4 } })
		.extractChannel(3)
		.blur(Math.max(1, width / 380))
		.raw()
		.toBuffer();
	for (let i = 0; i < alpha.length; i++)
		data[i * 4 + 3] = Math.min(
			data[i * 4 + 3],
			Math.max(0, (alpha[i] - 105) * 2.8),
		);
	const cut = await sharp(data, { raw: { width, height, channels: 4 } })
		.trim({ threshold: 2, background: { r: 0, g: 0, b: 0, alpha: 0 } })
		.webp({ quality: 94 })
		.toBuffer();
	const depth = await depthField(cut).catch(() => undefined);
	return {
		kind: chosen.label,
		depth,
		image: `data:image/webp;base64,${cut.toString("base64")}`,
	};
}
