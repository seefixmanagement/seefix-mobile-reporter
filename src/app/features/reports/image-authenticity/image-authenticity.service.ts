import { Injectable } from '@angular/core';
import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { sha256Hex } from '../outbox/report-outbox.store';
import { ImageAuthenticityResult, ReportPhoto } from './image-authenticity.model';
import { inspectImageQuality, qualityMessage, QUALITY_VERSION } from './image-quality';

const BASE = 'https://api.deepai.org';
export const UPLOAD = BASE + '/ai-image-detector-upload';
export const QUERY = BASE + '/ai-image-detector-query';
const TIMEOUT_MS = 30_000;
const POLL_MS = 1000;
type Stage = 'uploading' | 'analyzing';
type Update = (result: ImageAuthenticityResult, stage: Stage) => void;
type Json = Record<string, unknown>;
const obj = (value: unknown): Json => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Json : {};
const percent = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;

export function finalResult(body: unknown, current: ImageAuthenticityResult): ImageAuthenticityResult | null {
  const response = obj(body);
  const status = String(response['status'] ?? '').toLowerCase();
  const details = obj(response['result_details']);
  if (details['is_valid'] === false) return { ...current, status: 'invalid', message: 'This image could not be validated. Choose a different photo.' };
  if (['pending', 'analyzing', 'queued', 'processing', 'running'].includes(status)) return null;
  if (status !== 'done') return { ...current, status: 'unavailable', message: 'The verification service did not finish the scan.' };
  const label = typeof details['final_result'] === 'string' ? details['final_result'].trim() : null;
  const normalized = label?.toLowerCase().replace(/[_-]/g, ' ').replace(/\s+/g, ' ');
  const aiScore = percent(response['result']);
  const confidence = percent(details['final_label_confidence']);
  const valid = details['is_valid'] === true && !details['error_message'];
  const decision = valid && normalized === 'real' && aiScore !== null && confidence !== null ? 'passed' :
    valid && ['ai', 'ai generated', 'fake', 'synthetic', 'ai generated image'].includes(normalized ?? '') ? 'rejected' : 'inconclusive';
  return { ...current, status: decision, finalLabel: label, aiScore, confidence, verifiedAt: new Date().toISOString(),
    message: decision === 'inconclusive' ? 'We could not confirm this photo. Retry or choose another photo.' : undefined };
}

class ProviderError extends Error {
  constructor(readonly status: number, readonly retryAt?: number) { super('Verification HTTP ' + status); }
}

function retryTime(header: string | null | undefined): number {
  const seconds = header == null || header === '' ? NaN : Number(header);
  const time = Number.isFinite(seconds) ? Date.now() + Math.max(0, seconds) * 1000 : Date.parse(header ?? '');
  return Math.max(Date.now() + 1000, Number.isFinite(time) ? time : Date.now() + 30_000);
}

function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const abort = () => reject(new DOMException('Cancelled', 'AbortError'));
    if (signal.aborted) { abort(); return; }
    signal.addEventListener('abort', abort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}
function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(new DOMException('Cancelled', 'AbortError')); return; }
    const abort = () => { clearTimeout(timer); reject(new DOMException('Cancelled', 'AbortError')); };
    const timer = setTimeout(() => { signal.removeEventListener('abort', abort); resolve(); }, ms);
    signal.addEventListener('abort', abort, { once: true });
  });
}
function base64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.readAsDataURL(blob);
  });
}

/** Only photo bytes / detector ID leave the device. No SEEFIX auth, GPS, descriptions or report IDs. */
@Injectable({ providedIn: 'root' })
export class ImageAuthenticityService {
  private retryAt = 0;
  protected inspectQuality(blob: Blob, signal: AbortSignal) { return inspectImageQuality(blob, signal); }

  async scan(photo: ReportPhoto, update: Update, signal: AbortSignal): Promise<ImageAuthenticityResult> {
    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) cancel();
    const deadline = Date.now() + TIMEOUT_MS;
    const timer = setTimeout(cancel, TIMEOUT_MS);
    const active = controller.signal;
    let current: ImageAuthenticityResult = { imageDigest: '', detectionId: null, status: 'pending', finalLabel: null, aiScore: null, confidence: null, verifiedAt: null };
    try {
      current.imageDigest = await abortable(photo.blob.arrayBuffer().then(sha256Hex), active);
      try { current.quality = await abortable(this.inspectQuality(photo.blob, active), active); }
      catch { if(active.aborted) throw new DOMException('Cancelled','AbortError'); return {...current,status:'invalid',message:'Image cannot be decoded safely. Choose a different photo.'}; }
      if(current.quality.status !== 'PASS') return {...current,status:'quality_review',message:qualityMessage(current.quality)};
      const previous = photo.authenticity;
      if (previous?.imageDigest === current.imageDigest && previous.quality?.version === QUALITY_VERSION && previous.quality.status === 'PASS' && previous.status === 'passed' && previous.finalLabel?.toLowerCase() === 'real' && previous.detectionId && percent(previous.aiScore) !== null && percent(previous.confidence) !== null) return previous;
      // Resume a pending job instead of re-uploading. A terminal inconclusive result requires a new scan.
      if (previous?.imageDigest === current.imageDigest && ['pending', 'unavailable'].includes(previous.status)) current.detectionId = previous.detectionId;
      if (Date.now() < Math.max(this.retryAt, previous?.retryAt ?? 0)) throw new ProviderError(429, Math.max(this.retryAt, previous?.retryAt ?? 0));
      if (!current.detectionId) {
        update({ ...current }, 'uploading');
        const uploaded = obj(await this.request(UPLOAD, photo, active, deadline));
        const id = uploaded['id'];
        if (typeof id !== 'string' || !id.trim()) throw new Error('Missing detector ID');
        current = { ...current, detectionId: id };
      }
      update({ ...current }, 'analyzing');
      while (!active.aborted) {
        const response = obj(await this.request(QUERY, { id: current.detectionId }, active, deadline));
        if (response['id'] !== current.detectionId) throw new Error('Unexpected detector ID');
        const result = finalResult(response, current);
        if (result) return result;
        await wait(POLL_MS, active);
      }
      throw new DOMException('Cancelled', 'AbortError');
    } catch (error) {
      if (signal.aborted) return current;
      if (error instanceof ProviderError && error.status === 429) {
        this.retryAt = error.retryAt ?? retryTime(null);
        return { ...current, status: 'unavailable', retryAt: this.retryAt, message: 'Verification service is busy. Please retry after the waiting period.' };
      }
      return { ...current, status: 'unavailable', message: active.aborted ? 'Verification took too long. Retry when ready.' : 'Unable to reach the verification service. Check your connection and retry.' };
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
    }
  }

  private async request(url: string, data: ReportPhoto | { id: string | null }, signal: AbortSignal, deadline: number): Promise<unknown> {
    if (Date.now() < this.retryAt) throw new ProviderError(429, this.retryAt);
    if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
    const upload = 'blob' in data;
    const remaining = Math.max(1, deadline - Date.now());
    const flags = ['generate_preview', 'generate_analysis_details', 'generate_heatmap'];
    if (Capacitor.isNativePlatform()) {
      // Explicit native transport, not a global fetch patch: existing API/Cloudinary behavior is untouched.
      const body = upload ? [
        { key: 'image', value: await abortable(base64(data.blob), signal), type: 'base64File', contentType: data.mimeType, fileName: 'report-photo.' + (data.mimeType === 'image/png' ? 'png' : data.mimeType === 'image/webp' ? 'webp' : 'jpg') },
        ...flags.map(key => ({ key, value: 'false', type: 'string' })),
      ] : data;
      if (signal.aborted) throw new DOMException('Cancelled', 'AbortError');
      const response = await abortable(CapacitorHttp.post({
        url, data: body, ...(upload ? { dataType: 'formData' as const } : {}),
        headers: { Accept: 'application/json', 'Content-Type': upload ? 'multipart/form-data; boundary=seefix-' + crypto.randomUUID() : 'application/json' },
        connectTimeout: remaining, readTimeout: remaining, disableRedirects: true, responseType: 'json',
      }), signal);
      if (response.status < 200 || response.status >= 300) {
        const retry = Object.entries(response.headers ?? {}).find(([key]) => key.toLowerCase() === 'retry-after')?.[1];
        throw new ProviderError(response.status, response.status === 429 ? retryTime(retry) : undefined);
      }
      return response.data as unknown;
    }
    let body: FormData | string;
    if (upload) {
      const form = new FormData();
      form.append('image', data.blob, data.fileName);
      for (const flag of flags) form.append(flag, 'false');
      body = form;
    } else body = JSON.stringify(data);
    const response = await fetch(url, { method: 'POST', body, signal, credentials: 'omit', redirect: 'error',
      headers: upload ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' } });
    if (!response.ok) throw new ProviderError(response.status, response.status === 429 ? retryTime(response.headers.get('Retry-After')) : undefined);
    return response.json() as Promise<unknown>;
  }
}
