import { useStore } from "@react-three/fiber";
import { useEffect } from "react";
import {
	LEVELS,
	type Level,
	PROFILES,
	settings,
	updateSettings,
} from "../settings";

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Images affichées par seconde, et les plus lentes sur cent. */
const watch = (seconds: number) =>
	new Promise<{ rate: number; slow: number }>((done) => {
		const gaps: number[] = [];
		const start = performance.now();
		let last = start;
		const next = () => {
			const now = performance.now();
			gaps.push(now - last);
			last = now;
			if (now - start < seconds * 1000) {
				requestAnimationFrame(next);
				return;
			}
			gaps.shift();
			gaps.sort((a, b) => a - b);
			done({
				rate: (1000 * gaps.length) / gaps.reduce((sum, gap) => sum + gap, 0),
				slow: gaps[Math.floor(gaps.length * 0.99)],
			});
		};
		requestAnimationFrame(next);
	});

/**
 * Essaie les quatre profils sur l'appareil et affiche un tableau à relever.
 * L'écran plafonne le nombre d'images : on chronomètre donc aussi des images
 * calculées à la chaîne, sans attendre l'écran.
 */
export default function Measure({ ready }: { ready: boolean }) {
	const store = useStore();

	useEffect(() => {
		if (!ready) return;
		let stopped = false;
		const panel = document.createElement("pre");
		panel.className = "measure";
		document.body.append(panel);
		const say = (text: string) => {
			panel.textContent = text;
		};
		const { gl, size, setFrameloop, advance } = store.getState();
		const context = gl.getContext();
		const pixel = new Uint8Array(4);

		const cost = async () => {
			// Par petits lots, avec une pause entre chacun : la médiane écarte les
			// à-coups, et un lot compense les chronomètres arrondis de Safari.
			const [BATCHES, COUNT] = [9, 6];
			setFrameloop("never");
			// L'horloge du jeu repart de zéro à cet instant : on la fait avancer.
			let clock = store.getState().clock.elapsedTime * 1000;
			const render = () => {
				clock += 1000 / 60;
				advance(clock / 1000, true);
			};
			const read = () =>
				context.readPixels(
					0,
					0,
					1,
					1,
					context.RGBA,
					context.UNSIGNED_BYTE,
					pixel,
				);
			const batches: number[] = [];
			for (let batch = 0; batch < BATCHES; batch++) {
				await wait(30);
				render();
				read();
				const start = performance.now();
				for (let i = 0; i < COUNT; i++) {
					render();
					// Lire un pixel oblige la carte graphique à finir l'image.
					read();
				}
				batches.push((performance.now() - start) / COUNT);
			}
			batches.sort((a, b) => a - b);
			const spent = batches[Math.floor(BATCHES / 2)];
			setFrameloop("always");
			await wait(100);
			return spent;
		};

		const run = async () => {
			const before = settings.get().quality;
			const lines = [
				`${size.width} × ${size.height}, écran ×${window.devicePixelRatio}`,
				"Profil   calcul   affiché   pire",
			];
			await wait(5000);
			for (const level of LEVELS as Level[]) {
				if (stopped) break;
				say(`${lines.join("\n")}\n${PROFILES[level].name}…`);
				updateSettings({ quality: level });
				await wait(3500);
				await cost();
				const spent = await cost();
				const { rate, slow } = await watch(4);
				lines.push(
					`${PROFILES[level].name.padEnd(7)}${spent.toFixed(1).padStart(5)} ms${rate.toFixed(0).padStart(6)} i/s${slow.toFixed(0).padStart(5)} ms`,
				);
			}
			updateSettings({ quality: before });
			if (!stopped) say(`${lines.join("\n")}\nTerminé.`);
		};
		run();
		return () => {
			stopped = true;
			setFrameloop("always");
			panel.remove();
		};
	}, [ready, store]);

	return null;
}
