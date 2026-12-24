import { useFrame, useThree } from "@react-three/fiber";
import {
	type ReactNode,
	type RefObject,
	createContext,
	useContext,
	useRef,
	useState,
} from "react";
import {
	BackSide,
	type Group,
	Mesh,
	MeshBasicMaterial,
	PMREMGenerator,
	Scene,
	SphereGeometry,
	type Texture,
	Vector3,
	type WebGLRenderer,
} from "three";

const Reflections = createContext<Texture | null>(null);

const skies = new WeakMap<WebGLRenderer, Texture>();

/** Ciel, mer et sable flous, en attendant le vrai décor. */
function simpleSky(gl: WebGLRenderer) {
	const known = skies.get(gl);
	if (known) return known;
	const scene = new Scene();
	for (const [color, from, size] of [
		["#ffffff", 0, 0.5],
		["#9fdcf5", 0.5, 0.9],
		["#e8f7fb", 1.4, 0.16],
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

/** Point de vue de la photo à 360°, au milieu du paddock. */
const VIEWPOINT = new Vector3(0, 1.3, 68);

/**
 * Photographie l'île une fois au démarrage : la carrosserie et les vitres
 * reflètent alors les vrais arbres, les stands et la mer.
 */
export function IslandReflections({
	car,
	children,
}: { car: RefObject<Group | null>; children: ReactNode }) {
	const [texture, setTexture] = useState<Texture | null>(null);
	const frames = useRef(0);

	useFrame(({ gl, scene }) => {
		if (texture || !car.current) return;
		// Quelques images d'attente, le temps que le décor soit en place.
		frames.current += 1;
		if (frames.current < 12) return;
		const generator = new PMREMGenerator(gl);
		car.current.visible = false;
		const target = generator.fromScene(scene, 0.008, 0.5, 700, {
			position: VIEWPOINT,
		});
		car.current.visible = true;
		generator.dispose();
		setTexture(target.texture);
	});

	return <Reflections value={texture}>{children}</Reflections>;
}
