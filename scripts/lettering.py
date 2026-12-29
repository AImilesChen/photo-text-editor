"""Per-line analysis. Coordinates sent to the editor stay in source pixels."""
import cv2
import numpy as np

def analyze(im, points, fallback):
    pts = np.asarray(points, np.float32)
    W, H = im.shape[1], im.shape[0]
    center = pts.mean(axis=0)
    edge = (pts[1]-pts[0]+pts[2]-pts[3])/2
    side = (pts[3]-pts[0]+pts[2]-pts[1])/2
    w, h = np.linalg.norm(edge), np.linalg.norm(side)
    if min(w,h)<9 or w*h>1_500_000 or np.ptp(pts[:,0])*np.ptp(pts[:,1])>2_000_000:
        return fallback
    u,v = edge/w,side/h
    angle = float(np.degrees(np.arctan2(u[1],u[0])))
    tall = h > w*1.6
    minor = min(w,h)
    pad = int(min(110,minor*.58))
    x,y = np.maximum(0,pts.min(axis=0).astype(int)-pad)
    r,b = np.minimum([W,H],pts.max(axis=0).astype(int)+pad)
    crop = im[y:b,x:r]
    gray = cv2.cvtColor(crop,cv2.COLOR_BGR2GRAY)
    yy,xx = np.ogrid[y:b,x:r]
    X,Y = xx-center[0],yy-center[1]
    a,d = (X*u[0]+Y*u[1])/w, (X*v[0]+Y*v[1])/h
    if tall:
        a,d = d,a
    central = (abs(a)<.435)&(abs(d)<.30)
    rim = (abs(a)<.47)&(abs(d)>.39)&(abs(d)<.49)
    if central.sum()<15 or not rim.any():
        return fallback
    lo,hi = np.percentile(gray[central],[4,96])
    if hi-lo < 14:
        return fallback
    # The line centre is usually inside the sign, even if the polygon includes the sky.
    mid = (hi+lo)*.5
    # Flat digital lettering needs no geometry correction. An exactly repeated
    # foreground colour separates rendered type from noisy photographic surfaces.
    if abs(angle)<1.2 and not tall:
        extreme=lo if np.median(gray[rim])>mid else hi
        flat=crop[central & (gray==extreme)]
        if len(flat)>.1*central.sum() and np.max(np.std(flat,axis=0))<1:
            return fallback
    light = np.median(gray[rim]) < mid or (lo<18 and np.median(gray[central])<lo+.25*(hi-lo))
    if tall:
        light = np.median(gray[(abs(d)<.5)&(abs(a)<.48)])<mid
    bright = crop[:,:,2].astype('int16')-crop[:,:,1]
    glow = light and hi>233 and np.mean(bright[central]>110)>.09
    metallic = light and np.median(bright[central])>65 and hi-lo>65 and not glow
    # Glass decals have much less chroma than their surroundings.
    chroma = np.ptp(crop,axis=2)
    decal = np.mean((chroma[central]<25)&(gray[central]>mid))>.16 and np.mean(chroma[central]>38)>.21 and hi>140 and not glow and np.std(gray[rim])>35
    if decal:
        light=True
    if glow:
        raw = (gray>mid)|(crop[:,:,2]>148)
    elif decal:
        raw = (chroma<28)&(gray>mid+7)
        if not (raw&central).any():
            return fallback
        ref=np.median(crop[raw&central],axis=0)
        raw &= np.max(abs(crop-ref),axis=2)<24
    elif metallic:
        raw = (gray>lo+(hi-lo)*.34)|(gray<lo-10)
    else:
        raw = (gray>mid)&(gray<=hi+50) if light else gray<mid
    gate = (abs(a)<.56)&(abs(d)<.59)
    oversized=light and np.median(gray[rim])>mid and not decal
    if oversized:
        raw=cv2.morphologyEx(raw.astype('uint8'),cv2.MORPH_OPEN,np.ones((4,4),np.uint8)).astype(bool)
    if not light and not tall and w>1.6*h and hi>160 and h>90:
        gate = (abs(a)<.56)&(abs(d)<1.18)
    n,labels,stats,centers=cv2.connectedComponentsWithStats((raw&gate).astype('uint8'))
    good = []
    for j in range(1,n):
        l,t,bw,bh,num=stats[j]
        if num<max(2,minor*minor*.0005):
            continue
        cx,cy=np.rint(centers[j]).astype(int)
        span = bw/w if tall else bh/h
        if abs(a[cy,cx])>.50 or abs(d[cy,cx])>(.50 if decal else .46) or span<.07:
            continue
        if oversized and (abs(d[cy,cx])>.35 or bw>w*.60 or span>.8 or span<.14):
            continue
        if not tall and bh>1.08*h and bw>w and not glow:
            continue
        if not tall and abs(a[cy,cx])>.47 and abs(d[cy,cx])>.3 and not decal:
            continue
        if span>1.05 and (num/(bw*bh)>.91 or light and not glow and not decal):
            continue
        good.append(j)
    if not good:
        return fallback
    ink=np.isin(labels,good)
    # Recover disconnected punctuation and letters attached to a frame, clipping
    # to the inside of the text quadrilateral rather than the entire component.
    if not light and not tall and h<72:
        ink |= raw & (abs(a)<.475) & (abs(d)<.46)
    # Preserve a neighbouring decoration (arrows, borders) below the baseline.
    if not tall and len(good)>=3:
        med=np.median([stats[j,3] for j in good])
        for j in good:
            l,t,bw,bh,num=stats[j]
            if bh<med*.75 and bw>bh*1.8 and centers[j,1]>center[1]-y+minor*.16 and len(good)>5:
                ink[labels==j]=False
    if not ink.any():
        return fallback
    along=a[ink]
    if np.ptp(along)<.54 or ink.sum()>.65*w*h:
        return fallback
    fy,fx=np.where(ink)
    script=(not tall and not light and np.ptp(fy)>1.32*h and ink.sum()<.18*w*h)
    if script:
        fine=cv2.GaussianBlur(gray,(0,0),3).astype('int16')-gray>12
        ink |= fine & gate
    # Stroke colour from the interior, avoiding highlights and antialiased edges.
    inner=cv2.erode(ink.astype('uint8'),np.ones((3,3),np.uint8)).astype(bool)
    if inner.sum()<ink.sum()*.22:
        inner=ink
    tone=np.median(crop[inner],axis=0)
    if glow or metallic:
        tone=np.median(crop[ink & (gray>=np.percentile(gray[ink],81))],axis=0)
    if tall and not light:
        tone=np.percentile(crop[inner],15,axis=0)
    color='#%02x%02x%02x'%tuple(tone[::-1].astype(int))
    # Expand connected edges, but never paint over the neighbouring tilted line.
    radius = int(np.clip(round(minor*(.06 if glow or metallic else .031)),2,11))
    if light and not (tall or glow or metallic or decal or oversized) and minor>=40:
        radius+=1
    kern=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*radius+1,2*radius+1))
    mask=cv2.dilate(ink.astype('uint8'),kern)
    if not oversized and not tall:
        mask=cv2.morphologyEx(mask,cv2.MORPH_CLOSE,kern)
    if not script:
        mask[abs(d)>(.66 if decal else .55)]=0
    if tall:
        mask[abs(d)>.51]=0
    if not mask.any():
        return fallback
    my,mx=np.where(mask)
    L,T,R,B=mx.min(),my.min(),mx.max()+1,my.max()+1
    if R-L<5 or B-T<5:
        return fallback
    # Run-length representation can be shared with the offline browser worker.
    runs=np.flatnonzero(np.diff(np.pad(mask[T:B,L:R].ravel(),1))).tolist()
    if len(runs)>18000:
        return fallback
    span=float(np.ptp(a[ink])*max(w,h))
    cross=float(np.ptp(d[ink])*minor)
    if tall:
        span,cross=cross,span
    effect='neon' if glow else 'relief' if metallic else 'plain'
    return dict(x=int(x+L),y=int(y+T),w=int(R-L),h=int(B-T),loose=bool(oversized),
                angle=round(angle),color=color,effect=effect,script=bool(script),
                density=round(float(ink.sum())/max(span*cross,1),3),
                inkWidth=round(span),inkHeight=round(cross),runs=runs)
