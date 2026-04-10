export type PageExtractResult = {
  bg: string;
  color: string;
  fontFamily: string;
  fontSize: string;
  h1Font: string | null;
  h1Size: string | null;
  h1LetterSpacing: string | null;
  h2Size: string | null;
  linkColor: string | null;
  inputSurfaceRgb: string | null;
  pSize: string | null;
  spacingSamples: number[];
  shapeRadii: number[];
  shapeButtonRadii: number[];
  shapeInputRadii: number[];
  shapeShadows: string[];
  uppercaseButtons: number;
  buttonCount: number;
  imgSrcs: string[];
};

export function extractPageStyleAndShape(): PageExtractResult;
