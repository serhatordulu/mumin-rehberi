import { buildApiUrl, isApiEndpointAvailable } from './apiClient';

export interface AssistantChatMessage {
  role: 'user' | 'model';
  text: string;
}

export interface AskAssistantOptions {
  history?: AssistantChatMessage[];
  topic?: string;
  signal?: AbortSignal;
}

const REQUEST_TIMEOUT_MS = 35000;
const STREAM_TIMEOUT_MS = 60000;

export const askIslamicQuestion = async (
  question: string,
  options?: AskAssistantOptions
): Promise<string> => {
  if (!isApiEndpointAvailable()) {
    throw new Error('Mobil sürümde Dini Asistan için geçerli bir sunucu adresi yapılandırılmalıdır.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onExternalAbort = () => controller.abort();
  options?.signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const response = await fetch(buildApiUrl('/api/gemini/ask'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        question: question.trim().slice(0, 1500),
        history: options?.history ?? [],
        topic: options?.topic ?? undefined,
      }),
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload?.error || 'Bağlantı hatası oluştu.');
    }

    return payload?.text || 'Cevap alınamadı.';
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('İstek zaman aşımına uğradı. Lütfen tekrar deneyin.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
    options?.signal?.removeEventListener('abort', onExternalAbort);
  }
};

export const askIslamicQuestionStream = async function* (
  question: string,
  options?: AskAssistantOptions
): AsyncGenerator<string, void, unknown> {
  if (!isApiEndpointAvailable()) {
    throw new Error('Mobil sürümde Dini Asistan için geçerli bir sunucu adresi yapılandırılmalıdır.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), STREAM_TIMEOUT_MS);
  const onExternalAbort = () => controller.abort();
  options?.signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const response = await fetch(buildApiUrl('/api/gemini/stream'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        question: question.trim().slice(0, 1500),
        history: options?.history ?? [],
        topic: options?.topic ?? undefined,
      }),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload?.error || 'Bağlantı hatası oluştu.');
    }

    if (!response.body) {
      throw new Error('Akış yanıtı başlatılamadı.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line || !line.startsWith('data:')) continue;

          const dataStr = line.slice(5).trim();
          if (dataStr === '[DONE]') {
            return;
          }

          let parsed: { text?: string; error?: string };
          try {
            parsed = JSON.parse(dataStr);
          } catch {
            continue;
          }

          if (parsed.error) {
            throw new Error(parsed.error);
          }

          if (parsed.text) {
            yield parsed.text;
          }
        }
      }

      const trailing = buffer.trim();
      if (trailing.startsWith('data:')) {
        const dataStr = trailing.slice(5).trim();
        if (dataStr && dataStr !== '[DONE]') {
          let parsed: { text?: string; error?: string } | null = null;
          try {
            parsed = JSON.parse(dataStr) as { text?: string; error?: string };
          } catch {
            parsed = null;
          }
          if (parsed?.error) {
            throw new Error(parsed.error);
          }
          if (parsed?.text) {
            yield parsed.text;
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      if (options?.signal?.aborted) {
        return;
      }
      throw new Error('Yanıt akışı zaman aşımına uğradı. Lütfen tekrar deneyin.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
    options?.signal?.removeEventListener('abort', onExternalAbort);
  }
};
