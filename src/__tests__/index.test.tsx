import type * as OcrModule from '../index';

const mockNative = {
  recognizeText: jest.fn(),
  getAvailableLanguages: jest.fn(),
};

jest.mock('../NativeRnMlkitOcr', () => ({
  __esModule: true,
  default: mockNative,
}));

const result = { text: 'Hello', blocks: [] };

// The module caches the available languages, so load a fresh copy per test.
function loadModule(): typeof OcrModule {
  let mod: typeof OcrModule | undefined;
  jest.isolateModules(() => {
    mod = require('../index');
  });
  return mod!;
}

beforeEach(() => {
  mockNative.recognizeText.mockReset().mockResolvedValue(result);
  mockNative.getAvailableLanguages
    .mockReset()
    .mockResolvedValue(['latin', 'japanese']);
});

describe('recognizeText', () => {
  it('always passes an options object, defaulting to latin', async () => {
    const { recognizeText } = loadModule();
    await expect(recognizeText('file:///a.png')).resolves.toBe(result);
    expect(mockNative.recognizeText).toHaveBeenCalledWith('file:///a.png', {
      detectorType: 'latin',
    });
  });

  it('passes the requested detector', async () => {
    const { recognizeText } = loadModule();
    await recognizeText('file:///a.png', 'japanese');
    expect(mockNative.recognizeText).toHaveBeenCalledWith('file:///a.png', {
      detectorType: 'japanese',
    });
  });

  it('rejects an unknown detector without calling native code', async () => {
    const { recognizeText } = loadModule();
    await expect(
      recognizeText('file:///a.png', 'arabic' as never)
    ).rejects.toMatchObject({
      code: 'ERR_INVALID_DETECTOR',
      message: expect.stringContaining('"arabic"'),
    });
    expect(mockNative.recognizeText).not.toHaveBeenCalled();
  });

  it('rejects a model that is not in the build instead of using latin', async () => {
    const { recognizeText } = loadModule();
    await expect(
      recognizeText('file:///a.png', 'chinese')
    ).rejects.toMatchObject({
      code: 'ERR_MODEL_NOT_AVAILABLE',
      message: expect.stringContaining('chinese'),
    });
    expect(mockNative.recognizeText).not.toHaveBeenCalled();
  });

  it('passes native errors through', async () => {
    const error = Object.assign(new Error('File not found'), {
      code: 'ERR_IMAGE',
    });
    mockNative.recognizeText.mockRejectedValue(error);
    const { recognizeText } = loadModule();
    await expect(recognizeText('file:///missing.png')).rejects.toBe(error);
  });
});

describe('getAvailableLanguages', () => {
  it('asks native code only once', async () => {
    const { getAvailableLanguages, recognizeText } = loadModule();
    await getAvailableLanguages();
    await recognizeText('file:///a.png');
    await recognizeText('file:///b.png', 'japanese');
    expect(await getAvailableLanguages()).toEqual(['latin', 'japanese']);
    expect(mockNative.getAvailableLanguages).toHaveBeenCalledTimes(1);
  });

  it('retries after a failed native call', async () => {
    mockNative.getAvailableLanguages.mockRejectedValueOnce(new Error('boom'));
    const { getAvailableLanguages } = loadModule();
    await expect(getAvailableLanguages()).rejects.toThrow('boom');
    await expect(getAvailableLanguages()).resolves.toEqual([
      'latin',
      'japanese',
    ]);
    expect(mockNative.getAvailableLanguages).toHaveBeenCalledTimes(2);
  });
});

it('exposes the same functions on the default export', () => {
  const mod = loadModule();
  expect(mod.default.recognizeText).toBe(mod.recognizeText);
  expect(mod.default.getAvailableLanguages).toBe(mod.getAvailableLanguages);
});
