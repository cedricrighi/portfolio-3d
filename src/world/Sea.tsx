import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
	BufferAttribute,
	Color,
	DataTexture,
	LinearFilter,
	RedFormat,
	ShaderMaterial,
	UniformsLib,
	UniformsUtils,
	Vector4,
} from "three";
import { grid, swell } from "./geometry";
import { coastRadius } from "./layout";
import { shared } from "./light";
import { clamp } from "./noise";
import { SEA } from "./palette";
import { CELL, GRID, SEA_LEVEL, heights } from "./terrain";

const vertexShader = /* glsl */ `
#include <fog_pars_vertex>
attribute float shore;
varying vec3 vWorld;
varying float vShore;
void main() {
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
uniform sampler2D relief;
uniform vec4 area;
uniform vec3 near, shallow, deep, low, sunlight;
uniform vec4 ambiance;
uniform vec2 level;
uniform float time;
varying vec3 vWorld;
varying float vShore;
void main() {
	vec2 at = vWorld.xz;
	float a = texture2D(swell, at * 0.021 + time * vec2(0.006, 0.004)).r;
	float b = texture2D(swell, at * 0.047 - time * vec2(0.005, 0.009)).r;
	float c = texture2D(swell, at * 0.13 + time * vec2(0.012, -0.007)).r;
	vec3 normal = normalize(vec3((a - 0.5) * 0.3 + (c - 0.5) * 0.14, 1.0, (b - 0.5) * 0.3 + (c - 0.5) * 0.1));
	vec3 view = normalize(cameraPosition - vWorld);

	// La vraie profondeur, lue dans le relief de l'île.
	float bottom = texture2D(relief, (at - area.xy) / area.zw).r * 8.0 - 3.7;
	float depth = max(${(SEA_LEVEL).toFixed(2)} - bottom, 0.0);
	float offshore = smoothstep(6.0, 62.0, vShore);
	vec3 color = mix(near, shallow, smoothstep(0.1, 2.3, depth));
	color = mix(color, deep, offshore);
	color *= (0.84 + 0.32 * a) * mix(level.x, 1.0, 0.04);

	float grazing = 0.03 + 0.97 * pow(1.0 - max(dot(view, normal), 0.0), 5.0);
	color = mix(color, low, grazing * 0.72);
	float glint = pow(max(dot(reflect(-fogSun, normal), view), 0.0), 110.0);
	color += sunlight * glint * mix(2.6, 0.9, ambiance.w) * (1.0 - level.y);
	// Les gouttes piquent la surface.
	color += level.x * 0.12 * ambiance.z * smoothstep(0.72, 0.8, texture2D(swell, at * 0.9 + time * 0.9).r);

	// L'écume va et vient là où l'eau est la plus fine.
	float edge = 0.34 + sin(time * 0.7 + a * 6.0) * 0.1 + (b - 0.5) * 0.4;
	float foam = smoothstep(edge, edge - 0.16, depth) * 0.75;
	foam += smoothstep(0.13, 0.0, abs(depth - edge - 0.42)) * smoothstep(0.44, 0.68, b) * 0.5;
	color = mix(color, vec3(0.88, 0.88, 0.84) * mix(level.x, 1.0, 0.05), min(foam, 0.85) * (1.0 - offshore));
	gl_FragColor = vec4(color, 1.0);
	#include <fog_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`;

/** Rayon de chaque anneau. Le premier passe sous l'île, pour la calanque. */
const RINGS = [58, 95, 120, 142, 165, 195, 250, 400, 780];
const STEPS = 96;

function surface() {
	const white = new Color("white");
	const shore = new Float32Array(RINGS.length * STEPS);
	const geometry = grid(RINGS.length, STEPS, (row, column) => {
		const angle = (column / STEPS) * Math.PI * 2 - Math.PI;
		const radius = RINGS[row];
		shore[row * STEPS + column] = radius - coastRadius(angle);
		return {
			point: [Math.cos(angle) * radius, SEA_LEVEL, Math.sin(angle) * radius],
			color: white,
		};
	});
	geometry.setAttribute("shore", new BufferAttribute(shore, 1));
	return geometry;
}

/** Le relief en image, pour que l'eau connaisse sa profondeur. */
function reliefTexture() {
	const data = new Uint8Array(heights.length);
	heights.forEach((height, i) => {
		data[i] = Math.round(clamp((height + 3.7) / 8) * 255);
	});
	const texture = new DataTexture(data, GRID.columns, GRID.rows, RedFormat);
	texture.unpackAlignment = 1;
	texture.minFilter = LinearFilter;
	texture.magFilter = LinearFilter;
	texture.needsUpdate = true;
	return texture;
}

/** La mer : couleur selon la profondeur, reflets du ciel et du soleil, écume. */
export default function Sea() {
	const geometry = useMemo(surface, []);
	const material = useMemo(() => {
		const sea = new ShaderMaterial({
			uniforms: UniformsUtils.merge([
				UniformsLib.fog,
				{
					near: { value: new Color(SEA.shore) },
					shallow: { value: new Color(SEA.shallow) },
					deep: { value: new Color(SEA.deep) },
					area: {
						value: new Vector4(
							GRID.left - CELL / 2,
							GRID.top - CELL / 2,
							GRID.columns * CELL,
							GRID.rows * CELL,
						),
					},
					time: { value: 0 },
				},
			]),
			vertexShader,
			fragmentShader,
			fog: true,
			side: 2,
		});
		Object.assign(sea.uniforms, shared);
		sea.uniforms.swell = { value: swell };
		sea.uniforms.relief = { value: reliefTexture() };
		return sea;
	}, []);
	useEffect(
		() => () => {
			material.uniforms.relief.value.dispose();
			material.dispose();
			geometry.dispose();
		},
		[material, geometry],
	);

	// Au temps réel, pas au nombre d'images : la houle garde son rythme.
	useFrame((_, delta) => {
		material.uniforms.time.value += Math.min(delta, 0.1);
	});

	return <mesh geometry={geometry} material={material} />;
}
