import { lookup } from "node:dns/promises";
import { get } from "node:https";
import { load } from "cheerio";
import ipaddr from "ipaddr.js";
import sharp from "sharp";

// This importer runs only on the owner's machine. Pin the validated public
// address for each request, including every hop of a redirect.
async function request(url, hops = 0) {
	if (
		url.protocol !== "https:" ||
		url.port ||
		url.username ||
		url.password ||
		hops > 4
	)
		throw new Error("공개 HTTPS 주소만 가져올 수 있습니다.");
	const { address } = await lookup(url.hostname, { family: 4 });
	if (ipaddr.parse(address).range() !== "unicast")
		throw new Error("허용되지 않은 주소입니다.");
	const response = await new Promise((resolve, reject) => {
		get(
			url,
			{
				agent: false,
				family: 4,
				lookup: (_host, _options, cb) => cb(null, address, 4),
				signal: AbortSignal.timeout(12000),
				headers: { "user-agent": "BlueArchitect-Archive/1.0" },
			},
			resolve,
		).on("error", reject);
	});
	if (
		response.statusCode >= 300 &&
		response.statusCode < 400 &&
		response.headers.location
	) {
		response.destroy();
		return request(new URL(response.headers.location, url), hops + 1);
	}
	if (response.statusCode !== 200) {
		response.destroy();
		throw new Error("사이트가 요청을 거절했습니다. 사진을 직접 선택하세요.");
	}
	const chunks = [];
	let size = 0;
	for await (const chunk of response) {
		size += chunk.length;
		if (size > 12 * 1024 * 1024)
			throw new Error("12 MB 이하의 사진을 사용하세요.");
		chunks.push(chunk);
	}
	return {
		url,
		bytes: Buffer.concat(chunks),
		type: response.headers["content-type"] || "",
	};
}

function secureLink(value, base) {
	if (!value) return "";
	const link = new URL(value, base);
	if (link.protocol === "http:") link.protocol = "https:";
	return link.protocol === "https:" ? link.href : "";
}

function quote(amount, currency) {
	const price = Number(String(amount).replace(/,/g, "").trim());
	if (!(price > 0) || !Number.isFinite(price) || !/^[A-Z]{3}$/.test(currency))
		return;
	return {
		date: new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" }),
		price,
		currency,
	};
}

function parsePage(page) {
	const $ = load(page.bytes.toString());
	const meta = (key) =>
		$(`meta[property="${key}"]`).first().attr("content") || "";
	let offer;
	let product;
	for (const tag of $('script[type="application/ld+json"]').toArray()) {
		try {
			const object = JSON.parse($(tag).text());
			const nodes = [object].flatMap((node) => node["@graph"] || node).flat();
			product = nodes.find(
				(node) =>
					node["@type"] === "Product" || node["@type"] === "ProductGroup",
			);
			if (!product) continue;
			const offers = product.offers || product.hasVariant?.[0]?.offers;
			offer = Array.isArray(offers) ? offers[0] : offers;
			if (offer) break;
		} catch {
			/* Ignore independent malformed snippets. */
		}
	}
	const src = Array.isArray(product?.image) ? product.image[0] : product?.image;
	const image =
		meta("og:image:secure_url") ||
		meta("og:image") ||
		$('meta[name="twitter:image"]').attr("content") ||
		src?.url ||
		src;
	const price = quote(
		meta("product:price:amount") ||
			meta("og:price:amount") ||
			offer?.price ||
			offer?.lowPrice,
		meta("product:price:currency") ||
			meta("og:price:currency") ||
			offer?.priceCurrency,
	);
	return {
		title: (
			meta("og:title") ||
			product?.name ||
			$("title").first().text()
		).trim(),
		image: secureLink(image, page.url),
		source: page.url.href,
		price,
	};
}

export async function product(link, preferredImage) {
	let page = await request(new URL(link));
	let info = { title: "", source: page.url.href };
	if (page.type.includes("text/html")) {
		info = parsePage(page);
		const image = preferredImage || info.image;
		if (!image)
			throw new Error("대표 사진을 찾지 못했습니다. / No product image.");
		page = await request(new URL(image));
	}
	if (!/^image\/(jpeg|png|webp|avif|gif)\b/i.test(page.type))
		throw new Error("지원하지 않는 사진 형식입니다. / Unsupported image.");
	const bytes = await sharp(page.bytes, { limitInputPixels: 25000000 })
		.rotate()
		.resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
		.webp({ quality: 94 })
		.toBuffer();
	return {
		...info,
		image: `data:image/webp;base64,${bytes.toString("base64")}`,
	};
}

const storeHosts = new Set([
	"fairplay142.com",
	"under70.kr",
	"theaction.co.kr",
	"oliveclothing.com",
]);

function supported(url) {
	return (
		url.protocol === "https:" &&
		storeHosts.has(url.hostname.replace(/^www\./, ""))
	);
}

// Preserve the original shop's document and styles, but make every product
// draggable without executing third-party scripts inside the editor.
export async function storePage(link) {
	const url = new URL(link);
	if (!supported(url)) throw new Error("Unsupported store");
	const page = await request(url);
	if (!supported(page.url) || !page.type.includes("text/html"))
		throw new Error("Store unavailable");
	const $ = load(page.bytes.toString());
	$(
		"script,noscript,iframe,object,embed,base,meta[http-equiv],frame,link:not([rel=stylesheet])",
	).remove();
	$("form").removeAttr("action").removeAttr("target");
	$("*").each((_, node) => {
		for (const key of Object.keys(node.attribs || {})) {
			if (/^on|^srcdoc$|^formaction$|^target$/i.test(key))
				$(node).removeAttr(key);
		}
	});
	// Product thumbnails can sit underneath badges, lazy loaders or transparent links.
	$('[id^="anchorBoxId_"], .productGrid .product, article.card').each(
		(_, node) => {
			const card = $(node);
			const link = card
				.find(
					'a[href*="/product/"]:has(img), a.card-figure__link, a[name^="anchorBoxName_"]',
				)
				.first();
			const href = secureLink(link.attr("href"), page.url);
			if (!href) return;
			const photo = link.find("img").first();
			const src =
				photo.attr("data-src") ||
				photo.attr("data-original") ||
				photo.attr("src");
			if (!src) return;
			card.attr("data-hall-product", href);
			photo.attr("data-hall-photo", "").attr("src", secureLink(src, page.url));
		},
	);
	$("head").prepend(
		`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; img-src https: data:; style-src https: 'unsafe-inline'; font-src https: data:; form-action 'none'; frame-src 'none'"><base href="${page.url.href.replaceAll('"', "%22")}">`,
	);
	$("head").append(`<style>
        [data-hall-photo], .thumbnail img, .card-image, img.lazyload, .lazy img {opacity:1!important;visibility:visible!important}
        [data-hall-photo], a img {cursor:grab;touch-action:pan-y;-webkit-user-drag:none}
        a,img {-webkit-user-drag:none}
        [data-hall-product] .soldout_icon, .sp-product-item-thumb-cover {pointer-events:none}
    </style>`);
	return $.html();
}

// A batch of daily observations, not a synthetic history. One failed store
// must not discard the other quotes or overwrite the last known price.
export async function collect(items) {
	const pending = items.slice();
	const results = [];
	async function worker() {
		while (pending.length) {
			const { id, source } = pending.shift();
			try {
				const page = await request(new URL(source));
				if (!page.type.includes("text/html")) continue;
				const { price, title } = parsePage(page);
				if (price) results.push({ id, price, title });
			} catch {
				/* Report a missing quote by omitting this ID. */
			}
		}
	}
	await Promise.all([worker(), worker(), worker()]);
	return results;
}
