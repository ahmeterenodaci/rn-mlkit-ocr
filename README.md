# rn-mlkit-ocr

A powerful React Native OCR (Optical Character Recognition) module powered by Google ML Kit. Supports multiple languages and scripts with selective model loading for optimized app size.

## Features

- 🌍 **Multi-language support**: Latin, Chinese, Devanagari, Japanese, and Korean scripts
- 📦 **Selective model loading**: Include only the languages you need to minimize app size
- ⚡ **High performance**: Powered by Google ML Kit's on-device text recognition
- 🔄 **Flexible deployment**: Choose between bundled models (offline) or unbundled models (download on demand)
- 📱 **Cross-platform**: Works on both iOS and Android

<table>
	<tr>
		<td>
			Don't forget to hit the star ⭐ button
		</td>
	</tr>
</table>

## Requirements

- iOS 15.5+ on a physical device (ML Kit does not support the iOS simulator)
- Android API 24+

## Installation

```bash
npm install rn-mlkit-ocr
# or
yarn add rn-mlkit-ocr
```

### iOS Setup

Run pod install:

```bash
cd ios && pod install
```

### Android Setup

No additional setup required for Android.

## Configuration

### Selecting OCR Models

By default, all language models are included. To optimize your app size, you can specify which models to include.

#### For Expo Projects

This library contains native code, so it doesn't work in Expo Go. Use a [development build](https://docs.expo.dev/develop/development-builds/introduction/) and add the plugin to your `app.json` or `app.config.js`:

```json
{
  "expo": {
    "plugins": [
      [
        "rn-mlkit-ocr",
        {
          "ocrModels": ["latin", "chinese", "devanagari", "japanese", "korean"],
          "ocrUseBundled": true
        }
      ]
    ]
  }
}
```

#### For React Native CLI Projects

##### Android

Add the following to your `android/gradle.properties` file:

```properties
RnMlkitOcr_ocrModels=latin,chinese,devanagari,japanese,korean
RnMlkitOcr_ocrUseBundled=true
```

Setting `ocrModels` and `ocrUseBundled` in the `ext { ... }` block of `android/build.gradle` is still supported and takes precedence over `gradle.properties`.

If you use unbundled models (`ocrUseBundled = false`), you can let Google Play services download them when the app is installed instead of on first use. Add this to the `<application>` element of `android/app/src/main/AndroidManifest.xml`, listing the models you selected (`ocr` is Latin; the others are `ocr_chinese`, `ocr_devanagari`, `ocr_japanese`, `ocr_korean`):

```xml
<meta-data
  android:name="com.google.mlkit.vision.DEPENDENCIES"
  android:value="ocr,ocr_chinese" />
```

The Expo plugin adds this automatically.

##### iOS

Add the following to your `ios/Podfile` before the `use_react_native!` call:

```ruby
# --- RN-MLKIT-OCR CONFIG ---
$ReactNativeOcrSubspecs = ['latin', 'chinese', 'devanagari', 'japanese', 'korean']
# --- END RN-MLKIT-OCR CONFIG ---
```

### Configuration Options

- **`ocrModels`**: Array of language models to include
  - Available options: `'latin'`, `'chinese'`, `'devanagari'`, `'japanese'`, `'korean'`, or `'all'`
  - Default: `['all']`
  - `'latin'` is always included, because the native module depends on it.
  - Unknown values fail the build with an error.
- **`ocrUseBundled`** (Android only): Whether to use bundled models
  - `true`: Models are bundled with the app (larger app size, works offline immediately)
  - `false`: Models are downloaded by Google Play services (smaller app size, requires internet before first use)
  - Default: `false`

## Usage

### Basic Text Recognition

```typescript
import MlkitOcr from 'rn-mlkit-ocr';

const imageUri = 'file:///path/to/image.jpg'; // Local image or link

try {
  const result = await MlkitOcr.recognizeText(imageUri);
  console.log('Recognized text:', result.text);

  // Access detailed information
  result.blocks.forEach((block) => {
    console.log('Block:', block.text);
    block.lines.forEach((line) => {
      console.log('  Line:', line.text);
      line.elements.forEach((element) => {
        console.log('    Element:', element.text);
      });
    });
  });
} catch (error) {
  console.error('OCR Error:', error);
}
```

### Using Specific Language Models

```typescript
import MlkitOcr from 'rn-mlkit-ocr';

// Recognize Chinese text
const chineseResult = await MlkitOcr.recognizeText(imageUri, 'chinese');

// Recognize Japanese text
const japaneseResult = await MlkitOcr.recognizeText(imageUri, 'japanese');
```

### Getting Available Languages

```typescript
import MlkitOcr from 'rn-mlkit-ocr';

const languages = await MlkitOcr.getAvailableLanguages();
console.log('Available languages:', languages);
// e.g. ['latin', 'chinese', 'devanagari', 'japanese', 'korean'], depending on ocrModels
```

## API Reference

### `recognizeText(imageUri: string, detectorType?: DetectorType): Promise<OcrResult>`

Performs OCR on the specified image.

**Parameters:**

- `imageUri`: Path to the image: a file path or `file://` URI, an HTTP/HTTPS URL, or a `content://` URI (Android only)
- `detectorType`: Optional language detector type (`'latin'`, `'chinese'`, `'devanagari'`, `'japanese'`, `'korean'`). Defaults to `'latin'`

**Returns:** Promise resolving to `OcrResult`

**Errors:** the promise rejects with an `Error` whose `code` is one of:

- `ERR_INVALID_DETECTOR`: `detectorType` is not one of the values above.
- `ERR_MODEL_NOT_AVAILABLE`: the model for `detectorType` was not included in `ocrModels`.
- `ERR_IMAGE`: the image could not be loaded. On Android, the message includes the reason.
- `ERR_OCR`: text recognition failed.

### `getAvailableLanguages(): Promise<DetectorType[]>`

Returns the list of language models available in the app based on your configuration.

**Returns:** Promise resolving to array of detector types

### Types

```typescript
interface OcrResult {
  text: string; // Full recognized text
  blocks: OcrBlock[]; // Text blocks
}

interface OcrBlock {
  text: string;
  frame: OcrFrame;
  lines: OcrLine[];
}

interface OcrLine {
  text: string;
  frame: OcrFrame;
  elements: OcrElement[];
}

interface OcrElement {
  text: string;
  frame: OcrFrame;
}

interface OcrFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

type DetectorType = 'latin' | 'chinese' | 'devanagari' | 'japanese' | 'korean';
```

## Supported Languages & Scripts

For a complete list of supported languages, see [Google ML Kit Text Recognition Languages](https://developers.google.com/ml-kit/vision/text-recognition/v2/languages).

## Example App

Check out the example app in the `example/` directory for a complete working implementation.

```bash
cd example
yarn install

# For iOS (on a physical device, see "iOS: Simulator" below)
cd ios && pod install && cd ..
yarn ios --device

# For Android
yarn android
```

## Troubleshooting

### iOS: Deployment Target Error

If you encounter this error when running `pod install`:

```
command `pod install` failed.

└─ Cause: CocoaPods could not find compatible versions for pod "RnMlkitOcr":
  In Podfile:
    RnMlkitOcr (from `../node_modules/rn-mlkit-ocr`)

Specs satisfying the `RnMlkitOcr (from `../node_modules/rn-mlkit-ocr`)`
dependency were found, but they required a higher minimum deployment target.
```

**Cause:** This package requires iOS 15.5 or higher as minimum deployment target.

**Solution 1: For Expo Projects (Recommended)**

Install and configure `expo-build-properties`:

```bash
npx expo install expo-build-properties
```

Add to your `app.json` or `app.config.js`:

```json
{
  "expo": {
    "plugins": [
      [
        "expo-build-properties",
        {
          "ios": {
            "deploymentTarget": "15.5"
          }
        }
      ]
    ]
  }
}
```

**Solution 2: For React Native CLI Projects**

Update your `ios/Podfile`:

```ruby
platform :ios, '15.5'  # Update this line
```

Then run:

```bash
cd ios && pod install
```

### iOS: Simulator

ML Kit does not ship arm64 simulator binaries, so the iOS simulator is not supported. Use a physical device to run and test OCR on iOS.

The ML Kit pods already exclude arm64 for simulator builds (`EXCLUDED_ARCHS[sdk=iphonesimulator*] = arm64`), so you don't need to add this to your Podfile. Because of this, a simulator build on Apple Silicon is x86_64 only, and recent iOS simulator runtimes run arm64 apps only, so the app can't be launched there.

If you still see this error, check whether something in your project overrides `EXCLUDED_ARCHS` for the simulator (for example a `post_install` hook in your Podfile). Remove the override and run `pod install` again:

```
building for 'iOS-simulator', but linking in object file
(.../Pods/MLImage/Frameworks/MLImage.framework/MLImage[arm64][2](...))
built for 'iOS'
```

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
