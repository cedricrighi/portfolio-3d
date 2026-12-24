import { useLoader, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo } from "react";
import {
	BackSide,
	type BufferGeometry,
	type Group,
	LatheGeometry,
	Mesh,
	MeshBasicMaterial,
	type MeshStandardMaterial,
	PMREMGenerator,
	SRGBColorSpace,
	Scene,
	SphereGeometry,
	type Texture,
	TextureLoader,
	Vector2,
	type WebGLRenderer,
} from "three";
import { bodyGeometry } from "./bodyShape";
import { type CarId, type CarSpec, LIGHTS, type Look, wheelsOf } from "./cars";
import { area, atlas, mirrored } from "./paint";
import { drawRim } from "./rims";

const bodies = new Map<CarId, BufferGeometry>();
function bodyOf({ id, shape }: CarSpec) {
	const known = bodies.get(id);
	if (known) return known;
	const body = bodyGeometry(shape);
	bodies.set(id, body);
	return body;
}

const tires = new Map<number, BufferGeometry>();
function tireGeometry(radius: number) {
	const known = tires.get(radius);
	if (known) return known;
	const profile = [
		[radius * 0.65, -0.1],
		[radius - 0.035, -0.105],
		[radius - 0.008, -0.085],
		[radius, -0.05],
		[radius, 0.05],
		[radius - 0.008, 0.085],
		[radius - 0.035, 0.105],
		[radius * 0.65, 0.1],
	].map(([r, x]) => new Vector2(r, x));
	const geometry = new LatheGeometry(profile, 32);
	geometry.rotateZ(-Math.PI / 2);
	tires.set(radius, geometry);
	return geometry;
}

const skies = new WeakMap<WebGLRenderer, Texture>();

/** Ciel, mer et sable flous, pour que la peinture ait quelque chose à refléter. */
function reflectionsFor(gl: WebGLRenderer) {
	const known = skies.get(gl);
	if (known) return known;
	const scene = new Scene();
	for (const [color, from, size] of [
		["#ffffff", 0, 0.5],
		["#9fdcf5", 0.5, 0.9],
		["#e8f7fb", 1.4, 0.16],
		["#7d8a80", 1.56, 1.6],
	] as const)
		scene.add(
			new Mesh(
				new SphereGeometry(10, 24, 12, 0, Math.PI * 2, from, size),
				new MeshBasicMaterial({ color, side: BackSide }),
			),
		);
	const generator = new PMREMGenerator(gl);
	const { texture } = generator.fromScene(scene, 0.03);
	generator.dispose();
	skies.set(gl, texture);
	return texture;
}

export interface CarParts {
	body: RefObject<Group | null>;
	frontWheels: RefObject<(Group | null)[]>;
	spinners: RefObject<(Group | null)[]>;
	/** Peinture : son émission allume les feux au freinage. */
	paint: RefObject<MeshStandardMaterial | null>;
}

interface CarModelProps {
	spec: CarSpec;
	look: Look;
	/** Absent pour une voiture exposée, qui ne bouge pas. */
	parts?: CarParts;
	textureSize?: number;
}

export default function CarModel({
	spec,
	look,
	parts,
	textureSize = 2048,
}: CarModelProps) {
	const gl = useThree((state) => state.gl);
	const reflections = useMemo(() => reflectionsFor(gl), [gl]);
	const wheels = useMemo(() => wheelsOf(spec), [spec]);
	const tire = tireGeometry(wheels.radius);
	const { color, rim: rimId } = look;
	const lights = LIGHTS[look.lights].value;

	const paint = useMemo(
		() =>
			atlas(spec.shape, textureSize, color, (pen, view) =>
				spec.views[view](pen, lights),
			),
		[spec, textureSize, color, lights],
	);
	useEffect(() => () => paint.dispose(), [paint]);

	const brakes = useMemo(
		() =>
			atlas(spec.shape, 512, "#000000", (pen, view) => {
				if (view === "side") area(pen, spec.brakes.side, "#ff2a1e");
				if (view === "rear")
					mirrored(pen, () => area(pen, spec.brakes.rear, "#ff2a1e"));
			}),
		[spec],
	);
	useEffect(() => () => brakes.dispose(), [brakes]);

	const original = useLoader(
		TextureLoader,
		`${import.meta.env.BASE_URL}img/polo-wheel.webp`,
	);
	original.colorSpace = SRGBColorSpace;
	original.anisotropy = 4;
	const drawn = useMemo(
		() => (rimId === "origine" ? null : drawRim(rimId)),
		[rimId],
	);
	useEffect(() => () => drawn?.dispose(), [drawn]);

	const { scale, middle, ground } = spec.shape;
	const place = ({ at, y }: { at: number; y: number }) => ({
		y: (ground - y) / scale,
		z: (at - middle) / scale,
	});
	const mirror = place(spec.mirrors);
	const spoiler = place(spec.spoiler);
	const antenna = spec.antenna && place(spec.antenna);
	const rimSize = wheels.radius * 0.79;

	return (
		<group>
			<group ref={parts?.body}>
				<mesh geometry={bodyOf(spec)} castShadow>
					<meshStandardMaterial
						ref={parts?.paint}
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
				<mesh position={[0, 0.44, (wheels.front + wheels.rear) / 2]} castShadow>
					<boxGeometry
						args={[
							spec.shape.halfWidth * 2 - 0.52,
							0.36,
							wheels.front - wheels.rear + 0.66,
						]}
					/>
					<meshLambertMaterial color="#0c0f13" />
				</mesh>
				<mesh
					position={[0, spoiler.y, spoiler.z]}
					rotation={[spec.spoiler.tilt, 0, 0]}
					castShadow
				>
					<boxGeometry args={[spec.spoiler.width, 0.03, 0.2]} />
					<meshStandardMaterial
						color={spec.spoiler.color ?? color}
						roughness={0.35}
						envMap={reflections}
						envMapIntensity={0.15}
					/>
				</mesh>
				{[-1, 1].map((side) => (
					<group
						key={side}
						position={[side * spec.mirrors.x, mirror.y, mirror.z]}
					>
						<mesh scale={[0.115, 0.075, 0.075]} castShadow>
							<sphereGeometry args={[1, 16, 10]} />
							<meshStandardMaterial
								color={spec.mirrors.color ?? color}
								roughness={0.3}
								envMap={reflections}
								envMapIntensity={0.6}
							/>
						</mesh>
						<mesh position={[side * -0.1, -0.05, 0.02]}>
							<boxGeometry args={[0.12, 0.035, 0.07]} />
							<meshLambertMaterial color="#12161b" />
						</mesh>
					</group>
				))}
				{antenna && (
					<mesh position={[0, antenna.y, antenna.z]} rotation={[-0.75, 0, 0]}>
						<cylinderGeometry args={[0.006, 0.014, 0.14, 6]} />
						<meshLambertMaterial color="#12161b" />
					</mesh>
				)}
			</group>
			{[
				[-1, wheels.front],
				[1, wheels.front],
				[-1, wheels.rear],
				[1, wheels.rear],
			].map(([side, z], index) => (
				<group
					key={`${side}${z > 0}`}
					position={[side * wheels.side, wheels.axle, z]}
					ref={(node) => {
						if (parts && index < 2) parts.frontWheels.current[index] = node;
					}}
				>
					<group
						ref={(node) => {
							if (parts) parts.spinners.current[index] = node;
						}}
					>
						<mesh geometry={tire} castShadow>
							<meshLambertMaterial color="#1b1d20" side={2} />
						</mesh>
						<mesh position={[side * 0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
							<cylinderGeometry
								args={[rimSize - 0.005, rimSize - 0.005, 0.06, 24]}
							/>
							<meshLambertMaterial color="#121417" />
						</mesh>
						<mesh
							position={[side * 0.092, 0, 0]}
							rotation={[0, (side * Math.PI) / 2, 0]}
						>
							<circleGeometry args={[rimSize, 32]} />
							<meshStandardMaterial
								key={rimId}
								map={drawn ?? original}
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
