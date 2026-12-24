import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { BackSide, Color, type Mesh } from "three";
import { grid, mix, swell } from "./geometry";
import { noise } from "./noise";
import { HAZE, SKY, SUN, SUNLIGHT, SUN_HAZE } from "./palette";

const vertexShader = /* glsl */ `
varying vec3 vDirection;
void main() {
	vDirection = position;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	// Tout au fond : seuls les pixels laissés libres par le décor sont calculés.
	gl_Position.z = gl_Position.w * 0.99999;
}`;

const fragmentShader = /* glsl */ `
uniform vec3 haze, low, high, sunlight, warm, sun;
uniform sampler2D swell;
uniform float time;
varying vec3 vDirection;

float veil(vec2 at) {
	return texture2D(swell, at * vec2(0.045, 0.1) + time * 0.0012).r * 0.62
		+ texture2D(swell, at * vec2(0.13, 0.24) - time * 0.0008).r * 0.38;
}

void main() {
	vec3 direction = normalize(vDirection);
	float height = max(direction.y, 0.0);
	float facing = max(dot(direction, sun), 0.0);
	vec3 horizon = mix(haze, warm, pow(facing, 5.0) * 0.7);
	vec3 color = mix(horizon, low, smoothstep(0.0, 0.24, height));
	color = mix(color, high, smoothstep(0.1, 0.8, height));
	// Halo large, puis couronne et disque.
	color += sunlight * (0.2 * pow(facing, 9.0) + 0.45 * pow(facing, 90.0));
	color += sunlight * 7.0 * smoothstep(0.99955, 0.9998, facing);
	// Voiles d'altitude : le bord tourné vers le soleil est plus clair.
	vec2 plane = direction.xz / (height + 0.16);
	float thickness = veil(plane);
	float lit = clamp((thickness - veil(plane + sun.xz * 0.35)) * 4.0 + 0.6, 0.0, 1.0);
	float cloud = smoothstep(0.5, 0.74, thickness) * smoothstep(0.02, 0.2, height);
	vec3 white = mix(vec3(0.66, 0.68, 0.74), vec3(1.0, 0.93, 0.82), lit);
	color = mix(color, white, cloud * 0.7);
	gl_FragColor = vec4(color, 1.0);
	#include <tonemapping_fragment>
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
			warm: { value: new Color(SUN_HAZE) },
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
