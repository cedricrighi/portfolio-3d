import { useEffect, useMemo, useRef } from "react";
import type {
	BufferGeometry,
	ColorRepresentation,
	Mesh,
	MeshBasicMaterial,
	Texture,
} from "three";
import { useDaylight } from "./Daylight";
import { Triangles, type Vec3 } from "./geometry";
import { addLamp, shared } from "./light";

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

	/** Coordonnées dans l'île d'un point donné par rapport à la pose en cours. */
	to([x, y, z]: Vec3): Vec3 {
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

	build() {
		return this.shape.build();
	}
}

/** Construit une fois, dessine en un appel, et libère la mémoire en partant. */
export function Built({
	make,
	map,
	glow,
	night,
	castShadow = true,
}: {
	make: () => BufferGeometry;
	map?: Texture;
	/** Luminosité propre : au-dessus de 1, la pièce déborde dans le halo. */
	glow?: ColorRepresentation | [number, number, number];
	/** Vrai : éteint le jour, allumé la nuit. */
	night?: boolean;
	castShadow?: boolean;
}) {
	const light = useRef<MeshBasicMaterial>(null);
	const mesh = useRef<Mesh>(null);
	useDaylight(() => {
		if (!night || !light.current || !mesh.current) return;
		const power = shared.ambiance.value[0];
		mesh.current.visible = power > 0.01;
		light.current.opacity = power;
	});
	const geometry = useMemo(make, []);
	useEffect(() => () => geometry.dispose(), [geometry]);
	return (
		<mesh
			ref={mesh}
			geometry={geometry}
			castShadow={castShadow && !glow}
			receiveShadow
		>
			{glow ? (
				<meshBasicMaterial
					ref={light}
					vertexColors
					color={glow}
					side={2}
					transparent={night}
				/>
			) : (
				<meshLambertMaterial vertexColors map={map} side={2} />
			)}
		</mesh>
	);
}

/** Lampadaire : fût, crosse et tête. La lumière est dessinée à part. */
export function lamp(b: Builder, height = 4.6) {
	b.tube([0, 0, 0], 0.09, 0.05, height, "#30373b", 8);
	b.tube([0, 0, 0], 0.17, 0.13, 0.35, "#30373b", 8);
	b.box([0, height - 0.04, 0.42], [0.09, 0.07, 1], "#30373b");
	b.box([0, height - 0.12, 0.86], [0.24, 0.1, 0.5], "#30373b");
}
export const lampGlow = (b: Builder, height = 4.6) => {
	addLamp(...b.to([0, height - 0.35, 0.86]), 14, 1.15);
	return b.box([0, height - 0.15, 0.86], [0.18, 0.03, 0.42], "#ffe2b0");
};

export function bench(b: Builder) {
	for (const x of [-0.75, 0.75])
		b.box([x, 0, 0], [0.08, 0.42, 0.44], "#30373b");
	for (const z of [-0.15, 0, 0.15])
		b.box([0, 0.42, z], [1.9, 0.05, 0.12], "#a47b52");
	for (const y of [0.62, 0.78])
		b.box([0, y, -0.25], [1.9, 0.11, 0.05], "#a47b52");
}
