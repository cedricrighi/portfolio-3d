import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useLayoutEffect, useMemo, useRef } from "react";
import {
	BufferAttribute,
	BufferGeometry,
	Color,
	type InstancedMesh,
	Object3D,
} from "three";
import { type Vec3, drawTexture } from "./geometry";
import { VILLAGE } from "./layout";
import { WHITE } from "./palette";

// Décalage au centre du village, largeur, profondeur, hauteur, orientation.
const HOUSES = [
	[-13, -7, 7, 6, 4.6, 0.1],
	[-3, -10, 6, 6, 5.8, -0.1],
	[7, -9, 7.5, 6, 4.4, 0.15],
	[15, -3, 6, 6.5, 5.2, 0.3],
	[-15, 4, 6, 7, 5.4, -0.15],
	[-6, 9, 7, 6, 4.4, 0.05],
	[4, 10, 6, 6, 5.4, -0.2],
];
const WALLS = ["#ddd0b6", WHITE, "#cdb995", "#d8c3a2"];
const TILES = ["#a5674c", "#b0745a", "#97604a"];

const tiles = drawTexture(256, 256, (c) => {
	for (let row = 0; row < 10; row++)
		for (let column = 0; column < 20; column++) {
			const shade = 205 + ((row * 13 + column * 29) % 7) * 7;
			c.fillStyle = `rgb(${shade} ${shade} ${shade})`;
			c.fillRect(column * 13, row * 26, 13, 26);
			c.fillStyle = "rgb(0 0 0 / 28%)";
			c.fillRect(column * 13, row * 26, 3, 26);
			c.fillRect(column * 13, row * 26 + 22, 13, 4);
		}
});

/** Toit à deux pentes, dans un cube d'un mètre. */
function gable() {
	const [w, d] = [0.5, 0.5];
	const slopes: Vec3[] = [];
	const uv: number[] = [];
	for (const side of [1, -1]) {
		const [eave1, eave2, ridge1, ridge2]: Vec3[] = [
			[-w * side, 0, d * side],
			[w * side, 0, d * side],
			[-w * side, 1, 0],
			[w * side, 1, 0],
		];
		slopes.push(eave1, eave2, ridge2, eave1, ridge2, ridge1);
		uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
	}
	const geometry = new BufferGeometry();
	geometry.setAttribute(
		"position",
		new BufferAttribute(new Float32Array(slopes.flat()), 3),
	);
	geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
	geometry.computeVertexNormals();
	return geometry;
}

/** Pignon : le triangle de mur sous le toit, des deux côtés. */
function pediment() {
	const geometry = new BufferGeometry();
	const [w, d] = [0.5, 0.5];
	geometry.setAttribute(
		"position",
		new BufferAttribute(
			new Float32Array(
				[
					[w, 0, d],
					[w, 0, -d],
					[w, 1, 0],
					[-w, 0, -d],
					[-w, 0, d],
					[-w, 1, 0],
				].flat(),
			),
			3,
		),
	);
	geometry.computeVertexNormals();
	return geometry;
}

const ROOF_RISE = 1.5;
/** Une porte et deux fenêtres par façade, avec un volet de chaque côté des fenêtres. */
const OPENINGS = 6;
const SHUTTERS = 8;

export default function Village() {
	const walls = useRef<InstancedMesh>(null);
	const gables = useRef<InstancedMesh>(null);
	const roofs = useRef<InstancedMesh>(null);
	const openings = useRef<InstancedMesh>(null);
	const shutters = useRef<InstancedMesh>(null);
	const chimneys = useRef<InstancedMesh>(null);
	const shapes = useMemo(() => ({ gable: gable(), pediment: pediment() }), []);

	useLayoutEffect(() => {
		const house = new Object3D();
		const part = new Object3D();
		house.add(part);
		HOUSES.forEach(([x, z, width, depth, height, turn], i) => {
			house.position.set(VILLAGE.x + x, 0, VILLAGE.z + z);
			house.rotation.y = turn;
			const set = (
				mesh: InstancedMesh | null,
				index: number,
				position: Vec3,
				scale: Vec3,
			) => {
				part.position.set(...position);
				part.scale.set(...scale);
				house.updateMatrixWorld(true);
				mesh?.setMatrixAt(index, part.matrixWorld);
			};
			const wall = new Color(WALLS[i % WALLS.length]);
			set(walls.current, i, [0, height / 2, 0], [width, height, depth]);
			walls.current?.setColorAt(i, wall);
			set(gables.current, i, [0, height, 0], [width, ROOF_RISE, depth]);
			gables.current?.setColorAt(i, wall);
			set(
				roofs.current,
				i,
				[0, height - 0.12, 0],
				[width + 0.6, ROOF_RISE + 0.2, depth + 0.7],
			);
			roofs.current?.setColorAt(i, new Color(TILES[i % TILES.length]));
			set(
				chimneys.current,
				i,
				[width * 0.28, height + 1.3, -depth * 0.16],
				[0.6, 1.5, 0.6],
			);
			for (const [face, side] of [1, -1].entries()) {
				const front = side * (depth / 2 + 0.01);
				set(
					openings.current,
					i * OPENINGS + face * 3,
					[0, 1.1, front],
					[1.05, 2.2, 0.08],
				);
				for (const [k, hand] of [-1, 1].entries()) {
					const at = hand * width * 0.31;
					set(
						openings.current,
						i * OPENINGS + face * 3 + k + 1,
						[at, height * 0.5, front],
						[0.8, 1.25, 0.08],
					);
					for (const [n, flap] of [-1, 1].entries())
						set(
							shutters.current,
							i * SHUTTERS + face * 4 + k * 2 + n,
							[at + flap * 0.61, height * 0.5, front],
							[0.38, 1.32, 0.14],
						);
				}
			}
		});
		for (const { current: mesh } of [
			walls,
			gables,
			roofs,
			openings,
			shutters,
			chimneys,
		]) {
			if (!mesh) continue;
			mesh.instanceMatrix.needsUpdate = true;
			mesh.computeBoundingSphere();
		}
	}, []);

	return (
		<>
			<instancedMesh
				ref={walls}
				args={[undefined, undefined, HOUSES.length]}
				castShadow
				receiveShadow
			>
				<boxGeometry />
				<meshLambertMaterial />
			</instancedMesh>
			<instancedMesh
				ref={gables}
				args={[shapes.pediment, undefined, HOUSES.length]}
			>
				<meshLambertMaterial />
			</instancedMesh>
			<instancedMesh
				ref={roofs}
				args={[shapes.gable, undefined, HOUSES.length]}
				castShadow
			>
				<meshLambertMaterial map={tiles} side={2} />
			</instancedMesh>
			<instancedMesh
				ref={openings}
				args={[undefined, undefined, HOUSES.length * OPENINGS]}
			>
				<boxGeometry />
				<meshLambertMaterial color="#3a4245" />
			</instancedMesh>
			<instancedMesh
				ref={shutters}
				args={[undefined, undefined, HOUSES.length * SHUTTERS]}
			>
				<boxGeometry />
				<meshLambertMaterial color="#74877f" />
			</instancedMesh>
			<instancedMesh
				ref={chimneys}
				args={[undefined, undefined, HOUSES.length]}
				castShadow
			>
				<boxGeometry />
				<meshLambertMaterial color="#cdbfa4" />
			</instancedMesh>
			<RigidBody type="fixed" colliders={false}>
				{HOUSES.map(([x, z, width, depth, , turn]) => (
					<CuboidCollider
						key={`${x}${z}`}
						args={[width / 2, 2, depth / 2]}
						position={[VILLAGE.x + x, 2, VILLAGE.z + z]}
						rotation={[0, turn, 0]}
					/>
				))}
			</RigidBody>
		</>
	);
}
