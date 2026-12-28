export type SignVariant = "asl" | "fsl";

export type FingerState = "up" | "bent" | "closed" | "side" | "crossed";

export interface HandPosture {
  readonly thumb: FingerState;
  readonly index: FingerState;
  readonly middle: FingerState;
  readonly ring: FingerState;
  readonly pinky: FingerState;
  readonly motion?: "arc" | "wave" | "trace" | "tilt";
}

export interface SignGlyphEntry {
  readonly glyph: string;
  readonly aslCue: string;
  readonly fslCue: string;
  readonly posture: HandPosture;
  readonly fslOnly?: boolean;
  readonly regionalNote?: string;
}

export const SIGN_ALPHABET: readonly SignGlyphEntry[] = [
  {
    glyph: "A",
    aslCue: "Closed fist, thumb pressed upright beside index knuckle.",
    fslCue: "Closed fist, thumb resting vertically along index side.",
    posture: { thumb: "up", index: "closed", middle: "closed", ring: "closed", pinky: "closed" },
  },
  {
    glyph: "B",
    aslCue: "Four fingers straight and together; thumb folded across palm.",
    fslCue: "Flat upright palm, four fingers joined, thumb tucked inward.",
    posture: { thumb: "closed", index: "up", middle: "up", ring: "up", pinky: "up" },
  },
  {
    glyph: "C",
    aslCue: "Curved hand forming a clean C silhouette.",
    fslCue: "All fingers and thumb arched into a cupped C arc.",
    posture: { thumb: "bent", index: "bent", middle: "bent", ring: "bent", pinky: "bent" },
  },
  {
    glyph: "D",
    aslCue: "Index points up; middle, ring, pinky touch thumb tip in an O.",
    fslCue: "Index extended vertically; remaining fingers meet thumb tip.",
    posture: { thumb: "bent", index: "up", middle: "bent", ring: "bent", pinky: "bent" },
  },
  {
    glyph: "E",
    aslCue: "Fingertips curled down toward thumb across lower palm.",
    fslCue: "Four fingertips bent tightly over tucked thumb; compact profile.",
    posture: { thumb: "closed", index: "bent", middle: "bent", ring: "bent", pinky: "bent" },
    regionalNote: "FSL signers frequently keep fingertips resting directly atop the thumb ridge.",
  },
  {
    glyph: "F",
    aslCue: "Thumb and index form a circle; outer three fingers spread upward.",
    fslCue: "Index-thumb pinch ring with middle, ring, and pinky fanned upright.",
    posture: { thumb: "bent", index: "bent", middle: "up", ring: "up", pinky: "up" },
  },
  {
    glyph: "G",
    aslCue: "Index and thumb extended horizontally parallel, palm inward.",
    fslCue: "Horizontal index pointing sideways with thumb parallel below.",
    posture: { thumb: "side", index: "side", middle: "closed", ring: "closed", pinky: "closed" },
  },
  {
    glyph: "H",
    aslCue: "Index and middle fingers extended sideways together.",
    fslCue: "Index and middle held horizontally joined, palm facing signer.",
    posture: { thumb: "closed", index: "side", middle: "side", ring: "closed", pinky: "closed" },
  },
  {
    glyph: "I",
    aslCue: "Pinky raised straight; other fingers curled into fist.",
    fslCue: "Little finger extended vertically from a closed palm.",
    posture: { thumb: "closed", index: "closed", middle: "closed", ring: "closed", pinky: "up" },
  },
  {
    glyph: "J",
    aslCue: "Start from I handshape and trace a J scoop with the pinky.",
    fslCue: "Pinky extended as in I, curving downward then up in a J arc.",
    posture: { thumb: "closed", index: "closed", middle: "closed", ring: "closed", pinky: "up", motion: "arc" },
  },
  {
    glyph: "K",
    aslCue: "Index and middle split in V; thumb wedged between knuckles.",
    fslCue: "Index upright, middle angled forward, thumb pressed against middle base.",
    posture: { thumb: "up", index: "up", middle: "up", ring: "closed", pinky: "closed" },
  },
  {
    glyph: "L",
    aslCue: "Index upright and thumb extended horizontally at 90 degrees.",
    fslCue: "Right-angle L formed by vertical index and extended thumb.",
    posture: { thumb: "side", index: "up", middle: "closed", ring: "closed", pinky: "closed" },
  },
  {
    glyph: "M",
    aslCue: "Three fingers draped over thumb tucked between ring and pinky.",
    fslCue: "Index, middle, and ring folded over tucked thumb; pinky closed.",
    posture: { thumb: "closed", index: "bent", middle: "bent", ring: "bent", pinky: "closed" },
  },
  {
    glyph: "N",
    aslCue: "Index and middle draped over thumb tucked beneath them.",
    fslCue: "Two fingers folded across thumb; ring and pinky closed.",
    posture: { thumb: "closed", index: "bent", middle: "bent", ring: "closed", pinky: "closed" },
  },
  {
    glyph: "Ñ",
    aslCue: "Not part of standard English ASL alphabet.",
    fslCue: "Form N handshape and add a brisk horizontal tilde shake.",
    posture: { thumb: "closed", index: "bent", middle: "bent", ring: "closed", pinky: "closed", motion: "wave" },
    fslOnly: true,
    regionalNote: "FSL native letter representing Filipino / Spanish enye (N + shake).",
  },
  {
    glyph: "NG",
    aslCue: "Spelled sequentially as N then G in ASL.",
    fslCue: "Compact FSL transition from N into sideways G for the Filipino NG digraph.",
    posture: { thumb: "side", index: "side", middle: "bent", ring: "closed", pinky: "closed", motion: "tilt" },
    fslOnly: true,
    regionalNote: "Used extensively in Tagalog / Filipino vocabulary (e.g., NGAYON, MGA).",
  },
  {
    glyph: "O",
    aslCue: "All fingertips curved forward to meet thumb in a closed ring.",
    fslCue: "Fingers and thumb arched together into a tight O oval.",
    posture: { thumb: "bent", index: "bent", middle: "bent", ring: "bent", pinky: "bent" },
  },
  {
    glyph: "P",
    aslCue: "K handshape tilted downward so middle finger points down.",
    fslCue: "Downward-angled K handshape with thumb bracing middle finger.",
    posture: { thumb: "side", index: "side", middle: "bent", ring: "closed", pinky: "closed", motion: "tilt" },
  },
  {
    glyph: "Q",
    aslCue: "G handshape rotated downward pointing toward ground.",
    fslCue: "Index and thumb pointing straight down, parallel.",
    posture: { thumb: "bent", index: "bent", middle: "closed", ring: "closed", pinky: "closed", motion: "tilt" },
  },
  {
    glyph: "R",
    aslCue: "Index and middle fingers crossed upright; others curled.",
    fslCue: "Middle finger crossed behind index; ring and pinky closed.",
    posture: { thumb: "closed", index: "crossed", middle: "crossed", ring: "closed", pinky: "closed" },
  },
  {
    glyph: "S",
    aslCue: "Closed fist with thumb wrapped across the front of curled fingers.",
    fslCue: "Tight fist with thumb crossing horizontally over index and middle.",
    posture: { thumb: "side", index: "closed", middle: "closed", ring: "closed", pinky: "closed" },
  },
  {
    glyph: "T",
    aslCue: "Thumb tucked upward between index and middle fingers.",
    fslCue: "Closed fist with thumb tip peeking between index and middle knuckles.",
    posture: { thumb: "up", index: "bent", middle: "closed", ring: "closed", pinky: "closed" },
    regionalNote: "Keep thumb visible between index and middle to distinguish from A and S.",
  },
  {
    glyph: "U",
    aslCue: "Index and middle fingers extended upright and pressed together.",
    fslCue: "Two upright joined fingers; thumb holds ring and pinky closed.",
    posture: { thumb: "closed", index: "up", middle: "up", ring: "closed", pinky: "closed" },
  },
  {
    glyph: "V",
    aslCue: "Index and middle fingers extended upright and separated in V.",
    fslCue: "Spread two-finger V held upright with palm forward.",
    posture: { thumb: "closed", index: "up", middle: "up", ring: "closed", pinky: "closed" },
  },
  {
    glyph: "W",
    aslCue: "Index, middle, and ring fingers fanned upward; thumb holds pinky.",
    fslCue: "Three central fingers extended upright in W; pinky held down.",
    posture: { thumb: "closed", index: "up", middle: "up", ring: "up", pinky: "closed" },
  },
  {
    glyph: "X",
    aslCue: "Index finger hooked like a claw; remaining fingers closed.",
    fslCue: "Bent index hook raised from a closed fist.",
    posture: { thumb: "closed", index: "bent", middle: "closed", ring: "closed", pinky: "closed" },
  },
  {
    glyph: "Y",
    aslCue: "Thumb and pinky extended wide; middle three fingers folded.",
    fslCue: "Shaka-like silhouette with thumb and pinky stretched outward.",
    posture: { thumb: "side", index: "closed", middle: "closed", ring: "closed", pinky: "up" },
  },
  {
    glyph: "Z",
    aslCue: "Index extended, tracing a sharp Z path in the air.",
    fslCue: "Single extended index sketching a horizontal-diagonal-horizontal Z.",
    posture: { thumb: "closed", index: "up", middle: "closed", ring: "closed", pinky: "closed", motion: "trace" },
  },
];

export function getAlphabetForVariant(variant: SignVariant): readonly SignGlyphEntry[] {
  if (variant === "fsl") {
    return SIGN_ALPHABET;
  }
  return SIGN_ALPHABET.filter((entry) => !entry.fslOnly);
}

export function tokenizeForFingerspelling(
  word: string,
  variant: SignVariant
): readonly SignGlyphEntry[] {
  const upper = word.normalize("NFC").toUpperCase();
  const alphabet = getAlphabetForVariant(variant);
  const byGlyph = new Map(alphabet.map((entry) => [entry.glyph, entry]));
  const result: SignGlyphEntry[] = [];

  let i = 0;
  while (i < upper.length) {
    if (variant === "fsl" && upper.slice(i, i + 2) === "NG") {
      const ng = byGlyph.get("NG");
      if (ng) {
        result.push(ng);
        i += 2;
        continue;
      }
    }
    const ch = upper[i];
    if (ch) {
      const match = byGlyph.get(ch);
      if (match) {
        result.push(match);
      }
    }
    i += 1;
  }

  return result;
}
