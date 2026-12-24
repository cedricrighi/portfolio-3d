import { useMemo } from "react";
import { BufferAttribute, type CatmullRomCurve3 } from "three";
import { Triangles, type Vec3, asphalt, grain, merge } from "./geometry";
import {
	CIRCUIT_WIDTH,
	LANE_WIDTH,
	circuit,
	lane,
	lighthouseLane,
} from "./layout";
import { ASPHALT, BRICK, GRAVEL, WHITE } from "./palette";

/** Bande posée le long d'une route, entre deux distances à l'axe. */
function ribbon(
	triangles: Triangles,
	path: CatmullRomCurve3,
	steps: number,
	[from, to, height]: Vec3,
	color: (step: number) => string | null,
) {
	const edge = (step: number, offset: number): Vec3 => {
		const u = path.closed ? (step % steps) / steps : step / steps;
		const point = path.getPointAt(u);
		const tangent = path.getTangentAt(u);
		return [point.x + tangent.z * offset, height, point.z - tangent.x * offset];
	};
	for (let i = 0; i < steps; i++) {
		const tint = color(i);
		if (tint)
			triangles.quad(
				edge(i, from),
				edge(i + 1, from),
				edge(i + 1, to),
				edge(i, to),
				tint,
			);
	}
}

/** Bas-côté de gravier, qui se fond dans l'herbe. */
function verge(
	path: CatmullRomCurve3,
	steps: number,
	from: number,
	to: number,
) {
	const strip = new Triangles();
	for (const side of [-1, 1])
		ribbon(strip, path, steps, [side * from, side * to, 0.012], () => GRAVEL);
	const geometry = strip.build();
	// Quatrième composante : la transparence, nulle au bord extérieur.
	const { color } = geometry.attributes;
	const faded = new Float32Array(color.count * 4);
	const outer = [0, 0, 1, 0, 1, 1];
	for (let i = 0; i < color.count; i++)
		faded.set(
			[color.getX(i), color.getY(i), color.getZ(i), outer[i % 6] ? 0 : 0.9],
			i * 4,
		);
	geometry.setAttribute("color", new BufferAttribute(faded, 4));
	return geometry;
}

const STEPS = 620;

/** Vibreurs dans les virages seulement, comme sur un vrai circuit. */
const bends = Array.from({ length: STEPS }, (_, step) => {
	const at = (offset: number) =>
		circuit.getTangentAt(((((step + offset) / STEPS) % 1) + 1) % 1);
	return at(-5).angleTo(at(5)) > 0.13;
});

export default function Roads() {
	const { road, verges } = useMemo(() => {
		const all = new Triangles();
		const half = CIRCUIT_WIDTH / 2;
		const kerb = (step: number) =>
			bends[step] ? (Math.floor(step / 2) % 2 ? WHITE : BRICK) : null;
		for (const [path, steps] of [
			[lane, 240],
			[lighthouseLane, 60],
		] as const)
			ribbon(
				all,
				path,
				steps,
				[-LANE_WIDTH / 2, LANE_WIDTH / 2, 0.02],
				() => GRAVEL,
			);
		ribbon(all, circuit, STEPS, [half, half + 0.6, 0.035], kerb);
		ribbon(all, circuit, STEPS, [-half - 0.6, -half, 0.035], kerb);
		ribbon(all, circuit, STEPS, [-half, half, 0.04], () => ASPHALT);
		for (const side of [-1, 1])
			ribbon(
				all,
				circuit,
				STEPS,
				[side * (half - 0.32), side * (half - 0.2), 0.055],
				() => WHITE,
			);
		// Ligne de départ, au milieu de la ligne droite, et cases de la grille.
		all.quad(
			[0, 0.06, 91 - half + 0.4],
			[0, 0.06, 91 + half - 0.4],
			[0.5, 0.06, 91 + half - 0.4],
			[0.5, 0.06, 91 - half + 0.4],
			WHITE,
		);
		for (let slot = 0; slot < 6; slot++) {
			const x = -5 - slot * 5;
			const z = 91 + (slot % 2 ? 2 : -2);
			all.quad(
				[x, 0.06, z - 1.1],
				[x, 0.06, z + 1.1],
				[x + 0.16, 0.06, z + 1.1],
				[x + 0.16, 0.06, z - 1.1],
				WHITE,
			);
		}
		return {
			road: all.build(),
			verges: merge([
				verge(circuit, 310, half - 0.05, half + 2.4),
				verge(lane, 160, LANE_WIDTH / 2 - 0.05, LANE_WIDTH / 2 + 1.6),
				verge(lighthouseLane, 40, LANE_WIDTH / 2 - 0.05, LANE_WIDTH / 2 + 1.6),
			]),
		};
	}, []);

	return (
		<>
			<mesh geometry={verges} receiveShadow>
				<meshLambertMaterial
					vertexColors
					map={grain}
					transparent
					depthWrite={false}
					side={2}
				/>
			</mesh>
			<mesh geometry={road} receiveShadow>
				<meshLambertMaterial vertexColors map={asphalt} side={2} />
			</mesh>
		</>
	);
}
