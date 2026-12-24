import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
	AdditiveBlending,
	BufferAttribute,
	BufferGeometry,
	DynamicDrawUsage,
	type Group,
	type InstancedMesh,
	type LineSegments,
	MeshLambertMaterial,
	Object3D,
	ShaderMaterial,
} from "three";
import { useDaylight } from "./Daylight";
import { Triangles } from "./geometry";
import { LIGHTHOUSE, coastRadius } from "./layout";
import { daylight, shared } from "./light";
import { seededRandom } from "./noise";

// Ce qui bouge sans qu'on y touche : goélands, pluie et faisceau du phare.

// ——— Goélands ———

const FLOCKS = [
	{ angle: 1.7, out: 16, height: 17, birds: 6 },
	{ angle: -1.4, out: 10, height: 27, birds: 5 },
	{ angle: 0.2, out: 26, height: 20, birds: 5 },
];

/** Corps fuselé et ailes en deux segments, vus surtout d'en dessous. */
function gull() {
	const shape = new Triangles();
	const body = "#efeee9";
	shape.add([0, 0.02, 0.62], [0.09, 0, 0], [-0.09, 0, 0], body);
	shape.add([-0.09, 0, 0], [0.09, 0, 0], [0, 0.03, -0.62], body);
	shape.add([0.13, 0.02, -0.72], [-0.13, 0.02, -0.72], [0, 0.03, -0.4], body);
	for (const side of [-1, 1]) {
		const at = (x: number, z: number): [number, number, number] => [
			side * x,
			0.03,
			z,
		];
		shape.quad(
			at(0.06, 0.2),
			at(0.72, 0.3),
			at(0.72, 0.02),
			at(0.06, -0.14),
			"#c9ccce",
		);
		shape.add(at(0.72, 0.3), at(1.5, -0.12), at(0.72, 0.02), "#6d7276");
	}
	return shape.build();
}

export function Birds() {
	const mesh = useRef<InstancedMesh>(null);
	const flock = useMemo(() => {
		const random = seededRandom(91);
		return FLOCKS.flatMap(({ angle, out, height, birds }) =>
			Array.from({ length: birds }, () => ({
				angle,
				out,
				height: height + random() * 9,
				radius: 11 + random() * 17,
				speed: (0.22 + random() * 0.12) * (random() < 0.5 ? -1 : 1),
				phase: random() * 6.28,
				size: 0.85 + random() * 0.35,
			})),
		);
	}, []);
	const geometry = useMemo(gull, []);
	const material = useMemo(() => {
		const feathers = new MeshLambertMaterial({ vertexColors: true, side: 2 });
		feathers.onBeforeCompile = (shader) => {
			shader.uniforms.clock = clock;
			shader.vertexShader = shader.vertexShader
				.replace("#include <common>", "#include <common>\nuniform float clock;")
				.replace(
					"#include <begin_vertex>",
					`#include <begin_vertex>
					// Quelques battements, puis un long vol plané.
					float beat = clock * 7.0 + float(gl_InstanceID) * 2.1;
					float glide = smoothstep(-0.2, 0.5, sin(clock * 0.7 + float(gl_InstanceID)));
					float span = abs(position.x);
					transformed.y += span * mix(sin(beat - span * 0.9) * 0.55, 0.16 - span * 0.05, glide);`,
				);
		};
		return feathers;
	}, []);
	useEffect(
		() => () => {
			geometry.dispose();
			material.dispose();
		},
		[geometry, material],
	);
	const dummy = useMemo(() => new Object3D(), []);
	useFrame((_, delta) => {
		clock.value += Math.min(delta, 0.1);
		const { current } = mesh;
		if (!current) return;
		// La nuit et sous la pluie, ils sont posés ailleurs.
		current.visible = daylight.night < 0.7 && daylight.rain < 0.5;
		if (!current.visible) return;
		flock.forEach((bird, i) => {
			const drift = bird.angle + clock.value * 0.006;
			const far =
				coastRadius(Math.atan2(Math.sin(drift), Math.cos(drift))) +
				bird.out -
				14;
			const t = clock.value * bird.speed + bird.phase;
			const way = Math.sign(bird.speed);
			dummy.position.set(
				Math.cos(drift) * far + Math.cos(t) * bird.radius,
				bird.height + Math.sin(t * 1.7 + bird.phase) * 2.2,
				Math.sin(drift) * far + Math.sin(t) * bird.radius,
			);
			dummy.rotation.set(
				0,
				Math.atan2(-Math.sin(t) * way, Math.cos(t) * way),
				way * 0.38,
				"YXZ",
			);
			dummy.scale.setScalar(bird.size);
			dummy.updateMatrix();
			current.setMatrixAt(i, dummy.matrix);
		});
		current.instanceMatrix.needsUpdate = true;
	});
	return (
		<instancedMesh
			ref={mesh}
			args={[geometry, material, flock.length]}
			frustumCulled={false}
			instanceMatrix-usage={DynamicDrawUsage}
		/>
	);
}
const clock = { value: 0 };

// ——— Pluie ———

const DROPS = 1100;
const BOX = 24;

export function Rain() {
	const lines = useRef<LineSegments>(null);
	const geometry = useMemo(() => {
		const random = seededRandom(3);
		const position = new Float32Array(DROPS * 6);
		const tip = new Float32Array(DROPS * 2);
		for (let i = 0; i < DROPS; i++) {
			const at = [random() * BOX, random() * BOX, random() * BOX];
			position.set([...at, ...at], i * 6);
			tip.set([0, 1], i * 2);
		}
		const shape = new BufferGeometry();
		shape.setAttribute("position", new BufferAttribute(position, 3));
		shape.setAttribute("tip", new BufferAttribute(tip, 1));
		return shape;
	}, []);
	const material = useMemo(
		() =>
			new ShaderMaterial({
				uniforms: {
					time: { value: 0 },
					haze: shared.haze,
					ambiance: shared.ambiance,
				},
				vertexShader: /* glsl */ `
				attribute float tip;
				uniform float time;
				varying float vFade;
				void main() {
					// La même boîte de gouttes, repliée autour de la caméra.
					vec3 drop = position + vec3(time * 1.6, -time * 15.0, time * 0.7);
					drop = mod(drop - cameraPosition, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)} + cameraPosition;
					drop += vec3(-0.05, 0.5, -0.02) * tip;
					vec4 view = viewMatrix * vec4(drop, 1.0);
					vFade = smoothstep(${(BOX / 2).toFixed(1)}, 3.0, -view.z) * smoothstep(0.3, 1.5, -view.z);
					gl_Position = projectionMatrix * view;
				}`,
				fragmentShader: /* glsl */ `
				uniform vec3 haze;
				uniform vec4 ambiance;
				varying float vFade;
				void main() {
					gl_FragColor = vec4(mix(haze, vec3(1.0), 0.25), vFade * 0.34 * ambiance.z);
					#include <tonemapping_fragment>
					#include <colorspace_fragment>
				}`,
				transparent: true,
				depthWrite: false,
			}),
		[],
	);
	useEffect(
		() => () => {
			geometry.dispose();
			material.dispose();
		},
		[geometry, material],
	);
	useFrame((_, delta) => {
		if (!lines.current) return;
		lines.current.visible = daylight.rain > 0.02;
		material.uniforms.time.value += Math.min(delta, 0.1);
	});
	return (
		<lineSegments
			ref={lines}
			args={[geometry, material]}
			frustumCulled={false}
			renderOrder={3}
		/>
	);
}

// ——— Phare ———

/** Deux faisceaux opposés, plus clairs près de la lanterne. */
function beams() {
	const position: number[] = [];
	const color: number[] = [];
	const sides = 14;
	const reach = 95;
	for (const way of [-1, 1])
		for (let i = 0; i < sides; i++) {
			const rim = (k: number, far: boolean) => {
				const a = (k / sides) * Math.PI * 2;
				const radius = far ? 7 : 0.35;
				position.push(
					Math.cos(a) * radius,
					Math.sin(a) * radius * 0.7,
					way * (far ? reach : 0.8),
				);
				const light = far ? 0 : 0.085;
				color.push(light, light * 0.93, light * 0.74);
			};
			rim(i, false);
			rim(i + 1, false);
			rim(i + 1, true);
			rim(i, false);
			rim(i + 1, true);
			rim(i, true);
		}
	const geometry = new BufferGeometry();
	geometry.setAttribute(
		"position",
		new BufferAttribute(new Float32Array(position), 3),
	);
	geometry.setAttribute(
		"color",
		new BufferAttribute(new Float32Array(color), 3),
	);
	return geometry;
}

export function LighthouseBeam() {
	const head = useRef<Group>(null);
	const geometry = useMemo(beams, []);
	useEffect(() => () => geometry.dispose(), [geometry]);
	useDaylight(() => {
		if (head.current) head.current.visible = shared.ambiance.value[0] > 0.3;
	});
	useFrame((_, delta) => {
		if (head.current?.visible)
			head.current.rotation.y += Math.min(delta, 0.1) * 0.55;
	});
	return (
		<group
			ref={head}
			position={[LIGHTHOUSE.x, LIGHTHOUSE.y + 16.95, LIGHTHOUSE.z]}
			visible={false}
		>
			<mesh geometry={geometry} renderOrder={4} frustumCulled={false}>
				<meshBasicMaterial
					vertexColors
					blending={AdditiveBlending}
					transparent
					depthWrite={false}
					side={2}
					fog={false}
				/>
			</mesh>
		</group>
	);
}
