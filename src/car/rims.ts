import { CanvasTexture, SRGBColorSpace } from "three";
import type { RimId } from "./cars";

const SIZE = 256;

/** Jantes dessinées de face. « origine » vient d'une image. */
export function drawRim(id: Exclude<RimId, "origine">) {
	const canvas = document.createElement("canvas");
	canvas.width = SIZE;
	canvas.height = SIZE;
	const c = canvas.getContext("2d");
	if (c) {
		c.translate(SIZE / 2, SIZE / 2);
		const { metal, edge } = {
			cinq: { metal: "#2a2e34", edge: "#cfd6dc" },
			turbine: { metal: "#33383f", edge: "#c98558" },
			croisillons: { metal: "#c9a24a", edge: "#f0d790" },
		}[id];
		const ring = (radius: number, width: number, color: string) => {
			c.beginPath();
			c.arc(0, 0, radius, 0, Math.PI * 2);
			c.lineWidth = width;
			c.strokeStyle = color;
			c.stroke();
		};
		const spoke = (points: [number, number][], fill: string) => {
			c.beginPath();
			points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
			c.closePath();
			c.fillStyle = fill;
			c.fill();
		};
		const turns = (count: number, draw: () => void) => {
			for (let i = 0; i < count; i++) {
				c.save();
				c.rotate((i / count) * Math.PI * 2);
				draw();
				c.restore();
			}
		};
		if (id === "cinq")
			turns(5, () => {
				spoke(
					[
						[-15, -12],
						[15, -12],
						[30, -118],
						[-30, -118],
					],
					metal,
				);
				spoke(
					[
						[-15, -14],
						[-10, -14],
						[-20, -118],
						[-30, -118],
					],
					edge,
				);
				spoke(
					[
						[15, -14],
						[10, -14],
						[20, -118],
						[30, -118],
					],
					edge,
				);
			});
		if (id === "turbine")
			turns(9, () => {
				spoke(
					[
						[-8, -14],
						[12, -14],
						[46, -110],
						[8, -118],
					],
					metal,
				);
				spoke(
					[
						[8, -14],
						[12, -14],
						[46, -110],
						[38, -113],
					],
					edge,
				);
			});
		if (id === "croisillons")
			turns(10, () => {
				for (const side of [-1, 1]) {
					spoke(
						[
							[side * -5, -16],
							[side * 5, -16],
							[side * 42, -112],
							[side * 31, -116],
						],
						metal,
					);
					spoke(
						[
							[side * 1, -16],
							[side * 4, -16],
							[side * 40, -112],
							[side * 36, -114],
						],
						edge,
					);
				}
			});
		ring(118, 12, metal);
		ring(122, 4, edge);
		c.beginPath();
		c.arc(0, 0, 24, 0, Math.PI * 2);
		c.fillStyle = metal;
		c.fill();
		ring(15, 3, edge);
	}
	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	texture.anisotropy = 4;
	return texture;
}
