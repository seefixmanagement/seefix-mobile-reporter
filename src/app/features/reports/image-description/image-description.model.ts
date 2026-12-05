/** Supplemental image description only; never an authenticity result or SEEFIX assessment. */
export interface ImageDescription {
  provider: 'deepai';
  imageDigest: string;
  description: string;
  generatedAt: string;
}

export const MAX_DESCRIPTION_CHARS = 600;
const MAX_NOTES_CHARS = 4000;

export function boundedDescription(input: unknown): string | undefined {
  if (typeof input !== 'string') return undefined;
  const text = input.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return undefined;
  if (text.length <= MAX_DESCRIPTION_CHARS) return text;
  // Keep only complete sentences instead of slicing a long caption mid-sentence.
  const prefix = text.slice(0, MAX_DESCRIPTION_CHARS);
  const boundary = Math.max(prefix.lastIndexOf('. '), prefix.lastIndexOf('! '), prefix.lastIndexOf('? '));
  return boundary > 0 ? prefix.slice(0, boundary + 1) : undefined;
}

export function descriptionForDigest(value: ImageDescription | undefined, digest: string): ImageDescription | undefined {
  if (value?.provider !== 'deepai' || !/^[a-f0-9]{64}$/.test(digest) || value.imageDigest !== digest ||
      !boundedDescription(value.description) || !Number.isFinite(Date.parse(value.generatedAt))) return undefined;
  return { ...value, description: boundedDescription(value.description)! };
}

/** Keep the reporter's notes intact; only append whole, digest-bound captions within the existing notes limit.
 * This is constructed at send time so retries are identical and returned drafts never duplicate AI-generated notes.
 */
export function notesWithDescriptions(notes: string | null, photos: readonly { digest: string; imageDescription?: ImageDescription }[]): string | null {
  const original = notes ?? '';
  let output = original;
  const header = 'Supplemental AI image descriptions (DeepAI; unverified, not reporter statements):';
  let included = false;
  photos.forEach((photo, index) => {
    const description = descriptionForDigest(photo.imageDescription, photo.digest);
    if (!description) return;
    const addition = (included ? '\n' : (original ? '\n\n' : '') + header + '\n') + 'Photo ' + (index + 1) + ': ' + description.description;
    if (output.length + addition.length <= MAX_NOTES_CHARS) { output += addition; included = true; }
  });
  return included ? output : notes;
}
