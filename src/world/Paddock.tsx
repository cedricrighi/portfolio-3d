import { useLoader } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { type ReactNode, useMemo } from "react";
import { RepeatWrapping, SRGBColorSpace, TextureLoader } from "three";
import { type SectionId, sectionById } from "../content";
import { Triangles, asphalt, drawTexture, signTexture } from "./geometry";
import { PADDOCK, SPOT_DISTANCE, STANDS } from "./layout";
import { ASPHALT, CONCRETE, STEEL, WHITE } from "./palette";

const DEPTH = 6;

function usePicture(url: string) {
	const texture = useLoader(TextureLoader, url);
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
	const slab = useMemo(() => {
		const [left, right] = [x - width / 2, x + width / 2];
		const [back, front] = [z - depth / 2, z + depth / 2];
		const all = new Triangles();
		all.quad(
			[left, height, back],
			[left, height, front],
			[right, height, front],
			[right, height, back],
			ASPHALT,
		);
		return all.build();
	}, [x, z, width, depth, height]);
	return (
		<mesh geometry={slab} receiveShadow>
			<meshLambertMaterial vertexColors map={asphalt} />
		</mesh>
	);
}

const Plinth = () => (
	<mesh position={[0, 0.2, 0]} castShadow receiveShadow>
		<boxGeometry args={[1.7, 0.4, 1.7]} />
		<meshLambertMaterial color={CONCRETE} />
	</mesh>
);

const Phone = ({
	x,
	turn,
	screen,
}: { x: number; turn: number; screen: string }) => {
	const texture = usePicture(screen);
	return (
		<group position={[x, 1.75, 0.6]} rotation={[-0.08, turn, 0]}>
			<mesh castShadow>
				<boxGeometry args={[1.62, 3.36, 0.12]} />
				<meshLambertMaterial color="#15181a" />
			</mesh>
			<mesh position={[0, 0, 0.07]}>
				<planeGeometry args={[1.5, 3.24]} />
				<meshBasicMaterial map={texture} />
			</mesh>
		</group>
	);
};

/** Capture du projet, sur un grand écran au fond du stand. */
const Screen = ({ picture, x = 0 }: { picture: string; x?: number }) => {
	const texture = usePicture(picture);
	return (
		<group position={[x, 1.98, -DEPTH / 2 + 0.34]}>
			<mesh castShadow>
				<boxGeometry args={[5.56, 3.2, 0.12]} />
				<meshLambertMaterial color="#15181a" />
			</mesh>
			<mesh position={[0, 0, 0.07]}>
				<planeGeometry args={[5.4, 3.04]} />
				<meshBasicMaterial map={texture} />
			</mesh>
		</group>
	);
};

const screenOf = (app: number) =>
	sectionById("noctalis").apps?.[app].screens[0].src ?? "";
const pictureOf = (id: SectionId) => sectionById(id).picture ?? "";

/** Ce qui est exposé dans chaque stand. */
const PROPS: Partial<Record<SectionId, ReactNode>> = {
	noctalis: (
		<>
			<Phone x={-2.6} turn={0.2} screen={screenOf(0)} />
			<Phone x={2.6} turn={-0.2} screen={screenOf(1)} />
		</>
	),
	"desktop-polo": <Screen picture={pictureOf("desktop-polo")} />,
	geocode: (
		<>
			<Screen x={-1.3} picture={pictureOf("geocode")} />
			{/* Borne de recharge */}
			<group position={[3.4, 0, 1]}>
				<mesh position={[0, 0.98, 0]} castShadow>
					<boxGeometry args={[0.62, 1.96, 0.34]} />
					<meshLambertMaterial color={STEEL} />
				</mesh>
				<mesh position={[0, 1.55, 0.18]}>
					<planeGeometry args={[0.44, 0.5]} />
					<meshBasicMaterial color="#79b89c" />
				</mesh>
				<mesh position={[0, 0.9, 0.18]}>
					<circleGeometry args={[0.12, 20]} />
					<meshLambertMaterial color="#0f1214" />
				</mesh>
			</group>
		</>
	),
	carfinder: <Screen picture={pictureOf("carfinder")} />,
	"systeme-solaire": (
		<>
			<Screen x={-1.3} picture={pictureOf("systeme-solaire")} />
			<group position={[3.4, 0, 1]}>
				<Plinth />
				<mesh position={[0, 0.8, 0]}>
					<cylinderGeometry args={[0.03, 0.03, 0.8, 8]} />
					<meshLambertMaterial color={STEEL} />
				</mesh>
				<mesh position={[0, 1.65, 0]} castShadow>
					<sphereGeometry args={[0.5, 28, 18]} />
					<meshLambertMaterial color="#c8923f" emissive="#4d2a05" />
				</mesh>
				<mesh position={[0, 1.65, 0]} rotation={[1.3, 0.2, 0]}>
					<torusGeometry args={[1.05, 0.018, 6, 56]} />
					<meshLambertMaterial color="#8d8a80" />
				</mesh>
				<mesh position={[1.02, 1.72, 0.2]}>
					<sphereGeometry args={[0.13, 18, 12]} />
					<meshLambertMaterial color="#5d7f93" />
				</mesh>
			</group>
		</>
	),
};

/** Bardage de bois, en lames verticales. */
const timber = drawTexture(512, 64, (c) => {
	for (let i = 0; i < 16; i++) {
		const shade = ((i * 7) % 5) * 5;
		c.fillStyle = `rgb(${142 + shade} ${113 + shade} ${84 + shade})`;
		c.fillRect(i * 32, 0, 32, 64);
		c.fillStyle = "#4b3a2a";
		c.fillRect(i * 32, 0, 3, 64);
	}
});
timber.wrapS = RepeatWrapping;

const SIGN_WIDTH = 6;

/** Pavillon ouvert : dalle de béton, toit plat, mur du fond en bois. */
function Stand({ id, name, color, x, z, turn, width }: StandInfo) {
	const sign = useMemo(() => signTexture(name), [name]);

	return (
		<RigidBody
			type="fixed"
			colliders={false}
			position={[x, 0, z]}
			rotation={[0, turn, 0]}
		>
			<CuboidCollider
				args={[width / 2, 1.5, DEPTH / 2]}
				position={[0, 1.5, 0]}
			/>
			<mesh position={[0, 0.06, 0]} receiveShadow>
				<boxGeometry args={[width, 0.12, DEPTH]} />
				<meshLambertMaterial color={CONCRETE} />
			</mesh>
			<mesh position={[0, 1.95, -DEPTH / 2 + 0.12]} castShadow receiveShadow>
				<boxGeometry args={[width, 3.9, 0.24]} />
				<meshLambertMaterial map={timber} />
			</mesh>
			{[-1, 1].map((side) => (
				<mesh
					key={side}
					position={[side * (width / 2 - 0.1), 1.9, DEPTH / 2 - 0.2]}
					castShadow
				>
					<boxGeometry args={[0.12, 3.8, 0.12]} />
					<meshLambertMaterial color={STEEL} />
				</mesh>
			))}
			<mesh position={[0, 4.72, 0.1]} castShadow>
				<boxGeometry args={[width + 0.7, 0.14, DEPTH + 0.9]} />
				<meshLambertMaterial color={CONCRETE} />
			</mesh>
			<mesh position={[0, 4.2, 0.1]}>
				<boxGeometry args={[width + 0.2, 0.94, DEPTH + 0.3]} />
				<meshLambertMaterial color={STEEL} />
			</mesh>
			<mesh position={[0, 4.24, DEPTH / 2 + 0.26]}>
				<planeGeometry args={[SIGN_WIDTH, SIGN_WIDTH * (160 / 1024)]} />
				<meshBasicMaterial map={sign} transparent />
			</mesh>
			<mesh position={[0, 3.77, DEPTH / 2 + 0.2]}>
				<boxGeometry args={[width + 0.2, 0.08, 0.14]} />
				<meshLambertMaterial color={color} />
			</mesh>
			<group position={[0, 0.12, 0]}>{PROPS[id]}</group>
			<ParkingSpot color={color} z={SPOT_DISTANCE} />
		</RigidBody>
	);
}

/** Place peinte au sol devant le stand : c'est là qu'on se garera. */
export function ParkingSpot({
	color,
	x = 0,
	z,
	turn = 0,
}: { color: string; x?: number; z: number; turn?: number }) {
	const texture = useMemo(
		() =>
			drawTexture(128, 224, (c) => {
				c.fillStyle = color;
				c.globalAlpha = 0.34;
				c.fillRect(6, 6, 116, 212);
				c.globalAlpha = 1;
				c.strokeStyle = WHITE;
				c.lineWidth = 5;
				c.strokeRect(4, 4, 120, 216);
			}),
		[color],
	);
	return (
		<mesh
			position={[x, 0.05, z]}
			rotation={[-Math.PI / 2, 0, turn]}
			receiveShadow
		>
			<planeGeometry args={[3.6, 6.2]} />
			<meshLambertMaterial map={texture} transparent />
		</mesh>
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
					<mesh position={[0, 3.2, side * 6.2]} castShadow>
						<boxGeometry args={[0.32, 6.4, 0.32]} />
						<meshLambertMaterial color={STEEL} />
					</mesh>
				</group>
			))}
			<mesh position={[0, 6.2, 0]} castShadow>
				<boxGeometry args={[0.32, 1.35, 12.72]} />
				<meshLambertMaterial color={STEEL} />
			</mesh>
			{[-1, 1].map((side) => (
				<mesh
					key={side}
					position={[side * 0.17, 6.2, 0]}
					rotation={[0, (side * Math.PI) / 2, 0]}
				>
					<planeGeometry args={[8, 1.25]} />
					<meshBasicMaterial map={sign} transparent />
				</mesh>
			))}
		</RigidBody>
	);
}

export default function Paddock() {
	return (
		<>
			<Tarmac
				x={PADDOCK.x}
				z={PADDOCK.z + 3}
				width={PADDOCK.width}
				depth={PADDOCK.depth + 14}
				height={0.028}
			/>
			{STANDS.map((stand) => (
				<Stand key={stand.name} {...stand} />
			))}
			<StartArch />
		</>
	);
}
