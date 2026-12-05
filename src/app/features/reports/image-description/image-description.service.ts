import { Injectable, inject } from '@angular/core';
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { APP_ENVIRONMENT } from '../../../core/config/app-environment';
import { sha256Hex } from '../outbox/report-outbox.store';
import type { ReportPhoto } from '../image-authenticity/image-authenticity.model';
import { boundedDescription, descriptionForDigest, ImageDescription } from './image-description.model';

export const DESCRIBE_IMAGE = 'https://api.deepai.org/analyze-image-for-ads';
const DEADLINE_MS = 10_000;
const TOOL_DESCRIPTION = 'Describe only what is visibly present: objects, facility damage, affected components and visible hazards. Do not infer hidden faults or causes.';

export function parseDescription(value: unknown): string | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const body = value as Record<string, unknown>;
  if (body['success'] !== true || !Array.isArray(body['descriptions'])) return undefined;
  const descriptions = body['descriptions'].filter((item): item is string => typeof item === 'string').slice(0, 5);
  return boundedDescription(descriptions.join(' '));
}

function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(new DOMException('Cancelled', 'AbortError'));
    if (signal.aborted) { abort(); return; }
    signal.addEventListener('abort', abort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}

function encode(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.readAsDataURL(blob);
  });
}

/** Only original photo bytes and a fixed prompt are sent. No SEEFIX credentials, GPS, notes, IDs or cookies.
 * The feature is experimental and optional; no retries, no origin/header spoofing, no rate-limit bypass.
 */
@Injectable({ providedIn: 'root' })
export class ImageDescriptionService {
  private readonly env = inject(APP_ENVIRONMENT);
  private retryAt = 0;

  async describe(photo: ReportPhoto, parent: AbortSignal): Promise<ImageDescription | undefined> {
    if (!this.env.imageDescriptionEnabled || parent.aborted) return undefined;
    const controller = new AbortController();
    const cancel = () => controller.abort();
    parent.addEventListener('abort', cancel, { once: true });
    if (parent.aborted) cancel();
    const timer = setTimeout(cancel, DEADLINE_MS);
    const signal = controller.signal;
    try {
      const digest = await abortable(photo.blob.arrayBuffer().then(sha256Hex), signal);
      const cached = descriptionForDigest(photo.imageDescription, digest);
      if (cached) return cached;
      if (Date.now() < this.retryAt || signal.aborted) return undefined;
      const extension = photo.mimeType === 'image/png' ? 'png' : photo.mimeType === 'image/webp' ? 'webp' : 'jpg';
      const fileName = 'report-photo.' + extension;
      let body: unknown;
      if (Capacitor.isNativePlatform()) {
        const data = [
          { key: 'image', value: await abortable(encode(photo.blob), signal), type: 'base64File', contentType: photo.mimeType, fileName },
          { key: 'tool_description', value: TOOL_DESCRIPTION, type: 'string' },
        ];
        if (signal.aborted) return undefined;
        const response = await abortable(CapacitorHttp.post({
          url: DESCRIBE_IMAGE, data, dataType: 'formData',
          headers: { Accept: 'application/json', 'Content-Type': 'multipart/form-data; boundary=seefix-' + crypto.randomUUID() },
          connectTimeout: DEADLINE_MS, readTimeout: DEADLINE_MS, disableRedirects: true, responseType: 'json',
        }), signal);
        if (response.status === 429) this.cooldown(Object.entries(response.headers ?? {}).find(([key]) => key.toLowerCase() === 'retry-after')?.[1]);
        if (response.status < 200 || response.status >= 300) return undefined;
        body = response.data;
      } else {
        const form = new FormData();
        form.append('image', photo.blob, fileName);
        form.append('tool_description', TOOL_DESCRIPTION);
        const response = await abortable(fetch(DESCRIBE_IMAGE, {
          method: 'POST', body: form, signal, credentials: 'omit', redirect: 'error',
          headers: { Accept: 'application/json' },
        }), signal);
        if (response.status === 429) this.cooldown(response.headers.get('Retry-After'));
        if (!response.ok) return undefined;
        body = await abortable(response.json(), signal);
      }
      if (signal.aborted) return undefined;
      const description = parseDescription(body);
      return description ? { provider: 'deepai', imageDigest: digest, description, generatedAt: new Date().toISOString() } : undefined;
    } catch {
      // CORS, timeout, provider failure, invalid data or cancellation never block authenticity or submission.
      return undefined;
    } finally {
      clearTimeout(timer);
      parent.removeEventListener('abort', cancel);
    }
  }

  private cooldown(header: string | null | undefined): void {
    const seconds = header ? Number(header) : NaN;
    const when = Number.isFinite(seconds) ? Date.now() + Math.max(0, seconds) * 1000 : Date.parse(header ?? '');
    this.retryAt = Math.max(Date.now() + 1000, Number.isFinite(when) ? when : Date.now() + 30_000);
  }
}
