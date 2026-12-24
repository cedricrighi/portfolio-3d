import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { BackSide, Color, type Mesh, MeshBasicMaterial } from "three";
import { useDaylight } from "./Daylight";
import { grid, mix, swell } from "./geometry";
import { shared } from "./light";
import { noise } from "./noise";
import { HAZE } from "./palette";

const vertexShader = /* glsl */ `
varying vec3 vDirection;
void main() {
	vDirection = position;
	gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
	// Tout au fond : seuls les pixels laissés libres par le décor sont calculés.
	gl_Position.z = gl_Position.w * 0.99999;
}`;

const fragmentShader = /* glsl */ `
uniform vec3 haze, low, high, sunlight, fogWarm, fogSun;
uniform vec4 ambiance;
uniform vec2 level;
uniform sampler2D swell;
uniform float time;
varying vec3 vDirection;

float spark(vec2 at) {
	vec2 cell = floor(at);
	float seed = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
	vec2 middle = vec2(fract(seed * 57.3), fract(seed * 91.7)) * 0.7 + 0.15;
	float size = 0.05 + 0.07 * fract(seed * 13.1);
	float blink = 0.75 + 0.25 * sin(time * (1.0 + 3.0 * fract(seed * 7.7)) + seed * 40.0);
	return step(0.8, seed) * smoothstep(size, 0.0, length(fract(at) - middle)) * blink;
}

float veil(vec2 at) {
	return texture2D(swell, at * vec2(0.045, 0.1) + time * 0.0012).r * 0.62
		+ texture2D(swell, at * vec2(0.13, 0.24) - time * 0.0008).r * 0.38;
}

void main() {
	vec3 direction = normalize(vDirection);
	float height = max(direction.y, 0.0);
	float facing = max(dot(direction, fogSun), 0.0);
	vec3 horizon = mix(haze, fogWarm, pow(facing, 5.0) * 0.7);
	vec3 color = mix(horizon, low, smoothstep(0.0, 0.24, height));
	color = mix(color, high, smoothstep(0.1, 0.8, height));
	// Halo large, puis couronne et disque.
	float night = ambiance.w;
	float clear = 1.0 - level.y;
	float glow = mix(1.0, 0.12, night) * clear;
	color += sunlight * (0.2 * pow(facing, 9.0) + 0.45 * pow(facing, 90.0)) * glow;
	color += sunlight * mix(7.0, 0.0, smoothstep(0.7, 1.0, night)) * smoothstep(0.99955, 0.9998, facing) * clear;
	if (night > 0.6) {
		// La lune, ses mers, et les étoiles qui s'effacent vers l'horizon.
		float moon = smoothstep(0.99945, 0.9996, facing);
		vec3 seas = direction - fogSun * facing;
		float shade = 0.72 + 0.4 * texture2D(swell, seas.xy * 9.0 + 0.3).r;
		float dark = smoothstep(0.7, 1.0, night) * clear;
		color = mix(color, vec3(0.93, 0.95, 1.0) * 1.7 * shade, moon * dark);
		vec2 sky = direction.xz / (0.35 + height) * 34.0;
		color += vec3(0.85, 0.92, 1.0) * (spark(sky) + 0.5 * spark(sky * 2.3 + 9.0)) * dark * smoothstep(0.06, 0.45, height) * (1.0 - moon);
	}
	// Voiles d'altitude : le bord tourné vers le soleil est plus clair.
	vec2 plane = direction.xz / (height + 0.16);
	float thickness = veil(plane);
	float lit = clamp((thickness - veil(plane + fogSun.xz * 0.35)) * 4.0 + 0.6, 0.0, 1.0);
	float cover = level.y;
	float cloud = smoothstep(0.5 - cover * 0.42, 0.74 - cover * 0.2, thickness) * smoothstep(0.02, 0.2, height);
	vec3 white = mix(vec3(0.66, 0.68, 0.74), vec3(1.0, 0.93, 0.82), lit * (1.0 - cover * 0.6));
	white = mix(white, low * 1.5 + fogWarm * 0.45 * lit, ambiance.w);
	color = mix(color, white * mix(1.0, 0.82, cover), cloud * mix(0.7, 0.92, cover) * mix(1.0, 0.5, ambiance.w));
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
			...shared,
			swell: { value: swell },
			time: { value: 0 },
		}),
		[],
	);
	const ridges = useMemo(
		() => [ridge(530, 92, 3, "#9fb0b7"), ridge(480, 50, 17, "#87a0a8")],
		[],
	);

	const far = useMemo(
		() => new MeshBasicMaterial({ vertexColors: true, fog: false, side: 2 }),
		[],
	);
	const day = useMemo(() => new Color(HAZE), []);
	useDaylight(() => {
		// Les côtes lointaines prennent la teinte de la brume du moment.
		const [r, g, b] = shared.haze.value;
		far.color.setRGB(r / day.r, g / day.g, b / day.b);
	});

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
				<mesh key={geometry.uuid} geometry={geometry} material={far} />
			))}
		</>
	);
}
