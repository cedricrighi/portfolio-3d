import {
	DataTexture,
	LinearFilter,
	LinearMipmapLinearFilter,
	MeshLambertMaterial,
	type MeshLambertMaterialParameters,
	RepeatWrapping,
} from "three";
import { asphalt, grain, swell } from "./geometry";
import { shared } from "./light";
import { noise, seededRandom } from "./noise";

// Les matières du sol, de près : grains et rides du sable, brins d'herbe, fissures
// de la roche, gravillons et reprises du bitume. Tout vient d'une seule texture,
// dont chaque canal porte un motif.

const SIZE = 512;

/**
 * Rouge : grains. Vert : rides laissées par le vent. Bleu : brins couchés.
 * Alpha : écailles et fissures de la roche.
 */
function patterns() {
	const data = new Uint8Array(SIZE * SIZE * 4);
	const random = seededRandom(77);
	const blades = new Float32Array(SIZE * SIZE);
	for (let i = 0; i < 9000; i++) {
		// Un brin : quelques pixels alignés, plus clairs vers la pointe.
		const [x, y] = [random() * SIZE, random() * SIZE];
		const turn = random() * Math.PI * 2;
		const length = 7 + random() * 11;
		const light = 0.35 + random() * 0.65;
		for (let k = 0; k < length; k++) {
			const px = Math.floor(x + Math.cos(turn) * k + SIZE) % SIZE;
			const py = Math.floor(y + Math.sin(turn) * k + SIZE) % SIZE;
			blades[py * SIZE + px] = light * (0.55 + (0.45 * k) / length);
		}
	}
	for (let y = 0; y < SIZE; y++)
		for (let x = 0; x < SIZE; x++) {
			const [u, v] = [x / SIZE, y / SIZE];
			const speck = random() * 0.6 + noise(u * 170, v * 170, 170) * 0.4;
			const warp = noise(u * 6, v * 6, 6) * 5 + noise(u * 14, v * 14, 14) * 1.6;
			const ripple = 0.5 + 0.5 * Math.sin((v * 13 + warp * 0.28) * Math.PI * 2);
			// Fissures : les crêtes d'un bruit replié, longues et irrégulières.
			const crest = (period: number, seed: number) =>
				1 -
				Math.abs(
					noise(u * period + warp * 0.05, v * period + seed * period, period) *
						2 -
						1,
				);
			const crack = Math.max(crest(9, 1) ** 14, crest(21, 2) ** 11 * 0.7);
			const flake =
				noise(u * 38, v * 38, 38) * 0.6 + noise(u * 84, v * 84, 84) * 0.4;
			data.set(
				[
					speck * 255,
					ripple ** 1.4 * 255,
					(blades[y * SIZE + x] * 0.8 + noise(u * 90, v * 90, 90) * 0.2) * 255,
					Math.max(0, 0.35 + flake * 0.75 - crack * 0.9) * 255,
				],
				(y * SIZE + x) * 4,
			);
		}
	const texture = new DataTexture(data, SIZE, SIZE);
	texture.wrapS = RepeatWrapping;
	texture.wrapT = RepeatWrapping;
	texture.magFilter = LinearFilter;
	texture.minFilter = LinearMipmapLinearFilter;
	texture.generateMipmaps = true;
	texture.anisotropy = 4;
	texture.needsUpdate = true;
	return texture;
}
export const detail = patterns();

/** Richesse des matières : 0 pour Faible, 1 pour Moyen, 2 au-dessus. */
export type Fineness = 0 | 1 | 2;

const VARYINGS = /* glsl */ `
varying vec3 vSpot;
varying vec3 vSide;
varying vec2 vKind;`;

/** Relief d'un motif : l'éclairage réagit aux creux, sans carte de normales. */
const RELIEF = /* glsl */ `
vec3 carve(vec3 normal, float height, float depth) {
	// Rasant, le faisceau des phares ferait ressortir chaque creux.
	depth *= 1.0 - 0.85 * ambiance.y;
	vec3 dx = dFdx(-vViewPosition);
	vec3 dy = dFdy(-vViewPosition);
	vec3 r1 = cross(dy, normal);
	vec3 r2 = cross(normal, dx);
	float det = dot(dx, r1);
	vec3 slope = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2) * depth;
	return normalize(abs(det) * normal - slope);
}`;

function extended(
	parameters: MeshLambertMaterialParameters,
	key: string,
	{
		pars,
		vertex = "",
		color,
		normal,
		end = "",
	}: {
		pars: string;
		vertex?: string;
		color: string;
		normal: string;
		end?: string;
	},
) {
	const material = new MeshLambertMaterial(parameters);
	material.onBeforeCompile = (shader) => {
		Object.assign(shader.uniforms, {
			detail: { value: detail },
			swell: { value: swell },
			haze: shared.haze,
			low: shared.low,
			sunlight: shared.sunlight,
			level: shared.level,
		});
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", `#include <common>\n${VARYINGS}\n${pars}`)
			.replace(
				"#include <begin_vertex>",
				`#include <begin_vertex>
				#ifdef USE_INSTANCING
					vSpot = (instanceMatrix * vec4(position, 1.0)).xyz;
					vSide = mat3(instanceMatrix) * normal;
				#else
					vSpot = position;
					vSide = normal;
				#endif
				vKind = vec2(0.0, 1.0);
				${vertex}`,
			);
		shader.fragmentShader = shader.fragmentShader
			.replace(
				"#include <common>",
				`#include <common>
				${VARYINGS}
				uniform sampler2D detail;
				uniform sampler2D swell;
				uniform vec3 haze, low, sunlight;
				uniform vec2 level;`,
			)
			.replace(
				"#include <lights_lambert_pars_fragment>",
				`#include <lights_lambert_pars_fragment>\n${RELIEF}`,
			)
			.replace("#include <map_fragment>", color)
			.replace(
				"#include <normal_fragment_maps>",
				`#include <normal_fragment_maps>\n${normal}`,
			)
			.replace(
				"#include <opaque_fragment>",
				`${end}\n#include <opaque_fragment>`,
			);
	};
	material.customProgramCacheKey = () => key;
	return material;
}

/**
 * Terre, herbe, sable et roche. Le grain est projeté selon les trois axes, sinon
 * il s'étire sur les parois ; de près, chaque matière montre son propre relief.
 */
export function earthMaterial(fineness: Fineness, instanced = false) {
	// Profil Faible : une seule lecture de texture.
	if (fineness === 0)
		return new MeshLambertMaterial({ vertexColors: true, map: grain });
	if (fineness === 1)
		return extended(
			{ vertexColors: true, map: grain },
			`terre simple${instanced}`,
			{
				pars: instanced ? "" : "attribute vec2 kind;",
				vertex: instanced ? "" : "vKind = kind;",
				color: /* glsl */ `
			vec3 up = normalize(vSide);
			vec3 face = pow(abs(up), vec3(5.0));
			face /= face.x + face.y + face.z;
			vec3 at = vSpot / 9.0;
			diffuseColor.rgb *= texture2D(map, at.xz).rgb * face.y
				+ texture2D(map, at.zy * vec2(1.0, 1.7)).rgb * face.x
				+ texture2D(map, at.xy * vec2(1.0, 1.7)).rgb * face.z;
			if (vKind.x > 0.05 && face.y > 0.5)
				diffuseColor.rgb *= 1.0 + (texture2D(detail, vSpot.xz * 0.16).g - 0.5) * 0.24 * vKind.x * smoothstep(40.0, 8.0, vFogDepth);
			diffuseColor.rgb *= 1.0 - ambiance.z * 0.3;`,
				normal: "",
			},
		);
	return extended({ vertexColors: true, map: grain }, `terre${instanced}`, {
		pars: instanced ? "" : "attribute vec2 kind;",
		vertex: instanced ? "" : "vKind = kind;",
		color: /* glsl */ `
			vec3 up = normalize(vSide);
			vec3 face = pow(abs(up), vec3(5.0));
			face /= face.x + face.y + face.z;
			vec3 at = vSpot / 9.0;
			vec3 fine = texture2D(map, at.xz).rgb * face.y
				+ texture2D(map, at.zy * vec2(1.0, 1.7)).rgb * face.x
				+ texture2D(map, at.xy * vec2(1.0, 1.7)).rgb * face.z;
			vec3 broad = texture2D(map, vSpot.xz * 0.021 + vSpot.y * 0.013).rgb;
			float steep = max(1.0 - smoothstep(0.55, 0.85, up.y), vKind.y * 0.55);
			float layer = texture2D(map, vec2((vSpot.x + vSpot.z) * 0.006, vSpot.y * 0.09)).r;
			// Le grain grossier laisse la place au motif fin quand on s'approche.
			float close = smoothstep(46.0, 6.0, vFogDepth);
			float sandy = vKind.x;
			vec2 flatAt = mix(vSpot.xz, face.x > face.z ? vSpot.zy : vSpot.xy, step(face.y, 0.5));
			vec4 tiny = texture2D(detail, flatAt * 0.42);
			vec4 wide = texture2D(detail, flatAt * 0.11 + 0.37);
			float blades = tiny.b * 0.75 + wide.b * 0.35;
			float dune = texture2D(detail, vSpot.xz * 0.16).g * 0.7 + wide.r * 0.3;
			float cracked = texture2D(detail, flatAt * vec2(0.075, 0.13)).a * 0.65 + tiny.a * 0.35;
			float soil = mix(blades, dune, sandy);
			soil = mix(soil, cracked * 0.75 + wide.r * 0.25, steep);
			float grit = tiny.r;
			vec3 coarse = mix(fine, vec3(dot(fine, vec3(0.3333))) * 0.35 + 0.62, close * sandy);
			diffuseColor.rgb *= coarse * mix(vec3(1.0), broad, 0.5 * (1.0 - sandy * 0.6)) * mix(1.0, 0.45 + layer * 0.62, steep);
			float shade = mix(0.62 + 0.76 * blades, 0.86 + 0.16 * dune + 0.2 * (grit - 0.5), sandy);
			shade = mix(shade, 0.42 + 0.8 * cracked + 0.2 * (grit - 0.4), steep);
			diffuseColor.rgb *= mix(1.0, shade, close);
			// Éclats de coquillage clairsemés sur le sable.
			float shell = sandy * close * (1.0 - steep) * smoothstep(0.84, 0.92, texture2D(detail, flatAt * 0.13).r);
			diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.74, 0.64), shell * 0.55);
			// Mouillé, le sol fonce.
			diffuseColor.rgb *= 1.0 - ambiance.z * 0.32 * (1.0 - steep * 0.4);`,
		normal: /* glsl */ `
			normal = carve(normal, soil, close * mix(mix(0.05, 0.09, sandy), 0.13, steep));`,
	});
}

/** Bitume : gravillons, reprises, fissures colmatées, et reflets quand il pleut. */
export function tarmacMaterial(fineness: Fineness) {
	if (fineness < 2)
		return new MeshLambertMaterial({
			vertexColors: true,
			map: asphalt,
			side: 2,
		});
	return extended({ vertexColors: true, map: asphalt, side: 2 }, "bitume", {
		pars: "",
		color: /* glsl */ `
		vec2 at = vSpot.xz;
		float close = smoothstep(40.0, 4.0, vFogDepth);
		vec4 stones = texture2D(detail, at * 0.62);
		vec4 wide = texture2D(detail, at * 0.023 + 0.13);
		vec4 broad = texture2D(map, at * 0.012);
		float gravel = stones.r * 0.75 + stones.a * 0.25;
		diffuseColor.rgb *= texture2D(map, vMapUv).rgb;
		diffuseColor.rgb *= mix(1.0, 0.7 + 0.6 * gravel, close * 0.85);
		// Usure par grandes zones.
		diffuseColor.rgb *= 0.86 + 0.3 * broad.r;
		diffuseColor.rgb *= 1.0 - 0.1 * smoothstep(0.45, 0.8, wide.r);
		// Fissures colmatées au goudron.
		float paved = step(vColor.r, vColor.b * 1.12);
		// Une ligne de niveau d'un bruit, ramenée à une largeur constante.
		float vein = texture2D(swell, at * 0.021).r * 0.8 + texture2D(swell, at * 0.09).r * 0.2;
		float slope = length(vec2(dFdx(vein), dFdy(vein))) / max(length(fwidth(at)), 1e-4);
		float crack = smoothstep(0.075, 0.03, abs(vein - 0.5) / max(slope, 0.012)) * smoothstep(0.012, 0.03, slope) * smoothstep(0.56, 0.7, texture2D(swell, at * 0.047 + 0.5).r) * smoothstep(75.0, 30.0, vFogDepth) * paved;
		diffuseColor.rgb *= 1.0 - crack * 0.34;
		// Flaques dans les creux.
		float pool = smoothstep(0.42, 0.62, texture2D(map, at * 0.031 + 0.4).r * 0.75 + ambiance.z * 0.16) * ambiance.z;
		diffuseColor.rgb *= 1.0 - ambiance.z * (0.38 + 0.2 * pool);`,
		normal: /* glsl */ `
		normal = carve(normal, gravel, close * 0.018 * (1.0 - pool));`,
		end: /* glsl */ `
		{
			// Reflet rasant du ciel et du soleil : discret à sec, franc sous la pluie.
			vec3 view = normalize(vViewPosition);
			vec3 flatUp = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
			vec3 ground = normalize(mix(normal, flatUp, 0.6 + 0.4 * pool));
			float graze = pow(1.0 - max(dot(view, ground), 0.0), 5.0);
			vec3 sunView = (viewMatrix * vec4(fogSun, 0.0)).xyz;
			float shine = pow(max(dot(reflect(-sunView, ground), view), 0.0), mix(14.0, 130.0, ambiance.z));
			float wet = ambiance.z * (0.35 + 0.65 * pool);
			outgoingLight += mix(haze, low, 0.4) * graze * (0.1 * paved + 0.75 * wet);
			outgoingLight += sunlight * shine * (0.1 * paved + 0.5 * wet) * (1.0 - level.y) * (1.0 - ambiance.w * 0.7) * reflectedLight.directDiffuse.g * 2.0;
			// Les lampes s'étirent dans l'eau.
			if (wet > 0.02 && ambiance.x > 0.01)
				for (int i = 0; i < 8; i++) {
					vec3 to = (viewMatrix * vec4(lampSpots[i].xyz, 1.0)).xyz + vViewPosition;
					float mirror = pow(max(dot(reflect(-view, ground), normalize(to)), 0.0), 90.0);
					outgoingLight += lampTints[i] * mirror * wet * 0.05 * ambiance.x / (1.0 + dot(to, to) * 0.004);
				}
		}`,
	});
}
