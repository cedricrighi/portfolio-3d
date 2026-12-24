import { Vector3 } from "three";

// Fin d'après-midi en Méditerranée : teintes naturelles, partagées par tout le décor.

/** Direction du soleil, bas sur l'horizon. */
export const SUN = new Vector3(-34, 29, 26);

export const HAZE = "#d3d6d0";
export const SKY = { low: "#a9c3cf", high: "#4d7f9f" };
export const SUNLIGHT = "#ffdfb4";

export const LAND = {
	dry: "#bcae78",
	grass: "#8d925c",
	deep: "#6f7b4c",
	sand: "#ddcba6",
	wet: "#a8946f",
	rock: "#c4b9a3",
	cliff: "#8c8475",
};

export const SEA = { shore: "#7fb0a4", shallow: "#458f94", deep: "#1f5468" };

export const WHITE = "#e9e5db";
export const CONCRETE = "#bdb9af";
export const STEEL = "#2a3034";
export const ASPHALT = "#66686a";
export const GRAVEL = "#bfae8a";
export const BRICK = "#9c3f31";
