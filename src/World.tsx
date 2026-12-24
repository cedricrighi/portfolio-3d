import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import {
	Suspense,
	lazy,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import type { Group } from "three";
import Car from "./car/Car";
import ChaseCamera, { VIEWS } from "./car/ChaseCamera";
import { CARS, type Garage, loadGarage, saveGarage } from "./car/cars";
import { restingCar } from "./car/handling";
import { IslandReflections } from "./car/reflections";
import { sections } from "./content";
import { listenToKeyboard, pauseInput } from "./input";
import { SECRETS, type SecretId, loadSecrets, saveSecrets } from "./secrets";
import { settings, updateSettings, useGraphics, useSettings } from "./settings";
import { hasSeenHelp } from "./ui/DrivingHelp";
import GaragePanel from "./ui/GaragePanel";
import Hud, { type SheetId } from "./ui/Hud";
import Loading from "./ui/Loading";
import MapPanel from "./ui/MapPanel";
import SecretsPanel from "./ui/SecretsPanel";
import SectionContent from "./ui/SectionContent";
import SettingsPanel from "./ui/SettingsPanel";
import Sheet from "./ui/Sheet";
import Daylight from "./world/Daylight";
import Effects from "./world/Effects";
import FirstFrame from "./world/FirstFrame";
import Island from "./world/Island";
import SteadyFrames from "./world/SteadyFrames";
import Sun from "./world/Sun";
import type { StationId } from "./world/layout";
import "./world/light";
import { EXPOSURE, HAZE } from "./world/palette";

const nextView = () => {
	const at = VIEWS.findIndex(({ id }) => id === settings.get().view);
	updateSettings({ view: VIEWS[(at + 1) % VIEWS.length].id });
};

/** Adresse terminée par ?mesure : banc d'essai des profils sur l'appareil. */
const MEASURING = new URLSearchParams(window.location.search).has("mesure");
const Measure = lazy(() => import("./world/Measure"));

export default function World({ onLeave }: { onLeave: () => void }) {
	const car = useRef<Group>(null);
	const dynamics = useRef(restingCar());
	const graphics = useGraphics();
	const { calm } = useSettings();
	const [resets, setResets] = useState(0);
	const [sheet, setSheet] = useState<SheetId | null>(null);
	const section = sections.find(({ id }) => id === sheet);
	/** Lieu mis en scène par la caméra, un peu avant que sa fiche s'ouvre. */
	const [arrival, setArrival] = useState<StationId | null>(null);
	const park = useCallback((id: StationId) => setArrival(id), []);
	const [bare, setBare] = useState(false);
	const toggleBare = useCallback(() => setBare((hidden) => !hidden), []);
	const [help, setHelp] = useState(() => !hasSeenHelp());
	const [garage, setGarage] = useState(loadGarage);
	const updateGarage = useCallback((next: Garage) => {
		setGarage(next);
		saveGarage(next);
	}, []);
	const [found, setFound] = useState(loadSecrets);
	const [news, setNews] = useState("");
	const updateSecrets = useCallback((next: SecretId[]) => {
		setFound(next);
		saveSecrets(next);
	}, []);
	const find = useCallback(
		(id: SecretId) => {
			const next = [...found.filter((other) => other !== id), id];
			updateSecrets(next);
			const name = SECRETS.find((secret) => secret.id === id)?.name;
			setNews(
				next.length === SECRETS.length
					? `${name} ! Vous avez les cinq secrets : la peinture Or vous attend au garage.`
					: `Secret trouvé : ${name}. ${next.length} sur ${SECRETS.length}.`,
			);
		},
		[found, updateSecrets],
	);
	const [ready, setReady] = useState(false);
	const onReady = useCallback(() => setReady(true), []);
	const reset = useCallback(() => setResets((count) => count + 1), []);
	const close = useCallback(() => setSheet(null), []);

	useEffect(
		() =>
			listenToKeyboard((shortcut) => {
				if (shortcut === "reset") reset();
				if (shortcut === "camera") nextView();
				if (shortcut === "bare") toggleBare();
				if (shortcut === "help") setHelp((shown) => !shown);
				if (shortcut === "map") setSheet("map");
			}),
		[reset, toggleBare],
	);
	useEffect(() => {
		if (!arrival) return;
		// Le garage a déjà sa propre caméra.
		const wait = arrival === "garage" || calm ? 0 : 950;
		const timer = setTimeout(() => {
			// Un menu ouvert entre-temps garde la main.
			setSheet((open) => open ?? arrival);
			setArrival(null);
		}, wait);
		return () => clearTimeout(timer);
	}, [arrival, calm]);
	useEffect(() => {
		if (!news) return;
		const timer = setTimeout(() => setNews(""), 6000);
		return () => clearTimeout(timer);
	}, [news]);
	useEffect(() => {
		pauseInput(sheet !== null || arrival !== null);
		return () => pauseInput(false);
	}, [sheet, arrival]);
	// La touche M referme aussi la carte.
	useEffect(() => {
		if (sheet !== "map") return;
		const down = (event: KeyboardEvent) => {
			if (event.key.toLowerCase() === "m" && !event.repeat) close();
		};
		window.addEventListener("keydown", down);
		return () => window.removeEventListener("keydown", down);
	}, [sheet, close]);

	return (
		<div className="world" data-calm={calm || undefined}>
			<Canvas
				shadows="percentage"
				dpr={[Math.min(1, graphics.dpr), graphics.dpr]}
				gl={{ toneMappingExposure: EXPOSURE }}
				camera={{ near: 0.5, far: 700, fov: 52 }}
			>
				<color attach="background" args={[HAZE]} />
				<fog attach="fog" args={[HAZE, 40, 200 + 420 * graphics.distance]} />
				<Daylight car={car} />
				<SteadyFrames />
				{MEASURING && (
					<Suspense>
						<Measure ready={ready} />
					</Suspense>
				)}
				{graphics.bloom && (
					<Effects occlusion={graphics.occlusion} samples={graphics.samples} />
				)}
				<Suspense fallback={null}>
					<Physics timeStep={1 / 60} interpolate>
						<IslandReflections car={car} live={graphics.liveReflections}>
							<Island
								garage={garage}
								car={car}
								found={found}
								onFind={find}
								plants={graphics.plants}
								fineness={graphics.fineness}
								distance={graphics.distance}
							/>
							<Car
								car={car}
								dynamics={dynamics}
								resets={resets}
								spec={CARS[garage.car]}
								look={garage.looks[garage.car]}
							/>
						</IslandReflections>
						<ChaseCamera
							car={car}
							dynamics={dynamics}
							spec={CARS[garage.car]}
							inGarage={sheet === "garage"}
							focus={section?.id ?? (arrival === "garage" ? null : arrival)}
							ready={ready}
						/>
					</Physics>
					<Sun car={car} shadow={graphics.shadow} />
					<FirstFrame onReady={onReady} />
				</Suspense>
			</Canvas>

			<div className="letterbox" data-on={arrival !== null || undefined} />
			<Loading ready={ready} />
			<Hud
				car={car}
				dynamics={dynamics}
				carId={garage.car}
				found={found}
				news={news}
				sheet={sheet}
				help={help}
				bare={bare}
				cinema={sheet === "garage" || arrival !== null || section !== undefined}
				onBare={toggleBare}
				onPark={park}
				onOpen={setSheet}
				onReset={reset}
				onView={nextView}
				onHelp={setHelp}
			/>

			{sheet === "menu" && (
				<Sheet key="menu" labelledBy="menu-title" onClose={close}>
					<h2 id="menu-title">Projets</h2>
					<ul className="menu">
						{sections.map(({ id, name, summary }) => (
							<li key={id}>
								<button type="button" onClick={() => setSheet(id)}>
									<strong>{name}</strong>
									<span>{summary}</span>
								</button>
							</li>
						))}
					</ul>
					<div className="settings-actions">
						<button type="button" onClick={() => setSheet("garage")}>
							Changer de voiture
						</button>
						<button type="button" onClick={onLeave}>
							Voir le site sans 3D
						</button>
					</div>
				</Sheet>
			)}
			{sheet === "garage" && (
				<Sheet
					key="garage"
					labelledBy="garage-title"
					onClose={close}
					kind="docked"
				>
					<GaragePanel
						hasGold={found.length === SECRETS.length}
						garage={garage}
						onChange={updateGarage}
					/>
				</Sheet>
			)}
			{sheet === "settings" && (
				<Sheet
					key="settings"
					labelledBy="settings-title"
					onClose={close}
					kind="docked"
				>
					<SettingsPanel
						onHelp={() => {
							setHelp(true);
							close();
						}}
						onBare={() => {
							setBare(true);
							close();
						}}
						onLeave={onLeave}
					/>
				</Sheet>
			)}
			{sheet === "map" && (
				<Sheet key="map" labelledBy="map-title" onClose={close} kind="wide">
					<MapPanel car={car} found={found} />
				</Sheet>
			)}
			{sheet === "secrets" && (
				<Sheet key="secrets" labelledBy="secrets-title" onClose={close}>
					<SecretsPanel found={found} onHideAgain={() => updateSecrets([])} />
				</Sheet>
			)}
			{section && (
				<Sheet
					key={section.id}
					labelledBy="sheet-title"
					onClose={close}
					kind="stage"
				>
					<SectionContent section={section} titleId="sheet-title" />
				</Sheet>
			)}
		</div>
	);
}
