import { vi } from 'vitest';
import { inspectImageQuality } from './image-quality';
vi.mock('./image-quality', async importOriginal => ({ ...(await importOriginal<typeof import('./image-quality')>()), inspectImageQuality: vi.fn(async () => ({version:'quality-v1',status:'PASS',brightness:140,sharpness:500,reasons:[]})) }));
import { finalResult, ImageAuthenticityService, UPLOAD, QUERY } from './image-authenticity.service';
import { ReportPhoto } from './image-authenticity.model';
import { ImageAuthenticityResult, passed } from './image-authenticity.model';
const pending: ImageAuthenticityResult = { imageDigest: 'a'.repeat(64), detectionId: 'id-1', status: 'pending', finalLabel: null, aiScore: null, confidence: null, verifiedAt: null };
describe('DeepAI final result', () => {
  it('keeps analyzing and pending as nonterminal', () => {
    for (const status of ['analyzing', 'pending', 'processing']) expect(finalResult({status, result: null}, pending)).toBeNull();
  });
  it('uses the actual label and 0–100 scores', () => {
    const result = finalResult({ status: 'done', result: 18.1884765625, result_details: { is_valid: true, final_result: 'Real', final_label_confidence: 81.8115234375 } }, pending);
    expect(result).toMatchObject({status: 'passed', finalLabel: 'Real', aiScore: 18.1884765625, confidence: 81.8115234375});
    expect(passed({authenticity: result ?? undefined})).toBe(true);
  });
  it('rejects recognized synthetic labels without inventing thresholds', () => {
    expect(finalResult({status:'done', result:98, result_details:{is_valid:true, final_result:'AI-generated', final_label_confidence:98}}, pending)?.status).toBe('rejected');
  });
  it('never passes missing, invalid, or unknown results', () => {
    expect(finalResult({status:'done',result:0,result_details:{is_valid:true}}, pending)?.status).toBe('inconclusive');
    expect(finalResult({status:'done',result_details:{is_valid:false,final_result:'Real'}}, pending)?.status).toBe('invalid');
    expect(finalResult({status:'done',result_details:{final_result:'Real'}}, pending)?.status).toBe('inconclusive');
    expect(passed({})).toBe(false);
  });
});

describe('Detector request lifecycle (no external network)', () => {
  const photo: ReportPhoto = { id: 'p1', blob: new Blob(['original-bytes'], {type: 'image/jpeg'}), fileName: 'photo.jpg', mimeType:'image/jpeg', size:14, previewUrl:'' };
  const json = (value: unknown, status = 200, headers: Record<string,string> = {}) => new Response(JSON.stringify(value), {status, headers});
  afterEach(() => vi.restoreAllMocks());
  it('poor quality never calls DeepAI and remains review-only', async()=>{
    vi.mocked(inspectImageQuality).mockResolvedValueOnce({version:'quality-v1',status:'REVIEW',brightness:10,sharpness:0,reasons:['TOO_DARK','TOO_BLURRY']});
    const request=vi.spyOn(globalThis,'fetch');
    const result=await new ImageAuthenticityService().scan(photo,vi.fn(),new AbortController().signal);
    expect(result.status).toBe('quality_review');expect(passed({authenticity:result})).toBe(false);expect(request).not.toHaveBeenCalled();
  });
  it('uploads before querying and waits through analyzing', async () => {
    const request = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json({id:'job-1',status:'pending'})).mockResolvedValueOnce(json({id:'job-1',status:'analyzing',result:null})).mockResolvedValueOnce(json({id:'job-1',status:'done',result:18.1884765625,result_details:{is_valid:true,final_result:'Real',final_label_confidence:81.8115234375}}));
    const update = vi.fn();
    const result = await new ImageAuthenticityService().scan(photo, update, new AbortController().signal);
    expect(result.status).toBe('passed');
    expect(request.mock.calls.map(call => call[0])).toEqual([UPLOAD,QUERY,QUERY]);
    expect((request.mock.calls[0][1]?.body as FormData).get('image')).toBeTruthy();
    expect(request.mock.calls[1][1]?.body).toBe(JSON.stringify({id:'job-1'}));
    expect(request.mock.calls[2][1]?.body).toBe(JSON.stringify({id:'job-1'}));
  });
  it('returns a busy state and does not send another request during Retry-After', async () => {
    const request = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json({},429,{'Retry-After':'60'}));
    const service = new ImageAuthenticityService();
    const signal = new AbortController().signal;
    const result = await service.scan(photo, vi.fn(), signal);
    expect(result.status).toBe('unavailable');
    expect(result.retryAt).toBeGreaterThan(Date.now());
    await service.scan(photo, vi.fn(), signal);
    expect(request).toHaveBeenCalledTimes(1);
  });
  it('never queries if upload does not return an ID', async () => {
    const request = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(json({status:'pending'}));
    expect((await new ImageAuthenticityService().scan(photo, vi.fn(), new AbortController().signal)).status).toBe('unavailable');
    expect(request).toHaveBeenCalledTimes(1);
  });
  it('never accepts a terminal PASS for another detector job',async()=>{
    const request=vi.spyOn(globalThis,'fetch').mockResolvedValueOnce(json({id:'job-1',status:'pending'})).mockResolvedValueOnce(json({id:'job-2',status:'done',result:0,result_details:{is_valid:true,final_result:'Real',final_label_confidence:100}}));
    const result=await new ImageAuthenticityService().scan(photo,vi.fn(),new AbortController().signal);
    expect(result.status).toBe('unavailable');
    expect(passed({authenticity:result})).toBe(false);
    expect(request).toHaveBeenCalledTimes(2);
  });
  it('aborted scans never upload or pass evidence',async()=>{
    const request=vi.spyOn(globalThis,'fetch');
    const controller=new AbortController();
    controller.abort();
    const result=await new ImageAuthenticityService().scan(photo,vi.fn(),controller.signal);
    expect(passed({authenticity:result})).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });
});
