import { useFrame } from "@react-three/fiber";
import {
	CuboidCollider,
	CylinderCollider,
	RigidBody,
} from "@react-three/rapier";
import { useMemo, useRef } from "react";
import type { Mesh } from "three";
import CarModel from "../car/CarModel";
import {
	CARS,
	type CarId,
	type Garage as GarageState,
	halfLength,
} from "../car/cars";
import { useReflections } from "../car/reflections";
import { ParkingSpot, Tarmac } from "./Paddock";
import Village from "./Village";
import {
	Triangles,
	type Vec3,
	drawTexture,
	grain,
	signTexture,
} from "./geometry";
import {
	GARAGE,
	GARAGE_SPOT,
	HANDBALL,
	LIGHTHOUSE,
	LIGHTHOUSE_SPOT,
	SHOWROOM,
	TENNIS,
	coastRadius,
} from "./layout";
import { BRICK, CONCRETE, GRAVEL, STEEL, WHITE } from "./palette";

/** Les voitures qu'on ne conduit pas, garées devant le garage. */
function Showroom({ garage }: { garage: GarageState }) {
	const others = (Object.keys(CARS) as CarId[]).filter(
		(id) => id !== garage.car,
	);
	return others.map((id, i) => (
		<RigidBody
			key={id}
			type="fixed"
			colliders={false}
			position={[SHOWROOM[i].x, 0, SHOWROOM[i].z]}
			rotation={[0, Math.PI / 2, 0]}
		>
			<CuboidCollider
				args={[CARS[id].shape.halfWidth, 0.7, halfLength(CARS[id])]}
				position={[0, 0.7, 0]}
			/>
			<CarModel spec={CARS[id]} look={garage.looks[id]} textureSize={1024} />
		</RigidBody>
	));
}

const DOOR = { width: 5.4, height: 3.7 };

/** Atelier en béton, avec trois grandes portes vitrées. */
function Garage() {
	const sign = useMemo(() => signTexture("Garage"), []);
	const reflections = useReflections();
	return (
		<>
			<Tarmac
				x={GARAGE.x + 11}
				z={GARAGE.z}
				width={18}
				depth={24}
				height={0.026}
			/>
			<ParkingSpot
				color={STEEL}
				x={GARAGE_SPOT.x}
				z={GARAGE_SPOT.z}
				turn={Math.PI / 2}
			/>
			<RigidBody
				type="fixed"
				colliders={false}
				position={[GARAGE.x - 3, 0, GARAGE.z]}
				rotation={[0, Math.PI / 2, 0]}
			>
				<CuboidCollider args={[10.5, 2.5, 4.5]} position={[0, 2.5, 0]} />
				<mesh position={[0, 2.2, 0]} castShadow receiveShadow>
					<boxGeometry args={[21, 4.4, 9]} />
					<meshLambertMaterial color={CONCRETE} />
				</mesh>
				<mesh position={[0, 4.95, 0.3]} castShadow>
					<boxGeometry args={[21.6, 1.1, 10]} />
					<meshLambertMaterial color={STEEL} />
				</mesh>
				<mesh position={[-6.5, 4.98, 5.31]}>
					<planeGeometry args={[6, 0.94]} />
					<meshBasicMaterial map={sign} transparent />
				</mesh>
				{[-6.5, 0, 6.5].map((x) => (
					<group key={x} position={[x, DOOR.height / 2, 4.51]}>
						<mesh>
							<boxGeometry args={[DOOR.width, DOOR.height, 0.1]} />
							<meshStandardMaterial
								color="#1d2629"
								roughness={0.12}
								metalness={0.1}
								envMap={reflections}
								envMapIntensity={0.7}
							/>
						</mesh>
						{[-0.5, -0.25, 0, 0.25, 0.5].map((share) => (
							<mesh key={share} position={[0, share * DOOR.height, 0.07]}>
								<boxGeometry args={[DOOR.width + 0.1, 0.09, 0.08]} />
								<meshLambertMaterial color="#4a5257" />
							</mesh>
						))}
						{[-0.5, -0.17, 0.17, 0.5].map((share) => (
							<mesh key={share} position={[share * DOOR.width, 0, 0.07]}>
								<boxGeometry args={[0.09, DOOR.height, 0.08]} />
								<meshLambertMaterial color="#4a5257" />
							</mesh>
						))}
					</group>
				))}
			</RigidBody>
		</>
	);
}

function Courts() {
	const { handball, tennis } = useMemo(() => {
		const lines = (c: CanvasRenderingContext2D) => {
			c.strokeStyle = WHITE;
			c.lineWidth = 5;
		};
		return {
			handball: drawTexture(1000, 560, (c) => {
				c.fillStyle = "#a5794a";
				c.fillRect(0, 0, 1000, 560);
				c.fillStyle = "#476f86";
				c.fillRect(40, 40, 920, 480);
				lines(c);
				c.strokeRect(40, 40, 920, 480);
				c.beginPath();
				c.moveTo(500, 40);
				c.lineTo(500, 520);
				c.stroke();
				for (const [x, side] of [
					[40, 1],
					[960, -1],
				]) {
					c.beginPath();
					c.fillStyle = "#a5794a";
					c.arc(x, 280, 150, -Math.PI / 2, Math.PI / 2, side < 0);
					c.fill();
					c.stroke();
					c.setLineDash([22, 16]);
					c.beginPath();
					c.arc(x, 280, 215, -Math.PI / 2, Math.PI / 2, side < 0);
					c.stroke();
					c.setLineDash([]);
				}
			}),
			tennis: drawTexture(960, 480, (c) => {
				c.fillStyle = "#93543a";
				c.fillRect(0, 0, 960, 480);
				c.fillStyle = "#a9654a";
				c.fillRect(110, 70, 740, 340);
				lines(c);
				c.strokeRect(110, 70, 740, 340);
				c.strokeRect(110, 112, 740, 256);
				c.strokeRect(280, 112, 400, 256);
				c.beginPath();
				c.moveTo(280, 240);
				c.lineTo(680, 240);
				c.stroke();
			}),
		};
	}, []);

	return (
		<>
			<mesh
				position={[HANDBALL.x, 0.03, HANDBALL.z]}
				rotation={[-Math.PI / 2, 0, 0]}
				receiveShadow
			>
				<planeGeometry args={[HANDBALL.width, HANDBALL.depth]} />
				<meshLambertMaterial map={handball} />
			</mesh>
			<mesh
				position={[TENNIS.x, 0.03, TENNIS.z]}
				rotation={[-Math.PI / 2, 0, 0]}
				receiveShadow
			>
				<planeGeometry args={[TENNIS.width, TENNIS.depth]} />
				<meshLambertMaterial map={tennis} />
			</mesh>
			<RigidBody
				type="fixed"
				colliders={false}
				position={[TENNIS.x, 0, TENNIS.z]}
			>
				<CuboidCollider args={[0.1, 0.6, 5]} position={[0, 0.6, 0]} />
				<mesh position={[0, 0.55, 0]} castShadow>
					<boxGeometry args={[0.06, 0.9, 10]} />
					<meshLambertMaterial color="#2a3034" transparent opacity={0.5} />
				</mesh>
				{[-5, 5].map((z) => (
					<mesh key={z} position={[0, 0.6, z]} castShadow>
						<boxGeometry args={[0.1, 1.2, 0.1]} />
						<meshLambertMaterial color={STEEL} />
					</mesh>
				))}
			</RigidBody>
			{[-1, 1].map((side) => (
				<RigidBody
					key={side}
					type="fixed"
					colliders={false}
					position={[HANDBALL.x + side * 11.6, 0, HANDBALL.z]}
				>
					<CuboidCollider args={[0.12, 1.1, 0.12]} position={[0, 1.1, -1.7]} />
					<CuboidCollider args={[0.12, 1.1, 0.12]} position={[0, 1.1, 1.7]} />
					{[-1.7, 1.7].map((z) => (
						<mesh key={z} position={[0, 1.15, z]} castShadow>
							<boxGeometry args={[0.12, 2.3, 0.12]} />
							<meshLambertMaterial color={WHITE} />
						</mesh>
					))}
					<mesh position={[0, 2.3, 0]} castShadow>
						<boxGeometry args={[0.12, 0.12, 3.52]} />
						<meshLambertMaterial color={WHITE} />
					</mesh>
				</RigidBody>
			))}
		</>
	);
}

function Lighthouse() {
	return (
		<>
			<mesh
				position={[LIGHTHOUSE.x, 0.024, LIGHTHOUSE.z + 12]}
				rotation={[-Math.PI / 2, 0, 0]}
				receiveShadow
			>
				<circleGeometry args={[9, 48]} />
				<meshLambertMaterial color={GRAVEL} map={grain} />
			</mesh>
			<ParkingSpot color={BRICK} x={LIGHTHOUSE_SPOT.x} z={LIGHTHOUSE_SPOT.z} />
			<RigidBody
				type="fixed"
				colliders={false}
				position={[LIGHTHOUSE.x, 0, LIGHTHOUSE.z]}
			>
				<CylinderCollider args={[2, 3.4]} position={[0, 2, 0]} />
				<mesh position={[0, 0.4, 0]} castShadow receiveShadow>
					<cylinderGeometry args={[3.3, 3.5, 0.8, 40]} />
					<meshLambertMaterial color={CONCRETE} />
				</mesh>
				<mesh position={[0, 8.3, 0]} castShadow>
					<cylinderGeometry args={[1.3, 2.05, 15, 40]} />
					<meshLambertMaterial color={WHITE} />
				</mesh>
				<mesh position={[0, 14.6, 0]}>
					<cylinderGeometry args={[1.36, 1.44, 1.5, 40]} />
					<meshLambertMaterial color={BRICK} />
				</mesh>
				<mesh position={[0, 1.7, 2]}>
					<boxGeometry args={[0.95, 1.9, 0.12]} />
					<meshLambertMaterial color={STEEL} />
				</mesh>
				{[6.2, 10].map((y) => (
					<mesh key={y} position={[0, y, 2.06 - (y - 0.8) * 0.05]}>
						<boxGeometry args={[0.42, 0.85, 0.12]} />
						<meshLambertMaterial color={STEEL} />
					</mesh>
				))}
				<mesh position={[0, 15.9, 0]} castShadow>
					<cylinderGeometry args={[2, 1.7, 0.25, 40]} />
					<meshLambertMaterial color={CONCRETE} />
				</mesh>
				{[16.45, 16.85].map((y) => (
					<mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
						<torusGeometry args={[1.9, 0.03, 6, 48]} />
						<meshLambertMaterial color={STEEL} />
					</mesh>
				))}
				<mesh position={[0, 16.95, 0]}>
					<cylinderGeometry args={[0.85, 0.85, 1.9, 24]} />
					<meshBasicMaterial color="#f2dfae" />
				</mesh>
				{[0, 1, 2, 3, 4, 5].map((i) => (
					<mesh
						key={i}
						position={[
							Math.cos((i / 6) * Math.PI * 2) * 0.88,
							16.95,
							Math.sin((i / 6) * Math.PI * 2) * 0.88,
						]}
					>
						<boxGeometry args={[0.07, 1.9, 0.07]} />
						<meshLambertMaterial color={STEEL} />
					</mesh>
				))}
				<mesh position={[0, 18.35, 0]} castShadow>
					<coneGeometry args={[1.15, 0.9, 32]} />
					<meshLambertMaterial color={STEEL} />
				</mesh>
			</RigidBody>
		</>
	);
}

// Angle autour de l'île et distance à la côte.
const BOATS = [
	[2.75, 26],
	[-2.7, 34],
	[0.15, 30],
	[-0.75, 40],
	[1.75, 38],
];

/** Voilier : coque effilée, pont, grand-voile et foc, en un seul maillage. */
function sailboat() {
	const boat = new Triangles();
	const stations = Array.from({ length: 9 }, (_, i) => {
		const t = i / 8;
		const half = 1.05 * Math.sin(Math.PI * (0.22 + t * 0.78)) ** 0.7;
		return { z: -3 + t * 6.4, half, sheer: 0.95 + t * t * 0.35 };
	});
	for (let i = 0; i < stations.length - 1; i++) {
		const [a, b] = [stations[i], stations[i + 1]];
		for (const side of [-1, 1]) {
			const rail = (s: typeof a): Vec3 => [side * s.half, s.sheer, s.z];
			const water = (s: typeof a): Vec3 => [side * s.half * 0.72, 0.1, s.z];
			const keel = (s: typeof a): Vec3 => [0, -0.3, s.z];
			boat.quad(rail(a), rail(b), water(b), water(a), WHITE);
			boat.quad(water(a), water(b), keel(b), keel(a), "#2f4a5a");
			boat.quad(
				rail(a),
				rail(b),
				[0, b.sheer, b.z],
				[0, a.sheer, a.z],
				"#a98a63",
			);
		}
	}
	const stern = stations[0];
	boat.quad(
		[-stern.half, stern.sheer, stern.z],
		[stern.half, stern.sheer, stern.z],
		[stern.half * 0.72, 0.1, stern.z],
		[-stern.half * 0.72, 0.1, stern.z],
		WHITE,
	);
	for (const [dx, dz] of [
		[0.05, 0],
		[0, 0.05],
	])
		boat.quad(
			[-dx, 0.9, 0.4 - dz],
			[dx, 0.9, 0.4 + dz],
			[dx, 9.4, 0.4 + dz],
			[-dx, 9.4, 0.4 - dz],
			"#5a6064",
		);
	boat.add([0, 1.9, 0.3], [0.5, 1.9, -2.9], [0, 9.2, 0.3], "#efe9dc");
	boat.add([0, 1.3, 3.2], [0.35, 1.7, 0.7], [0, 8.2, 0.5], "#e3dccd");
	return boat.build();
}

function Boats() {
	const fleet = useRef<(Mesh | null)[]>([]);
	const shape = useMemo(sailboat, []);
	useFrame(({ clock }) => {
		fleet.current.forEach((boat, i) => {
			if (!boat) return;
			const t = clock.elapsedTime * 0.7 + i * 1.7;
			boat.position.y = -0.95 + Math.sin(t) * 0.08;
			boat.rotation.z = 0.06 + Math.sin(t * 0.8) * 0.035;
		});
	});
	return BOATS.map(([angle, offshore], i) => {
		const radius = coastRadius(angle) + offshore;
		return (
			<mesh
				key={angle}
				ref={(node) => {
					fleet.current[i] = node;
				}}
				geometry={shape}
				position={[Math.cos(angle) * radius, -0.95, Math.sin(angle) * radius]}
				rotation={[0, angle * 3, 0]}
			>
				<meshLambertMaterial vertexColors side={2} />
			</mesh>
		);
	});
}

function Beach() {
	const spots = useMemo(
		() =>
			[-0.32, -0.24, -0.15, 0.62, 0.7, 2.3, 2.42].map((angle, i) => {
				const radius = coastRadius(angle) - 4.5;
				return {
					x: Math.cos(angle) * radius,
					z: Math.sin(angle) * radius,
					color: [WHITE, "#a9765a", "#4d6b78"][i % 3],
				};
			}),
		[],
	);
	return (
		<RigidBody type="fixed" colliders={false}>
			{spots.map(({ x, z, color }) => (
				<group key={x} position={[x, 0, z]}>
					<CylinderCollider args={[1, 0.12]} position={[0, 1, 0]} />
					<mesh position={[0, 1.1, 0]} castShadow>
						<cylinderGeometry args={[0.035, 0.035, 2.2, 8]} />
						<meshLambertMaterial color="#a98a63" />
					</mesh>
					<mesh position={[0, 2.3, 0]} castShadow>
						<coneGeometry args={[1.65, 0.5, 24]} />
						<meshLambertMaterial color={color} side={2} />
					</mesh>
					<mesh
						position={[1.7, 0.04, 0.3]}
						rotation={[-Math.PI / 2, 0, 0.3]}
						receiveShadow
					>
						<planeGeometry args={[0.9, 2]} />
						<meshLambertMaterial color={color} />
					</mesh>
				</group>
			))}
		</RigidBody>
	);
}

export default function Places({ garage }: { garage: GarageState }) {
	return (
		<>
			<Garage />
			<Showroom garage={garage} />
			<Courts />
			<Village />
			<Lighthouse />
			<Beach />
			<Boats />
		</>
	);
}
