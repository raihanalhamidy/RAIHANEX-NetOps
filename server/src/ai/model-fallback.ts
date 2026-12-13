import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { AppError } from '../utils/apiResponse.js';
import {
  getGeminiFallbackModelId,
  getGeminiModelId,
  getGoogleApiKey,
} from '../utils/env.js';

export type GoogleLanguageModel = ReturnType<ReturnType<typeof createGoogleGenerativeAI>>;

const TRANSIENT_STATUS_CODES = new Set([429, 503]);
const TRANSIENT_ERROR_PATTERN =
  /\b(503|429|unavailable|overloaded)\b|high demand|too many requests|resource_exhausted|service unavailable/i;

function readNumericStatusCode(errObj: Record<string, unknown>): number | null {
  const direct = errObj.statusCode ?? errObj.status;
  if (typeof direct === 'number' && Number.isFinite(direct)) {
    return direct;
  }

  const data = errObj.data;
  if (data && typeof data === 'object') {
    const nestedError = (data as Record<string, unknown>).error;
    if (nestedError && typeof nestedError === 'object') {
      const code = (nestedError as Record<string, unknown>).code;
      if (typeof code === 'number' && Number.isFinite(code)) {
        return code;
      }
    }
  }

  return null;
}

export function isTransientGeminiError(error: unknown, depth = 0): boolean {
  if (!error || depth > 4) return false;

  if (typeof error === 'string') {
    return TRANSIENT_ERROR_PATTERN.test(error);
  }

  if (typeof error !== 'object') return false;
  const errObj = error as Record<string, unknown>;

  const statusCode = readNumericStatusCode(errObj);
  if (statusCode !== null && TRANSIENT_STATUS_CODES.has(statusCode)) {
    return true;
  }

  const textCandidates = [
    errObj.message,
    errObj.responseBody,
    errObj.statusText,
    typeof errObj.data === 'object' && errObj.data
      ? (errObj.data as Record<string, unknown>).error &&
        typeof (errObj.data as Record<string, unknown>).error === 'object'
        ? ((errObj.data as Record<string, unknown>).error as Record<string, unknown>).status
        : undefined
      : undefined,
  ];

  for (const candidate of textCandidates) {
    if (typeof candidate === 'string' && TRANSIENT_ERROR_PATTERN.test(candidate)) {
      return true;
    }
  }

  if (errObj.lastError && isTransientGeminiError(errObj.lastError, depth + 1)) {
    return true;
  }

  if (errObj.cause && isTransientGeminiError(errObj.cause, depth + 1)) {
    return true;
  }

  if (Array.isArray(errObj.errors)) {
    return errObj.errors.some((nested) => isTransientGeminiError(nested, depth + 1));
  }

  return false;
}

export function summarizeErrorReason(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message.slice(0, 160);
  }
  if (typeof error === 'object' && error !== null) {
    const statusCode = readNumericStatusCode(error as Record<string, unknown>);
    if (statusCode !== null) return `HTTP ${statusCode}`;
  }
  return 'transient error';
}

export function createFallbackLanguageModel(params: {
  primaryModel: GoogleLanguageModel;
  primaryModelId: string;
  fallbackModel: GoogleLanguageModel;
  fallbackModelId: string;
  onFallback?: (fallbackModelId: string, error: unknown) => void;
}): GoogleLanguageModel {
  let usingFallback = false;

  const invokeWithFallback = async <K extends 'doGenerate' | 'doStream'>(
    method: K,
    args: Parameters<GoogleLanguageModel[K]>
  ): Promise<Awaited<ReturnType<GoogleLanguageModel[K]>>> => {
    const callMethod = (targetModel: GoogleLanguageModel) =>
      (
        targetModel[method] as (
          ...a: Parameters<GoogleLanguageModel[K]>
        ) => ReturnType<GoogleLanguageModel[K]>
      )(...args);

    if (usingFallback) {
      return (await callMethod(params.fallbackModel)) as Awaited<
        ReturnType<GoogleLanguageModel[K]>
      >;
    }

    try {
      return (await callMethod(params.primaryModel)) as Awaited<
        ReturnType<GoogleLanguageModel[K]>
      >;
    } catch (error) {
      if (!isTransientGeminiError(error)) {
        throw error;
      }

      usingFallback = true;
      params.onFallback?.(params.fallbackModelId, error);
      return (await callMethod(params.fallbackModel)) as Awaited<
        ReturnType<GoogleLanguageModel[K]>
      >;
    }
  };

  return new Proxy(params.primaryModel, {
    get(target, prop) {
      if (prop === 'modelId') {
        return usingFallback ? params.fallbackModelId : params.primaryModelId;
      }
      if (prop === 'doGenerate') {
        return (...args: Parameters<GoogleLanguageModel['doGenerate']>) =>
          invokeWithFallback('doGenerate', args);
      }
      if (prop === 'doStream') {
        return (...args: Parameters<GoogleLanguageModel['doStream']>) =>
          invokeWithFallback('doStream', args);
      }
      const activeTarget = usingFallback ? params.fallbackModel : target;
      const value = Reflect.get(activeTarget, prop, activeTarget);
      return typeof value === 'function' ? value.bind(activeTarget) : value;
    },
  });
}

export function getGoogleModel() {
  const apiKey = getGoogleApiKey();
  const modelId = getGeminiModelId();
  const rawFallbackModelId = getGeminiFallbackModelId();
  const fallbackModelId =
    rawFallbackModelId && rawFallbackModelId !== modelId ? rawFallbackModelId : null;

  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    throw new AppError(
      'GOOGLE_GENERATIVE_AI_API_KEY belum dikonfigurasi pada server/.env.',
      503
    );
  }

  const googleProvider = createGoogleGenerativeAI({
    apiKey,
  });

  return {
    modelId,
    model: googleProvider(modelId),
    fallbackModelId,
    fallbackModel: fallbackModelId ? googleProvider(fallbackModelId) : null,
  };
}
