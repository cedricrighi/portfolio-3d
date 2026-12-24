import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import {
	BufferAttribute,
	Color,
	ShaderMaterial,
	UniformsLib,
	UniformsUtils,
} from "three";
import { grid, mix, swell } from "./geometry";
import { COAST_STEPS, coastRadius } from "./layout";
import { SEA, SKY, SUN, SUNLIGHT } from "./palette";

const vertexShader = /* glsl */ `
#include <fog_pars_vertex>
attribute float shore;
varying vec3 vColor;
varying vec3 vWorld;
varying float vShore;
void main() {
	vColor = color;
	vShore = shore;
	vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
	vec4 mvPosition = viewMatrix * vec4(vWorld, 1.0);
	gl_Position = projectionMatrix * mvPosition;
	#include <fog_vertex>
}`;

const fragmentShader = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D swell;
uniform vec3 sky, sunlight, sun;
uniform float time;
varying vec3 vColor;
varying vec3 vWorld;
varying float vShore;
void main() {
	vec2 at = vWorld.xz;
	float a = texture2D(swell, at * 0.021 + time * vec2(0.006, 0.004)).r;
	float b = texture2D(swell, at * 0.047 - time * vec2(0.005, 0.009)).r;
	vec3 normal = normalize(vec3((a - 0.5) * 0.34, 1.0, (b - 0.5) * 0.34));
	vec3 view = normalize(cameraPosition - vWorld);
	float grazing = pow(1.0 - max(dot(view, normal), 0.0), 4.0);
	vec3 color = vColor * (0.86 + 0.28 * a);
	color = mix(color, sky, grazing * 0.6);
	float glint = pow(max(dot(reflect(-sun, normal), view), 0.0), 90.0);
	color += sunlight * glint * 2.4;
	// L'écume va et vient sur le sable.
	float edge = 4.2 + sin(time * 0.7 + a * 5.0) * 0.5 + (b - 0.5) * 2.2;
	float foam = smoothstep(edge, edge - 0.7, vShore) * 0.55;
	foam += smoothstep(0.5, 0.0, abs(vShore - edge - 1.9)) * smoothstep(0.45, 0.7, b) * 0.5;
	color = mix(color, vec3(0.86, 0.87, 0.83), foam);
	gl_FragColor = vec4(color, 1.0);
	#include <fog_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`;

/** Distance à la côte de chaque anneau, en mètres. */
const RINGS = [1.5, 4, 7, 11, 17, 26, 42, 75, 160, 420, 780];

function surface() {
	const geometry = grid(RINGS.length, COAST_STEPS, (row, column) => {
		const angle = (column / COAST_STEPS) * Math.PI * 2 - Math.PI;
		const out = RINGS[row];
		const radius = coastRadius(angle) + out;
		const shallow = mix(SEA.shore, SEA.shallow, (out - 2) / 12);
		return {
			point: [Math.cos(angle) * radius, -0.9, Math.sin(angle) * radius],
			color: shallow.lerp(new Color(SEA.deep), Math.min(1, out / 48)),
		};
	});
	const shore = new Float32Array(RINGS.length * COAST_STEPS);
	for (let i = 0; i < shore.length; i++)
		shore[i] = RINGS[Math.floor(i / COAST_STEPS)];
	geometry.setAttribute("shore", new BufferAttribute(shore, 1));
	return geometry;
}

/** La mer : reflets du ciel et du soleil, écume au bord. */
export default function Sea() {
	const geometry = useMemo(surface, []);
	const material = useMemo(() => {
		const sea = new ShaderMaterial({
			uniforms: UniformsUtils.merge([
				UniformsLib.fog,
				{
					sky: { value: new Color(SKY.low) },
					sunlight: { value: new Color(SUNLIGHT) },
					sun: { value: SUN.clone().normalize() },
					time: { value: 0 },
				},
			]),
			vertexShader,
			fragmentShader,
			vertexColors: true,
			fog: true,
			side: 2,
		});
		sea.uniforms.swell = { value: swell };
		return sea;
	}, []);

	useFrame(({ clock }) => {
		material.uniforms.time.value = clock.elapsedTime;
	});

	return <mesh geometry={geometry} material={material} />;
}
