import { useEffect, useMemo } from "react";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Builder } from "../world/Builder";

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

const Fabric = () => <meshLambertMaterial color="#3a4048" emissive="#23282e" />;
const Plastic = () => (
	<meshLambertMaterial color="#2a2e34" emissive="#1c2025" />
);

/** Combiné, aérateurs, contre-portes, rétroviseur : un seul maillage. */
function cockpit() {
	const b = new Builder();
	const dark = "#22262b";
	const trim = "#8f979e";
	const lit = "#4f93bd";
	// Casquette et combiné numérique, face au conducteur.
	b.box([0.36, 0.93, -0.36], [0.42, 0.13, 0.16], dark, [0.94, 0.8]);
	b.box([0.36, 0.945, -0.446], [0.34, 0.095, 0.01], "#0d1a24");
	for (const x of [0.27, 0.45]) {
		b.box([x, 0.955, -0.4525], [0.07, 0.007, 0.002], lit);
		b.box([x, 0.982, -0.4525], [0.045, 0.026, 0.002], "#dfe7ec");
		b.box([x, 1.022, -0.4525], [0.07, 0.004, 0.002], lit);
	}
	b.box([0.36, 0.975, -0.4525], [0.05, 0.03, 0.002], lit);
	// Filet et aérateurs sur toute la largeur.
	b.box([0, 0.875, -0.436], [1.32, 0.008, 0.01], trim);
	for (const x of [-0.58, -0.17, 0.12, 0.62])
		for (let i = 0; i < 3; i++)
			b.box([x, 0.888 + i * 0.016, -0.438], [0.15, 0.007, 0.012], "#4a5057");
	b.box([-0.36, 0.78, -0.436], [0.42, 0.075, 0.012], "#2d3238");
	// Écran central : une carte et sa barre.
	b.box([0, 0.905, -0.436], [0.02, 0.11, 0.02], dark);
	// Levier et accoudoir.
	b.box([0, 0.73, -0.72], [0.045, 0.11, 0.05], "#4a5057", [0.7, 0.7]);
	b.box([0, 0.73, -1.12], [0.16, 0.08, 0.3], "#30353b");
	for (const side of [-1, 1]) {
		b.box([side * 0.74, 0.5, -1.05], [0.05, 0.38, 1.35], "#2a2f35");
		b.box([side * 0.7, 0.78, -1.0], [0.07, 0.035, 0.6], "#3f454c");
		b.box([side * 0.708, 0.845, -0.8], [0.012, 0.02, 0.13], trim);
	}
	// Rétroviseur intérieur.
	b.box([0, 1.17, -0.7], [0.23, 0.065, 0.025], dark);
	b.box([0, 1.176, -0.7145], [0.212, 0.052, 0.003], "#8fa3ae");
	return b.build();
}

/** Habitacle visible à travers les vitres. base : pied du pare-brise (m). */
export default function Interior({ base }: { base: number }) {
	const seats = base - 1.2;
	const details = useMemo(cockpit, []);
	useEffect(() => () => details.dispose(), [details]);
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
				<torusGeometry args={[0.172, 0.017, 10, 36]} />
				<Plastic />
			</mesh>
			<mesh position={[0.36, 0.89, base - 0.54]} rotation={[0.42, 0, 0]}>
				<boxGeometry args={[0.32, 0.038, 0.02]} />
				<Plastic />
			</mesh>
			<mesh position={[0.36, 0.83, base - 0.565]} rotation={[0.42, 0, 0]}>
				<boxGeometry args={[0.036, 0.13, 0.018]} />
				<Plastic />
			</mesh>
			<mesh
				position={[0.36, 0.888, base - 0.55]}
				rotation={[0.42 + Math.PI / 2, 0, 0]}
			>
				<cylinderGeometry args={[0.062, 0.066, 0.034, 24]} />
				<Plastic />
			</mesh>
			<mesh geometry={details} position={[0, 0, base]}>
				<meshLambertMaterial vertexColors emissive="#23282e" />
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
