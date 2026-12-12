import { AndroidConfig } from '@expo/config-plugins';
import {
  removeLegacyBuildGradleConfig,
  resolveModels,
  setGradleProperties,
  setMlKitDependencies,
  setPodfileProperties,
} from '../index';

type AndroidManifest = AndroidConfig.Manifest.AndroidManifest;
type PropertiesItem = AndroidConfig.Properties.PropertiesItem;

const MLKIT_DEPENDENCIES = 'com.google.mlkit.vision.DEPENDENCIES';

describe('resolveModels', () => {
  it('defaults to every model', () => {
    expect(resolveModels()).toEqual([
      'latin',
      'chinese',
      'devanagari',
      'japanese',
      'korean',
    ]);
  });

  it('expands "all"', () => {
    expect(resolveModels(['all'])).toHaveLength(5);
  });

  it('always includes latin and keeps a stable order', () => {
    expect(resolveModels(['korean', 'chinese'])).toEqual([
      'latin',
      'chinese',
      'korean',
    ]);
    expect(resolveModels([])).toEqual(['latin']);
  });

  it('normalizes case and whitespace', () => {
    expect(resolveModels([' Chinese ', 'LATIN'])).toEqual(['latin', 'chinese']);
  });

  it('rejects unknown models', () => {
    expect(() => resolveModels(['latin', 'arabic'])).toThrow(
      /Unknown ocrModels value\(s\): arabic/
    );
  });
});

describe('setPodfileProperties', () => {
  const podfile = "platform :ios, '15.5'\n";

  it('writes lowercase model names that the podspec understands', () => {
    const result = setPodfileProperties(podfile, {
      ocrModels: ['chinese', 'japanese'],
    });
    expect(result).toContain(
      "$ReactNativeOcrSubspecs = ['latin', 'chinese', 'japanese']"
    );
    expect(result.endsWith(podfile)).toBe(true);
  });

  it('replaces an existing block instead of adding another one', () => {
    const once = setPodfileProperties(podfile, { ocrModels: ['chinese'] });
    const twice = setPodfileProperties(once, { ocrModels: ['korean'] });
    expect(twice.match(/\$ReactNativeOcrSubspecs/g)).toHaveLength(1);
    expect(twice).toContain("$ReactNativeOcrSubspecs = ['latin', 'korean']");
  });

  it('upgrades the capitalized block written by earlier versions', () => {
    const legacy =
      "# --- RN-MLKIT-OCR CONFIG ---\n$ReactNativeOcrSubspecs = ['Latin', 'Chinese', 'latin']\n# --- END RN-MLKIT-OCR CONFIG ---\n\n" +
      podfile;
    expect(setPodfileProperties(legacy, { ocrModels: ['chinese'] })).toBe(
      "# --- RN-MLKIT-OCR CONFIG ---\n$ReactNativeOcrSubspecs = ['latin', 'chinese']\n# --- END RN-MLKIT-OCR CONFIG ---\n\n" +
        podfile
    );
  });
});

describe('setGradleProperties', () => {
  const valueOf = (items: PropertiesItem[], key: string) =>
    items.find((p) => p.type === 'property' && p.key === key);

  it('adds the options with defaults', () => {
    const result = setGradleProperties([], {});
    expect(valueOf(result, 'RnMlkitOcr_ocrModels')).toMatchObject({
      value: 'latin,chinese,devanagari,japanese,korean',
    });
    expect(valueOf(result, 'RnMlkitOcr_ocrUseBundled')).toMatchObject({
      value: 'false',
    });
  });

  it('updates existing entries in place', () => {
    const items: PropertiesItem[] = [
      { type: 'property', key: 'org.gradle.jvmargs', value: '-Xmx2048m' },
      { type: 'property', key: 'RnMlkitOcr_ocrModels', value: '["all"]' },
      { type: 'property', key: 'RnMlkitOcr_ocrUseBundled', value: 'false' },
    ];
    const result = setGradleProperties(items, {
      ocrModels: ['japanese'],
      ocrUseBundled: true,
    });
    expect(result).toHaveLength(3);
    expect(valueOf(result, 'RnMlkitOcr_ocrModels')).toMatchObject({
      value: 'latin,japanese',
    });
    expect(valueOf(result, 'RnMlkitOcr_ocrUseBundled')).toMatchObject({
      value: 'true',
    });
  });
});

describe('removeLegacyBuildGradleConfig', () => {
  const block = (indent: string) =>
    `${indent}// --- RN-MLKIT-OCR CONFIG START ---\n` +
    `${indent}ocrModels = ["all"]\n` +
    `${indent}ocrUseBundled = false\n` +
    `${indent}// --- RN-MLKIT-OCR CONFIG END ---\n`;

  const modernTemplate =
    'buildscript {\n' +
    '  repositories {\n' +
    '    google()\n' +
    '  }\n' +
    '  dependencies {\n' +
    "    classpath('com.android.tools.build:gradle')\n" +
    '  }\n' +
    '}\n\n' +
    'apply plugin: "expo-root-project"\n';

  it('removes the buildscript wrapper appended by <= 0.3.1', () => {
    const legacy =
      modernTemplate +
      '\nbuildscript {\n    ext {\n' +
      block('        ') +
      '  \n    }\n}\n';
    const result = removeLegacyBuildGradleConfig(legacy);
    expect(result).not.toContain('ocrModels');
    expect(result.match(/buildscript/g)).toHaveLength(1);
    expect(result).toContain("classpath('com.android.tools.build:gradle')");
  });

  it('removes the top-level ext block appended by #5', () => {
    const legacy = modernTemplate + '\next {\n' + block('    ') + '}\n';
    const result = removeLegacyBuildGradleConfig(legacy);
    expect(result).not.toContain('ocrModels');
    expect(result).not.toMatch(/^ext\s*\{/m);
    expect(result).toContain('apply plugin: "expo-root-project"');
  });

  it("removes only the block from the project's own ext and buildscript", () => {
    const project =
      'buildscript {\n' +
      '    ext {\n' +
      block('        ') +
      "        buildToolsVersion = '35.0.0'\n" +
      '    }\n' +
      '    repositories {\n' +
      '        google()\n' +
      '    }\n' +
      '    dependencies {\n' +
      "        classpath('com.android.tools.build:gradle')\n" +
      '    }\n' +
      '}\n';
    const result = removeLegacyBuildGradleConfig(project);
    expect(result).not.toContain('ocrModels');
    expect(result).toContain("buildToolsVersion = '35.0.0'");
    expect(result).toContain('google()');
    expect(result).toContain("classpath('com.android.tools.build:gradle')");
  });

  it('leaves files without plugin config untouched', () => {
    expect(removeLegacyBuildGradleConfig(modernTemplate)).toBe(modernTemplate);
  });
});

describe('setMlKitDependencies', () => {
  const manifestWith = (
    metaData?: Record<string, string>
  ): AndroidManifest => ({
    manifest: {
      $: { 'xmlns:android': 'http://schemas.android.com/apk/res/android' },
      queries: [],
      application: [
        {
          '$': { 'android:name': '.MainApplication' },
          'meta-data': metaData
            ? Object.entries(metaData).map(([name, value]) => ({
                $: { 'android:name': name, 'android:value': value },
              }))
            : undefined,
        },
      ],
    },
  });
  const dependenciesOf = (manifest: AndroidManifest) =>
    AndroidConfig.Manifest.getMainApplicationMetaDataValue(
      manifest,
      MLKIT_DEPENDENCIES
    );

  it('lists every selected model for unbundled models', () => {
    const result = setMlKitDependencies(manifestWith(), {
      ocrModels: ['chinese', 'korean'],
    });
    expect(dependenciesOf(result)).toBe('ocr,ocr_chinese,ocr_korean');
  });

  it('does not add the meta-data for bundled models', () => {
    const result = setMlKitDependencies(manifestWith(), {
      ocrUseBundled: true,
    });
    expect(dependenciesOf(result)).toBeNull();
  });

  it('removes stale OCR entries when switching to bundled models', () => {
    const result = setMlKitDependencies(
      manifestWith({ [MLKIT_DEPENDENCIES]: 'ocr' }),
      { ocrUseBundled: true }
    );
    expect(dependenciesOf(result)).toBeNull();
  });

  it('keeps other ML Kit dependencies', () => {
    const result = setMlKitDependencies(
      manifestWith({ [MLKIT_DEPENDENCIES]: 'barcode,ocr,ocr_japanese' }),
      { ocrModels: ['chinese'] }
    );
    expect(dependenciesOf(result)).toBe('barcode,ocr,ocr_chinese');

    const bundled = setMlKitDependencies(
      manifestWith({ [MLKIT_DEPENDENCIES]: 'barcode,ocr' }),
      { ocrUseBundled: true }
    );
    expect(dependenciesOf(bundled)).toBe('barcode');
  });
});
