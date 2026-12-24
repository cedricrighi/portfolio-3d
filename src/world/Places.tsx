import { useFrame } from "@react-three/fiber";
import {
	CuboidCollider,
	CylinderCollider,
	RigidBody,
} from "@react-three/rapier";
import { useLayoutEffect, useMemo, useRef } from "react";
import { Color, type Group, type InstancedMesh, Object3D } from "three";
import CarModel from "../car/CarModel";
import {
	CARS,
	type CarId,
	type Garage as GarageState,
	halfLength,
} from "../car/cars";
import { ParkingSpot } from "./Paddock";
import { drawTexture, signTexture } from "./geometry";
import {
	GARAGE,
	GARAGE_SPOT,
	HANDBALL,
	LIGHTHOUSE,
	LIGHTHOUSE_SPOT,
	SHOWROOM,
	TENNIS,
	VILLAGE,
	coastRadius,
} from "./layout";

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

function Garage() {
	const sign = useMemo(() => signTexture("Garage", "#22303f"), []);
	return (
		<>
			<mesh
				position={[GARAGE.x + 11, 0.026, GARAGE.z]}
				rotation={[-Math.PI / 2, 0, 0]}
				receiveShadow
			>
				<planeGeometry args={[18, 24]} />
				<meshLambertMaterial color="#6b707a" />
			</mesh>
			<ParkingSpot
				color="#22303f"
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
				<mesh position={[0, 2.4, 0]} castShadow receiveShadow>
					<boxGeometry args={[21, 4.8, 9]} />
					<meshLambertMaterial color="#f7efe0" />
				</mesh>
				<mesh position={[0, 5, 0]} castShadow>
					<boxGeometry args={[21.8, 0.5, 9.8]} />
					<meshLambertMaterial color="#22303f" />
				</mesh>
				{[-6.5, 0, 6.5].map((x) => (
					<group key={x} position={[x, 0, 4.51]}>
						<mesh position={[0, 1.75, 0]}>
							<boxGeometry args={[5, 3.5, 0.12]} />
							<meshLambertMaterial color="#e2493b" />
						</mesh>
						{[0.9, 1.75, 2.6].map((y) => (
							<mesh key={y} position={[0, y, 0.07]}>
								<boxGeometry args={[4.6, 0.08, 0.04]} />
								<meshLambertMaterial color="#b5372b" />
							</mesh>
						))}
					</group>
				))}
				<mesh position={[0, 6.1, 4.4]} castShadow>
					<boxGeometry args={[10, 1.7, 0.25]} />
					<meshLambertMaterial color="#22303f" />
				</mesh>
				<mesh position={[0, 6.1, 4.54]}>
					<planeGeometry args={[9.6, 1.5]} />
					<meshBasicMaterial map={sign} />
				</mesh>
			</RigidBody>
		</>
	);
}

function Courts() {
	const { handball, tennis } = useMemo(() => {
		const lines = (c: CanvasRenderingContext2D) => {
			c.strokeStyle = "#ffffff";
			c.lineWidth = 5;
		};
		return {
			handball: drawTexture(1000, 560, (c) => {
				c.fillStyle = "#e8a13c";
				c.fillRect(0, 0, 1000, 560);
				c.fillStyle = "#2f7fc4";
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
					c.fillStyle = "#e8a13c";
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
				c.fillStyle = "#b9552f";
				c.fillRect(0, 0, 960, 480);
				c.fillStyle = "#cc6a3d";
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
					<meshLambertMaterial color="#f4f4ee" transparent opacity={0.75} />
				</mesh>
				{[-5, 5].map((z) => (
					<mesh key={z} position={[0, 0.6, z]} castShadow>
						<boxGeometry args={[0.16, 1.2, 0.16]} />
						<meshLambertMaterial color="#22303f" />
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
							<boxGeometry args={[0.2, 2.3, 0.2]} />
							<meshLambertMaterial color="#e2493b" />
						</mesh>
					))}
					<mesh position={[0, 2.3, 0]} castShadow>
						<boxGeometry args={[0.2, 0.2, 3.6]} />
						<meshLambertMaterial color="#fffaf0" />
					</mesh>
				</RigidBody>
			))}
		</>
	);
}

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
const WALLS = ["#fbeed3", "#f6dcae", "#f3c9a0", "#fffaf0"];

function Village() {
	const walls = useRef<InstancedMesh>(null);
	const roofs = useRef<InstancedMesh>(null);
	const openings = useRef<InstancedMesh>(null);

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
				position: [number, number, number],
				scale: [number, number, number],
				turned = 0,
			) => {
				part.position.set(...position);
				part.rotation.y = turned;
				part.scale.set(...scale);
				house.updateMatrixWorld(true);
				mesh?.setMatrixAt(index, part.matrixWorld);
			};
			set(walls.current, i, [0, height / 2, 0], [width, height, depth]);
			walls.current?.setColorAt(i, new Color(WALLS[i % WALLS.length]));
			set(
				roofs.current,
				i,
				[0, height + 0.9, 0],
				[width * 1.14, 1.8, depth * 1.14],
				0,
			);
			const front = depth / 2 + 0.03;
			[
				[0, 1.05, 1.2, 2.1],
				[-width * 0.3, 1.7, 1, 1.1],
				[width * 0.3, 1.7, 1, 1.1],
			].forEach(([ox, oy, w, h], k) => {
				set(openings.current, i * 6 + k, [ox, oy, front], [w, h, 0.08]);
				set(openings.current, i * 6 + k + 3, [ox, oy, -front], [w, h, 0.08]);
			});
		});
		for (const mesh of [walls.current, roofs.current, openings.current]) {
			if (!mesh) continue;
			mesh.instanceMatrix.needsUpdate = true;
			mesh.computeBoundingSphere();
		}
	}, []);

	const roofShape = useMemo(
		() => [0.72, 1, 4, 1, false, Math.PI / 4] as const,
		[],
	);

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
				ref={roofs}
				args={[undefined, undefined, HOUSES.length]}
				castShadow
			>
				<coneGeometry args={[...roofShape]} />
				<meshLambertMaterial color="#cf6a43" flatShading />
			</instancedMesh>
			<instancedMesh
				ref={openings}
				args={[undefined, undefined, HOUSES.length * 6]}
			>
				<boxGeometry />
				<meshLambertMaterial color="#3d86a8" />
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

function Lighthouse() {
	return (
		<>
			<mesh
				position={[LIGHTHOUSE.x, 0.024, LIGHTHOUSE.z + 12]}
				rotation={[-Math.PI / 2, 0, 0]}
				receiveShadow
			>
				<circleGeometry args={[9, 24]} />
				<meshLambertMaterial color="#d9c39a" />
			</mesh>
			<ParkingSpot
				color="#e2493b"
				x={LIGHTHOUSE_SPOT.x}
				z={LIGHTHOUSE_SPOT.z}
			/>
			<RigidBody
				type="fixed"
				colliders={false}
				position={[LIGHTHOUSE.x, 0, LIGHTHOUSE.z]}
			>
				<CylinderCollider args={[2, 3.4]} position={[0, 2, 0]} />
				<mesh position={[0, 0.4, 0]} castShadow receiveShadow>
					<cylinderGeometry args={[3.2, 3.6, 0.8, 10]} />
					<meshLambertMaterial color="#cbbf9f" flatShading />
				</mesh>
				{[0, 1, 2, 3, 4].map((i) => (
					<mesh key={i} position={[0, 2.3 + i * 3, 0]} castShadow>
						<cylinderGeometry
							args={[2.15 - (i + 1) * 0.17, 2.15 - i * 0.17, 3, 12]}
						/>
						<meshLambertMaterial
							color={i % 2 ? "#e2493b" : "#fffaf0"}
							flatShading
						/>
					</mesh>
				))}
				<mesh position={[0, 16, 0]} castShadow>
					<cylinderGeometry args={[1.9, 1.9, 0.35, 12]} />
					<meshLambertMaterial color="#22303f" />
				</mesh>
				<mesh position={[0, 17, 0]}>
					<cylinderGeometry args={[0.95, 0.95, 1.7, 10]} />
					<meshBasicMaterial color="#ffe9a3" />
				</mesh>
				<mesh position={[0, 18.4, 0]} castShadow>
					<coneGeometry args={[1.5, 1.3, 12]} />
					<meshLambertMaterial color="#e2493b" flatShading />
				</mesh>
			</RigidBody>
		</>
	);
}

// Angle autour de l'île, distance à la côte, couleur de la voile.
const BOATS: [number, number, string][] = [
	[2.75, 26, "#fffaf0"],
	[-2.7, 34, "#f0b23c"],
	[0.15, 30, "#fffaf0"],
	[-0.75, 40, "#e2493b"],
	[1.75, 38, "#fffaf0"],
];

function Boats() {
	const fleet = useRef<(Group | null)[]>([]);
	useFrame(({ clock }) => {
		fleet.current.forEach((boat, i) => {
			if (!boat) return;
			const t = clock.elapsedTime * 0.9 + i * 1.7;
			boat.position.y = -0.9 + Math.sin(t) * 0.12;
			boat.rotation.z = Math.sin(t * 0.8) * 0.05;
		});
	});
	return BOATS.map(([angle, offshore, sail], i) => {
		const radius = coastRadius(angle) + offshore;
		return (
			<group
				key={angle}
				ref={(node) => {
					fleet.current[i] = node;
				}}
				position={[Math.cos(angle) * radius, -0.9, Math.sin(angle) * radius]}
				rotation={[0, angle * 3, 0]}
			>
				<mesh position={[0, 0.55, 0]}>
					<boxGeometry args={[1.8, 1, 5]} />
					<meshLambertMaterial color="#a9623c" />
				</mesh>
				<mesh position={[0, 0.55, 3]} rotation={[0, Math.PI / 4, 0]}>
					<boxGeometry args={[1.27, 1, 1.27]} />
					<meshLambertMaterial color="#a9623c" />
				</mesh>
				<mesh position={[0, 4, 0.3]}>
					<cylinderGeometry args={[0.07, 0.09, 6.5, 5]} />
					<meshLambertMaterial color="#6d4a33" />
				</mesh>
				<mesh
					position={[0, 4.2, -1]}
					rotation={[0, Math.PI / 2, 0]}
					scale={[1.7, 2.8, 0.06]}
				>
					<cylinderGeometry args={[0.05, 1, 2, 3]} />
					<meshLambertMaterial color={sail} />
				</mesh>
			</group>
		);
	});
}

const CLOUDS = [
	[-150, 62, -190, 1.5],
	[60, 74, -240, 1.9],
	[210, 58, -70, 1.4],
	[190, 70, 130, 1.7],
	[-30, 66, 250, 1.6],
	[-220, 60, 60, 1.8],
];

function Clouds() {
	return CLOUDS.map(([x, y, z, scale]) => (
		<group key={x} position={[x, y, z]} scale={scale}>
			{[
				[0, 0, 0, 9],
				[10, -1.5, 2, 6.5],
				[-10, -2, -1, 6],
			].map(([cx, cy, cz, size]) => (
				<mesh key={cx} position={[cx, cy, cz]} scale={[1.3, 0.6, 1]}>
					<icosahedronGeometry args={[size, 1]} />
					<meshBasicMaterial color="#ffffff" fog={false} />
				</mesh>
			))}
		</group>
	));
}

function Beach() {
	const spots = useMemo(
		() =>
			[-0.32, -0.24, -0.15, 0.62, 0.7, 2.3, 2.42].map((angle, i) => {
				const radius = coastRadius(angle) - 4.5;
				return {
					x: Math.cos(angle) * radius,
					z: Math.sin(angle) * radius,
					color: ["#e2493b", "#f0b23c", "#2f7fc4"][i % 3],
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
						<cylinderGeometry args={[0.05, 0.05, 2.2, 5]} />
						<meshLambertMaterial color="#fffaf0" />
					</mesh>
					<mesh position={[0, 2.3, 0]} castShadow>
						<coneGeometry args={[1.7, 0.7, 8]} />
						<meshLambertMaterial color={color} flatShading />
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
			<Clouds />
		</>
	);
}
