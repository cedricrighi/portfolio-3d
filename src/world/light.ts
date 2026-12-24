import { Color, ShaderChunk, ShaderLib, Vector3 } from "three";
import { clamp, lerp, smoothstep } from "./noise";
import { EXPOSURE, HAZE, SKY, SUN, SUNLIGHT, SUN_HAZE } from "./palette";

// L'heure et le temps qu'il fait, partagés par tout le décor. Les tableaux
// ci-dessous sont lus tels quels par les shaders : on les modifie sur place, et
// l'île entière change d'éclairage sans recompiler un seul matériau.

/** Lampes calculées en même temps : les plus proches de la voiture. */
export const LAMP_COUNT = 8;

const array = (size: number) => new Float32Array(size);
export const shared = {
	/** Direction du soleil, ou de la lune la nuit. */
	fogSun: { value: array(3) },
	fogWarm: { value: array(3) },
	/** Position et portée de chaque lampe, puis sa couleur. */
	lampSpots: { value: array(LAMP_COUNT * 4) },
	lampTints: { value: array(LAMP_COUNT * 3) },
	/** Phares de la voiture : point de départ et direction. */
	beamFrom: { value: array(3) },
	beamDir: { value: array(3) },
	/** Lampes allumées, phares allumés, sol mouillé, heure bleue. */
	ambiance: { value: array(4) },
	haze: { value: array(3) },
	low: { value: array(3) },
	high: { value: array(3) },
	sunlight: { value: array(3) },
	/** Clarté générale, 1 en fin d'après-midi, puis couverture nuageuse. */
	level: { value: array(2) },
};
shared.lampSpots.value.fill(1);

export const daylight = {
	hour: 17.8,
	night: 0,
	cloud: 0,
	rain: 0,
	exposure: EXPOSURE,
	/** Direction et force de la lumière principale. */
	direction: SUN.clone(),
	color: new Color(SUNLIGHT),
	intensity: 4.4,
	ambient: {
		sky: new Color("#b9d3ea"),
		ground: new Color("#b39a72"),
		intensity: 2.05,
	},
	/** Augmente à chaque changement, pour ne rien refaire inutilement. */
	version: 0,
};

/** L'heure dorée, celle d'origine : c'est la lumière par défaut. */
export const GOLDEN = 17.8;

interface Mood {
	at: number;
	sunlight: string;
	intensity: number;
	sky: string;
	ground: string;
	ambient: number;
	haze: string;
	warm: string;
	low: string;
	high: string;
	exposure: number;
	night: number;
}
const NIGHT: Omit<Mood, "at"> = {
	sunlight: "#9fbce8",
	intensity: 0.62,
	sky: "#4f6ea6",
	ground: "#2b3446",
	ambient: 0.85,
	haze: "#1d2b44",
	warm: "#2b3d5c",
	low: "#182844",
	high: "#070d1c",
	exposure: 1.18,
	night: 1,
};
const MOODS: Mood[] = [
	{ at: 0, ...NIGHT },
	{ at: 5.4, ...NIGHT },
	{
		at: 6.3,
		sunlight: "#ffb488",
		intensity: 0,
		sky: "#8a9ec4",
		ground: "#6b6474",
		ambient: 1.05,
		haze: "#a99fab",
		warm: "#f0b48e",
		low: "#8298bb",
		high: "#2d4a78",
		exposure: 1.05,
		night: 0.7,
	},
	{
		at: 8,
		sunlight: "#ffd7a6",
		intensity: 3.5,
		sky: "#b4d0ec",
		ground: "#a8977a",
		ambient: 1.95,
		haze: "#d3d8d8",
		warm: "#ffe2b8",
		low: "#9ac4dc",
		high: "#2f78b4",
		exposure: 0.93,
		night: 0,
	},
	{
		at: 13,
		sunlight: "#fff0d6",
		intensity: 4.7,
		sky: "#bfdcf5",
		ground: "#b8a47c",
		ambient: 2.15,
		haze: "#cfdde2",
		warm: "#f4ecd9",
		low: "#8fc3e2",
		high: "#1f69ae",
		exposure: 0.8,
		night: 0,
	},
	{
		at: GOLDEN,
		sunlight: SUNLIGHT,
		intensity: 4.4,
		sky: "#b9d3ea",
		ground: "#b39a72",
		ambient: 2.05,
		haze: HAZE,
		warm: SUN_HAZE,
		low: SKY.low,
		high: SKY.high,
		exposure: EXPOSURE,
		night: 0,
	},
	{
		at: 19.5,
		sunlight: "#ff9d58",
		intensity: 2.7,
		sky: "#a9b4d4",
		ground: "#9c7c66",
		ambient: 1.6,
		haze: "#d8b6a0",
		warm: "#ff9f5e",
		low: "#b9a3b0",
		high: "#3d5f94",
		exposure: 1,
		night: 0.35,
	},
	{
		at: 20.5,
		sunlight: "#ff8a5c",
		intensity: 0,
		sky: "#7d8bb8",
		ground: "#5d5566",
		ambient: 1.02,
		haze: "#83799a",
		warm: "#d98a76",
		low: "#6c74a0",
		high: "#22365f",
		exposure: 1.1,
		night: 0.85,
	},
	{ at: 21.8, ...NIGHT },
	{ at: 24, ...NIGHT },
];
const TINTS = [
	"sunlight",
	"sky",
	"ground",
	"haze",
	"warm",
	"low",
	"high",
] as const;
/** Couleurs converties une fois pour toutes. */
const PALETTES = MOODS.map(
	(mood) =>
		Object.fromEntries(
			TINTS.map((key) => [key, new Color(mood[key])]),
		) as Record<(typeof TINTS)[number], Color>,
);

const MOON = new Vector3(0.5, 0.72, 0.42).normalize();
const golden = SUN.clone().normalize();
const goldenTurn = Math.atan2(golden.x, golden.z);
const goldenRise = Math.asin(golden.y);
const RISE = goldenRise / Math.sin((Math.PI * (GOLDEN - 6.2)) / 14);

/** Course du soleil : il se lève à l'est, passe au sud et se couche en mer. */
function sunAt(hour: number, into: Vector3) {
	if (hour < 6.3 || hour > 20.5) return into.copy(MOON);
	const rise = Math.max(0.03, RISE * Math.sin((Math.PI * (hour - 6.2)) / 14));
	const turn = goldenTurn - (hour - GOLDEN) * 0.213;
	return into.set(
		Math.sin(turn) * Math.cos(rise),
		Math.sin(rise),
		Math.cos(turn) * Math.cos(rise),
	);
}

const tint = new Color();
const gray = new Color();
const put = (into: Float32Array, color: Color) =>
	into.set([color.r, color.g, color.b]);

/** Calcule tout l'éclairage pour une heure et une météo données. */
export function setDaylight(hour: number, cloud: number, rain: number) {
	const at = ((hour % 24) + 24) % 24;
	let i = 1;
	while (MOODS[i].at < at) i += 1;
	const [a, b] = [MOODS[i - 1], MOODS[i]];
	const share = clamp((at - a.at) / (b.at - a.at));
	const color = (key: (typeof TINTS)[number]) =>
		tint.copy(PALETTES[i - 1][key]).lerp(PALETTES[i][key], share);
	const value = (key: "intensity" | "ambient" | "exposure" | "night") =>
		lerp(a[key], b[key], share);

	daylight.hour = at;
	daylight.cloud = cloud;
	daylight.rain = rain;
	daylight.night = value("night");
	daylight.exposure = value("exposure");
	sunAt(at, daylight.direction);
	// Sous les nuages : moins de soleil direct, des couleurs plus froides.
	const veil = (c: Color, amount: number) => {
		const light = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
		return c.lerp(
			gray.setRGB(light * 0.94, light * 0.98, light * 1.04),
			amount,
		);
	};
	daylight.color.copy(veil(color("sunlight"), cloud * 0.6));
	daylight.intensity = value("intensity") * (1 - cloud * 0.72);
	daylight.ambient.sky.copy(veil(color("sky"), cloud * 0.5));
	daylight.ambient.ground.copy(veil(color("ground"), cloud * 0.5));
	daylight.ambient.intensity =
		value("ambient") * (1 + cloud * lerp(0.12, 0.3, daylight.night));
	put(
		shared.fogSun.value,
		tint.setRGB(
			daylight.direction.x,
			daylight.direction.y,
			daylight.direction.z,
		),
	);
	put(shared.fogWarm.value, veil(color("warm"), cloud * 0.8));
	put(shared.haze.value, veil(color("haze"), cloud * 0.7));
	put(shared.low.value, veil(color("low"), cloud * 0.75));
	put(shared.high.value, veil(color("high"), cloud * 0.7));
	put(shared.sunlight.value, daylight.color);
	const { value: ambiance } = shared.ambiance;
	const dim = Math.max(daylight.night, cloud * 0.45);
	ambiance[0] = smoothstep(0.3, 0.8, dim);
	ambiance[1] = smoothstep(0.25, 0.5, dim);
	ambiance[2] = rain;
	ambiance[3] = daylight.night;
	shared.level.value[0] =
		(daylight.ambient.intensity * daylight.ambient.sky.g +
			daylight.intensity * daylight.color.g * 0.5) /
		2.67;
	shared.level.value[1] = cloud;
	daylight.version += 1;
}
setDaylight(GOLDEN, 0, 0);

// ——— Lampes ———

export interface Lamp {
	x: number;
	y: number;
	z: number;
	reach: number;
	tint: [number, number, number];
}
const WARM: [number, number, number] = [1, 0.72, 0.42];
const lamps: Lamp[] = [];
/** Déclare une lampe : elle éclairera ce qui l'entoure à la nuit tombée. */
export const addLamp = (
	x: number,
	y: number,
	z: number,
	reach = 13,
	power = 1,
	tone = WARM,
) => {
	// Un lieu peut être reconstruit : la même lampe ne compte qu'une fois.
	if (lamps.some((lamp) => lamp.x === x && lamp.y === y && lamp.z === z))
		return;
	const tint = tone.map((c) => c * power * 9) as Lamp["tint"];
	lamps.push({ x, y, z, reach, tint });
};

const ranked: { lamp: Lamp; distance: number }[] = [];
/** Garde les lampes proches, et éteint en douceur celles qui sortent du lot. */
export function pickLamps(x: number, z: number) {
	if (ranked.length !== lamps.length)
		ranked.splice(
			0,
			ranked.length,
			...lamps.map((lamp) => ({ lamp, distance: 0 })),
		);
	for (const one of ranked)
		one.distance = Math.hypot(one.lamp.x - x, one.lamp.z - z);
	ranked.sort((a, b) => a.distance - b.distance);
	const edge = ranked[LAMP_COUNT]?.distance ?? 1e4;
	for (let i = 0; i < LAMP_COUNT; i++) {
		const { lamp, distance } = ranked[i];
		shared.lampSpots.value.set([lamp.x, lamp.y, lamp.z, lamp.reach], i * 4);
		const fade = smoothstep(edge, edge * 0.8, distance);
		shared.lampTints.value.set(
			lamp.tint.map((c) => c * fade),
			i * 3,
		);
	}
}

// ——— Shaders ———

// Le brouillard standard est remplacé : au loin, les couleurs se désaturent, puis
// se fondent dans une brume plus chaude du côté du soleil.

ShaderChunk.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
	varying float vFogDepth;
	varying vec3 vFogRay;
#endif`;

ShaderChunk.fog_vertex = /* glsl */ `
#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
	vFogRay = transpose(mat3(viewMatrix)) * mvPosition.xyz;
#endif`;

ShaderChunk.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
	uniform vec3 fogColor;
	uniform vec3 fogSun;
	uniform vec3 fogWarm;
	varying float vFogDepth;
	varying vec3 vFogRay;
	uniform float fogNear;
	uniform float fogFar;
#endif`;

ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
	float fogReach = max(vFogDepth - fogNear, 0.0) / (fogFar - fogNear);
	float fogFactor = 1.0 - exp(-2.6 * fogReach * fogReach - 0.55 * fogReach);
	float fogFacing = pow(max(dot(normalize(vFogRay), fogSun), 0.0), 5.0);
	vec3 fogHaze = mix(fogColor, fogWarm, fogFacing * 0.7);
	float fogGray = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
	gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(fogGray), fogFactor * 0.45);
	gl_FragColor.rgb = mix(gl_FragColor.rgb, fogHaze, fogFactor);
#endif`;

// Lampadaires et phares : une seule boucle, sautée en plein jour. Vingt vraies
// lumières Three.js coûteraient bien plus cher.
ShaderChunk.lights_pars_begin += /* glsl */ `
uniform vec4 lampSpots[${LAMP_COUNT}];
uniform vec3 lampTints[${LAMP_COUNT}];
uniform vec3 beamFrom;
uniform vec3 beamDir;
uniform vec4 ambiance;

vec3 lampLight(vec3 here, vec3 facing) {
	vec3 sum = vec3(0.0);
	if (ambiance.x > 0.01) {
		for (int i = 0; i < ${LAMP_COUNT}; i++) {
			vec3 to = (viewMatrix * vec4(lampSpots[i].xyz, 1.0)).xyz - here;
			float away = dot(to, to);
			float edge = away / (lampSpots[i].w * lampSpots[i].w);
			if (edge > 1.0) continue;
			float fall = (1.0 - edge) * (1.0 - edge) / (1.0 + away * 0.16);
			sum += lampTints[i] * fall * (0.12 + max(dot(facing, to / sqrt(away)), 0.0));
		}
		sum *= ambiance.x;
	}
	if (ambiance.y > 0.01) {
		vec3 ray = here - (viewMatrix * vec4(beamFrom, 1.0)).xyz;
		float reach = length(ray);
		ray /= max(reach, 0.001);
		vec3 axis = (viewMatrix * vec4(beamDir, 0.0)).xyz;
		float cone = smoothstep(0.8, 0.995, dot(ray, axis));
		cone *= cone;
		float fall = 1.0 / (1.0 + reach * reach * 0.006) * smoothstep(62.0, 24.0, reach) * smoothstep(0.5, 9.0, reach);
		sum += vec3(1.0, 0.95, 0.87) * 4.4 * cone * fall * (0.16 + max(dot(facing, -ray), 0.0)) * ambiance.y;
	}
	return sum;
}`;
ShaderChunk.lights_fragment_end += /* glsl */ `
	reflectedLight.directDiffuse += lampLight(geometryPosition, geometryNormal) * BRDF_Lambert(material.diffuseColor);
`;

const { fogSun, fogWarm, lampSpots, lampTints, beamFrom, beamDir, ambiance } =
	shared;
for (const shader of Object.values(ShaderLib)) {
	Object.assign(shader.uniforms, { fogSun, fogWarm });
	if (shader.fragmentShader.includes("lights_pars_begin"))
		Object.assign(shader.uniforms, {
			lampSpots,
			lampTints,
			beamFrom,
			beamDir,
			ambiance,
		});
}
