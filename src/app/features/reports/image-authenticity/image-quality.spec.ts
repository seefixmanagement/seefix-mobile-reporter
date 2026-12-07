import {measureQuality} from './image-quality';
import {canRequestReview, passed, reviewable, ImageAuthenticityResult} from './image-authenticity.model';
describe('local quality and human-only review',()=>{
  function fixture(kind:'detail'|'dark'|'flat'){
    const data=new Uint8ClampedArray(96*96*4);
    for(let y=0;y<96;y++)for(let x=0;x<96;x++){const v=kind==='dark'?8:kind==='flat'?140:((Math.floor(x/4)+Math.floor(y/4))%2?210:90);data.set([v,v,v,255],(y*96+x)*4);}
    return data;
  }
  it('matches shared quality metrics on independent fixtures',()=>{
    expect(measureQuality(fixture('detail'),96,96).status).toBe('PASS');
    expect(measureQuality(fixture('dark'),96,96).reasons).toContain('TOO_DARK');
    expect(measureQuality(fixture('flat'),96,96).reasons).toContain('TOO_BLURRY');
    expect(()=>measureQuality(new Uint8ClampedArray(4),1,1)).toThrow();
  });
  it('allows human verification without converting rejected evidence into PASS',()=>{
    const r:ImageAuthenticityResult={imageDigest:'a'.repeat(64),detectionId:'id',status:'rejected',finalLabel:'AI-generated',aiScore:99,confidence:99,verifiedAt:null};
    const photo={authenticity:r};
    expect(reviewable(photo)).toBe(true);expect(passed(photo)).toBe(false);
    expect(canRequestReview([photo as never])).toBe(true);
    expect(canRequestReview([{authenticity:{...r,status:'invalid'}} as never])).toBe(false);
  });
});
