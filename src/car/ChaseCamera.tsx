import { useFrame, useThree } from "@react-three/fiber";
import { interactionGroups, useRapier } from "@react-three/rapier";
import { type RefObject, useCallback, useMemo, useRef } from "react";
import {
	type Group,
	MathUtils,
	type PerspectiveCamera,
	Quaternion,
	Vector3,
} from "three";
import type { SectionId } from "../content";
import { type ViewId, settings } from "../settings";
import { STATIONS, type Station } from "../world/layout";
import { clamp, lerp, smoothstep } from "../world/noise";
import { footingAt, groundAt, roadAt, terrainAt } from "../world/terrain";
import { EYE } from "./Cockpit";
import type { CarSpec } from "./cars";
import { type CarDynamics, speedOf } from "./handling";
import { viewer } from "./viewer";

export const VIEWS: { id: ViewId; name: string }[] = [
	{ id: "chase", name: "Poursuite" },
	{ id: "close", name: "Rapprochée" },
	{ id: "hood", name: "Capot" },
	{ id: "cabin", name: "Habitacle" },
	{ id: "orbit", name: "Cinématique" },
];

/** Plus près que ça, la caméra monte au lieu d'entrer dans la voiture. */
const NEAREST = 3.4;

/** Vues de poursuite : recul, hauteur, et hauteur du point regardé. */
const FRAMING = {
	chase: { distance: 6.9, height: 2.75, aim: 1.15 },
	close: { distance: 5.1, height: 1.85, aim: 1.05 },
};
/** Champ de vision selon la vitesse (km/h). */
const FIELD = [
	[0, 48],
	[12, 52],
	[50, 58],
	[100, 65],
];
const DRIFT_FIELD = 66;

/** Hauteur de la caméra du garage, au-dessus des voitures garées. */
const ORBIT_HEIGHT = 2.3;
/** Le rayon part de là, une fois sorti de la voiture. */
const CLEARANCE = 2.6;
/** On ne cherche que les murs : ni la voiture, ni le relief, ni les cônes. */
const WALLS = interactionGroups(1, [0, 1, 3]);

/** Durées, en secondes : aller vers un stand, en revenir, arrivée sur l'île. */
const SCENE = 1.7;
const LEAVE = 1.15;
const INTRO = 4.6;
/** Au-delà, on coupe au lieu de traverser l'île. */
const FAR = 42;

const ease = (value: number) => {
	const t = clamp(value);
	return t * t * t * (t * (t * 6 - 15) + 10);
};

interface Stage {
	place: Vector3;
	aim: Vector3;
	side: Vector3;
	field: number;
}
const stages = new Map<SectionId, Stage>();
/** Cadrage d'un stand : de trois quarts, la place de parking au premier plan. */
function stageOf(id: SectionId): Stage {
	const known = stages.get(id);
	if (known) return known;
	const station = STATIONS.find((one) => one.id === id) as Station;
	const { x, z, turn } = station;
	const [ox, oz] = [Math.sin(turn), Math.cos(turn)];
	const side = new Vector3(oz, 0, -ox);
	const ground = groundAt(x, z);
	const tall = id === "contact";
	const [back, aside] = tall
		? [10, -9]
		: [id === "noctalis" ? 8.2 : 6.4, x > 1 ? -6 : 6];
	const stage = {
		place: new Vector3(
			x + ox * back,
			ground + (tall ? 2.2 : 2.5),
			z + oz * back,
		).addScaledVector(side, aside),
		aim: new Vector3(x - ox * 6.2, ground + (tall ? 7.6 : 1.7), z - oz * 6.2),
		side,
		field: tall ? 54 : 46,
	};
	stages.set(id, stage);
	return stage;
}

const position = new Vector3();
const direction = new Vector3();
const wantedPlace = new Vector3();
const wantedAim = new Vector3();
const heading = new Vector3();
const sight = new Vector3();
const turned = new Quaternion();

const turnBetween = (from: number, to: number) =>
	Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Ressort amorti, résolu exactement : même mouvement à 30 et à 144 images/s. */
class Spring {
	value = 0;
	speed = 0;
	constructor(readonly stiffness: number) {}
	reset(value: number) {
		this.value = value;
		this.speed = 0;
	}
	to(target: number, delta: number, stiffness = this.stiffness) {
		const decay = Math.exp(-stiffness * delta);
		const gap = this.value - target;
		const drift = (this.speed + stiffness * gap) * delta;
		this.value = target + (gap + drift) * decay;
		this.speed = (this.speed - stiffness * drift) * decay;
		return this.value;
	}
}

const fieldAt = (speed: number) => {
	for (let i = 1; i < FIELD.length; i++) {
		const [from, low] = FIELD[i - 1];
		const [to, high] = FIELD[i];
		if (speed <= to)
			return lerp(low, high, clamp((speed - from) / (to - from)));
	}
	return FIELD[FIELD.length - 1][1];
};

/**
 * La caméra : poursuite sur ressorts, vues embarquées, et tour de la voiture à
 * l'arrêt. L'horizon reste droit, les murs et le relief ne sont jamais traversés.
 */
export default function ChaseCamera({
	car,
	dynamics,
	spec,
	inGarage,
	focus,
	ready,
}: {
	car: RefObject<Group | null>;
	dynamics: RefObject<CarDynamics>;
	spec: CarSpec;
	/** Tourne autour de la voiture pendant qu'on la modifie. */
	inGarage: boolean;
	/** Lieu à mettre en scène, avec ou sans la voiture devant. */
	focus: SectionId | null;
	/** L'île est affichée : l'arrivée peut commencer. */
	ready: boolean;
}) {
	const camera = useThree((state) => state.camera) as PerspectiveCamera;
	const { rapier, world } = useRapier();
	const size = useThree((state) => state.size);
	const portrait = size.width < size.height;
	const ray = useMemo(
		() => new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }),
		[rapier],
	);
	const rig = useRef({
		ready: false,
		view: "chase" as ViewId,
		yaw: new Spring(5.2),
		distance: new Spring(3.4),
		surge: new Spring(3),
		height: new Spring(4.5),
		altitude: new Spring(9),
		aimAltitude: new Spring(11),
		side: new Spring(3.2),
		field: new Spring(2.6),
		reach: new Spring(7),
		/** Part du recul encore libre quand un mur gêne, de 0 à 1. */
		free: 1,
		orbit: null as number | null,
		garageReach: 7,
		reversing: 0,
		still: 0,
		time: 0,
		/** Mise en scène en cours, et pose de départ du travelling. */
		scene: null as SectionId | null,
		sceneTime: 0,
		from: { place: new Vector3(), turn: new Quaternion(), field: 50 },
		/** Dernière pose de la mise en scène, d'où l'on revient. */
		last: { place: new Vector3(), turn: new Quaternion(), field: 50 },
		leaving: 0,
		leaveFor: 1,
		met: false,
	});

	/** Un tronc ou un lampadaire passe devant l'image : la caméra ne bronche pas. */
	const isWall = useCallback(
		(collider: { shapeType: () => number }) =>
			collider.shapeType() !== rapier.ShapeType.Cylinder,
		[rapier],
	);

	/** Distance libre depuis un point, dans une direction, avant un mur. */
	const clearance = (from: Vector3, to: Vector3, length: number) => {
		Object.assign(ray.origin, { x: from.x, y: from.y, z: from.z });
		Object.assign(ray.dir, { x: to.x, y: to.y, z: to.z });
		const hit = world.castRay(
			ray,
			length,
			true,
			undefined,
			WALLS,
			undefined,
			undefined,
			isWall,
		);
		return hit ? hit.timeOfImpact : length;
	};

	const remember = () => {
		const { last } = rig.current;
		last.place.copy(camera.position);
		last.turn.copy(camera.quaternion);
		last.field = camera.fov;
	};
	/** Décale l'image pour que la scène reste visible à côté de la fiche. */
	const frame3D = (share: number) => {
		const { width, height } = size;
		const [x, y] = portrait
			? [0, height * 0.3 * share]
			: [Math.min(width * 0.23, 310) * share, 0];
		camera.setViewOffset(width, height, x, y, width, height);
	};
	const watch = () => {
		camera.getWorldDirection(sight);
		const flat = Math.hypot(sight.x, sight.z) || 1;
		viewer.x = camera.position.x;
		viewer.z = camera.position.z;
		viewer.dx = sight.x / flat;
		viewer.dz = sight.z / flat;
	};

	useFrame((_, frame) => {
		if (!car.current) return;
		const delta = Math.min(frame, 0.1);
		car.current.getWorldPosition(position);
		car.current.getWorldDirection(direction);

		const r = rig.current;
		const state = dynamics.current;
		const { calm, motion, view } = settings.get();
		/** Intensité des mouvements : nulle si on les a réduits. */
		const lively = calm ? 0 : motion;
		r.time += delta;

		if (inGarage) {
			// Trois quarts avant, puis un tour lent.
			if (r.orbit === null)
				r.orbit = Math.atan2(direction.x, direction.z) + 0.7;
			if (!calm) r.orbit += delta * 0.32;
			const { width, height } = size;
			heading.set(Math.sin(r.orbit), 0, Math.cos(r.orbit));
			// Un mur sur le chemin ? La caméra se rapproche au lieu d'y entrer.
			const wanted = portrait ? 8 : 7;
			sight.copy(position).addScaledVector(heading, CLEARANCE);
			sight.y += ORBIT_HEIGHT;
			const hit = clearance(sight, heading, wanted + 1 - CLEARANCE);
			const free =
				hit < wanted + 1 - CLEARANCE
					? Math.min(wanted, CLEARANCE + hit - 0.8)
					: wanted;
			r.garageReach += (free - r.garageReach) * (1 - Math.exp(-6 * delta));
			r.garageReach = Math.min(r.garageReach, free);
			camera.position.copy(position).addScaledVector(heading, r.garageReach);
			camera.position.y += ORBIT_HEIGHT;
			camera.lookAt(position.x, position.y + 0.6, position.z);
			camera.near = 0.3;
			camera.fov = portrait ? 52 : 44;
			// La voiture reste visible à côté du panneau.
			const [x, y] = portrait ? [0, height * 0.24] : [190, 0];
			camera.setViewOffset(width, height, x, y, width, height);
			return;
		}
		if (r.orbit !== null) {
			r.orbit = null;
			r.ready = false;
			camera.clearViewOffset();
		}

		const drive = () => {
			const speed = speedOf(state);
			const pace = clamp(speed / 100);
			const nose = Math.atan2(direction.x, direction.z);
			const drifting = state.driftSide !== 0;
			const wantedField = lerp(
				55,
				drifting ? Math.max(DRIFT_FIELD, fieldAt(speed)) : fieldAt(speed),
				lively,
			);

			if (view === "hood" || view === "cabin") {
				// Vues embarquées : fixées à la caisse, dont elles gardent le tangage.
				const tilt = (car.current as Group).children[0];
				const base = (spec.windscreen - spec.shape.middle) / spec.shape.scale;
				if (view === "hood") sight.set(0, 1.12, base + 0.12);
				else sight.set(EYE[0], EYE[1], base + EYE[2]);
				tilt.localToWorld(sight);
				camera.position.copy(sight);
				// On regarde un peu vers la sortie du virage.
				const glance = -state.steer * 0.16 * lively;
				wantedAim.set(
					Math.sin(glance) * 12,
					view === "hood" ? 0.55 : -0.35,
					12,
				);
				if (state.gear === 0 && state.forward < -0.8 && view === "hood")
					wantedAim.y = 0.2;
				tilt.localToWorld(wantedAim);
				camera.up.set(0, 1, 0);
				camera.lookAt(wantedAim);
				camera.near = 0.08;
				camera.fov = wantedField + (portrait ? 16 : 6);
				camera.updateProjectionMatrix();
				r.ready = false;
				r.view = view;
				return;
			}

			// Marche arrière : on recule et on monte pour voir derrière, sans pivoter.
			r.reversing = clamp(
				r.reversing + (state.forward < -0.9 ? 1.6 : -2.2) * delta,
			);
			r.still = speed < 2 ? r.still + delta : 0;

			// En glisse, on regarde plutôt là où va la voiture que là où pointe le nez.
			const slip =
				state.forward > 3 ? Math.atan2(state.lateral, state.forward) : 0;
			const lookAhead = -state.steer * 0.1 * pace * lively;
			let yaw = nose + slip * 0.72 + lookAhead;
			let framing = view === "close" ? FRAMING.close : FRAMING.chase;
			let sweep = 0;
			if (view === "orbit") {
				// À l'arrêt, la caméra fait le tour ; dès qu'on roule, elle revient derrière.
				sweep = smoothstep(0.8, 2.6, r.still);
				framing = {
					distance: lerp(framing.distance, 6.2, sweep),
					height: lerp(framing.height, 1.5, sweep),
					aim: lerp(framing.aim, 0.75, sweep),
				};
			}
			const jump = !r.ready || r.view === "hood" || r.view === "cabin";
			r.view = view;
			const stretch = portrait ? 1.28 : 1;
			const baseDistance =
				framing.distance * stretch + pace * 1.7 * lively + r.reversing * 1.1;
			// L'inertie : la voiture s'échappe à l'accélération, se rapproche au freinage.
			const surge = clamp(state.acceleration * 0.095, -0.95, 0.7) * lively;
			const height =
				framing.height * (portrait ? 1.3 : 1) + pace * 0.25 + r.reversing * 0.9;

			if (jump) {
				r.yaw.reset(yaw);
				r.distance.reset(baseDistance);
				r.surge.reset(0);
				r.height.reset(height);
				r.altitude.reset(position.y);
				r.aimAltitude.reset(position.y);
				r.side.reset(0);
				r.field.reset(wantedField);
				r.free = 1;
				r.ready = true;
			}
			if (sweep > 0 && !calm) yaw = r.yaw.value + sweep * 0.42;
			// À très basse vitesse la caméra ne court pas après chaque coup de volant.
			const follow = lerp(2.4, drifting ? 4.2 : 5.4, smoothstep(2, 22, speed));
			r.yaw.to(
				r.yaw.value + turnBetween(r.yaw.value, yaw),
				delta,
				sweep > 0 ? 1 : follow,
			);
			const distance =
				r.distance.to(baseDistance, delta) + r.surge.to(surge, delta);
			const lift = r.height.to(height, delta);
			// La caméra lisse les bosses, mais suit franchement les vraies pentes.
			const altitude = r.altitude.to(position.y, delta);
			const aimAltitude = r.aimAltitude.to(position.y, delta);
			const lateral = r.side.to(
				clamp(state.cornering * 0.028, -0.4, 0.4) * lively,
				delta,
			);

			heading.set(Math.sin(r.yaw.value), 0, Math.cos(r.yaw.value));
			wantedPlace
				.copy(position)
				.addScaledVector(heading, -distance)
				.setY(altitude + lift);
			// En montée ou en descente, l'axe de vue épouse la route.
			const climb = clamp(state.slope.forward, -0.35, 0.35) * (1 - sweep);
			wantedPlace.y -= climb * distance * 0.62;

			// Point regardé, un peu devant la voiture et vers la sortie du virage.
			const ahead = lerp(1.2, 4.2, pace) * (1 - sweep) - r.reversing * 2.4;
			wantedAim
				.copy(position)
				.addScaledVector(heading, ahead)
				.setY(aimAltitude + framing.aim + climb * ahead);
			wantedAim.x += heading.z * lateral * 2;
			wantedAim.z -= heading.x * lateral * 2;

			// Obstacles : rien ne doit se glisser entre la voiture et la caméra.
			sight.copy(position).setY(position.y + 1.35);
			direction.copy(wantedPlace).sub(sight);
			const span = direction.length();
			direction.divideScalar(span);
			const hit = clearance(sight, direction, span + 0.4);
			let free = hit < span + 0.4 ? Math.max(0.36, (hit - 0.35) / span) : 1;
			const under = roadAt(position.x, position.z)?.sample.tunnel === true;
			const inside =
				under && terrainAt(position.x, position.z) > position.y + 2.5;
			if (!inside)
				for (let k = 3; k <= 8; k++) {
					const share = k / 8;
					const x = sight.x + direction.x * span * share;
					const z = sight.z + direction.z * span * share;
					const ground = footingAt(x, z, position.y).y + 0.45;
					const line = sight.y + direction.y * span * share;
					// Le relief gêne : on passe par-dessus, ou on se rapproche.
					if (ground > line) {
						wantedPlace.y = Math.max(
							wantedPlace.y,
							sight.y + ((ground - sight.y) / share) * 1.02,
						);
					}
				}
			// Se rapprocher tout de suite, s'éloigner en douceur.
			free = Math.min(free, 1);
			r.free =
				free < r.free
					? free
					: r.free + (free - r.free) * (1 - Math.exp(-2.4 * delta));
			camera.position.copy(sight).lerp(wantedPlace, r.free);
			const close = NEAREST - r.free * span;
			if (close > 0 && !inside) camera.position.y += close * 1.1;
			if (inside) {
				const roof = position.y + 3.7;
				camera.position.y = Math.min(camera.position.y, roof);
			} else
				camera.position.y = Math.max(
					camera.position.y,
					footingAt(camera.position.x, camera.position.z, position.y).y + 0.5,
				);

			// Vibrations discrètes : vitesse, sol et chocs.
			const shake =
				lively *
				(0.0035 * smoothstep(60, 100, speed) + 0.012 * clamp(state.impact / 6));
			camera.position.y += Math.sin(r.time * 47) * shake;
			camera.position.x += Math.sin(r.time * 39 + 1) * shake;

			camera.up.set(0, 1, 0);
			camera.lookAt(wantedAim);
			camera.near = 0.35;
			camera.fov = MathUtils.clamp(
				r.field.to(wantedField, delta) + (portrait ? 11 : 0),
				30,
				84,
			);
			camera.updateProjectionMatrix();
		};

		if (focus) {
			// Mise en scène : on glisse jusqu'au stand, puis on flotte doucement.
			const goal = stageOf(focus);
			if (r.scene !== focus) {
				r.scene = focus;
				r.sceneTime = calm ? SCENE : 0;
				r.from.place.copy(camera.position);
				r.from.turn.copy(camera.quaternion);
				r.from.field = camera.fov;
				// Trop loin pour un travelling : on coupe, avec un léger recul.
				if (camera.position.distanceTo(goal.place) > FAR) {
					r.from.place
						.copy(goal.place)
						.lerp(goal.aim, -0.32)
						.setY(goal.place.y + 1.6);
					camera.position.copy(r.from.place);
					camera.lookAt(goal.aim);
					r.from.turn.copy(camera.quaternion);
					r.from.field = goal.field;
				}
			}
			r.sceneTime += delta;
			const t = ease(r.sceneTime / SCENE);
			const sway = calm ? 0 : Math.sin(r.sceneTime * 0.33) * 0.55;
			camera.position.copy(goal.place).addScaledVector(goal.side, sway);
			camera.lookAt(goal.aim);
			camera.position.lerpVectors(r.from.place, camera.position, t);
			turned.copy(r.from.turn).slerp(camera.quaternion, t);
			camera.quaternion.copy(turned);
			camera.fov = lerp(r.from.field, goal.field + (portrait ? 24 : 0), t);
			camera.near = 0.35;
			frame3D(t);
			remember();
			r.leaving = 1;
			r.leaveFor = LEAVE;
			return;
		}
		r.scene = null;
		// Première image : la caméra descend du ciel jusqu'à la voiture.
		if (ready && !r.met) {
			r.met = true;
			if (!calm && view !== "cabin" && view !== "hood") {
				camera.position.set(position.x - 40, position.y + 27, position.z + 36);
				camera.lookAt(position.x + 4, position.y + 2, position.z - 24);
				camera.fov = 46;
				remember();
				r.leaving = 1;
				r.leaveFor = INTRO;
			}
		}

		drive();

		if (r.leaving > 0) {
			// Un coup d'accélérateur abrège le retour.
			const hurry = Math.abs(state.throttle) > 0.1 ? 3 : 1;
			r.leaving = Math.max(0, r.leaving - (delta / r.leaveFor) * hurry);
			const t = ease(r.leaving);
			if (camera.position.distanceTo(r.last.place) > FAR * 2) r.leaving = 0;
			else {
				camera.position.lerp(r.last.place, t);
				camera.quaternion.slerp(r.last.turn, t);
				camera.fov = lerp(camera.fov, r.last.field, t);
			}
			if (r.leaveFor === LEAVE) frame3D(t);
			else camera.updateProjectionMatrix();
			if (r.leaving === 0) camera.clearViewOffset();
		}
		watch();
	});

	return null;
}
