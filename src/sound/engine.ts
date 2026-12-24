import type { CarId } from "../car/cars";
import { IDLE } from "../car/handling";

// Le son est fabriqué ici, sans fichier audio : des explosions de cylindres
// mises en boucle, dont la vitesse de lecture suit le régime moteur.

interface Voice {
	/** Hauteur du son par rapport au régime. */
	pitch: number;
	/** Irrégularité d'une explosion à l'autre : claquement du diesel. */
	rough: number;
	/** Fréquence maximale laissée passer, à fond. */
	bright: number;
	/** Pétarade de la boîte à double embrayage au passage de rapport, de 0 à 1. */
	burp: number;
}

const VOICES: Record<CarId, Voice> = {
	polo: { pitch: 0.8, rough: 0.5, bright: 1900, burp: 0 },
	golf: { pitch: 1, rough: 0.22, bright: 2300, burp: 0.72 },
	leon: { pitch: 1.12, rough: 0.3, bright: 3300, burp: 0.5 },
};

const LOOP_RPM = 3000;

export interface Drive {
	speed: number;
	throttle: number;
	rpm: number;
	/** Passage de rapport en cours : le moteur est relâché. */
	shifting: boolean;
	/** 0 pour la marche arrière, puis 1, 2, 3… */
	gear: number;
	/** Glisse latérale, en m/s. */
	slide: number;
	paved: boolean;
	car: CarId;
	/** De 0 à 1. */
	volume: number;
	/** Une fiche est ouverte : on passe en sourdine. */
	quiet: boolean;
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

const BURP = 0.3;

/**
 * Le « prout » d'une boîte DSG : l'allumage est coupé un instant, et le mélange
 * brûle dans l'échappement en bouffées serrées, de plus en plus graves.
 */
function burpSound(ctx: BaseAudioContext) {
	const rate = ctx.sampleRate;
	const buffer = ctx.createBuffer(1, Math.round(rate * BURP), rate);
	const data = buffer.getChannelData(0);
	let at = 0;
	while (at < BURP * 0.8) {
		const share = at / (BURP * 0.8);
		const force = (1 - share) ** 0.7 * (0.75 + 0.25 * Math.random());
		const start = Math.round(at * rate);
		const [body, rasp] = [170 - 50 * share, 520 - 170 * share];
		let hiss = 0;
		for (let i = 0; i < rate * 0.03 && start + i < data.length; i++) {
			const t = i / rate;
			hiss += (Math.random() * 2 - 1 - hiss) * 0.35;
			data[start + i] +=
				force *
				Math.min(1, t * 1400) *
				(Math.exp(-t * 95) * Math.sin(2 * Math.PI * body * t) +
					0.8 * Math.exp(-t * 170) * Math.sin(2 * Math.PI * rasp * t) +
					0.9 * Math.exp(-t * 210) * hiss);
		}
		// Bouffées irrégulières, de 95 à 55 par seconde.
		at += (1 / (95 - 40 * share)) * (0.88 + 0.24 * Math.random());
	}
	const peak = data.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
	for (let i = 0; i < data.length; i++) {
		const tail = Math.min(1, (data.length - i) / (rate * 0.03));
		data[i] = Math.tanh((data[i] / peak) * 2.2) * tail;
	}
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

	// Quelques versions différentes, pour ne jamais entendre deux fois la même.
	const burps = [0, 1, 2, 3].map(() => burpSound(ctx));
	const burpInput = ctx.createGain();
	burpInput.gain.value = 0.8;
	burpInput
		.connect(filter("highpass", 90, 0.7))
		.connect(filter("peaking", 620, 0.8, 6))
		.connect(filter("lowpass", 2600, 0.6))
		.connect(master);
	let gear = 1;
	let lastBurp = 0;
	function burp(strength: number, time: number) {
		const source = ctx.createBufferSource();
		source.buffer = burps[Math.floor(Math.random() * burps.length)];
		source.playbackRate.value = 0.92 + Math.random() * 0.16;
		const level = ctx.createGain();
		level.gain.value = strength;
		source.connect(level).connect(burpInput);
		// Juste après la coupure du moteur, dans le trou du passage.
		source.start(time + 0.03);
		source.onended = () => level.disconnect();
		lastBurp = time;
	}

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
		update(drive: Drive, time: number) {
			if (current !== drive.car) start(drive.car);
			const voice = VOICES[drive.car];
			const revs = Math.min(1, (drive.rpm - IDLE) / 4300);
			const load = drive.shifting ? 0 : Math.abs(drive.throttle);
			const speed = Math.min(1, Math.abs(drive.speed) / 27);
			const slide = Math.min(1, Math.max(0, (drive.slide - 2) / 5));
			const to = (param: AudioParam, value: number, ease = 0.05) =>
				param.setTargetAtTime(value, time, ease);

			// Seulement en montant les rapports, pied dedans.
			if (
				drive.gear > gear &&
				gear > 0 &&
				voice.burp > 0 &&
				drive.throttle > 0.5 &&
				time - lastBurp > 0.35
			)
				burp(voice.burp * (0.75 + 0.35 * drive.throttle), time);
			gear = drive.gear;

			if (engine)
				to(engine.playbackRate, (drive.rpm / LOOP_RPM) * voice.pitch, 0.03);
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
			to(master.gain, drive.volume * (drive.quiet ? 0.17 : 0.79), 0.12);
		},
	};
}
