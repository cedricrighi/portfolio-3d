import { useFrame } from "@react-three/fiber";
import {
	CuboidCollider,
	type RapierRigidBody,
	RigidBody,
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
import { type CarSpec, LIGHTS, type Look, halfLength, wheelsOf } from "./cars";
import { type CarDynamics, restingCar, stepCar } from "./handling";
import { restingPose, stepSuspension } from "./suspension";
import { TUNING } from "./tuning";

const STEP = 1 / 60;
const GRAVITY = 9.81;
/** Pente au-delà de laquelle la voiture bute au lieu de grimper. */
const TOO_STEEP = 0.62;
/** Hauteur au-dessus du sol à partir de laquelle les roues ne portent plus. */
const AIRBORNE = 0.22;
/** Élan vertical maximal en haut d'une bosse (m/s). */
const MAX_LEAP = 1.6;
const beam = new Vector3();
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
	const tuning = TUNING[spec.id];
	const rigid = useRef<RapierRigidBody>(null);
	const tilt = useRef<Group>(null);
	const body = useRef<Group>(null);
	const hubs = useRef<(Group | null)[]>([]);
	const spinners = useRef<(Group | null)[]>([]);
	const paint = useRef<MeshStandardMaterial>(null);
	const lamps = useRef<Group>(null);
	const pose = useRef(restingPose());
	/** Ce que la physique transmet à l'affichage. */
	const contact = useRef({
		fall: 0,
		climb: 0,
		landing: 0,
		travel: [0, 0, 0, 0],
		spin: 0,
		forward: 0,
		lateral: 0,
	});

	const place = useRef(() => {
		const { current } = rigid;
		if (!current) return;
		const { x, z } = current.translation();
		const { x: qx, y: qy, z: qz, w } = current.rotation();
		const yaw = euler.setFromQuaternion(quaternion.set(qx, qy, qz, w)).y;
		const spot = backOnTrack(x, z, yaw);
		Object.assign(dynamics.current, restingCar());
		Object.assign(contact.current, {
			fall: 0,
			climb: 0,
			landing: 0,
			forward: 0,
			lateral: 0,
		});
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

		// Le sol sous chaque roue donne l'altitude et la pente de la voiture.
		const level: number[] = [];
		for (const [i, ahead] of [wheels.front, wheels.rear].entries())
			for (const [j, side] of [wheels.side, -wheels.side].entries()) {
				const footing = footingAt(
					position.x + sin * ahead + cos * side,
					position.z + cos * ahead - sin * side,
					position.y,
				);
				level[i * 2 + j] = footing.y;
				if (i === 1 && j === 0) state.surface = footing.surface;
			}
		const [fl, fr, rl, rr] = level;
		const base = wheels.front - wheels.rear;
		const slopeForward = (fl + fr - rl - rr) / 2 / base;
		const slopeSide = (fl + rl - fr - rr) / 4 / wheels.side;
		const middle = (rl + rr) / 2 + slopeForward * -wheels.rear;
		link.travel = [
			fl - middle - slopeForward * wheels.front - slopeSide * wheels.side,
			fr - middle - slopeForward * wheels.front + slopeSide * wheels.side,
			rl - middle - slopeForward * wheels.rear - slopeSide * wheels.side,
			rr - middle - slopeForward * wheels.rear + slopeSide * wheels.side,
		];

		// La voiture suit la pente, et rattrape les marches en douceur : un
		// rebord se grimpe, il ne lance pas la voiture en l'air.
		const gap = middle - position.y;
		const climb = slopeForward * state.forward + slopeSide * state.lateral;
		link.climb +=
			(clamp(climb, -8, 8) - link.climb) * (1 - Math.exp(-7 * STEP));
		const follow = clamp(climb, -8, 8) + clamp(gap * 16, -6, 4);
		// Seul l'élan pris sur une vraie pente compte, jamais celui d'une marche.
		const falling =
			Math.min(link.fall, clamp(link.climb, 0, MAX_LEAP)) - GRAVITY * STEP;
		link.fall = Math.max(follow, falling);
		const flying = falling > follow && gap < -AIRBORNE;
		if (state.airborne && !flying) {
			link.landing = clamp(follow - falling, 0, 4);
			state.impact = Math.max(state.impact, link.landing);
		}
		state.airborne = flying;
		// Pendant le rattrapage, les roues épousent déjà le sol.
		const reach = clamp(gap, -0.07, 0.09);
		link.travel = link.travel.map((travel) => travel + reach);
		if (!flying) state.slope = { forward: slopeForward, side: slopeSide };

		// On repart de la vitesse réelle, pour que les chocs comptent.
		const velocity = current.linvel();
		state.forward = velocity.x * sin + velocity.z * cos;
		state.lateral = velocity.x * cos - velocity.z * sin;
		const shock = Math.hypot(
			state.forward - link.forward,
			state.lateral - link.lateral,
		);
		if (shock > 1.5) state.impact = Math.max(state.impact, shock);

		stepCar(state, readInput(), tuning, settings.get().steering, STEP);
		// Trop raide : la voiture s'arrête au lieu d'escalader la falaise.
		if (!flying && slopeForward * Math.sign(state.forward) > TOO_STEEP)
			state.forward *= Math.exp(-16 * STEP);

		link.forward = state.forward;
		link.lateral = state.lateral;
		current.setLinvel(
			{
				x: sin * state.forward + cos * state.lateral,
				y: link.fall,
				z: cos * state.forward - sin * state.lateral,
			},
			true,
		);
		current.setAngvel({ x: 0, y: state.yawRate, z: 0 }, true);
	});

	useFrame((_, frame) => {
		const delta = Math.min(frame, 0.1);
		const state = dynamics.current;
		const link = contact.current;
		const p = pose.current;
		stepSuspension(p, state, tuning, link.travel, link.landing, delta);
		link.landing = 0;

		if (tilt.current) {
			const ease = 1 - Math.exp(-(state.airborne ? 1.6 : 16) * delta);
			const { rotation } = tilt.current;
			const nose = state.airborne
				? clamp(link.fall * 0.018, -0.3, 0.2)
				: Math.atan(state.slope.forward);
			rotation.x += (-nose - rotation.x) * ease;
			if (!state.airborne)
				rotation.z += (Math.atan(state.slope.side) - rotation.z) * ease;
		}
		body.current?.rotation.set(p.pitch.value, 0, p.roll.value);
		body.current?.position.set(0, p.heave.value, 0);
		link.spin += (state.forward / wheels.radius) * delta;
		hubs.current.forEach((hub, i) => {
			if (!hub) return;
			hub.position.y = wheels.axle + p.wheels[i].value;
			if (i < 2) hub.rotation.y = -state.wheelAngle;
		});
		for (const wheel of spinners.current)
			if (wheel) wheel.rotation.x = link.spin;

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
				canSleep={false}
				ccd
			>
				<CuboidCollider
					key={spec.id}
					args={[spec.shape.halfWidth, 0.5, halfLength(spec) - 0.02]}
					position={[0, 0.8, 0]}
					mass={900}
					friction={0.1}
					restitution={0.15}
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
