import type { CarShape } from "./bodyShape";
import type { CarSpec } from "./cars";
import {
	BLACK,
	CHROME,
	type Pen,
	SEAM,
	arches,
	area,
	daylight,
	glow,
	grille,
	handleRecess,
	line,
	mirrored,
	projector,
	rearGlass,
	rearWiper,
	redLamp,
	shadeEnd,
	shadeSide,
	sideGlass,
	windscreen,
} from "./paint";

// Berline compacte de 4,28 m, aux proportions de la Golf 8.
const GOLF: CarShape = {
	scale: 131,
	middle: 283,
	ground: 184,
	top: [
		[3, 112],
		[6, 104],
		[12, 97],
		[15, 80],
		[18, 66],
		[24, 55],
		[34, 42],
		[44, 29],
		[54, 16],
		[62, 8],
		[72, 3],
		[90, -1],
		[120, -4.5],
		[170, -7.5],
		[220, -8],
		[270, -6],
		[300, -3],
		[325, 2.5],
		[345, 10],
		[365, 19.5],
		[385, 30],
		[405, 41],
		[425, 51.5],
		[436, 56],
		[450, 58.5],
		[480, 63],
		[510, 69.5],
		[532, 76],
		[545, 82],
		[554, 89],
		[560, 97],
		[563, 106],
		[564, 115],
	],
	bottom: [
		[3, 153],
		[10, 155],
		[60, 157],
		[150, 160],
		[400, 160],
		[500, 161],
		[555, 161],
		[564, 160],
	],
	halfWidth: 0.89,
	belt: 0.965,
	lean: 0.4,
	wheels: { front: 452, rear: 107, axle: 142.5, radius: 41.5 },
};

function drawSide(pen: Pen, lights: string) {
	shadeSide(pen, GOLF);
	// L'arête d'épaule, tendue du feu au phare.
	line(
		pen,
		[
			[58, 65],
			[200, 67.5],
			[350, 74],
			[492, 86],
		],
		"rgb(255 255 255 / 26%)",
		2,
	);
	line(
		pen,
		[
			[58, 68],
			[200, 70.6],
			[350, 77.2],
			[490, 89],
		],
		"rgb(0 0 20 / 36%)",
		2.4,
	);
	line(
		pen,
		[
			[160, 131],
			[280, 127],
			[398, 131],
		],
		"rgb(255 255 255 / 20%)",
		2.4,
	);
	line(
		pen,
		[
			[160, 135],
			[280, 131],
			[398, 135],
		],
		"rgb(0 0 20 / 28%)",
		2.4,
	);

	area(
		pen,
		[
			[114, 50],
			[124, 34],
			[140, 16],
			[152, 8],
			[172, 3],
			[225, 1],
			[275, 3],
			[308, 8],
			[335, 18],
			[362, 34],
			[388, 51],
			[402, 60],
			[385, 62],
			[320, 60],
			[240, 57.5],
			[160, 55],
			[128, 54],
		],
		BLACK,
		"gloss",
		-0.1,
	);
	sideGlass(pen, [
		[121, 49],
		[131, 33],
		[146, 17],
		[152, 15],
		[140, 51],
	]);
	sideGlass(pen, [
		[146, 51.5],
		[158, 16],
		[168, 8],
		[225, 5.4],
		[240, 6],
		[243, 54],
		[190, 53],
	]);
	sideGlass(pen, [
		[269, 56],
		[257, 7],
		[300, 11.5],
		[326, 20],
		[350, 34],
		[360, 42],
		[360, 58.5],
		[320, 57.5],
	]);
	sideGlass(pen, [
		[366, 46],
		[390, 58.6],
		[366, 58.6],
	]);
	line(
		pen,
		[
			[114, 53.2],
			[128, 55.3],
			[240, 58.6],
			[330, 61.5],
			[402, 62.2],
		],
		CHROME,
		1.5,
		"chrome",
		0.6,
	);

	line(
		pen,
		[
			[136, 56],
			[134, 76],
			[146, 98],
			[165, 120],
			[178, 149],
		],
		SEAM,
		0.9,
	);
	line(
		pen,
		[
			[254, 59],
			[259, 92],
			[257, 149],
		],
		SEAM,
		0.9,
	);
	line(
		pen,
		[
			[396, 64],
			[399, 100],
			[397, 149],
		],
		SEAM,
		0.9,
	);
	line(
		pen,
		[
			[178, 149],
			[397, 149],
		],
		SEAM,
		0.9,
	);
	line(
		pen,
		[
			[13, 88],
			[36, 92],
			[58, 108],
		],
		SEAM,
		0.8,
	);
	line(
		pen,
		[
			[496, 100],
			[506, 96],
		],
		SEAM,
		0.8,
	);
	// Lame décorative entre l'aile et la porte.
	area(
		pen,
		[
			[401, 78.5],
			[420, 80.5],
			[417, 83],
			[402, 81.5],
		],
		"#1a1f24",
		"gloss",
		0.3,
	);
	line(
		pen,
		[
			[402, 79.6],
			[418, 81.3],
		],
		CHROME,
		0.9,
		"chrome",
		0.6,
	);
	handleRecess(pen, 160, 73.5);
	handleRecess(pen, 281, 77.5);

	redLamp(pen, [
		[12, 62],
		[38, 60.5],
		[66, 61.5],
		[56, 78],
		[34, 83.5],
		[12, 84],
	]);
	glow(
		pen,
		[
			[56, 66],
			[22, 66.5],
			[22, 73],
			[48, 73],
		],
		2.2,
	);
	line(
		pen,
		[
			[16, 79.5],
			[40, 79],
		],
		"#e4dcda",
		2.4,
		"lamp",
		0.4,
	);
	// Phare effilé qui remonte dans l'aile.
	area(
		pen,
		[
			[482, 77],
			[520, 80.5],
			[566, 89],
			[566, 102],
			[536, 101.5],
			[512, 95],
		],
		"#151b21",
		"gloss",
		0.1,
	);
	projector(pen, 529, 92, 5.2, lights);
	projector(pen, 548, 95.5, 4.8, lights);
	daylight(
		pen,
		[
			[488, 80],
			[512, 93],
			[536, 99.8],
			[564, 100.4],
		],
		1.3,
	);
	area(
		pen,
		[
			[528, 128],
			[566, 124],
			[566, 151],
			[534, 150],
		],
		"#14191e",
		"plastic",
		-0.4,
	);
	line(
		pen,
		[
			[532, 146],
			[560, 146],
		],
		CHROME,
		1.8,
		"chrome",
		0.6,
	);
	arches(pen, GOLF);
}

function drawFront(pen: Pen, lights: string) {
	shadeEnd(pen, 78);
	line(
		pen,
		[
			[-116, 78],
			[-64, 87],
			[64, 87],
			[116, 78],
		],
		SEAM,
		0.9,
	);
	// Fine calandre noire soulignée de chrome, entre les phares.
	area(
		pen,
		[
			[-58, 90],
			[58, 90],
			[54, 99],
			[-54, 99],
		],
		BLACK,
		"gloss",
		-0.3,
	);
	line(
		pen,
		[
			[-56, 92.4],
			[56, 92.4],
		],
		CHROME,
		1.5,
		"chrome",
		0.6,
	);
	line(
		pen,
		[
			[-54, 96.4],
			[54, 96.4],
		],
		"#39434c",
		0.9,
		"gloss",
		0.2,
	);
	mirrored(pen, () => {
		area(
			pen,
			[
				[50, 92],
				[72, 90],
				[98, 84],
				[122, 78],
				[122, 97],
				[98, 102.5],
				[72, 102.5],
				[56, 98],
			],
			"#151b21",
			"gloss",
			0.1,
		);
		projector(pen, 73, 96.4, 4.8, lights);
		projector(pen, 91, 94.8, 5.8, lights);
		line(
			pen,
			[
				[104, 90],
				[117, 86.5],
			],
			"#e98a2c",
			1.4,
			"lamp",
			0.3,
		);
		daylight(
			pen,
			[
				[54, 96.8],
				[72, 101.2],
				[98, 101.2],
				[119, 95.6],
			],
			1.4,
		);
		line(
			pen,
			[
				[84, 111],
				[118, 105],
			],
			"rgb(255 255 255 / 20%)",
			1.8,
		);
	});
	grille(
		pen,
		[
			[-116, 126],
			[-88, 122],
			[88, 122],
			[116, 126],
			[106, 149],
			[66, 152.5],
			[-66, 152.5],
			[-106, 149],
		],
		"lames",
		6,
	);
	mirrored(pen, () => {
		// Les lames chromées en C, aux extrémités.
		line(
			pen,
			[
				[84, 133.5],
				[108, 131.5],
			],
			CHROME,
			1.6,
			"chrome",
			0.6,
		);
		line(
			pen,
			[
				[86, 140],
				[106, 138.5],
			],
			CHROME,
			1.6,
			"chrome",
			0.6,
		);
		line(
			pen,
			[
				[64, 147.5],
				[90, 146.8],
				[106, 144.5],
			],
			CHROME,
			2.4,
			"chrome",
			0.7,
		);
	});
	area(
		pen,
		[
			[-20, 124],
			[20, 124],
			[18, 133],
			[-18, 133],
		],
		"#0a0d10",
		"gloss",
		0.1,
	);
	line(
		pen,
		[
			[-112, 155.5],
			[112, 155.5],
		],
		"rgb(255 255 255 / 16%)",
		1.4,
	);
	line(
		pen,
		[
			[-118, 160],
			[118, 160],
		],
		"#0b0e12",
		3,
		"plastic",
		-0.2,
	);
}

function drawRear(pen: Pen) {
	shadeEnd(pen, 52);
	// Lunette et joues noires qui l'élargissent.
	area(
		pen,
		[
			[-76, 8],
			[76, 8],
			[96, 47],
			[80, 51.5],
			[-80, 51.5],
			[-96, 47],
		],
		BLACK,
		"gloss",
		-0.1,
	);
	rearGlass(pen, [
		[-58, 14],
		[58, 14],
		[72, 45],
		[66, 47.5],
		[-66, 47.5],
		[-72, 45],
	]);
	area(
		pen,
		[
			[-20, 9.5],
			[20, 9.5],
			[19, 12.3],
			[-19, 12.3],
		],
		"#8d1019",
		"lamp",
		0.4,
	);
	rearWiper(pen, 48.5);
	mirrored(pen, () => {
		line(
			pen,
			[
				[84, 52],
				[86, 60],
			],
			SEAM,
			0.9,
		);
		// Feu effilé vers le centre, coupé par le hayon.
		redLamp(pen, [
			[121, 61],
			[94, 60.5],
			[44, 64.5],
			[52, 74.5],
			[82, 79],
			[96, 84.5],
			[121, 85],
		]);
		glow(
			pen,
			[
				[115, 66.5],
				[92, 66.5],
				[54, 68.8],
				[58, 72.8],
				[84, 74.4],
				[112, 74.6],
			],
			2.2,
		);
		line(
			pen,
			[
				[92, 80],
				[117, 80.4],
			],
			"#e4dcda",
			2.6,
			"lamp",
			0.4,
		);
		line(
			pen,
			[
				[84.5, 60],
				[84.5, 80],
				[80, 96],
				[70, 105],
				[0, 106.5],
			],
			SEAM,
			1,
		);
		area(
			pen,
			[
				[68, 122],
				[106, 118],
				[105, 121],
				[71, 125.2],
			],
			"#a81a24",
			"lamp",
			0.4,
		);
		line(
			pen,
			[
				[84, 92],
				[119, 90],
			],
			"rgb(255 255 255 / 20%)",
			1.8,
		);
	});
	line(
		pen,
		[
			[-116, 111.5],
			[116, 111.5],
		],
		"rgb(255 255 255 / 20%)",
		2,
	);
	area(
		pen,
		[
			[-42, 114.5],
			[42, 114.5],
			[38, 135],
			[-38, 135],
		],
		"rgb(0 0 20 / 34%)",
	);
	// Diffuseur et fausses sorties chromées.
	area(
		pen,
		[
			[-112, 151],
			[-88, 140],
			[88, 140],
			[112, 151],
			[90, 170],
			[-90, 170],
		],
		"#14191e",
		"plastic",
		-0.35,
	);
	mirrored(pen, () => {
		line(
			pen,
			[
				[0, 144],
				[62, 144],
				[96, 143.5],
				[88, 150.5],
				[58, 151.5],
				[62, 144],
			],
			CHROME,
			1.7,
			"chrome",
			0.6,
		);
	});
}

function drawTop(pen: Pen) {
	windscreen(pen, 318, 432, 96);
	line(
		pen,
		[
			[438, 62],
			[490, 56],
			[545, 42],
		],
		"rgb(255 255 255 / 18%)",
		2.4,
	);
	line(
		pen,
		[
			[438, 66],
			[490, 60],
			[545, 46],
		],
		"rgb(0 0 20 / 28%)",
		2.2,
	);
	line(
		pen,
		[
			[438, 30],
			[490, 28],
			[545, 22],
		],
		"rgb(255 255 255 / 10%)",
		1.8,
	);
	line(
		pen,
		[
			[436, 98],
			[480, 97],
			[525, 84],
			[545, 66],
		],
		SEAM,
		0.9,
	);
	line(
		pen,
		[
			[72, 70],
			[312, 72],
		],
		"rgb(5 10 25 / 50%)",
		1.3,
	);
	line(
		pen,
		[
			[84, 0],
			[84, 62],
			[66, 76],
		],
		SEAM,
		0.9,
	);
}

export const golf: CarSpec = {
	id: "golf",
	name: "Golf 8",
	shape: GOLF,
	views: { side: drawSide, front: drawFront, rear: drawRear, top: drawTop },
	brakes: {
		side: [
			[14, 64],
			[58, 63],
			[52, 76],
			[14, 77],
		],
		rear: [
			[118, 63.5],
			[50, 67],
			[56, 74],
			[96, 77],
			[118, 77],
		],
	},
	mirrors: { x: 0.97, at: 374, y: 56, color: null },
	spoiler: { at: 70, y: 2.6, width: 1.24, length: 0.25, tilt: 0.3 },
	antenna: { at: 104, y: -2.6, kind: "requin" },
	handles: [
		{ at: 160, y: 73.5 },
		{ at: 281, y: 77.5 },
	],
	exhausts: null,
	windscreen: 432,
	roof: 318,
	plates: { front: 114.5, rear: 124.5 },
	calipers: "#30363c",
	look: { color: "#c4cad0", rim: "turbine", lights: "blanc" },
};
