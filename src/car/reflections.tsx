import { useFrame, useThree } from "@react-three/fiber";
import {
	type ReactNode,
	type RefObject,
	createContext,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import {
	BackSide,
	Color,
	CubeCamera,
	type Group,
	HalfFloatType,
	LinearMipmapLinearFilter,
	Mesh,
	MeshBasicMaterial,
	NoToneMapping,
	PMREMGenerator,
	type PerspectiveCamera,
	Scene,
	SphereGeometry,
	type Texture,
	Vector3,
	WebGLCubeRenderTarget,
	type WebGLRenderer,
} from "three";
import { daylight } from "../world/light";

const Reflections = createContext<Texture | null>(null);

const skies = new WeakMap<WebGLRenderer, Texture>();

/** Ciel, mer et sable flous, en attendant le vrai décor. */
function simpleSky(gl: WebGLRenderer) {
	const known = skies.get(gl);
	if (known) return known;
	const scene = new Scene();
	for (const [color, from, size] of [
		["#e4e6e4", 0, 0.5],
		["#9dbccb", 0.5, 0.9],
		["#dcdcd3", 1.4, 0.16],
		["#56615c", 1.56, 1.6],
	] as const)
		scene.add(
			new Mesh(
				new SphereGeometry(10, 24, 12, 0, Math.PI * 2, from, size),
				new MeshBasicMaterial({ color, side: BackSide }),
			),
		);
	const generator = new PMREMGenerator(gl);
	const { texture } = generator.fromScene(scene, 0.015);
	generator.dispose();
	skies.set(gl, texture);
	return texture;
}

export function useReflections() {
	const gl = useThree((state) => state.gl);
	return useContext(Reflections) ?? simpleSky(gl);
}

/** Point de vue de la première photo à 360°, au milieu du paddock. */
const VIEWPOINT = new Vector3(0, 1.3, 68);
/** Distance parcourue avant de reprendre une photo. */
const REFRESH = 10;
/** …ou dès que l'heure a tourné. */
const SHIFT = 0.35;

const position = new Vector3();
const clearColor = new Color();

/**
 * Photographie l'île autour de la voiture : la carrosserie et les vitres
 * reflètent les vrais arbres, les stands et la mer. Une seule des six faces est
 * prise par image, pour ne jamais saccader.
 */
export function IslandReflections({
	car,
	live,
	children,
}: {
	car: RefObject<Group | null>;
	/** Faux : une seule photo, prise au démarrage. */
	live: boolean;
	children: ReactNode;
}) {
	const gl = useThree((state) => state.gl);
	const [texture, setTexture] = useState<Texture | null>(null);
	const shot = useRef({
		wait: 12,
		face: 0,
		done: false,
		from: new Vector3(),
		hour: 0,
		cloud: 0,
	});

	const studio = useMemo(() => {
		const cube = new WebGLCubeRenderTarget(256, {
			type: HalfFloatType,
			generateMipmaps: true,
			minFilter: LinearMipmapLinearFilter,
		});
		const camera = new CubeCamera(0.5, 700, cube);
		camera.coordinateSystem = gl.coordinateSystem;
		camera.updateCoordinateSystem();
		return {
			cube,
			camera,
			generator: new PMREMGenerator(gl),
			result: undefined as WebGLCubeRenderTarget | undefined,
		};
	}, [gl]);
	useEffect(
		() => () => {
			studio.cube.dispose();
			studio.generator.dispose();
			studio.result?.dispose();
		},
		[studio],
	);

	useFrame(({ scene }) => {
		if (!car.current) return;
		const s = shot.current;
		// Quelques images d'attente, le temps que le décor soit en place.
		if (s.wait > 0) {
			s.wait -= 1;
			return;
		}
		if (s.face === 0) {
			car.current.getWorldPosition(position);
			const later =
				Math.abs(daylight.hour - s.hour) > SHIFT ||
				Math.abs(daylight.cloud - s.cloud) > 0.2;
			if (s.done && !later && (!live || position.distanceTo(s.from) < REFRESH))
				return;
			s.from.copy(position);
			s.hour = daylight.hour;
			s.cloud = daylight.cloud;
			studio.camera.position.copy(s.done ? position : VIEWPOINT);
			if (s.done) studio.camera.position.y += 1.1;
			studio.camera.updateMatrixWorld(true);
		}

		// L'ombre du soleil est déjà calculée : inutile de la refaire à chaque face.
		const { toneMapping } = gl;
		const { autoUpdate } = gl.shadowMap;
		const target = gl.getRenderTarget();
		gl.getClearColor(clearColor);
		gl.toneMapping = NoToneMapping;
		gl.shadowMap.autoUpdate = false;
		car.current.visible = false;
		const last = s.done ? s.face : 5;
		for (; s.face <= last; s.face++) {
			studio.cube.texture.generateMipmaps = s.face === 5;
			gl.setRenderTarget(studio.cube, s.face);
			gl.render(scene, studio.camera.children[s.face] as PerspectiveCamera);
		}
		car.current.visible = true;
		gl.setRenderTarget(target);
		gl.toneMapping = toneMapping;
		gl.shadowMap.autoUpdate = autoUpdate;
		if (s.face < 6) return;
		s.face = 0;
		s.done = true;
		studio.result = studio.generator.fromCubemap(
			studio.cube.texture,
			studio.result,
			// Les types de Three annoncent une cible cubique : c'est bien celle-ci.
		) as WebGLCubeRenderTarget;
		setTexture(studio.result.texture);
	});

	return <Reflections value={texture}>{children}</Reflections>;
}
