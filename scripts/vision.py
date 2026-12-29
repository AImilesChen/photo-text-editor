"""Local inference only. No remote weights, upload storage or external API."""
import numpy as np
import cv2, os, hashlib
from pathlib import Path
from functools import lru_cache
from rapidocr_onnxruntime import RapidOCR
from lettering import analyze
from readers import decide

WEIGHTS=Path('.cache/lama_fp32.onnx')
LAMA_SHA='1faef5301d78db7dda502fe59966957ec4b79dd64e16f03ed96913c7a4eb68d6'
@lru_cache(maxsize=1)
def lama_available():
    if not WEIGHTS.is_file():return False
    with WEIGHTS.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()==LAMA_SHA

@lru_cache(maxsize=1)
def engine():
    return RapidOCR(intra_op_num_threads=4,inter_op_num_threads=1)
def refine(im,box):
    H,W=im.shape[:2]
    x,y,r,b=map(int,box)
    x,y,r,b=max(0,x),max(0,y),min(W,r),min(H,b)
    if r-x<5 or b-y<5:return [x,y,r,b]
    crop=im[y:b,x:r].astype(np.int16)
    border=np.concatenate([crop[0],crop[-1],crop[:,0],crop[:,-1]])
    ref=np.median(border,axis=0)
    contrast=np.max(np.abs(crop-ref),axis=2)
    limit=max(24,min(80,np.percentile(contrast,98)*.25))
    ys,xs=np.where(contrast>=limit)
    if not len(xs):return [x,y,r,b]
    left,top,right,bot=map(int,(x+xs.min(),y+ys.min(),x+xs.max()+1,y+ys.max()+1))
    if (right-left)<.65*(r-x) or (bot-top)<.5*(b-y):return [x,y,r,b]
    return [max(x,left-1),max(y,top-1),min(r,right+1),min(b,bot+1)]
def scan(im):
    result=engine()(im,text_score=0)[0] or []
    lines=[]
    budget=8_000_000
    run_budget=180_000
    for pts,txt,score in result:
        xs,ys=zip(*pts)
        x,y,r,b=refine(im,[min(xs),min(ys),max(xs),max(ys)])
        if r-x<5 or b-y<5:continue
        box=dict(x=x,y=y,w=r-x,h=b-y)
        cost=(r-x)*(b-y)
        if cost<=budget and run_budget>0:
            budget-=cost
            box=analyze(im,pts,box)
            run_budget-=len(box.get('runs',[]))
        if len(lines)<32 and cost>=180:
            txt,score,box['readings']=decide(im,pts,box,txt,score)
        if score<.5 and ('runs' not in box or cost<350):
            continue
        lines.append(dict(**box,text=txt[:300] if score>=.5 else '',conf=round(float(score)*100)))
        if len(lines)>=100:
            break
    return lines

@lru_cache(maxsize=1)
def lama():
    import onnxruntime as ort
    if not lama_available():raise ValueError('Missing verified local weights')
    opt=ort.SessionOptions()
    opt.intra_op_num_threads=4
    opt.inter_op_num_threads=1
    return ort.InferenceSession(str(WEIGHTS),opt,providers=['CPUExecutionProvider'])
def fill(im,mask):
    if not mask.any():raise ValueError('Empty mask')
    x,y,w,h=cv2.boundingRect(mask)
    side=max(w,h)
    margin=max(32,side//3)
    top,left=max(0,y-margin),max(0,x-margin)
    bottom,right=min(y+h+margin,im.shape[0]),min(x+w+margin,im.shape[1])
    crop=im[top:bottom,left:right]
    region=mask[top:bottom,left:right]
    # Keep aspect ratio and exclude even subpixel remnants of old strokes from inference.
    H,W=region.shape
    scale=512/max(H,W)
    rh,rw=max(1,round(H*scale)),max(1,round(W*scale))
    y0,x0=(512-rh)//2,(512-rw)//2
    def square(arr):
        return cv2.copyMakeBorder(arr,y0,512-rh-y0,x0,512-rw-x0,cv2.BORDER_REPLICATE)
    rgb=square(cv2.resize(crop[:,:,::-1],(rw,rh))).transpose(2,0,1).astype(np.float32)/255
    m=square(cv2.resize(region,(rw,rh),interpolation=cv2.INTER_AREA))
    m=(cv2.dilate(m,np.ones((3,3),np.uint8))>0).astype(np.float32)
    rgb*=1-m
    model=lama()
    inp={v.name:(m[None,None] if 'mask' in v.name else rgb[None]) for v in model.get_inputs()}
    result=model.run(None,inp)[0][0].transpose(1,2,0)
    result=np.clip(result,0,255).astype(np.uint8)
    out=im.copy()
    patch=out[top:bottom,left:right]
    patch[region>0]=cv2.resize(result[y0:y0+rh,x0:x0+rw,::-1],(W,H))[region>0]
    return out
