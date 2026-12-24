import {
	COVE,
	GARAGE,
	HARBOUR,
	HILL,
	PADDOCK,
	ROADS,
	type Road,
	type RoadId,
	type Surface,
	ZONES,
	cliffAt,
	coastRadius,
	isBridge,
	isTunnel,
} from "./layout";
import { clamp, lerp, noise, smoothstep } from "./noise";

// Le relief, en une seule source : l'affichage, les collisions, la voiture et la
// caméra lisent tous les mêmes hauteurs.

export interface Sample {
	road: Road;
	x: number;
	y: number;
	z: number;
	/** Direction de la route, dans le plan. */
	dx: number;
	dz: number;
	/** Tangente de l'inclinaison : positive, le bord gauche est plus haut. */
	bank: number;
	/** Courbure signée, en 1/m. */
	bend: number;
	/** Distance depuis le début de la route. */
	at: number;
	/** Position dans la liste de sa route, et suivant. */
	index: number;
	/** Près d'un carrefour : les points de la route qui passe au-dessus. */
	joins?: Sample[];
	bridge: boolean;
	tunnel: boolean;
}

/** Espacement des points le long des routes, en mètres. */
const SPACING = 1;

function sampleRoad(road: Road): Sample[] {
	const length = road.curve.getLength();
	const count = Math.round(length / SPACING);
	road.curve.arcLengthDivisions = count * 4;
	road.curve.updateArcLengths();
	const points = road.curve.getSpacedPoints(count);
	if (road.curve.closed) points.pop();
	const total = points.length;
	const at = (i: number) =>
		road.curve.closed
			? points[(i + total) % total]
			: points[clamp(i, 0, total - 1)];

	const samples = points.map((point, index): Sample => {
		const [back, front] = [at(index - 1), at(index + 1)];
		const span = Math.hypot(front.x - back.x, front.z - back.z) || 1;
		const [far, near] = [at(index - 6), at(index + 6)];
		const turn =
			Math.atan2(near.x - point.x, near.z - point.z) -
			Math.atan2(point.x - far.x, point.z - far.z);
		const bend = Math.atan2(Math.sin(turn), Math.cos(turn)) / 6;
		return {
			road,
			x: point.x,
			y: point.y,
			z: point.z,
			dx: (front.x - back.x) / span,
			dz: (front.z - back.z) / span,
			bank: 0,
			bend,
			at: (index * length) / count,
			index,
			bridge: isBridge(road.id, point.x, point.z),
			tunnel: isTunnel(road.id, point.x),
		};
	});
	// Le virage se relève en douceur, sans marche entre deux points.
	const pick = (i: number) =>
		road.curve.closed
			? samples[(i + total) % total]
			: samples[clamp(i, 0, total - 1)];
	for (const sample of samples) {
		let sum = 0;
		for (let k = -8; k <= 8; k++) sum += pick(sample.index + k).bend;
		// La ligne droite des stands et le départ restent plats.
		const flat = smoothstep(0.2, 2.5, sample.y);
		sample.bank = clamp((sum / 17) * 24, -1, 1) * road.banking * flat;
	}
	return samples;
}

export const SAMPLES = new Map<RoadId, Sample[]>(
	ROADS.map((road) => [road.id, sampleRoad(road)]),
);
const everySample = [...SAMPLES.values()].flat();

export const nextSample = (sample: Sample, step = 1) => {
	const list = SAMPLES.get(sample.road.id) as Sample[];
	const i = sample.index + step;
	return sample.road.curve.closed
		? list[(i + list.length) % list.length]
		: list[clamp(i, 0, list.length - 1)];
};

/** Aux carrefours, la petite route se cale sur la hauteur de la grande. */
for (const small of SAMPLES.values()) {
	if (small[0].road.curve.closed) continue;
	for (const big of SAMPLES.values()) {
		const host = big[0].road;
		if (host.lift <= small[0].road.lift) continue;
		const half = host.width / 2;
		const beside = small.map((sample) => {
			const near = big.reduce((a, b) =>
				Math.hypot(b.x - sample.x, b.z - sample.z) <
				Math.hypot(a.x - sample.x, a.z - sample.z)
					? b
					: a,
			);
			const offset =
				(sample.x - near.x) * near.dz - (sample.z - near.z) * near.dx;
			const away = Math.hypot(sample.x - near.x, sample.z - near.z);
			return { near, offset, away };
		});
		const crosses = small.filter(
			({ y }, i) => beside[i].away < half && Math.abs(beside[i].near.y - y) < 2,
		);
		for (const sample of small) {
			// Seulement là où les deux routes se touchent vraiment.
			const reach = Math.min(
				...crosses.map(({ index }) => Math.abs(index - sample.index)),
			);
			if (reach > 16) continue;
			sample.joins = big;
			const { near, offset, away } = beside[sample.index];
			const share = smoothstep(9, 1.5, away - half) * smoothstep(16, 6, reach);
			const level = near.y + near.bank * clamp(offset, -half, half);
			sample.y = lerp(sample.y, level, share);
			// Et elle en prend la pente, pour s'y fondre sans arête.
			const ahead = nextSample(near);
			const rise = ahead === near ? 0 : (ahead.y - near.y) / SPACING;
			const along = near.dx * sample.dz - near.dz * sample.dx;
			const facing = near.dz * sample.dz + near.dx * sample.dx;
			sample.bank = lerp(sample.bank, rise * along + near.bank * facing, share);
		}
	}
}

// Grille d'accès rapide : pour chaque mètre carré, le point de route le plus proche.
const BOUNDS = { left: -170, top: -175, width: 340, depth: 325 };
const REACH = 17;
const nearestIndex = new Int32Array(BOUNDS.width * BOUNDS.depth).fill(-1);
const nearestDistance = new Float32Array(BOUNDS.width * BOUNDS.depth).fill(1e6);
everySample.forEach((sample, index) => {
	const column = Math.round(sample.x - BOUNDS.left);
	const row = Math.round(sample.z - BOUNDS.top);
	for (let r = row - REACH; r <= row + REACH; r++)
		for (let c = column - REACH; c <= column + REACH; c++) {
			if (r < 0 || c < 0 || r >= BOUNDS.depth || c >= BOUNDS.width) continue;
			// On compare la distance au bord : une route large passe avant une étroite.
			const distance =
				Math.hypot(c + BOUNDS.left - sample.x, r + BOUNDS.top - sample.z) -
				sample.road.width / 2;
			const cell = r * BOUNDS.width + c;
			if (distance >= nearestDistance[cell]) continue;
			nearestDistance[cell] = distance;
			nearestIndex[cell] = index;
		}
});

export interface RoadHit {
	sample: Sample;
	/** Distance signée à l'axe, positive à gauche du sens de la route. */
	offset: number;
	/** Distance au bord de la chaussée, négative dessus. */
	edge: number;
	/** Altitude de la chaussée, prolongée au-delà des bords. */
	y: number;
}

/** La route la plus proche à moins de 15 m environ, ou null. */
export function roadAt(x: number, z: number): RoadHit | null {
	const column = Math.round(x - BOUNDS.left);
	const row = Math.round(z - BOUNDS.top);
	if (row < 0 || column < 0 || row >= BOUNDS.depth || column >= BOUNDS.width)
		return null;
	const index = nearestIndex[row * BOUNDS.width + column];
	if (index < 0) return null;
	let sample = everySample[index];
	let along = (x - sample.x) * sample.dx + (z - sample.z) * sample.dz;
	// La grille est au mètre : on glisse jusqu'au point réellement en face.
	for (let i = 0; i < 3 && Math.abs(along) > SPACING * 0.6; i++) {
		const next = nextSample(sample, Math.sign(along));
		if (next === sample) break;
		sample = next;
		along = (x - sample.x) * sample.dx + (z - sample.z) * sample.dz;
	}
	const offset = (x - sample.x) * sample.dz - (z - sample.z) * sample.dx;
	const other = nextSample(sample, along > 0 ? 1 : -1);
	const share = clamp(Math.abs(along) / SPACING);
	const beyond = other === sample ? Math.max(0, Math.abs(along)) : 0;
	const half = sample.road.width / 2;
	return {
		sample,
		offset,
		edge: Math.hypot(Math.max(0, Math.abs(offset)), beyond) - half,
		y:
			lerp(sample.y, other.y, share) +
			lerp(sample.bank, other.bank, share) * clamp(offset, -half - 2, half + 2),
	};
}

/** Distance au bord de la route la plus proche. */
export function distanceToRoads(x: number, z: number) {
	return roadAt(x, z)?.edge ?? 20;
}

// ——— Relief ———

/** Le massif central : une crête principale, une épaule et des ravines. */
function massif(x: number, z: number) {
	const [px, pz] = [x - HILL.x, z - HILL.z];
	const away = Math.hypot(px, pz * 1.12) / HILL.radius;
	if (away >= 1) return 0;
	const dome = (cx: number, cz: number, radius: number) =>
		Math.max(0, 1 - ((px - cx) ** 2 + (pz - cz) ** 2) / radius ** 2) ** 1.6;
	const ridge = (scale: number, seed: number) =>
		1 - Math.abs(noise(x * scale + seed, z * scale + seed * 0.4) * 2 - 1);
	const cover = smoothstep(1, 0.6, away);
	const height =
		cover *
		(Math.max(
			dome(3, -5, 33) * 15.5,
			dome(-15, 1, 30) * 13,
			dome(18, -10, 26) * 12.5,
		) *
			(0.62 + ridge(0.055, 7) ** 1.6 * 0.72) +
			ridge(0.12, 21) * 4 +
			(noise(x * 0.24 + 11, z * 0.24 + 5) - 0.5) * 4.5);
	// Des bancs de calcaire : des marches raides séparées par des replats.
	const step = 4.2;
	const level = height / step + noise(x * 0.06, z * 0.06) * 0.9;
	const terrace = (Math.floor(level) + smoothstep(0.38, 0.9, level % 1)) * step;
	return lerp(
		height,
		terrace - noise(x * 0.06, z * 0.06) * 0.9 * step,
		0.55 * cover,
	);
}

/** Collines douces de l'intérieur, plus hautes vers le nord. */
function hills(x: number, z: number) {
	const north = smoothstep(70, -70, z);
	const rolling =
		noise(x * 0.021 + 3, z * 0.021 + 8) * 4.4 +
		noise(x * 0.055 + 13, z * 0.055 + 1) * 1.5;
	return north * 5.6 + rolling * (0.3 + north * 0.75) - 0.4;
}

/** Distance (m) à la calanque, négative dans l'eau. */
function coveDistance(x: number, z: number) {
	const { from, to, width } = COVE;
	const [ax, az] = [to.x - from.x, to.z - from.z];
	const t = clamp(
		((x - from.x) * ax + (z - from.z) * az) / (ax * ax + az * az),
	);
	const wobble = (noise(x * 0.12, z * 0.12) - 0.5) * 3;
	return (
		Math.hypot(x - from.x - ax * t, z - from.z - az * t) -
		width * (1.15 - t * 0.35) -
		wobble
	);
}

const ROAD_BED = 0.2;

/** Hauteur théorique du sol, avant d'être échantillonnée sur la grille. */
function shape(x: number, z: number) {
	const angle = Math.atan2(z, x);
	const inland = coastRadius(angle) - Math.hypot(x, z);
	const cliff = cliffAt(angle);
	let height = hills(x, z) + massif(x, z) + cliff * 1.8;

	// Aux entrées du tunnel, la montagne commence derrière le mur de pierre.
	const inside = 30 - Math.abs(x);
	const beside = Math.abs(z + 13);
	if (inside > -14 && beside < 26)
		height = Math.min(
			height,
			11.3 + Math.max(0, inside) * 1.5 + Math.max(0, beside - 8) * 1.1,
		);

	for (const { x: cx, z: cz, pad } of ZONES) {
		if (!pad) continue;
		const outside = Math.hypot(
			Math.max(0, Math.abs(x - cx) - pad.halfWidth),
			Math.max(0, Math.abs(z - cz) - pad.halfDepth),
		);
		height = lerp(pad.y - 0.02, height, smoothstep(0, 13, outside));
	}

	const road = roadAt(x, z);
	if (road && !road.sample.tunnel) {
		const blend = smoothstep(1.8, 10, road.edge);
		const bed = lerp(road.y - ROAD_BED, height, blend);
		// Sous le pont, le sol s'écarte mais ne remonte jamais vers le tablier.
		height = road.sample.bridge ? Math.min(height, bed - 0.3) : bed;
	}

	if (inside > -0.5 && beside < 7.6)
		height = clamp(height, 11.3, 11.3 + Math.max(0, inside) * 1.5);

	// Plage en pente douce, ou falaise qui tombe droit.
	const shore = lerp(17, 5, cliff);
	const rocky = (noise(x * 0.16, z * 0.16) - 0.5) * 5 * cliff;
	const drop = smoothstep(0, shore, inland + rocky);
	height = lerp(-0.25, height, cliff > 0.5 ? drop : drop ** 0.9);
	if (inland + rocky < 0) height -= Math.min(3.4, -(inland + rocky) * 0.3);

	const cove = coveDistance(x, z);
	if (cove < 6) height = lerp(-3, height, smoothstep(-2.5, 4.5, cove));
	// Le quai du port tombe à pic dans l'eau.
	if (
		Math.abs(x - HARBOUR.x) <= HARBOUR.halfWidth &&
		Math.abs(z - HARBOUR.z) <= HARBOUR.halfDepth
	)
		return HARBOUR.y;
	// Le bassin, creusé devant le quai.
	const basin = Math.max(
		Math.abs(x - HARBOUR.x) - HARBOUR.halfWidth - 1,
		HARBOUR.z + HARBOUR.halfDepth + 1 - z,
	);
	if (basin < 7) return lerp(-3.4, height, smoothstep(0, 7, basin));
	return height;
}

/** Côté d'une maille du terrain. */
export const CELL = 2.5;
export const GRID = {
	left: -170,
	top: -175,
	columns: 137,
	rows: 131,
};
export const heights = new Float32Array(GRID.columns * GRID.rows);
for (let row = 0; row < GRID.rows; row++)
	for (let column = 0; column < GRID.columns; column++)
		heights[row * GRID.columns + column] = shape(
			GRID.left + column * CELL,
			GRID.top + row * CELL,
		);

/** Mailles retirées pour laisser passer la route aux entrées du tunnel. */
export const holes = new Uint8Array(GRID.columns * GRID.rows);
for (let row = 0; row < GRID.rows - 1; row++)
	for (let column = 0; column < GRID.columns - 1; column++) {
		const x = GRID.left + (column + 0.5) * CELL;
		const z = GRID.top + (row + 0.5) * CELL;
		const road = roadAt(x, z);
		if (road?.sample.road.id !== "tunnel" || road.edge > 1.6) continue;
		const corners = [0, 1, GRID.columns, GRID.columns + 1].map(
			(k) => heights[row * GRID.columns + column + k],
		);
		const [low, high] = [Math.min(...corners), Math.max(...corners)];
		if (high > road.y + 0.5 && low < road.y + 7)
			holes[row * GRID.columns + column] = 1;
	}

/** Hauteur exacte du maillage affiché, triangle par triangle. NaN dans un trou. */
export function terrainAt(x: number, z: number) {
	const u = clamp((x - GRID.left) / CELL, 0, GRID.columns - 1.001);
	const v = clamp((z - GRID.top) / CELL, 0, GRID.rows - 1.001);
	const [column, row] = [Math.floor(u), Math.floor(v)];
	const cell = row * GRID.columns + column;
	if (holes[cell]) return Number.NaN;
	const [fx, fz] = [u - column, v - row];
	const a = heights[cell];
	const b = heights[cell + 1];
	const c = heights[cell + GRID.columns];
	const d = heights[cell + GRID.columns + 1];
	return fx + fz < 1
		? a + (b - a) * fx + (c - a) * fz
		: d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}

/** Altitude d'un objet posé sur l'île, hors ponts et tunnels. */
export function groundAt(x: number, z: number) {
	const road = roadAt(x, z);
	if (road && road.edge < 0 && !road.sample.tunnel)
		return road.y + road.sample.road.lift;
	const height = terrainAt(x, z);
	return Number.isNaN(height) ? 0 : height;
}

const onPad = (x: number, z: number) =>
	(Math.abs(x - HARBOUR.x) < HARBOUR.halfWidth &&
		Math.abs(z - HARBOUR.z) < HARBOUR.halfDepth) ||
	(Math.abs(x - PADDOCK.x) < PADDOCK.width / 2 &&
		Math.abs(z - PADDOCK.z - 3) < PADDOCK.depth / 2 + 7) ||
	(Math.abs(x - GARAGE.x - 11) < 9 && Math.abs(z - GARAGE.z) < 12);

export interface Footing {
	y: number;
	surface: Surface;
}

/** Largeur du talus qui relie la chaussée au terrain, dessiné et roulé (m). */
export const SHOULDER = 1.2;

/**
 * Le sol tel qu'il est calculé, vu depuis une altitude donnée : le tablier du pont
 * quand on roule dessus, le sol du tunnel quand on est dedans.
 */
function plannedFooting(x: number, z: number, from: number): Footing {
	const road = roadAt(x, z);
	const ground = terrainAt(x, z);
	// Dans le tunnel, le trottoir compte aussi : au-dessus, c'est la montagne.
	const inside =
		road?.sample.tunnel && (ground > from + 1.4 || Number.isNaN(ground));
	const shoulder = road && !road.sample.tunnel && !road.sample.bridge;
	if (road && road.edge < (inside ? 2.4 : shoulder ? 0 : 0.35)) {
		const y = road.y + road.sample.road.lift;
		// Une chaussée compte si on est à sa hauteur, ou s'il n'y a rien d'autre.
		if (
			Number.isNaN(ground) ||
			(y < from + 1.4 && (y > ground - 0.4 || ground > from + 1.4))
		)
			return { y, surface: road.sample.road.surface };
	}
	if (Number.isNaN(ground)) return { y: from, surface: "asphalt" };
	if (onPad(x, z)) return { y: ground + 0.03, surface: "asphalt" };
	if (
		road &&
		road.edge < SHOULDER &&
		!road.sample.tunnel &&
		!road.sample.bridge &&
		road.y < from + 1.4
	) {
		// Sur le talus, en pente entre la chaussée et le terrain.
		const top = road.y + road.sample.road.lift;
		const slope = lerp(top, ground, clamp(road.edge / SHOULDER));
		return {
			y: Math.max(ground, slope),
			surface: road.edge < 0.35 ? road.sample.road.surface : "grass",
		};
	}
	const inland = coastRadius(Math.atan2(z, x)) - Math.hypot(x, z);
	return {
		y: ground,
		surface: inland < 9.5 || (ground < 0.1 && inland < 14) ? "sand" : "grass",
	};
}

type DrawnGround = (x: number, z: number, below: number) => number;
let drawnGround: DrawnGround | null = null;
/** Donné par decks.ts une fois le décor en place. */
export const setDrawnGround = (read: DrawnGround | null) => {
	drawnGround = read;
};

/** Ce qu'il y a sous un point : la plus haute surface dessinée à portée de roue. */
export function footingAt(x: number, z: number, from: number): Footing {
	const planned = plannedFooting(x, z, from);
	if (!drawnGround) return planned;
	const drawn = drawnGround(x, z, Math.max(from, planned.y) + 0.45);
	if (drawn < planned.y - 0.5) return planned;
	// Le relief peut dépasser d'une dalle : c'est lui qu'on voit alors.
	const ground = terrainAt(x, z);
	const visible = ground < from + 0.6 ? Math.max(drawn, ground) : drawn;
	return { y: visible, surface: planned.surface };
}

export const SEA_LEVEL = -0.9;

/** Où remettre la voiture : sur la route la plus proche, dans le bon sens. */
export function backOnTrack(x: number, z: number, yaw: number) {
	let best = everySample[0];
	let distance = Number.POSITIVE_INFINITY;
	for (const sample of everySample) {
		if (sample.bridge) continue;
		const d = Math.hypot(sample.x - x, sample.z - z);
		if (d < distance) {
			distance = d;
			best = sample;
		}
	}
	const heading = Math.atan2(best.dx, best.dz);
	const forward = Math.cos(heading - yaw) >= 0;
	return {
		x: best.x,
		y: best.y + best.road.lift,
		z: best.z,
		yaw: forward ? heading : heading + Math.PI,
	};
}
