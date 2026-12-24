import { useLoader, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo } from "react";
import {
	BackSide,
	type Group,
	LatheGeometry,
	Mesh,
	MeshBasicMaterial,
	type MeshStandardMaterial,
	PMREMGenerator,
	SRGBColorSpace,
	Scene,
	SphereGeometry,
	TextureLoader,
	Vector2,
} from "three";
import { bodyGeometry } from "./bodyShape";
import { POLO, brakeTexture, paintTexture } from "./poloPaint";

const { scale, middle, ground, wheels } = POLO;
const RADIUS = wheels.radius / scale;

/** Position des roues, en mètres. L'avant est vers +Z. */
export const WHEELS = {
	front: (wheels.front - middle) / scale,
	rear: (wheels.rear - middle) / scale,
	side: 0.71,
	radius: RADIUS,
	axle: (ground - wheels.axle) / scale,
};

function tireGeometry() {
	const profile = [
		[0.2, -0.1],
		[RADIUS - 0.035, -0.105],
		[RADIUS - 0.008, -0.085],
		[RADIUS, -0.05],
		[RADIUS, 0.05],
		[RADIUS - 0.008, 0.085],
		[RADIUS - 0.035, 0.105],
		[0.2, 0.1],
	].map(([radius, x]) => new Vector2(radius, x));
	const geometry = new LatheGeometry(profile, 32);
	geometry.rotateZ(-Math.PI / 2);
	return geometry;
}

/** Ciel, mer et sable flous, pour que la peinture ait quelque chose à refléter. */
function useReflections() {
	const gl = useThree((state) => state.gl);
	const target = useMemo(() => {
		const scene = new Scene();
		const dome = (color: string, from: number, size: number) => {
			const mesh = new Mesh(
				new SphereGeometry(10, 24, 12, 0, Math.PI * 2, from, size),
				new MeshBasicMaterial({ color, side: BackSide }),
			);
			scene.add(mesh);
		};
		dome("#ffffff", 0, 0.5);
		dome("#9fdcf5", 0.5, 0.9);
		dome("#e8f7fb", 1.4, 0.16);
		dome("#7d8a80", 1.56, 1.6);
		const generator = new PMREMGenerator(gl);
		const result = generator.fromScene(scene, 0.03);
		generator.dispose();
		return result;
	}, [gl]);
	useEffect(() => () => target.dispose(), [target]);
	return target.texture;
}

export interface CarParts {
	body: RefObject<Group | null>;
	frontWheels: RefObject<(Group | null)[]>;
	spinners: RefObject<(Group | null)[]>;
	/** Peinture : son émission allume les feux au freinage. */
	paint: RefObject<MeshStandardMaterial | null>;
}

export default function PoloModel({
	parts,
	color = "#124284",
}: { parts: CarParts; color?: string }) {
	const reflections = useReflections();
	const body = useMemo(() => bodyGeometry(POLO), []);
	const tire = useMemo(tireGeometry, []);
	const paint = useMemo(() => paintTexture(color), [color]);
	const brakes = useMemo(brakeTexture, []);
	const rim = useLoader(
		TextureLoader,
		`${import.meta.env.BASE_URL}img/polo-wheel.webp`,
	);
	rim.colorSpace = SRGBColorSpace;
	rim.anisotropy = 4;
	useEffect(() => () => paint.dispose(), [paint]);

	return (
		<group>
			<group ref={parts.body}>
				<mesh geometry={body} castShadow>
					<meshStandardMaterial
						ref={parts.paint}
						map={paint}
						alphaTest={0.5}
						shadowSide={2}
						envMap={reflections}
						envMapIntensity={0.55}
						roughness={0.28}
						metalness={0.12}
						emissive="#ffffff"
						emissiveMap={brakes}
						emissiveIntensity={0}
					/>
				</mesh>
				{/* Dessous et passages de roue. */}
				<mesh position={[0, 0.44, -0.06]} castShadow>
					<boxGeometry args={[1.16, 0.36, 3.2]} />
					<meshLambertMaterial color="#0c0f13" />
				</mesh>
				{/* Becquet, dans le prolongement du toit. */}
				<mesh position={[0, 1.272, -1.57]} rotation={[-0.2, 0, 0]} castShadow>
					<boxGeometry args={[1.1, 0.03, 0.2]} />
					<meshStandardMaterial
						color="#1a1e23"
						roughness={0.35}
						envMap={reflections}
						envMapIntensity={0.12}
					/>
				</mesh>
				{[-1, 1].map((side) => (
					<group key={side} position={[side * 0.9, 0.955, 0.62]}>
						<mesh scale={[0.115, 0.075, 0.075]} castShadow>
							<sphereGeometry args={[1, 16, 10]} />
							<meshStandardMaterial
								color="#1a1e23"
								roughness={0.3}
								envMap={reflections}
								envMapIntensity={0.7}
							/>
						</mesh>
						<mesh position={[side * -0.1, -0.05, 0.02]}>
							<boxGeometry args={[0.12, 0.035, 0.07]} />
							<meshLambertMaterial color="#12161b" />
						</mesh>
					</group>
				))}
				<mesh position={[0, 1.42, -1.22]} rotation={[-0.75, 0, 0]}>
					<cylinderGeometry args={[0.006, 0.014, 0.14, 6]} />
					<meshLambertMaterial color="#12161b" />
				</mesh>
			</group>
			{[
				[-1, WHEELS.front],
				[1, WHEELS.front],
				[-1, WHEELS.rear],
				[1, WHEELS.rear],
			].map(([side, z], index) => (
				<group
					key={`${side}${z}`}
					position={[side * WHEELS.side, WHEELS.axle, z]}
					ref={(node) => {
						if (index < 2) parts.frontWheels.current[index] = node;
					}}
				>
					<group
						ref={(node) => {
							parts.spinners.current[index] = node;
						}}
					>
						<mesh geometry={tire} castShadow>
							<meshLambertMaterial color="#1b1d20" side={2} />
						</mesh>
						<mesh position={[side * 0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
							<cylinderGeometry args={[0.235, 0.235, 0.06, 24]} />
							<meshLambertMaterial color="#16181b" />
						</mesh>
						<mesh
							position={[side * 0.092, 0, 0]}
							rotation={[0, (side * Math.PI) / 2, 0]}
						>
							<circleGeometry args={[0.24, 32]} />
							<meshStandardMaterial
								map={rim}
								transparent
								alphaTest={0.4}
								roughness={0.35}
								metalness={0.2}
								envMap={reflections}
								envMapIntensity={0.6}
							/>
						</mesh>
					</group>
				</group>
			))}
		</group>
	);
}
