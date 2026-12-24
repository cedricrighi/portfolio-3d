import { useMemo } from "react";
import type { CatmullRomCurve3 } from "three";
import { Triangles, type Vec3 } from "./geometry";
import {
	CIRCUIT_WIDTH,
	LANE_WIDTH,
	circuit,
	lane,
	lighthouseLane,
} from "./layout";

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

export default function Roads() {
	const geometry = useMemo(() => {
		const all = new Triangles();
		const half = CIRCUIT_WIDTH / 2;
		const kerb = (step: number) =>
			Math.floor(step / 2) % 2 ? "#f6f3ea" : "#e2493b";
		const steps = 620;
		ribbon(
			all,
			lane,
			240,
			[-LANE_WIDTH / 2, LANE_WIDTH / 2, 0.02],
			() => "#d9c39a",
		);
		ribbon(
			all,
			lighthouseLane,
			60,
			[-LANE_WIDTH / 2, LANE_WIDTH / 2, 0.02],
			() => "#d9c39a",
		);
		ribbon(all, circuit, steps, [half, half + 0.7, 0.035], kerb);
		ribbon(all, circuit, steps, [-half - 0.7, -half, 0.035], kerb);
		ribbon(all, circuit, steps, [-half, half, 0.04], () => "#50555f");
		ribbon(all, circuit, steps, [-0.09, 0.09, 0.055], (step) =>
			step % 6 < 3 ? "#f3efe2" : null,
		);
		// Damier de départ, au milieu de la ligne droite.
		for (let row = 0; row < 2; row++)
			for (let i = 0; i < 9; i++) {
				const x = row * 0.9;
				const z = 91 - half + i;
				all.quad(
					[x, 0.06, z],
					[x, 0.06, z + 1],
					[x + 0.9, 0.06, z + 1],
					[x + 0.9, 0.06, z],
					(i + row) % 2 ? "#f6f3ea" : "#22252b",
				);
			}
		return all.build();
	}, []);

	return (
		<mesh geometry={geometry} receiveShadow>
			<meshLambertMaterial vertexColors side={2} />
		</mesh>
	);
}
