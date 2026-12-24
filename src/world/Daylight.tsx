import { useFrame } from "@react-three/fiber";
import { type RefObject, useRef } from "react";
import { type Color, type Fog, type Group, Vector3 } from "three";
import { settings } from "../settings";
import { GOLDEN, daylight, pickLamps, setDaylight, shared } from "./light";
import { noise, smoothstep } from "./noise";

/** Un jour complet, en secondes, quand le temps défile. */
const DAY = 8 * 60;
/** Durée d'un changement d'heure demandé : le soleil traverse le ciel. */
const TRAVEL = 5;
const HOURS = { golden: GOLDEN, day: 13, night: 23 };

const place = new Vector3();

/** Fait vivre l'heure et la météo, et choisit les lampes à calculer. */
export default function Daylight({ car }: { car: RefObject<Group | null> }) {
	const state = useRef({
		hour: HOURS[
			settings.get().time === "cycle"
				? "golden"
				: (settings.get().time as "day")
		],
		from: 0,
		to: 0,
		travel: 1,
		time: settings.get().time,
		cloud: 0,
		rain: 0,
		clock: 0,
		shown: -1,
		lamps: 0,
	});

	useFrame(({ scene, gl }, frame) => {
		const s = state.current;
		const delta = Math.min(frame, 0.1);
		const { time, weather, calm } = settings.get();
		s.clock += delta;
		if (time !== s.time) {
			s.time = time;
			if (time !== "cycle") {
				s.from = s.hour;
				// Toujours vers l'avant, comme une vraie journée.
				const ahead = (((HOURS[time] - s.hour) % 24) + 24) % 24;
				s.to = s.hour + ahead;
				s.travel = calm ? 1 : 0;
			}
		}
		if (time === "cycle") s.hour += (delta / DAY) * 24;
		else if (s.travel < 1) {
			s.travel = Math.min(1, s.travel + delta / TRAVEL);
			s.hour = s.from + (s.to - s.from) * smoothstep(0, 1, s.travel);
		} else s.hour = HOURS[time];

		// Des passages nuageux de quelques minutes, parfois une petite averse.
		const front = noise(s.clock * 0.011 + 4.4, 7.3);
		const cloud =
			weather === "changing"
				? smoothstep(0.42, 0.72, front)
				: weather === "rain"
					? 0.92
					: 0;
		const rain = smoothstep(0.72, 0.95, s.cloud);
		s.cloud += (cloud - s.cloud) * (1 - Math.exp(-0.5 * delta));
		s.rain += (rain - s.rain) * (1 - Math.exp(-0.4 * delta));
		if (s.cloud < 0.002) s.cloud = 0;
		if (s.rain < 0.002) s.rain = 0;

		const shown = s.hour * 1000 + s.cloud * 31 + s.rain * 17;
		if (Math.abs(shown - s.shown) > 0.02) {
			s.shown = shown;
			setDaylight(s.hour, s.cloud, s.rain);
			gl.toneMappingExposure = daylight.exposure;
			const [r, g, b] = shared.haze.value;
			(scene.background as Color | null)?.setRGB(r, g, b);
			(scene.fog as Fog | null)?.color.setRGB(r, g, b);
		}
		if (daylight.night > 0 || daylight.cloud > 0) {
			s.lamps -= delta;
			if (s.lamps > 0 || !car.current) return;
			s.lamps = 0.15;
			car.current.getWorldPosition(place);
			pickLamps(place.x, place.z);
		}
	}, -2);

	return null;
}

/** Appelle `apply` quand la lumière change, et seulement à ce moment-là. */
export function useDaylight(apply: () => void) {
	const seen = useRef(-1);
	useFrame(() => {
		if (seen.current === daylight.version) return;
		seen.current = daylight.version;
		apply();
	});
}
