import {
  AndroidConfig,
  withAndroidManifest,
  withGradleProperties,
  withPodfile,
  withProjectBuildGradle,
} from '@expo/config-plugins';
import type { ConfigPlugin } from '@expo/config-plugins';

type AndroidManifest = AndroidConfig.Manifest.AndroidManifest;
type PropertiesItem = AndroidConfig.Properties.PropertiesItem;

export interface Props {
  ocrModels?: string[];
  ocrUseBundled?: boolean;
}

export const ALL_MODELS = [
  'latin',
  'chinese',
  'devanagari',
  'japanese',
  'korean',
] as const;
export type OcrModel = (typeof ALL_MODELS)[number];

const GRADLE_MODELS_KEY = 'RnMlkitOcr_ocrModels';
const GRADLE_BUNDLED_KEY = 'RnMlkitOcr_ocrUseBundled';
const MLKIT_DEPENDENCIES_KEY = 'com.google.mlkit.vision.DEPENDENCIES';

// Values for the com.google.mlkit.vision.DEPENDENCIES meta-data, which tells
// Google Play services to download unbundled models at install time.
const MODEL_DEPENDENCY: Record<OcrModel, string> = {
  latin: 'ocr',
  chinese: 'ocr_chinese',
  devanagari: 'ocr_devanagari',
  japanese: 'ocr_japanese',
  korean: 'ocr_korean',
};

const GRADLE_MARKER_START = '// --- RN-MLKIT-OCR CONFIG START ---';
const GRADLE_MARKER_END = '// --- RN-MLKIT-OCR CONFIG END ---';
const PODFILE_MARKER_START = '# --- RN-MLKIT-OCR CONFIG ---';
const PODFILE_MARKER_END = '# --- END RN-MLKIT-OCR CONFIG ---';

/**
 * Normalizes the `ocrModels` option. Defaults to every model, accepts `'all'`,
 * rejects unknown names and always includes `latin`, which the native modules
 * depend on.
 */
export function resolveModels(ocrModels?: string[]): OcrModel[] {
  if (!ocrModels) {
    return [...ALL_MODELS];
  }
  const requested = ocrModels.map((m) => m.trim().toLowerCase());
  if (requested.includes('all')) {
    return [...ALL_MODELS];
  }
  const unknown = requested.filter(
    (m) => !(ALL_MODELS as readonly string[]).includes(m)
  );
  if (unknown.length > 0) {
    throw new Error(
      `[rn-mlkit-ocr] Unknown ocrModels value(s): ${unknown.join(', ')}. ` +
        `Supported values: ${ALL_MODELS.join(', ')}, all.`
    );
  }
  return ALL_MODELS.filter((m) => m === 'latin' || requested.includes(m));
}

/**
 * Writes the Android configuration to gradle.properties, where
 * android/build.gradle reads it from.
 */
export function setGradleProperties(
  properties: PropertiesItem[],
  props: Props
): PropertiesItem[] {
  const values: Record<string, string> = {
    [GRADLE_MODELS_KEY]: resolveModels(props.ocrModels).join(','),
    [GRADLE_BUNDLED_KEY]: String(props.ocrUseBundled ?? false),
  };

  for (const [key, value] of Object.entries(values)) {
    const item = properties.find((p) => p.type === 'property' && p.key === key);
    if (item && item.type === 'property') {
      item.value = value;
    } else {
      properties.push({ type: 'property', key, value });
    }
  }
  return properties;
}

/**
 * Removes the config that earlier plugin versions wrote into the root
 * build.gradle. Values there take precedence over gradle.properties, so they
 * would otherwise keep overriding the current options. Only the marked block
 * is touched, never the project's own buildscript or ext content.
 */
export function removeLegacyBuildGradleConfig(buildGradle: string): string {
  const block = `${escapeRegExp(GRADLE_MARKER_START)}[\\s\\S]*?${escapeRegExp(
    GRADLE_MARKER_END
  )}`;
  const standaloneBuildscript = new RegExp(
    `\\n*buildscript\\s*\\{\\s*ext\\s*\\{\\s*${block}\\s*\\}\\s*\\}\\n?`,
    'g'
  );
  const standaloneExt = new RegExp(
    `\\n*ext\\s*\\{\\s*${block}\\s*\\}\\n?`,
    'g'
  );
  const insertedBlock = new RegExp(`\\n?[ \\t]*${block}[ \\t]*\\n?`, 'g');

  return (
    buildGradle
      // `buildscript { ext { <block> } }` appended by versions <= 0.3.1.
      .replace(standaloneBuildscript, '\n')
      // Top-level `ext { <block> }` appended by the unreleased #5 change.
      .replace(standaloneExt, '\n')
      // Block inserted into the project's own `ext { ... }`.
      .replace(insertedBlock, '\n')
  );
}

/**
 * Sets the com.google.mlkit.vision.DEPENDENCIES meta-data for unbundled
 * models, keeping any non-OCR ML Kit dependencies already listed. Bundled
 * models ship inside the app, so the OCR entries are removed in that case.
 */
export function setMlKitDependencies(
  manifest: AndroidManifest,
  props: Props
): AndroidManifest {
  const mainApplication =
    AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
  const existing =
    AndroidConfig.Manifest.getMainApplicationMetaDataValue(
      manifest,
      MLKIT_DEPENDENCIES_KEY
    ) ?? '';

  const otherDependencies = existing
    .split(',')
    .map((d) => d.trim())
    .filter((d) => d !== '' && !/^ocr(_|$)/.test(d));
  const ocrDependencies = props.ocrUseBundled
    ? []
    : resolveModels(props.ocrModels).map((m) => MODEL_DEPENDENCY[m]);
  const dependencies = [...otherDependencies, ...ocrDependencies];

  if (dependencies.length > 0) {
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      mainApplication,
      MLKIT_DEPENDENCIES_KEY,
      dependencies.join(',')
    );
  } else {
    AndroidConfig.Manifest.removeMetaDataItemFromMainApplication(
      mainApplication,
      MLKIT_DEPENDENCIES_KEY
    );
  }
  return manifest;
}

/**
 * Sets `$ReactNativeOcrSubspecs`, which RnMlkitOcr.podspec reads to pick the
 * ML Kit pods.
 */
export function setPodfileProperties(podfile: string, props: Props): string {
  const models = resolveModels(props.ocrModels);
  const config =
    `${PODFILE_MARKER_START}\n` +
    `$ReactNativeOcrSubspecs = [${models.map((m) => `'${m}'`).join(', ')}]\n` +
    PODFILE_MARKER_END;

  const existing = new RegExp(
    `${escapeRegExp(PODFILE_MARKER_START)}[\\s\\S]*?${escapeRegExp(
      PODFILE_MARKER_END
    )}`
  );
  if (existing.test(podfile)) {
    return podfile.replace(existing, config);
  }
  return `${config}\n\n${podfile}`;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const withMlKitConfig: ConfigPlugin<Props | void> = (config, props) => {
  const options: Props = props ?? {};
  // Validate up front so a typo fails prebuild with a clear message.
  resolveModels(options.ocrModels);

  config = withProjectBuildGradle(config, (gradleConfig) => {
    if (gradleConfig.modResults.language === 'groovy') {
      gradleConfig.modResults.contents = removeLegacyBuildGradleConfig(
        gradleConfig.modResults.contents
      );
    }
    return gradleConfig;
  });

  config = withGradleProperties(config, (gradlePropsConfig) => {
    gradlePropsConfig.modResults = setGradleProperties(
      gradlePropsConfig.modResults,
      options
    );
    return gradlePropsConfig;
  });

  config = withAndroidManifest(config, (manifestConfig) => {
    manifestConfig.modResults = setMlKitDependencies(
      manifestConfig.modResults,
      options
    );
    return manifestConfig;
  });

  config = withPodfile(config, (podfileConfig) => {
    podfileConfig.modResults.contents = setPodfileProperties(
      podfileConfig.modResults.contents,
      options
    );
    return podfileConfig;
  });

  return config;
};

export default withMlKitConfig;
