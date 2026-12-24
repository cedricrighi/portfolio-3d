import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo, useRef } from "react";
import {
	BoxGeometry,
	type BufferGeometry,
	CatmullRomCurve3,
	Color,
	CylinderGeometry,
	ExtrudeGeometry,
	type Group,
	type Material,
	MeshBasicMaterial,
	MeshStandardMaterial,
	PerspectiveCamera,
	PlaneGeometry,
	RepeatWrapping,
	Shape,
	type Texture,
	TorusGeometry,
	TubeGeometry,
	Vector3,
	WebGLRenderTarget,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { useGraphics } from "../settings";
import { asphalt } from "../world/geometry";
import { daylight } from "../world/light";
import type { CarId, CarSpec } from "./cars";
import type { CarDynamics } from "./handling";
import { drawCluster, drawScreen, panel } from "./instruments";
import { useReflections } from "./reflections";

// L'habitacle vu du volant. Chaque voiture a sa planche de bord, son volant et
// ses finitions. Origine au pied du pare-brise, conducteur à gauche (x positif).

type Vec3 = [number, number, number];
/** Place du conducteur, et œil au-dessus du volant. */
const SEAT = 0.36;
export const EYE: Vec3 = [SEAT, 1.13, -1.04];
/** Tours de volant pour un même angle de roue. */
const RATIO = 5.4;

interface Trim {
	/** Couleur des matières moussées, du dessous et du ciel de toit. */
	soft: string;
	lower: string;
	/** Décor de planche ; absent : la couleur de la carrosserie. */
	panel?: string;
	metal: string;
	stitch: string;
	/** Filet lumineux, le soir surtout. */
	glow?: string;
	/** Bas du volant aplati. */
	flat: boolean;
	screen: { width: number; height: number; y: number; z: number; tilt: number };
}

const TRIMS: Record<CarId, Trim> = {
	// Polo : planche peinte comme la carrosserie, écran intégré, vrais cadrans.
	polo: {
		soft: "#2b2e33",
		lower: "#3a3d42",
		metal: "#c3c8cc",
		stitch: "#8d949b",
		flat: false,
		screen: { width: 0.22, height: 0.132, y: 0.865, z: -0.4725, tilt: 0 },
	},
	// Golf 8 : dalle noire continue, lignes horizontales, ambiance bleue.
	golf: {
		soft: "#22262c",
		lower: "#30343a",
		panel: "#0b0d10",
		metal: "#9ba3ab",
		stitch: "#6f7a86",
		glow: "#4fa5ff",
		flat: true,
		screen: { width: 0.262, height: 0.156, y: 0.945, z: -0.462, tilt: 0.16 },
	},
	// Leon : écran détaché, surpiqûres et inserts cuivre.
	leon: {
		soft: "#211f20",
		lower: "#2c2829",
		panel: "#141213",
		metal: "#b9774f",
		stitch: "#c07b52",
		glow: "#e07a45",
		flat: true,
		screen: { width: 0.27, height: 0.165, y: 0.975, z: -0.44, tilt: 0.18 },
	},
};

type Slot =
	| "soft"
	| "lower"
	| "gloss"
	| "panel"
	| "metal"
	| "stitch"
	| "glow"
	| "roof";

/** Range les pièces par matière, pour n'en faire qu'une poignée de maillages. */
class Kit {
	private parts = new Map<Slot, BufferGeometry[]>();
	add(
		slot: Slot,
		shape: BufferGeometry,
		at: Vec3 = [0, 0, 0],
		turn: Vec3 = [0, 0, 0],
	) {
		const flat = shape.index ? shape.toNonIndexed() : shape;
		for (const name of Object.keys(flat.attributes))
			if (!["position", "normal", "uv"].includes(name))
				flat.deleteAttribute(name);
		flat.clearGroups();
		flat
			.rotateZ(turn[2])
			.rotateX(turn[0])
			.rotateY(turn[1])
			.translate(...at);
		const list = this.parts.get(slot);
		if (list) list.push(flat);
		else this.parts.set(slot, [flat]);
		return this;
	}
	block(
		slot: Slot,
		at: Vec3,
		size: Vec3,
		radius = 0.01,
		turn: Vec3 = [0, 0, 0],
	) {
		return this.add(
			slot,
			new RoundedBoxGeometry(
				...size,
				3,
				Math.min(radius, Math.min(...size) / 2.05),
			),
			at,
			turn,
		);
	}
	build() {
		return [...this.parts].map(([slot, shapes]) => {
			const geometry = mergeGeometries(shapes);
			for (const shape of shapes) shape.dispose();
			return { slot, geometry };
		});
	}
}

/** Profil (z, y) étiré sur toute la largeur. */
function sweep(profile: [number, number][], width: number, bevel = 0.012) {
	const shape = new Shape();
	profile.forEach(([z, y], i) => (i ? shape.lineTo(z, y) : shape.moveTo(z, y)));
	shape.closePath();
	return new ExtrudeGeometry(shape, {
		depth: width - bevel * 2,
		bevelEnabled: true,
		bevelSize: bevel,
		bevelThickness: bevel,
		bevelSegments: 2,
	})
		.translate(0, 0, -width / 2 + bevel)
		.rotateY(-Math.PI / 2);
}

/** Barre entre deux points, à section ovale. */
function bar(from: Vector3, to: Vector3, wide: number, deep: number) {
	const length = from.distanceTo(to);
	const shape = new CylinderGeometry(0.5, 0.5, length + 0.03, 14).scale(
		wide,
		1,
		deep,
	);
	const way = to.clone().sub(from).normalize();
	const side = new Vector3(1, 0, 0);
	const normal = new Vector3().crossVectors(side, way).normalize();
	const right = new Vector3().crossVectors(way, normal);
	const { position, normal: n } = shape.attributes;
	const middle = from.clone().add(to).multiplyScalar(0.5);
	const v = new Vector3();
	for (const [attribute, moved] of [
		[position, true],
		[n, false],
	] as const)
		for (let i = 0; i < attribute.count; i++) {
			v.fromBufferAttribute(attribute, i);
			const p = right
				.clone()
				.multiplyScalar(v.x)
				.addScaledVector(way, v.y)
				.addScaledVector(normal, v.z);
			if (moved) p.add(middle);
			else p.normalize();
			attribute.setXYZ(i, p.x, p.y, p.z);
		}
	return shape;
}

/** Cadre du pare-brise, calculé sur la vraie carrosserie. */
function frameOf({ shape, windscreen, roof }: CarSpec) {
	const { scale, middle, ground, top, belt, halfWidth, lean } = shape;
	const base = (windscreen - middle) / scale;
	const heightAt = (px: number) => {
		for (let i = 1; i < top.length; i++) {
			const [x0, y0] = top[i - 1];
			const [x1, y1] = top[i];
			if (px <= x1)
				return (ground - (y0 + ((y1 - y0) * (px - x0)) / (x1 - x0))) / scale;
		}
		return belt;
	};
	const wide = (y: number) =>
		halfWidth * 0.935 - Math.max(0, y - belt) * lean - 0.035;
	const roofZ = (roof - middle) / scale - base;
	const roofY = heightAt(roof) - 0.055;
	const backZ = roofZ - 1.35;
	const backY = heightAt(roof - 1.35 * scale) - 0.055;
	return {
		foot: new Vector3(wide(belt), belt - 0.02, 0.02),
		head: new Vector3(wide(roofY), roofY, roofZ),
		back: new Vector3(wide(backY), backY, backZ),
	};
}

function vent(kit: Kit, at: Vec3, width: number, height: number, trim: Slot) {
	const [x, y, z] = at;
	kit.block("gloss", [x, y, z + 0.012], [width, height, 0.03], 0.012);
	kit.block(
		trim,
		[x, y - height / 2, z - 0.004],
		[width * 0.96, 0.005, 0.01],
		0.002,
	);
	const slats = Math.max(2, Math.round(height / 0.016));
	for (let i = 0; i < slats; i++)
		kit.block(
			"lower",
			[x, y - height / 2 + ((i + 0.5) * height) / slats, z - 0.005],
			[width * 0.92, 0.0045, 0.016],
			0.002,
			[-0.35, 0, 0],
		);
	kit.block(
		trim,
		[x + width * 0.14, y, z - 0.014],
		[0.009, height * 0.34, 0.012],
		0.003,
	);
}

function interior(spec: CarSpec) {
	const { id } = spec;
	const trim = TRIMS[id];
	const { foot, head, back } = frameOf(spec);
	const width = foot.x * 2 + 0.02;
	const kit = new Kit();

	// Planche de bord : dessus moussé, face, puis bas de caisse.
	const crest = id === "leon" ? 0.93 : id === "golf" ? 0.92 : 0.935;
	kit.add(
		"soft",
		sweep(
			[
				[0.1, 0.86],
				[0.05, 0.915],
				[-0.12, crest + 0.008],
				[-0.3, crest],
				[-0.395, crest - 0.02],
				[-0.425, crest - 0.05],
				[-0.4, crest - 0.085],
				[0.1, 0.8],
			],
			width,
		),
	);
	kit.add(
		"lower",
		sweep(
			[
				[0.05, 0.83],
				[-0.395, crest - 0.08],
				[-0.45, crest - 0.145],
				[-0.44, 0.7],
				[-0.33, 0.55],
				[0.05, 0.5],
			],
			width - 0.02,
		),
	);
	// Couture le long du bourrelet.
	kit.add("stitch", new BoxGeometry(width - 0.08, 0.0028, 0.0028), [
		0,
		crest - 0.004,
		-0.368,
	]);

	const face = -0.452;
	if (id === "polo") {
		kit.block(
			"panel",
			[0, 0.838, face + 0.012],
			[width - 0.1, 0.082, 0.034],
			0.014,
		);
		kit.block(
			"metal",
			[0, 0.794, face - 0.002],
			[width - 0.12, 0.006, 0.012],
			0.003,
		);
		kit.block("gloss", [0, 0.865, face + 0.006], [0.262, 0.168, 0.05], 0.014);
		for (const side of [-1, 1])
			vent(kit, [side * 0.2, 0.862, face], 0.105, 0.072, "metal");
		vent(kit, [-width / 2 + 0.11, 0.862, face], 0.1, 0.072, "metal");
		vent(kit, [width / 2 - 0.1, 0.862, face], 0.09, 0.072, "metal");
	} else if (id === "golf") {
		// Une seule dalle noire, du conducteur à l'écran central.
		kit.block(
			"gloss",
			[0.2, 0.952, -0.43],
			[0.72, 0.176, 0.036],
			0.014,
			[0.14, 0, 0],
		);
		kit.block(
			"panel",
			[-0.38, 0.86, face + 0.012],
			[width / 2 - 0.12, 0.05, 0.03],
			0.01,
		);
		kit.block(
			"glow",
			[-0.36, 0.83, face - 0.006],
			[width / 2 - 0.1, 0.0035, 0.006],
			0.0015,
		);
		kit.block(
			"glow",
			[0.44, 0.822, face - 0.004],
			[0.5, 0.0035, 0.006],
			0.0015,
		);
		kit.block(
			"metal",
			[-0.36, 0.838, face - 0.003],
			[width / 2 - 0.1, 0.0045, 0.01],
			0.002,
		);
		for (const side of [-0.075, 0.075])
			vent(kit, [side, 0.822, face], 0.135, 0.032, "metal");
		vent(kit, [-width / 2 + 0.13, 0.806, face], 0.17, 0.03, "metal");
		vent(kit, [width / 2 - 0.1, 0.8, face], 0.13, 0.03, "metal");
	} else {
		kit.block(
			"panel",
			[-0.36, 0.842, face + 0.01],
			[width / 2 - 0.1, 0.074, 0.032],
			0.012,
		);
		kit.block(
			"metal",
			[-0.36, 0.804, face - 0.002],
			[width / 2 - 0.12, 0.007, 0.012],
			0.003,
			[0, 0, 0.02],
		);
		kit.block("glow", [0, 0.912, -0.408], [width - 0.1, 0.0042, 0.006], 0.002);
		for (const side of [-0.078, 0.078])
			vent(kit, [side, 0.838, face], 0.125, 0.058, "metal");
		vent(kit, [-width / 2 + 0.1, 0.842, face], 0.11, 0.06, "metal");
		vent(kit, [width / 2 - 0.09, 0.842, face], 0.09, 0.06, "metal");
		// Écran posé comme une tablette, sur son pied.
		kit.block(
			"gloss",
			[0, 0.975, -0.432],
			[0.292, 0.186, 0.014],
			0.007,
			[0.18, 0, 0],
		);
	}

	// Casquette du combiné.
	if (id !== "golf") {
		const hood = new CylinderGeometry(
			0.205,
			0.205,
			0.15,
			28,
			1,
			true,
			-Math.PI * 0.36,
			Math.PI * 0.72,
		)
			.rotateX(Math.PI / 2)
			.scale(1, 0.62, 1);
		kit.add("soft", hood, [SEAT, 0.925, -0.4]);
		kit.block("soft", [SEAT, 0.92, -0.36], [0.4, 0.06, 0.12], 0.02);
	}

	// Commandes de climatisation.
	kit.block("gloss", [0, 0.752, face + 0.004], [0.24, 0.05, 0.03], 0.01);
	if (id === "polo")
		for (const x of [-0.078, 0, 0.078]) {
			kit.add(
				"metal",
				new CylinderGeometry(0.0215, 0.023, 0.02, 24).rotateX(Math.PI / 2),
				[x, 0.752, face - 0.018],
			);
			kit.add(
				"gloss",
				new CylinderGeometry(0.0165, 0.0165, 0.024, 20).rotateX(Math.PI / 2),
				[x, 0.752, face - 0.018],
			);
		}
	else
		for (let i = 0; i < 5; i++)
			kit.block(
				"stitch",
				[-0.08 + i * 0.04, 0.752, face - 0.0125],
				[0.016, 0.0024, 0.002],
				0.001,
			);

	// Console, levier, porte-gobelets et accoudoir.
	kit.block("lower", [0, 0.6, -0.86], [0.25, 0.2, 0.92], 0.03);
	kit.block("gloss", [0, 0.702, -0.74], [0.17, 0.01, 0.34], 0.004);
	kit.block("metal", [0, 0.7025, -0.74], [0.182, 0.007, 0.352], 0.003);
	if (id === "polo") {
		kit.add(
			"soft",
			new CylinderGeometry(0.03, 0.055, 0.05, 20),
			[0, 0.725, -0.7],
		);
		kit.add(
			"metal",
			new CylinderGeometry(0.007, 0.009, 0.09, 12),
			[0, 0.78, -0.695],
			[0.12, 0, 0],
		);
		kit.block(
			"soft",
			[0, 0.838, -0.688],
			[0.05, 0.06, 0.055],
			0.022,
			[0.12, 0, 0],
		);
	} else {
		kit.block("gloss", [0, 0.725, -0.69], [0.042, 0.036, 0.062], 0.014);
		kit.block("metal", [0, 0.745, -0.7], [0.03, 0.006, 0.034], 0.003);
	}
	for (const z of [-0.83, -0.9])
		kit.add(
			"metal",
			new TorusGeometry(0.036, 0.003, 8, 28).rotateX(Math.PI / 2),
			[0, 0.709, z],
		);
	kit.block("soft", [0, 0.735, -1.14], [0.19, 0.075, 0.34], 0.026);
	kit.add("stitch", new BoxGeometry(0.14, 0.0025, 0.0025), [0, 0.7735, -0.985]);

	// Portes : panneau, accoudoir, poignée, haut-parleur et lève-vitres.
	for (const side of [-1, 1]) {
		const x = side * (foot.x - 0.015);
		kit.block("lower", [x, 0.66, -0.86], [0.05, 0.42, 1.5], 0.02);
		kit.block("soft", [x, 0.9, -0.86], [0.066, 0.05, 1.52], 0.022);
		kit.add("stitch", new BoxGeometry(0.0028, 0.0028, 1.3), [
			side * (foot.x - 0.047),
			0.903,
			-0.86,
		]);
		kit.block(
			"soft",
			[side * (foot.x - 0.062), 0.756, -0.98],
			[0.075, 0.05, 0.56],
			0.022,
		);
		kit.block(
			"panel",
			[side * (foot.x - 0.042), 0.838, -0.82],
			[0.012, 0.045, 0.72],
			0.005,
		);
		if (trim.glow)
			kit.block(
				"glow",
				[side * (foot.x - 0.047), 0.811, -0.82],
				[0.006, 0.0036, 0.7],
				0.0015,
			);
		kit.block(
			"metal",
			[side * (foot.x - 0.056), 0.842, -0.68],
			[0.013, 0.021, 0.125],
			0.006,
		);
		kit.add(
			"gloss",
			new CylinderGeometry(0.075, 0.075, 0.012, 28).rotateZ(Math.PI / 2),
			[side * (foot.x - 0.042), 0.6, -0.6],
		);
		if (side > 0)
			for (let i = 0; i < 4; i++)
				kit.block(
					"gloss",
					[foot.x - 0.07, 0.785, -0.8 - i * 0.034],
					[0.03, 0.012, 0.024],
					0.005,
				);
	}

	// Montants fins, traverse, ciel de toit et pare-soleil.
	const mirrorX = (v: Vector3, side: number) =>
		new Vector3(v.x * side, v.y, v.z);
	for (const side of [-1, 1]) {
		kit.add(
			"roof",
			bar(mirrorX(foot, side), mirrorX(head, side), 0.058, 0.034),
		);
		kit.add("roof", bar(mirrorX(head, side), mirrorX(back, side), 0.06, 0.05));
	}
	kit.add("roof", bar(mirrorX(head, -1), mirrorX(head, 1), 0.05, 0.05));
	const lining = new PlaneGeometry(1, 1, 1, 1);
	const corners = [
		mirrorX(head, -1),
		mirrorX(head, 1),
		mirrorX(back, -1),
		mirrorX(back, 1),
	];
	corners.forEach((corner, i) =>
		lining.attributes.position.setXYZ(i, corner.x, corner.y + 0.012, corner.z),
	);
	lining.computeVertexNormals();
	kit.add("roof", lining);
	const slope = Math.atan2(head.y - foot.y, foot.z - head.z);
	for (const x of [-0.34, 0.36])
		kit.block(
			"roof",
			[x, head.y - 0.012, head.z - 0.06],
			[0.4, 0.016, 0.13],
			0.007,
			[0.1, 0, 0],
		);
	// Pied du rétroviseur, collé au pare-brise.
	const share = 0.83;
	const pivot = foot.clone().lerp(head, share);
	kit.block(
		"gloss",
		[0, pivot.y - 0.004, pivot.z - 0.02],
		[0.05, 0.03, 0.06],
		0.01,
		[slope - Math.PI / 2, 0, 0],
	);

	return {
		parts: kit.build(),
		mirror: [0, pivot.y - 0.042, pivot.z - 0.075] as Vec3,
	};
}

/** Volant : jante gainée, branches, coussin et commandes. */
function wheel(id: CarId) {
	const { flat } = TRIMS[id];
	const kit = new Kit();
	const R = 0.182;
	const round = Array.from({ length: 48 }, (_, i) => {
		const a = (i / 48) * Math.PI * 2;
		const y = Math.sin(a) * R;
		return new Vector3(
			Math.cos(a) * R,
			flat ? Math.max(y, -R * 0.84 - (y + R * 0.84) * -0.12) : y,
			0,
		);
	});
	kit.add(
		"soft",
		new TubeGeometry(new CatmullRomCurve3(round, true), 90, 0.0165, 12, true),
	);
	// Couture intérieure de la jante.
	kit.add(
		"stitch",
		new TubeGeometry(
			new CatmullRomCurve3(
				round.map((p) => p.clone().multiplyScalar(0.912).setZ(-0.004)),
				true,
			),
			90,
			0.0014,
			5,
			true,
		),
	);
	kit.block("soft", [0, 0.004, -0.012], [0.128, 0.098, 0.046], 0.022);
	kit.block("soft", [0, -0.05, -0.008], [0.082, 0.06, 0.036], 0.017);
	kit.add(
		"metal",
		new TorusGeometry(0.0185, 0.0018, 8, 32),
		[0, 0.008, -0.036],
	);
	for (const side of [-1, 1]) {
		kit.block(
			"soft",
			[side * 0.115, 0.002, 0.004],
			[0.13, id === "polo" ? 0.034 : 0.044, 0.018],
			0.008,
		);
		kit.block(
			"gloss",
			[side * 0.098, 0.003, -0.01],
			[0.064, 0.036, 0.012],
			0.006,
		);
		kit.block(
			"metal",
			[side * 0.142, 0.002, -0.005],
			[0.022, 0.032, 0.014],
			0.005,
		);
		for (const [bx, by] of [
			[0.083, 0.011],
			[0.112, 0.011],
			[0.083, -0.006],
			[0.112, -0.006],
		])
			kit.block(
				"stitch",
				[side * bx, by, -0.0168],
				[0.009, 0.0018, 0.0012],
				0.0005,
			);
		if (id !== "polo")
			kit.block(
				"gloss",
				[side * 0.118, 0.034, 0.026],
				[0.044, 0.026, 0.006],
				0.003,
				[0, 0, side * -0.35],
			);
	}
	// Branche du bas : simple, ajourée ou double selon la voiture.
	if (id === "polo")
		kit.block("metal", [0, -0.115, 0.002], [0.036, 0.1, 0.014], 0.006);
	else if (id === "golf")
		for (const side of [-1, 1])
			kit.block(
				"metal",
				[side * 0.026, -0.11, 0.002],
				[0.012, 0.1, 0.014],
				0.005,
				[0, 0, side * 0.12],
			);
	else
		for (const side of [-1, 1])
			kit.block(
				"metal",
				[side * 0.034, -0.11, 0.002],
				[0.016, 0.105, 0.014],
				0.005,
				[0, 0, side * 0.3],
			);
	// Repère à midi.
	if (id !== "polo")
		kit.add(
			"metal",
			new TorusGeometry(0.0172, 0.0012, 6, 24).rotateY(Math.PI / 2),
			[0, R, 0],
		);
	return kit.build();
}

/** Bosselage fin des plastiques et du cuir. */
const leather = asphalt.clone();
leather.wrapS = RepeatWrapping;
leather.wrapT = RepeatWrapping;
leather.repeat.set(5, 5);

function useMatter(id: CarId, paint: string, reflections: Texture) {
	const matter = useMemo((): Record<Slot, Material> => {
		const trim = TRIMS[id];
		const standard = (
			color: string,
			roughness: number,
			metalness = 0,
			shine = 0.5,
		) =>
			new MeshStandardMaterial({
				color,
				roughness,
				metalness,
				envMap: reflections,
				envMapIntensity: shine,
			});
		const padded = (color: string) => {
			const material = standard(color, 0.82, 0, 0.35);
			material.bumpMap = leather;
			material.bumpScale = 0.7;
			return material;
		};
		const roof = padded("#77736c");
		roof.side = 2;
		return {
			soft: padded(trim.soft),
			lower: padded(trim.lower),
			gloss: standard("#08090b", 0.14, 0.1, 0.8),
			panel: standard(trim.panel ?? paint, trim.panel ? 0.22 : 0.3, 0.15, 0.8),
			metal: standard(trim.metal, 0.46, 0.8, 0.8),
			stitch: standard(trim.stitch, 0.7),
			glow: new MeshBasicMaterial({ color: trim.glow ?? "#000000" }),
			roof,
		};
	}, [id, paint, reflections]);
	useEffect(
		() => () => {
			for (const material of Object.values(matter)) material.dispose();
		},
		[matter],
	);
	return matter;
}

/** Rétroviseurs : l'île vue vers l'arrière, une fois sur deux ou trois. */
function useMirrors(every: number) {
	const mirrors = useMemo(() => {
		const make = (width: number, height: number, field: number) => {
			const target = new WebGLRenderTarget(width, height);
			// Un miroir inverse la gauche et la droite.
			target.texture.wrapS = RepeatWrapping;
			target.texture.repeat.x = -1;
			target.texture.offset.x = 1;
			const eye = new PerspectiveCamera(field, width / height, 0.4, 420);
			return { target, eye };
		};
		return { inside: make(448, 120, 15), door: make(224, 168, 24) };
	}, []);
	useEffect(
		() => () => {
			mirrors.inside.target.dispose();
			mirrors.door.target.dispose();
		},
		[mirrors],
	);
	const turn = useRef(0);
	const render = (
		gl: import("three").WebGLRenderer,
		scene: import("three").Scene,
		car: Group,
		inside: Vector3,
		door: Vector3,
	) => {
		turn.current += 1;
		if (turn.current % every) return;
		const which =
			(turn.current / every) % 3 === 0 ? mirrors.door : mirrors.inside;
		const place = which === mirrors.door ? door : inside;
		const way =
			which === mirrors.door
				? new Vector3(0.16, -0.06, -1)
				: new Vector3(0, -0.035, -1);
		which.eye.position.copy(car.localToWorld(place.clone()));
		which.eye.lookAt(car.localToWorld(place.clone().add(way)));
		const { autoUpdate } = gl.shadowMap;
		const before = gl.getRenderTarget();
		gl.shadowMap.autoUpdate = false;
		car.visible = false;
		gl.setRenderTarget(which.target);
		gl.clear();
		gl.render(scene, which.eye);
		gl.setRenderTarget(before);
		car.visible = true;
		gl.shadowMap.autoUpdate = autoUpdate;
	};
	return { mirrors, render };
}

const place = new Vector3();
const heading = new Vector3();

export default function Cockpit({
	spec,
	paint,
	dynamics,
}: { spec: CarSpec; paint: string; dynamics: RefObject<CarDynamics> }) {
	const { id } = spec;
	const { level } = useGraphics();
	const live = level !== "low";
	const reflections = useReflections();
	const root = useRef<Group>(null);
	const steering = useRef<Group>(null);
	const { parts, mirror } = useMemo(() => interior(spec), [spec]);
	const rim = useMemo(() => wheel(id), [id]);
	const matter = useMatter(id, paint, reflections);
	const screens = useMemo(
		() => ({ cluster: panel(640, 240), centre: panel(512, 306) }),
		[],
	);
	const { mirrors, render } = useMirrors(level === "medium" ? 3 : 2);
	useEffect(
		() => () => {
			for (const { geometry } of [...parts, ...rim]) geometry.dispose();
		},
		[parts, rim],
	);
	useEffect(
		() => () => {
			screens.cluster.texture.dispose();
			screens.centre.texture.dispose();
		},
		[screens],
	);

	const base = (spec.windscreen - spec.shape.middle) / spec.shape.scale;
	const door = useMemo(() => {
		const { scale, middle, ground } = spec.shape;
		return new Vector3(
			spec.mirrors.x,
			(ground - spec.mirrors.y) / scale,
			(spec.mirrors.at - middle) / scale,
		);
	}, [spec]);
	const inside = useMemo(
		() => new Vector3(0, mirror[1] + 0.05, base + mirror[2] - 1.5),
		[mirror, base],
	);
	const gl = useThree((state) => state.gl);
	const clock = useRef(0);
	const glow = useMemo(() => new Color(TRIMS[id].glow ?? "#000000"), [id]);

	useFrame(({ scene }, delta) => {
		const car = root.current?.parent?.parent?.parent?.parent as Group | null;
		if (!car) return;
		if (steering.current)
			steering.current.rotation.z = dynamics.current.wheelAngle * RATIO;
		clock.current += delta;
		const tick = Math.floor(clock.current * 24);
		const last = Math.floor((clock.current - delta) * 24);
		if (tick !== last) {
			drawCluster(screens.cluster, dynamics.current, id);
			if (tick % 3 === 0) {
				car.getWorldPosition(place);
				car.getWorldDirection(heading);
				drawScreen(screens.centre, id, {
					x: place.x,
					z: place.z,
					yaw: Math.atan2(heading.x, heading.z),
				});
			}
			(matter.glow as MeshBasicMaterial).color
				.copy(glow)
				.multiplyScalar(0.7 + daylight.night * 1.3);
		}
		if (live) render(gl, scene, car, inside, door);
	});

	const { screen } = TRIMS[id];
	const cluster: Vec3 =
		id === "golf" ? [SEAT, 0.956, -0.4515] : [SEAT, 0.968, -0.452];
	return (
		<group ref={root} position={[0, 0, base]}>
			{parts.map(({ slot, geometry }) => (
				<mesh
					key={slot}
					geometry={geometry}
					material={matter[slot]}
					receiveShadow={slot !== "glow" && slot !== "roof"}
				/>
			))}
			<mesh position={cluster} rotation={[-0.14, Math.PI, 0, "YXZ"]}>
				<planeGeometry args={[0.292, 0.1095]} />
				<meshBasicMaterial map={screens.cluster.texture} />
			</mesh>
			<mesh
				position={[0, screen.y, screen.z]}
				rotation={[-screen.tilt, Math.PI, 0, "YXZ"]}
			>
				<planeGeometry args={[screen.width, screen.height]} />
				<meshBasicMaterial map={screens.centre.texture} />
			</mesh>
			{/* Colonne et comodos, fixes. */}
			<mesh
				position={[SEAT, 0.885, -0.49]}
				rotation={[Math.PI / 2 + 0.4, 0, 0]}
				material={matter.lower}
			>
				<cylinderGeometry args={[0.045, 0.055, 0.14, 18]} />
			</mesh>
			{[-1, 1].map((side) => (
				<mesh
					key={side}
					position={[SEAT + side * 0.105, 0.918, -0.515]}
					rotation={[0.1, 0, side * 0.14 + Math.PI / 2]}
					material={matter.gloss}
				>
					<capsuleGeometry args={[0.0085, 0.095, 4, 8]} />
				</mesh>
			))}
			<group position={[SEAT, 0.884, -0.578]} rotation={[0.4, 0, 0]}>
				<group ref={steering}>
					{rim.map(({ slot, geometry }) => (
						<mesh key={slot} geometry={geometry} material={matter[slot]} />
					))}
				</group>
			</group>
			{/* Rétroviseur intérieur, tourné vers le conducteur. */}
			<group position={mirror} rotation={[0.12, -0.3, 0]}>
				<mesh material={matter.gloss} position={[0, 0, 0.012]}>
					<primitive object={mirrorShell} attach="geometry" />
				</mesh>
				<mesh rotation={[0, Math.PI, 0]} position={[0, 0, -0.0045]}>
					<planeGeometry args={[0.226, 0.0605]} />
					{live ? (
						<meshBasicMaterial map={mirrors.inside.target.texture} />
					) : (
						<meshStandardMaterial
							color="#9fb0ba"
							roughness={0.05}
							metalness={1}
							envMap={reflections}
						/>
					)}
				</mesh>
			</group>
			{live && (
				<mesh
					position={[door.x, door.y, door.z - base - 0.004]}
					rotation={[0, Math.PI, 0]}
					scale={[0.108, 0.088, 1]}
				>
					<circleGeometry args={[1, 28]} />
					<meshBasicMaterial map={mirrors.door.target.texture} />
				</mesh>
			)}
		</group>
	);
}
const mirrorShell = new RoundedBoxGeometry(0.244, 0.075, 0.032, 4, 0.014);
