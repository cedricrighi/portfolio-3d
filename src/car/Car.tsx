import { useFrame } from "@react-three/fiber";
import {
	type RapierRigidBody,
	RigidBody,
	RoundCuboidCollider,
	interactionGroups,
	useBeforePhysicsStep,
} from "@react-three/rapier";
import { type RefObject, useEffect, useMemo, useRef } from "react";
import {
	AdditiveBlending,
	Euler,
	type Group,
	type MeshStandardMaterial,
	Quaternion,
	Vector3,
} from "three";
import { readInput } from "../input";
import { settings, useSettings } from "../settings";
import { halo } from "../world/Traffic";
import { START } from "../world/layout";
import { shared } from "../world/light";
import { clamp } from "../world/noise";
import { SEA_LEVEL, backOnTrack, footingAt, groundAt } from "../world/terrain";
import CarModel from "./CarModel";
import Tracks from "./Tracks";
import { hitWall } from "./bodywork";
import { type CarSpec, LIGHTS, type Look, halfLength, wheelsOf } from "./cars";
import { restingChassis, stepChassis, tyreHeight } from "./chassis";
import { type CarDynamics, restingCar, stepCar } from "./handling";
import { restingPose, stepSuspension } from "./suspension";
import { TUNING } from "./tuning";

const STEP = 1 / 60;
/** Pente (tangente) à partir de laquelle les pneus ne montent plus. */
const TOO_STEEP = 0.5;
/** Terrain plus haut que ça devant la carrosserie : c'est une paroi (m). */
const CLIFF = 0.5;
/** Garde au sol, sous le plancher (m). */
const CLEARANCE = 0.13;
/** Rayon des coins de la carrosserie pour les chocs (m). */
const ROUND = 0.22;
/** Règle « la plus petite des deux valeurs » de Rapier, pour frottement et rebond. */
const LOWEST = 1;
const beam = new Vector3();
const under = new Vector3();
const euler = new Euler(0, 0, 0, "YXZ");
const quaternion = new Quaternion();

/** Le relief n'est pas dans le même groupe : la voiture le suit elle-même. */
export const GROUND_GROUP = 2;
const CAR_GROUPS = interactionGroups(0, [0, 1, 3, 4, 5, 6, 7, 8, 15]);

interface CarProps {
	car: RefObject<Group | null>;
	dynamics: RefObject<CarDynamics>;
	resets: number;
	spec: CarSpec;
	look: Look;
}

export default function Car({ car, dynamics, resets, spec, look }: CarProps) {
	const { view } = useSettings();
	const wheels = useMemo(() => wheelsOf(spec), [spec]);
	/** Roues avant gauche, avant droite, arrière gauche, arrière droite. */
	const places = useMemo(
		() =>
			[wheels.front, wheels.rear].flatMap((ahead): [number, number][] => [
				[ahead, wheels.side],
				[ahead, -wheels.side],
			]),
		[wheels],
	);
	const tuning = TUNING[spec.id];
	const rigid = useRef<RapierRigidBody>(null);
	const tilt = useRef<Group>(null);
	const body = useRef<Group>(null);
	const hubs = useRef<(Group | null)[]>([]);
	const spinners = useRef<(Group | null)[]>([]);
	const paint = useRef<MeshStandardMaterial>(null);
	const lamps = useRef<Group>(null);
	const pose = useRef(restingPose());
	const chassis = useRef(restingChassis());
	/** Vitesse demandée au dernier pas, et rotation laissée par un choc. */
	const contact = useRef({ x: 0, z: 0, turn: 0, atX: 0, atZ: 0 });
	const spin = useRef(0);

	const place = useRef(() => {
		const { current } = rigid;
		if (!current) return;
		const { x, z } = current.translation();
		const { x: qx, y: qy, z: qz, w } = current.rotation();
		const yaw = euler.setFromQuaternion(quaternion.set(qx, qy, qz, w)).y;
		const spot = backOnTrack(x, z, yaw);
		Object.assign(dynamics.current, restingCar());
		Object.assign(contact.current, { x: 0, z: 0, turn: 0 });
		chassis.current = restingChassis();
		chassis.current.y = spot.y;
		current.setTranslation({ x: spot.x, y: spot.y, z: spot.z }, true);
		quaternion.setFromEuler(euler.set(0, spot.yaw, 0));
		current.setRotation(quaternion, true);
		current.setLinvel({ x: 0, y: 0, z: 0 }, true);
		current.setAngvel({ x: 0, y: 0, z: 0 }, true);
	}).current;

	useEffect(() => {
		if (resets > 0) place();
	}, [resets, place]);

	useBeforePhysicsStep(() => {
		const { current } = rigid;
		if (!current) return;
		const position = current.translation();
		if (position.y < SEA_LEVEL + 0.2) {
			place();
			return;
		}

		const { x, y, z, w } = current.rotation();
		const yaw = euler.setFromQuaternion(quaternion.set(x, y, z, w)).y;
		const sin = Math.sin(yaw);
		const cos = Math.cos(yaw);
		const state = dynamics.current;
		const link = contact.current;
		const frame = chassis.current;
		// Déplacée d'un coup (remise sur la route) : la caisse se repose au sol.
		const real = current.linvel();
		const jump = Math.hypot(position.x - link.atX, position.z - link.atZ);
		if (Math.abs(position.y - frame.y) > 0.6 || jump > 2) {
			frame.ready = false;
			Object.assign(link, { x: real.x, z: real.z, turn: 0 });
		}
		const heightAt = (ahead: number, side: number) =>
			footingAt(
				position.x + sin * ahead + cos * side,
				position.z + cos * ahead - sin * side,
				position.y,
			).y;

		// Vitesse réelle après le pas précédent : l'écart avec celle qu'on avait
		// demandée dit si on a touché quelque chose, et de quel côté.
		const velocity = { x: real.x, z: real.z };
		const [dx, dz] = [real.x - link.x, real.z - link.z];
		const closing = Math.hypot(dx, dz);
		link.turn *= Math.exp(-8 * STEP);
		if (closing > 0.25)
			hitWall(
				velocity,
				{ x: dx / closing, z: dz / closing },
				closing,
				yaw,
				state,
				link,
			);

		// Une paroi du terrain arrête la carrosserie comme un mur.
		const long = halfLength(spec);
		const wide = spec.shape.halfWidth;
		for (const ahead of [long, -long])
			for (const side of [wide, -wide]) {
				const floor = frame.y + frame.pitch * ahead + frame.roll * side;
				const rise = heightAt(ahead, side) - floor;
				if (!frame.ready || rise < CLIFF) continue;
				const up = heightAt(ahead + 0.4, side) - heightAt(ahead - 0.4, side);
				const left = heightAt(ahead, side + 0.4) - heightAt(ahead, side - 0.4);
				const steep = Math.hypot(up, left);
				if (steep < 0.1) continue;
				const normal = {
					x: -(sin * up + cos * left) / steep,
					z: -(cos * up - sin * left) / steep,
				};
				const into = -(velocity.x * normal.x + velocity.z * normal.z);
				if (into > 0) hitWall(velocity, normal, into, yaw, state, link);
				// On ressort doucement si la voiture a pivoté dans la paroi.
				const out = Math.min(1.2, (rise - CLIFF) * 2);
				velocity.x += normal.x * out * 0.2;
				velocity.z += normal.z * out * 0.2;
			}
		state.forward = velocity.x * sin + velocity.z * cos;
		state.lateral = velocity.x * cos - velocity.z * sin;

		// Chaque roue lit le sol, puis les ressorts portent la caisse.
		state.surface = footingAt(
			position.x + sin * wheels.rear + cos * wheels.side,
			position.z + cos * wheels.rear - sin * wheels.side,
			position.y,
		).surface;
		const landing = stepChassis(
			frame,
			places.map(([ahead, side]) =>
				tyreHeight((reach) => heightAt(ahead + reach, side), wheels.radius),
			),
			places,
			STEP,
		);
		// Le bas de caisse et les pare-chocs ne rentrent pas dans une bosse.
		let sunk = 0;
		for (const ahead of [long * 0.94, 0, -long * 0.94])
			for (const side of [wide * 0.8, -wide * 0.8]) {
				const floor = frame.y + frame.pitch * ahead + frame.roll * side;
				const over = heightAt(ahead, side) - floor - CLEARANCE;
				if (over < CLIFF) sunk = Math.max(sunk, over);
			}
		if (sunk > 0) {
			frame.y += Math.min(sunk * 0.3, 0.02);
			frame.speed = Math.max(frame.speed, Math.min(frame.climb, 4));
		}
		if (landing > 0.8) state.impact = Math.max(state.impact, landing);
		state.airborne = frame.air > 0.08;
		if (!state.airborne) Object.assign(state.slope, frame.slope);

		stepCar(state, readInput(), tuning, settings.get().steering, STEP);
		// Trop raide pour grimper : seul l'élan vers le haut se perd.
		const { forward: up, side: left } = frame.slope;
		const steep = Math.hypot(up, left);
		if (!state.airborne && steep > TOO_STEEP) {
			const climbing = (state.forward * up + state.lateral * left) / steep;
			if (climbing > 0) {
				const lost =
					climbing * (1 - Math.exp(-40 * (steep - TOO_STEEP) * STEP));
				state.forward -= (lost * up) / steep;
				state.lateral -= (lost * left) / steep;
			}
		}

		link.x = sin * state.forward + cos * state.lateral;
		link.z = cos * state.forward - sin * state.lateral;
		link.atX = position.x;
		link.atZ = position.z;
		// La hauteur vient des suspensions ; les chocs, eux, restent à plat.
		current.setTranslation({ x: position.x, y: frame.y, z: position.z }, true);
		current.setLinvel({ x: link.x, y: 0, z: link.z }, true);
		current.setAngvel({ x: 0, y: state.yawRate + link.turn, z: 0 }, true);
	});

	useFrame((_, frame) => {
		const delta = Math.min(frame, 0.1);
		const state = dynamics.current;
		const p = pose.current;
		stepSuspension(p, state, tuning, chassis.current.travel, delta);

		if (tilt.current) {
			const ease = 1 - Math.exp(-38 * delta);
			const { rotation } = tilt.current;
			rotation.x += (-Math.atan(chassis.current.pitch) - rotation.x) * ease;
			rotation.z += (Math.atan(chassis.current.roll) - rotation.z) * ease;
		}
		body.current?.rotation.set(p.pitch.value, 0, p.roll.value);
		body.current?.position.set(0, p.heave.value, 0);
		spin.current += (state.forward / wheels.radius) * delta;
		hubs.current.forEach((hub, i) => {
			if (!hub) return;
			// La suspension est lissée, mais la roue ne passe jamais sous le sol.
			hub.position.y = wheels.axle + p.wheels[i].value;
			hub.getWorldPosition(under);
			const floor = footingAt(under.x, under.z, under.y).y + wheels.radius;
			hub.position.y += clamp(floor - under.y, 0, 0.16);
			if (i < 2) hub.rotation.y = -state.wheelAngle;
		});
		for (const wheel of spinners.current)
			if (wheel) wheel.rotation.x = spin.current;

		// Phares automatiques : allumés dès que le jour baisse.
		const lit = shared.ambiance.value[1];
		if (car.current && (lit > 0 || lamps.current?.visible)) {
			car.current.localToWorld(beam.set(0, 0.75, halfLength(spec)));
			shared.beamFrom.value.set([beam.x, beam.y, beam.z]);
			car.current.getWorldDirection(beam);
			const drop = -0.075 + Math.sin(Math.atan(state.slope.forward));
			shared.beamDir.value.set(beam.setY(drop).normalize().toArray());
		}
		if (lamps.current)
			lamps.current.visible =
				lit > 0.05 && !["cabin", "hood"].includes(settings.get().view);

		const braking = readInput().throttle < 0 && state.forward > 0.3;
		if (paint.current)
			paint.current.emissiveIntensity = braking ? 2.2 : lit * 0.75;
	});

	return (
		<>
			<RigidBody
				ref={rigid}
				colliders={false}
				position={[START.x, groundAt(START.x, START.z) + 0.03, START.z]}
				rotation={[0, START.yaw, 0]}
				gravityScale={0}
				enabledRotations={[false, true, false]}
				enabledTranslations={[true, false, true]}
				canSleep={false}
				ccd
			>
				{/* Coins arrondis : la voiture ne s'accroche plus aux jointures. */}
				<RoundCuboidCollider
					key={spec.id}
					args={[
						spec.shape.halfWidth - ROUND,
						0.5 - ROUND,
						halfLength(spec) - 0.02 - ROUND,
						ROUND,
					]}
					position={[0, 0.8, 0]}
					mass={900}
					friction={0}
					frictionCombineRule={LOWEST}
					restitution={0}
					restitutionCombineRule={LOWEST}
					collisionGroups={CAR_GROUPS}
				/>
				<group ref={car}>
					<group ref={tilt} rotation-order="YXZ">
						<CarModel
							spec={spec}
							look={look}
							parts={{ body, hubs, spinners, paint }}
							aboard={view === "cabin" ? dynamics : undefined}
						/>
						<group ref={lamps} visible={false}>
							{[-1, 1].map((side) => (
								<sprite
									key={side}
									position={[
										side * spec.shape.halfWidth * 0.76,
										0.66,
										halfLength(spec) - 0.12,
									]}
									scale={[0.3, 0.16, 1]}
								>
									<spriteMaterial
										map={halo}
										color={LIGHTS[look.lights].value}
										blending={AdditiveBlending}
										depthWrite={false}
									/>
								</sprite>
							))}
						</group>
					</group>
				</group>
			</RigidBody>
			<Tracks car={car} dynamics={dynamics} wheels={wheels} />
		</>
	);
}
