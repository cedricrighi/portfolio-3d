import { Vector3 } from "three";

// Fin d'après-midi en Méditerranée : teintes naturelles, partagées par tout le décor.

/** Direction du soleil, à 29° au-dessus de l'horizon. */
export const SUN = new Vector3(-40, 27, 27);

/** Luminosité de l'image finale, réglée pour garder du détail partout. */
export const EXPOSURE = 0.92;
export const HAZE = "#d6d3c7";
/** Brume du côté du soleil. */
export const SUN_HAZE = "#ffd9a3";
export const SKY = { low: "#9cc3d6", high: "#2f77ad" };
export const SUNLIGHT = "#ffcb8e";

export const LAND = {
	dry: "#bcae78",
	grass: "#8d925c",
	deep: "#6f7b4c",
	sand: "#ddcba6",
	wet: "#a8946f",
	rock: "#c4b9a3",
	cliff: "#8c8475",
};

export const SEA = { shore: "#86c9b6", shallow: "#2f9ea3", deep: "#0f4a68" };

export const WHITE = "#e9e5db";
export const CONCRETE = "#bdb9af";
export const STEEL = "#343b40";
export const ASPHALT = "#6b6f73";
export const GRAVEL = "#bfae8a";
export const BRICK = "#9c3f31";
