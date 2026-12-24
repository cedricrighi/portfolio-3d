import { useLoader } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { type ReactNode, useMemo } from "react";
import { SRGBColorSpace, TextureLoader } from "three";
import { type SectionId, sectionById } from "../content";
import { drawTexture, signTexture } from "./geometry";
import { PADDOCK, SPOT_DISTANCE, STANDS } from "./layout";

const DEPTH = 6;

function usePicture(url: string) {
	const texture = useLoader(TextureLoader, url);
	texture.colorSpace = SRGBColorSpace;
	texture.anisotropy = 4;
	return texture;
}

type StandInfo = (typeof STANDS)[number];

const Plinth = () => (
	<mesh position={[0, 0.25, 0]} castShadow receiveShadow>
		<cylinderGeometry args={[1.25, 1.35, 0.5, 10]} />
		<meshLambertMaterial color="#fffaf0" flatShading />
	</mesh>
);

const MiniCar = ({ color }: { color: string }) => (
	<group rotation={[0, 0.7, 0]} position={[0, 0.6, 0]}>
		<Plinth />
		<mesh position={[0, 0.42, 0]} castShadow>
			<boxGeometry args={[0.8, 0.34, 1.9]} />
			<meshLambertMaterial color={color} />
		</mesh>
		<mesh position={[0, 0.72, -0.12]} castShadow>
			<boxGeometry args={[0.68, 0.3, 1.05]} />
			<meshLambertMaterial color="#22303f" />
		</mesh>
	</group>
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
				<boxGeometry args={[1.66, 3.4, 0.18]} />
				<meshLambertMaterial color="#1b1f27" />
			</mesh>
			<mesh position={[0, 0, 0.1]}>
				<planeGeometry args={[1.5, 3.24]} />
				<meshBasicMaterial map={texture} />
			</mesh>
		</group>
	);
};

/** Capture du projet, affichée au fond du stand. */
const Poster = ({ picture }: { picture: string }) => {
	const texture = usePicture(picture);
	return (
		<mesh position={[-1.4, 2.15, -DEPTH / 2 + 0.26]}>
			<planeGeometry args={[5.4, 3.04]} />
			<meshBasicMaterial map={texture} />
		</mesh>
	);
};

const screenOf = (app: number) =>
	sectionById("noctalis").apps?.[app].screens[0].src ?? "";

/** L'objet exposé dans chaque stand. */
const PROPS: Partial<Record<SectionId, ReactNode>> = {
	noctalis: (
		<>
			<Phone x={-2.6} turn={0.25} screen={screenOf(0)} />
			<Phone x={2.6} turn={-0.25} screen={screenOf(1)} />
		</>
	),
	"desktop-polo": (
		<>
			<Poster picture={sectionById("desktop-polo").picture ?? ""} />
			<group position={[3.4, 0, 1]}>
				<MiniCar color="#1f5fb8" />
			</group>
		</>
	),
	geocode: (
		<>
			<Poster picture={sectionById("geocode").picture ?? ""} />
			<group position={[3.4, 0, 1]}>
				<Plinth />
				<mesh position={[0, 1.4, 0]} castShadow>
					<boxGeometry args={[0.75, 1.9, 0.5]} />
					<meshLambertMaterial color="#f4f7f3" />
				</mesh>
				<mesh position={[0, 1.75, 0.26]}>
					<planeGeometry args={[0.5, 0.55]} />
					<meshBasicMaterial color="#3ecf8e" />
				</mesh>
			</group>
		</>
	),
	carfinder: (
		<>
			<Poster picture={sectionById("carfinder").picture ?? ""} />
			<group position={[3.4, 0, 1]}>
				<MiniCar color="#e9e4d8" />
			</group>
		</>
	),
	"systeme-solaire": (
		<>
			<Poster picture={sectionById("systeme-solaire").picture ?? ""} />
			<group position={[3.4, 0, 1]}>
				<Plinth />
				<mesh position={[0, 1.6, 0]} castShadow>
					<icosahedronGeometry args={[0.72, 1]} />
					<meshLambertMaterial color="#ffb932" emissive="#a85a00" flatShading />
				</mesh>
				<mesh position={[0, 1.6, 0]} rotation={[1.25, 0.2, 0]}>
					<torusGeometry args={[1.25, 0.04, 4, 28]} />
					<meshLambertMaterial color="#e6e8f5" />
				</mesh>
				<mesh position={[1.2, 1.75, 0.35]}>
					<icosahedronGeometry args={[0.17, 0]} />
					<meshLambertMaterial color="#59b7e8" flatShading />
				</mesh>
			</group>
		</>
	),
};

function Stand({ id, name, color, x, z, turn, width }: StandInfo) {
	const { sign, stripes } = useMemo(
		() => ({
			sign: signTexture(name, color),
			stripes: drawTexture(512, 64, (c) => {
				const count = Math.round(width / 1.25) | 1;
				for (let i = 0; i < count; i++) {
					c.fillStyle = i % 2 ? "#fffaf0" : color;
					c.fillRect((i * 512) / count, 0, 512 / count + 1, 64);
				}
			}),
		}),
		[name, color, width],
	);
	const signWidth = Math.min(width - 1, 9.6);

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
				<meshLambertMaterial color="#efe6d2" />
			</mesh>
			<mesh position={[0, 2.1, -DEPTH / 2 + 0.12]} castShadow receiveShadow>
				<boxGeometry args={[width, 4.2, 0.24]} />
				<meshLambertMaterial color="#fffaf0" />
			</mesh>
			{[-1, 1].map((side) => (
				<mesh
					key={side}
					position={[side * (width / 2 - 0.1), 1.9, DEPTH / 2 - 0.2]}
					castShadow
				>
					<boxGeometry args={[0.2, 3.8, 0.2]} />
					<meshLambertMaterial color="#fffaf0" />
				</mesh>
			))}
			<mesh position={[0, 4.05, 0.15]} rotation={[0.09, 0, 0]} castShadow>
				<boxGeometry args={[width + 0.5, 0.14, DEPTH + 0.6]} />
				<meshLambertMaterial map={stripes} />
			</mesh>
			<mesh position={[0, 4.75, DEPTH / 2]} castShadow>
				<boxGeometry args={[signWidth, 1.5, 0.2]} />
				<meshLambertMaterial color={color} />
			</mesh>
			<mesh position={[0, 4.75, DEPTH / 2 + 0.11]}>
				<planeGeometry
					args={[signWidth - 0.2, (signWidth - 0.2) * (160 / 1024)]}
				/>
				<meshBasicMaterial map={sign} />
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
				c.strokeStyle = "#fffaf0";
				c.lineWidth = 9;
				c.strokeRect(6, 6, 116, 212);
				c.fillStyle = color;
				c.globalAlpha = 0.55;
				c.fillRect(11, 11, 106, 202);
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

function StartArch() {
	const sign = useMemo(() => signTexture("Cédric Righi", "#e2493b"), []);
	return (
		<RigidBody type="fixed" colliders={false} position={[0.9, 0, 91]}>
			{[-1, 1].map((side) => (
				<group key={side}>
					<CuboidCollider
						args={[0.35, 2, 0.35]}
						position={[0, 2, side * 6.2]}
					/>
					<mesh position={[0, 3, side * 6.2]} castShadow>
						<boxGeometry args={[0.6, 6, 0.6]} />
						<meshLambertMaterial color="#fffaf0" />
					</mesh>
				</group>
			))}
			<mesh position={[0, 6.2, 0]} castShadow>
				<boxGeometry args={[0.5, 2.1, 13]} />
				<meshLambertMaterial color="#e2493b" />
			</mesh>
			{[-1, 1].map((side) => (
				<mesh
					key={side}
					position={[side * 0.26, 6.2, 0]}
					rotation={[0, (side * Math.PI) / 2, 0]}
				>
					<planeGeometry args={[11.5, 1.8]} />
					<meshBasicMaterial map={sign} />
				</mesh>
			))}
		</RigidBody>
	);
}

export default function Paddock() {
	return (
		<>
			<mesh
				position={[PADDOCK.x, 0.028, PADDOCK.z + 3]}
				rotation={[-Math.PI / 2, 0, 0]}
				receiveShadow
			>
				<planeGeometry args={[PADDOCK.width, PADDOCK.depth + 14]} />
				<meshLambertMaterial color="#6b707a" />
			</mesh>
			{STANDS.map((stand) => (
				<Stand key={stand.name} {...stand} />
			))}
			<StartArch />
		</>
	);
}
