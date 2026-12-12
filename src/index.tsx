import RnMlkitOcr from './NativeRnMlkitOcr';

export interface OcrFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OcrElement {
  text: string;
  frame: OcrFrame;
}

export interface OcrLine {
  text: string;
  frame: OcrFrame;
  elements: OcrElement[];
}

export interface OcrBlock {
  text: string;
  frame: OcrFrame;
  lines: OcrLine[];
}

export interface OcrResult {
  text: string;
  blocks: OcrBlock[];
}

export type DetectorType =
  | 'latin'
  | 'chinese'
  | 'devanagari'
  | 'japanese'
  | 'korean';

const DETECTOR_TYPES: readonly DetectorType[] = [
  'latin',
  'chinese',
  'devanagari',
  'japanese',
  'korean',
];

export type OcrErrorCode = 'ERR_INVALID_DETECTOR' | 'ERR_MODEL_NOT_AVAILABLE';

function ocrError(code: OcrErrorCode, message: string): Error {
  return Object.assign(new Error(message), { code });
}

// The installed models are fixed at build time, so the native answer is
// cached after the first successful call.
let availableLanguages: Promise<DetectorType[]> | undefined;

export function getAvailableLanguages(): Promise<DetectorType[]> {
  const request =
    availableLanguages ??
    RnMlkitOcr.getAvailableLanguages().catch((error: unknown) => {
      availableLanguages = undefined;
      throw error;
    });
  availableLanguages = request;
  return request;
}

/**
 * Recognizes text in an image. Rejects with `ERR_INVALID_DETECTOR` for an
 * unknown detector type and with `ERR_MODEL_NOT_AVAILABLE` when the model was
 * not included in the build, instead of falling back to Latin.
 */
export async function recognizeText(
  imageUri: string,
  detectorType: DetectorType = 'latin'
): Promise<OcrResult> {
  if (!DETECTOR_TYPES.includes(detectorType)) {
    throw ocrError(
      'ERR_INVALID_DETECTOR',
      `Unknown detectorType "${String(detectorType)}". ` +
        `Supported values: ${DETECTOR_TYPES.join(', ')}.`
    );
  }
  const available = await getAvailableLanguages();
  if (!available.includes(detectorType)) {
    throw ocrError(
      'ERR_MODEL_NOT_AVAILABLE',
      `The ${detectorType} model is not included in this build. ` +
        `Add it to ocrModels. Available: ${available.join(', ')}.`
    );
  }
  return RnMlkitOcr.recognizeText(imageUri, {
    detectorType,
  }) as Promise<OcrResult>;
}

export interface MlkitOcrModule {
  recognizeText: (
    imageUri: string,
    detectorType?: DetectorType
  ) => Promise<OcrResult>;
  getAvailableLanguages: () => Promise<DetectorType[]>;
}

const MlkitOcr: MlkitOcrModule = {
  recognizeText,
  getAvailableLanguages,
};

export default MlkitOcr;
