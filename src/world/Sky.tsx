import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { BackSide, Color, type Mesh } from "three";
import { grid, mix, noise, swell } from "./geometry";
import { HAZE, SKY, SUN, SUNLIGHT } from "./palette";

const vertexShader = /* glsl */ `
varying vec3 vDirection;
void main() {
	vDirection = position;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	// Tout au fond : seuls les pixels laissés libres par le décor sont calculés.
	gl_Position.z = gl_Position.w * 0.99999;
}`;

const fragmentShader = /* glsl */ `
uniform vec3 haze, low, high, sunlight, sun;
uniform sampler2D swell;
uniform float time;
varying vec3 vDirection;
void main() {
	vec3 direction = normalize(vDirection);
	float height = max(direction.y, 0.0);
	vec3 color = mix(haze, low, smoothstep(0.0, 0.2, height));
	color = mix(color, high, smoothstep(0.12, 0.75, height));
	float facing = max(dot(direction, sun), 0.0);
	color = mix(color, sunlight, 0.4 * pow(facing, 7.0) + 0.6 * pow(facing, 420.0));
	// Voiles d'altitude, étirés par le vent.
	vec2 plane = direction.xz / (height + 0.16);
	float veil = texture2D(swell, plane * vec2(0.05, 0.13) + time * 0.0007).r;
	veil += 0.5 * texture2D(swell, plane * vec2(0.17, 0.31) - time * 0.0004).r;
	float cloud = smoothstep(0.76, 1.12, veil) * smoothstep(0.03, 0.22, height);
	color = mix(color, vec3(0.93, 0.9, 0.85), cloud * 0.62);
	gl_FragColor = vec4(color, 1.0);
	#include <colorspace_fragment>
}`;

const RIDGE_STEPS = 220;

/** Bruit qui se referme après un tour complet. */
const wave = (column: number, bumps: number, seed: number) =>
	noise((column / RIDGE_STEPS) * bumps, seed, bumps);

/** Côte lointaine, noyée dans la brume. */
function ridge(radius: number, height: number, seed: number, color: string) {
	return grid(2, RIDGE_STEPS, (row, column) => {
		const angle = (column / RIDGE_STEPS) * Math.PI * 2;
		const shape =
			wave(column, 12, seed) * 0.7 +
			wave(column, 42, seed) * 0.24 +
			wave(column, 132, seed) * 0.06;
		const rise = Math.max(0, shape - 0.42) * 2 * height;
		return {
			point: [
				Math.cos(angle) * radius,
				row ? -2 : rise - 1.5,
				Math.sin(angle) * radius,
			],
			color: mix(HAZE, color, row ? 0.25 : 0.9),
		};
	});
}

export default function Sky() {
	const dome = useRef<Mesh>(null);
	const uniforms = useMemo(
		() => ({
			haze: { value: new Color(HAZE) },
			low: { value: new Color(SKY.low) },
			high: { value: new Color(SKY.high) },
			sunlight: { value: new Color(SUNLIGHT) },
			sun: { value: SUN.clone().normalize() },
			swell: { value: swell },
			time: { value: 0 },
		}),
		[],
	);
	const ridges = useMemo(
		() => [ridge(530, 92, 3, "#9fb0b7"), ridge(480, 50, 17, "#87a0a8")],
		[],
	);

	useFrame(({ clock, camera }) => {
		uniforms.time.value = clock.elapsedTime;
		dome.current?.position.copy(camera.position);
	});

	return (
		<>
			<mesh ref={dome} renderOrder={1} frustumCulled={false}>
				<sphereGeometry args={[600, 32, 20]} />
				<shaderMaterial
					args={[{ uniforms, vertexShader, fragmentShader }]}
					side={BackSide}
					depthWrite={false}
				/>
			</mesh>
			{ridges.map((geometry) => (
				<mesh key={geometry.uuid} geometry={geometry}>
					<meshBasicMaterial vertexColors fog={false} side={2} />
				</mesh>
			))}
		</>
	);
}
