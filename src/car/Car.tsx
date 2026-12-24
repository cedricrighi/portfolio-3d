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
	Euler,
	type Group,
	type MeshStandardMaterial,
	Quaternion,
} from "three";
import { readInput } from "../input";
import { settings } from "../settings";
import { START } from "../world/layout";
import { clamp } from "../world/noise";
import { SEA_LEVEL, backOnTrack, footingAt, groundAt } from "../world/terrain";
import CarModel from "./CarModel";
import Tracks from "./Tracks";
import { type CarSpec, type Look, halfLength, wheelsOf } from "./cars";
import { type CarDynamics, restingCar, stepCar } from "./handling";
import { restingPose, stepSuspension } from "./suspension";
import { TUNING } from "./tuning";

const STEP = 1 / 60;
const GRAVITY = 9.81;
/** Pente au-delà de laquelle la voiture bute au lieu de grimper. */
const TOO_STEEP = 0.62;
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
	const wheels = useMemo(() => wheelsOf(spec), [spec]);
	const tuning = TUNING[spec.id];
	const rigid = useRef<RapierRigidBody>(null);
	const tilt = useRef<Group>(null);
	const body = useRef<Group>(null);
	const hubs = useRef<(Group | null)[]>([]);
	const spinners = useRef<(Group | null)[]>([]);
	const paint = useRef<MeshStandardMaterial>(null);
	const pose = useRef(restingPose());
	/** Ce que la physique transmet à l'affichage. */
	const contact = useRef({
		fall: 0,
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

		// Le sol se dérobe plus vite que la gravité ? La voiture décolle.
		const follow = clamp((middle - position.y) / STEP, -40, 14);
		const falling = link.fall - GRAVITY * STEP;
		const flying = falling > follow + 0.9;
		if (state.airborne && !flying) {
			link.landing = Math.max(0, follow - falling);
			state.impact = Math.max(state.impact, link.landing);
		}
		state.airborne = flying;
		link.fall = flying ? falling : follow;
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

		const braking = readInput().throttle < 0 && state.forward > 0.3;
		if (paint.current) paint.current.emissiveIntensity = braking ? 2.2 : 0;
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
						/>
					</group>
				</group>
			</RigidBody>
			<Tracks car={car} dynamics={dynamics} wheels={wheels} />
		</>
	);
}
