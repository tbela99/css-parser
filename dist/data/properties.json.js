/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.7.0
	License: MIT
 */
var properties = {
	gap: {
		shorthand: "gap",
		properties: [
			"row-gap",
			"column-gap"
		],
		types: [
			"Length",
			"Perc"
		],
		multiple: false,
		separator: null,
		keywords: [
			"normal"
		]
	},
	"row-gap": {
		shorthand: "gap"
	},
	"column-gap": {
		shorthand: "gap"
	},
	inset: {
		shorthand: "inset",
		properties: [
			"top",
			"right",
			"bottom",
			"left"
		],
		types: [
			"Length",
			"Perc"
		],
		multiple: false,
		separator: null,
		keywords: [
			"auto"
		]
	},
	top: {
		shorthand: "inset"
	},
	right: {
		shorthand: "inset"
	},
	bottom: {
		shorthand: "inset"
	},
	left: {
		shorthand: "inset"
	},
	margin: {
		shorthand: "margin",
		properties: [
			"margin-top",
			"margin-right",
			"margin-bottom",
			"margin-left"
		],
		types: [
			"Length",
			"Perc"
		],
		multiple: false,
		separator: null,
		keywords: [
			"auto"
		]
	},
	"margin-top": {
		shorthand: "margin"
	},
	"margin-right": {
		shorthand: "margin"
	},
	"margin-bottom": {
		shorthand: "margin"
	},
	"margin-left": {
		shorthand: "margin"
	},
	overflow: {
		shorthand: "overflow",
		properties: [
			"overflow-x",
			"overflow-y"
		],
		types: [
		],
		multiple: false,
		separator: null,
		keywords: [
			"auto",
			"visible",
			"hidden",
			"clip",
			"scroll"
		]
	},
	"overflow-x": {
		shorthand: "overflow"
	},
	"overflow-y": {
		shorthand: "overflow"
	},
	"overscroll-behavior": {
		shorthand: "overscroll-behavior",
		properties: [
			"overscroll-behavior-x",
			"overscroll-behavior-y"
		],
		types: [
		],
		multiple: false,
		separator: null,
		keywords: [
			"auto",
			"contain",
			"none"
		]
	},
	"overscroll-behavior-x": {
		shorthand: "overscroll-behavior"
	},
	"overscroll-behavior-y": {
		shorthand: "overscroll-behavior"
	},
	"contain-intrinsic-size": {
		shorthand: "contain-intrinsic-size",
		properties: [
			"contain-intrinsic-width",
			"contain-intrinsic-height"
		],
		types: [
			"Length"
		],
		multiple: false,
		separator: null,
		keywords: [
			"none"
		],
		modifiers: [
			"auto"
		]
	},
	"contain-intrinsic-width": {
		shorthand: "contain-intrinsic-size"
	},
	"contain-intrinsic-height": {
		shorthand: "contain-intrinsic-size"
	},
	"margin-inline": {
		shorthand: "margin-inline",
		properties: [
			"margin-inline-start",
			"margin-inline-end"
		],
		types: [
			"Length",
			"Perc"
		],
		multiple: false,
		separator: null,
		keywords: [
			"auto"
		]
	},
	"margin-inline-start": {
		shorthand: "margin-inline"
	},
	"margin-inline-end": {
		shorthand: "margin-inline"
	},
	"margin-block": {
		shorthand: "margin-block",
		properties: [
			"margin-block-start",
			"margin-block-end"
		],
		types: [
			"Length",
			"Perc"
		],
		multiple: false,
		separator: null,
		keywords: [
			"auto"
		]
	},
	"margin-block-start": {
		shorthand: "margin-block"
	},
	"margin-block-end": {
		shorthand: "margin-block"
	},
	padding: {
		shorthand: "padding",
		properties: [
			"padding-top",
			"padding-right",
			"padding-bottom",
			"padding-left"
		],
		types: [
			"Length",
			"Perc"
		],
		keywords: [
		]
	},
	"padding-top": {
		shorthand: "padding"
	},
	"padding-right": {
		shorthand: "padding"
	},
	"padding-bottom": {
		shorthand: "padding"
	},
	"padding-left": {
		shorthand: "padding"
	},
	"padding-inline": {
		shorthand: "padding-inline",
		properties: [
			"padding-inline-start",
			"padding-inline-end"
		],
		types: [
			"Length",
			"Perc"
		],
		keywords: [
		]
	},
	"padding-inline-start": {
		shorthand: "padding-inline"
	},
	"padding-inline-end": {
		shorthand: "padding-inline"
	},
	"padding-block": {
		shorthand: "padding-block",
		properties: [
			"padding-block-start",
			"padding-block-end"
		],
		types: [
			"Length",
			"Perc"
		],
		keywords: [
		]
	},
	"padding-block-start": {
		shorthand: "padding-block"
	},
	"padding-block-end": {
		shorthand: "padding-block"
	},
	"scroll-margin": {
		shorthand: "scroll-margin",
		properties: [
			"scroll-margin-top",
			"scroll-margin-right",
			"scroll-margin-bottom",
			"scroll-margin-left"
		],
		types: [
			"Length",
			"Perc"
		],
		"default": [
			"0"
		],
		keywords: [
			"auto"
		]
	},
	"scroll-margin-top": {
		shorthand: "scroll-margin"
	},
	"scroll-margin-right": {
		shorthand: "scroll-margin"
	},
	"scroll-margin-bottom": {
		shorthand: "scroll-margin"
	},
	"scroll-margin-left": {
		shorthand: "scroll-margin"
	},
	"scroll-padding": {
		shorthand: "scroll-padding",
		properties: [
			"scroll-padding-top",
			"scroll-padding-right",
			"scroll-padding-bottom",
			"scroll-padding-left"
		],
		types: [
			"Length",
			"Perc"
		],
		keywords: [
			"auto"
		]
	},
	"scroll-padding-top": {
		shorthand: "scroll-padding"
	},
	"scroll-padding-right": {
		shorthand: "scroll-padding"
	},
	"scroll-padding-bottom": {
		shorthand: "scroll-padding"
	},
	"scroll-padding-left": {
		shorthand: "scroll-padding"
	},
	"scroll-margin-block": {
		shorthand: "scroll-margin-block",
		properties: [
			"scroll-margin-block-start",
			"scroll-margin-block-end"
		],
		types: [
			"Length"
		],
		keywords: [
		]
	},
	"scroll-margin-block-start": {
		shorthand: "scroll-margin-block"
	},
	"scroll-margin-block-end": {
		shorthand: "scroll-margin-block"
	},
	"scroll-margin-inline": {
		shorthand: "scroll-margin-inline",
		properties: [
			"scroll-margin-inline-start",
			"scroll-margin-inline-end"
		],
		types: [
			"Length"
		],
		keywords: [
		]
	},
	"scroll-margin-inline-start": {
		shorthand: "scroll-margin-inline"
	},
	"scroll-margin-inline-end": {
		shorthand: "scroll-margin-inline"
	},
	"scroll-padding-block": {
		shorthand: "scroll-padding-block",
		properties: [
			"scroll-padding-block-start",
			"scroll-padding-block-end"
		],
		types: [
			"Length",
			"Perc"
		],
		keywords: [
			"auto"
		]
	},
	"scroll-padding-block-start": {
		shorthand: "scroll-padding-block"
	},
	"scroll-padding-block-end": {
		shorthand: "scroll-padding-block"
	},
	"scroll-padding-inline": {
		shorthand: "scroll-padding-inline",
		properties: [
			"scroll-padding-inline-start",
			"scroll-padding-inline-end"
		],
		types: [
			"Length",
			"Perc"
		],
		keywords: [
			"auto"
		]
	},
	"scroll-padding-inline-start": {
		shorthand: "scroll-padding-inline"
	},
	"scroll-padding-inline-end": {
		shorthand: "scroll-padding-inline"
	},
	"view-timeline-inset": {
		shorthand: "view-timeline-inset",
		map: "view-timeline",
		properties: [
			"view-timeline-inset-start",
			"view-timeline-inset-end"
		],
		types: [
			"Length",
			"Perc"
		],
		multiple: true,
		separator: {
			typ: "Comma"
		},
		"default": [
			"auto",
			"auto auto"
		],
		keywords: [
			"auto"
		]
	},
	"view-timeline-inset-start": {
		map: "view-timeline",
		shorthand: "view-timeline-inset"
	},
	"view-timeline-inset-end": {
		map: "view-timeline",
		shorthand: "view-timeline-inset"
	},
	"inset-block": {
		shorthand: "inset-block",
		properties: [
			"inset-block-start",
			"inset-block-end"
		],
		types: [
			"Length",
			"Perc"
		],
		keywords: [
			"auto"
		]
	},
	"inset-block-start": {
		shorthand: "inset-block"
	},
	"inset-block-end": {
		shorthand: "inset-block"
	},
	"inset-inline": {
		shorthand: "inset-inline",
		properties: [
			"inset-inline-start",
			"inset-inline-end"
		],
		types: [
			"Length",
			"Perc"
		],
		keywords: [
			"auto"
		]
	},
	"inset-inline-start": {
		shorthand: "inset-inline"
	},
	"inset-inline-end": {
		shorthand: "inset-inline"
	},
	"border-radius": {
		shorthand: "border-radius",
		properties: [
			"border-top-left-radius",
			"border-top-right-radius",
			"border-bottom-right-radius",
			"border-bottom-left-radius"
		],
		types: [
			"Length",
			"Perc"
		],
		multiple: true,
		separator: {
			typ: "Literal",
			val: "/"
		},
		keywords: [
		]
	},
	"border-top-left-radius": {
		shorthand: "border-radius"
	},
	"border-top-right-radius": {
		shorthand: "border-radius"
	},
	"border-bottom-right-radius": {
		shorthand: "border-radius"
	},
	"border-bottom-left-radius": {
		shorthand: "border-radius"
	},
	"border-width": {
		shorthand: "border-width",
		map: "border",
		properties: [
			"border-top-width",
			"border-right-width",
			"border-bottom-width",
			"border-left-width"
		],
		types: [
			"Length",
			"Perc"
		],
		"default": [
			"medium"
		],
		keywords: [
			"thin",
			"medium",
			"thick"
		]
	},
	"border-top-width": {
		map: "border",
		shorthand: "border-width"
	},
	"border-right-width": {
		map: "border",
		shorthand: "border-width"
	},
	"border-bottom-width": {
		map: "border",
		shorthand: "border-width"
	},
	"border-left-width": {
		map: "border",
		shorthand: "border-width"
	},
	"border-style": {
		shorthand: "border-style",
		map: "border",
		properties: [
			"border-top-style",
			"border-right-style",
			"border-bottom-style",
			"border-left-style"
		],
		types: [
		],
		"default": [
			"none"
		],
		keywords: [
			"none",
			"hidden",
			"dotted",
			"dashed",
			"solid",
			"double",
			"groove",
			"ridge",
			"inset",
			"outset"
		]
	},
	"border-top-style": {
		map: "border",
		shorthand: "border-style"
	},
	"border-right-style": {
		map: "border",
		shorthand: "border-style"
	},
	"border-bottom-style": {
		map: "border",
		shorthand: "border-style"
	},
	"border-left-style": {
		map: "border",
		shorthand: "border-style"
	},
	"border-color": {
		shorthand: "border-color",
		map: "border",
		properties: [
			"border-top-color",
			"border-right-color",
			"border-bottom-color",
			"border-left-color"
		],
		types: [
			"Color"
		],
		"default": [
			"currentcolor"
		],
		keywords: [
		]
	},
	"border-top-color": {
		map: "border",
		shorthand: "border-color"
	},
	"border-right-color": {
		map: "border",
		shorthand: "border-color"
	},
	"border-bottom-color": {
		map: "border",
		shorthand: "border-color"
	},
	"border-left-color": {
		map: "border",
		shorthand: "border-color"
	},
	"border-block-width": {
		shorthand: "border-block-width",
		map: "border-block",
		properties: [
			"border-block-start-width",
			"border-block-end-width"
		],
		types: [
			"Length",
			"Perc"
		],
		"default": [
			"medium"
		],
		keywords: [
			"thin",
			"medium",
			"thick"
		]
	},
	"border-block-start-width": {
		map: "border-block",
		shorthand: "border-block-width"
	},
	"border-block-end-width": {
		map: "border-block",
		shorthand: "border-block-width"
	},
	"border-block-style": {
		shorthand: "border-block-style",
		map: "border-block",
		properties: [
			"border-block-start-style",
			"border-block-end-style"
		],
		types: [
		],
		"default": [
			"none"
		],
		keywords: [
			"none",
			"hidden",
			"dotted",
			"dashed",
			"solid",
			"double",
			"groove",
			"ridge",
			"inset",
			"outset"
		]
	},
	"border-block-start-style": {
		map: "border-block",
		shorthand: "border-block-style"
	},
	"border-block-end-style": {
		map: "border-block",
		shorthand: "border-block-style"
	},
	"border-block-color": {
		shorthand: "border-block-color",
		map: "border-block",
		properties: [
			"border-block-start-color",
			"border-block-end-color"
		],
		types: [
			"Color"
		],
		"default": [
			"currentcolor"
		],
		keywords: [
		]
	},
	"border-block-start-color": {
		map: "border-block",
		shorthand: "border-block-color"
	},
	"border-block-end-color": {
		map: "border-block",
		shorthand: "border-block-color"
	},
	"border-inline-width": {
		shorthand: "border-inline-width",
		map: "border-inline",
		properties: [
			"border-inline-start-width",
			"border-inline-end-width"
		],
		types: [
			"Length",
			"Perc"
		],
		"default": [
			"medium"
		],
		keywords: [
			"thin",
			"medium",
			"thick"
		]
	},
	"border-inline-start-width": {
		map: "border-inline",
		shorthand: "border-inline-width"
	},
	"border-inline-end-width": {
		map: "border-inline",
		shorthand: "border-inline-width"
	},
	"border-inline-style": {
		shorthand: "border-inline-style",
		map: "border-inline",
		properties: [
			"border-inline-start-style",
			"border-inline-end-style"
		],
		types: [
		],
		"default": [
			"none"
		],
		keywords: [
			"none",
			"hidden",
			"dotted",
			"dashed",
			"solid",
			"double",
			"groove",
			"ridge",
			"inset",
			"outset"
		]
	},
	"border-inline-start-style": {
		map: "border-inline",
		shorthand: "border-inline-style"
	},
	"border-inline-end-style": {
		map: "border-inline",
		shorthand: "border-inline-style"
	},
	"border-inline-color": {
		shorthand: "border-inline-color",
		map: "border-inline",
		properties: [
			"border-inline-start-color",
			"border-inline-end-color"
		],
		types: [
			"Color"
		],
		"default": [
			"currentcolor"
		],
		keywords: [
		]
	},
	"border-inline-start-color": {
		map: "border-inline",
		shorthand: "border-inline-color"
	},
	"border-inline-end-color": {
		map: "border-inline",
		shorthand: "border-inline-color"
	},
	"place-content": {
		shorthand: "place-content",
		properties: [
			"align-content",
			"justify-content"
		],
		types: [
		],
		multiple: false,
		separator: null,
		keywords: [
			"end",
			"left",
			"start",
			"right",
			"normal",
			"center",
			"stretch",
			"flow-end",
			"flex-end",
			"flow-start",
			"flex-start",
			"space-around",
			"space-evenly",
			"space-between"
		],
		modifiers: [
			"last",
			"safe",
			"first",
			"unsafe"
		]
	},
	"align-content": {
		shorthand: "place-content"
	},
	"justify-content": {
		shorthand: "place-content"
	},
	"place-items": {
		shorthand: "place-items",
		properties: [
			"align-items",
			"justify-items"
		],
		types: [
		],
		multiple: false,
		separator: null,
		keywords: [
			"end",
			"left",
			"start",
			"right",
			"normal",
			"center",
			"legacy",
			"stretch",
			"baseline",
			"self-end",
			"flow-end",
			"flex-end",
			"self-start",
			"flow-start",
			"flex-start",
			"anchor-origin"
		],
		modifiers: [
			"last",
			"safe",
			"first",
			"unsafe"
		]
	},
	"align-items": {
		shorthand: "place-items"
	},
	"justify-items": {
		shorthand: "place-items"
	},
	"place-self": {
		shorthand: "place-self",
		properties: [
			"align-self",
			"justify-self"
		],
		types: [
		],
		multiple: false,
		separator: null,
		keywords: [
			"end",
			"auto",
			"left",
			"start",
			"right",
			"normal",
			"center",
			"stretch",
			"baseline",
			"self-end",
			"flow-end",
			"flex-end",
			"self-start",
			"flow-start",
			"flex-start",
			"anchor-origin",
			"anchor-center"
		],
		modifiers: [
			"last",
			"safe",
			"first",
			"unsafe"
		]
	},
	"align-self": {
		shorthand: "place-self"
	},
	"justify-self": {
		shorthand: "place-self"
	}
};
var map = {
	"flex-flow": {
		shorthand: "flex-flow",
		pattern: "flex-direction flex-wrap",
		keywords: [
		],
		"default": [
			"row",
			"nowrap"
		],
		properties: {
			"flex-direction": {
				keywords: [
					"row",
					"row-reverse",
					"column",
					"column-reverse"
				],
				"default": [
					"row"
				],
				types: [
				]
			},
			"flex-wrap": {
				keywords: [
					"wrap",
					"nowrap",
					"wrap-reverse"
				],
				"default": [
					"nowrap"
				],
				types: [
				]
			}
		}
	},
	"flex-direction": {
		map: "flex-flow",
		shorthand: "flex-flow"
	},
	"flex-wrap": {
		map: "flex-flow",
		shorthand: "flex-flow"
	},
	"scroll-timeline": {
		shorthand: "scroll-timeline",
		pattern: "scroll-timeline-name scroll-timeline-axis",
		keywords: [
			"none",
			"block",
			"inline",
			"x",
			"y"
		],
		"default": [
			"none",
			"block"
		],
		separator: {
			typ: "Comma"
		},
		properties: {
			"scroll-timeline-name": {
				keepDefault: true,
				keywords: [
					"none"
				],
				"default": [
					"none"
				],
				types: [
					"DashedIden"
				]
			},
			"scroll-timeline-axis": {
				keywords: [
					"block",
					"inline",
					"x",
					"y"
				],
				"default": [
					"block"
				],
				types: [
				]
			}
		}
	},
	"scroll-timeline-name": {
		map: "scroll-timeline",
		shorthand: "scroll-timeline"
	},
	"scroll-timeline-axis": {
		map: "scroll-timeline",
		shorthand: "scroll-timeline"
	},
	"view-timeline": {
		shorthand: "view-timeline",
		pattern: "view-timeline-name view-timeline-axis view-timeline-inset",
		keywords: [
			"none",
			"block",
			"inline",
			"x",
			"y",
			"auto"
		],
		"default": [
			"none",
			"block",
			"auto"
		],
		separator: {
			typ: "Comma"
		},
		properties: {
			"view-timeline-name": {
				keepDefault: true,
				keywords: [
					"none"
				],
				"default": [
					"none"
				],
				types: [
					"DashedIden"
				]
			},
			"view-timeline-axis": {
				keywords: [
					"block",
					"inline",
					"x",
					"y"
				],
				"default": [
					"block"
				],
				types: [
				]
			},
			"view-timeline-inset": {
				multiple: true,
				keywords: [
					"auto"
				],
				"default": [
					"auto",
					"auto auto"
				],
				types: [
					"Length",
					"Perc"
				],
				constraints: {
					mapping: {
						max: 2
					}
				}
			}
		}
	},
	"view-timeline-name": {
		map: "view-timeline",
		shorthand: "view-timeline"
	},
	"view-timeline-axis": {
		map: "view-timeline",
		shorthand: "view-timeline"
	},
	"view-timeline-inset": {
		map: "view-timeline",
		shorthand: "view-timeline"
	},
	"-webkit-text-stroke": {
		shorthand: "-webkit-text-stroke",
		pattern: "-webkit-text-stroke-width -webkit-text-stroke-color",
		keywords: [
		],
		"default": [
			"0",
			"currentcolor"
		],
		properties: {
			"-webkit-text-stroke-width": {
				keywords: [
					"thin",
					"medium",
					"thick"
				],
				"default": [
					"0"
				],
				types: [
					"Length"
				]
			},
			"-webkit-text-stroke-color": {
				keywords: [
					"currentcolor"
				],
				"default": [
					"currentcolor"
				],
				types: [
					"Color"
				]
			}
		}
	},
	"-webkit-text-stroke-width": {
		map: "-webkit-text-stroke",
		shorthand: "-webkit-text-stroke"
	},
	"-webkit-text-stroke-color": {
		map: "-webkit-text-stroke",
		shorthand: "-webkit-text-stroke"
	},
	"border-image": {
		shorthand: "border-image",
		pattern: "border-image-source border-image-slice border-image-width border-image-outset border-image-repeat",
		keywords: [
			"none"
		],
		"default": [
			"none"
		],
		properties: {
			"border-image-source": {
				keywords: [
					"none"
				],
				"default": [
					"none"
				],
				types: [
					"UrlFunc",
					"ImageFunc"
				]
			},
			"border-image-slice": {
				multiple: true,
				box: [
					"fill"
				],
				keywords: [
					"fill"
				],
				"default": [
					"100%"
				],
				types: [
					"Number",
					"Perc"
				]
			},
			"border-image-width": {
				multiple: true,
				box: true,
				previous: "border-image-slice",
				prefix: {
					typ: "Literal",
					val: "/"
				},
				keywords: [
					"auto"
				],
				"default": [
					"1"
				],
				types: [
					"Length",
					"Perc",
					"Number"
				]
			},
			"border-image-outset": {
				multiple: true,
				box: true,
				previous: "border-image-width",
				prefix: {
					typ: "Literal",
					val: "/"
				},
				keywords: [
				],
				"default": [
					"0"
				],
				types: [
					"Length",
					"Number"
				]
			},
			"border-image-repeat": {
				multiple: true,
				keywords: [
					"stretch",
					"repeat",
					"round",
					"space"
				],
				"default": [
					"stretch"
				],
				types: [
				],
				mapping: {
					"stretch stretch": "stretch",
					"repeat repeat": "repeat",
					"round round": "round",
					"space space": "space"
				}
			}
		}
	},
	"border-image-source": {
		map: "border-image",
		shorthand: "border-image"
	},
	"border-image-slice": {
		map: "border-image",
		shorthand: "border-image"
	},
	"border-image-width": {
		map: "border-image",
		shorthand: "border-image"
	},
	"border-image-outset": {
		map: "border-image",
		shorthand: "border-image"
	},
	"border-image-repeat": {
		map: "border-image",
		shorthand: "border-image"
	},
	"mask-border": {
		shorthand: "mask-border",
		pattern: "mask-border-source mask-border-slice mask-border-width mask-border-outset mask-border-repeat mask-border-mode",
		keywords: [
			"none"
		],
		"default": [
			"none"
		],
		properties: {
			"mask-border-source": {
				keywords: [
					"none"
				],
				"default": [
					"none"
				],
				types: [
					"UrlFunc",
					"ImageFunc"
				]
			},
			"mask-border-slice": {
				multiple: true,
				box: [
					"fill"
				],
				keywords: [
					"fill"
				],
				"default": [
					"0"
				],
				types: [
					"Number",
					"Perc"
				]
			},
			"mask-border-width": {
				multiple: true,
				box: true,
				previous: "mask-border-slice",
				prefix: {
					typ: "Literal",
					val: "/"
				},
				keywords: [
					"auto"
				],
				"default": [
					"auto"
				],
				types: [
					"Length",
					"Perc",
					"Number"
				]
			},
			"mask-border-outset": {
				multiple: true,
				box: true,
				previous: "mask-border-width",
				prefix: {
					typ: "Literal",
					val: "/"
				},
				keywords: [
				],
				"default": [
					"0"
				],
				types: [
					"Length",
					"Number"
				]
			},
			"mask-border-repeat": {
				multiple: true,
				keywords: [
					"stretch",
					"repeat",
					"round",
					"space"
				],
				"default": [
					"stretch"
				],
				types: [
				],
				mapping: {
					"stretch stretch": "stretch",
					"repeat repeat": "repeat",
					"round round": "round",
					"space space": "space"
				}
			},
			"mask-border-mode": {
				keywords: [
					"luminance",
					"alpha"
				],
				"default": [
					"alpha"
				],
				types: [
				]
			}
		}
	},
	"mask-border-source": {
		map: "mask-border",
		shorthand: "mask-border"
	},
	"mask-border-slice": {
		map: "mask-border",
		shorthand: "mask-border"
	},
	"mask-border-width": {
		map: "mask-border",
		shorthand: "mask-border"
	},
	"mask-border-outset": {
		map: "mask-border",
		shorthand: "mask-border"
	},
	"mask-border-repeat": {
		map: "mask-border",
		shorthand: "mask-border"
	},
	"mask-border-mode": {
		map: "mask-border",
		shorthand: "mask-border"
	},
	"-webkit-mask-box-image": {
		shorthand: "-webkit-mask-box-image",
		pattern: "-webkit-mask-box-image-source -webkit-mask-box-image-slice -webkit-mask-box-image-repeat",
		keywords: [
			"none"
		],
		"default": [
			"none"
		],
		properties: {
			"-webkit-mask-box-image-source": {
				keywords: [
					"none"
				],
				"default": [
					"none"
				],
				types: [
					"UrlFunc",
					"ImageFunc"
				]
			},
			"-webkit-mask-box-image-slice": {
				multiple: true,
				box: [
					"fill"
				],
				requires: [
					"fill"
				],
				keywords: [
					"fill"
				],
				"default": [
					"0"
				],
				types: [
					"Number",
					"Perc"
				]
			},
			"-webkit-mask-box-image-repeat": {
				multiple: true,
				keywords: [
					"stretch",
					"repeat",
					"round",
					"space"
				],
				"default": [
					"stretch"
				],
				types: [
				],
				mapping: {
					"stretch stretch": "stretch",
					"repeat repeat": "repeat",
					"round round": "round",
					"space space": "space"
				}
			}
		}
	},
	"-webkit-mask-box-image-source": {
		map: "-webkit-mask-box-image",
		shorthand: "-webkit-mask-box-image"
	},
	"-webkit-mask-box-image-slice": {
		map: "-webkit-mask-box-image",
		shorthand: "-webkit-mask-box-image"
	},
	"-webkit-mask-box-image-repeat": {
		map: "-webkit-mask-box-image",
		shorthand: "-webkit-mask-box-image"
	},
	container: {
		shorthand: "container",
		pattern: "container-name container-type",
		keywords: [
		],
		"default": [
		],
		properties: {
			"container-name": {
				required: true,
				multiple: true,
				keywords: [
					"none"
				],
				"default": [
					"none"
				],
				types: [
					"Iden",
					"DashedIden"
				]
			},
			"container-type": {
				previous: "container-name",
				prefix: {
					typ: "Literal",
					val: "/"
				},
				keywords: [
					"size",
					"inline-size",
					"normal"
				],
				"default": [
					"normal"
				],
				types: [
				]
			}
		}
	},
	"container-name": {
		map: "container",
		shorthand: "container"
	},
	"container-type": {
		map: "container",
		shorthand: "container"
	},
	flex: {
		shorthand: "flex",
		pattern: "flex-grow flex-shrink flex-basis",
		keywords: [
			"auto",
			"none",
			"initial"
		],
		"default": [
			"1"
		],
		mapping: {
			initial: "0 auto",
			"0 0 auto": "none",
			"1 1 auto": "auto"
		},
		properties: {
			"flex-grow": {
				keywords: [
				],
				"default": [
					"1"
				],
				types: [
					"Number"
				]
			},
			"flex-shrink": {
				keywords: [
				],
				"default": [
					"1"
				],
				types: [
					"Number"
				]
			},
			"flex-basis": {
				keywords: [
					"max-content",
					"min-content",
					"fit-content",
					"fit-content",
					"content",
					"auto"
				],
				"default": [
					"0%"
				],
				types: [
					"Length",
					"Perc"
				],
				keepZeroUnit: [
					"Perc"
				]
			}
		}
	},
	"flex-grow": {
		map: "flex",
		shorthand: "flex"
	},
	"flex-shrink": {
		map: "flex",
		shorthand: "flex"
	},
	"flex-basis": {
		map: "flex",
		shorthand: "flex"
	},
	columns: {
		shorthand: "columns",
		pattern: "column-count column-width",
		keywords: [
			"auto"
		],
		"default": [
			"auto",
			"auto auto"
		],
		properties: {
			"column-count": {
				keywords: [
					"auto"
				],
				"default": [
					"auto"
				],
				types: [
					"Number"
				]
			},
			"column-width": {
				keywords: [
					"auto"
				],
				"default": [
					"auto"
				],
				types: [
					"Length"
				]
			}
		}
	},
	"column-count": {
		map: "columns",
		shorthand: "columns"
	},
	"column-width": {
		map: "columns",
		shorthand: "columns"
	},
	transition: {
		shorthand: "transition",
		multiple: true,
		separator: {
			typ: "Comma"
		},
		pattern: "transition-property transition-duration transition-timing-function transition-delay transition-behavior",
		keywords: [
			"none",
			"all"
		],
		"default": [
			"0s",
			"0ms",
			"all",
			"ease",
			"normal"
		],
		mapping: {
			"cubic-bezier(.25,.1,.25,1)": "ease",
			"cubic-bezier(0,0,1,1)": "linear",
			"cubic-bezier(.42,0,1,1)": "ease-in",
			"cubic-bezier(0,0,.58,1)": "ease-out",
			"cubic-bezier(.42,0,.58,1)": "ease-in-out"
		},
		properties: {
			"transition-property": {
				keywords: [
					"none",
					"all"
				],
				"default": [
					"all"
				],
				types: [
					"Iden"
				]
			},
			"transition-duration": {
				keywords: [
				],
				"default": [
					"0s",
					"0ms"
				],
				types: [
					"Time"
				]
			},
			"transition-timing-function": {
				keywords: [
					"ease",
					"ease-in",
					"ease-out",
					"ease-in-out",
					"linear",
					"step-start",
					"step-end"
				],
				"default": [
					"ease"
				],
				types: [
					"TimingFunction"
				],
				mapping: {
					"cubic-bezier(.25,.1,.25,1)": "ease",
					"cubic-bezier(0,0,1,1)": "linear",
					"cubic-bezier(.42,0,1,1)": "ease-in",
					"cubic-bezier(0,0,.58,1)": "ease-out",
					"cubic-bezier(.42,0,.58,1)": "ease-in-out"
				}
			},
			"transition-delay": {
				keywords: [
				],
				"default": [
					"0s"
				],
				types: [
					"Time"
				]
			},
			"transition-behavior": {
				keywords: [
					"normal",
					"allow-discrete"
				],
				"default": [
					"normal"
				],
				types: [
				]
			}
		}
	},
	"transition-property": {
		map: "transition",
		shorthand: "transition"
	},
	"transition-duration": {
		map: "transition",
		shorthand: "transition"
	},
	"transition-timing-function": {
		map: "transition",
		shorthand: "transition"
	},
	"transition-delay": {
		map: "transition",
		shorthand: "transition"
	},
	"transition-behavior": {
		map: "transition",
		shorthand: "transition"
	},
	animation: {
		shorthand: "animation",
		separator: {
			typ: "Comma"
		},
		pattern: "animation-duration animation-timing-function animation-delay animation-iteration-count animation-direction animation-fill-mode animation-play-state animation-name",
		coordinator: "animation-name",
		keywords: [
			"none"
		],
		"default": [
			"1",
			"0s",
			"0ms",
			"none",
			"ease",
			"normal",
			"running",
			"auto"
		],
		properties: {
			"animation-name": {
				keywords: [
					"none"
				],
				"default": [
					"none"
				],
				types: [
					"Iden",
					"String"
				]
			},
			"animation-duration": {
				keywords: [
					"auto"
				],
				"default": [
					"0s",
					"0ms",
					"auto"
				],
				types: [
					"Time"
				],
				mapping: {
					auto: "0s"
				}
			},
			"animation-timing-function": {
				keywords: [
					"ease",
					"ease-in",
					"ease-out",
					"ease-in-out",
					"linear",
					"step-start",
					"step-end"
				],
				"default": [
					"ease"
				],
				types: [
					"TimingFunction"
				],
				mapping: {
					"cubic-bezier(.25,.1,.25,1)": "ease",
					"cubic-bezier(0,0,1,1)": "linear",
					"cubic-bezier(.42,0,1,1)": "ease-in",
					"cubic-bezier(0,0,.58,1)": "ease-out",
					"cubic-bezier(.42,0,.58,1)": "ease-in-out"
				}
			},
			"animation-delay": {
				keywords: [
				],
				"default": [
					"0s",
					"0ms"
				],
				types: [
					"Time"
				]
			},
			"animation-iteration-count": {
				keywords: [
					"infinite"
				],
				"default": [
					"1"
				],
				types: [
					"Number"
				]
			},
			"animation-direction": {
				keywords: [
					"normal",
					"reverse",
					"alternate",
					"alternate-reverse"
				],
				"default": [
					"normal"
				],
				types: [
				]
			},
			"animation-fill-mode": {
				keywords: [
					"none",
					"forwards",
					"backwards",
					"both"
				],
				"default": [
					"none"
				],
				types: [
				]
			},
			"animation-play-state": {
				keywords: [
					"running",
					"paused"
				],
				"default": [
					"running"
				],
				types: [
				]
			}
		}
	},
	"animation-name": {
		map: "animation",
		shorthand: "animation"
	},
	"animation-duration": {
		map: "animation",
		shorthand: "animation"
	},
	"animation-timing-function": {
		map: "animation",
		shorthand: "animation"
	},
	"animation-delay": {
		map: "animation",
		shorthand: "animation"
	},
	"animation-iteration-count": {
		map: "animation",
		shorthand: "animation"
	},
	"animation-direction": {
		map: "animation",
		shorthand: "animation"
	},
	"animation-fill-mode": {
		map: "animation",
		shorthand: "animation"
	},
	"animation-play-state": {
		map: "animation",
		shorthand: "animation"
	},
	"animation-range": {
		shorthand: "animation-range",
		pattern: "animation-range-start animation-range-end",
		keywords: [
			"normal"
		],
		"default": [
			"normal"
		],
		separator: {
			typ: "Comma"
		},
		properties: {
			"animation-range-start": {
				modifiers: [
					"cover",
					"contain",
					"entry",
					"exit",
					"entry-crossing",
					"exit-crossing"
				],
				keywords: [
					"normal",
					"cover",
					"contain",
					"entry",
					"exit",
					"entry-crossing",
					"exit-crossing"
				],
				"default": [
					"normal"
				],
				types: [
					"Length",
					"Perc"
				],
				mapping: {
					"cover 0": "cover",
					"contain 0": "contain",
					"entry 0": "entry",
					"exit 0": "exit",
					"entry-crossing 0": "entry-crossing",
					"exit-crossing 0": "exit-crossing"
				}
			},
			"animation-range-end": {
				implied: "animation-range-start",
				impliedValue: "100%",
				modifiers: [
					"cover",
					"contain",
					"entry",
					"exit",
					"entry-crossing",
					"exit-crossing"
				],
				keywords: [
					"normal",
					"cover",
					"contain",
					"entry",
					"exit",
					"entry-crossing",
					"exit-crossing"
				],
				"default": [
					"normal"
				],
				types: [
					"Length",
					"Perc"
				],
				mapping: {
					"cover 100%": "cover",
					"contain 100%": "contain",
					"entry 100%": "entry",
					"exit 100%": "exit",
					"entry-crossing 100%": "entry-crossing",
					"exit-crossing 100%": "exit-crossing"
				}
			}
		}
	},
	"animation-range-start": {
		map: "animation-range",
		shorthand: "animation-range"
	},
	"animation-range-end": {
		map: "animation-range",
		shorthand: "animation-range"
	},
	"text-emphasis": {
		shorthand: "text-emphasis",
		pattern: "text-emphasis-color text-emphasis-style",
		"default": [
			"none",
			"currentcolor"
		],
		properties: {
			"text-emphasis-style": {
				keywords: [
					"none",
					"filled",
					"open",
					"dot",
					"circle",
					"double-circle",
					"triangle",
					"sesame"
				],
				"default": [
					"none"
				],
				types: [
					"String"
				]
			},
			"text-emphasis-color": {
				keywords: [
				],
				"default": [
					"currentcolor"
				],
				types: [
					"Color"
				]
			}
		}
	},
	"text-emphasis-style": {
		map: "text-emphasis",
		shorthand: "text-emphasis"
	},
	"text-emphasis-color": {
		map: "text-emphasis",
		shorthand: "text-emphasis"
	},
	border: {
		shorthand: "border",
		pattern: "border-color border-style border-width",
		keywords: [
			"none"
		],
		"default": [
			"none"
		],
		properties: {
			"border-color": {
				types: [
					"Color"
				],
				"default": [
					"currentcolor"
				],
				keywords: [
				]
			},
			"border-style": {
				types: [
				],
				"default": [
					"none"
				],
				keywords: [
					"none",
					"hidden",
					"dotted",
					"dashed",
					"solid",
					"double",
					"groove",
					"ridge",
					"inset",
					"outset"
				]
			},
			"border-width": {
				types: [
					"Length",
					"Perc"
				],
				"default": [
					"medium"
				],
				keywords: [
					"thin",
					"medium",
					"thick"
				]
			},
			"border-top-color": {
				map: "border",
				shorthand: "border-top",
				types: [
					"Color"
				],
				"default": [
					"currentcolor"
				],
				keywords: [
				]
			},
			"border-top-style": {
				map: "border",
				shorthand: "border-top",
				types: [
				],
				"default": [
					"none"
				],
				keywords: [
					"none",
					"hidden",
					"dotted",
					"dashed",
					"solid",
					"double",
					"groove",
					"ridge",
					"inset",
					"outset"
				]
			},
			"border-top-width": {
				map: "border",
				shorthand: "border-top",
				types: [
					"Length",
					"Perc"
				],
				"default": [
					"medium"
				],
				keywords: [
					"thin",
					"medium",
					"thick"
				]
			},
			"border-right-color": {
				map: "border",
				shorthand: "border-right",
				types: [
					"Color"
				],
				"default": [
					"currentcolor"
				],
				keywords: [
				]
			},
			"border-right-style": {
				map: "border",
				shorthand: "border-right",
				types: [
				],
				"default": [
					"none"
				],
				keywords: [
					"none",
					"hidden",
					"dotted",
					"dashed",
					"solid",
					"double",
					"groove",
					"ridge",
					"inset",
					"outset"
				]
			},
			"border-right-width": {
				map: "border",
				shorthand: "border-right",
				types: [
					"Length",
					"Perc"
				],
				"default": [
					"medium"
				],
				keywords: [
					"thin",
					"medium",
					"thick"
				]
			},
			"border-bottom-color": {
				map: "border",
				shorthand: "border-bottom",
				types: [
					"Color"
				],
				"default": [
					"currentcolor"
				],
				keywords: [
				]
			},
			"border-bottom-style": {
				map: "border",
				shorthand: "border-bottom",
				types: [
				],
				"default": [
					"none"
				],
				keywords: [
					"none",
					"hidden",
					"dotted",
					"dashed",
					"solid",
					"double",
					"groove",
					"ridge",
					"inset",
					"outset"
				]
			},
			"border-bottom-width": {
				map: "border",
				shorthand: "border-bottom",
				types: [
					"Length",
					"Perc"
				],
				"default": [
					"medium"
				],
				keywords: [
					"thin",
					"medium",
					"thick"
				]
			},
			"border-left-color": {
				map: "border",
				shorthand: "border-left",
				types: [
					"Color"
				],
				"default": [
					"currentcolor"
				],
				keywords: [
				]
			},
			"border-left-style": {
				map: "border",
				shorthand: "border-left",
				types: [
				],
				"default": [
					"none"
				],
				keywords: [
					"none",
					"hidden",
					"dotted",
					"dashed",
					"solid",
					"double",
					"groove",
					"ridge",
					"inset",
					"outset"
				]
			},
			"border-left-width": {
				map: "border",
				shorthand: "border-left",
				types: [
					"Length",
					"Perc"
				],
				"default": [
					"medium"
				],
				keywords: [
					"thin",
					"medium",
					"thick"
				]
			}
		}
	},
	"border-color": {
		map: "border",
		shorthand: "border"
	},
	"border-style": {
		map: "border",
		shorthand: "border"
	},
	"border-width": {
		map: "border",
		shorthand: "border"
	},
	"border-top-color": {
		map: "border",
		shorthand: "border"
	},
	"border-top-style": {
		map: "border",
		shorthand: "border"
	},
	"border-top-width": {
		map: "border",
		shorthand: "border"
	},
	"border-right-color": {
		map: "border",
		shorthand: "border"
	},
	"border-right-style": {
		map: "border",
		shorthand: "border"
	},
	"border-right-width": {
		map: "border",
		shorthand: "border"
	},
	"border-bottom-color": {
		map: "border",
		shorthand: "border"
	},
	"border-bottom-style": {
		map: "border",
		shorthand: "border"
	},
	"border-bottom-width": {
		map: "border",
		shorthand: "border"
	},
	"border-left-color": {
		map: "border",
		shorthand: "border"
	},
	"border-left-style": {
		map: "border",
		shorthand: "border"
	},
	"border-left-width": {
		map: "border",
		shorthand: "border"
	},
	"border-block": {
		shorthand: "border-block",
		pattern: "border-block-color border-block-style border-block-width",
		keywords: [
			"none"
		],
		"default": [
			"none"
		],
		properties: {
			"border-block-color": {
				types: [
					"Color"
				],
				"default": [
					"currentcolor"
				],
				keywords: [
				]
			},
			"border-block-style": {
				types: [
				],
				"default": [
					"none"
				],
				keywords: [
					"none",
					"hidden",
					"dotted",
					"dashed",
					"solid",
					"double",
					"groove",
					"ridge",
					"inset",
					"outset"
				]
			},
			"border-block-width": {
				types: [
					"Length",
					"Perc"
				],
				"default": [
					"medium"
				],
				keywords: [
					"thin",
					"medium",
					"thick"
				]
			},
			"border-block-start-color": {
				map: "border-block",
				shorthand: "border-block-start",
				types: [
					"Color"
				],
				"default": [
					"currentcolor"
				],
				keywords: [
				]
			},
			"border-block-start-style": {
				map: "border-block",
				shorthand: "border-block-start",
				types: [
				],
				"default": [
					"none"
				],
				keywords: [
					"none",
					"hidden",
					"dotted",
					"dashed",
					"solid",
					"double",
					"groove",
					"ridge",
					"inset",
					"outset"
				]
			},
			"border-block-start-width": {
				map: "border-block",
				shorthand: "border-block-start",
				types: [
					"Length",
					"Perc"
				],
				"default": [
					"medium"
				],
				keywords: [
					"thin",
					"medium",
					"thick"
				]
			},
			"border-block-end-color": {
				map: "border-block",
				shorthand: "border-block-end",
				types: [
					"Color"
				],
				"default": [
					"currentcolor"
				],
				keywords: [
				]
			},
			"border-block-end-style": {
				map: "border-block",
				shorthand: "border-block-end",
				types: [
				],
				"default": [
					"none"
				],
				keywords: [
					"none",
					"hidden",
					"dotted",
					"dashed",
					"solid",
					"double",
					"groove",
					"ridge",
					"inset",
					"outset"
				]
			},
			"border-block-end-width": {
				map: "border-block",
				shorthand: "border-block-end",
				types: [
					"Length",
					"Perc"
				],
				"default": [
					"medium"
				],
				keywords: [
					"thin",
					"medium",
					"thick"
				]
			}
		}
	},
	"border-block-color": {
		map: "border-block",
		shorthand: "border-block"
	},
	"border-block-style": {
		map: "border-block",
		shorthand: "border-block"
	},
	"border-block-width": {
		map: "border-block",
		shorthand: "border-block"
	},
	"border-block-start-color": {
		map: "border-block",
		shorthand: "border-block"
	},
	"border-block-start-style": {
		map: "border-block",
		shorthand: "border-block"
	},
	"border-block-start-width": {
		map: "border-block",
		shorthand: "border-block"
	},
	"border-block-end-color": {
		map: "border-block",
		shorthand: "border-block"
	},
	"border-block-end-style": {
		map: "border-block",
		shorthand: "border-block"
	},
	"border-block-end-width": {
		map: "border-block",
		shorthand: "border-block"
	},
	"border-inline": {
		shorthand: "border-inline",
		pattern: "border-inline-color border-inline-style border-inline-width",
		keywords: [
			"none"
		],
		"default": [
			"none"
		],
		properties: {
			"border-inline-color": {
				types: [
					"Color"
				],
				"default": [
					"currentcolor"
				],
				keywords: [
				]
			},
			"border-inline-style": {
				types: [
				],
				"default": [
					"none"
				],
				keywords: [
					"none",
					"hidden",
					"dotted",
					"dashed",
					"solid",
					"double",
					"groove",
					"ridge",
					"inset",
					"outset"
				]
			},
			"border-inline-width": {
				types: [
					"Length",
					"Perc"
				],
				"default": [
					"medium"
				],
				keywords: [
					"thin",
					"medium",
					"thick"
				]
			},
			"border-inline-start-color": {
				map: "border-inline",
				shorthand: "border-inline-start",
				types: [
					"Color"
				],
				"default": [
					"currentcolor"
				],
				keywords: [
				]
			},
			"border-inline-start-style": {
				map: "border-inline",
				shorthand: "border-inline-start",
				types: [
				],
				"default": [
					"none"
				],
				keywords: [
					"none",
					"hidden",
					"dotted",
					"dashed",
					"solid",
					"double",
					"groove",
					"ridge",
					"inset",
					"outset"
				]
			},
			"border-inline-start-width": {
				map: "border-inline",
				shorthand: "border-inline-start",
				types: [
					"Length",
					"Perc"
				],
				"default": [
					"medium"
				],
				keywords: [
					"thin",
					"medium",
					"thick"
				]
			},
			"border-inline-end-color": {
				map: "border-inline",
				shorthand: "border-inline-end",
				types: [
					"Color"
				],
				"default": [
					"currentcolor"
				],
				keywords: [
				]
			},
			"border-inline-end-style": {
				map: "border-inline",
				shorthand: "border-inline-end",
				types: [
				],
				"default": [
					"none"
				],
				keywords: [
					"none",
					"hidden",
					"dotted",
					"dashed",
					"solid",
					"double",
					"groove",
					"ridge",
					"inset",
					"outset"
				]
			},
			"border-inline-end-width": {
				map: "border-inline",
				shorthand: "border-inline-end",
				types: [
					"Length",
					"Perc"
				],
				"default": [
					"medium"
				],
				keywords: [
					"thin",
					"medium",
					"thick"
				]
			}
		}
	},
	"border-inline-color": {
		map: "border-inline",
		shorthand: "border-inline"
	},
	"border-inline-style": {
		map: "border-inline",
		shorthand: "border-inline"
	},
	"border-inline-width": {
		map: "border-inline",
		shorthand: "border-inline"
	},
	"border-inline-start-color": {
		map: "border-inline",
		shorthand: "border-inline"
	},
	"border-inline-start-style": {
		map: "border-inline",
		shorthand: "border-inline"
	},
	"border-inline-start-width": {
		map: "border-inline",
		shorthand: "border-inline"
	},
	"border-inline-end-color": {
		map: "border-inline",
		shorthand: "border-inline"
	},
	"border-inline-end-style": {
		map: "border-inline",
		shorthand: "border-inline"
	},
	"border-inline-end-width": {
		map: "border-inline",
		shorthand: "border-inline"
	},
	"-webkit-border-before": {
		shorthand: "-webkit-border-before",
		pattern: "-webkit-border-before-width -webkit-border-before-color -webkit-border-before-style",
		keywords: [
			"none"
		],
		"default": [
			"none"
		],
		properties: {
			"-webkit-border-before-width": {
				types: [
					"Length",
					"Perc"
				],
				"default": [
					"medium"
				],
				keywords: [
					"thin",
					"medium",
					"thick"
				]
			},
			"-webkit-border-before-color": {
				types: [
					"Color"
				],
				"default": [
					"currentcolor"
				],
				keywords: [
				]
			},
			"-webkit-border-before-style": {
				types: [
				],
				"default": [
					"none"
				],
				keywords: [
					"none",
					"hidden",
					"dotted",
					"dashed",
					"solid",
					"double",
					"groove",
					"ridge",
					"inset",
					"outset"
				]
			}
		}
	},
	"-webkit-border-before-width": {
		map: "-webkit-border-before",
		shorthand: "-webkit-border-before"
	},
	"-webkit-border-before-color": {
		map: "-webkit-border-before",
		shorthand: "-webkit-border-before"
	},
	"-webkit-border-before-style": {
		map: "-webkit-border-before",
		shorthand: "-webkit-border-before"
	},
	"list-style": {
		shorthand: "list-style",
		pattern: "list-style-type list-style-position list-style-image",
		keywords: [
			"none",
			"outside"
		],
		"default": [
			"disc",
			"outside"
		],
		properties: {
			"list-style-position": {
				types: [
				],
				"default": [
					"outside"
				],
				keywords: [
					"inside",
					"outside"
				]
			},
			"list-style-image": {
				"default": [
					"none"
				],
				keywords: [
					"none"
				],
				types: [
					"UrlFunc",
					"ImageFunc"
				]
			},
			"list-style-type": {
				types: [
					"String",
					"Iden",
					"Symbols"
				],
				"default": [
					"disc"
				],
				keywords: [
					"disc",
					"circle",
					"square",
					"decimal",
					"decimal-leading-zero",
					"lower-roman",
					"upper-roman",
					"lower-greek",
					"lower-latin",
					"upper-latin",
					"none"
				]
			}
		}
	},
	"list-style-position": {
		map: "list-style",
		shorthand: "list-style"
	},
	"list-style-image": {
		map: "list-style",
		shorthand: "list-style"
	},
	"list-style-type": {
		map: "list-style",
		shorthand: "list-style"
	},
	outline: {
		shorthand: "outline",
		pattern: "outline-color outline-style outline-width",
		keywords: [
			"none"
		],
		"default": [
			"none",
			"currentcolor"
		],
		properties: {
			"outline-color": {
				types: [
					"Color"
				],
				"default": [
					"currentcolor"
				],
				keywords: [
					"currentcolor"
				]
			},
			"outline-style": {
				types: [
				],
				"default": [
					"none"
				],
				keywords: [
					"auto",
					"none",
					"dotted",
					"dashed",
					"solid",
					"double",
					"groove",
					"ridge",
					"inset",
					"outset"
				]
			},
			"outline-width": {
				types: [
					"Length",
					"Perc"
				],
				"default": [
					"medium"
				],
				keywords: [
					"thin",
					"medium",
					"thick"
				]
			}
		}
	},
	"outline-color": {
		map: "outline",
		shorthand: "outline"
	},
	"outline-style": {
		map: "outline",
		shorthand: "outline"
	},
	"outline-width": {
		map: "outline",
		shorthand: "outline"
	},
	"column-rule": {
		shorthand: "column-rule",
		pattern: "column-rule-color column-rule-style column-rule-width",
		keywords: [
			"none"
		],
		"default": [
			"none",
			"medium",
			"currentcolor"
		],
		properties: {
			"column-rule-color": {
				types: [
					"Color"
				],
				"default": [
					"currentcolor"
				],
				keywords: [
					"currentcolor"
				]
			},
			"column-rule-style": {
				types: [
				],
				"default": [
					"none"
				],
				keywords: [
					"none",
					"ridge",
					"inset",
					"solid",
					"dotted",
					"dashed",
					"double",
					"groove",
					"hidden",
					"outset"
				]
			},
			"column-rule-width": {
				types: [
					"Length",
					"Perc"
				],
				"default": [
					"medium"
				],
				keywords: [
					"thin",
					"thick",
					"medium"
				]
			}
		}
	},
	"column-rule-color": {
		map: "column-rule",
		shorthand: "column-rule"
	},
	"column-rule-style": {
		map: "column-rule",
		shorthand: "column-rule"
	},
	"column-rule-width": {
		map: "column-rule",
		shorthand: "column-rule"
	},
	"text-decoration": {
		shorthand: "text-decoration",
		pattern: "text-decoration-line text-decoration-style text-decoration-color text-decoration-thickness",
		keywords: [
			"none"
		],
		"default": [
			"none",
			"auto",
			"solid",
			"currentcolor"
		],
		properties: {
			"text-decoration-line": {
				multiple: true,
				types: [
				],
				"default": [
					"none"
				],
				keywords: [
					"none",
					"blink",
					"overline",
					"underline",
					"line-through",
					"grammar-error",
					"spelling-error"
				]
			},
			"text-decoration-style": {
				types: [
				],
				"default": [
					"solid"
				],
				keywords: [
					"wavy",
					"solid",
					"double",
					"dotted",
					"dashed"
				]
			},
			"text-decoration-color": {
				types: [
					"Color"
				],
				"default": [
					"currentcolor"
				],
				keywords: [
					"currentcolor"
				]
			},
			"text-decoration-thickness": {
				types: [
					"Length",
					"Perc"
				],
				"default": [
					"auto"
				],
				keywords: [
					"auto",
					"from-font"
				]
			}
		}
	},
	"text-decoration-line": {
		map: "text-decoration",
		shorthand: "text-decoration"
	},
	"text-decoration-style": {
		map: "text-decoration",
		shorthand: "text-decoration"
	},
	"text-decoration-color": {
		map: "text-decoration",
		shorthand: "text-decoration"
	},
	"text-decoration-thickness": {
		map: "text-decoration",
		shorthand: "text-decoration"
	},
	font: {
		shorthand: "font",
		pattern: "font-style font-variant-caps font-weight font-width font-size line-height font-family font-variant-ligatures font-variant-alternates font-variant-numeric font-variant-east-asian font-variant-position font-variant-emoji",
		keywords: [
			"caption",
			"icon",
			"menu",
			"message-box",
			"small-caption",
			"status-bar",
			"-moz-window",
			"-moz-document",
			"-moz-desktop",
			"-moz-info",
			"-moz-dialog",
			"-moz-button",
			"-moz-pull-down-menu",
			"-moz-list",
			"-moz-field"
		],
		"default": [
		],
		properties: {
			"font-style": {
				before: "font-size",
				multiple: true,
				types: [
					"Angle"
				],
				"default": [
					"normal"
				],
				keywords: [
					"normal",
					"italic",
					"oblique",
					"left",
					"right"
				]
			},
			"font-variant-caps": {
				before: "font-size",
				types: [
				],
				"default": [
					"normal"
				],
				keywords: [
					"normal",
					"small-caps"
				]
			},
			"font-weight": {
				before: "font-size",
				types: [
					"Number"
				],
				"default": [
					"400",
					"normal"
				],
				keywords: [
					"normal",
					"bold",
					"lighter",
					"bolder"
				],
				constraints: {
					value: {
						min: "1",
						max: "1000"
					}
				},
				mapping: {
					thin: "100",
					hairline: "100",
					"extra light": "200",
					"ultra light": "200",
					light: "300",
					normal: "400",
					regular: "400",
					medium: "500",
					"semi bold": "600",
					"demi bold": "600",
					bold: "700",
					"extra bold": "800",
					"ultra bold": "800",
					black: "900",
					heavy: "900",
					"extra black": "950",
					"ultra black": "950"
				}
			},
			"font-width": {
				before: "font-size",
				types: [
				],
				"default": [
					"normal"
				],
				keywords: [
					"ultra-condensed",
					"extra-condensed",
					"condensed",
					"semi-condensed",
					"normal",
					"semi-expanded",
					"expanded",
					"extra-expanded",
					"ultra-expanded"
				],
				mapping: {
					"50%": "ultra-condensed",
					"62.5%": "extra-condensed",
					"75%": "condensed",
					"87.5%": "semi-condensed",
					"100%": "normal",
					"112.5%": "semi-expanded",
					"125%": "expanded",
					"150%": "extra-expanded",
					"200%": "ultra-expanded"
				}
			},
			"font-size": {
				types: [
					"Length",
					"Perc"
				],
				"default": [
				],
				keywords: [
					"xx-small",
					"x-small",
					"small",
					"medium",
					"large",
					"x-large",
					"xx-large",
					"xxx-large",
					"larger",
					"smaller"
				],
				required: true
			},
			"line-height": {
				types: [
					"Length",
					"Perc",
					"Number"
				],
				"default": [
					"normal"
				],
				keywords: [
					"normal"
				],
				previous: "font-size",
				prefix: {
					typ: "Literal",
					val: "/"
				}
			},
			"font-family": {
				types: [
					"String",
					"Iden"
				],
				"default": [
				],
				keywords: [
					"serif",
					"sans-serif",
					"monospace",
					"cursive",
					"fantasy",
					"system-ui",
					"ui-serif",
					"ui-sans-serif",
					"ui-monospace",
					"ui-rounded",
					"math",
					"emoji",
					"fangsong"
				],
				required: true,
				multiple: true,
				separator: {
					typ: "Comma"
				}
			},
			"font-variant-ligatures": {
				reset: true,
				types: [
				],
				"default": [
					"normal"
				],
				keywords: [
					"normal"
				]
			},
			"font-variant-alternates": {
				reset: true,
				types: [
				],
				"default": [
					"normal"
				],
				keywords: [
					"normal"
				]
			},
			"font-variant-numeric": {
				reset: true,
				types: [
				],
				"default": [
					"normal"
				],
				keywords: [
					"normal"
				]
			},
			"font-variant-east-asian": {
				reset: true,
				types: [
				],
				"default": [
					"normal"
				],
				keywords: [
					"normal"
				]
			},
			"font-variant-position": {
				reset: true,
				types: [
				],
				"default": [
					"normal"
				],
				keywords: [
					"normal"
				]
			},
			"font-variant-emoji": {
				reset: true,
				types: [
				],
				"default": [
					"normal"
				],
				keywords: [
					"normal"
				]
			}
		}
	},
	"font-style": {
		map: "font",
		shorthand: "font"
	},
	"font-variant-caps": {
		map: "font",
		shorthand: "font-variant"
	},
	"font-weight": {
		map: "font",
		shorthand: "font"
	},
	"font-width": {
		map: "font",
		shorthand: "font"
	},
	"font-size": {
		map: "font",
		shorthand: "font"
	},
	"line-height": {
		map: "font",
		shorthand: "font"
	},
	"font-family": {
		map: "font",
		shorthand: "font"
	},
	"font-variant-ligatures": {
		map: "font",
		shorthand: "font-variant"
	},
	"font-variant-alternates": {
		map: "font",
		shorthand: "font-variant"
	},
	"font-variant-numeric": {
		map: "font",
		shorthand: "font-variant"
	},
	"font-variant-east-asian": {
		map: "font",
		shorthand: "font-variant"
	},
	"font-variant-position": {
		map: "font",
		shorthand: "font-variant"
	},
	"font-variant-emoji": {
		map: "font",
		shorthand: "font-variant"
	},
	"font-variant": {
		shorthand: "font-variant",
		map: "font",
		pattern: "font-variant-ligatures font-variant-caps font-variant-alternates font-variant-numeric font-variant-east-asian font-variant-position font-variant-emoji",
		keywords: [
			"normal",
			"none"
		],
		"default": [
			"normal"
		],
		properties: {
			"font-variant-ligatures": {
				multiple: true,
				exclusive: [
					"normal",
					"none"
				],
				keywords: [
					"normal",
					"none",
					"common-ligatures",
					"no-common-ligatures",
					"discretionary-ligatures",
					"no-discretionary-ligatures",
					"historical-ligatures",
					"no-historical-ligatures",
					"contextual",
					"no-contextual"
				],
				"default": [
					"normal"
				],
				types: [
				]
			},
			"font-variant-caps": {
				exclusive: [
					"normal"
				],
				keywords: [
					"normal",
					"small-caps",
					"all-small-caps",
					"petite-caps",
					"all-petite-caps",
					"unicase",
					"titling-caps"
				],
				"default": [
					"normal"
				],
				types: [
				]
			},
			"font-variant-alternates": {
				multiple: true,
				exclusive: [
					"normal"
				],
				keywords: [
					"normal",
					"historical-forms"
				],
				"default": [
					"normal"
				],
				types: [
					"FunctionTokenType"
				]
			},
			"font-variant-numeric": {
				multiple: true,
				exclusive: [
					"normal"
				],
				keywords: [
					"normal",
					"lining-nums",
					"oldstyle-nums",
					"proportional-nums",
					"tabular-nums",
					"diagonal-fractions",
					"stacked-fractions",
					"ordinal",
					"slashed-zero"
				],
				"default": [
					"normal"
				],
				types: [
				]
			},
			"font-variant-east-asian": {
				multiple: true,
				exclusive: [
					"normal"
				],
				keywords: [
					"normal",
					"jis78",
					"jis83",
					"jis90",
					"jis04",
					"simplified",
					"traditional",
					"full-width",
					"proportional-width",
					"ruby"
				],
				"default": [
					"normal"
				],
				types: [
				]
			},
			"font-variant-position": {
				exclusive: [
					"normal"
				],
				keywords: [
					"normal",
					"sub",
					"super"
				],
				"default": [
					"normal"
				],
				types: [
				]
			},
			"font-variant-emoji": {
				exclusive: [
					"normal"
				],
				keywords: [
					"normal",
					"text",
					"emoji",
					"unicode"
				],
				"default": [
					"normal"
				],
				types: [
				]
			}
		}
	},
	"font-synthesis": {
		shorthand: "font-synthesis",
		pattern: "font-synthesis-weight font-synthesis-style font-synthesis-small-caps font-synthesis-position",
		keywords: [
			"none"
		],
		"default": [
			"none"
		],
		properties: {
			"font-synthesis-weight": {
				flag: "weight",
				keywords: [
					"auto",
					"none"
				],
				"default": [
					"none"
				],
				types: [
				]
			},
			"font-synthesis-style": {
				flag: "style",
				keywords: [
					"auto",
					"none",
					"oblique-only"
				],
				"default": [
					"none"
				],
				types: [
				]
			},
			"font-synthesis-small-caps": {
				flag: "small-caps",
				keywords: [
					"auto",
					"none"
				],
				"default": [
					"none"
				],
				types: [
				]
			},
			"font-synthesis-position": {
				flag: "position",
				requires: [
					"none"
				],
				keywords: [
					"auto",
					"none"
				],
				"default": [
					"none"
				],
				types: [
				]
			}
		}
	},
	"font-synthesis-weight": {
		map: "font-synthesis",
		shorthand: "font-synthesis"
	},
	"font-synthesis-style": {
		map: "font-synthesis",
		shorthand: "font-synthesis"
	},
	"font-synthesis-small-caps": {
		map: "font-synthesis",
		shorthand: "font-synthesis"
	},
	"font-synthesis-position": {
		map: "font-synthesis",
		shorthand: "font-synthesis"
	},
	offset: {
		shorthand: "offset",
		pattern: "offset-position offset-path offset-distance offset-rotate offset-anchor",
		keywords: [
			"normal",
			"auto",
			"none"
		],
		"default": [
			"normal"
		],
		properties: {
			"offset-position": {
				before: "offset-path",
				multiple: true,
				keywords: [
					"normal",
					"auto",
					"left",
					"center",
					"right",
					"top",
					"bottom"
				],
				"default": [
					"normal"
				],
				types: [
					"Length",
					"Perc"
				]
			},
			"offset-path": {
				multiple: true,
				keywords: [
					"none",
					"content-box",
					"padding-box",
					"border-box",
					"fill-box",
					"stroke-box",
					"view-box"
				],
				"default": [
					"none"
				],
				types: [
					"UrlFunc",
					"FunctionTokenType"
				]
			},
			"offset-distance": {
				after: "offset-path",
				keywords: [
				],
				"default": [
					"0"
				],
				types: [
					"Length",
					"Perc"
				]
			},
			"offset-rotate": {
				after: "offset-path",
				multiple: true,
				keywords: [
					"auto",
					"reverse"
				],
				"default": [
					"auto"
				],
				types: [
					"Angle"
				],
				mapping: {
					"auto 0deg": "auto",
					"0deg auto": "auto",
					"reverse 0deg": "reverse",
					"0deg reverse": "reverse"
				}
			},
			"offset-anchor": {
				previous: "offset-position",
				prefix: {
					typ: "Literal",
					val: "/"
				},
				multiple: true,
				keywords: [
					"auto",
					"left",
					"center",
					"right",
					"top",
					"bottom"
				],
				"default": [
					"auto"
				],
				types: [
					"Length",
					"Perc"
				]
			}
		}
	},
	"offset-position": {
		map: "offset",
		shorthand: "offset"
	},
	"offset-path": {
		map: "offset",
		shorthand: "offset"
	},
	"offset-distance": {
		map: "offset",
		shorthand: "offset"
	},
	"offset-rotate": {
		map: "offset",
		shorthand: "offset"
	},
	"offset-anchor": {
		map: "offset",
		shorthand: "offset"
	},
	"text-wrap": {
		shorthand: "text-wrap",
		pattern: "text-wrap-mode text-wrap-style",
		keywords: [
		],
		"default": [
			"wrap"
		],
		properties: {
			"text-wrap-mode": {
				keywords: [
					"wrap",
					"nowrap"
				],
				"default": [
					"wrap"
				],
				types: [
				]
			},
			"text-wrap-style": {
				keywords: [
					"auto",
					"stable",
					"pretty",
					"balance",
					"avoid-short-last-line"
				],
				"default": [
					"auto"
				],
				types: [
				]
			}
		}
	},
	"text-wrap-mode": {
		map: "text-wrap",
		shorthand: "text-wrap"
	},
	"text-wrap-style": {
		map: "text-wrap",
		shorthand: "text-wrap"
	},
	"text-box": {
		shorthand: "text-box",
		pattern: "text-box-trim text-box-edge",
		keywords: [
			"normal"
		],
		"default": [
			"trim-both"
		],
		properties: {
			"text-box-trim": {
				keywords: [
					"none",
					"normal",
					"trim-end",
					"trim-both",
					"trim-start"
				],
				"default": [
					"trim-both"
				],
				mapping: {
					normal: "none"
				},
				types: [
				]
			},
			"text-box-edge": {
				multiple: true,
				keywords: [
					"ex",
					"cap",
					"auto",
					"text",
					"alphabetic",
					"ideographic",
					"ideographic-ink"
				],
				"default": [
					"auto"
				],
				types: [
				],
				mapping: {
					"text text": "text",
					"ideographic ideographic": "ideographic",
					"ideographic-ink ideographic-ink": "ideographic-ink"
				}
			}
		}
	},
	"text-box-trim": {
		map: "text-box",
		shorthand: "text-box"
	},
	"text-box-edge": {
		map: "text-box",
		shorthand: "text-box"
	},
	"position-try": {
		shorthand: "position-try",
		pattern: "position-try-order position-try-fallbacks",
		keywords: [
			"none"
		],
		"default": [
			"none"
		],
		properties: {
			"position-try-order": {
				keywords: [
					"normal",
					"most-width",
					"most-height",
					"most-block-size",
					"most-inline-size"
				],
				"default": [
					"normal"
				],
				types: [
				]
			},
			"position-try-fallbacks": {
				multiple: true,
				keywords: [
					"top",
					"end",
					"none",
					"left",
					"right",
					"x-end",
					"y-end",
					"start",
					"flip-x",
					"flip-y",
					"center",
					"bottom",
					"x-start",
					"y-start",
					"span-all",
					"span-top",
					"span-end",
					"self-end",
					"span-left",
					"block-end",
					"flip-block",
					"flip-start",
					"span-right",
					"span-x-end",
					"self-x-end",
					"span-y-end",
					"self-y-end",
					"inline-end",
					"span-start",
					"self-start",
					"flip-inline",
					"span-bottom",
					"block-start",
					"span-x-start",
					"self-x-start",
					"span-y-start",
					"self-y-start",
					"inline-start",
					"span-self-end",
					"span-block-end",
					"self-block-end",
					"span-self-x-end",
					"span-self-y-end",
					"span-inline-end",
					"self-inline-end",
					"span-self-start",
					"span-block-start",
					"self-block-start",
					"span-self-x-start",
					"span-self-y-start",
					"span-inline-start",
					"self-inline-start",
					"span-self-block-end",
					"span-self-inline-end",
					"span-self-block-start",
					"span-self-inline-start"
				],
				"default": [
					"none"
				],
				required: true,
				types: [
					"DashedIden"
				],
				separator: {
					typ: "Comma"
				}
			}
		}
	},
	"position-try-order": {
		map: "position-try",
		shorthand: "position-try"
	},
	"position-try-fallbacks": {
		map: "position-try",
		shorthand: "position-try"
	},
	background: {
		shorthand: "background",
		pattern: "background-image background-attachment background-origin background-clip background-color background-repeat background-position background-size",
		keywords: [
			"none"
		],
		"default": [
			"0 0",
			"none"
		],
		multiple: true,
		set: {
			"background-origin": [
				"background-clip"
			]
		},
		separator: {
			typ: "Comma"
		},
		properties: {
			"background-repeat": {
				types: [
				],
				"default": [
					"repeat"
				],
				multiple: true,
				keywords: [
					"repeat-x",
					"repeat-y",
					"repeat-block",
					"repeat-inline",
					"repeat",
					"space",
					"round",
					"no-repeat"
				],
				mapping: {
					"repeat no-repeat": "repeat-x",
					"no-repeat repeat": "repeat-y",
					"repeat repeat": "repeat",
					"space space": "space",
					"round round": "round",
					"no-repeat no-repeat": "no-repeat"
				}
			},
			"background-color": {
				final: true,
				types: [
					"Color"
				],
				"default": [
					"#0000",
					"transparent"
				],
				keywords: [
				]
			},
			"background-image": {
				types: [
					"UrlFunc",
					"ImageFunc"
				],
				"default": [
					"none"
				],
				keywords: [
					"none"
				]
			},
			"background-attachment": {
				types: [
				],
				"default": [
					"scroll"
				],
				multiple: true,
				keywords: [
					"scroll",
					"fixed",
					"local"
				]
			},
			"background-origin": {
				types: [
				],
				"default": [
					"padding-box"
				],
				keywords: [
					"border-box",
					"padding-box",
					"content-box"
				]
			},
			"background-clip": {
				types: [
				],
				"default": [
					"border-box"
				],
				keywords: [
					"border-box",
					"padding-box",
					"content-box",
					"text",
					"border-area"
				]
			},
			"background-position": {
				multiple: true,
				types: [
					"Perc",
					"Length"
				],
				"default": [
					"0 0",
					"top left",
					"left top"
				],
				keywords: [
					"top",
					"left",
					"center",
					"bottom",
					"right"
				],
				mapping: {
					left: "0",
					right: "100%",
					center: "50%",
					top: "50% 0",
					bottom: "50% 100%",
					"0%": "0",
					"left top": "0 0",
					"top left": "0 0",
					"right top": "100% 0",
					"top right": "100% 0",
					"left bottom": "0 100%",
					"bottom left": "0 100%",
					"right bottom": "100% 100%",
					"bottom right": "100% 100%",
					"center top": "50% 0",
					"top center": "50% 0",
					"center bottom": "50% 100%",
					"bottom center": "50% 100%",
					"left center": "0",
					"center left": "0",
					"right center": "100%",
					"center right": "100%",
					"center center": "50%",
					"50% 50%": "50%",
					"0 50%": "0",
					"100% 50%": "100%"
				},
				constraints: {
					mapping: {
						max: 2
					}
				}
			},
			"background-size": {
				multiple: true,
				previous: "background-position",
				prefix: {
					typ: "Literal",
					val: "/"
				},
				types: [
					"Perc",
					"Length"
				],
				"default": [
					"auto",
					"auto auto"
				],
				keywords: [
					"auto",
					"cover",
					"contain"
				],
				mapping: {
					"auto auto": "auto"
				}
			}
		}
	},
	"background-repeat": {
		map: "background",
		shorthand: "background"
	},
	"background-color": {
		map: "background",
		shorthand: "background"
	},
	"background-image": {
		map: "background",
		shorthand: "background"
	},
	"background-attachment": {
		map: "background",
		shorthand: "background"
	},
	"background-origin": {
		map: "background",
		shorthand: "background"
	},
	"background-clip": {
		map: "background",
		shorthand: "background"
	},
	"background-position": {
		map: "background",
		shorthand: "background"
	},
	"background-size": {
		map: "background",
		shorthand: "background"
	},
	mask: {
		shorthand: "mask",
		pattern: "mask-image mask-mode mask-composite mask-origin mask-clip mask-repeat mask-position mask-size",
		keywords: [
			"none"
		],
		"default": [
			"0 0",
			"none",
			"auto",
			"repeat",
			"border-box",
			"add",
			"match-source"
		],
		multiple: true,
		set: {
			"mask-origin": [
				"mask-clip"
			]
		},
		separator: {
			typ: "Comma"
		},
		properties: {
			"mask-image": {
				types: [
					"UrlFunc",
					"ImageFunc"
				],
				"default": [
					"none"
				],
				keywords: [
					"none"
				]
			},
			"mask-position": {
				multiple: true,
				types: [
					"Perc",
					"Length"
				],
				"default": [
					"0 0",
					"top left",
					"left top"
				],
				keywords: [
					"top",
					"left",
					"center",
					"bottom",
					"right"
				],
				mapping: {
					left: "0",
					right: "100%",
					center: "50%",
					top: "50% 0",
					bottom: "50% 100%",
					"0%": "0",
					"left top": "0 0",
					"top left": "0 0",
					"right top": "100% 0",
					"top right": "100% 0",
					"left bottom": "0 100%",
					"bottom left": "0 100%",
					"right bottom": "100% 100%",
					"bottom right": "100% 100%",
					"center top": "50% 0",
					"top center": "50% 0",
					"center bottom": "50% 100%",
					"bottom center": "50% 100%",
					"left center": "0",
					"center left": "0",
					"right center": "100%",
					"center right": "100%",
					"center center": "50%",
					"50% 50%": "50%",
					"0 50%": "0",
					"100% 50%": "100%"
				},
				constraints: {
					mapping: {
						max: 2
					}
				}
			},
			"mask-size": {
				multiple: true,
				previous: "mask-position",
				prefix: {
					typ: "Literal",
					val: "/"
				},
				types: [
					"Perc",
					"Length"
				],
				"default": [
					"auto",
					"auto auto"
				],
				keywords: [
					"auto",
					"cover",
					"contain"
				],
				mapping: {
					"auto auto": "auto"
				}
			},
			"mask-repeat": {
				types: [
				],
				"default": [
					"repeat"
				],
				multiple: true,
				keywords: [
					"repeat-x",
					"repeat-y",
					"repeat-block",
					"repeat-inline",
					"repeat",
					"space",
					"round",
					"no-repeat"
				],
				mapping: {
					"repeat no-repeat": "repeat-x",
					"no-repeat repeat": "repeat-y",
					"repeat repeat": "repeat",
					"space space": "space",
					"round round": "round",
					"no-repeat no-repeat": "no-repeat"
				}
			},
			"mask-origin": {
				types: [
				],
				"default": [
					"border-box"
				],
				keywords: [
					"content-box",
					"padding-box",
					"border-box",
					"margin-box",
					"half-border-box",
					"fill-box",
					"stroke-box",
					"view-box"
				]
			},
			"mask-clip": {
				types: [
				],
				"default": [
					"border-box"
				],
				keywords: [
					"content-box",
					"padding-box",
					"border-box",
					"margin-box",
					"half-border-box",
					"fill-box",
					"stroke-box",
					"view-box",
					"no-clip"
				]
			},
			"mask-composite": {
				types: [
				],
				"default": [
					"add"
				],
				keywords: [
					"add",
					"subtract",
					"intersect",
					"exclude"
				]
			},
			"mask-mode": {
				types: [
				],
				"default": [
					"match-source"
				],
				keywords: [
					"alpha",
					"luminance",
					"match-source"
				]
			}
		}
	},
	"mask-image": {
		map: "mask",
		shorthand: "mask"
	},
	"mask-position": {
		map: "mask",
		shorthand: "mask"
	},
	"mask-size": {
		map: "mask",
		shorthand: "mask"
	},
	"mask-repeat": {
		map: "mask",
		shorthand: "mask"
	},
	"mask-origin": {
		map: "mask",
		shorthand: "mask"
	},
	"mask-clip": {
		map: "mask",
		shorthand: "mask"
	},
	"mask-composite": {
		map: "mask",
		shorthand: "mask"
	},
	"mask-mode": {
		map: "mask",
		shorthand: "mask"
	},
	"grid-area": {
		shorthand: "grid-area",
		pattern: "grid-row-start grid-column-start grid-row-end grid-column-end",
		spans: [
			[
				"grid-row-start",
				"grid-row-end"
			],
			[
				"grid-column-start",
				"grid-column-end"
			]
		],
		keywords: [
			"auto"
		],
		"default": [
			"auto"
		],
		multiple: false,
		separator: {
			typ: "Literal",
			val: "/"
		},
		mapping: {
			"auto/auto": "auto",
			"auto/auto/auto": "auto",
			"auto/auto/auto/auto": "auto"
		},
		properties: {
			"grid-row-start": {
				map: "grid-area",
				shorthand: "grid-row",
				multiple: true,
				types: [
					"Iden",
					"Number"
				],
				"default": [
					"auto"
				],
				keywords: [
					"auto"
				]
			},
			"grid-column-start": {
				map: "grid-area",
				shorthand: "grid-column",
				implied: "grid-row-start",
				multiple: true,
				types: [
					"Iden",
					"Number"
				],
				prefix: {
					typ: "Literal",
					val: "/"
				},
				"default": [
					"auto"
				],
				keywords: [
					"auto"
				]
			},
			"grid-row-end": {
				map: "grid-area",
				shorthand: "grid-row",
				implied: "grid-row-start",
				multiple: true,
				types: [
					"Iden",
					"Number"
				],
				prefix: {
					typ: "Literal",
					val: "/"
				},
				"default": [
					"auto"
				],
				keywords: [
					"auto"
				]
			},
			"grid-column-end": {
				map: "grid-area",
				shorthand: "grid-column",
				implied: "grid-column-start",
				multiple: true,
				types: [
					"Iden",
					"Number"
				],
				prefix: {
					typ: "Literal",
					val: "/"
				},
				"default": [
					"auto"
				],
				keywords: [
					"auto"
				]
			}
		}
	},
	"grid-row-start": {
		map: "grid-area",
		shorthand: "grid-row"
	},
	"grid-column-start": {
		map: "grid-area",
		shorthand: "grid-column"
	},
	"grid-row-end": {
		map: "grid-area",
		shorthand: "grid-row"
	},
	"grid-column-end": {
		map: "grid-area",
		shorthand: "grid-column"
	},
	"grid-row": {
		shorthand: "grid-row",
		map: "grid-area",
		pattern: "grid-row-start grid-row-end",
		spans: [
			[
				"grid-row-start",
				"grid-row-end"
			]
		],
		types: [
			"Iden",
			"Number"
		],
		keywords: [
			"auto"
		],
		"default": [
			"auto"
		],
		multiple: false,
		mapping: {
			"auto auto": "auto",
			"auto / auto": "auto"
		},
		properties: {
			"grid-row-start": {
				map: "grid-area",
				types: [
					"Iden",
					"Number"
				],
				"default": [
					"auto"
				],
				multiple: true,
				keywords: [
					"auto"
				]
			},
			"grid-row-end": {
				map: "grid-area",
				implied: "grid-row-start",
				types: [
					"Iden",
					"Number"
				],
				"default": [
					"auto"
				],
				prefix: {
					typ: "Literal",
					val: "/"
				},
				multiple: true,
				keywords: [
					"auto"
				]
			}
		}
	},
	"grid-column": {
		shorthand: "grid-column",
		map: "grid-area",
		pattern: "grid-column-start grid-column-end",
		spans: [
			[
				"grid-column-start",
				"grid-column-end"
			]
		],
		types: [
			"Iden",
			"Number"
		],
		keywords: [
			"auto"
		],
		"default": [
			"auto"
		],
		multiple: false,
		mapping: {
			"auto / auto": "auto"
		},
		properties: {
			"grid-column-start": {
				map: "grid-area",
				types: [
					"Iden",
					"Number"
				],
				"default": [
					"auto"
				],
				multiple: true,
				keywords: [
					"auto"
				]
			},
			"grid-column-end": {
				map: "grid-area",
				implied: "grid-column-start",
				types: [
					"Iden",
					"Number"
				],
				"default": [
					"auto"
				],
				multiple: true,
				prefix: {
					typ: "Literal",
					val: "/"
				},
				keywords: [
					"auto"
				]
			}
		}
	},
	grid: {
		shorthand: "grid",
		pattern: "grid-template-areas grid-template-rows grid-template-columns grid-auto-rows grid-auto-columns grid-auto-flow",
		keywords: [
			"none"
		],
		"default": [
			"none"
		],
		multiple: false,
		mapping: {
			"none / none": "none"
		},
		properties: {
			"grid-template-areas": {
				map: "grid",
				shorthand: "grid-template",
				types: [
					"String"
				],
				"default": [
					"none"
				],
				multiple: true,
				keepDefault: true,
				keywords: [
					"none"
				]
			},
			"grid-template-rows": {
				map: "grid",
				shorthand: "grid-template",
				types: [
					"Perc",
					"Length",
					"Flex",
					"LineNames"
				],
				"default": [
					"none"
				],
				keepDefault: true,
				multiple: true,
				keywords: [
					"none",
					"auto",
					"subgrid",
					"masonry",
					"auto-fit",
					"auto-fill",
					"min-content",
					"max-content"
				],
				interleave: {
					"with": "grid-template-areas",
					exclude: [
						"repeat"
					]
				}
			},
			"grid-template-columns": {
				map: "grid",
				shorthand: "grid-template",
				types: [
					"Length",
					"Flex",
					"Perc",
					"Iden",
					"LineNames"
				],
				"default": [
					"none"
				],
				keepDefault: true,
				previous: "grid-template-rows",
				prefix: {
					typ: "Literal",
					val: "/"
				},
				multiple: true,
				keywords: [
					"none",
					"auto",
					"subgrid"
				]
			},
			"grid-auto-rows": {
				types: [
				],
				"default": [
					"auto"
				],
				keywords: [
				]
			},
			"grid-auto-columns": {
				types: [
				],
				"default": [
					"auto"
				],
				keywords: [
				]
			},
			"grid-auto-flow": {
				types: [
				],
				"default": [
					"row"
				],
				keywords: [
					"row"
				]
			}
		}
	},
	"grid-template-areas": {
		map: "grid",
		shorthand: "grid-template"
	},
	"grid-template-rows": {
		map: "grid",
		shorthand: "grid-template"
	},
	"grid-template-columns": {
		map: "grid",
		shorthand: "grid-template"
	},
	"grid-auto-rows": {
		map: "grid",
		shorthand: "grid"
	},
	"grid-auto-columns": {
		map: "grid",
		shorthand: "grid"
	},
	"grid-auto-flow": {
		map: "grid",
		shorthand: "grid"
	},
	"grid-template": {
		shorthand: "grid-template",
		map: "grid",
		pattern: "grid-template-areas grid-template-rows grid-template-columns",
		keywords: [
			"none"
		],
		"default": [
			"none"
		],
		multiple: false,
		properties: {
			"grid-template-areas": {
				map: "grid",
				shorthand: "grid-template",
				types: [
					"String"
				],
				"default": [
					"none"
				],
				multiple: true,
				keepDefault: true,
				keywords: [
					"none"
				]
			},
			"grid-template-rows": {
				map: "grid",
				shorthand: "grid-template",
				types: [
					"Perc",
					"Length",
					"Flex",
					"LineNames"
				],
				"default": [
					"none"
				],
				keepDefault: true,
				multiple: true,
				keywords: [
					"none",
					"auto",
					"subgrid",
					"masonry",
					"auto-fit",
					"auto-fill",
					"min-content",
					"max-content"
				],
				interleave: {
					"with": "grid-template-areas",
					exclude: [
						"repeat"
					]
				}
			},
			"grid-template-columns": {
				map: "grid",
				shorthand: "grid-template",
				types: [
					"Length",
					"Flex",
					"Perc",
					"Iden",
					"LineNames"
				],
				"default": [
					"none"
				],
				keepDefault: true,
				previous: "grid-template-rows",
				prefix: {
					typ: "Literal",
					val: "/"
				},
				multiple: true,
				keywords: [
					"none",
					"auto",
					"subgrid"
				]
			}
		}
	},
	"border-top": {
		map: "border",
		shorthand: "border"
	},
	"border-right": {
		map: "border",
		shorthand: "border"
	},
	"border-bottom": {
		map: "border",
		shorthand: "border"
	},
	"border-left": {
		map: "border",
		shorthand: "border"
	},
	"border-block-start": {
		map: "border-block",
		shorthand: "border-block"
	},
	"border-block-end": {
		map: "border-block",
		shorthand: "border-block"
	},
	"border-inline-start": {
		map: "border-inline",
		shorthand: "border-inline"
	},
	"border-inline-end": {
		map: "border-inline",
		shorthand: "border-inline"
	}
};
var property = {
	"stroke-width": {
		units: {
			px: {
				typ: "Number"
			}
		}
	},
	"transform-origin": {
		pattern: [
			[
				"left|center|right",
				"top|center|bottom",
				"<length>"
			],
			[
				"left|center|right",
				"top|center|bottom"
			],
			[
				"center|left|right|center|top|bottom|<length>"
			]
		],
		mapping: {
			center: {
				typ: "Perc",
				val: 50
			},
			left: {
				typ: "Perc",
				val: 0
			},
			right: {
				typ: "Perc",
				val: 100
			},
			top: {
				typ: "Perc",
				val: 0
			},
			bottom: {
				typ: "Perc",
				val: 100
			}
		}
	},
	"-moz-opacity": {
		remapUnits: {
			Perc: {
				typ: "Number"
			}
		}
	},
	"fill-opacity": {
		remapUnits: {
			Perc: {
				typ: "Number"
			}
		}
	},
	"flood-opacity": {
		remapUnits: {
			Perc: {
				typ: "Number"
			}
		}
	},
	opacity: {
		remapUnits: {
			Perc: {
				typ: "Number"
			}
		}
	},
	scale: {
		remapUnits: {
			Perc: {
				typ: "Number"
			}
		}
	},
	"shape-image-threshold": {
		remapUnits: {
			Perc: {
				typ: "Number"
			}
		}
	},
	"stop-opacity": {
		remapUnits: {
			Perc: {
				typ: "Number"
			}
		}
	},
	"stroke-opacity": {
		remapUnits: {
			Perc: {
				typ: "Number"
			}
		}
	},
	zoom: {
		remapUnits: {
			Perc: {
				typ: "Number"
			}
		}
	}
};
var overrides = {
	gap: [
		"all",
		"-moz-column-gap",
		"grid-column-gap",
		"grid-gap",
		"grid-row-gap"
	],
	inset: [
		"all",
		"inset-block",
		"inset-block-end",
		"inset-block-start",
		"inset-bottom",
		"inset-inline",
		"inset-inline-end",
		"inset-inline-start",
		"inset-left",
		"inset-right",
		"inset-top"
	],
	margin: [
		"all",
		"-moz-margin-end",
		"-moz-margin-start",
		"-webkit-margin-end",
		"-webkit-margin-start",
		"margin-block",
		"margin-block-end",
		"margin-block-start",
		"margin-inline",
		"margin-inline-end",
		"margin-inline-start"
	],
	overflow: [
		"all",
		"overflow-block",
		"overflow-inline"
	],
	"overscroll-behavior": [
		"all",
		"overscroll-behavior-block",
		"overscroll-behavior-inline"
	],
	"contain-intrinsic-size": [
		"all",
		"contain-intrinsic-block-size",
		"contain-intrinsic-inline-size"
	],
	"margin-inline": [
		"all",
		"-moz-margin-end",
		"-moz-margin-start",
		"-webkit-margin-end",
		"-webkit-margin-start",
		"margin",
		"margin-bottom",
		"margin-left",
		"margin-right",
		"margin-top"
	],
	"margin-block": [
		"all",
		"margin",
		"margin-bottom",
		"margin-left",
		"margin-right",
		"margin-top"
	],
	padding: [
		"all",
		"-moz-padding-end",
		"-moz-padding-start",
		"-webkit-padding-after",
		"-webkit-padding-before",
		"-webkit-padding-end",
		"-webkit-padding-start",
		"padding-block",
		"padding-block-end",
		"padding-block-start",
		"padding-inline",
		"padding-inline-end",
		"padding-inline-start"
	],
	"padding-inline": [
		"all",
		"-moz-padding-end",
		"-moz-padding-start",
		"-webkit-padding-end",
		"-webkit-padding-start",
		"padding",
		"padding-bottom",
		"padding-left",
		"padding-right",
		"padding-top"
	],
	"padding-block": [
		"all",
		"-webkit-padding-after",
		"-webkit-padding-before",
		"padding",
		"padding-bottom",
		"padding-left",
		"padding-right",
		"padding-top"
	],
	"scroll-margin": [
		"all",
		"scroll-margin-block",
		"scroll-margin-block-end",
		"scroll-margin-block-start",
		"scroll-margin-inline",
		"scroll-margin-inline-end",
		"scroll-margin-inline-start"
	],
	"scroll-padding": [
		"all",
		"scroll-padding-block",
		"scroll-padding-block-end",
		"scroll-padding-block-start",
		"scroll-padding-inline",
		"scroll-padding-inline-end",
		"scroll-padding-inline-start"
	],
	"scroll-margin-block": [
		"all",
		"scroll-margin",
		"scroll-margin-bottom",
		"scroll-margin-left",
		"scroll-margin-right",
		"scroll-margin-top"
	],
	"scroll-margin-inline": [
		"all",
		"scroll-margin",
		"scroll-margin-bottom",
		"scroll-margin-left",
		"scroll-margin-right",
		"scroll-margin-top"
	],
	"scroll-padding-block": [
		"all",
		"scroll-padding",
		"scroll-padding-bottom",
		"scroll-padding-left",
		"scroll-padding-right",
		"scroll-padding-top"
	],
	"scroll-padding-inline": [
		"all",
		"scroll-padding",
		"scroll-padding-bottom",
		"scroll-padding-left",
		"scroll-padding-right",
		"scroll-padding-top"
	],
	"view-timeline": [
		"all"
	],
	"inset-block": [
		"all",
		"bottom",
		"inset",
		"inset-bottom",
		"inset-left",
		"inset-right",
		"inset-top",
		"left",
		"right",
		"top"
	],
	"inset-inline": [
		"all",
		"bottom",
		"inset",
		"inset-bottom",
		"inset-left",
		"inset-right",
		"inset-top",
		"left",
		"right",
		"top"
	],
	"border-radius": [
		"all",
		"-webkit-border-bottom-left-radius",
		"-webkit-border-bottom-right-radius",
		"-webkit-border-radius",
		"-webkit-border-top-left-radius",
		"-webkit-border-top-right-radius",
		"border-block-end-radius",
		"border-block-start-radius",
		"border-bottom-radius",
		"border-end-end-radius",
		"border-end-start-radius",
		"border-inline-end-radius",
		"border-inline-start-radius",
		"border-left-radius",
		"border-right-radius",
		"border-start-end-radius",
		"border-start-start-radius",
		"border-top-radius",
		"corner",
		"corner-block-end",
		"corner-block-start",
		"corner-bottom",
		"corner-bottom-left",
		"corner-bottom-right",
		"corner-end-end",
		"corner-end-start",
		"corner-inline-end",
		"corner-inline-start",
		"corner-left",
		"corner-right",
		"corner-start-end",
		"corner-start-start",
		"corner-top",
		"corner-top-left",
		"corner-top-right"
	],
	border: [
		"all",
		"-moz-border-end",
		"-moz-border-end-color",
		"-moz-border-end-style",
		"-moz-border-end-width",
		"-moz-border-image",
		"-moz-border-start",
		"-moz-border-start-color",
		"-moz-border-start-style",
		"-moz-border-start-width",
		"-webkit-border-after",
		"-webkit-border-after-color",
		"-webkit-border-after-style",
		"-webkit-border-after-width",
		"-webkit-border-before",
		"-webkit-border-before-color",
		"-webkit-border-before-style",
		"-webkit-border-before-width",
		"-webkit-border-end",
		"-webkit-border-end-color",
		"-webkit-border-end-style",
		"-webkit-border-end-width",
		"-webkit-border-start",
		"-webkit-border-start-color",
		"-webkit-border-start-style",
		"-webkit-border-start-width",
		"border-block",
		"border-block-color",
		"border-block-end",
		"border-block-end-color",
		"border-block-end-style",
		"border-block-end-width",
		"border-block-start",
		"border-block-start-color",
		"border-block-start-style",
		"border-block-start-width",
		"border-block-style",
		"border-block-width",
		"border-image",
		"border-image-outset",
		"border-image-repeat",
		"border-image-slice",
		"border-image-source",
		"border-image-width",
		"border-inline",
		"border-inline-color",
		"border-inline-end",
		"border-inline-end-color",
		"border-inline-end-style",
		"border-inline-end-width",
		"border-inline-start",
		"border-inline-start-color",
		"border-inline-start-style",
		"border-inline-start-width",
		"border-inline-style",
		"border-inline-width"
	],
	"border-block": [
		"all",
		"-webkit-border-after",
		"-webkit-border-after-color",
		"-webkit-border-after-style",
		"-webkit-border-after-width",
		"-webkit-border-before",
		"-webkit-border-before-color",
		"-webkit-border-before-style",
		"-webkit-border-before-width",
		"border",
		"border-bottom",
		"border-bottom-color",
		"border-bottom-style",
		"border-bottom-width",
		"border-color",
		"border-left",
		"border-left-color",
		"border-left-style",
		"border-left-width",
		"border-right",
		"border-right-color",
		"border-right-style",
		"border-right-width",
		"border-style",
		"border-top",
		"border-top-color",
		"border-top-style",
		"border-top-width",
		"border-width"
	],
	"border-inline": [
		"all",
		"-moz-border-end",
		"-moz-border-end-color",
		"-moz-border-end-style",
		"-moz-border-end-width",
		"-moz-border-start",
		"-moz-border-start-color",
		"-moz-border-start-style",
		"-moz-border-start-width",
		"-webkit-border-end",
		"-webkit-border-end-color",
		"-webkit-border-end-style",
		"-webkit-border-end-width",
		"-webkit-border-start",
		"-webkit-border-start-color",
		"-webkit-border-start-style",
		"-webkit-border-start-width",
		"border",
		"border-bottom",
		"border-bottom-color",
		"border-bottom-style",
		"border-bottom-width",
		"border-color",
		"border-left",
		"border-left-color",
		"border-left-style",
		"border-left-width",
		"border-right",
		"border-right-color",
		"border-right-style",
		"border-right-width",
		"border-style",
		"border-top",
		"border-top-color",
		"border-top-style",
		"border-top-width",
		"border-width"
	],
	"place-content": [
		"all",
		"-moz-box-pack",
		"-webkit-align-content",
		"-webkit-justify-content"
	],
	"place-items": [
		"all",
		"-moz-box-align",
		"-webkit-align-items"
	],
	"place-self": [
		"all",
		"-ms-grid-column-align",
		"-ms-grid-row-align",
		"-webkit-align-self"
	],
	"flex-flow": [
		"all",
		"-moz-box-direction",
		"-moz-box-lines",
		"-moz-box-orient",
		"-webkit-box-direction",
		"-webkit-box-lines",
		"-webkit-flex-direction",
		"-webkit-flex-flow",
		"-webkit-flex-wrap"
	],
	"scroll-timeline": [
		"all"
	],
	"-webkit-text-stroke": [
		"all"
	],
	"border-image": [
		"all",
		"-moz-border-image",
		"border"
	],
	"mask-border": [
		"all",
		"-webkit-mask",
		"-webkit-mask-box-image",
		"-webkit-mask-box-image-outset",
		"-webkit-mask-box-image-repeat",
		"-webkit-mask-box-image-slice",
		"-webkit-mask-box-image-source",
		"-webkit-mask-box-image-width",
		"mask"
	],
	"-webkit-mask-box-image": [
		"all",
		"-webkit-mask",
		"-webkit-mask-box-image-outset",
		"-webkit-mask-box-image-width",
		"mask",
		"mask-border",
		"mask-border-mode",
		"mask-border-outset",
		"mask-border-repeat",
		"mask-border-slice",
		"mask-border-source",
		"mask-border-width"
	],
	container: [
		"all"
	],
	flex: [
		"all",
		"-moz-box",
		"-moz-box-flex",
		"-ms-flexbox",
		"-webkit-box",
		"-webkit-flex",
		"-webkit-flex-basis",
		"-webkit-flex-grow",
		"-webkit-flex-shrink"
	],
	columns: [
		"all",
		"-moz-column-count",
		"-moz-column-width",
		"column-height"
	],
	transition: [
		"all",
		"-moz-transition",
		"-moz-transition-delay",
		"-moz-transition-duration",
		"-moz-transition-property",
		"-moz-transition-timing-function",
		"-webkit-transition",
		"-webkit-transition-delay",
		"-webkit-transition-duration",
		"-webkit-transition-property",
		"-webkit-transition-timing-function"
	],
	animation: [
		"all",
		"-webkit-animation",
		"-webkit-animation-delay",
		"-webkit-animation-direction",
		"-webkit-animation-duration",
		"-webkit-animation-fill-mode",
		"-webkit-animation-iteration-count",
		"-webkit-animation-name",
		"-webkit-animation-play-state",
		"-webkit-animation-timing-function",
		"animation-delay-end",
		"animation-delay-start",
		"animation-range",
		"animation-range-end",
		"animation-range-start",
		"animation-timeline",
		"animation-trigger"
	],
	"animation-range": [
		"all",
		"-webkit-animation",
		"animation"
	],
	"text-emphasis": [
		"all"
	],
	"-webkit-border-before": [
		"all",
		"border",
		"border-block",
		"border-block-color",
		"border-block-start",
		"border-block-start-color",
		"border-block-start-style",
		"border-block-start-width",
		"border-block-style",
		"border-block-width",
		"border-bottom",
		"border-bottom-color",
		"border-bottom-style",
		"border-bottom-width",
		"border-color",
		"border-left",
		"border-left-color",
		"border-left-style",
		"border-left-width",
		"border-right",
		"border-right-color",
		"border-right-style",
		"border-right-width",
		"border-style",
		"border-top",
		"border-top-color",
		"border-top-style",
		"border-top-width",
		"border-width"
	],
	"list-style": [
		"all"
	],
	outline: [
		"all",
		"-moz-outline",
		"-moz-outline-color",
		"-moz-outline-style",
		"-moz-outline-width"
	],
	"column-rule": [
		"all",
		"-moz-column-rule",
		"-moz-column-rule-color",
		"-moz-column-rule-style",
		"-moz-column-rule-width",
		"rule",
		"rule-color",
		"rule-style",
		"rule-width"
	],
	"text-decoration": [
		"all",
		"-moz-text-decoration-color",
		"-moz-text-decoration-line",
		"-moz-text-decoration-style"
	],
	font: [
		"all",
		"-webkit-font-feature-settings",
		"font-feature-settings",
		"font-kerning",
		"font-language-override",
		"font-optical-sizing",
		"font-size-adjust",
		"font-stretch",
		"font-variation-settings"
	],
	"font-synthesis": [
		"all"
	],
	offset: [
		"all"
	],
	"text-wrap": [
		"all",
		"white-space"
	],
	"text-box": [
		"all"
	],
	"position-try": [
		"all"
	],
	background: [
		"all",
		"-moz-background-clip",
		"-moz-background-origin",
		"-moz-background-size",
		"-webkit-background-clip",
		"-webkit-background-origin",
		"-webkit-background-size",
		"background-blend-mode",
		"background-position-block",
		"background-position-inline",
		"background-position-x",
		"background-position-y"
	],
	mask: [
		"all",
		"-webkit-mask",
		"-webkit-mask-box-image",
		"-webkit-mask-box-image-outset",
		"-webkit-mask-box-image-repeat",
		"-webkit-mask-box-image-slice",
		"-webkit-mask-box-image-source",
		"-webkit-mask-box-image-width",
		"-webkit-mask-clip",
		"-webkit-mask-composite",
		"-webkit-mask-image",
		"-webkit-mask-origin",
		"-webkit-mask-position",
		"-webkit-mask-repeat",
		"-webkit-mask-size",
		"mask-border",
		"mask-border-mode",
		"mask-border-outset",
		"mask-border-repeat",
		"mask-border-slice",
		"mask-border-source",
		"mask-border-width"
	],
	"grid-area": [
		"all",
		"-ms-grid-column",
		"-ms-grid-column-span",
		"-ms-grid-row",
		"-ms-grid-row-span"
	],
	grid: [
		"all",
		"-ms-grid-columns",
		"-ms-grid-rows"
	]
};
var resets = {
	"-moz-border-image": [
		"border"
	],
	"border-image": [
		"border"
	],
	"border-image-outset": [
		"border"
	],
	"border-image-repeat": [
		"border"
	],
	"border-image-slice": [
		"border"
	],
	"border-image-source": [
		"border"
	],
	"border-image-width": [
		"border"
	],
	"-webkit-mask": [
		"-webkit-mask-box-image",
		"mask"
	],
	"-webkit-mask-box-image-outset": [
		"-webkit-mask-box-image",
		"mask"
	],
	"-webkit-mask-box-image-width": [
		"-webkit-mask-box-image",
		"mask"
	],
	mask: [
		"-webkit-mask-box-image"
	],
	"mask-border": [
		"-webkit-mask-box-image",
		"mask"
	],
	"mask-border-mode": [
		"-webkit-mask-box-image",
		"mask"
	],
	"mask-border-outset": [
		"-webkit-mask-box-image",
		"mask"
	],
	"mask-border-width": [
		"-webkit-mask-box-image",
		"mask"
	],
	"column-height": [
		"columns"
	],
	"-webkit-animation": [
		"animation"
	],
	"animation-range": [
		"animation"
	],
	"animation-range-end": [
		"animation"
	],
	"animation-range-start": [
		"animation"
	],
	"animation-timeline": [
		"animation"
	],
	"animation-trigger": [
		"animation"
	],
	"-webkit-font-feature-settings": [
		"font"
	],
	"font-feature-settings": [
		"font"
	],
	"font-kerning": [
		"font"
	],
	"font-language-override": [
		"font"
	],
	"font-optical-sizing": [
		"font"
	],
	"font-size-adjust": [
		"font"
	],
	"font-variation-settings": [
		"font"
	],
	"background-blend-mode": [
		"background"
	],
	"-webkit-mask-box-image": [
		"mask"
	],
	"-webkit-mask-box-image-repeat": [
		"mask"
	],
	"-webkit-mask-box-image-slice": [
		"mask"
	],
	"-webkit-mask-box-image-source": [
		"mask"
	],
	"mask-border-repeat": [
		"mask"
	],
	"mask-border-slice": [
		"mask"
	],
	"mask-border-source": [
		"mask"
	]
};
var longhands = {
	animation: [
		"animation-delay-end",
		"animation-delay-start",
		"animation-direction",
		"animation-duration",
		"animation-fill-mode",
		"animation-iteration-count",
		"animation-name",
		"animation-play-state",
		"animation-timeline",
		"animation-timing-function"
	],
	"animation-delay": [
		"animation-delay-end",
		"animation-delay-start"
	],
	"animation-range": [
		"animation-range-end",
		"animation-range-start"
	],
	background: [
		"background-attachment",
		"background-clip",
		"background-color",
		"background-image",
		"background-origin",
		"background-position-x",
		"background-position-y",
		"background-repeat",
		"background-size"
	],
	"background-position": [
		"background-position-x",
		"background-position-y"
	],
	"block-step": [
		"block-step-align",
		"block-step-insert",
		"block-step-round",
		"block-step-size"
	],
	border: [
		"border-bottom-color",
		"border-bottom-style",
		"border-bottom-width",
		"border-left-color",
		"border-left-style",
		"border-left-width",
		"border-right-color",
		"border-right-style",
		"border-right-width",
		"border-top-color",
		"border-top-style",
		"border-top-width"
	],
	"border-block": [
		"border-block-end-color",
		"border-block-end-style",
		"border-block-end-width",
		"border-block-start-color",
		"border-block-start-style",
		"border-block-start-width"
	],
	"border-block-clip": [
		"border-block-end-clip",
		"border-block-start-clip"
	],
	"border-block-color": [
		"border-block-end-color",
		"border-block-start-color"
	],
	"border-block-end": [
		"border-block-end-color",
		"border-block-end-style",
		"border-block-end-width"
	],
	"border-block-end-radius": [
		"border-end-end-radius",
		"border-end-start-radius"
	],
	"border-block-start": [
		"border-block-start-color",
		"border-block-start-style",
		"border-block-start-width"
	],
	"border-block-start-radius": [
		"border-start-end-radius",
		"border-start-start-radius"
	],
	"border-block-style": [
		"border-block-end-style",
		"border-block-start-style"
	],
	"border-block-width": [
		"border-block-end-width",
		"border-block-start-width"
	],
	"border-bottom": [
		"border-bottom-color",
		"border-bottom-style",
		"border-bottom-width"
	],
	"border-bottom-radius": [
		"border-bottom-left-radius",
		"border-bottom-right-radius"
	],
	"border-clip": [
		"border-bottom-clip",
		"border-left-clip",
		"border-right-clip",
		"border-top-clip"
	],
	"border-color": [
		"border-bottom-color",
		"border-left-color",
		"border-right-color",
		"border-top-color"
	],
	"border-image": [
		"border-image-outset",
		"border-image-repeat",
		"border-image-slice",
		"border-image-source",
		"border-image-width"
	],
	"border-inline": [
		"border-inline-end-color",
		"border-inline-end-style",
		"border-inline-end-width",
		"border-inline-start-color",
		"border-inline-start-style",
		"border-inline-start-width"
	],
	"border-inline-clip": [
		"border-inline-end-clip",
		"border-inline-start-clip"
	],
	"border-inline-color": [
		"border-inline-end-color",
		"border-inline-start-color"
	],
	"border-inline-end": [
		"border-inline-end-color",
		"border-inline-end-style",
		"border-inline-end-width"
	],
	"border-inline-end-radius": [
		"border-end-end-radius",
		"border-start-end-radius"
	],
	"border-inline-start": [
		"border-inline-start-color",
		"border-inline-start-style",
		"border-inline-start-width"
	],
	"border-inline-start-radius": [
		"border-end-start-radius",
		"border-start-start-radius"
	],
	"border-inline-style": [
		"border-inline-end-style",
		"border-inline-start-style"
	],
	"border-inline-width": [
		"border-inline-end-width",
		"border-inline-start-width"
	],
	"border-left": [
		"border-left-color",
		"border-left-style",
		"border-left-width"
	],
	"border-left-radius": [
		"border-bottom-left-radius",
		"border-top-left-radius"
	],
	"border-radius": [
		"border-bottom-left-radius",
		"border-bottom-right-radius",
		"border-top-left-radius",
		"border-top-right-radius"
	],
	"border-right": [
		"border-right-color",
		"border-right-style",
		"border-right-width"
	],
	"border-right-radius": [
		"border-bottom-right-radius",
		"border-top-right-radius"
	],
	"border-style": [
		"border-bottom-style",
		"border-left-style",
		"border-right-style",
		"border-top-style"
	],
	"border-top": [
		"border-top-color",
		"border-top-style",
		"border-top-width"
	],
	"border-top-radius": [
		"border-top-left-radius",
		"border-top-right-radius"
	],
	"border-width": [
		"border-bottom-width",
		"border-left-width",
		"border-right-width",
		"border-top-width"
	],
	"box-shadow": [
		"box-shadow-blur",
		"box-shadow-color",
		"box-shadow-offset",
		"box-shadow-position",
		"box-shadow-spread"
	],
	caret: [
		"caret-animation",
		"caret-color",
		"caret-shape"
	],
	"color-adjust": [
		"print-color-adjust"
	],
	"column-rule": [
		"column-rule-color",
		"column-rule-style",
		"column-rule-width"
	],
	"column-rule-inset": [
		"column-rule-inset-cap-end",
		"column-rule-inset-cap-start",
		"column-rule-inset-junction-end",
		"column-rule-inset-junction-start"
	],
	"column-rule-inset-cap": [
		"column-rule-inset-cap-end",
		"column-rule-inset-cap-start"
	],
	"column-rule-inset-end": [
		"column-rule-inset-cap-end",
		"column-rule-inset-junction-end"
	],
	"column-rule-inset-junction": [
		"column-rule-inset-junction-end",
		"column-rule-inset-junction-start"
	],
	"column-rule-inset-start": [
		"column-rule-inset-cap-start",
		"column-rule-inset-junction-start"
	],
	columns: [
		"column-count",
		"column-height",
		"column-width"
	],
	"contain-intrinsic-size": [
		"contain-intrinsic-height",
		"contain-intrinsic-width"
	],
	container: [
		"container-name",
		"container-type"
	],
	corner: [
		"border-bottom-left-radius",
		"border-bottom-right-radius",
		"border-top-left-radius",
		"border-top-right-radius",
		"corner-bottom-left-shape",
		"corner-bottom-right-shape",
		"corner-top-left-shape",
		"corner-top-right-shape"
	],
	"corner-block-end": [
		"border-end-end-radius",
		"border-end-start-radius",
		"corner-end-end-shape",
		"corner-end-start-shape"
	],
	"corner-block-end-shape": [
		"corner-end-end-shape",
		"corner-end-start-shape"
	],
	"corner-block-start": [
		"border-start-end-radius",
		"border-start-start-radius",
		"corner-start-end-shape",
		"corner-start-start-shape"
	],
	"corner-block-start-shape": [
		"corner-start-end-shape",
		"corner-start-start-shape"
	],
	"corner-bottom": [
		"border-bottom-left-radius",
		"border-bottom-right-radius",
		"corner-bottom-left-shape",
		"corner-bottom-right-shape"
	],
	"corner-bottom-left": [
		"border-bottom-left-radius",
		"corner-bottom-left-shape"
	],
	"corner-bottom-right": [
		"border-bottom-right-radius",
		"corner-bottom-right-shape"
	],
	"corner-bottom-shape": [
		"corner-bottom-left-shape",
		"corner-bottom-right-shape"
	],
	"corner-end-end": [
		"border-end-end-radius",
		"corner-end-end-shape"
	],
	"corner-end-start": [
		"border-end-start-radius",
		"corner-end-start-shape"
	],
	"corner-inline-end": [
		"border-end-end-radius",
		"border-start-end-radius",
		"corner-end-end-shape",
		"corner-start-end-shape"
	],
	"corner-inline-end-shape": [
		"corner-end-end-shape",
		"corner-start-end-shape"
	],
	"corner-inline-start": [
		"border-end-start-radius",
		"border-start-start-radius",
		"corner-end-start-shape",
		"corner-start-start-shape"
	],
	"corner-inline-start-shape": [
		"corner-end-start-shape",
		"corner-start-start-shape"
	],
	"corner-left": [
		"border-bottom-left-radius",
		"border-top-left-radius",
		"corner-bottom-left-shape",
		"corner-top-left-shape"
	],
	"corner-left-shape": [
		"corner-bottom-left-shape",
		"corner-top-left-shape"
	],
	"corner-right": [
		"border-bottom-right-radius",
		"border-top-right-radius",
		"corner-bottom-right-shape",
		"corner-top-right-shape"
	],
	"corner-right-shape": [
		"corner-bottom-right-shape",
		"corner-top-right-shape"
	],
	"corner-shape": [
		"corner-bottom-left-shape",
		"corner-bottom-right-shape",
		"corner-top-left-shape",
		"corner-top-right-shape"
	],
	"corner-start-end": [
		"border-start-end-radius",
		"corner-start-end-shape"
	],
	"corner-start-start": [
		"border-start-start-radius",
		"corner-start-start-shape"
	],
	"corner-top": [
		"border-top-left-radius",
		"border-top-right-radius",
		"corner-top-left-shape",
		"corner-top-right-shape"
	],
	"corner-top-left": [
		"border-top-left-radius",
		"corner-top-left-shape"
	],
	"corner-top-right": [
		"border-top-right-radius",
		"corner-top-right-shape"
	],
	"corner-top-shape": [
		"corner-top-left-shape",
		"corner-top-right-shape"
	],
	cue: [
		"cue-after",
		"cue-before"
	],
	environment: [
		"environment-intensity",
		"environment-map",
		"environment-rotate"
	],
	flex: [
		"flex-basis",
		"flex-grow",
		"flex-shrink"
	],
	"flex-flow": [
		"flex-direction",
		"flex-wrap"
	],
	font: [
		"font-family",
		"font-size",
		"font-stretch",
		"font-style",
		"font-variant-alternates",
		"font-variant-caps",
		"font-variant-east-asian",
		"font-variant-emoji",
		"font-variant-ligatures",
		"font-variant-numeric",
		"font-variant-position",
		"font-weight",
		"font-width",
		"line-height"
	],
	"font-synthesis": [
		"font-synthesis-position",
		"font-synthesis-small-caps",
		"font-synthesis-style",
		"font-synthesis-weight"
	],
	"font-variant": [
		"font-variant-alternates",
		"font-variant-caps",
		"font-variant-east-asian",
		"font-variant-emoji",
		"font-variant-ligatures",
		"font-variant-numeric",
		"font-variant-position"
	],
	gap: [
		"column-gap",
		"row-gap"
	],
	grid: [
		"grid-auto-columns",
		"grid-auto-flow",
		"grid-auto-rows",
		"grid-template-areas",
		"grid-template-columns",
		"grid-template-rows"
	],
	"grid-area": [
		"grid-column-end",
		"grid-column-start",
		"grid-row-end",
		"grid-row-start"
	],
	"grid-column": [
		"grid-column-end",
		"grid-column-start"
	],
	"grid-row": [
		"grid-row-end",
		"grid-row-start"
	],
	"grid-template": [
		"grid-template-areas",
		"grid-template-columns",
		"grid-template-rows"
	],
	inset: [
		"bottom",
		"left",
		"right",
		"top"
	],
	"inset-block": [
		"inset-block-end",
		"inset-block-start"
	],
	"inset-bottom": [
		"top"
	],
	"inset-inline": [
		"inset-inline-end",
		"inset-inline-start"
	],
	"inset-left": [
		"top"
	],
	"inset-right": [
		"top"
	],
	"inset-top": [
		"top"
	],
	"interest-delay": [
		"interest-delay-end",
		"interest-delay-start"
	],
	"line-clamp": [
		"block-ellipsis",
		"continue",
		"max-lines"
	],
	"list-style": [
		"list-style-image",
		"list-style-position",
		"list-style-type"
	],
	margin: [
		"margin-bottom",
		"margin-left",
		"margin-right",
		"margin-top"
	],
	"margin-block": [
		"margin-block-end",
		"margin-block-start"
	],
	"margin-inline": [
		"margin-inline-end",
		"margin-inline-start"
	],
	marker: [
		"marker-end",
		"marker-mid",
		"marker-start"
	],
	mask: [
		"mask-clip",
		"mask-composite",
		"mask-image",
		"mask-mode",
		"mask-origin",
		"mask-position",
		"mask-repeat",
		"mask-size"
	],
	"mask-border": [
		"mask-border-mode",
		"mask-border-outset",
		"mask-border-repeat",
		"mask-border-slice",
		"mask-border-source",
		"mask-border-width"
	],
	"max-size": [
		"max-height",
		"max-width"
	],
	"min-size": [
		"min-height",
		"min-width"
	],
	offset: [
		"offset-anchor",
		"offset-distance",
		"offset-path",
		"offset-position",
		"offset-rotate"
	],
	outline: [
		"outline-color",
		"outline-style",
		"outline-width"
	],
	overflow: [
		"overflow-x",
		"overflow-y"
	],
	"overflow-clip-margin": [
		"overflow-clip-margin-bottom",
		"overflow-clip-margin-left",
		"overflow-clip-margin-right",
		"overflow-clip-margin-top"
	],
	"overflow-clip-margin-block": [
		"overflow-clip-margin-block-end",
		"overflow-clip-margin-block-start"
	],
	"overflow-clip-margin-inline": [
		"overflow-clip-margin-inline-end",
		"overflow-clip-margin-inline-start"
	],
	"overscroll-behavior": [
		"overscroll-behavior-x",
		"overscroll-behavior-y"
	],
	padding: [
		"padding-bottom",
		"padding-left",
		"padding-right",
		"padding-top"
	],
	"padding-block": [
		"padding-block-end",
		"padding-block-start"
	],
	"padding-inline": [
		"padding-inline-end",
		"padding-inline-start"
	],
	pause: [
		"pause-after",
		"pause-before"
	],
	"place-content": [
		"align-content",
		"justify-content"
	],
	"place-items": [
		"align-items",
		"justify-items"
	],
	"place-self": [
		"align-self",
		"justify-self"
	],
	"pointer-timeline": [
		"pointer-timeline-axis",
		"pointer-timeline-name"
	],
	"position-try": [
		"position-try-fallbacks",
		"position-try-order"
	],
	rest: [
		"rest-after",
		"rest-before"
	],
	"row-rule": [
		"row-rule-color",
		"row-rule-style",
		"row-rule-width"
	],
	"row-rule-inset": [
		"row-rule-inset-cap-end",
		"row-rule-inset-cap-start",
		"row-rule-inset-junction-end",
		"row-rule-inset-junction-start"
	],
	"row-rule-inset-cap": [
		"row-rule-inset-cap-end",
		"row-rule-inset-cap-start"
	],
	"row-rule-inset-end": [
		"row-rule-inset-cap-end",
		"row-rule-inset-junction-end"
	],
	"row-rule-inset-junction": [
		"row-rule-inset-junction-end",
		"row-rule-inset-junction-start"
	],
	"row-rule-inset-start": [
		"row-rule-inset-cap-start",
		"row-rule-inset-junction-start"
	],
	rule: [
		"column-rule-color",
		"column-rule-style",
		"column-rule-width",
		"row-rule-color",
		"row-rule-style",
		"row-rule-width"
	],
	"rule-break": [
		"column-rule-break",
		"row-rule-break"
	],
	"rule-color": [
		"column-rule-color",
		"row-rule-color"
	],
	"rule-inset": [
		"column-rule-inset-cap-end",
		"column-rule-inset-cap-start",
		"column-rule-inset-junction-end",
		"column-rule-inset-junction-start",
		"row-rule-inset-cap-end",
		"row-rule-inset-cap-start",
		"row-rule-inset-junction-end",
		"row-rule-inset-junction-start"
	],
	"rule-inset-cap": [
		"column-rule-inset-cap-end",
		"column-rule-inset-cap-start",
		"row-rule-inset-cap-end",
		"row-rule-inset-cap-start"
	],
	"rule-inset-end": [
		"column-rule-inset-cap-end",
		"column-rule-inset-junction-end",
		"row-rule-inset-cap-end",
		"row-rule-inset-junction-end"
	],
	"rule-inset-junction": [
		"column-rule-inset-junction-end",
		"column-rule-inset-junction-start",
		"row-rule-inset-junction-end",
		"row-rule-inset-junction-start"
	],
	"rule-inset-start": [
		"column-rule-inset-cap-start",
		"column-rule-inset-junction-start",
		"row-rule-inset-cap-start",
		"row-rule-inset-junction-start"
	],
	"rule-style": [
		"column-rule-style",
		"row-rule-style"
	],
	"rule-visibility-items": [
		"column-rule-visibility-items",
		"row-rule-visibility-items"
	],
	"rule-width": [
		"column-rule-width",
		"row-rule-width"
	],
	"scroll-margin": [
		"scroll-margin-bottom",
		"scroll-margin-left",
		"scroll-margin-right",
		"scroll-margin-top"
	],
	"scroll-margin-block": [
		"scroll-margin-block-end",
		"scroll-margin-block-start"
	],
	"scroll-margin-inline": [
		"scroll-margin-inline-end",
		"scroll-margin-inline-start"
	],
	"scroll-padding": [
		"scroll-padding-bottom",
		"scroll-padding-left",
		"scroll-padding-right",
		"scroll-padding-top"
	],
	"scroll-padding-block": [
		"scroll-padding-block-end",
		"scroll-padding-block-start"
	],
	"scroll-padding-inline": [
		"scroll-padding-inline-end",
		"scroll-padding-inline-start"
	],
	"scroll-timeline": [
		"scroll-timeline-axis",
		"scroll-timeline-name"
	],
	size: [
		"height",
		"width"
	],
	"text-align": [
		"text-align-all",
		"text-align-last"
	],
	"text-decoration": [
		"text-decoration-color",
		"text-decoration-line",
		"text-decoration-style",
		"text-decoration-thickness"
	],
	"text-decoration-skip": [
		"text-decoration-skip-box",
		"text-decoration-skip-ink",
		"text-decoration-skip-self",
		"text-decoration-skip-spaces"
	],
	"text-emphasis": [
		"text-emphasis-color",
		"text-emphasis-style"
	],
	"text-spacing": [
		"text-autospace",
		"text-spacing-trim"
	],
	"text-wrap": [
		"text-wrap-mode",
		"text-wrap-style"
	],
	"timeline-trigger": [
		"timeline-trigger-activation-range-end",
		"timeline-trigger-activation-range-start",
		"timeline-trigger-active-range-end",
		"timeline-trigger-active-range-start",
		"timeline-trigger-name",
		"timeline-trigger-source"
	],
	"timeline-trigger-activation-range": [
		"timeline-trigger-activation-range-end",
		"timeline-trigger-activation-range-start"
	],
	"timeline-trigger-active-range": [
		"timeline-trigger-active-range-end",
		"timeline-trigger-active-range-start"
	],
	"timeline-trigger-range": [
		"timeline-trigger-activation-range-end",
		"timeline-trigger-activation-range-start",
		"timeline-trigger-active-range-end",
		"timeline-trigger-active-range-start"
	],
	transition: [
		"transition-behavior",
		"transition-delay",
		"transition-duration",
		"transition-property",
		"transition-timing-function"
	],
	"vertical-align": [
		"alignment-baseline",
		"baseline-shift",
		"baseline-source"
	],
	"view-timeline": [
		"view-timeline-axis",
		"view-timeline-inset",
		"view-timeline-name"
	],
	"white-space": [
		"text-wrap-mode",
		"white-space-collapse"
	]
};
var zero = {
	"-moz-border-end": [
		"-moz-border-end",
		"-moz-border-end-style",
		"-webkit-border-end",
		"-webkit-border-end-style",
		"border",
		"border-bottom",
		"border-bottom-style",
		"border-inline",
		"border-inline-end",
		"border-inline-end-style",
		"border-inline-style",
		"border-left",
		"border-left-style",
		"border-right",
		"border-right-style",
		"border-style",
		"border-top",
		"border-top-style"
	],
	"-moz-border-start": [
		"-moz-border-start",
		"-moz-border-start-style",
		"-webkit-border-start",
		"-webkit-border-start-style",
		"border",
		"border-bottom",
		"border-bottom-style",
		"border-inline",
		"border-inline-start",
		"border-inline-start-style",
		"border-inline-style",
		"border-left",
		"border-left-style",
		"border-right",
		"border-right-style",
		"border-style",
		"border-top",
		"border-top-style"
	],
	"-moz-column-rule": [
		"-moz-column-rule",
		"-moz-column-rule-style",
		"column-rule",
		"column-rule-style",
		"rule",
		"rule-style"
	],
	"-moz-outline": [
		"-moz-outline",
		"-moz-outline-style",
		"outline",
		"outline-style"
	],
	"-webkit-border-after": [
		"-webkit-border-after",
		"-webkit-border-after-style",
		"border",
		"border-block",
		"border-block-end",
		"border-block-end-style",
		"border-block-style",
		"border-bottom",
		"border-bottom-style",
		"border-left",
		"border-left-style",
		"border-right",
		"border-right-style",
		"border-style",
		"border-top",
		"border-top-style"
	],
	"-webkit-border-before": [
		"-webkit-border-before",
		"-webkit-border-before-style",
		"border",
		"border-block",
		"border-block-start",
		"border-block-start-style",
		"border-block-style",
		"border-bottom",
		"border-bottom-style",
		"border-left",
		"border-left-style",
		"border-right",
		"border-right-style",
		"border-style",
		"border-top",
		"border-top-style"
	],
	"-webkit-border-end": [
		"-moz-border-end",
		"-moz-border-end-style",
		"-webkit-border-end",
		"-webkit-border-end-style",
		"border",
		"border-bottom",
		"border-bottom-style",
		"border-inline",
		"border-inline-end",
		"border-inline-end-style",
		"border-inline-style",
		"border-left",
		"border-left-style",
		"border-right",
		"border-right-style",
		"border-style",
		"border-top",
		"border-top-style"
	],
	"-webkit-border-start": [
		"-moz-border-start",
		"-moz-border-start-style",
		"-webkit-border-start",
		"-webkit-border-start-style",
		"border",
		"border-bottom",
		"border-bottom-style",
		"border-inline",
		"border-inline-start",
		"border-inline-start-style",
		"border-inline-style",
		"border-left",
		"border-left-style",
		"border-right",
		"border-right-style",
		"border-style",
		"border-top",
		"border-top-style"
	],
	border: [
		"-moz-border-end",
		"-moz-border-end-style",
		"-moz-border-start",
		"-moz-border-start-style",
		"-webkit-border-after",
		"-webkit-border-after-style",
		"-webkit-border-before",
		"-webkit-border-before-style",
		"-webkit-border-end",
		"-webkit-border-end-style",
		"-webkit-border-start",
		"-webkit-border-start-style",
		"border",
		"border-block",
		"border-block-end",
		"border-block-end-style",
		"border-block-start",
		"border-block-start-style",
		"border-block-style",
		"border-bottom",
		"border-bottom-style",
		"border-inline",
		"border-inline-end",
		"border-inline-end-style",
		"border-inline-start",
		"border-inline-start-style",
		"border-inline-style",
		"border-left",
		"border-left-style",
		"border-right",
		"border-right-style",
		"border-style",
		"border-top",
		"border-top-style"
	],
	"border-block": [
		"-webkit-border-after",
		"-webkit-border-after-style",
		"-webkit-border-before",
		"-webkit-border-before-style",
		"border",
		"border-block",
		"border-block-end",
		"border-block-end-style",
		"border-block-start",
		"border-block-start-style",
		"border-block-style",
		"border-bottom",
		"border-bottom-style",
		"border-left",
		"border-left-style",
		"border-right",
		"border-right-style",
		"border-style",
		"border-top",
		"border-top-style"
	],
	"border-block-end": [
		"-webkit-border-after",
		"-webkit-border-after-style",
		"border",
		"border-block",
		"border-block-end",
		"border-block-end-style",
		"border-block-style",
		"border-bottom",
		"border-bottom-style",
		"border-left",
		"border-left-style",
		"border-right",
		"border-right-style",
		"border-style",
		"border-top",
		"border-top-style"
	],
	"border-block-start": [
		"-webkit-border-before",
		"-webkit-border-before-style",
		"border",
		"border-block",
		"border-block-start",
		"border-block-start-style",
		"border-block-style",
		"border-bottom",
		"border-bottom-style",
		"border-left",
		"border-left-style",
		"border-right",
		"border-right-style",
		"border-style",
		"border-top",
		"border-top-style"
	],
	"border-bottom": [
		"-moz-border-end",
		"-moz-border-end-style",
		"-moz-border-start",
		"-moz-border-start-style",
		"-webkit-border-after",
		"-webkit-border-after-style",
		"-webkit-border-before",
		"-webkit-border-before-style",
		"-webkit-border-end",
		"-webkit-border-end-style",
		"-webkit-border-start",
		"-webkit-border-start-style",
		"border",
		"border-block",
		"border-block-end",
		"border-block-end-style",
		"border-block-start",
		"border-block-start-style",
		"border-block-style",
		"border-bottom",
		"border-bottom-style",
		"border-inline",
		"border-inline-end",
		"border-inline-end-style",
		"border-inline-start",
		"border-inline-start-style",
		"border-inline-style",
		"border-style"
	],
	"border-inline": [
		"-moz-border-end",
		"-moz-border-end-style",
		"-moz-border-start",
		"-moz-border-start-style",
		"-webkit-border-end",
		"-webkit-border-end-style",
		"-webkit-border-start",
		"-webkit-border-start-style",
		"border",
		"border-bottom",
		"border-bottom-style",
		"border-inline",
		"border-inline-end",
		"border-inline-end-style",
		"border-inline-start",
		"border-inline-start-style",
		"border-inline-style",
		"border-left",
		"border-left-style",
		"border-right",
		"border-right-style",
		"border-style",
		"border-top",
		"border-top-style"
	],
	"border-inline-end": [
		"-moz-border-end",
		"-moz-border-end-style",
		"-webkit-border-end",
		"-webkit-border-end-style",
		"border",
		"border-bottom",
		"border-bottom-style",
		"border-inline",
		"border-inline-end",
		"border-inline-end-style",
		"border-inline-style",
		"border-left",
		"border-left-style",
		"border-right",
		"border-right-style",
		"border-style",
		"border-top",
		"border-top-style"
	],
	"border-inline-start": [
		"-moz-border-start",
		"-moz-border-start-style",
		"-webkit-border-start",
		"-webkit-border-start-style",
		"border",
		"border-bottom",
		"border-bottom-style",
		"border-inline",
		"border-inline-start",
		"border-inline-start-style",
		"border-inline-style",
		"border-left",
		"border-left-style",
		"border-right",
		"border-right-style",
		"border-style",
		"border-top",
		"border-top-style"
	],
	"border-left": [
		"-moz-border-end",
		"-moz-border-end-style",
		"-moz-border-start",
		"-moz-border-start-style",
		"-webkit-border-after",
		"-webkit-border-after-style",
		"-webkit-border-before",
		"-webkit-border-before-style",
		"-webkit-border-end",
		"-webkit-border-end-style",
		"-webkit-border-start",
		"-webkit-border-start-style",
		"border",
		"border-block",
		"border-block-end",
		"border-block-end-style",
		"border-block-start",
		"border-block-start-style",
		"border-block-style",
		"border-inline",
		"border-inline-end",
		"border-inline-end-style",
		"border-inline-start",
		"border-inline-start-style",
		"border-inline-style",
		"border-left",
		"border-left-style",
		"border-style"
	],
	"border-right": [
		"-moz-border-end",
		"-moz-border-end-style",
		"-moz-border-start",
		"-moz-border-start-style",
		"-webkit-border-after",
		"-webkit-border-after-style",
		"-webkit-border-before",
		"-webkit-border-before-style",
		"-webkit-border-end",
		"-webkit-border-end-style",
		"-webkit-border-start",
		"-webkit-border-start-style",
		"border",
		"border-block",
		"border-block-end",
		"border-block-end-style",
		"border-block-start",
		"border-block-start-style",
		"border-block-style",
		"border-inline",
		"border-inline-end",
		"border-inline-end-style",
		"border-inline-start",
		"border-inline-start-style",
		"border-inline-style",
		"border-right",
		"border-right-style",
		"border-style"
	],
	"border-top": [
		"-moz-border-end",
		"-moz-border-end-style",
		"-moz-border-start",
		"-moz-border-start-style",
		"-webkit-border-after",
		"-webkit-border-after-style",
		"-webkit-border-before",
		"-webkit-border-before-style",
		"-webkit-border-end",
		"-webkit-border-end-style",
		"-webkit-border-start",
		"-webkit-border-start-style",
		"border",
		"border-block",
		"border-block-end",
		"border-block-end-style",
		"border-block-start",
		"border-block-start-style",
		"border-block-style",
		"border-inline",
		"border-inline-end",
		"border-inline-end-style",
		"border-inline-start",
		"border-inline-start-style",
		"border-inline-style",
		"border-style",
		"border-top",
		"border-top-style"
	],
	"column-rule": [
		"-moz-column-rule",
		"-moz-column-rule-style",
		"column-rule",
		"column-rule-style",
		"rule",
		"rule-style"
	],
	outline: [
		"-moz-outline",
		"-moz-outline-style",
		"outline",
		"outline-style"
	],
	"row-rule": [
		"row-rule",
		"row-rule-style",
		"rule",
		"rule-style"
	],
	rule: [
		"-moz-column-rule",
		"-moz-column-rule-style",
		"column-rule",
		"column-rule-style",
		"row-rule",
		"row-rule-style",
		"rule",
		"rule-style"
	]
};
var config = {
	properties: properties,
	map: map,
	property: property,
	overrides: overrides,
	resets: resets,
	longhands: longhands,
	zero: zero
};

export { config as default, longhands, map, overrides, properties, property, resets, zero };
