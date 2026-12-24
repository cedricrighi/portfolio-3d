import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { groundAt } from "./terrain";

// À renverser : un slalom devant le garage et deux rangées au paddock.
const CONES: [number, number][] = [
	...[14, 18, 22, 26, 30, 34].map((z): [number, number] => [-59.5, z]),
	...[-38, -35, -32].map((x): [number, number] => [x, 77]),
	...[32, 35, 38].map((x): [number, number] => [x, 77]),
];

export default function Cones() {
	return CONES.map(([x, z]) => (
		<RigidBody
			key={`${x}${z}`}
			colliders={false}
			position={[x, groundAt(x, z) + 0.06, z]}
			linearDamping={0.6}
			angularDamping={0.8}
		>
			<CuboidCollider
				args={[0.28, 0.04, 0.28]}
				position={[0, 0.04, 0]}
				mass={3}
			/>
			<CuboidCollider
				args={[0.12, 0.34, 0.12]}
				position={[0, 0.42, 0]}
				mass={1}
			/>
			<mesh position={[0, 0.04, 0]} castShadow>
				<boxGeometry args={[0.56, 0.08, 0.56]} />
				<meshLambertMaterial color="#2a2c2e" />
			</mesh>
			<mesh position={[0, 0.43, 0]} castShadow>
				<cylinderGeometry args={[0.05, 0.22, 0.7, 20]} />
				<meshLambertMaterial color="#c95f2f" />
			</mesh>
			<mesh position={[0, 0.46, 0]}>
				<cylinderGeometry args={[0.112, 0.168, 0.2, 20]} />
				<meshLambertMaterial color="#e9e5db" />
			</mesh>
		</RigidBody>
	));
}
