import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  DAILY_GEMINI_LIMIT,
  GEMINI_FALLBACK_MODEL,
  GEMINI_MODEL,
  MAX_QUESTION_LENGTH,
  STREAM_MAX_OUTPUT_TOKENS,
  applySecurityAndCorsHeaders,
  buildConversationContents,
  buildGeminiConfig,
  buildSystemInstruction,
  checkRateLimit,
  consumeDailyGeminiQuota,
  formatGeminiError,
  getAI,
  readJsonBody,
  sanitizeTopic,
  sendJson,
  shouldFallbackGeminiModel,
  sleepWithAbort,
} from '../_lib/backendCore.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
  if (applySecurityAndCorsHeaders(req, res)) {
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    sendJson(res, 405, { error: 'Yalnızca POST yöntemi desteklenmektedir.' });
    return;
  }

  if (!checkRateLimit(req, res, 'gemini', 25, 60 * 1000)) {
    return;
  }

  let body: Record<string, unknown>;
  try {
    body = await readJsonBody(req, 64 * 1024);
  } catch (err) {
    const bodyErr = err as { status?: number; message?: string };
    sendJson(res, bodyErr?.status || 400, {
      error: bodyErr?.message || 'İstek gövdesi okunamadı.',
    });
    return;
  }

  const rawQuestion = typeof body?.question === 'string' ? body.question.trim() : '';
  const topic = sanitizeTopic(body?.topic);

  if (!rawQuestion) {
    sendJson(res, 400, { error: 'Lütfen geçerli bir soru girin.' });
    return;
  }
  if (rawQuestion.length > MAX_QUESTION_LENGTH) {
    sendJson(res, 400, {
      error: `Soru en fazla ${MAX_QUESTION_LENGTH} karakter olabilir.`,
    });
    return;
  }

  const ai = getAI();
  if (!ai) {
    console.warn('Gemini stream unavailable: GEMINI_API_KEY is missing.');
    sendJson(res, 503, {
      error: 'Servis şu anda kullanılamıyor.',
    });
    return;
  }

  if (!consumeDailyGeminiQuota()) {
    console.warn('Gemini daily global limit reached:', DAILY_GEMINI_LIMIT);
    sendJson(res, 429, {
      error: 'Günlük toplam yapay zeka istek sınırına ulaşıldı. Lütfen yarın tekrar deneyin.',
    });
    return;
  }

  res.statusCode = 200;
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof (res as ServerResponse & { flushHeaders?: () => void }).flushHeaders === 'function') {
    (res as ServerResponse & { flushHeaders: () => void }).flushHeaders();
  }
  res.write(': connected\n\n');

  let clientClosed = false;
  const clientController = new AbortController();
  const streamAttemptController = new AbortController();
  const onClientAbort = () =>
    streamAttemptController.abort(clientController.signal.reason || 'client_closed');
  clientController.signal.addEventListener('abort', onClientAbort, { once: true });

  const onClose = () => {
    if (!res.writableEnded) {
      clientClosed = true;
      clientController.abort('client_closed');
    }
  };
  req.on('close', onClose);
  res.on('close', onClose);

  const overallTimeout = setTimeout(() => {
    clientController.abort('timeout');
  }, 45000);

  const keepaliveInterval = setInterval(() => {
    if (!clientClosed && !res.writableEnded) {
      res.write(': keepalive\n\n');
    }
  }, 4000);

  const conversationContents = buildConversationContents(rawQuestion, body?.history);
  const systemInstruction = buildSystemInstruction(true, topic);
  let emittedText = false;
  let firstChunkTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
    if (!emittedText && !clientClosed) {
      streamAttemptController.abort('first_chunk_timeout');
    }
  }, 5500);

  const runFallbackGenerate = async (tryPrimaryFirst: boolean) => {
    const hasDistinctFallback =
      Boolean(GEMINI_FALLBACK_MODEL) && GEMINI_FALLBACK_MODEL !== GEMINI_MODEL;
    const candidateModels = hasDistinctFallback
      ? tryPrimaryFirst
        ? [GEMINI_MODEL, GEMINI_FALLBACK_MODEL]
        : [GEMINI_FALLBACK_MODEL]
      : [GEMINI_MODEL, GEMINI_MODEL];

    let lastErr: unknown = null;
    for (let i = 0; i < candidateModels.length; i++) {
      const targetModel = candidateModels[i];
      if (clientClosed || clientController.signal.aborted) return;
      if (i > 0) {
        if (targetModel !== GEMINI_MODEL) {
          console.warn(
            `Gemini stream fallback (${GEMINI_MODEL} -> ${targetModel}):`,
            lastErr ? formatGeminiError(lastErr).reason : 'fallback'
          );
        } else {
          await sleepWithAbort(700, clientController.signal);
        }
      } else if (!hasDistinctFallback || targetModel !== GEMINI_MODEL) {
        if (targetModel !== GEMINI_MODEL) {
          console.warn(`Gemini stream fallback (${GEMINI_MODEL} -> ${targetModel})`);
        }
      }

      try {
        const fallbackResponse = await ai.models.generateContent({
          model: targetModel,
          contents: conversationContents,
          config: buildGeminiConfig(targetModel, {
            systemInstruction,
            maxOutputTokens: STREAM_MAX_OUTPUT_TOKENS,
            abortSignal: clientController.signal,
          }),
        });
        const fallbackText = fallbackResponse.text?.trim();
        if (!clientClosed && !res.writableEnded) {
          if (fallbackText) {
            res.write(`data: ${JSON.stringify({ text: fallbackText })}\n\n`);
          } else {
            res.write(
              `data: ${JSON.stringify({ error: 'Yanıt üretilemedi. Lütfen tekrar deneyin.' })}\n\n`
            );
          }
          res.write('data: [DONE]\n\n');
          res.end();
        }
        return;
      } catch (err) {
        lastErr = err;
        if (!shouldFallbackGeminiModel(err) || i === candidateModels.length - 1) {
          throw err;
        }
      }
    }
    if (lastErr) throw lastErr;
  };

  try {
    const responseStream = await ai.models.generateContentStream({
      model: GEMINI_MODEL,
      contents: conversationContents,
      config: buildGeminiConfig(GEMINI_MODEL, {
        systemInstruction,
        maxOutputTokens: STREAM_MAX_OUTPUT_TOKENS,
        abortSignal: streamAttemptController.signal,
      }),
    });

    for await (const chunk of responseStream) {
      if (clientClosed) break;
      if (chunk.text) {
        if (!emittedText && firstChunkTimer) {
          clearTimeout(firstChunkTimer);
          firstChunkTimer = null;
        }
        emittedText = true;
        res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
      }
    }

    if (firstChunkTimer) {
      clearTimeout(firstChunkTimer);
      firstChunkTimer = null;
    }

    if (!clientClosed && !res.writableEnded) {
      if (!emittedText) {
        await runFallbackGenerate(true);
      } else {
        res.write('data: [DONE]\n\n');
        res.end();
      }
    }
  } catch (error) {
    if (firstChunkTimer) {
      clearTimeout(firstChunkTimer);
      firstChunkTimer = null;
    }

    if (clientClosed || clientController.signal.reason === 'client_closed') {
      return;
    }

    const timedOutFirstChunk = streamAttemptController.signal.reason === 'first_chunk_timeout';
    const shouldFallbackOnTransient =
      !emittedText &&
      clientController.signal.reason !== 'timeout' &&
      (timedOutFirstChunk || shouldFallbackGeminiModel(error));

    if (shouldFallbackOnTransient) {
      try {
        await runFallbackGenerate(timedOutFirstChunk);
        return;
      } catch (fallbackErr) {
        if (clientClosed || clientController.signal.reason === 'client_closed') {
          return;
        }
        const formattedFallback = formatGeminiError(fallbackErr);
        if (!res.writableEnded) {
          res.write(
            `data: ${JSON.stringify({
              error: formattedFallback.message,
              reason: formattedFallback.reason,
            })}\n\n`
          );
          res.end();
        }
        return;
      }
    }

    const formatted = formatGeminiError(error);
    if (clientController.signal.reason !== 'timeout') {
      console.warn('Gemini stream warning:', formatted.reason || formatted.status);
    }
    if (!res.writableEnded) {
      res.write(
        `data: ${JSON.stringify({ error: formatted.message, reason: formatted.reason })}\n\n`
      );
      res.end();
    }
  } finally {
    if (firstChunkTimer) clearTimeout(firstChunkTimer);
    clearInterval(keepaliveInterval);
    clearTimeout(overallTimeout);
    clientController.signal.removeEventListener('abort', onClientAbort);
    req.off('close', onClose);
    res.off('close', onClose);
  }
  } catch (unhandled) {
    console.error('Unhandled /api/gemini/stream error:', unhandled);
    if (!res.writableEnded) {
      sendJson(res, 500, { error: 'Servis şu anda kullanılamıyor.' });
    }
  }
}
