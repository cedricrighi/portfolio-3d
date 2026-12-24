import { useFrame } from "@react-three/fiber";
import { type RefObject, useMemo, useRef } from "react";
import { type Group, type MeshBasicMaterial, Vector3 } from "three";
import { drawTexture } from "./geometry";
import { STATIONS } from "./layout";
import { daylight } from "./light";
import { clamp } from "./noise";
import { groundAt } from "./terrain";

const WIDTH = 3.7;
const LENGTH = 6.4;

/** Marquage au sol : cadre fin et angles appuyés. */
const paint = drawTexture(222, 384, (c) => {
	c.strokeStyle = "rgb(240 236 226 / 92%)";
	c.lineWidth = 5;
	c.strokeRect(8, 8, 206, 368);
	c.lineWidth = 13;
	for (const [x, y, dx, dy] of [
		[8, 8, 1, 1],
		[214, 8, -1, 1],
		[8, 376, 1, -1],
		[214, 376, -1, -1],
	]) {
		c.beginPath();
		c.moveTo(x, y + dy * 52);
		c.lineTo(x, y);
		c.lineTo(x + dx * 52, y);
		c.stroke();
	}
	c.font = '700 104px "Archivo Variable", system-ui, sans-serif';
	c.fillStyle = "rgb(240 236 226 / 80%)";
	c.textAlign = "center";
	c.textBaseline = "middle";
	c.fillText("P", 111, 200);
});

/** Lueur douce, plus forte sur les bords. */
const halo = drawTexture(128, 128, (c) => {
	const image = c.createImageData(128, 128);
	for (let y = 0; y < 128; y++)
		for (let x = 0; x < 128; x++) {
			const edge = Math.min(x, y, 127 - x, 127 - y) / 64;
			const frame = Math.exp(-(((edge - 0.2) / 0.13) ** 2));
			const alpha = Math.min(1, frame + (edge > 0.2 ? 0.18 : 0));
			image.data.set([255, 255, 255, alpha * 255], (y * 128 + x) * 4);
		}
	c.putImageData(image, 0, 0);
});

const position = new Vector3();

/** Les places de parking des stands : elles s'éclairent quand on approche. */
export default function Spots({ car }: { car: RefObject<Group | null> }) {
	const lights = useRef<(MeshBasicMaterial | null)[]>([]);
	const spots = useMemo(
		() =>
			STATIONS.map((station) => ({
				...station,
				y: groundAt(station.x, station.z) + 0.05,
			})),
		[],
	);

	useFrame(({ clock }) => {
		if (!car.current) return;
		car.current.getWorldPosition(position);
		spots.forEach((spot, i) => {
			const light = lights.current[i];
			if (!light) return;
			const distance = Math.hypot(spot.x - position.x, spot.z - position.z);
			const near = clamp(1 - (distance - spot.reach) / 17);
			const pulse = 0.82 + 0.18 * Math.sin(clock.elapsedTime * 2.6);
			light.opacity = near * near * pulse * (0.6 - daylight.night * 0.36);
		});
	});

	return spots.map((spot, i) => (
		<group
			key={spot.id}
			position={[spot.x, spot.y, spot.z]}
			rotation={[0, spot.turn, 0]}
		>
			<mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow renderOrder={1}>
				<planeGeometry args={[WIDTH, LENGTH]} />
				<meshLambertMaterial map={paint} transparent depthWrite={false} />
			</mesh>
			<mesh
				rotation={[-Math.PI / 2, 0, 0]}
				position={[0, 0.012, 0]}
				renderOrder={2}
			>
				<planeGeometry args={[WIDTH + 1.7, LENGTH + 1.7]} />
				<meshBasicMaterial
					ref={(node) => {
						lights.current[i] = node;
					}}
					map={halo}
					color={[1.5, 1.32, 0.98]}
					transparent
					opacity={0}
					depthWrite={false}
				/>
			</mesh>
		</group>
	));
}
