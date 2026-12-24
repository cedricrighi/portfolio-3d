import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
	ACESFilmicToneMapping,
	DepthTexture,
	HalfFloatType,
	Matrix4,
	NoToneMapping,
	ShaderMaterial,
	Vector2,
	WebGLRenderTarget,
} from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { daylight } from "./light";
import { EXPOSURE } from "./palette";

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform sampler2D image;
uniform sampler2D depth;
uniform mat4 unproject;
uniform vec2 pixel;
uniform float reach;
varying vec2 vUv;
#include <tonemapping_pars_fragment>

#ifdef OCCLUSION
vec3 viewAt(vec2 at) {
	vec4 point = unproject * vec4(vec3(at, texture2D(depth, at).r) * 2.0 - 1.0, 1.0);
	return point.xyz / point.w;
}

/** Assombrit les creux : pied des murs, dessous des arbres et des voitures. */
float occlusion() {
	vec3 here = viewAt(vUv);
	if (-here.z > 90.0) return 1.0;
	vec3 right = viewAt(vUv + vec2(pixel.x, 0.0)) - here;
	vec3 left = here - viewAt(vUv - vec2(pixel.x, 0.0));
	vec3 up = viewAt(vUv + vec2(0.0, pixel.y)) - here;
	vec3 down = here - viewAt(vUv - vec2(0.0, pixel.y));
	// Le plus petit des deux écarts évite les faux creux sur les arêtes.
	vec3 dx = abs(right.z) < abs(left.z) ? right : left;
	vec3 dy = abs(up.z) < abs(down.z) ? up : down;
	vec3 normal = normalize(cross(dx, dy));
	float turn = 6.2832 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.0058))));
	float spread = min(reach / -here.z, 0.11);
	float dark = 0.0;
	for (int i = 0; i < 10; i++) {
		float share = (float(i) + 0.5) / 10.0;
		float angle = turn + float(i) * 2.4;
		vec2 step = vec2(cos(angle) * pixel.x / pixel.y, sin(angle)) * spread * sqrt(share);
		vec3 toward = viewAt(vUv + step) - here;
		float far = length(toward);
		dark += max(dot(normal, toward / max(far, 1e-3)) - 0.12, 0.0) * smoothstep(1.7, 0.2, far);
	}
	return 1.0 - min(dark / 10.0 * 2.1, 0.72) * smoothstep(90.0, 45.0, -here.z);
}
#endif

void main() {
	vec3 color = texture2D(image, vUv).rgb;
	#ifdef OCCLUSION
		color *= occlusion();
	#endif
	color = ACESFilmicToneMapping(color);
	// Étalonnage : ombres légèrement bleutées, hautes lumières dorées.
	float light = dot(color, vec3(0.2126, 0.7152, 0.0722));
	color *= mix(vec3(0.965, 0.995, 1.045), vec3(1.025, 1.0, 0.965), smoothstep(0.04, 0.6, light));
	color = mix(vec3(light), color, 1.05);
	vec2 away = vUv - 0.5;
	color *= 1.0 - dot(away, away) * 0.24;
	gl_FragColor = vec4(color, 1.0);
	#include <colorspace_fragment>
	// Un grain invisible casse les paliers du ciel.
	gl_FragColor.rgb += (fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.0058)))) - 0.5) / 255.0;
}`;

/**
 * Halo des sources très lumineuses, occlusion ambiante, étalonnage et vignettage.
 * Trois étapes seulement : la scène, le halo, puis une passe qui fait le reste.
 */
export default function Effects({
	occlusion,
	samples,
}: { occlusion: boolean; samples: number }) {
	const { gl, scene, camera, size, viewport } = useThree();

	const pipeline = useMemo(() => {
		const target = new WebGLRenderTarget(1, 1, {
			type: HalfFloatType,
			samples,
			depthTexture: new DepthTexture(1, 1),
		});
		// Seuil au-dessus de 1 : seuls le soleil, ses reflets et les lampes débordent.
		const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.3, 0.5, 1.2);
		// Un reflet du soleil sur la carrosserie brille, mais n'éblouit pas.
		const { materialHighPassFilter: highlights } = bloom;
		highlights.fragmentShader = highlights.fragmentShader.replace(
			"texture2D( tDiffuse, vUv )",
			"min( texture2D( tDiffuse, vUv ), vec4( 3.2 ) )",
		);
		const material = new ShaderMaterial({
			vertexShader,
			fragmentShader,
			defines: occlusion ? { OCCLUSION: 1 } : {},
			uniforms: {
				image: { value: target.texture },
				depth: { value: target.depthTexture },
				unproject: { value: new Matrix4() },
				pixel: { value: new Vector2() },
				reach: { value: 0.9 },
				toneMappingExposure: { value: EXPOSURE },
			},
			toneMapped: false,
			depthTest: false,
			depthWrite: false,
		});
		return { target, bloom, material, quad: new FullScreenQuad(material) };
	}, [occlusion, samples]);

	useEffect(() => {
		const width = Math.round(size.width * viewport.dpr);
		const height = Math.round(size.height * viewport.dpr);
		pipeline.target.setSize(width, height);
		// Le halo est flou par nature : la moitié de la définition suffit.
		pipeline.bloom.setSize(width / 2, height / 2);
		pipeline.material.uniforms.pixel.value.set(1 / width, 1 / height);
	}, [pipeline, size, viewport.dpr]);

	useEffect(() => {
		// Les tons sont convertis à la toute fin, sur l'image complète.
		gl.toneMapping = NoToneMapping;
		return () => {
			gl.toneMapping = ACESFilmicToneMapping;
			pipeline.target.depthTexture?.dispose();
			pipeline.target.dispose();
			pipeline.bloom.dispose();
			pipeline.material.dispose();
			pipeline.quad.dispose();
		};
	}, [gl, pipeline]);

	// Une priorité positive : c'est nous qui dessinons l'image, pas React Three Fiber.
	useFrame((_, delta) => {
		const { target, bloom, material, quad } = pipeline;
		gl.setRenderTarget(target);
		gl.render(scene, camera);
		bloom.render(gl, target, target, delta, false);
		material.uniforms.toneMappingExposure.value = daylight.exposure;
		material.uniforms.unproject.value.copy(camera.projectionMatrixInverse);
		gl.setRenderTarget(null);
		quad.render(gl);
	}, 1);

	return null;
}
