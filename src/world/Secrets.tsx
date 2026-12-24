import { useFrame } from "@react-three/fiber";
import { type ReactNode, type RefObject, useMemo, useRef } from "react";
import {
	BufferAttribute,
	BufferGeometry,
	CatmullRomCurve3,
	type Group,
	Shape,
	Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import CarModel from "../car/CarModel";
import { CARS } from "../car/cars";
import { useReflections } from "../car/reflections";
import { SECRETS, type Secret, type SecretId } from "../secrets";
import { groundAt } from "./terrain";

/** Distance de ramassage, depuis le centre de la voiture. */
const REACH = 3;
/** Plus loin, l'objet n'est pas dessiné. */
const VISIBLE_FROM = 85;
const PICKUP_TIME = 0.7;

function Metal({ color, rough = 0.35 }: { color: string; rough?: number }) {
	return (
		<meshStandardMaterial
			color={color}
			roughness={rough}
			metalness={0.75}
			envMap={useReflections()}
			side={2}
		/>
	);
}

function TennisBall() {
	const seam = useMemo(
		() =>
			new CatmullRomCurve3(
				Array.from({ length: 48 }, (_, i) => {
					const t = (i / 48) * Math.PI * 2;
					return new Vector3(
						0.75 * Math.cos(t) + 0.25 * Math.cos(3 * t),
						0.75 * Math.sin(t) - 0.25 * Math.sin(3 * t),
						0.866 * Math.sin(2 * t),
					).multiplyScalar(0.45);
				}),
				true,
			),
		[],
	);
	return (
		<group position={[0, 0.45, 0]} rotation={[0.4, 0, 0.3]}>
			<mesh castShadow>
				<sphereGeometry args={[0.45, 28, 18]} />
				<meshLambertMaterial color="#c3cf4d" />
			</mesh>
			<mesh>
				<tubeGeometry args={[seam, 120, 0.018, 6, true]} />
				<meshLambertMaterial color="#fffdf0" />
			</mesh>
		</group>
	);
}

const bottle = new RoundedBoxGeometry(0.72, 0.8, 0.34, 3, 0.07);
const liquid = new RoundedBoxGeometry(0.6, 0.52, 0.22, 2, 0.04);
const cap = new RoundedBoxGeometry(0.3, 0.26, 0.24, 2, 0.03);

function Perfume() {
	return (
		<group>
			<mesh geometry={liquid} position={[0, 0.34, 0]}>
				<meshLambertMaterial color="#c4601a" emissive="#4a1e02" />
			</mesh>
			<mesh position={[0, 0.5, 0]}>
				<cylinderGeometry args={[0.012, 0.012, 0.7, 6]} />
				<meshLambertMaterial color="#fffaf0" />
			</mesh>
			<mesh geometry={bottle} position={[0, 0.4, 0]} castShadow renderOrder={2}>
				<meshStandardMaterial
					color="#e3f3fa"
					transparent
					opacity={0.28}
					depthWrite={false}
					roughness={0.04}
					envMap={useReflections()}
				/>
			</mesh>
			<mesh position={[0, 0.84, 0]}>
				<cylinderGeometry args={[0.1, 0.1, 0.1, 20]} />
				<Metal color="#d8b35c" rough={0.25} />
			</mesh>
			<mesh geometry={cap} position={[0, 1.0, 0]} castShadow>
				<Metal color="#22303f" rough={0.25} />
			</mesh>
		</group>
	);
}

/** Escargot de turbo : un tube qui grossit en tournant, puis sort tout droit. */
function volute() {
	const steps = 44;
	const sides = 14;
	const rings: { center: Vector3; out: Vector3; radius: number }[] = [];
	for (let i = 0; i <= steps; i++) {
		const t = i / steps;
		const angle = t * Math.PI * 2;
		const out = new Vector3(Math.cos(angle), Math.sin(angle), 0);
		rings.push({
			center: out.clone().multiplyScalar(0.25 + t * 0.06),
			out,
			radius: 0.055 + t * 0.085,
		});
	}
	const last = rings[steps];
	rings.push({
		...last,
		center: last.center.clone().add(new Vector3(0, 0.36, 0)),
	});
	const positions: number[] = [];
	const index: number[] = [];
	rings.forEach(({ center, out, radius }, ring) => {
		for (let side = 0; side < sides; side++) {
			const a = (side / sides) * Math.PI * 2;
			positions.push(
				center.x + out.x * Math.cos(a) * radius,
				center.y + out.y * Math.cos(a) * radius,
				Math.sin(a) * radius,
			);
			if (!ring) continue;
			const next = (side + 1) % sides;
			const [p, q] = [(ring - 1) * sides, ring * sides];
			index.push(p + side, q + side, p + next, p + next, q + side, q + next);
		}
	});
	const geometry = new BufferGeometry();
	geometry.setAttribute(
		"position",
		new BufferAttribute(new Float32Array(positions), 3),
	);
	geometry.setIndex(index);
	geometry.computeVertexNormals();
	return geometry;
}

function Turbo() {
	const snail = useMemo(volute, []);
	return (
		<group position={[0, 0.52, 0]} rotation={[0, 0.3, 0]}>
			{/* Côté admission : aluminium, avec sa roue visible. */}
			<group position={[0, 0, 0.24]}>
				<mesh geometry={snail} castShadow>
					<Metal color="#cdd3d8" />
				</mesh>
				<mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.1]}>
					<cylinderGeometry args={[0.17, 0.24, 0.26, 24, 1, true]} />
					<Metal color="#cdd3d8" />
				</mesh>
				<mesh position={[0, 0, 0.04]}>
					<circleGeometry args={[0.2, 24]} />
					<meshLambertMaterial color="#15181c" />
				</mesh>
				{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
					<mesh
						key={i}
						rotation={[0.7, 0, (i / 8) * Math.PI * 2, "ZXY"]}
						position={[
							Math.cos((i / 8) * Math.PI * 2) * 0.085,
							Math.sin((i / 8) * Math.PI * 2) * 0.085,
							0.1,
						]}
					>
						<boxGeometry args={[0.14, 0.012, 0.08]} />
						<Metal color="#e8ecef" rough={0.25} />
					</mesh>
				))}
				<mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.13]}>
					<coneGeometry args={[0.045, 0.14, 12]} />
					<Metal color="#e8ecef" rough={0.25} />
				</mesh>
			</group>
			<mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
				<cylinderGeometry args={[0.17, 0.17, 0.3, 20]} />
				<Metal color="#5b636b" rough={0.55} />
			</mesh>
			{/* Côté échappement : fonte. */}
			<group position={[0, 0, -0.25]} rotation={[0, Math.PI, 0]}>
				<mesh geometry={snail} castShadow>
					<Metal color="#7a5442" rough={0.7} />
				</mesh>
				<mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.08]}>
					<cylinderGeometry args={[0.2, 0.24, 0.22, 24]} />
					<Metal color="#7a5442" rough={0.7} />
				</mesh>
			</group>
		</group>
	);
}

/** Contour de la manette, dessiné à droite puis reflété à gauche. */
const gamepad = (() => {
	const half: [number, number, number, number][] = [
		[0.3, 0.25, 0.42, 0.2],
		[0.56, 0.14, 0.62, -0.14],
		[0.66, -0.4, 0.5, -0.4],
		[0.38, -0.38, 0.28, -0.14],
	];
	const shape = new Shape();
	shape.moveTo(0, 0.22);
	for (const curve of half) shape.quadraticCurveTo(...curve);
	shape.lineTo(-0.28, -0.14);
	shape.quadraticCurveTo(-0.38, -0.38, -0.5, -0.4);
	shape.quadraticCurveTo(-0.66, -0.4, -0.62, -0.14);
	shape.quadraticCurveTo(-0.56, 0.14, -0.42, 0.2);
	shape.quadraticCurveTo(-0.3, 0.25, 0, 0.22);
	return shape;
})();

const BUTTONS: [number, number, string][] = [
	[0.36, 0.13, "#c99a45"],
	[0.44, 0.05, "#a8483b"],
	[0.36, -0.03, "#5f8a63"],
	[0.28, 0.05, "#4b7596"],
];

function Gamepad() {
	return (
		<group position={[0, 0.5, 0]} rotation={[-0.35, 0, 0]}>
			<mesh position={[0, 0, -0.08]} castShadow>
				<extrudeGeometry
					args={[
						gamepad,
						{
							depth: 0.1,
							bevelSize: 0.04,
							bevelThickness: 0.05,
							bevelSegments: 4,
							curveSegments: 10,
						},
					]}
				/>
				<meshLambertMaterial color="#fffaf0" />
			</mesh>
			{BUTTONS.map(([x, y, color]) => (
				<mesh key={color} position={[x, y, 0.08]} rotation={[1.57, 0, 0]}>
					<cylinderGeometry args={[0.036, 0.036, 0.05, 14]} />
					<meshLambertMaterial color={color} />
				</mesh>
			))}
			{[
				[0.17, 0.052],
				[0.052, 0.17],
			].map(([width, height]) => (
				<mesh key={width} position={[-0.36, 0.05, 0.08]}>
					<boxGeometry args={[width, height, 0.05]} />
					<meshLambertMaterial color="#22303f" />
				</mesh>
			))}
			{[-0.17, 0.17].map((x) => (
				<group key={x} position={[x, -0.09, 0.09]} rotation={[1.57, 0, 0]}>
					<mesh>
						<cylinderGeometry args={[0.035, 0.035, 0.1, 12]} />
						<meshLambertMaterial color="#22303f" />
					</mesh>
					<mesh position={[0, 0.06, 0]}>
						<cylinderGeometry args={[0.072, 0.06, 0.035, 20]} />
						<meshLambertMaterial color="#22303f" />
					</mesh>
				</group>
			))}
		</group>
	);
}

const MiniPolo = () => (
	<group scale={0.42}>
		<CarModel spec={CARS.polo} look={CARS.polo.look} textureSize={1024} />
	</group>
);

const MODELS: Record<SecretId, () => ReactNode> = {
	balle: TennisBall,
	parfum: Perfume,
	turbo: Turbo,
	manette: Gamepad,
	"mini-polo": MiniPolo,
};

const position = new Vector3();

function Hidden({
	secret,
	car,
	found,
	onFind,
}: {
	secret: Secret;
	car: RefObject<Group | null>;
	found: boolean;
	onFind: (id: SecretId) => void;
}) {
	const place = useRef<Group>(null);
	const model = useRef<Group>(null);
	/** Avancement de l'envol au ramassage : 1, l'objet a disparu. */
	const flight = useRef(found ? 1 : 0);
	const reported = useRef(found);
	const Model = MODELS[secret.id];

	useFrame(({ clock }, delta) => {
		if (!place.current || !model.current || !car.current) return;
		if (!found && reported.current && flight.current >= 1) {
			// Les secrets viennent d'être recachés.
			reported.current = false;
			flight.current = 0;
		}
		car.current.getWorldPosition(position);
		const distance = Math.hypot(position.x - secret.x, position.z - secret.z);
		if (!reported.current && distance < REACH) {
			reported.current = true;
			onFind(secret.id);
		}
		if (reported.current)
			flight.current = Math.min(1, flight.current + delta / PICKUP_TIME);
		const t = flight.current;
		place.current.visible = t < 1 && distance < VISIBLE_FROM;
		if (!place.current.visible) return;
		model.current.rotation.y = clock.elapsedTime * 0.8 + t * t * 9;
		model.current.position.y =
			0.22 + Math.sin(clock.elapsedTime * 2) * 0.06 + t * 3.2;
		model.current.scale.setScalar(1 - t * t * 0.95);
	});

	return (
		<group
			ref={place}
			position={[secret.x, groundAt(secret.x, secret.z), secret.z]}
		>
			<mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
				<ringGeometry args={[0.92, 1, 48]} />
				<meshBasicMaterial color="#e6c987" transparent opacity={0.7} />
			</mesh>
			<group ref={model}>
				<Model />
			</group>
		</group>
	);
}

export default function Secrets({
	car,
	found,
	onFind,
}: {
	car: RefObject<Group | null>;
	found: SecretId[];
	onFind: (id: SecretId) => void;
}) {
	return SECRETS.map((secret) => (
		<Hidden
			key={secret.id}
			secret={secret}
			car={car}
			found={found.includes(secret.id)}
			onFind={onFind}
		/>
	));
}
