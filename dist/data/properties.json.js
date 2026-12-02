/* 
	CSS parser, minifier and validator for node, deno, bun and the browser

	Author(s): Thierry Bela
	Version: 2.3.3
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
		properties: {
			"scroll-timeline-name": {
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
		],
		mapping: {
			"0 1 auto": "initial",
			"0 0 auto": "none",
			"1 1 auto": "auto"
		},
		properties: {
			"flex-grow": {
				required: true,
				keywords: [
				],
				"default": [
				],
				types: [
					"Number"
				]
			},
			"flex-shrink": {
				keywords: [
				],
				"default": [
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
				],
				required: true,
				types: [
					"Length",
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
			"none",
			"normal"
		],
		mapping: {
			"cubic-bezier(.25,.1,.25,1)": "ease",
			"cubic-bezier(0,0,1,1)": "linear",
			"cubic-bezier(.42,0,1,1)": "ease-in",
			"cubic-bezier(0,0,.58,1)": "ease-out",
			"cubic-bezier(.42,0,.58,.42)": "ease-in-out"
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
					"0ms",
					"normal"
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
					"cubic-bezier(.42,0,.58,.42)": "ease-in-out"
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
		pattern: "animation-name animation-duration animation-timing-function animation-delay animation-iteration-count animation-direction animation-fill-mode animation-play-state animation-timeline",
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
					"Iden"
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
					"cubic-bezier(.42,0,.58,.42)": "ease-in-out"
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
			},
			"animation-timeline": {
				keywords: [
					"none",
					"auto"
				],
				"default": [
					"auto"
				],
				types: [
					"DashedIden",
					"TimelineFunction"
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
	"animation-timeline": {
		map: "animation",
		shorthand: "animation"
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
			"0",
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
	"border-block": {
		shorthand: "border-block",
		pattern: "border-block-color border-block-style border-block-width",
		keywords: [
			"none"
		],
		"default": [
			"0",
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
	"list-style": {
		shorthand: "list-style",
		pattern: "list-style-type list-style-position list-style-image",
		keywords: [
			"none",
			"outside"
		],
		"default": [
			"none",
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
					"node"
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
			"0",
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
	font: {
		shorthand: "font",
		pattern: "font-weight font-style font-size line-height font-stretch font-variant font-family",
		keywords: [
			"caption",
			"icon",
			"menu",
			"message-box",
			"small-caption",
			"status-bar",
			"-moz-window, ",
			"-moz-document, ",
			"-moz-desktop, ",
			"-moz-info, ",
			"-moz-dialog",
			"-moz-button",
			"-moz-pull-down-menu",
			"-moz-list",
			"-moz-field"
		],
		"default": [
		],
		properties: {
			"font-weight": {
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
			"font-style": {
				types: [
					"Angle"
				],
				"default": [
					"normal"
				],
				keywords: [
					"normal",
					"italic",
					"oblique"
				]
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
			"font-stretch": {
				types: [
					"Perc"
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
					"ultra-condensed": "50%",
					"extra-condensed": "62.5%",
					condensed: "75%",
					"semi-condensed": "87.5%",
					normal: "100%",
					"semi-expanded": "112.5%",
					expanded: "125%",
					"extra-expanded": "150%",
					"ultra-expanded": "200%"
				}
			},
			"font-variant": {
				types: [
				],
				"default": [
					"normal"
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
					"no-contextual",
					"historical-forms",
					"small-caps",
					"all-small-caps",
					"petite-caps",
					"all-petite-caps",
					"unicase",
					"titling-caps",
					"ordinal",
					"slashed-zero",
					"lining-nums",
					"oldstyle-nums",
					"proportional-nums",
					"tabular-nums",
					"diagonal-fractions",
					"stacked-fractions",
					"ordinal",
					"slashed-zero",
					"ruby",
					"jis78",
					"jis83",
					"jis90",
					"jis04",
					"simplified",
					"traditional",
					"full-width",
					"proportional-width",
					"ruby",
					"sub",
					"super",
					"text",
					"emoji",
					"unicode"
				]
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
			}
		}
	},
	"font-weight": {
		map: "font",
		shorthand: "font"
	},
	"font-style": {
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
	"font-stretch": {
		map: "font",
		shorthand: "font"
	},
	"font-variant": {
		map: "font",
		shorthand: "font"
	},
	"font-family": {
		map: "font",
		shorthand: "font"
	},
	background: {
		shorthand: "background",
		pattern: "background-attachment background-origin background-clip background-color background-image background-repeat background-position background-size",
		keywords: [
			"none"
		],
		"default": [
			"0 0",
			"none",
			"auto",
			"repeat",
			"transparent",
			"#0000",
			"scroll",
			"padding-box",
			"border-box"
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
				types: [
					"Color"
				],
				"default": [
					"#0000",
					"transparent"
				],
				multiple: true,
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
			"background-clip": {
				types: [
				],
				"default": [
					"border-box"
				],
				multiple: true,
				keywords: [
					"border-box",
					"padding-box",
					"content-box",
					"text"
				]
			},
			"background-origin": {
				types: [
				],
				"default": [
					"padding-box"
				],
				multiple: true,
				keywords: [
					"border-box",
					"padding-box",
					"content-box"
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
					top: "0",
					center: "50%",
					"center center": "50%",
					"50% 50%": "50%",
					bottom: "100%",
					right: "100%"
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
	"background-clip": {
		map: "background",
		shorthand: "background"
	},
	"background-origin": {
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
	"grid-area": {
		shorthand: "grid-area",
		pattern: "grid-row-start grid-column-start grid-row-end grid-column-end",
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
			"auto/auto": "auto"
		},
		properties: {
			"grid-row-start": {
				map: "grid-area",
				required: true,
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
				required: true,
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
			"auto/auto": "auto"
		},
		properties: {
			"grid-column-start": {
				map: "grid-area",
				required: true,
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
				required: true,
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
	"grid-template": {
		shorthand: "grid-template",
		pattern: "grid-template-areas grid-template-rows grid-template-columns",
		keywords: [
			"none"
		],
		"default": [
			"none"
		],
		multiple: false,
		mapping: {
			"none none": "none",
			"none/none": "none",
			"none none/none": "none"
		},
		properties: {
			"grid-template-areas": {
				types: [
					"String"
				],
				"default": [
					"none"
				],
				multiple: true,
				keywords: [
					"none",
					"auto"
				],
				mapping: {
				}
			},
			"grid-template-rows": {
				types: [
					"Perc",
					"Iden",
					"Length",
					"Flex"
				],
				"default": [
					"none"
				],
				multiple: true,
				keywords: [
					"none"
				]
			},
			"grid-template-columns": {
				types: [
					"Perc",
					"Iden",
					"Length",
					"Flex"
				],
				"default": [
					"none"
				],
				prefix: {
					typ: "Literal",
					val: "/"
				},
				multiple: true,
				keywords: [
					"none"
				]
			}
		}
	},
	"grid-template-areas": {
		map: "grid-template",
		shorthand: "grid-template"
	},
	"grid-template-rows": {
		map: "grid-template",
		shorthand: "grid-template"
	},
	"grid-template-columns": {
		map: "grid-template",
		shorthand: "grid-template"
	},
	"border-block-start": {
		map: "border-block",
		shorthand: "border-block"
	},
	"border-block-end": {
		map: "border-block",
		shorthand: "border-block"
	}
};
var property = {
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
		"border-bottom",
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
		"border-inline-width",
		"border-left",
		"border-right",
		"border-top"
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
	"flex-flow": [
		"all",
		"-webkit-box-direction",
		"-webkit-box-lines",
		"-webkit-flex-direction",
		"-webkit-flex-flow",
		"-webkit-flex-wrap"
	],
	"scroll-timeline": [
		"all"
	],
	container: [
		"all"
	],
	flex: [
		"all",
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
		"animation-trigger"
	],
	"text-emphasis": [
		"all"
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
	font: [
		"all",
		"-webkit-font-feature-settings",
		"font-feature-settings",
		"font-kerning",
		"font-language-override",
		"font-optical-sizing",
		"font-size-adjust",
		"font-variant-alternates",
		"font-variant-caps",
		"font-variant-east-asian",
		"font-variant-emoji",
		"font-variant-ligatures",
		"font-variant-numeric",
		"font-variant-position",
		"font-variation-settings",
		"font-width"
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
	"grid-area": [
		"all",
		"-ms-grid-column",
		"-ms-grid-column-span",
		"-ms-grid-row",
		"-ms-grid-row-span"
	],
	"grid-template": [
		"all",
		"-ms-grid-columns",
		"-ms-grid-rows",
		"grid"
	]
};
var config = {
	properties: properties,
	map: map,
	property: property,
	overrides: overrides
};

export { config as default, map, overrides, properties, property };
