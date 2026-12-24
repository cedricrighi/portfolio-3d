import type { CarShape } from "./bodyShape";
import type { CarSpec } from "./cars";
import {
	BLACK,
	CHROME,
	type Pen,
	SEAM,
	arches,
	area,
	disc,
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

// Relevé sur la Polo de l'app Desktop Polo : 520 px pour 3,97 m.
const POLO: CarShape = {
	scale: 131,
	middle: 260,
	ground: 184,
	top: [
		[3, 114],
		[6, 107],
		[13, 100],
		[15.5, 86],
		[17, 72],
		[21, 60],
		[30, 49.5],
		[40, 39],
		[50, 28.5],
		[59, 20],
		[68, 14.5],
		[82, 10.5],
		[102, 7],
		[142, 3.5],
		[182, 1.8],
		[222, 2.4],
		[262, 4.6],
		[282, 7.5],
		[302, 13],
		[322, 22.5],
		[342, 33],
		[362, 44],
		[382, 54.5],
		[394, 59.4],
		[408, 61.4],
		[422, 63],
		[442, 66],
		[462, 70.4],
		[482, 76.4],
		[495, 82],
		[504, 88],
		[511, 95],
		[516, 104],
		[518, 114],
	],
	bottom: [
		[3, 153],
		[7, 154],
		[22, 156],
		[60, 158],
		[140, 161],
		[380, 161],
		[470, 162],
		[508, 161.5],
		[518, 160],
	],
	halfWidth: 0.84,
	belt: 0.95,
	lean: 0.4,
	wheels: { front: 417, rear: 84, axle: 144, radius: 40 },
};

function drawSide(pen: Pen, lights: string) {
	shadeSide(pen, POLO);
	line(
		pen,
		[
			[48, 62],
			[130, 63],
			[235, 68],
			[365, 80],
			[455, 95],
		],
		"rgb(255 255 255 / 24%)",
		2,
	);
	line(
		pen,
		[
			[48, 65],
			[130, 66],
			[235, 71],
			[365, 83],
			[450, 97],
		],
		"rgb(0 0 20 / 26%)",
		1.8,
	);
	line(
		pen,
		[
			[138, 126],
			[165, 122.5],
			[235, 122],
			[330, 126],
			[362, 131],
		],
		"rgb(255 255 255 / 22%)",
		2.4,
	);
	line(
		pen,
		[
			[138, 129.8],
			[165, 126.8],
			[235, 126.3],
			[330, 130.3],
			[360, 134.3],
		],
		"rgb(0 0 20 / 30%)",
		2.4,
	);

	area(
		pen,
		[
			[79, 48.5],
			[84, 41],
			[100, 23],
			[112, 15.5],
			[130, 11.5],
			[180, 8.8],
			[235, 9],
			[270, 11],
			[292, 16],
			[315, 28],
			[340, 45],
			[369, 67],
			[352, 69],
			[300, 66],
			[230, 62.5],
			[160, 60.5],
			[104, 59.5],
			[92, 56],
		],
		BLACK,
		"gloss",
		-0.1,
	);
	sideGlass(pen, [
		[84, 47],
		[101, 27],
		[115, 18.5],
		[103, 53],
		[96, 54],
	]);
	sideGlass(pen, [
		[111, 56],
		[122, 20],
		[130, 15.5],
		[180, 12.5],
		[205, 12.5],
		[210, 58.5],
		[160, 57],
	]);
	sideGlass(pen, [
		[240, 60],
		[229, 13.5],
		[262, 14.2],
		[288, 19],
		[309, 30],
		[326, 45],
		[326, 64],
		[300, 63],
	]);
	sideGlass(pen, [
		[331, 49],
		[355, 66],
		[331, 65],
	]);

	line(
		pen,
		[
			[98, 60],
			[97, 78],
			[106, 94],
			[122, 112],
			[133, 135],
			[146, 150],
		],
		SEAM,
		0.9,
	);
	line(
		pen,
		[
			[224, 62.5],
			[229, 92],
			[230, 118],
			[227, 150],
		],
		SEAM,
		0.9,
	);
	line(
		pen,
		[
			[361, 70],
			[363.5, 100],
			[363, 150],
		],
		SEAM,
		0.9,
	);
	line(
		pen,
		[
			[146, 150],
			[227, 150.6],
			[363, 150],
		],
		SEAM,
		0.9,
	);
	// Raccords des pare-chocs avec les ailes.
	line(
		pen,
		[
			[13, 97],
			[30, 100],
			[44, 113],
		],
		SEAM,
		0.8,
	);
	line(
		pen,
		[
			[463, 118],
			[474, 109],
		],
		SEAM,
		0.8,
	);
	handleRecess(pen, 124, 76.5);
	handleRecess(pen, 247, 81);

	redLamp(pen, [
		[13, 65],
		[48, 64.5],
		[45, 84],
		[38, 92.5],
		[13, 93],
	]);
	glow(
		pen,
		[
			[41, 70],
			[22, 70],
			[22, 83],
			[35, 83],
		],
		2.4,
	);
	line(
		pen,
		[
			[16, 88.5],
			[36, 88.5],
		],
		"#d9c6c4",
		2,
		"lamp",
		0.4,
	);
	area(
		pen,
		[
			[462, 88.5],
			[480, 88],
			[500, 92],
			[519, 97],
			[519, 111],
			[490, 111],
			[474, 107],
		],
		"#151b21",
		"gloss",
		0.1,
	);
	projector(pen, 481, 97.5, 6.2, lights);
	projector(pen, 500, 101.5, 5.4, lights);
	line(
		pen,
		[
			[476, 107.8],
			[517, 108.6],
		],
		"#ffffff",
		1.4,
		"lamp",
		0.4,
	);
	line(
		pen,
		[
			[465, 90.2],
			[474, 105],
		],
		"#e98a2c",
		1.8,
		"lamp",
		0.3,
	);
	grille(
		pen,
		[
			[481, 131],
			[498, 130],
			[495, 149],
			[484, 149],
		],
		"lames",
		4.4,
	);
	area(
		pen,
		[
			[5, 141],
			[25, 140],
			[22, 144],
			[7, 144.5],
		],
		"#a81a24",
		"lamp",
		0.4,
	);
	arches(pen, POLO);
}

// Vues avant et arrière : x = 0 au milieu de la voiture.
function drawFront(pen: Pen, lights: string) {
	shadeEnd(pen, 84);
	line(
		pen,
		[
			[-104, 91],
			[-58, 96.5],
			[58, 96.5],
			[104, 91],
		],
		SEAM,
		0.9,
	);
	grille(
		pen,
		[
			[-60, 98.5],
			[60, 98.5],
			[57, 110],
			[-57, 110],
		],
		"lames",
		5.2,
	);
	line(
		pen,
		[
			[-59, 104.4],
			[59, 104.4],
		],
		CHROME,
		1.3,
		"chrome",
		0.5,
	);
	mirrored(pen, () => {
		area(
			pen,
			[
				[59, 100],
				[82, 91.5],
				[113, 87.5],
				[115, 108],
				[84, 112.5],
				[64, 111],
			],
			"#151b21",
			"gloss",
			0.1,
		);
		projector(pen, 100, 98, 7.4, lights);
		projector(pen, 81, 102, 6.2, lights);
		line(
			pen,
			[
				[65, 108.5],
				[84, 110],
				[112, 106],
			],
			"#ffffff",
			1.5,
			"lamp",
			0.4,
		);
		line(
			pen,
			[
				[88, 91.8],
				[110, 89],
			],
			"#e98a2c",
			1.5,
			"lamp",
			0.3,
		);
		// Prise d'air et antibrouillard.
		area(
			pen,
			[
				[62, 131],
				[106, 129.5],
				[103, 147],
				[66, 149],
			],
			"#1b2026",
			"plastic",
			-0.45,
		);
		projector(pen, 91, 138.5, 5, lights);
		line(
			pen,
			[
				[66, 126.5],
				[110, 124.5],
			],
			"rgb(255 255 255 / 22%)",
			1.6,
		);
		line(
			pen,
			[
				[70, 117],
				[80, 116],
				[80, 122.5],
				[70, 123],
				[70, 117],
			],
			SEAM,
			0.6,
		);
	});
	grille(
		pen,
		[
			[-64, 130],
			[64, 130],
			[58, 150],
			[-58, 150],
		],
		"lames",
		4.6,
	);
	line(
		pen,
		[
			[-104, 153.5],
			[104, 153.5],
		],
		"rgb(255 255 255 / 20%)",
		1.6,
	);
	line(
		pen,
		[
			[-112, 159],
			[112, 159],
		],
		"#0b0e12",
		3.4,
		"plastic",
		-0.2,
	);
}

function drawRear(pen: Pen) {
	shadeEnd(pen, 58);
	// Lunette, avec ses joues noires.
	area(
		pen,
		[
			[-70, 17],
			[70, 17],
			[90, 53],
			[78, 57.5],
			[-78, 57.5],
			[-90, 53],
		],
		BLACK,
		"gloss",
		-0.1,
	);
	rearGlass(pen, [
		[-54, 23],
		[54, 23],
		[67, 51],
		[62, 53.5],
		[-62, 53.5],
		[-67, 51],
	]);
	area(
		pen,
		[
			[-13, 18.5],
			[13, 18.5],
			[12, 21.3],
			[-12, 21.3],
		],
		"#8d1019",
		"lamp",
		0.4,
	);
	rearWiper(pen, 55);
	mirrored(pen, () => {
		line(
			pen,
			[
				[80, 58],
				[62, 64],
				[60, 88],
				[68, 98],
				[64, 106.5],
				[0, 108],
			],
			SEAM,
			1,
		);
		redLamp(pen, [
			[113, 64],
			[66, 65.5],
			[64, 74],
			[71, 93],
			[113, 93],
		]);
		glow(
			pen,
			[
				[106, 70.5],
				[75, 71.5],
				[77.5, 84],
				[97, 84],
			],
			2.8,
		);
		line(
			pen,
			[
				[82, 77.8],
				[98, 77.4],
			],
			GLOW_SOFT,
			2.2,
			"lamp",
			0.4,
		);
		line(
			pen,
			[
				[79, 89.2],
				[109, 89],
			],
			"#d9c6c4",
			2.2,
			"lamp",
			0.4,
		);
		area(
			pen,
			[
				[74, 143],
				[106, 139.5],
				[105, 143],
				[77, 146.5],
			],
			"#a81a24",
			"lamp",
			0.4,
		);
	});
	line(
		pen,
		[
			[-88, 61],
			[88, 61],
		],
		"rgb(255 255 255 / 18%)",
		1.6,
	);
	line(
		pen,
		[
			[-104, 111.5],
			[104, 111.5],
		],
		"rgb(255 255 255 / 20%)",
		2,
	);
	area(
		pen,
		[
			[-41, 114],
			[41, 114],
			[38, 133],
			[-38, 133],
		],
		"rgb(0 0 20 / 34%)",
	);
	area(
		pen,
		[
			[-96, 152],
			[-62, 146],
			[62, 146],
			[96, 152],
			[80, 170],
			[-80, 170],
		],
		"#14191e",
		"plastic",
		-0.35,
	);
}

const GLOW_SOFT = "#d8323a";

// Vue de dessus, une seule moitié : y = 0 au milieu de la voiture.
function drawTop(pen: Pen) {
	windscreen(pen, 292, 397, 92);
	line(
		pen,
		[
			[404, 52],
			[450, 48],
			[500, 42],
		],
		"rgb(255 255 255 / 17%)",
		2.2,
	);
	line(
		pen,
		[
			[404, 56],
			[450, 52],
			[500, 46],
		],
		"rgb(0 0 20 / 26%)",
		2,
	);
	line(
		pen,
		[
			[402, 92],
			[440, 91],
			[480, 80],
			[497, 62],
		],
		SEAM,
		0.9,
	);
	line(
		pen,
		[
			[70, 66],
			[285, 68],
		],
		"rgb(5 10 25 / 50%)",
		1.3,
	);
	line(
		pen,
		[
			[86, 0],
			[86, 60],
			[70, 72],
		],
		SEAM,
		0.9,
	);
	disc(pen, 100, 0, 3.2, BLACK, "plastic", 0.5);
}

export const polo: CarSpec = {
	id: "polo",
	name: "Polo",
	shape: POLO,
	views: { side: drawSide, front: drawFront, rear: drawRear, top: drawTop },
	brakes: {
		side: [
			[13, 67],
			[45, 66.5],
			[42, 85],
			[13, 87],
		],
		rear: [
			[111, 67],
			[68, 68],
			[72, 87],
			[111, 87],
		],
	},
	mirrors: { x: 0.92, at: 341, y: 59, color: "#16191d" },
	spoiler: { at: 72, y: 13.2, width: 1.12, length: 0.22, tilt: 0.36 },
	antenna: { at: 100, y: 7, kind: "tige" },
	handles: [
		{ at: 124, y: 76.5 },
		{ at: 247, y: 81 },
	],
	exhausts: { x: [-0.42, -0.35], y: 0.25, color: "#b9c2c9", kind: "rond" },
	windscreen: 397,
	roof: 292,
	plates: { front: 121.5, rear: 123 },
	calipers: "#30363c",
	look: { color: "#124284", rim: "origine", lights: "blanc" },
};
