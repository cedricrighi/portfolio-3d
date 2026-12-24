import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry, Color } from "three";
import { Triangles, type Vec3, cobbles, grain } from "./geometry";
import { PADDOCK, ROADS, type Road, type Surface } from "./layout";
import { clamp, noise } from "./noise";
import { BRICK, WHITE } from "./palette";
import { type Fineness, tarmacMaterial } from "./surfaces";
import {
	SAMPLES,
	SHOULDER,
	type Sample,
	nextSample,
	terrainAt,
} from "./terrain";

const PAVING: Record<Surface, string> = {
	asphalt: "#66696d",
	cobble: "#a3937c",
	dirt: "#bda67d",
	grass: "#8d925c",
	sand: "#ddcba6",
};
const RUBBER = new Color("#2b2c2e");
const GRAVEL = "#b3a078";

/** Un point de la chaussée, à une distance donnée de l'axe. */
const across = (
	{ x, y, z, dx, dz, bank, road }: Sample,
	offset: number,
	above = 0,
): Vec3 => [
	x + dz * offset,
	y + bank * offset + road.lift + above,
	z - dx * offset,
];

const all = [...SAMPLES.values()].flat();

/** Vrai si une autre route passe ici, à la même altitude. */
function meets(sample: Sample, offset: number, margin = 0.4) {
	const [x, y, z] = across(sample, offset);
	return all.some(
		(other) =>
			other.road !== sample.road &&
			Math.abs(other.y - y) < 2.5 &&
			Math.hypot(other.x - x, other.z - z) < other.road.width / 2 + margin,
	);
}

/** Parcourt une route, tronçon par tronçon. */
function along(
	road: Road,
	step: number,
	visit: (from: Sample, to: Sample) => void,
) {
	const samples = SAMPLES.get(road.id) as Sample[];
	const last = road.curve.closed ? samples.length : samples.length - 1;
	for (let i = 0; i < last; i += step)
		visit(
			samples[i],
			i + step >= samples.length
				? road.curve.closed
					? samples[0]
					: samples[samples.length - 1]
				: samples[i + step],
		);
}

const inPaddock = (x: number, z: number) =>
	Math.abs(x - PADDOCK.x) < PADDOCK.width / 2 &&
	Math.abs(z - PADDOCK.z - 3) < PADDOCK.depth / 2 + 7;

/**
 * Hauteur à ne pas dépasser : sous la grande route d'un carrefour, ou sous le
 * bitume du paddock. Le bord de l'autre surface fait alors une coupe nette.
 */
function coverAt({ joins }: Sample, x: number, z: number) {
	if (inPaddock(x, z)) return -0.03;
	if (!joins) return Number.POSITIVE_INFINITY;
	const near = joins.reduce((a, b) =>
		Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a,
	);
	const offset = (x - near.x) * near.dz - (z - near.z) * near.dx;
	if (
		Math.abs(offset) > near.road.width / 2 ||
		Math.hypot(x - near.x, z - near.z) > near.road.width / 2 + 0.5
	)
		return Number.POSITIVE_INFINITY;
	return near.y + near.bank * offset + near.road.lift - 0.06;
}

/** Chaussées, avec des couleurs qui varient et la gomme laissée par les pneus. */
function pavement(cobble: boolean) {
	const positions: number[] = [];
	const colors: number[] = [];
	const index: number[] = [];
	const LANES = [-1, -0.62, -0.3, 0, 0.3, 0.62, 1];
	const base = new Color();
	for (const road of ROADS) {
		if ((road.surface === "cobble") !== cobble) continue;
		const samples = SAMPLES.get(road.id) as Sample[];
		const start = positions.length / 3;
		const half = road.width / 2;
		const soft = road.surface === "dirt";
		for (const sample of samples)
			for (const lane of LANES) {
				const [x, top, z] = across(sample, lane * half);
				const y = Math.min(top, coverAt(sample, x, z));
				positions.push(x, y, z);
				base.set(PAVING[road.surface]);
				// Plaques de bitume plus claires ou plus sombres, par longues zones.
				const patch =
					noise(sample.at * 0.06, lane * 0.8 + 5) * 0.6 +
					noise(x * 0.4, z * 0.4) * 0.4;
				base.multiplyScalar(0.84 + patch * 0.32);
				const track = Math.abs(Math.abs(lane) - 0.46) < 0.2;
				if (soft) base.multiplyScalar(track ? 0.88 : 1.05);
				else if (road.surface === "asphalt")
					base.lerp(
						RUBBER,
						(track ? 0.16 : 0) + clamp(Math.abs(sample.bend) * 5, 0, 0.16),
					);
				colors.push(base.r, base.g, base.b);
			}
		const count = LANES.length;
		const rows = road.curve.closed ? samples.length : samples.length - 1;
		for (let i = 0; i < rows; i++)
			for (let k = 0; k < count - 1; k++) {
				const a = start + i * count + k;
				const b = start + ((i + 1) % samples.length) * count + k;
				index.push(a, a + 1, b, b, a + 1, b + 1);
			}
	}
	const geometry = new BufferGeometry();
	const uv = new Float32Array((positions.length / 3) * 2);
	for (let i = 0; i < uv.length / 2; i++) {
		uv[i * 2] = positions[i * 3] / 9;
		uv[i * 2 + 1] = positions[i * 3 + 2] / 9;
	}
	geometry.setAttribute(
		"position",
		new BufferAttribute(new Float32Array(positions), 3),
	);
	geometry.setAttribute(
		"color",
		new BufferAttribute(new Float32Array(colors), 3),
	);
	geometry.setAttribute("uv", new BufferAttribute(uv, 2));
	geometry.setIndex(index);
	geometry.computeVertexNormals();
	return geometry;
}

/** Talus : relie le bord de la chaussée au terrain, sans vide dessous. */
function banks() {
	const strip = new Triangles();
	for (const road of ROADS) {
		const half = road.width / 2;
		along(road, 2, (from, to) => {
			if (from.tunnel || from.bridge || to.bridge) return;
			if (inPaddock(to.x, to.z) || inPaddock(from.x, from.z)) return;
			for (const side of [-1, 1]) {
				const foot = (sample: Sample): Vec3 => {
					const [x, y, z] = across(sample, side * (half + SHOULDER));
					const ground = terrainAt(x, z);
					return [x, Number.isNaN(ground) ? y - 0.4 : ground - 0.02, z];
				};
				const [a, b] = [
					across(from, side * half, -0.012),
					across(to, side * half, -0.012),
				];
				if (side > 0) strip.quad(a, foot(from), foot(to), b, GRAVEL);
				else strip.quad(a, b, foot(to), foot(from), GRAVEL);
			}
		});
	}
	return strip.build();
}

const BEND = 0.022;

/** Lignes, vibreurs, grille de départ et passages pour piétons. */
function markings() {
	const paint = new Triangles();
	const kerbs = new Triangles();
	const stripe = (
		from: Sample,
		to: Sample,
		left: number,
		right: number,
		above: number,
		color: string,
		into = paint,
	) =>
		into.quad(
			across(from, right, above),
			across(to, right, above),
			across(to, left, above),
			across(from, left, above),
			color,
		);

	for (const road of ROADS) {
		if (road.surface !== "asphalt") continue;
		const half = road.width / 2;
		along(road, 1, (from, to) => {
			for (const side of [-1, 1]) {
				if (meets(from, side * half) || meets(to, side * half)) continue;
				const inner = side * (half - 0.36);
				const outer = side * (half - 0.22);
				stripe(
					from,
					to,
					Math.max(inner, outer),
					Math.min(inner, outer),
					0.012,
					WHITE,
				);
			}
			if (road.id === "circuit" || Math.floor(from.at / 3) % 3) return;
			if (!meets(from, 0, 1)) stripe(from, to, 0.06, -0.06, 0.012, WHITE);
		});
		if (road.id !== "circuit") continue;
		along(road, 2, (from, to) => {
			const bend = Math.max(
				Math.abs(from.bend),
				Math.abs(nextSample(from, 7).bend),
				Math.abs(nextSample(from, -7).bend),
			);
			if (bend < BEND || from.bridge || to.bridge) return;
			const color = Math.floor(from.at / 2) % 2 ? WHITE : BRICK;
			for (const side of [-1, 1]) {
				if (meets(from, side * half, 1.2) || meets(to, side * half, 1.2))
					continue;
				const [near, far] = [side * (half - 0.05), side * (half + 0.72)];
				const [left, right] = side > 0 ? [far, near] : [near, far];
				// Le vibreur suit la pente du talus.
				const at = (sample: Sample, offset: number): Vec3 => {
					const [x, y, z] = across(sample, offset, 0.03);
					const foot = across(sample, side * (half + SHOULDER));
					const drop = foot[1] - terrainAt(foot[0], foot[2]);
					const share = clamp((Math.abs(offset) - half) / SHOULDER);
					return [x, y - Math.max(0, drop || 0) * share, z];
				};
				kerbs.quad(
					at(from, right),
					at(to, right),
					at(to, left),
					at(from, left),
					color,
				);
			}
		});
	}

	// Ligne de départ sur la ligne droite, et cases de la grille derrière.
	const samples = SAMPLES.get("circuit") as Sample[];
	const start = samples.reduce((a, b) =>
		Math.hypot(b.x - 0.9, b.z - 91) < Math.hypot(a.x - 0.9, a.z - 91) ? b : a,
	);
	const next = nextSample(start);
	for (let i = 0; i < 9; i++)
		for (let row = 0; row < 2; row++) {
			const lane = -4.5 + i;
			const at = (offset: number, share: number): Vec3 => {
				const a = across(start, offset, 0.016);
				const b = across(next, offset, 0.016);
				return a.map((value, k) => value + (b[k] - value) * share) as Vec3;
			};
			paint.quad(
				at(lane, row * 0.5),
				at(lane, row * 0.5 + 0.5),
				at(lane + 1, row * 0.5 + 0.5),
				at(lane + 1, row * 0.5),
				(i + row) % 2 ? WHITE : "#25282b",
			);
		}
	for (let slot = 1; slot < 8; slot++) {
		const sample = nextSample(start, -slot * 5);
		const lane = slot % 2 ? 2 : -2;
		const [a, b] = [
			across(sample, lane - 1.1, 0.014),
			across(sample, lane + 1.1, 0.014),
		];
		const back: Vec3 = [-sample.dx * 0.16, 0, -sample.dz * 0.16];
		const shift = (p: Vec3): Vec3 => [p[0] + back[0], p[1], p[2] + back[2]];
		paint.quad(a, b, shift(b), shift(a), WHITE);
	}
	return { paint: paint.build(), kerbs: kerbs.build() };
}

/** Traces de freinage, avant les virages serrés du circuit. */
function skids() {
	const strip = new Triangles();
	const samples = SAMPLES.get("circuit") as Sample[];
	const alphas: number[] = [];
	let wait = 0;
	samples.forEach((sample, i) => {
		wait -= 1;
		const ahead = Math.abs(nextSample(sample, 16).bend);
		if (wait > 0 || ahead < 0.03 || Math.abs(sample.bend) > 0.02) return;
		wait = 46;
		const lane =
			Math.sign(nextSample(sample, 16).bend) * -1.1 + (noise(i, 3) - 0.5) * 2;
		for (const wheel of [-0.72, 0.72])
			for (let k = 0; k < 14; k++) {
				const [from, to] = [nextSample(sample, k), nextSample(sample, k + 1)];
				const offset = lane + wheel + Math.sin(k * 0.3) * 0.08;
				strip.quad(
					across(from, offset - 0.09, 0.009),
					across(to, offset - 0.09, 0.009),
					across(to, offset + 0.09, 0.009),
					across(from, offset + 0.09, 0.009),
					"#17181a",
				);
				const alpha = Math.sin((Math.PI * (k + 0.5)) / 14) * 0.5;
				for (let v = 0; v < 6; v++) alphas.push(alpha);
			}
	});
	const geometry = strip.build();
	const { color } = geometry.attributes;
	const faded = new Float32Array(color.count * 4);
	for (let i = 0; i < color.count; i++)
		faded.set([color.getX(i), color.getY(i), color.getZ(i), alphas[i]], i * 4);
	geometry.setAttribute("color", new BufferAttribute(faded, 4));
	return geometry;
}

interface Barrier {
	x: number;
	y: number;
	z: number;
	turn: number;
	tilt: number;
	length: number;
}

const RAIL_STEP = 3;

/** Glissières là où le terrain tombe au bord de la route. */
function guardRails() {
	const metal = new Triangles();
	const barriers: Barrier[] = [];
	for (const road of ROADS) {
		if (road.id !== "circuit" && road.id !== "pass") continue;
		const half = road.width / 2 + (road.id === "pass" ? 0.45 : 1.15);
		for (const side of [-1, 1]) {
			const drops = (sample: Sample) => {
				if (sample.bridge || sample.tunnel) return false;
				if (meets(sample, side * (half - 0.4), 1.6)) return false;
				const [x, y, z] = across(sample, side * (half + 4.5));
				const ground = terrainAt(x, z);
				return (
					!Number.isNaN(ground) && ground < y - (road.id === "pass" ? 1 : 1.9)
				);
			};
			const samples = SAMPLES.get(road.id) as Sample[];
			const wanted = samples.map(drops);
			const near = (i: number) => {
				// On prolonge un peu chaque glissière et on bouche les petits trous.
				for (let k = -5; k <= 5; k++)
					if (wanted[(i + k + samples.length) % samples.length]) return true;
				return false;
			};
			along(road, RAIL_STEP, (from, to) => {
				if (!near(from.index) || from.bridge || to.bridge) return;
				if (
					meets(from, side * (half - 0.4), 1.4) ||
					meets(to, side * (half - 0.4), 1.4)
				)
					return;
				const at = (sample: Sample, above: number, out = 0) =>
					across(sample, side * (half + out), above);
				for (const [low, high, out] of [
					[0.42, 0.55, 0.05],
					[0.55, 0.62, -0.02],
					[0.62, 0.75, 0.05],
				])
					metal.quad(
						at(from, low, out),
						at(to, low, out),
						at(to, high, out === 0.05 && low < 0.5 ? -0.02 : out),
						at(from, high, out === 0.05 && low < 0.5 ? -0.02 : out),
						"#a7adb0",
					);
				const post = at(from, 0, 0.1);
				const [px, pz] = [from.dx * 0.06, from.dz * 0.06];
				metal.quad(
					[post[0] - px, post[1] - 0.6, post[2] - pz],
					[post[0] + px, post[1] - 0.6, post[2] + pz],
					[post[0] + px, post[1] + 0.72, post[2] + pz],
					[post[0] - px, post[1] + 0.72, post[2] - pz],
					"#6f7679",
				);
				const [a, b] = [at(from, 0), at(to, 0)];
				const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
				barriers.push({
					x: (a[0] + b[0]) / 2,
					y: (a[1] + b[1]) / 2,
					z: (a[2] + b[2]) / 2,
					turn: Math.atan2(b[0] - a[0], b[2] - a[2]),
					tilt: -Math.atan2(b[1] - a[1], length),
					length,
				});
			});
		}
	}
	return { metal: metal.build(), barriers };
}

export default function Roads({ fineness }: { fineness: Fineness }) {
	const tarmac = useMemo(() => tarmacMaterial(fineness), [fineness]);
	useEffect(() => () => tarmac.dispose(), [tarmac]);
	const shapes = useMemo(
		() => ({
			pavement: pavement(false),
			cobble: pavement(true),
			banks: banks(),
			skids: skids(),
			...markings(),
			...guardRails(),
		}),
		[],
	);

	return (
		<>
			<mesh geometry={shapes.banks} receiveShadow>
				<meshLambertMaterial vertexColors map={grain} side={2} />
			</mesh>
			<mesh geometry={shapes.pavement} material={tarmac} receiveShadow />
			<mesh geometry={shapes.cobble} receiveShadow>
				<meshLambertMaterial vertexColors map={cobbles} side={2} />
			</mesh>
			<mesh geometry={shapes.skids} renderOrder={1}>
				<meshBasicMaterial
					vertexColors
					transparent
					depthWrite={false}
					side={2}
					polygonOffset
					polygonOffsetFactor={-1}
				/>
			</mesh>
			<mesh geometry={shapes.paint} receiveShadow>
				<meshLambertMaterial
					vertexColors
					side={2}
					polygonOffset
					polygonOffsetFactor={-1}
				/>
			</mesh>
			<mesh geometry={shapes.kerbs} receiveShadow>
				<meshLambertMaterial vertexColors side={2} />
			</mesh>
			<mesh geometry={shapes.metal} castShadow receiveShadow>
				<meshLambertMaterial vertexColors side={2} />
			</mesh>
			<RigidBody type="fixed" colliders={false}>
				{shapes.barriers.map(({ x, y, z, turn, tilt, length }) => (
					<CuboidCollider
						key={`${x}${z}`}
						args={[0.1, 0.9, length / 2 + 0.1]}
						position={[x, y + 0.6, z]}
						rotation={[tilt, turn, 0]}
						friction={0.05}
					/>
				))}
			</RigidBody>
		</>
	);
}
