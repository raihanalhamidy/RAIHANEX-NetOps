import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { generateTextMock, streamTextMock, createGoogleGenerativeAIMock, recordAuditLogMock } =
  vi.hoisted(() => ({
    generateTextMock: vi.fn(),
    streamTextMock: vi.fn(),
    createGoogleGenerativeAIMock: vi.fn(),
    recordAuditLogMock: vi.fn(),
  }));

vi.mock('ai', () => ({
  generateText: generateTextMock,
  streamText: streamTextMock,
  stepCountIs: vi.fn(() => () => false),
}));

vi.mock('@ai-sdk/google', () => ({
  createGoogleGenerativeAI: createGoogleGenerativeAIMock,
}));

vi.mock('../services/audit.service.js', () => ({
  recordAuditLog: recordAuditLogMock,
}));

vi.mock('./tools.js', () => ({
  createNetopsTools: vi.fn(() => ({})),
}));

import {
  createFallbackLanguageModel,
  isTransientGeminiError,
  runNetopsGenerate,
} from './agent.js';

describe('isTransientGeminiError', () => {
  it('mengenali error 503, 429, high demand, overloaded, UNAVAILABLE, dan nested RetryError', () => {
    expect(isTransientGeminiError({ statusCode: 503, message: 'Service Unavailable' })).toBe(true);
    expect(isTransientGeminiError({ statusCode: 429, message: 'Too Many Requests' })).toBe(true);
    expect(
      isTransientGeminiError(new Error('This model is currently experiencing high demand.'))
    ).toBe(true);
    expect(isTransientGeminiError(new Error('Model overloaded, try again'))).toBe(true);
    expect(
      isTransientGeminiError({
        message: 'Failed after 3 attempts',
        lastError: { data: { error: { code: 503, status: 'UNAVAILABLE' } } },
      })
    ).toBe(true);
  });

  it('mengembalikan false untuk error non-transient seperti 401 atau 400', () => {
    expect(isTransientGeminiError({ statusCode: 401, message: 'API key not valid' })).toBe(false);
    expect(isTransientGeminiError({ statusCode: 400, message: 'Invalid request payload' })).toBe(
      false
    );
    expect(isTransientGeminiError(null)).toBe(false);
  });
});

describe('runNetopsGenerate fallback model', () => {
  const originalEnv = {
    GOOGLE_GENERATIVE_AI_API_KEY: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL,
    GEMINI_FALLBACK_MODEL: process.env.GEMINI_FALLBACK_MODEL,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = 'dummy-test-key';
    process.env.GEMINI_MODEL = 'gemini-3.5-flash';
    process.env.GEMINI_FALLBACK_MODEL = 'gemini-3.5-flash-lite';

    createGoogleGenerativeAIMock.mockReturnValue((modelId: string) => ({
      modelId,
      provider: 'google.generative-ai',
    }));
    recordAuditLogMock.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = originalEnv.GOOGLE_GENERATIVE_AI_API_KEY;
    process.env.GEMINI_MODEL = originalEnv.GEMINI_MODEL;
    process.env.GEMINI_FALLBACK_MODEL = originalEnv.GEMINI_FALLBACK_MODEL;
  });

  it('otomatis fallback ke GEMINI_FALLBACK_MODEL saat model utama melempar 503 high demand', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const transientError = Object.assign(
      new Error('This model is currently experiencing high demand.'),
      { statusCode: 503 }
    );

    generateTextMock
      .mockRejectedValueOnce(transientError)
      .mockResolvedValueOnce({
        text: 'Diagnosis selesai melalui model cadangan.',
        steps: [],
        usage: { inputTokens: 10, outputTokens: 12 },
      });

    const result = await runNetopsGenerate({
      sessionId: '00000000-0000-0000-0000-000000000001',
      messages: [{ role: 'user', content: 'cek Siti Aminah' }],
    });

    expect(result.text).toBe('Diagnosis selesai melalui model cadangan.');
    expect(generateTextMock).toHaveBeenCalledTimes(2);
    expect(generateTextMock.mock.calls[0][0].model.modelId).toBe('gemini-3.5-flash');
    expect(generateTextMock.mock.calls[1][0].model.modelId).toBe('gemini-3.5-flash-lite');
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(recordAuditLogMock).toHaveBeenCalledWith(
      expect.objectContaining({
        details: expect.objectContaining({
          model: 'gemini-3.5-flash-lite',
        }),
      })
    );
  });

  it('tidak melakukan fallback jika error non-transient (misal 401)', async () => {
    const authError = Object.assign(new Error('API key not valid'), { statusCode: 401 });
    generateTextMock.mockRejectedValueOnce(authError);

    await expect(
      runNetopsGenerate({
        sessionId: '00000000-0000-0000-0000-000000000002',
        messages: [{ role: 'user', content: 'cek status' }],
      })
    ).rejects.toThrow('API key not valid');

    expect(generateTextMock).toHaveBeenCalledTimes(1);
  });
});

describe('createFallbackLanguageModel (streaming fallback)', () => {
  it('beralih ke fallback model pada doStream saat model utama melempar 503', async () => {
    const onFallback = vi.fn();
    const primaryDoStream = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('503 UNAVAILABLE'), { statusCode: 503 }));
    const fallbackDoStream = vi.fn().mockResolvedValue({ stream: 'fallback-stream' });

    const primaryModel = {
      specificationVersion: 'v4',
      provider: 'google.generative-ai',
      modelId: 'gemini-3.5-flash',
      doGenerate: vi.fn(),
      doStream: primaryDoStream,
    };

    const fallbackModel = {
      specificationVersion: 'v4',
      provider: 'google.generative-ai',
      modelId: 'gemini-3.5-flash-lite',
      doGenerate: vi.fn(),
      doStream: fallbackDoStream,
    };

    const wrapped = createFallbackLanguageModel({
      primaryModel: primaryModel as never,
      primaryModelId: 'gemini-3.5-flash',
      fallbackModel: fallbackModel as never,
      fallbackModelId: 'gemini-3.5-flash-lite',
      onFallback,
    });

    const first = await wrapped.doStream({} as never);
    const second = await wrapped.doStream({} as never);

    expect(first).toEqual({ stream: 'fallback-stream' });
    expect(second).toEqual({ stream: 'fallback-stream' });
    expect(primaryDoStream).toHaveBeenCalledTimes(1);
    expect(fallbackDoStream).toHaveBeenCalledTimes(2);
    expect(onFallback).toHaveBeenCalledTimes(1);
    expect(wrapped.modelId).toBe('gemini-3.5-flash-lite');
  });
});
