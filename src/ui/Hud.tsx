import { type RefObject, memo } from "react";
import type { Group } from "three";
import type { CarId } from "../car/cars";
import type { CarDynamics } from "../car/handling";
import { CV_URL } from "../content";
import { SECRETS, type SecretId } from "../secrets";
import { isTouch, updateSettings, useSettings } from "../settings";
import type { StationId } from "../world/layout";
import DrivingHelp from "./DrivingHelp";
import Gauge from "./Gauge";
import Icon from "./Icon";
import MiniMap from "./MiniMap";
import SoundButton from "./SoundButton";
import StationWatcher from "./StationWatcher";
import TouchControls from "./TouchControls";

export type SheetId = StationId | "menu" | "secrets" | "settings" | "map";

interface HudProps {
	car: RefObject<Group | null>;
	dynamics: RefObject<CarDynamics>;
	carId: CarId;
	found: SecretId[];
	news: string;
	sheet: SheetId | null;
	help: boolean;
	/** Interface masquée, touche H. */
	bare: boolean;
	/** La caméra met en scène un lieu : plus rien par-dessus. */
	cinema: boolean;
	onBare: () => void;
	onPark: (id: StationId) => void;
	onOpen: (sheet: SheetId) => void;
	onReset: () => void;
	onView: () => void;
	onHelp: (shown: boolean) => void;
}

/** Tout ce qui est posé sur la 3D pendant qu'on roule. */
function Hud({
	car,
	dynamics,
	carId,
	found,
	news,
	sheet,
	help,
	bare,
	cinema,
	onBare,
	onPark,
	onOpen,
	onReset,
	onView,
	onHelp,
}: HudProps) {
	const { minimap, gauge, time, view } = useSettings();
	const dark = time === "night";
	// Dans l'habitacle, les écrans de la voiture font déjà le travail.
	const aboard = view === "cabin" && !isTouch;
	const touching = isTouch && !sheet;
	return (
		<div
			className="hud"
			data-touch={isTouch || undefined}
			data-bare={bare || undefined}
			hidden={cinema}
		>
			<nav className="bar main-bar" aria-label="Accès direct">
				<button type="button" className="button" onClick={() => onOpen("menu")}>
					<Icon name="list" />
					<span>Projets</span>
				</button>
				<a className="button" href={CV_URL} download>
					<Icon name="download" />
					<span>CV</span>
				</a>
				<button
					type="button"
					className="button"
					onClick={() => onOpen("contact")}
				>
					<Icon name="mail" />
					<span>Contact</span>
				</button>
				<SoundButton dynamics={dynamics} carId={carId} quiet={sheet !== null} />
				<button
					type="button"
					className="button square"
					onClick={() => onOpen("settings")}
					aria-label="Réglages"
					title="Réglages"
				>
					<Icon name="settings" />
				</button>
			</nav>

			<div className="bar side-bar">
				<button
					type="button"
					className="button"
					onClick={() => onOpen("secrets")}
					aria-label={`Secrets : ${found.length} sur ${SECRETS.length}`}
					title="Secrets"
				>
					<Icon name="star" />
					<b>
						{found.length}/{SECRETS.length}
					</b>
				</button>
				{(!minimap || aboard) && (
					<button
						type="button"
						className="button square"
						onClick={() => onOpen("map")}
						aria-label="Carte"
						title="Carte (M)"
					>
						<Icon name="map" />
					</button>
				)}
				{!isTouch && (
					<button
						type="button"
						className="button square"
						onClick={onView}
						aria-label="Changer de vue"
						title="Changer de vue (C)"
					>
						<Icon name="camera" />
					</button>
				)}
				<button
					type="button"
					className="button square"
					onClick={onReset}
					aria-label="Revenir sur la route"
					title="Revenir sur la route (R)"
				>
					<Icon name="reset" />
				</button>
				<button
					type="button"
					className="button square"
					onClick={() => updateSettings({ time: dark ? "golden" : "night" })}
					aria-label={dark ? "Passer au jour" : "Passer à la nuit"}
					title={dark ? "Passer au jour" : "Passer à la nuit"}
				>
					<Icon name={dark ? "sun" : "moon"} />
				</button>
			</div>

			{minimap && !aboard && (
				<MiniMap car={car} found={found} onOpen={() => onOpen("map")} />
			)}
			{gauge && !aboard && <Gauge dynamics={dynamics} />}
			<div className="messages" hidden={sheet !== null}>
				<output className="news">{news}</output>
				<StationWatcher car={car} dynamics={dynamics} onPark={onPark} />
			</div>
			{help && <DrivingHelp dynamics={dynamics} onDone={() => onHelp(false)} />}
			{touching && <TouchControls onView={onView} help={help} />}
			{bare && isTouch && (
				<button
					type="button"
					className="button bare-exit"
					onClick={onBare}
					aria-label="Réafficher l'interface"
				>
					<Icon name="eye" />
				</button>
			)}
		</div>
	);
}

export default memo(Hud);
