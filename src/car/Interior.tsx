import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const block = (width: number, height: number, depth: number, radius = 0.05) =>
	new RoundedBoxGeometry(width, height, depth, 2, radius);

const SHAPES = {
	cushion: block(0.5, 0.16, 0.5),
	back: block(0.48, 0.62, 0.15, 0.06),
	headrest: block(0.25, 0.17, 0.1, 0.045),
	bench: block(1.24, 0.16, 0.46),
	benchBack: block(1.22, 0.56, 0.14, 0.06),
	dashboard: block(1.34, 0.22, 0.42, 0.08),
	tunnel: block(0.2, 0.22, 1.0, 0.04),
	screen: block(0.26, 0.15, 0.02, 0.008),
};

const Fabric = () => <meshLambertMaterial color="#2a2f35" />;
const Plastic = () => <meshLambertMaterial color="#1a1d21" />;

/** Habitacle visible à travers les vitres. base : pied du pare-brise (m). */
export default function Interior({ base }: { base: number }) {
	const seats = base - 1.2;
	return (
		<group>
			<mesh geometry={SHAPES.dashboard} position={[0, 0.84, base - 0.22]}>
				<Plastic />
			</mesh>
			<mesh
				geometry={SHAPES.screen}
				position={[0, 0.97, base - 0.42]}
				rotation={[-0.2, 0, 0]}
			>
				<meshBasicMaterial color="#27506b" />
			</mesh>
			<mesh geometry={SHAPES.tunnel} position={[0, 0.62, seats + 0.4]}>
				<Plastic />
			</mesh>
			{/* Volant à gauche. */}
			<mesh position={[0.36, 0.89, base - 0.55]} rotation={[0.42, 0, 0]}>
				<torusGeometry args={[0.17, 0.016, 8, 24]} />
				<Plastic />
			</mesh>
			<mesh position={[0.36, 0.89, base - 0.54]} rotation={[0.42, 0, 0]}>
				<boxGeometry args={[0.3, 0.05, 0.02]} />
				<Plastic />
			</mesh>
			{[-0.36, 0.36].map((x) => (
				<group key={x} position={[x, 0, seats]}>
					<mesh geometry={SHAPES.cushion} position={[0, 0.6, 0.22]}>
						<Fabric />
					</mesh>
					<mesh
						geometry={SHAPES.back}
						position={[0, 0.88, -0.1]}
						rotation={[-0.22, 0, 0]}
					>
						<Fabric />
					</mesh>
					<mesh geometry={SHAPES.headrest} position={[0, 1.22, -0.2]}>
						<Fabric />
					</mesh>
				</group>
			))}
			<mesh geometry={SHAPES.bench} position={[0, 0.62, seats - 0.7]}>
				<Fabric />
			</mesh>
			<mesh
				geometry={SHAPES.benchBack}
				position={[0, 0.88, seats - 0.98]}
				rotation={[-0.3, 0, 0]}
			>
				<Fabric />
			</mesh>
			{[-0.38, 0.38].map((x) => (
				<mesh
					key={x}
					geometry={SHAPES.headrest}
					position={[x, 1.16, seats - 1.08]}
				>
					<Fabric />
				</mesh>
			))}
		</group>
	);
}
