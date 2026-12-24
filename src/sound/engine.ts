import type { CarId } from "../car/cars";
import { HANDLING } from "../car/handling";

// Le son est fabriqué ici, sans fichier audio : des explosions de cylindres
// mises en boucle, dont la vitesse de lecture suit le régime moteur.

interface Voice {
	/** Hauteur du son par rapport au régime. */
	pitch: number;
	/** Irrégularité d'une explosion à l'autre : claquement du diesel. */
	rough: number;
	/** Fréquence maximale laissée passer, à fond. */
	bright: number;
}

const VOICES: Record<CarId, Voice> = {
	polo: { pitch: 0.8, rough: 0.5, bright: 1900 },
	golf: { pitch: 1, rough: 0.22, bright: 2300 },
	leon: { pitch: 1.12, rough: 0.3, bright: 3300 },
};

const IDLE = 850;
const LOOP_RPM = 3000;
const SHIFT_UP = 4500;
const SHIFT_DOWN = 2000;
/** Vitesse (m/s) au régime maximal de chaque rapport. */
const GEARS = [6.5, 12, 18, 28];

export interface Drive {
	speed: number;
	throttle: number;
	/** Glisse latérale, en m/s. */
	slide: number;
	paved: boolean;
	car: CarId;
	/** Une fiche est ouverte : on passe en sourdine. */
	quiet: boolean;
}

export interface Transmission {
	gear: number;
	rpm: number;
	/** Temps restant du passage de rapport, moteur relâché. */
	shift: number;
}

export const startTransmission = (): Transmission => ({
	gear: 0,
	rpm: IDLE,
	shift: 0,
});

const rpmIn = (gear: number, speed: number) =>
	IDLE + (speed / GEARS[gear]) * 4100;

/** Boîte automatique : choisit le rapport et fait suivre le régime. */
export function stepTransmission(box: Transmission, drive: Drive, dt: number) {
	const speed = Math.abs(drive.speed);
	box.shift = Math.max(0, box.shift - dt);
	const now = rpmIn(box.gear, speed);
	if (now > SHIFT_UP && box.gear < GEARS.length - 1 && drive.speed > 0) {
		box.gear += 1;
		box.shift = 0.16;
	} else if (now < SHIFT_DOWN && box.gear > 0) box.gear -= 1;
	const flare = drive.slide > 2.6 && drive.throttle > 0 ? 650 : 0;
	// Au démarrage, le moteur monte un peu avant la voiture.
	const launch = Math.abs(drive.throttle) * Math.max(0, 1 - speed / 3) * 900;
	const target = Math.min(5400, rpmIn(box.gear, speed) + flare + launch);
	box.rpm += (target - box.rpm) * (1 - Math.exp(-11 * dt));
}

/** Seize explosions, toutes un peu différentes, qui se rebouclent sans couture. */
function firingLoop(ctx: BaseAudioContext, rough: number) {
	const firings = 16;
	const period = Math.round((ctx.sampleRate * 30) / LOOP_RPM);
	const length = firings * period;
	const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
	const data = buffer.getChannelData(0);
	for (let firing = 0; firing < firings; firing++) {
		// Les quatre cylindres ne sonnent pas pareil, et rien n'est parfait.
		const cylinder = [1, 0.86, 0.95, 0.8][firing % 4];
		const force = cylinder * (1 - rough * 0.5 * Math.random());
		const start = Math.round(
			firing * period + rough * 0.05 * period * (Math.random() - 0.5) + length,
		);
		for (let i = 0; i < period * 2; i++) {
			const t = i / period;
			const attack = Math.min(1, t * 28);
			const boom = Math.exp(-t * 4.2) * Math.cos(t * Math.PI * 3.1);
			const clack = Math.exp(-t * 15) * (Math.random() * 2 - 1) * rough;
			data[(start + i) % length] += force * attack * (boom + clack);
		}
	}
	let mean = 0;
	for (const value of data) mean += value / length;
	let peak = 0;
	for (let i = 0; i < length; i++) {
		data[i] -= mean;
		peak = Math.max(peak, Math.abs(data[i]));
	}
	for (let i = 0; i < length; i++) data[i] /= peak;
	return buffer;
}

function noiseLoop(ctx: BaseAudioContext) {
	const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
	const data = buffer.getChannelData(0);
	for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
	return buffer;
}

export function createCarSound(ctx: BaseAudioContext) {
	const master = ctx.createGain();
	master.gain.value = 0;
	const limiter = ctx.createDynamicsCompressor();
	limiter.threshold.value = -14;
	master.connect(limiter).connect(ctx.destination);

	const filter = (
		type: BiquadFilterType,
		frequency: number,
		q: number,
		gain = 0,
	) => {
		const node = ctx.createBiquadFilter();
		node.type = type;
		node.frequency.value = frequency;
		node.Q.value = q;
		node.gain.value = gain;
		return node;
	};
	const loop = (buffer: AudioBuffer) => {
		const source = ctx.createBufferSource();
		source.buffer = buffer;
		source.loop = true;
		source.start();
		return source;
	};
	const silent = () => {
		const node = ctx.createGain();
		node.gain.value = 0;
		return node;
	};

	// Moteur : les résonances de l'échappement ne bougent pas avec le régime.
	const engineInput = ctx.createGain();
	const muffler = filter("lowpass", 700, 0.8);
	const engineGain = silent();
	engineInput
		.connect(filter("highpass", 75, 0.7))
		.connect(filter("peaking", 150, 1, 1))
		.connect(filter("peaking", 480, 0.9, 11))
		.connect(muffler)
		.connect(engineGain)
		.connect(master);

	// Pneus : deux bandes étroites pour le crissement, une large pour l'herbe.
	const noise = loop(noiseLoop(ctx));
	const squeals = [
		{ base: 880, node: filter("bandpass", 880, 13) },
		{ base: 1370, node: filter("bandpass", 1370, 16) },
	];
	const squealGain = silent();
	for (const { node } of squeals) noise.connect(node).connect(squealGain);
	squealGain.connect(master);
	const rustleGain = silent();
	noise
		.connect(filter("bandpass", 420, 0.6))
		.connect(rustleGain)
		.connect(master);
	// Air et roulement, avec la vitesse.
	const rollGain = silent();
	noise
		.connect(filter("lowpass", 320, 0.5))
		.connect(rollGain)
		.connect(master);

	const loops = new Map<CarId, AudioBuffer>();
	let engine: AudioBufferSourceNode | null = null;
	let current: CarId | null = null;

	function start(car: CarId) {
		const buffer = loops.get(car) ?? firingLoop(ctx, VOICES[car].rough);
		loops.set(car, buffer);
		engine?.stop();
		engine?.disconnect();
		engine = loop(buffer);
		engine.connect(engineInput);
		current = car;
	}

	return {
		update(drive: Drive, box: Transmission, time: number) {
			if (current !== drive.car) start(drive.car);
			const voice = VOICES[drive.car];
			const revs = Math.min(1, (box.rpm - IDLE) / 4300);
			const load = box.shift > 0 ? 0 : Math.abs(drive.throttle);
			const speed = Math.min(1, Math.abs(drive.speed) / HANDLING.maxSpeed);
			const slide = Math.min(1, Math.max(0, (drive.slide - 2) / 5));
			const to = (param: AudioParam, value: number, ease = 0.05) =>
				param.setTargetAtTime(value, time, ease);

			if (engine)
				to(engine.playbackRate, (box.rpm / LOOP_RPM) * voice.pitch, 0.03);
			to(
				muffler.frequency,
				1000 + (voice.bright - 1000) * (0.45 * revs + 0.55 * load * revs),
				0.06,
			);
			to(engineGain.gain, 0.34 + 0.2 * revs + 0.26 * load, 0.06);
			to(squealGain.gain, drive.paved ? slide * 2.8 : 0, 0.06);
			to(rustleGain.gain, drive.paved ? 0 : slide * 1.3 + speed * 0.2, 0.08);
			to(rollGain.gain, speed * speed * 0.35, 0.1);
			for (const { base, node } of squeals)
				to(node.frequency, base * (0.92 + 0.16 * speed), 0.1);
			to(master.gain, drive.quiet ? 0.12 : 0.55, 0.12);
		},
	};
}
