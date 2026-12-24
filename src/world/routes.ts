import {
	HARBOUR,
	PADDOCK,
	STATIONS,
	VIEWPOINT,
	VILLAGE,
	ZONES,
} from "./layout";
import { SAMPLES } from "./terrain";

// Le réseau routier vu comme un graphe, pour guider jusqu'à une destination.

export interface Destination {
	id: string;
	name: string;
	kind: "project" | "garage" | "place";
	x: number;
	z: number;
}

const courts = ZONES.find(({ name }) => name === "Terrains de sport");

export const DESTINATIONS: Destination[] = [
	...STATIONS.map(
		({ id, name, x, z }): Destination => ({
			id,
			name,
			x,
			z,
			kind: id === "garage" ? "garage" : id === "contact" ? "place" : "project",
		}),
	),
	{ id: "village", name: "Village", x: VILLAGE.x, z: VILLAGE.z, kind: "place" },
	{
		id: "viewpoint",
		name: "Belvédère",
		x: VIEWPOINT.x,
		z: VIEWPOINT.z,
		kind: "place",
	},
	{
		id: "harbour",
		name: "Port",
		x: HARBOUR.x,
		z: HARBOUR.z - 4,
		kind: "place",
	},
	...(courts
		? [
				{
					id: "courts",
					name: courts.name,
					x: courts.x - courts.halfWidth,
					z: courts.z,
					kind: "place" as const,
				},
			]
		: []),
];

interface Node {
	x: number;
	z: number;
	links: { to: number; cost: number }[];
}

const nodes: Node[] = [];
const add = (x: number, z: number) => nodes.push({ x, z, links: [] }) - 1;
const gap = (a: number, b: number) =>
	Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z);
const link = (a: number, b: number, cost = gap(a, b)) => {
	nodes[a].links.push({ to: b, cost });
	nodes[b].links.push({ to: a, cost });
};

/** Les routes, point par point, puis leurs carrefours. */
const heights: number[] = [];
const roadOf: string[] = [];
for (const [id, samples] of SAMPLES) {
	const first = nodes.length;
	for (const { x, y, z, index } of samples) {
		const node = add(x, z);
		heights.push(y);
		roadOf.push(id);
		if (index) link(node - 1, node);
	}
	if (samples[0].road.curve.closed) link(nodes.length - 1, first);
}
const roadCount = nodes.length;
for (let a = 0; a < roadCount; a++)
	for (let b = a + 1; b < roadCount; b++)
		if (
			roadOf[a] !== roadOf[b] &&
			Math.abs(heights[a] - heights[b]) < 1.5 &&
			gap(a, b) < 3.5
		)
			link(a, b);

const nearestRoad = (x: number, z: number) => {
	let best = 0;
	let distance = Number.POSITIVE_INFINITY;
	for (let i = 0; i < roadCount; i++) {
		const d = Math.hypot(nodes[i].x - x, nodes[i].z - z);
		if (d < distance) {
			distance = d;
			best = i;
		}
	}
	return best;
};

/** Le paddock est une place ouverte : on y circule en ligne droite. */
const inPaddock = (x: number, z: number) =>
	Math.abs(x - PADDOCK.x) < PADDOCK.width / 2 + 6 &&
	Math.abs(z - PADDOCK.z - 3) < PADDOCK.depth / 2 + 9;
const open: number[] = [];
for (const [x, z] of [
	[-37, 64],
	[37, 64],
	[0, 84],
	[-34, 84],
	[34, 84],
]) {
	const node = add(x, z);
	open.push(node);
	link(node, nearestRoad(x, z));
}
const goals = new Map(
	DESTINATIONS.map(({ id, x, z }) => {
		const node = add(x, z);
		if (inPaddock(x, z)) open.push(node);
		else link(node, nearestRoad(x, z));
		return [id, node];
	}),
);
for (const a of open) for (const b of open) if (a < b) link(a, b);

export interface Guide {
	destination: Destination;
	/** Pour chaque point du réseau : le suivant vers l'arrivée, et ce qu'il reste. */
	next: Int32Array;
	left: Float32Array;
}

/** Calcule une fois tous les chemins qui mènent à une destination. */
export function guideTo(destination: Destination): Guide {
	const goal = goals.get(destination.id) as number;
	const next = new Int32Array(nodes.length).fill(-1);
	const left = new Float32Array(nodes.length).fill(Number.POSITIVE_INFINITY);
	const done = new Uint8Array(nodes.length);
	left[goal] = 0;
	for (;;) {
		let current = -1;
		for (let i = 0; i < nodes.length; i++)
			if (!done[i] && (current < 0 || left[i] < left[current])) current = i;
		if (current < 0 || left[current] === Number.POSITIVE_INFINITY) break;
		done[current] = 1;
		for (const { to, cost } of nodes[current].links) {
			if (left[current] + cost >= left[to]) continue;
			left[to] = left[current] + cost;
			next[to] = current;
		}
	}
	return { destination, next, left };
}

/** Point du réseau où rejoindre l'itinéraire depuis la voiture. */
export function joinRoute({ left }: Guide, x: number, z: number) {
	const candidates = inPaddock(x, z) ? open : null;
	let best = -1;
	let total = Number.POSITIVE_INFINITY;
	const consider = (i: number) => {
		const away = Math.hypot(nodes[i].x - x, nodes[i].z - z);
		// Hors de la route, on la rejoint au plus près plutôt qu'à travers champs.
		const cost = candidates ? away + left[i] : away * 6 + left[i] * 0.05;
		if (cost < total) {
			total = cost;
			best = i;
		}
	};
	if (candidates) candidates.forEach(consider);
	else for (let i = 0; i < nodes.length; i++) consider(i);
	return {
		node: best,
		distance: Math.hypot(nodes[best].x - x, nodes[best].z - z) + left[best],
	};
}

/** Parcourt l'itinéraire, du point donné jusqu'à l'arrivée. */
export function followRoute(
	{ next }: Guide,
	from: number,
	visit: (x: number, z: number) => void,
) {
	for (let i = from; i >= 0; i = next[i]) visit(nodes[i].x, nodes[i].z);
}
