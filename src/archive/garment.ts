import {
	AmbientLight,
	Box3,
	BufferGeometry,
	CanvasTexture,
	Color,
	CylinderGeometry,
	DirectionalLight,
	DoubleSide,
	Float32BufferAttribute,
	Group,
	Mesh,
	MeshStandardMaterial,
	PerspectiveCamera,
	Scene,
	SphereGeometry,
	SRGBColorSpace,
	TorusGeometry,
	Vector3,
	WebGLRenderer,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Item } from "./layout";

type Fabric = MeshStandardMaterial;
type Profile = [number, number, number][];
const fabric = (color: string) =>
	new MeshStandardMaterial({ color, roughness: 0.84, side: DoubleSide });

function ball(
	parent: Group,
	material: Fabric,
	x: number,
	y: number,
	z: number,
	w: number,
	h: number,
	d: number,
) {
	const part = new Mesh(new SphereGeometry(1, 40, 28), material);
	part.scale.set(w, h, d);
	part.position.set(x, y, z);
	parent.add(part);
	return part;
}

// A closed, elliptical loft. The rings describe a fitted garment, not a flat
// extrusion of the original photograph. Only the front panel receives its print.
function panel(parent: Group, rings: Profile, cloth: Fabric, front = cloth) {
	let profile = rings;
	const vertices: number[] = [];
	const uv: number[] = [];
	const indices: number[] = [];
	const segments = 64;
	const top = profile[0][0];
	const bottom = profile[profile.length - 1][0];
	const field: string | undefined = front.userData.depth;
	if (field) {
		profile = profile.flatMap((ring, index) => {
			const next = profile[index + 1];
			if (!next) return [ring];
			const count = Math.max(
				1,
				Math.round(((ring[0] - next[0]) * 32) / (top - bottom)),
			);
			return Array.from(
				{ length: count },
				(_, i) =>
					ring.map(
						(v, k) => v + ((next[k] - v) * i) / count,
					) as Profile[number],
			);
		});
	}
	for (const [y, width, depth] of profile) {
		for (let i = 0; i <= segments; i++) {
			const angle = (2 * Math.PI * i) / segments - Math.PI / 2;
			const fold = 1 + 0.018 * Math.sin(angle * 12 + y * 2);
			const u = Math.round(15.5 * (1 + Math.sin(angle)));
			const v = Math.round((31 * (top - y)) / (top - bottom));
			const sample = field ? field.charCodeAt(v * 32 + u) / 255 : 0.5;
			const relief = (sample - 0.5) * (Math.cos(angle) > 0 ? 0.32 : 0.12);
			vertices.push(
				width * Math.sin(angle) * fold,
				y,
				depth * Math.cos(angle) * (fold + relief),
			);
			uv.push(0.5 + 0.48 * Math.sin(angle), (y - bottom) / (top - bottom));
		}
	}
	const geometry = new BufferGeometry();
	for (let side = 0; side < 2; side++) {
		const start = indices.length;
		for (let row = 0; row < profile.length - 1; row++) {
			for (
				let i = (side * segments) / 2;
				i < ((side + 1) * segments) / 2;
				i++
			) {
				const a = row * (segments + 1) + i;
				const b = a + segments + 1;
				indices.push(a, b, a + 1, b, b + 1, a + 1);
			}
		}
		geometry.addGroup(start, indices.length - start, side);
	}
	geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
	geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
	geometry.setIndex(indices);
	geometry.computeVertexNormals();
	const mesh = new Mesh(geometry, [front, cloth]);
	parent.add(mesh);
	return mesh;
}

function textile(photo: HTMLImageElement, slot: number) {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 256;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw new Error("Canvas unavailable");
	ctx.drawImage(photo, 0, 0, 256, 256);
	const image = ctx.getImageData(0, 0, 256, 256);
	const pixels = image.data;
	// Fit the torso independently of the sleeves. End the print where the
	// central fabric stops, even when long sleeves hang below the hem.
	if (slot === 0) {
		let hem = 255;
		while (hem > 100) {
			let covered = 0;
			for (let x = 80; x < 176; x++)
				if (pixels[(hem * 256 + x) * 4 + 3] > 128) covered++;
			if (covered > 48) break;
			hem--;
		}
		ctx.clearRect(0, 0, 256, 256);
		ctx.drawImage(
			photo,
			photo.naturalWidth * 0.205,
			photo.naturalHeight * 0.055,
			photo.naturalWidth * 0.59,
			photo.naturalHeight * (hem / 256 - 0.055),
			0,
			0,
			256,
			256,
		);
		pixels.set(ctx.getImageData(0, 0, 256, 256).data);
	}
	const colors = [0, 0, 0];
	let count = 0;
	for (let p = 0; p < pixels.length; p += 4) {
		if (pixels[p + 3] < 180) continue;
		count++;
		for (let k = 0; k < 3; k++) colors[k] += pixels[p + k];
	}
	const rgb = colors.map((c) => Math.round(c / Math.max(1, count)));
	for (let p = 0; p < pixels.length; p += 4) {
		if (pixels[p + 3] > 180) continue;
		const mirror = p + 4 * (255 - 2 * ((p / 4) % 256));
		for (let k = 0; k < 3; k++)
			pixels[p + k] = pixels[mirror + 3] > 180 ? pixels[mirror + k] : rgb[k];
		pixels[p + 3] = 255;
	}
	ctx.putImageData(image, 0, 0);
	const map = new CanvasTexture(canvas);
	map.colorSpace = SRGBColorSpace;
	const plain = fabric("white");
	plain.color = new Color(`rgb(${rgb.join(",")})`);
	const print = fabric("white");
	print.map = map;
	return { plain, print };
}

function dress(
	parent: Group,
	slot: number,
	plain: Fabric,
	print: Fabric,
	kind = "",
	title = "",
) {
	if (slot === 0) {
		const hem = kind === "Dress" ? -0.72 : -0.26;
		panel(
			parent,
			[
				[0.47, 0, 0],
				[0.46, 0.18, 0.17],
				[0.37, 0.38, 0.25],
				[0.18, 0.4, 0.31],
				[-0.12, 0.42, 0.33],
				[hem, kind === "Dress" ? 0.55 : 0.44, 0.34],
				[hem - 0.012, 0, 0],
			],
			plain,
			print,
		);
		for (const s of [-1, 1]) {
			const cuff = /긴팔|long.sleeve|sweater|후드|가디건|니트/i.test(title)
				? -0.46
				: -0.36;
			const sleeve = panel(
				parent,
				[
					[0.09, 0, 0],
					[0.06, 0.135, 0.14],
					[-0.03, 0.155, 0.155],
					[cuff, 0.13, 0.13],
					[cuff - 0.01, 0, 0],
				],
				plain,
			);
			sleeve.position.set(0.36 * s, 0.28, 0);
			sleeve.rotation.z = 0.45 * s;
		}
		const neck = new Mesh(new TorusGeometry(0.185, 0.026, 10, 48), plain);
		neck.rotation.x = Math.PI / 2;
		neck.position.y = 0.456;
		parent.add(neck);
	} else if (slot === 1) {
		const hem = /shorts|반바지/i.test(title) ? -0.57 : -0.85;
		if (kind === "Skirt")
			panel(
				parent,
				[
					[-0.17, 0, 0],
					[-0.18, 0.38, 0.3],
					[-0.31, 0.42, 0.32],
					[-0.65, 0.53, 0.4],
					[-0.66, 0, 0],
				],
				plain,
				print,
			);
		else {
			panel(
				parent,
				[
					[-0.17, 0, 0],
					[-0.18, 0.39, 0.29],
					[-0.34, 0.41, 0.31],
					[-0.43, 0.36, 0.27],
					[-0.44, 0, 0],
				],
				plain,
				print,
			);
			for (const s of [-1, 1]) {
				const leg = panel(
					parent,
					[
						[-0.34, 0.207, 0.245],
						[-0.54, 0.19, 0.22],
						[hem, 0.165, 0.185],
						[hem - 0.02, 0, 0],
					],
					plain,
					print,
				);
				leg.position.x = 0.205 * s;
			}
		}
	} else if (slot === 2) {
		for (const s of [-1, 1]) {
			ball(parent, plain, s * 0.21, -0.97, 0.08, 0.194, 0.065, 0.31);
			ball(parent, print, s * 0.21, -0.9, 0.08, 0.19, 0.115, 0.3);
			ball(parent, plain, s * 0.21, -0.836, -0.03, 0.167, 0.097, 0.17);
		}
	} else if (kind === "Hat") {
		ball(parent, print, 0, 1.38, 0, 0.6, 0.29, 0.51);
		ball(parent, plain, 0, 1.31, 0.25, 0.64, 0.05, 0.5);
	} else if (kind === "Sunglasses") {
		for (const s of [-1, 1])
			ball(parent, print, s * 0.234, 0.94, 0.52, 0.225, 0.165, 0.05);
		ball(parent, plain, 0, 0.96, 0.52, 0.08, 0.025, 0.025);
	} else if (kind === "Belt") {
		panel(
			parent,
			[
				[-0.19, 0.443, 0.346],
				[-0.275, 0.45, 0.35],
			],
			plain,
			print,
		);
	} else if (kind === "Scarf") {
		ball(parent, print, 0, 0.44, 0, 0.42, 0.1, 0.36);
		ball(parent, plain, 0.17, 0.23, 0.31, 0.085, 0.235, 0.05);
	} else {
		ball(parent, print, 0.49, -0.19, 0.19, 0.215, 0.237, 0.12);
		const strap = new Mesh(new TorusGeometry(0.198, 0.02, 8, 48), plain);
		strap.position.set(0.49, 0.02, 0.19);
		parent.add(strap);
	}
}

function character(group: Group, items: (Item | undefined)[]) {
	const fur = fabric("#ddb48a");
	const ivory = fabric("#fff1cb");
	const ink = fabric("#2b2122");
	const pink = fabric("#ea9384");
	ball(group, fur, 0, 1, 0, 0.654, 0.568, 0.52);
	for (const s of [-1, 1]) {
		const ear = new Mesh(new CylinderGeometry(0.036, 0.205, 0.42, 32), fur);
		ear.position.set(s * 0.423, 1.5, 0);
		ear.rotation.z = -s * 0.44;
		group.add(ear);
		ball(group, pink, s * 0.446, 1.497, 0.11, 0.092, 0.132, 0.04).rotation.z =
			-s * 0.44;
		ball(group, ink, s * 0.229, 0.98, 0.486, 0.064, 0.091, 0.04);
		ball(group, ivory, s * 0.229 - 0.014, 1.015, 0.522, 0.019, 0.023, 0.009);
		ball(group, pink, s * 0.369, 0.851, 0.41, 0.087, 0.042, 0.026);
		ball(group, ivory, s * 0.068, 0.817, 0.493, 0.1, 0.075, 0.034);
		ball(group, fur, s * 0.546, -0.14, 0, 0.119, 0.165, 0.128);
		ball(group, fur, s * 0.199, -0.651, 0, 0.143, 0.27, 0.14);
	}
	ball(group, ink, 0, 0.868, 0.537, 0.052, 0.033, 0.027);
	if (!items[0]) dress(group, 0, fabric("#48786a"), fabric("#548978"));
	if (!items[1]) dress(group, 1, fabric("#304454"), fabric("#3c5469"));
	if (!items[2]) dress(group, 2, ink, ivory);
}

export async function showModel(
	target: HTMLElement,
	items: (Item | undefined)[],
	avatar: boolean,
) {
	const root = new Group();
	if (avatar) character(root, items);
	const photos = await Promise.all(
		items.map(async (item) => {
			if (!item) return;
			const image = new Image();
			image.src = item.image;
			await image.decode();
			return image;
		}),
	);
	if (!target.isConnected) return;
	items.forEach((item, i) => {
		const image = photos[i];
		if (!item || !image) return;
		const { plain, print } = textile(image, item.slot);
		if (item.depth) print.userData.depth = atob(item.depth);
		dress(root, item.slot, plain, print, item.kind, item.title);
	});
	const box = new Box3().setFromObject(root);
	const size = box.getSize(new Vector3());
	const scale = 1.93 / Math.max(size.x, size.y, size.z);
	root.position.copy(box.getCenter(new Vector3())).multiplyScalar(-scale);
	root.scale.setScalar(scale);
	const renderer = new WebGLRenderer({ antialias: true, alpha: true });
	const scene = new Scene();
	const camera = new PerspectiveCamera(40, 1, 0.01, 60);
	camera.position.set(0.6, 0.14, 3.35);
	const key = new DirectionalLight(0xfff3db, 2.2);
	key.position.set(-3, 4, 4);
	const fill = new DirectionalLight(0xd7e6ff, 1.55);
	fill.position.set(3, 1, -3);
	scene.add(root, new AmbientLight(0xffffff, 1.5), key, fill);
	renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
	target.append(renderer.domElement);
	const controls = new OrbitControls(camera, renderer.domElement);
	controls.minDistance = 1.3;
	controls.maxDistance = 7;
	controls.enablePan = false;
	const render = () => renderer.render(scene, camera);
	controls.addEventListener("change", render);
	const resize = new ResizeObserver(() => {
		const { clientWidth: w, clientHeight: h } = target;
		if (!w || !h) return;
		camera.aspect = w / h;
		camera.fov =
			(2 * Math.atan(Math.tan(Math.PI / 9) / Math.min(1, w / h)) * 180) /
			Math.PI;
		camera.updateProjectionMatrix();
		renderer.setSize(w, h);
		render();
	});
	resize.observe(target);
	return {
		reset: () => controls.reset(),
		dispose() {
			resize.disconnect();
			controls.dispose();
			root.traverse((part) => {
				if (!(part instanceof Mesh)) return;
				part.geometry.dispose();
				for (const material of [part.material].flat()) {
					material.map?.dispose();
					material.dispose();
				}
			});
			renderer.dispose();
			renderer.domElement.remove();
		},
	};
}
