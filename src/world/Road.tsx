import { useMemo } from "react";
import { BufferAttribute, BufferGeometry, Color } from "three";
import { ROAD_WIDTH, road } from "./layout";

const STEPS = 420;

/** Bande posée le long du circuit, entre deux distances à l'axe. */
function ribbon(
	from: number,
	to: number,
	height: number,
	color: (step: number) => string | null,
) {
	const positions: number[] = [];
	const colors: number[] = [];
	const edge = (step: number, offset: number) => {
		const u = (step % STEPS) / STEPS;
		const point = road.getPointAt(u);
		const tangent = road.getTangentAt(u);
		return [point.x + tangent.z * offset, height, point.z - tangent.x * offset];
	};
	for (let i = 0; i < STEPS; i++) {
		const name = color(i);
		if (!name) continue;
		const a = edge(i, from);
		const b = edge(i, to);
		const c = edge(i + 1, from);
		const d = edge(i + 1, to);
		positions.push(...a, ...b, ...c, ...b, ...d, ...c);
		const { r, g, b: blue } = new Color(name);
		for (let n = 0; n < 6; n++) colors.push(r, g, blue);
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute(
		"position",
		new BufferAttribute(new Float32Array(positions), 3),
	);
	geometry.setAttribute(
		"color",
		new BufferAttribute(new Float32Array(colors), 3),
	);
	geometry.computeVertexNormals();
	return geometry;
}

export default function Road() {
	const strips = useMemo(() => {
		const half = ROAD_WIDTH / 2;
		const kerb = (step: number) =>
			Math.floor(step / 2) % 2 ? "#f6f3ea" : "#e2493b";
		return [
			ribbon(-half, half, 0.02, () => "#50555f"),
			ribbon(half, half + 0.7, 0.03, kerb),
			ribbon(-half - 0.7, -half, 0.03, kerb),
			ribbon(-0.09, 0.09, 0.03, (step) => (step % 6 < 3 ? "#f3efe2" : null)),
		];
	}, []);

	return strips.map((geometry) => (
		<mesh key={geometry.uuid} geometry={geometry} receiveShadow>
			<meshLambertMaterial vertexColors side={2} />
		</mesh>
	));
}
