import { type RefObject, useMemo } from "react";
import {
	BufferAttribute,
	BufferGeometry,
	ExtrudeGeometry,
	type Group,
	Path,
	Shape,
} from "three";

// Citadine low poly dessinée pour le projet, sans logo. L'avant est vers +Z.
export const WHEELS = { front: 1.25, rear: -1.22, side: 0.76, radius: 0.32 };
const HALF_WIDTH = 0.84;

type Point = [number, number, number];

/** Bloc à huit coins : quatre en bas puis quatre en haut, dans le même ordre. */
function block(corners: Point[]) {
	const faces = [
		[0, 1, 5, 4],
		[1, 2, 6, 5],
		[2, 3, 7, 6],
		[3, 0, 4, 7],
		[4, 5, 6, 7],
		[3, 2, 1, 0],
	];
	const positions = faces.flatMap(([a, b, c, d]) =>
		[a, b, c, a, c, d].flatMap((i) => corners[i]),
	);
	const geometry = new BufferGeometry();
	geometry.setAttribute(
		"position",
		new BufferAttribute(new Float32Array(positions), 3),
	);
	geometry.computeVertexNormals();
	return geometry;
}

/** Bloc symétrique défini par ses deux longueurs et largeurs (bas, haut). */
const cabin = (
	[rearLow, frontLow, widthLow, yLow]: number[],
	[rearHigh, frontHigh, widthHigh, yHigh]: number[],
) =>
	block([
		[-widthLow, yLow, frontLow],
		[widthLow, yLow, frontLow],
		[widthLow, yLow, rearLow],
		[-widthLow, yLow, rearLow],
		[-widthHigh, yHigh, frontHigh],
		[widthHigh, yHigh, frontHigh],
		[widthHigh, yHigh, rearHigh],
		[-widthHigh, yHigh, rearHigh],
	]);

function bodyGeometry() {
	const { front, rear, radius } = WHEELS;
	const arch = radius + 0.07;
	const shape = new Shape();
	shape.moveTo(-1.9, 0.27);
	shape.lineTo(rear - arch, 0.22);
	shape.absarc(rear, radius, arch, Math.PI + 0.25, -0.25, true);
	shape.lineTo(front - arch, 0.2);
	shape.absarc(front, radius, arch, Math.PI + 0.25, -0.25, true);
	shape.lineTo(1.86, 0.2);
	shape.lineTo(1.98, 0.36);
	shape.lineTo(1.96, 0.58);
	shape.lineTo(1.82, 0.76);
	shape.lineTo(1.5, 0.87);
	shape.lineTo(0.95, 0.96);
	shape.lineTo(-1.62, 1.0);
	shape.lineTo(-1.8, 0.92);
	shape.lineTo(-1.9, 0.66);
	shape.lineTo(-1.96, 0.6);
	shape.lineTo(-1.96, 0.38);
	shape.closePath();
	const geometry = new ExtrudeGeometry(shape, {
		depth: HALF_WIDTH * 2 - 0.1,
		bevelEnabled: true,
		bevelSize: 0.04,
		bevelThickness: 0.05,
		bevelSegments: 1,
		curveSegments: 7,
	});
	geometry.translate(0, 0, -(HALF_WIDTH - 0.05));
	// Vue de dessus et de face, une voiture n'est pas un pavé : on resserre
	// le nez, l'arrière et le haut des flancs.
	const points = geometry.getAttribute("position");
	for (let i = 0; i < points.count; i++) {
		const along = Math.abs(points.getX(i));
		const height = points.getY(i);
		const ends = 1 - 0.13 * Math.max(0, (along - 1.5) / 0.48) ** 1.5;
		const top = 1 - 0.1 * Math.max(0, (height - 0.62) / 0.38);
		points.setZ(i, points.getZ(i) * ends * top);
	}
	geometry.computeVertexNormals();
	geometry.rotateY(-Math.PI / 2);
	return geometry;
}

function rimGeometry() {
	const shape = new Shape();
	shape.absarc(0, 0, 0.21, 0, Math.PI * 2);
	for (let i = 0; i < 5; i++) {
		const a = (i / 5) * Math.PI * 2;
		const hole = new Path();
		hole.moveTo(Math.cos(a) * 0.07, Math.sin(a) * 0.07);
		hole.lineTo(Math.cos(a - 0.42) * 0.17, Math.sin(a - 0.42) * 0.17);
		hole.lineTo(Math.cos(a + 0.42) * 0.17, Math.sin(a + 0.42) * 0.17);
		hole.closePath();
		shape.holes.push(hole);
	}
	const geometry = new ExtrudeGeometry(shape, {
		depth: 0.03,
		bevelEnabled: false,
		curveSegments: 10,
	});
	geometry.rotateY(Math.PI / 2);
	return geometry;
}

export interface CarParts {
	body: RefObject<Group | null>;
	frontWheels: RefObject<(Group | null)[]>;
	spinners: RefObject<(Group | null)[]>;
	brakeLights: RefObject<Group | null>;
}

export default function PoloModel({
	parts,
	color = "#1f5fb8",
}: { parts: CarParts; color?: string }) {
	const shapes = useMemo(
		() => ({
			body: bodyGeometry(),
			glass: cabin([-1.68, 0.98, 0.735, 0.94], [-1.38, 0.12, 0.575, 1.42]),
			roof: cabin([-1.46, 0.2, 0.605, 1.39], [-1.3, 0.02, 0.52, 1.48]),
			pillar: (side: number) =>
				block([
					[side * 0.7, 0.93, -1.2],
					[side * 0.79, 0.93, -1.2],
					[side * 0.79, 0.93, -1.78],
					[side * 0.7, 0.93, -1.78],
					[side * 0.55, 1.42, -1.14],
					[side * 0.63, 1.42, -1.14],
					[side * 0.63, 1.42, -1.47],
					[side * 0.55, 1.42, -1.47],
				]),
			middle: (side: number) =>
				block([
					[side * 0.7, 0.93, -0.28],
					[side * 0.775, 0.93, -0.28],
					[side * 0.775, 0.93, -0.38],
					[side * 0.7, 0.93, -0.38],
					[side * 0.55, 1.42, -0.32],
					[side * 0.615, 1.42, -0.32],
					[side * 0.615, 1.42, -0.42],
					[side * 0.55, 1.42, -0.42],
				]),
			rim: rimGeometry(),
		}),
		[],
	);

	const paint = (
		<meshStandardMaterial
			color={color}
			roughness={0.35}
			metalness={0.15}
			flatShading
			side={2}
		/>
	);
	const dark = <meshLambertMaterial color="#1b1f27" />;

	return (
		<group>
			<group ref={parts.body}>
				<mesh geometry={shapes.body} castShadow>
					{paint}
				</mesh>
				<mesh geometry={shapes.glass} castShadow>
					<meshStandardMaterial
						color="#1d2a38"
						roughness={0.15}
						metalness={0.3}
						flatShading
					/>
				</mesh>
				<mesh geometry={shapes.roof} castShadow>
					{paint}
				</mesh>
				{[-1, 1].map((side) => (
					<group key={side}>
						<mesh geometry={shapes.pillar(side)}>{paint}</mesh>
						<mesh geometry={shapes.middle(side)}>{dark}</mesh>
						<mesh position={[side * 0.92, 1.0, 0.62]} castShadow>
							<boxGeometry args={[0.18, 0.13, 0.1]} />
							{paint}
						</mesh>
						<mesh
							position={[side * 0.52, 0.67, 1.915]}
							rotation={[-0.66, 0, 0]}
						>
							<boxGeometry args={[0.32, 0.15, 0.06]} />
							<meshBasicMaterial color="#fff8e4" />
						</mesh>
						<mesh position={[side * 0.845, 0.7, -0.3]}>
							<boxGeometry args={[0.02, 0.035, 0.18]} />
							{dark}
						</mesh>
					</group>
				))}
				<mesh position={[0, 0.67, 1.91]} rotation={[-0.66, 0, 0]}>
					<boxGeometry args={[0.7, 0.07, 0.06]} />
					{dark}
				</mesh>
				<mesh position={[0, 0.43, 2.0]}>
					<boxGeometry args={[1.0, 0.13, 0.07]} />
					{dark}
				</mesh>
				<mesh position={[0, 0.34, -1.95]}>
					<boxGeometry args={[1.2, 0.12, 0.08]} />
					{dark}
				</mesh>
				<mesh position={[0, 0.51, -2.0]}>
					<boxGeometry args={[0.46, 0.11, 0.03]} />
					<meshLambertMaterial color="#f4f4f0" />
				</mesh>
				<mesh position={[0, 1.47, -1.5]} rotation={[-0.12, 0, 0]} castShadow>
					<boxGeometry args={[1.12, 0.05, 0.26]} />
					{paint}
				</mesh>
				<group ref={parts.brakeLights}>
					{[-1, 1].map((side) => (
						<mesh
							key={side}
							position={[side * 0.56, 0.79, -1.88]}
							rotation={[0.37, 0, 0]}
						>
							<boxGeometry args={[0.3, 0.19, 0.07]} />
							<meshBasicMaterial color="#8f1518" />
						</mesh>
					))}
				</group>
			</group>
			{[
				[-1, WHEELS.front],
				[1, WHEELS.front],
				[-1, WHEELS.rear],
				[1, WHEELS.rear],
			].map(([side, z], index) => (
				<group
					key={`${side}${z}`}
					position={[side * WHEELS.side, WHEELS.radius, z]}
					ref={(node) => {
						if (index < 2) parts.frontWheels.current[index] = node;
					}}
				>
					<group
						ref={(node) => {
							parts.spinners.current[index] = node;
						}}
					>
						<mesh rotation={[0, 0, Math.PI / 2]} castShadow>
							<cylinderGeometry
								args={[WHEELS.radius, WHEELS.radius, 0.22, 18]}
							/>
							<meshLambertMaterial color="#17191d" flatShading />
						</mesh>
						<mesh
							geometry={shapes.rim}
							position={[side > 0 ? 0.1 : -0.13, 0, 0]}
						>
							<meshStandardMaterial
								color="#d9dee5"
								roughness={0.4}
								metalness={0.2}
							/>
						</mesh>
					</group>
				</group>
			))}
		</group>
	);
}
