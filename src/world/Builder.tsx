import { useEffect, useMemo } from "react";
import type { BufferGeometry, ColorRepresentation, Texture } from "three";
import { Triangles, type Vec3 } from "./geometry";

/**
 * Assemble un lieu entier dans un seul maillage : murs, mobilier, garde-corps…
 * Une maison ou cent coûtent alors le même appel de dessin.
 */
export class Builder {
	private shape = new Triangles();
	private place = { x: 0, y: 0, z: 0, sin: 0, cos: 1 };

	/** Les pièces suivantes sont posées par rapport à ce point. */
	at(x: number, y: number, z: number, turn = 0) {
		this.place = { x, y, z, sin: Math.sin(turn), cos: Math.cos(turn) };
		return this;
	}

	private to([x, y, z]: Vec3): Vec3 {
		const { place: p } = this;
		return [p.x + x * p.cos + z * p.sin, p.y + y, p.z - x * p.sin + z * p.cos];
	}

	quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, color: string) {
		this.shape.quad(this.to(a), this.to(b), this.to(c), this.to(d), color);
		return this;
	}

	triangle(a: Vec3, b: Vec3, c: Vec3, color: string) {
		this.shape.add(this.to(a), this.to(b), this.to(c), color);
		return this;
	}

	/** Bloc posé sur sa base, éventuellement plus étroit en haut. */
	box(
		[x, y, z]: Vec3,
		[width, height, depth]: Vec3,
		color: string,
		top: [number, number] = [1, 1],
	) {
		const [w, d] = [width / 2, depth / 2];
		const [tw, td] = [w * top[0], d * top[1]];
		const low: Vec3[] = [
			[x - w, y, z + d],
			[x + w, y, z + d],
			[x + w, y, z - d],
			[x - w, y, z - d],
		];
		const high: Vec3[] = [
			[x - tw, y + height, z + td],
			[x + tw, y + height, z + td],
			[x + tw, y + height, z - td],
			[x - tw, y + height, z - td],
		];
		for (let i = 0; i < 4; i++) {
			const next = (i + 1) % 4;
			this.quad(low[i], low[next], high[next], high[i], color);
		}
		this.quad(high[0], high[1], high[2], high[3], color);
		if (y > 0.05) this.quad(low[3], low[2], low[1], low[0], color);
		return this;
	}

	/** Cylindre ou cône vertical. */
	tube(
		[x, y, z]: Vec3,
		bottom: number,
		top: number,
		height: number,
		color: string,
		sides = 10,
	) {
		for (let i = 0; i < sides; i++) {
			const a = (i / sides) * Math.PI * 2;
			const b = ((i + 1) / sides) * Math.PI * 2;
			const rim = (angle: number, radius: number, up: number): Vec3 => [
				x + Math.sin(angle) * radius,
				y + up,
				z + Math.cos(angle) * radius,
			];
			this.quad(
				rim(a, bottom, 0),
				rim(b, bottom, 0),
				rim(b, top, height),
				rim(a, top, height),
				color,
			);
			if (top > 0)
				this.triangle(
					rim(a, top, height),
					rim(b, top, height),
					[x, y + height, z],
					color,
				);
		}
		return this;
	}

	/** Roue couchée sur l'axe x. */
	wheel([x, y, z]: Vec3, radius: number, width: number, color: string) {
		const sides = 12;
		for (let i = 0; i < sides; i++) {
			const a = (i / sides) * Math.PI * 2;
			const b = ((i + 1) / sides) * Math.PI * 2;
			const rim = (angle: number, across: number): Vec3 => [
				x + across,
				y + Math.sin(angle) * radius,
				z + Math.cos(angle) * radius,
			];
			const half = width / 2;
			this.quad(
				rim(a, -half),
				rim(a, half),
				rim(b, half),
				rim(b, -half),
				color,
			);
			for (const side of [-1, 1])
				this.triangle(
					rim(side > 0 ? b : a, side * half),
					rim(side > 0 ? a : b, side * half),
					[x + side * half, y, z],
					"#8f959a",
				);
		}
		return this;
	}

	build() {
		return this.shape.build();
	}
}

/** Construit une fois, dessine en un appel, et libère la mémoire en partant. */
export function Built({
	make,
	map,
	glow,
	castShadow = true,
}: {
	make: () => BufferGeometry;
	map?: Texture;
	/** Luminosité propre : au-dessus de 1, la pièce déborde dans le halo. */
	glow?: ColorRepresentation | [number, number, number];
	castShadow?: boolean;
}) {
	const geometry = useMemo(make, []);
	useEffect(() => () => geometry.dispose(), [geometry]);
	return (
		<mesh geometry={geometry} castShadow={castShadow && !glow} receiveShadow>
			{glow ? (
				<meshBasicMaterial vertexColors color={glow} side={2} />
			) : (
				<meshLambertMaterial vertexColors map={map} side={2} />
			)}
		</mesh>
	);
}

/** Voiture décorative : une vingtaine de faces par volume, vue de loin. */
export function parkedCar(b: Builder, paint: string) {
	const glass = "#20292f";
	b.box([0, 0.26, 0], [1.72, 0.36, 4], paint, [1, 0.985]);
	b.box([0, 0.62, 0], [1.72, 0.26, 3.94], paint, [0.93, 0.94]);
	b.box([0, 0.88, -0.3], [1.54, 0.5, 2.5], glass, [0.8, 0.66]);
	b.box([0, 1.375, -0.3], [1.24, 0.045, 1.66], paint, [0.94, 0.94]);
	b.box([0, 0.2, 0], [1.6, 0.16, 3.96], "#15181a");
	for (const x of [-0.8, 0.8])
		for (const z of [-1.24, 1.26]) b.wheel([x, 0.31, z], 0.31, 0.2, "#17191b");
	for (const x of [-0.62, 0.62]) {
		b.box([x, 0.58, 1.95], [0.34, 0.13, 0.06], "#f0efe6");
		b.box([x, 0.62, -1.95], [0.32, 0.14, 0.06], "#a3271f");
	}
	return b;
}

export const PAINTS = [
	"#c9c6bd",
	"#6f7f86",
	"#a34a37",
	"#35536b",
	"#d9b45c",
	"#4d5a48",
];

/** Lampadaire : fût, crosse et tête. La lumière est dessinée à part. */
export function lamp(b: Builder, height = 4.6) {
	b.tube([0, 0, 0], 0.09, 0.05, height, "#30373b", 8);
	b.tube([0, 0, 0], 0.17, 0.13, 0.35, "#30373b", 8);
	b.box([0, height - 0.04, 0.42], [0.09, 0.07, 1], "#30373b");
	b.box([0, height - 0.12, 0.86], [0.24, 0.1, 0.5], "#30373b");
}
export const lampGlow = (b: Builder, height = 4.6) =>
	b.box([0, height - 0.15, 0.86], [0.18, 0.03, 0.42], "#ffe2b0");

export function bench(b: Builder) {
	for (const x of [-0.75, 0.75])
		b.box([x, 0, 0], [0.08, 0.42, 0.44], "#30373b");
	for (const z of [-0.15, 0, 0.15])
		b.box([0, 0.42, z], [1.9, 0.05, 0.12], "#a47b52");
	for (const y of [0.62, 0.78])
		b.box([0, y, -0.25], [1.9, 0.11, 0.05], "#a47b52");
}
