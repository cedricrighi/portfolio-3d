import { BufferAttribute, BufferGeometry, Vector3 } from "three";

// Carrosserie lisse, tendue entre des coupes transversales. Le profil est donné
// en pixels sur un dessin de côté, l'avant à droite.

export type Outline = [x: number, y: number][];

export interface CarShape {
	/** Pixels par mètre, abscisse du milieu et ordonnée du sol sur le dessin. */
	scale: number;
	middle: number;
	ground: number;
	/** Ligne du haut et ligne du bas, de l'arrière vers l'avant. */
	top: Outline;
	bottom: Outline;
	halfWidth: number;
	/** Hauteur (m) de la base des vitres. */
	belt: number;
	/** Resserrement des vitres vers le toit, en mètres par mètre. */
	lean: number;
	wheels: { front: number; rear: number; axle: number; radius: number };
}

// L'atlas : côté en haut, avant et arrière au milieu, dessus en bas.
export const ATLAS = { size: 2048, perMeter: 455, height: 1.5, length: 4.5 };
const SIDE_ROWS = ATLAS.height * ATLAS.perMeter;
export const REGIONS = {
	side: { x: 0, y: 0 },
	front: { x: 0, y: SIDE_ROWS },
	rear: { x: 1024, y: SIDE_ROWS },
	top: { x: 0, y: SIDE_ROWS * 2 },
};

const interpolate = (line: Outline, x: number) => {
	for (let i = 1; i < line.length; i++) {
		const [x0, y0] = line[i - 1];
		const [x1, y1] = line[i];
		if (x <= x1) return y0 + ((y1 - y0) * Math.max(0, x - x0)) / (x1 - x0);
	}
	return line[line.length - 1][1];
};

const smooth = (from: number, to: number, value: number) => {
	const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
	return t * t * (3 - 2 * t);
};

/** Largeur relative des flancs selon la hauteur : épaule marquée, bas rentré. */
const FLANK: Outline = [
	[0.15, 0.95],
	[0.27, 0.985],
	[0.42, 1],
	[0.6, 0.985],
	[0.74, 0.975],
	[0.84, 0.985],
	[0.9, 0.965],
	[0.96, 0.935],
];

/** Demi-largeur du flanc à une hauteur donnée (m), pour y poser une pièce. */
export const flankAt = ({ halfWidth, belt }: CarShape, y: number) =>
	halfWidth *
	interpolate(
		FLANK.map(([h, w]) => [(h / 0.96) * belt, w]),
		Math.min(y, belt),
	);

const SIDE_POINTS = 16;
const TOP_POINTS = 9;

/** Une coupe, du bas gauche au bas droit en passant par le toit. */
function section(shape: CarShape, px: number, shrink = 1) {
	const { scale, ground, halfWidth, belt, lean } = shape;
	const top = (ground - interpolate(shape.top, px)) / scale;
	const bottom = (ground - interpolate(shape.bottom, px)) / scale;
	const width = (y: number) =>
		halfWidth *
			interpolate(
				FLANK.map(([h, w]) => [(h / 0.96) * belt, w]),
				Math.min(y, belt),
			) -
		Math.max(0, y - belt) * lean;

	const crown = Math.min(0.075, (top - bottom) * 0.25);
	const edge = top - crown;
	const half: [number, number][] = [];
	for (let i = 0; i < SIDE_POINTS; i++) {
		const y = bottom + ((edge - bottom) * i) / (SIDE_POINTS - 1);
		half.push([width(y), y]);
	}
	// Le dessus : arrondi au bord, puis bombé jusqu'au milieu.
	const reach = width(edge);
	for (let i = 1; i <= TOP_POINTS; i++) {
		const t = i / TOP_POINTS;
		const x = reach * (1 - t ** 1.35);
		half.push([x, edge + crown * (1 - (x / reach) ** 3.2)]);
	}
	const center = (top + bottom) / 2;
	const points = half.map(([x, y]): [number, number] => [
		x * shrink,
		// Le bas des pare-chocs reste droit, seul le haut s'arrondit franchement.
		center +
			(y - center) *
				(y < center && shrink > 0.1 ? 1 - (1 - shrink) * 0.3 : shrink),
	]);
	return [
		...points.map(([x, y]): [number, number] => [-x, y]),
		...points.slice(0, -1).reverse(),
	];
}

export function bodyGeometry(shape: CarShape) {
	const { scale, middle } = shape;
	const first = shape.top[0][0];
	const last = shape.top[shape.top.length - 1][0];

	// Coupes serrées aux extrémités, où la forme change vite.
	const stations: { px: number; shrink: number; push: number }[] = [];
	const caps = [
		[0.05, 0],
		[0.72, -0.02],
		[0.93, -0.012],
	];
	for (const [shrink, push] of caps)
		stations.push({ px: first, shrink, push: push - 0.012 });
	const count = 84;
	for (let i = 0; i <= count; i++) {
		const t = i / count;
		const eased = t - Math.sin(t * Math.PI * 2) * 0.09;
		stations.push({ px: first + (last - first) * eased, shrink: 1, push: 0 });
	}
	for (const [shrink, push] of [...caps].reverse())
		stations.push({ px: last, shrink, push: 0.012 - push });

	const rows = stations.map(({ px, shrink, push }) => {
		const z = (px - middle) / scale;
		const flat = section(shape, px, shrink);
		return flat.map(([x, y]) => {
			// Vus de dessus, le nez et l'arrière sont arrondis.
			const side = Math.abs(x) / shape.halfWidth;
			const nose = smooth(1.05, 1.95, z);
			const tail = smooth(-1.35, -1.95, z);
			const rounded = x * (1 - 0.1 * nose ** 2 - 0.05 * tail ** 2);
			const bow = side ** 2.4 * (0.17 * nose - 0.1 * tail);
			return new Vector3(rounded, y, z + push - bow);
		});
	});

	const across = rows[0].length;
	const smoothNormals = rows.map((row) => row.map(() => new Vector3()));
	const quads: [number, number][][] = [];
	for (let r = 0; r < rows.length - 1; r++)
		for (let c = 0; c < across - 1; c++) {
			quads.push([
				[r, c],
				[r + 1, c],
				[r + 1, c + 1],
				[r, c + 1],
			]);
		}
	const a = new Vector3();
	const b = new Vector3();
	for (const corners of quads) {
		const [p0, p1, p2, p3] = corners.map(([r, c]) => rows[r][c]);
		const normal = a.subVectors(p2, p0).cross(b.subVectors(p3, p1));
		for (const [r, c] of corners) smoothNormals[r][c].add(normal);
	}
	for (const row of smoothNormals) for (const normal of row) normal.normalize();

	const positions: number[] = [];
	const normals: number[] = [];
	const uvs: number[] = [];
	for (const corners of quads) {
		// L'orientation moyenne des coins, plus stable que celle de la facette.
		a.set(0, 0, 0);
		for (const [r, c] of corners) a.add(smoothNormals[r][c]);
		const region = pickRegion(
			a.normalize(),
			rows[corners[0][0]][corners[0][1]].y,
		);
		for (const k of [0, 1, 2, 0, 2, 3]) {
			const [r, c] = corners[k];
			const point = rows[r][c];
			const normal = smoothNormals[r][c];
			positions.push(point.x, point.y, point.z);
			normals.push(normal.x, normal.y, normal.z);
			uvs.push(...toAtlas(region, point));
		}
	}
	// Le dessous, qui ferme aussi le bas des pare-chocs. Ses normales restent à
	// part pour garder une arête nette.
	for (let r = 0; r < rows.length - 1; r++) {
		const corners = [
			rows[r][across - 1],
			rows[r + 1][across - 1],
			rows[r + 1][0],
			rows[r][0],
		];
		const normal = new Vector3().crossVectors(
			a.subVectors(corners[2], corners[0]),
			b.subVectors(corners[3], corners[1]),
		);
		if (normal.lengthSq() < 1e-12) continue;
		const region = pickRegion(normal.normalize(), 0);
		for (const k of [0, 1, 2, 0, 2, 3]) {
			const point = corners[k];
			positions.push(point.x, point.y, point.z);
			normals.push(normal.x, normal.y, normal.z);
			uvs.push(...toAtlas(region, point));
		}
	}
	const geometry = new BufferGeometry();
	const set = (name: string, values: number[], size: number) =>
		geometry.setAttribute(
			name,
			new BufferAttribute(new Float32Array(values), size),
		);
	set("position", positions, 3);
	set("normal", normals, 3);
	set("uv", uvs, 2);
	return geometry;
}

function pickRegion(
	{ x, y, z }: Vector3,
	height: number,
): keyof typeof REGIONS {
	const side = Math.abs(x);
	// Sous les vitres, les optiques débordent sur l'arrondi du capot.
	const low = height < 0.88;
	if (z > side && z > y * (low ? 0.4 : 0.95)) return "front";
	if (-z > side && -z > y * 0.8) return "rear";
	return y > side * (low ? 2 : 1.05) ? "top" : "side";
}

/** Position dans l'atlas : chaque région est une vue à plat de la voiture. */
function toAtlas(region: keyof typeof REGIONS, { x, y, z }: Vector3) {
	const { perMeter, height, size, length } = ATLAS;
	const origin = REGIONS[region];
	let u = (z + length / 2) * perMeter;
	let v = (height - y) * perMeter;
	if (region === "front") u = 512 + x * perMeter;
	if (region === "rear") u = 512 - x * perMeter;
	if (region === "top") v = Math.abs(x) * perMeter + 6;
	return [(origin.x + u) / size, 1 - (origin.y + v) / size];
}
