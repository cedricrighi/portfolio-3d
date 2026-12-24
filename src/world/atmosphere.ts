import { Color, ShaderChunk } from "three";
import { SUN, SUN_HAZE } from "./palette";

// Remplace le brouillard standard : au loin, les couleurs se désaturent, puis se
// fondent dans une brume plus chaude du côté du soleil.

const vec3 = (r: number, g: number, b: number) =>
	`vec3(${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)})`;
const sun = SUN.clone().normalize();
const warm = new Color(SUN_HAZE);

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
	varying float vFogDepth;
	varying vec3 vFogRay;
	uniform float fogNear;
	uniform float fogFar;
#endif`;

ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
	float fogReach = max(vFogDepth - fogNear, 0.0) / (fogFar - fogNear);
	float fogFactor = 1.0 - exp(-2.6 * fogReach * fogReach - 0.55 * fogReach);
	float fogSun = pow(max(dot(normalize(vFogRay), ${vec3(sun.x, sun.y, sun.z)}), 0.0), 5.0);
	vec3 fogHaze = mix(fogColor, ${vec3(warm.r, warm.g, warm.b)}, fogSun * 0.7);
	float fogGray = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
	gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(fogGray), fogFactor * 0.45);
	gl_FragColor.rgb = mix(gl_FragColor.rgb, fogHaze, fogFactor);
#endif`;
