import type { ImageDescription } from '../image-description/image-description.model';
import type { SelectedPhoto } from '../new-report/photo-picker.service';
import type { ImageQuality } from './image-quality';

export type AuthenticityStatus = 'pending' | 'passed' | 'rejected' | 'inconclusive' | 'unavailable' | 'invalid' | 'quality_review';
export interface ImageAuthenticityResult {
  imageDigest: string;
  detectionId: string | null;
  status: AuthenticityStatus;
  finalLabel: string | null;
  aiScore: number | null;
  confidence: number | null;
  verifiedAt: string | null;
  message?: string;
  retryAt?: number;
  quality?: ImageQuality;
}
export interface ReportPhoto extends SelectedPhoto {
  authenticity?: ImageAuthenticityResult;
  imageDescription?: ImageDescription;
}
export function passed(photo: { authenticity?: ImageAuthenticityResult }): boolean {
  const result = photo.authenticity;
  return result?.status === 'passed' && result.finalLabel?.trim().toLowerCase() === 'real' &&
    !!result.detectionId && /^[a-f0-9]{64}$/.test(result.imageDigest) &&
    typeof result.aiScore === 'number' && Number.isFinite(result.aiScore) && result.aiScore >= 0 && result.aiScore <= 100 &&
    typeof result.confidence === 'number' && Number.isFinite(result.confidence) && result.confidence >= 0 && result.confidence <= 100;
}
export function allPassed(photos: readonly ReportPhoto[]): boolean {
  return photos.length > 0 && photos.every(passed);
}
/** A manual-review attachment is not a PASS; its digest must still match at submission. */
export function reviewable(photo: { authenticity?: ImageAuthenticityResult }): boolean {
  const r = photo.authenticity;
  return !!r && /^[a-f0-9]{64}$/.test(r.imageDigest) && ['quality_review','rejected','inconclusive','unavailable'].includes(r.status);
}
export function canRequestReview(photos: readonly ReportPhoto[]): boolean {
  return photos.length > 0 && photos.some(reviewable) && photos.every(photo => passed(photo) || reviewable(photo));
}
export function photoStatus(photo: ReportPhoto): string {
  switch (photo.authenticity?.status) {
    case 'passed': return 'Screening passed';
    case 'quality_review': return 'Image quality needs review';
    case 'rejected': return 'Likely AI-generated';
    case 'invalid': return 'Invalid image';
    case 'inconclusive': return 'Inconclusive';
    case 'unavailable': return 'Verification unavailable';
    default: return 'Not screened';
  }
}

/** No detector verdict is required to attach a locally valid image. A known invalid image is never accepted. */
export function attachable(photo: ReportPhoto): boolean {
  return photo.authenticity?.status !== 'invalid' && photo.blob.size > 0 && photo.blob.size <= 10*1024*1024 && ['image/jpeg','image/png','image/webp'].includes(photo.mimeType);
}
export function requiresEvidenceReview(photo: ReportPhoto): boolean {
  return ['quality_review','rejected','inconclusive'].includes(photo.authenticity?.status ?? '');
}
