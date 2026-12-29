"""Optional recognition passes. All weights are verified local files."""
from pathlib import Path
from functools import lru_cache
import hashlib
import cv2
import numpy as np
import onnxruntime as ort
import re
import unicodedata

FILES={
    'multi': ('PP-OCRv6_rec_small.onnx','6f327246b50388f3c176ae304bd95767ea6dc0c9ae92153ef8cbe210b3c14884'),
    'kor':('korean_PP-OCRv5_rec_mobile.onnx','cd6e2ea50f6943ca7271eb8c56a877a5a90720b7047fe9c41a2e541a25773c9b'),
    'ara':('arabic_PP-OCRv5_rec_mobile.onnx','c1192e632d0baa9146ae5b756a0e635e3dc63c1733737ebfd1629e87144e9295')
}

@lru_cache(maxsize=3)
def reader(lang):
    name,digest=FILES[lang]
    file=Path('.cache')/name
    if not file.is_file():
        return None
    with file.open('rb') as fp:
        if hashlib.file_digest(fp,'sha256').hexdigest()!=digest:
            return None
    opts=ort.SessionOptions()
    opts.intra_op_num_threads=3
    opts.inter_op_num_threads=1
    model=ort.InferenceSession(str(file),opts,providers=['CPUExecutionProvider'])
    alphabet=['']+model.get_modelmeta().custom_metadata_map['character'].splitlines()+[' ']
    return model,alphabet

def rectified(im,pts):
    pts=np.array(pts,dtype=np.float32)
    w,h=[max(1,np.linalg.norm(pts[k]-pts[0])) for k in (1,3)]
    scale=min(1,960/max(w,h))
    w,h=max(6,round(w*scale)),max(6,round(h*scale))
    transform=cv2.getPerspectiveTransform(pts,np.float32([[0,0],[w-1,0],[w-1,h-1],[0,h-1]]))
    return cv2.warpPerspective(im,transform,(w,h),borderMode=cv2.BORDER_REPLICATE)

def line(img,lang='multi'):
    pair=reader(lang)
    if not pair:
        return '',0.0
    model,alphabet=pair
    h,w=img.shape[:2]
    width=min(896,max(12,round(w/h*48)))
    tensor=np.zeros((1,3,48,max(320,(width+7)//8*8)),np.float32)
    tensor[0,:,:,:width]=cv2.resize(img,(width,48)).transpose(2,0,1).astype(np.float32)/127.5-1
    scores=model.run(None,{model.get_inputs()[0].name:tensor})[0][0]
    chars=[]
    probs=[]
    prev=0
    for row in scores:
        idx=int(row.argmax())
        if idx and idx!=prev and idx<len(alphabet):
            chars.append(alphabet[idx])
            probs.append(float(row[idx]))
        prev=idx
    text=''.join(chars).strip()[:300]
    if lang=='ara':
        text=logical_arabic(text)
    return text,sum(probs)/max(1,len(probs))

def logical_arabic(text):
    # This recognizer emits visual order. Keep diacritics attached to their bases
    # and preserve digit/Latin runs when converting to Unicode logical order.
    runs=re.findall(r'[a-zA-Z0-9٠-٩۰-۹]+(?:[.,:/-][a-zA-Z0-9٠-٩۰-۹]+)*|.[\u064b-\u065f\u0670]*',text)
    return ''.join(reversed(runs))

def decide(im,pts,box,primary,confidence):
    sample=rectified(im,pts)
    if sample.shape[0]>sample.shape[1]*1.55:
        sample=cv2.rotate(sample,cv2.ROTATE_90_COUNTERCLOCKWISE)
    reads=[(primary,confidence,'v4'),(*line(sample),'multi')]
    text,score,_=reads[1]
    if max(confidence,score)<.85 or not primary:
        for lang,pattern in [('kor','[가-힣]'),('ara','[ء-ي]')]:
            value,quality=line(sample,lang)
            if re.search(pattern,value) and quality>=.56:
                reads.append((value,quality,lang))
    if (text!=primary and max(confidence,score)<.9 and box['w']>box['h']
            and abs(box.get('angle',0))<5):
        x,y,w,h=(box[k] for k in ['x','y','w','h'])
        reads.append((*line(im[y:y+h,x:x+w]),'multi'))
    def rank(row):
        t,c,model=row
        if not t or c<.5:
            return -1
        bonus=.045 if model!='v4' else 0
        if len(t)==1 and sample.shape[1]>sample.shape[0]*2.6:
            bonus-=.28
        if model=='multi' and (re.search('[ぁ-ヿ]',t) or
                (primary and primary in t and len(t)>len(primary))):
            bonus+=.11
        if model=='multi' and t!=primary and unicodedata.normalize('NFKD',t).encode('ascii','ignore').decode()==primary:
            bonus+=.06
        return c+bonus
    best=max(reads,key=rank)
    # On a tie keep the existing line, including its confidence calibration.
    if best[0]==primary:
        best=reads[0]
    alternatives=[]
    for t,c,model in sorted(reads,key=rank,reverse=True):
        if c>=.5 and t and not any(r['text']==t for r in alternatives):
            alternatives.append(dict(text=t,confidence=round(c*100),source=model))
    return best[0],best[1],alternatives
