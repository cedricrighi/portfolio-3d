import { type RefObject, useEffect, useMemo } from "react";
import {
	type BufferGeometry,
	CanvasTexture,
	ExtrudeGeometry,
	type Group,
	LatheGeometry,
	type MeshStandardMaterial,
	Shape,
	type Texture,
	Vector2,
} from "three";
import Cockpit from "./Cockpit";
import Interior from "./Interior";
import { bodyGeometry, flankAt } from "./bodyShape";
import { type CarId, type CarSpec, LIGHTS, type Look, wheelsOf } from "./cars";
import type { CarDynamics } from "./handling";
import {
	BLACK,
	type Layer,
	area,
	atlas,
	mirrored,
	plateTexture,
} from "./paint";
import { useReflections } from "./reflections";
import { RIM_COLORS, rimGeometry } from "./rims";

const bodies = new Map<CarId, BufferGeometry>();
function bodyOf({ id, shape }: CarSpec) {
	const known = bodies.get(id);
	if (known) return known;
	const body = bodyGeometry(shape);
	bodies.set(id, body);
	return body;
}

const linings = new Map<CarId, BufferGeometry>();
/** Caisse, vu de l'intérieur : sans le dessous, qui passerait devant les roues. */
function liningOf(spec: CarSpec) {
	const known = linings.get(spec.id);
	if (known) return known;
	const body = bodyOf(spec);
	const lining = body.clone();
	const height = body.getAttribute("position");
	const corners = body.index
		? Array.from(body.index.array)
		: Array.from({ length: height.count }, (_, i) => i);
	const kept: number[] = [];
	for (let i = 0; i < corners.length; i += 3) {
		const face = corners.slice(i, i + 3);
		if (face.every((corner) => height.getY(corner) > 0.34)) kept.push(...face);
	}
	lining.setIndex(kept);
	lining.clearGroups();
	linings.set(spec.id, lining);
	return lining;
}

const tires = new Map<number, BufferGeometry>();
function tireGeometry(radius: number) {
	const known = tires.get(radius);
	if (known) return known;
	const profile = [
		[radius * 0.755, -0.1],
		[radius - 0.035, -0.105],
		[radius - 0.008, -0.085],
		[radius, -0.055],
		[radius, -0.036],
		[radius - 0.008, -0.034],
		[radius - 0.008, -0.026],
		[radius, -0.024],
		[radius, -0.006],
		[radius - 0.008, -0.004],
		[radius - 0.008, 0.004],
		[radius, 0.006],
		[radius, 0.024],
		[radius - 0.008, 0.026],
		[radius - 0.008, 0.034],
		[radius, 0.036],
		[radius, 0.055],
		[radius - 0.008, 0.085],
		[radius - 0.035, 0.105],
		[radius * 0.755, 0.1],
	].map(([r, x]) => new Vector2(r, x));
	const geometry = new LatheGeometry(profile, 32);
	geometry.rotateZ(-Math.PI / 2);
	tires.set(radius, geometry);
	return geometry;
}

const spoilers = new Map<CarId, BufferGeometry>();

/** Becquet : dans la ligne du toit, bord de fuite légèrement creusé. */
function spoilerGeometry({ id, spoiler: { width, length } }: CarSpec) {
	const known = spoilers.get(id);
	if (known) return known;
	const half = width / 2;
	const shape = new Shape();
	shape.moveTo(-half + 0.05, 0.05);
	shape.lineTo(half - 0.05, 0.05);
	shape.lineTo(half, -length * 0.55);
	shape.lineTo(half - 0.04, -length);
	shape.quadraticCurveTo(0, -length + 0.07, -half + 0.04, -length);
	shape.lineTo(-half, -length * 0.55);
	shape.closePath();
	const geometry = new ExtrudeGeometry(shape, {
		depth: 0.014,
		bevelEnabled: true,
		bevelSize: 0.01,
		bevelThickness: 0.009,
		bevelSegments: 2,
		curveSegments: 12,
	});
	geometry.rotateX(Math.PI / 2);
	spoilers.set(id, geometry);
	return geometry;
}

let sharedPlate: Texture | null = null;
const plateFor = () => {
	sharedPlate ??= plateTexture();
	return sharedPlate;
};

let sharedShadow: Texture | null = null;
/** Ombre douce sous la caisse, qui pose la voiture au sol. */
function contactShadow() {
	if (sharedShadow) return sharedShadow;
	const canvas = document.createElement("canvas");
	canvas.width = 128;
	canvas.height = 256;
	const ctx = canvas.getContext("2d");
	if (ctx) {
		ctx.filter = "blur(13px)";
		ctx.fillStyle = "rgb(8 10 16 / 82%)";
		ctx.beginPath();
		ctx.roundRect(32, 36, 64, 184, 22);
		ctx.fill();
	}
	sharedShadow = new CanvasTexture(canvas);
	return sharedShadow;
}

const sharkFin = (() => {
	const shape = new Shape();
	shape.moveTo(0.09, 0);
	shape.quadraticCurveTo(-0.01, 0.05, -0.06, 0.075);
	shape.lineTo(-0.08, 0);
	shape.closePath();
	const geometry = new ExtrudeGeometry(shape, {
		depth: 0.012,
		bevelSize: 0.008,
		bevelThickness: 0.01,
		bevelSegments: 2,
	});
	geometry.translate(0, 0, -0.006);
	return geometry.rotateY(-Math.PI / 2);
})();

export interface CarParts {
	body: RefObject<Group | null>;
	/** Avant gauche, avant droite, arrière gauche, arrière droite. */
	hubs: RefObject<(Group | null)[]>;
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
	/** Vue du volant : l'habitacle détaillé, animé par la voiture. */
	aboard?: RefObject<CarDynamics>;
}

export default function CarModel({
	spec,
	look,
	parts,
	aboard,
	textureSize = 2048,
}: CarModelProps) {
	const reflections = useReflections();
	const wheels = useMemo(() => wheelsOf(spec), [spec]);
	const { color, rim } = look;
	const lights = LIGHTS[look.lights].value;

	const paint = useMemo(
		() =>
			atlas(spec.shape, textureSize, color, "color", (pen, view) =>
				spec.views[view](pen, lights),
			),
		[spec, textureSize, color, lights],
	);
	useEffect(() => () => paint.dispose(), [paint]);

	// Matières, relief et feux ne dépendent pas de la couleur choisie.
	const fixed = useMemo(() => {
		const layer = (name: Layer) =>
			atlas(spec.shape, textureSize / 2, "", name, (pen, view) =>
				spec.views[view](pen, "#ffffff"),
			);
		return {
			glass: layer("glass"),
			surface: layer("surface"),
			bump: layer("bump"),
			brakes: atlas(spec.shape, 512, "#000000", "color", (pen, view) => {
				if (view === "side") area(pen, spec.brakes.side, "#ff2a1e");
				if (view === "rear")
					mirrored(pen, () => area(pen, spec.brakes.rear, "#ff2a1e"));
			}),
		};
	}, [spec, textureSize]);
	useEffect(
		() => () => {
			for (const texture of Object.values(fixed)) texture.dispose();
		},
		[fixed],
	);

	const { scale, middle, ground, halfWidth, top } = spec.shape;
	const windscreenBase = (spec.windscreen - middle) / scale;
	const place = ({ at, y }: { at: number; y: number }) => ({
		y: (ground - y) / scale,
		z: (at - middle) / scale,
	});
	const mirror = place(spec.mirrors);
	const spoiler = place(spec.spoiler);
	const antenna = place(spec.antenna);
	const tail = (top[0][0] - middle) / scale;
	const nose = (top[top.length - 1][0] - middle) / scale;
	const rimSize = wheels.radius * 0.76;

	const bodyPaint = (
		<meshStandardMaterial
			color={color}
			roughness={0.32}
			metalness={0.22}
			envMap={reflections}
			envMapIntensity={0.6}
		/>
	);

	return (
		<group>
			<mesh
				position={[0, 0.062, (wheels.front + wheels.rear) / 2]}
				rotation={[-Math.PI / 2, 0, 0]}
				renderOrder={1}
			>
				<planeGeometry args={[halfWidth * 2 + 0.9, (nose - tail) * 1.2]} />
				<meshBasicMaterial
					map={contactShadow()}
					transparent
					depthWrite={false}
				/>
			</mesh>
			<group ref={parts?.body}>
				<mesh geometry={bodyOf(spec)} castShadow>
					<meshPhysicalMaterial
						key={reflections.uuid}
						ref={parts?.paint}
						map={paint}
						alphaTest={0.5}
						shadowSide={2}
						envMap={reflections}
						envMapIntensity={1.05}
						roughnessMap={fixed.surface}
						roughness={1}
						metalnessMap={fixed.surface}
						metalness={1}
						bumpMap={fixed.bump}
						bumpScale={1.1}
						clearcoat={1}
						clearcoatRoughness={0.05}
						emissive="#ffffff"
						emissiveMap={fixed.brakes}
						emissiveIntensity={0}
					/>
				</mesh>
				{/* Garnitures : l'intérieur de la caisse, vu à travers les vitres. */}
				<mesh geometry={liningOf(spec)} visible={!aboard}>
					<meshLambertMaterial
						map={paint}
						color="#1b1f23"
						emissive="#2b3036"
						alphaTest={0.5}
						side={1}
					/>
				</mesh>
				{aboard ? (
					<Cockpit spec={spec} paint={color} dynamics={aboard} />
				) : (
					<Interior base={windscreenBase} />
				)}
				<mesh geometry={bodyOf(spec)} renderOrder={2}>
					<meshStandardMaterial
						key={reflections.uuid}
						map={fixed.glass}
						transparent
						depthWrite={false}
						roughness={0.07}
						metalness={0.1}
						envMap={reflections}
						envMapIntensity={0.9}
					/>
				</mesh>
				{/* Dessous et passages de roue. */}
				<mesh position={[0, 0.44, (wheels.front + wheels.rear) / 2]} castShadow>
					<boxGeometry
						args={[
							halfWidth * 2 - 0.52,
							0.36,
							wheels.front - wheels.rear + 0.92,
						]}
					/>
					<meshLambertMaterial color="#0c0f13" />
				</mesh>
				{[wheels.front, wheels.rear].map((z) => (
					<mesh key={z} position={[0, 0.63, z]}>
						<boxGeometry args={[halfWidth * 2 - 0.5, 0.18, 0.7]} />
						<meshLambertMaterial color="#0c0f13" />
					</mesh>
				))}
				<mesh
					geometry={spoilerGeometry(spec)}
					position={[0, spoiler.y, spoiler.z]}
					rotation={[-spec.spoiler.tilt, 0, 0]}
					castShadow
				>
					{bodyPaint}
				</mesh>
				{spec.antenna.kind === "requin" ? (
					<mesh geometry={sharkFin} position={[0, antenna.y, antenna.z]}>
						{bodyPaint}
					</mesh>
				) : (
					<mesh
						position={[0, antenna.y + 0.05, antenna.z - 0.05]}
						rotation={[-0.85, 0, 0]}
					>
						<cylinderGeometry args={[0.004, 0.01, 0.17, 6]} />
						<meshLambertMaterial color={BLACK} />
					</mesh>
				)}
				{(["front", "rear"] as const).map((end) => {
					const front = end === "front";
					return (
						<group
							key={end}
							position={[
								0,
								(ground - spec.plates[end]) / scale,
								front ? nose + 0.026 : tail - 0.026,
							]}
							rotation={[0, front ? 0 : Math.PI, 0]}
						>
							<mesh>
								<boxGeometry args={[0.53, 0.118, 0.018]} />
								<meshLambertMaterial color={BLACK} />
							</mesh>
							<mesh position={[0, 0, 0.0095]}>
								<planeGeometry args={[0.52, 0.11]} />
								<meshStandardMaterial map={plateFor()} roughness={0.35} />
							</mesh>
						</group>
					);
				})}
				{spec.exhausts?.x.map((x) => (
					<mesh
						key={x}
						position={[x, spec.exhausts?.y ?? 0, tail + 0.06]}
						rotation={[Math.PI / 2, 0, 0]}
						scale={
							spec.exhausts?.kind === "rectangle"
								? [1.5, 1, 0.75]
								: [0.62, 1, 0.62]
						}
					>
						<cylinderGeometry
							args={[
								0.052,
								0.052,
								0.12,
								spec.exhausts?.kind === "rectangle" ? 6 : 16,
								1,
								true,
							]}
						/>
						<meshStandardMaterial
							color={spec.exhausts?.color}
							side={2}
							roughness={0.25}
							metalness={0.8}
							envMap={reflections}
						/>
						<mesh position={[0, 0.02, 0]}>
							<cylinderGeometry args={[0.05, 0.05, 0.01, 16]} />
							<meshBasicMaterial color="#050607" />
						</mesh>
					</mesh>
				))}
				{[-1, 1].map((side) => (
					<group key={side}>
						{spec.handles.map((handle) => {
							const { y, z } = place(handle);
							return (
								<mesh
									key={handle.at}
									position={[
										side * (flankAt(spec.shape, y) + 0.012),
										y + 0.006,
										z,
									]}
									rotation={[Math.PI / 2, 0, 0]}
									scale={[0.55, 1, 0.9]}
								>
									<capsuleGeometry args={[0.02, 0.15, 3, 8]} />
									{bodyPaint}
								</mesh>
							);
						})}
						<group position={[side * spec.mirrors.x, mirror.y, mirror.z]}>
							{/* Coque arrondie vers l'avant, glace vers l'arrière. */}
							<mesh
								scale={[0.12, 0.075, 0.1]}
								rotation={[Math.PI / 2, 0, 0]}
								castShadow
							>
								<sphereGeometry
									args={[1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]}
								/>
								<meshStandardMaterial
									color={spec.mirrors.color ?? color}
									side={2}
									roughness={0.3}
									envMap={reflections}
									envMapIntensity={0.6}
								/>
							</mesh>
							<mesh rotation={[0, Math.PI, 0]} scale={[0.115, 0.095, 1]}>
								<circleGeometry args={[1, 20]} />
								<meshStandardMaterial
									color="#7d8e9a"
									roughness={0.05}
									metalness={0.9}
									envMap={reflections}
								/>
							</mesh>
							<mesh position={[side * -0.1, -0.055, 0.03]}>
								<boxGeometry args={[0.13, 0.035, 0.07]} />
								<meshLambertMaterial color={BLACK} />
							</mesh>
						</group>
					</group>
				))}
			</group>
			{[
				[1, wheels.front],
				[-1, wheels.front],
				[1, wheels.rear],
				[-1, wheels.rear],
			].map(([side, z], index) => (
				<group
					key={`${side}${z > 0}`}
					position={[side * wheels.side, wheels.axle, z]}
					ref={(node) => {
						if (parts) parts.hubs.current[index] = node;
					}}
				>
					{/* L'étrier ne tourne pas avec la roue. */}
					<mesh
						position={[side * 0.035, 0.05, z > 0 ? -0.125 : 0.125]}
						rotation={[z > 0 ? 0.4 : -0.4, 0, 0]}
					>
						<boxGeometry args={[0.05, 0.15, 0.065]} />
						<meshLambertMaterial color={spec.calipers} />
					</mesh>
					<group
						ref={(node) => {
							if (parts) parts.spinners.current[index] = node;
						}}
					>
						<mesh geometry={tireGeometry(wheels.radius)} castShadow>
							<meshLambertMaterial color="#1b1d20" side={2} />
						</mesh>
						<mesh
							position={[side * -0.02, 0, 0]}
							rotation={[0, 0, Math.PI / 2]}
						>
							<cylinderGeometry args={[rimSize, rimSize, 0.02, 24]} />
							<meshLambertMaterial color="#0b0d10" />
						</mesh>
						<mesh
							position={[side * 0.012, 0, 0]}
							rotation={[0, 0, Math.PI / 2]}
						>
							<cylinderGeometry
								args={[rimSize * 0.64, rimSize * 0.64, 0.018, 28]}
							/>
							<meshStandardMaterial
								color="#80868c"
								roughness={0.4}
								metalness={0.6}
								envMap={reflections}
							/>
						</mesh>
						<mesh
							geometry={rimGeometry(rim, rimSize)}
							position={[side * 0.068, 0, 0]}
							rotation={[0, side > 0 ? 0 : Math.PI, 0]}
						>
							{[RIM_COLORS[rim].face, RIM_COLORS[rim].edge].map(
								(tint, material) => (
									<meshStandardMaterial
										key={material ? "tranche" : "face"}
										attach={`material-${material}`}
										color={tint}
										roughness={0.26}
										metalness={0.85}
										envMap={reflections}
										envMapIntensity={1}
									/>
								),
							)}
						</mesh>
					</group>
				</group>
			))}
		</group>
	);
}
