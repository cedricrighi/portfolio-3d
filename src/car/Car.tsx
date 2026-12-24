import { useFrame } from "@react-three/fiber";
import {
	CuboidCollider,
	type RapierRigidBody,
	RigidBody,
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
import { START, backOnTrack, isInWater } from "../world/layout";
import CarModel from "./CarModel";
import Tracks from "./Tracks";
import { type CarSpec, type Look, halfLength, wheelsOf } from "./cars";
import { type CarDynamics, restingCar, stepCar } from "./handling";

const STEP = 1 / 60;
const euler = new Euler(0, 0, 0, "YXZ");
const quaternion = new Quaternion();

interface CarProps {
	car: RefObject<Group | null>;
	dynamics: RefObject<CarDynamics>;
	resets: number;
	spec: CarSpec;
	look: Look;
}

export default function Car({ car, dynamics, resets, spec, look }: CarProps) {
	const wheels = useMemo(() => wheelsOf(spec), [spec]);
	const rigid = useRef<RapierRigidBody>(null);
	const body = useRef<Group>(null);
	const frontWheels = useRef<(Group | null)[]>([]);
	const spinners = useRef<(Group | null)[]>([]);
	const paint = useRef<MeshStandardMaterial>(null);
	const lean = useRef({ pitch: 0, roll: 0, spin: 0 });

	const place = useRef(() => {
		const { current } = rigid;
		if (!current) return;
		const { x, z } = current.translation();
		const spot = backOnTrack(x, z);
		dynamics.current = restingCar();
		current.setTranslation({ x: spot.x, y: 0, z: spot.z }, true);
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
		if (isInWater(position.x, position.z)) {
			place();
			return;
		}

		const { x, y, z, w } = current.rotation();
		const yaw = euler.setFromQuaternion(quaternion.set(x, y, z, w)).y;
		const sin = Math.sin(yaw);
		const cos = Math.cos(yaw);
		// On repart de la vitesse réelle, pour que les chocs comptent.
		const velocity = current.linvel();
		const state = dynamics.current;
		state.forward = velocity.x * sin + velocity.z * cos;
		state.lateral = velocity.x * cos - velocity.z * sin;
		stepCar(state, readInput(), STEP);
		current.setLinvel(
			{
				x: sin * state.forward + cos * state.lateral,
				y: 0,
				z: cos * state.forward - sin * state.lateral,
			},
			true,
		);
		current.setAngvel({ x: 0, y: state.yawRate, z: 0 }, true);
	});

	useFrame((_, delta) => {
		const state = dynamics.current;
		const input = readInput();
		const ease = 1 - Math.exp(-9 * delta);
		const pose = lean.current;
		pose.pitch += (-state.acceleration * 0.0028 - pose.pitch) * ease;
		pose.roll += (state.yawRate * state.forward * 0.0032 - pose.roll) * ease;
		pose.spin += (state.forward / wheels.radius) * delta;

		body.current?.rotation.set(pose.pitch, 0, pose.roll);
		for (const wheel of frontWheels.current)
			if (wheel) wheel.rotation.y = -state.steer * 0.5;
		for (const wheel of spinners.current)
			if (wheel) wheel.rotation.x = pose.spin;

		const braking = input.throttle < 0 && state.forward > 0.3;
		if (paint.current) paint.current.emissiveIntensity = braking ? 1.1 : 0;
	});

	return (
		<>
			<RigidBody
				ref={rigid}
				colliders={false}
				position={[START.x, 0, START.z]}
				rotation={[0, START.yaw, 0]}
				gravityScale={0}
				enabledTranslations={[true, false, true]}
				enabledRotations={[false, true, false]}
				canSleep={false}
				ccd
			>
				<CuboidCollider
					key={spec.id}
					args={[spec.shape.halfWidth, 0.55, halfLength(spec) - 0.02]}
					position={[0, 0.72, 0]}
					mass={900}
					friction={0.1}
					restitution={0.15}
				/>
				<group ref={car}>
					<CarModel
						spec={spec}
						look={look}
						parts={{ body, frontWheels, spinners, paint }}
					/>
				</group>
			</RigidBody>
			<Tracks car={car} dynamics={dynamics} wheels={wheels} />
		</>
	);
}
