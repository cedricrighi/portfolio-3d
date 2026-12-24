import {
	BufferAttribute,
	BufferGeometry,
	CanvasTexture,
	Color,
	SRGBColorSpace,
} from "three";

export type Vec3 = [number, number, number];

/** Assemble des triangles colorés en un seul maillage à facettes. */
export class Triangles {
	private positions: number[] = [];
	private colors: number[] = [];
	private tint = new Color();

	add(a: Vec3, b: Vec3, c: Vec3, color: string) {
		this.positions.push(...a, ...b, ...c);
		this.tint.set(color);
		for (let i = 0; i < 3; i++)
			this.colors.push(this.tint.r, this.tint.g, this.tint.b);
	}

	quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, color: string) {
		this.add(a, b, c, color);
		this.add(a, c, d, color);
	}

	build() {
		const geometry = new BufferGeometry();
		geometry.setAttribute(
			"position",
			new BufferAttribute(new Float32Array(this.positions), 3),
		);
		geometry.setAttribute(
			"color",
			new BufferAttribute(new Float32Array(this.colors), 3),
		);
		geometry.computeVertexNormals();
		return geometry;
	}
}

/** Texture dessinée au canevas : panneaux, stores rayés, lignes de terrain. */
export function drawTexture(
	width: number,
	height: number,
	draw: (context: CanvasRenderingContext2D) => void,
) {
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext("2d");
	if (context) draw(context);
	const texture = new CanvasTexture(canvas);
	texture.colorSpace = SRGBColorSpace;
	texture.anisotropy = 4;
	return texture;
}

export const signTexture = (
	text: string,
	background: string,
	ink = "#ffffff",
) =>
	drawTexture(1024, 160, (c) => {
		c.fillStyle = background;
		c.fillRect(0, 0, 1024, 160);
		c.fillStyle = ink;
		c.textAlign = "center";
		c.textBaseline = "middle";
		let size = 112;
		do {
			c.font = `800 ${size}px "Nunito Variable", "Avenir Next", "Segoe UI", system-ui, sans-serif`;
			size -= 6;
		} while (c.measureText(text).width > 940);
		c.fillText(text, 512, 88);
	});
