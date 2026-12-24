import { useLoader } from "@react-three/fiber";
import {
	CuboidCollider,
	CylinderCollider,
	RigidBody,
} from "@react-three/rapier";
import { type ReactNode, useEffect, useMemo } from "react";
import { RepeatWrapping, SRGBColorSpace, Texture, TextureLoader } from "three";
import { type SectionId, sectionById } from "../content";
import { keepPicture } from "../pictures";
import { PROFILES, useGraphics } from "../settings";
import { Builder, Built, bench, lamp, lampGlow } from "./Builder";
import { PAINTS, type Parked } from "./ParkedCars";
import { Triangles, drawTexture, plaster, signTexture } from "./geometry";
import { PADDOCK, STANDS } from "./layout";
import { addLamp } from "./light";
import { CONCRETE, STEEL } from "./palette";
import { tarmacMaterial } from "./surfaces";

const DEPTH = 6;
const FLOOR = 0.028;

/** Passe par les visuels gardés en mémoire, partagés avec les fiches. */
class PictureLoader extends TextureLoader {
	load(...[url, onLoad, , onError]: Parameters<TextureLoader["load"]>) {
		const texture = new Texture<HTMLImageElement>();
		keepPicture(url).then((local) =>
			super.load(local, onLoad, undefined, onError),
		);
		return texture;
	}
}

function usePicture(url: string) {
	const texture = useLoader(PictureLoader, url);
	texture.colorSpace = SRGBColorSpace;
	texture.anisotropy = 4;
	return texture;
}

type StandInfo = (typeof STANDS)[number];

/** Dalle de bitume, avec le même grain que la route. */
export function Tarmac({
	x,
	z,
	width,
	depth,
	height,
}: { x: number; z: number; width: number; depth: number; height: number }) {
	const { level } = useGraphics();
	const paving = useMemo(
		() => tarmacMaterial(PROFILES[level].fineness),
		[level],
	);
	useEffect(() => () => paving.dispose(), [paving]);
	const slab = useMemo(() => {
		const [left, right] = [x - width / 2, x + width / 2];
		const [back, front] = [z - depth / 2, z + depth / 2];
		const all = new Triangles();
		all.quad(
			[left, height, back],
			[left, height, front],
			[right, height, front],
			[right, height, back],
			"#696c70",
		);
		return all.build();
	}, [x, z, width, depth, height]);
	return <mesh geometry={slab} material={paving} receiveShadow />;
}

/** Les écrans éclairent un peu plus que le blanc du décor. */
const SCREEN: [number, number, number] = [1.12, 1.12, 1.12];

const Phone = ({
	x,
	turn,
	screen,
}: { x: number; turn: number; screen: string }) => {
	const texture = usePicture(screen);
	return (
		<group position={[x, 1.75, 0.9]} rotation={[-0.06, turn, 0]}>
			<mesh castShadow>
				<boxGeometry args={[1.62, 3.36, 0.12]} />
				<meshLambertMaterial color="#15181a" />
			</mesh>
			<mesh position={[0, 0, 0.07]}>
				<planeGeometry args={[1.5, 3.24]} />
				<meshBasicMaterial map={texture} color={SCREEN} />
			</mesh>
		</group>
	);
};

/** Capture du projet, encastrée dans le mur du fond. */
const Screen = ({
	picture,
	x = 0,
	width = 5.4,
}: { picture: string; x?: number; width?: number }) => {
	const texture = usePicture(picture);
	const height = width * (3.04 / 5.4);
	return (
		<group position={[x, 0.5 + height / 2, -DEPTH / 2 + 0.36]}>
			<mesh castShadow>
				<boxGeometry args={[width + 0.18, height + 0.18, 0.12]} />
				<meshLambertMaterial color="#15181a" />
			</mesh>
			<mesh position={[0, 0, 0.07]}>
				<planeGeometry args={[width, height]} />
				<meshBasicMaterial map={texture} color={SCREEN} />
			</mesh>
		</group>
	);
};

const screenOf = (app: number, index = 0) =>
	sectionById("noctalis").apps?.[app].screens[index].src ?? "";
const pictureOf = (id: SectionId) => sectionById(id).picture ?? "";

const Planets = () => (
	<group position={[3.3, 0, 0.9]}>
		<mesh position={[0, 0.2, 0]} castShadow receiveShadow>
			<cylinderGeometry args={[0.85, 0.95, 0.4, 32]} />
			<meshLambertMaterial color={CONCRETE} />
		</mesh>
		<mesh position={[0, 0.8, 0]}>
			<cylinderGeometry args={[0.03, 0.03, 0.8, 8]} />
			<meshLambertMaterial color={STEEL} />
		</mesh>
		<mesh position={[0, 1.65, 0]}>
			<sphereGeometry args={[0.46, 28, 18]} />
			<meshBasicMaterial color={[2.1, 1.25, 0.45]} />
		</mesh>
		{[0.78, 1.08].map((radius, i) => (
			<mesh
				key={radius}
				position={[0, 1.65, 0]}
				rotation={[1.35 + i * 0.12, 0.2, 0]}
			>
				<torusGeometry args={[radius, 0.012, 6, 56]} />
				<meshLambertMaterial color="#a39e90" />
			</mesh>
		))}
		<mesh position={[1.04, 1.72, 0.2]} castShadow>
			<sphereGeometry args={[0.13, 18, 12]} />
			<meshLambertMaterial color="#5d8fa8" />
		</mesh>
		<mesh position={[-0.7, 1.56, -0.3]} castShadow>
			<sphereGeometry args={[0.09, 16, 10]} />
			<meshLambertMaterial color="#b5694a" />
		</mesh>
	</group>
);

/** Les captures et objets animés de chaque stand. */
const PROPS: Partial<Record<SectionId, ReactNode>> = {
	noctalis: (
		<>
			<Phone x={-5} turn={0.24} screen={screenOf(0)} />
			<Phone x={-3} turn={0.12} screen={screenOf(0, 1)} />
			<Phone x={3} turn={-0.12} screen={screenOf(1)} />
			<Phone x={5} turn={-0.24} screen={screenOf(1, 1)} />
		</>
	),
	"desktop-polo": (
		<Screen picture={pictureOf("desktop-polo")} width={5.6} x={-0.7} />
	),
	geocode: <Screen x={-1.3} picture={pictureOf("geocode")} />,
	carfinder: <Screen picture={pictureOf("carfinder")} x={-1.4} />,
	"systeme-solaire": (
		<>
			<Screen x={-1.3} picture={pictureOf("systeme-solaire")} />
			<Planets />
		</>
	),
};

/** Mobilier propre à chaque projet : c'est ce qui le distingue de loin. */
const FURNITURE: Partial<
	Record<SectionId, (b: Builder, width: number) => void>
> = {
	noctalis(b) {
		// Comptoir d'accueil et logo lunaire.
		b.box([0, 0.12, 0.7], [2.6, 1, 0.7], "#efe9dc");
		b.box([0, 1.12, 0.7], [2.8, 0.08, 0.85], "#9a7350");
	},
	"desktop-polo"(b) {
		// Une station de travail : bureau, clavier et petite Polo.
		b.box([3.1, 0.12, 0.6], [2.2, 0.72, 0.9], "#efe9dc");
		b.box([3.1, 0.84, 0.6], [2.4, 0.06, 1.05], "#9a7350");
		b.box([2.75, 0.9, 0.75], [0.8, 0.03, 0.28], "#d9d8d2");
		b.box([3.75, 0.9, 0.55], [0.3, 0.09, 0.62], "#1f4f94");
		b.box([3.75, 0.99, 0.52], [0.26, 0.08, 0.34], "#20292f", [0.8, 0.7]);
	},
	geocode(b) {
		// Deux bornes de recharge et leur câble.
		for (const x of [2.7, 4]) {
			b.box([x, 0.12, 0.9], [0.56, 1.86, 0.34], "#eef0ea");
			b.box([x, 1.32, 1.075], [0.4, 0.46, 0.02], "#20292f");
			b.box([x, 0.62, 1.09], [0.14, 0.24, 0.1], "#20292f");
			b.box([x - 0.2, 0.3, 1.12], [0.04, 0.5, 0.04], "#20292f");
		}
	},
	carfinder(b) {
		// Une voiture en vitrine, sur son podium.
		b.box([3.1, 0.12, 0.5], [2.5, 0.2, 4.6], "#efe9dc");
	},
	"systeme-solaire"() {},
};

/** Bardage de bois, en lames verticales. */
const timber = drawTexture(512, 64, (c) => {
	for (let i = 0; i < 24; i++) {
		const shade = ((i * 7) % 5) * 6;
		c.fillStyle = `rgb(${158 + shade} ${122 + shade} ${88 + shade})`;
		c.fillRect(i * 21.4, 0, 22, 64);
		c.fillStyle = "#4f3d2c";
		c.fillRect(i * 21.4, 0, 2, 64);
	}
});
timber.wrapS = RepeatWrapping;

const SIGN_WIDTH = 6.2;
const PALE = "#d9d4c8";

/** Ossature : dalle, voile de béton, toit fin, poteaux et vitrages. */
function frame(b: Builder, width: number) {
	const w = width / 2;
	b.box([0, -0.05, 0], [width + 0.8, 0.17, DEPTH + 0.6], PALE);
	b.box([0, 0, -DEPTH / 2 + 0.05], [width + 0.3, 4.1, 0.2], PALE);
	for (const side of [-1, 1]) {
		// Un voile de béton porte le toit, deux poteaux fins le terminent.
		b.box([side * w, 0, -DEPTH / 2 + 1.05], [0.24, 4.1, 2.2], PALE);
		b.box([side * w, 0, DEPTH / 2 - 0.25], [0.11, 4.1, 0.11], STEEL);
		b.box([side * w, 0.12, 0.45], [0.05, 0.12, 2.9], STEEL);
		b.box([side * w, 3.9, 0.45], [0.05, 0.12, 2.9], STEEL);
	}
	b.box([0, 4.1, 0.35], [width + 1.6, 0.14, DEPTH + 1.9], "#c9a27a");
	b.box([0, 4.24, 0.35], [width + 1.8, 0.5, DEPTH + 2.1], STEEL);
	b.box([0, 4.74, 0.35], [width + 1.9, 0.08, DEPTH + 2.2], PALE);
}

function Stand({ id, name, color, x, z, turn, width }: StandInfo) {
	const sign = useMemo(() => signTexture(name), [name]);
	const wood = useMemo(() => {
		const map = timber.clone();
		map.repeat.x = width / 8;
		return map;
	}, [width]);
	const signX = -width / 2 + SIGN_WIDTH / 2 - 0.1;

	return (
		<RigidBody
			type="fixed"
			colliders={false}
			position={[x, 0, z]}
			rotation={[0, turn, 0]}
		>
			<CuboidCollider
				args={[width / 2 + 0.2, 1.5, DEPTH / 2]}
				position={[0, 1.5, 0]}
			/>
			<mesh position={[0, 2.05, -DEPTH / 2 + 0.2]} receiveShadow>
				<boxGeometry args={[width - 0.2, 3.9, 0.12]} />
				<meshLambertMaterial map={wood} />
			</mesh>
			{[-1, 1].map((side) => (
				<mesh
					key={side}
					position={[(side * width) / 2, 2.05, 0.45]}
					rotation={[0, Math.PI / 2, 0]}
					renderOrder={2}
				>
					<planeGeometry args={[2.9, 3.7]} />
					<meshBasicMaterial
						color="#9fc3cf"
						transparent
						opacity={0.16}
						depthWrite={false}
						side={2}
					/>
				</mesh>
			))}
			<mesh position={[signX + 0.35, 4.5, DEPTH / 2 + 1.41]}>
				<planeGeometry args={[SIGN_WIDTH, SIGN_WIDTH * (160 / 1024)]} />
				<meshBasicMaterial map={sign} transparent color={[1.25, 1.22, 1.15]} />
			</mesh>
			{/* Trait de couleur propre au projet, sous l'enseigne. */}
			<mesh position={[0, 4.21, DEPTH / 2 + 1.41]}>
				<planeGeometry args={[width + 1.8, 0.05]} />
				<meshBasicMaterial color={color} />
			</mesh>
			<group position={[0, 0.12, 0]}>{PROPS[id]}</group>
		</RigidBody>
	);
}

/** Portique de départ, en acier. */
function StartArch() {
	const sign = useMemo(() => signTexture("Cédric Righi"), []);
	return (
		<RigidBody type="fixed" colliders={false} position={[0.9, 0, 91]}>
			{[-1, 1].map((side) => (
				<group key={side}>
					<CuboidCollider
						args={[0.35, 2, 0.35]}
						position={[0, 2, side * 6.2]}
					/>
					{[-0.42, 0.42].map((x) => (
						<mesh key={x} position={[x, 3.4, side * 6.2]} castShadow>
							<boxGeometry args={[0.16, 6.8, 0.16]} />
							<meshLambertMaterial color={STEEL} />
						</mesh>
					))}
				</group>
			))}
			<mesh position={[0, 6.3, 0]} castShadow>
				<boxGeometry args={[0.96, 1.4, 13]} />
				<meshLambertMaterial color={STEEL} />
			</mesh>
			{[-1, 1].map((side) => (
				<group key={side} rotation={[0, (side * Math.PI) / 2, 0]}>
					<mesh position={[0, 6.32, 0.49]}>
						<planeGeometry args={[8.4, 1.31]} />
						<meshBasicMaterial
							map={sign}
							transparent
							color={[1.3, 1.27, 1.2]}
						/>
					</mesh>
					<mesh position={[0, 5.62, 0.49]}>
						<planeGeometry args={[13, 0.07]} />
						<meshBasicMaterial color={[3, 2.4, 1.6]} />
					</mesh>
				</group>
			))}
		</RigidBody>
	);
}

/** Grand marquage peint devant la grille des stands. */
function GroundTitle() {
	const texture = useMemo(
		() =>
			drawTexture(2048, 460, (c) => {
				c.textAlign = "center";
				c.textBaseline = "alphabetic";
				c.fillStyle = "#efece2";
				c.font = '700 270px "Archivo Variable", system-ui, sans-serif';
				c.fillText("CÉDRIC RIGHI", 1024, 262);
				c.font = '500 92px "Archivo Variable", system-ui, sans-serif';
				c.fillText("Développeur fullstack", 1024, 398);
				// La peinture s'use par endroits.
				c.globalCompositeOperation = "destination-out";
				for (let i = 0; i < 2600; i++) {
					c.globalAlpha = 0.25 + ((i * 37) % 10) / 22;
					c.fillRect(
						(i * 787.3) % 2048,
						(i * 191.7) % 460,
						2 + ((i * 13) % 7),
						1.5 + ((i * 7) % 3),
					);
				}
			}),
		[],
	);
	return (
		<mesh
			position={[0, FLOOR + 0.02, 62.6]}
			rotation={[-Math.PI / 2, 0, 0]}
			receiveShadow
			renderOrder={1}
		>
			<planeGeometry args={[18, 18 * (460 / 2048)]} />
			<meshLambertMaterial
				map={texture}
				transparent
				opacity={0.72}
				depthWrite={false}
			/>
		</mesh>
	);
}

/** Bacs plantés entre les stands. */
const PLANTERS = [-23.2, -9.2, 9.2, 23.2].map((x) => ({
	x,
	z: Math.abs(x) > 15 ? 49 : 45.5,
}));
const LAMPS: [number, number, number][] = [
	[-38, 58, Math.PI / 2],
	[-38, 72, Math.PI / 2],
	[38, 58, -Math.PI / 2],
	[38, 72, -Math.PI / 2],
	[-21.6, 84, Math.PI],
	[21.6, 84, Math.PI],
];
/** Voitures d'invités, garées le nez au muret. */
const GUESTS: [number, number][] = [
	[-29.6, 0],
	[-26.4, 1],
	[-16.8, 3],
	[23.2, 2],
	[29.6, 4],
];
const GUEST_Z = 81.4;
/** Muret entre le paddock et la piste, ouvert au milieu et sur les bords. */
const WALLS: [number, number][] = [
	[-22, 16],
	[22, 16],
];

/** Les invités, et la voiture en vitrine chez CarFinder. */
export const PADDOCK_CARS: Parked[] = [
	...GUESTS.map(([x, paint]) => ({
		x,
		y: FLOOR,
		z: GUEST_Z,
		turn: 0,
		paint: PAINTS[paint],
	})),
	...STANDS.filter(({ id }) => id === "carfinder").map(({ x, z, turn }) => ({
		x: x + 3.1 * Math.cos(turn) + 0.5 * Math.sin(turn),
		y: 0.32,
		z: z - 3.1 * Math.sin(turn) + 0.5 * Math.cos(turn),
		turn,
		paint: "#7d3a2e",
	})),
];

function structures() {
	const b = new Builder();
	for (const { x, z, turn, width, id, color } of STANDS) {
		b.at(x, 0, z, turn);
		frame(b, width);
		FURNITURE[id]?.(b, width);
		// Totem au bord du stand, à la couleur du projet.
		b.at(x, 0, z, turn);
		b.box([width / 2 + 0.75, 0, DEPTH / 2 + 0.6], [0.5, 2.5, 0.16], STEEL);
		b.box([width / 2 + 0.75, 1.9, DEPTH / 2 + 0.69], [0.32, 0.32, 0.02], color);
	}
	for (const { x, z } of PLANTERS) {
		b.at(x, 0, z);
		b.box([0, 0, 0], [2.5, 0.7, 1.5], PALE);
		b.box([0, 0.66, 0], [2.3, 0.06, 1.3], "#5b4a37");
		for (let i = 0; i < 9; i++) {
			const px = ((i * 0.73) % 2.1) - 1.05;
			const pz = ((i * 0.41) % 1) - 0.5;
			b.box(
				[px, 0.7, pz],
				[0.34, 0.42, 0.34],
				i % 3 ? "#7d8b52" : "#97a263",
				[0.25, 0.25],
			);
		}
		// Petit cyprès taillé.
		b.tube([0, 0.7, 0], 0.42, 0.34, 1.6, "#4a5e36", 9);
		b.tube([0, 2.3, 0], 0.34, 0, 1.7, "#566c3f", 9);
	}
	for (const [x, z, turn] of LAMPS) lamp(b.at(x, 0, z, turn), 5.6);
	for (const [x, length] of WALLS) {
		b.at(x, 0, 84.6);
		b.box([0, 0, 0], [length, 0.85, 0.3], PALE);
		b.box([0, 0.85, 0], [length + 0.1, 0.07, 0.4], STEEL);
	}
	for (const [x, z, turn] of [
		[-9.4, 48.6, 0],
		[9.4, 48.6, 0],
	])
		bench(b.at(x, FLOOR, z, turn));

	// Allée claire devant les stands, et places des invités.
	b.at(0, 0, 0);
	for (const side of [-1, 1])
		for (let i = 0; i < 6; i++) {
			const x = side * (15.2 + i * 3.2);
			b.quad(
				[x - 0.05, FLOOR + 0.012, 84],
				[x + 0.05, FLOOR + 0.012, 84],
				[x + 0.05, FLOOR + 0.012, 78.8],
				[x - 0.05, FLOOR + 0.012, 78.8],
				"#e6e2d6",
			);
		}
	return b.build();
}

/** Lumières : réglettes sous les toits, lampadaires. */
function lights() {
	const b = new Builder();
	for (const { id, x, z, turn, width } of STANDS) {
		b.at(x, 0, z, turn);
		b.box([0, 4.06, DEPTH / 2 + 0.9], [width + 0.6, 0.035, 0.07], "#ffe4b8");
		for (const side of id === "noctalis" ? [-3.4, 3.4] : [0])
			addLamp(...b.to([side, 3.6, DEPTH / 2 - 0.4]), 13, 1.1, [1, 0.8, 0.56]);
		b.box([0, 4.0, -DEPTH / 2 + 0.55], [width - 0.6, 0.04, 0.08], "#ffe4b8");
	}
	for (const [x, z, turn] of LAMPS) lampGlow(b.at(x, 0, z, turn), 5.6);
	return b.build();
}

export default function Paddock() {
	return (
		<>
			<Tarmac
				x={PADDOCK.x}
				z={PADDOCK.z + 3}
				width={PADDOCK.width}
				depth={PADDOCK.depth + 14}
				height={FLOOR}
			/>
			<GroundTitle />
			<Built make={structures} map={plaster} />
			<Built make={lights} glow={[2.6, 2.3, 1.8]} />
			{STANDS.map((stand) => (
				<Stand key={stand.name} {...stand} />
			))}
			<StartArch />
			<RigidBody type="fixed" colliders={false}>
				{PLANTERS.map(({ x, z }) => (
					<CuboidCollider
						key={x}
						args={[1.25, 0.6, 0.75]}
						position={[x, 0.6, z]}
					/>
				))}
				{LAMPS.map(([x, z]) => (
					<CylinderCollider
						key={`${x}${z}`}
						args={[2, 0.14]}
						position={[x, 2, z]}
					/>
				))}
				{GUESTS.map(([x]) => (
					<CuboidCollider
						key={x}
						args={[0.86, 0.8, 2]}
						position={[x, 0.8, GUEST_Z]}
					/>
				))}
				{WALLS.map(([x, length]) => (
					<CuboidCollider
						key={x}
						args={[length / 2, 0.6, 0.18]}
						position={[x, 0.6, 84.6]}
					/>
				))}
			</RigidBody>
		</>
	);
}
