import { useFrame } from "@react-three/fiber";
import {
	CuboidCollider,
	type RapierRigidBody,
	RigidBody,
} from "@react-three/rapier";
import { type RefObject, useEffect, useMemo, useRef } from "react";
import {
	AdditiveBlending,
	type Group,
	Matrix4,
	Quaternion,
	Vector3,
} from "three";
import { useDaylight } from "./Daylight";
import { PAINTS, carShapes } from "./ParkedCars";
import { drawTexture } from "./geometry";
import { shared } from "./light";
import { clamp, lerp } from "./noise";
import { SAMPLES, type Sample } from "./terrain";

/** Vitesse de croisière, en m/s, et accélérations confortables. */
const CRUISE = 13.5;
const COMFORT = 2.2;
const BRAKING = 5;
/** Accélération latérale tenue dans les virages. */
const CORNERING = 3.4;
/** Distance gardée derrière la voiture du visiteur. */
const GAP = 9;

const circuit = SAMPLES.get("circuit") as Sample[];
const LENGTH = circuit.length;

const place = new Vector3();
const forward = new Vector3();
const left = new Vector3();
const up = new Vector3();
const basis = new Matrix4();
const turn = new Quaternion();

/** Halo rond d'un phare, partagé par toutes les voitures. */
export const halo = drawTexture(64, 64, (c) => {
	const fade = c.createRadialGradient(32, 32, 1, 32, 32, 32);
	fade.addColorStop(0, "rgb(255 255 255 / 100%)");
	fade.addColorStop(0.16, "rgb(255 255 255 / 80%)");
	fade.addColorStop(0.4, "rgb(255 255 255 / 20%)");
	fade.addColorStop(1, "rgb(255 255 255 / 0%)");
	c.fillStyle = fade;
	c.fillRect(0, 0, 64, 64);
});

/** Point de la voie de droite, à une distance donnée le long du circuit. */
function follow(at: number) {
	const i = Math.floor(at);
	const share = at - i;
	const a = circuit[i % LENGTH];
	const b = circuit[(i + 1) % LENGTH];
	const mix = (key: "x" | "y" | "z" | "dx" | "dz" | "bank") =>
		lerp(a[key], b[key], share);
	const [dx, dz, bank] = [mix("dx"), mix("dz"), mix("bank")];
	const lane = -a.road.width * 0.24;
	place.set(
		mix("x") + dz * lane,
		mix("y") + bank * lane + a.road.lift,
		mix("z") - dx * lane,
	);
	forward.set(dx, b.y - a.y, dz).normalize();
	left.set(dz, bank, -dx).normalize();
	up.crossVectors(forward, left).normalize();
	left.crossVectors(up, forward);
	turn.setFromRotationMatrix(basis.makeBasis(left, up, forward));
}

/** Quelques voitures qui tournent sur le circuit, et ralentissent derrière vous. */
export default function Traffic({
	car,
	count,
}: { car: RefObject<Group | null>; count: number }) {
	const bodies = useRef<(RapierRigidBody | null)[]>([]);
	const lights = useRef<(Group | null)[]>([]);
	const shapes = carShapes();
	const fleet = useMemo(
		() =>
			Array.from({ length: count }, (_, i) => {
				const at = (LENGTH * (i + 0.45)) / count;
				follow(at);
				return {
					at,
					speed: CRUISE,
					paint: PAINTS[(i * 2 + 1) % PAINTS.length],
					start: place.toArray(),
				};
			}),
		[count],
	);
	useEffect(() => {
		bodies.current.length = count;
		lights.current.length = count;
	}, [count]);
	useDaylight(() => {
		const power = shared.ambiance.value[1];
		for (const group of lights.current) if (group) group.visible = power > 0.05;
	});

	useFrame((_, frame) => {
		const delta = Math.min(frame, 0.1);
		const player = car.current?.getWorldPosition(new Vector3());
		fleet.forEach((one, i) => {
			const body = bodies.current[i];
			if (!body) return;
			// Le virage à venir fixe l'allure, puis ce qui se trouve devant.
			let wanted = CRUISE;
			for (let k = 0; k < 34; k += 4) {
				const { bend } = circuit[Math.floor(one.at + k) % LENGTH];
				const hold = Math.sqrt(CORNERING / Math.max(0.004, Math.abs(bend)));
				wanted = Math.min(
					wanted,
					Math.sqrt(hold * hold + 2 * BRAKING * 0.6 * k),
				);
			}
			follow(one.at);
			if (player) {
				const [px, pz] = [player.x - place.x, player.z - place.z];
				const ahead = px * forward.x + pz * forward.z;
				const aside = Math.abs(px * left.x + pz * left.z);
				if (ahead > 0 && ahead < 34 && aside < 2.6)
					wanted = Math.min(wanted, Math.max(0, (ahead - GAP) * 0.7));
			}
			for (const other of fleet) {
				if (other === one) continue;
				const ahead = (other.at - one.at + LENGTH) % LENGTH;
				if (ahead < 30)
					wanted = Math.min(wanted, Math.max(0, (ahead - 9) * 0.7));
			}
			one.speed += clamp(wanted - one.speed, -BRAKING * delta, COMFORT * delta);
			one.at = (one.at + one.speed * delta) % LENGTH;
			follow(one.at);
			body.setNextKinematicTranslation(place);
			body.setNextKinematicRotation(turn);
		});
	});

	return fleet.map(({ paint, start }, i) => (
		<RigidBody
			key={`${count}${paint}`}
			ref={(node) => {
				bodies.current[i] = node;
			}}
			type="kinematicPosition"
			colliders={false}
			position={start as [number, number, number]}
		>
			<CuboidCollider args={[0.86, 0.6, 2]} position={[0, 0.8, 0]} />
			<mesh geometry={shapes.paint} castShadow>
				<meshPhongMaterial
					color={paint}
					shininess={70}
					specular="#6b7076"
					side={2}
				/>
			</mesh>
			<mesh geometry={shapes.details}>
				<meshPhongMaterial
					vertexColors
					shininess={90}
					specular="#5b646b"
					side={2}
				/>
			</mesh>
			<group
				ref={(node) => {
					lights.current[i] = node;
				}}
				visible={false}
			>
				{[-0.6, 0.6].flatMap((x) => [
					<sprite key={`av${x}`} position={[x, 0.66, 2.02]} scale={0.95}>
						<spriteMaterial
							map={halo}
							color={[2.4, 2.2, 1.8]}
							blending={AdditiveBlending}
							depthWrite={false}
						/>
					</sprite>,
					<sprite key={`ar${x}`} position={[x, 0.84, -2.08]} scale={0.62}>
						<spriteMaterial
							map={halo}
							color={[1.9, 0.16, 0.1]}
							blending={AdditiveBlending}
							depthWrite={false}
						/>
					</sprite>,
				])}
				{/* Tache de lumière sur la route, devant la voiture. */}
				<mesh
					position={[0, 0.06, 8.6]}
					rotation={[-Math.PI / 2, 0, 0]}
					scale={[5.4, 13, 1]}
					renderOrder={2}
				>
					<planeGeometry />
					<meshBasicMaterial
						map={halo}
						color={[0.3, 0.28, 0.23]}
						blending={AdditiveBlending}
						transparent
						depthWrite={false}
					/>
				</mesh>
			</group>
		</RigidBody>
	));
}
