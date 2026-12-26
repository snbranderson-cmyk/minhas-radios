// Furax Studio - motor de composição em WebGL2 (prévia e exportação usam o mesmo motor)
'use strict';

const VS = `#version 300 es
in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

const COMMON = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uOut;      // tamanho do alvo em pixels
uniform float uQ;       // escala da prévia
out vec4 frag;
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 rgb2hsv(vec3 c){
  vec4 K = vec4(0.0, -1.0/3.0, 2.0/3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y); float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}
vec3 hsv2rgb(vec3 c){
  vec4 K = vec4(1.0, 2.0/3.0, 1.0/3.0, 3.0);
  vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
  return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
`;

// ---------- passo da camada: mapeia, recorta, rosto, chroma, cor, efeitos ----------
const LAYER_FS = COMMON + `
uniform sampler2D uSrc; uniform vec2 uSrcSize; uniform int uFlipSrc;
uniform mat3 uMap;            // pixel de saída (y para baixo, em px do projeto) -> uv da origem
uniform vec4 uCrop;           // l, r, t, b (0..1)
uniform vec2 uFit;            // tamanho exibido em px do projeto
uniform int uMirror; uniform float uPixelate; uniform float uSharpen; uniform float uGrain; uniform float uTime;
uniform float uPosterize; uniform int uInvert;
uniform float uHalftone; uniform vec3 uHtColor; uniform vec4 uHtBg;
uniform int uSketch; uniform vec3 uInk; uniform vec3 uPaper; uniform float uSketchAmt;
uniform int uPaintOn; uniform sampler2D uPaint; uniform vec2 uProj;
uniform vec4 uBorder; uniform float uRadius;  // rgb + largura, raio
// chroma
uniform int uChroma; uniform vec3 uKey; uniform float uTol; uniform float uSoft; uniform float uSpill;
// recorte de pessoa
uniform int uSeg; uniform sampler2D uSegTex; uniform float uSegThr; uniform float uSegFeather; uniform int uSegInvert; uniform float uSegBgBlur;
uniform vec4 uOutline; uniform float uOutlineW; uniform float uOutlineGlow; uniform vec4 uAura;  // contorno e aura de energia
uniform int uDisOn; uniform vec4 uDis;
uniform int uFillOn; uniform sampler2D uFill; uniform float uFillMix;   // dupla exposição   // desintegrar: progresso, ângulo, distância, tamanho
float segA(vec2 q){ return smoothstep(uSegThr - uSegFeather, uSegThr + uSegFeather, texture(uSegTex, q).r); }
// rosto
uniform int uFace; uniform sampler2D uFaceMask; uniform float uSmooth; uniform float uTexture; uniform float uTone; uniform float uDark; uniform float uBright; uniform float uFaceScale;
uniform vec4 uWarpA[12]; uniform vec4 uWarpB[12]; uniform int uWarpN;   // A: centro(px), raio, tipo ; B: força, dirx, diry, 0
// cor
uniform int uColorOn;
uniform float uTemp, uTint, uExposure, uContrast, uHigh, uShad, uWhites, uBlacks, uSat, uVib, uFade, uLookAmt;
uniform int uLook; uniform sampler2D uLut; uniform int uLutOn;
uniform highp sampler3D uLut3; uniform int uLut3On; uniform float uLut3Amt; uniform float uLut3Size;
uniform vec3 uWS, uWM, uWH; uniform vec3 uWL;   // rodas: offsets de cor e luminância
uniform vec3 uHsl[8];
uniform vec4 uVig;  // quantidade, meio, arredondamento, difusão
// máscara da camada (em px do projeto)
uniform int uMaskType; uniform vec4 uMaskRect; uniform float uMaskFeather; uniform int uMaskInv; uniform vec2 uMaskPts[40]; uniform int uMaskN; uniform float uMaskRot; uniform float uMaskExp; uniform float uMaskOp;
float maskAlpha(vec2 p){
  if(uMaskType==0) return 1.0;
  float sd = 0.0;
  if(uMaskType==1 || uMaskType==2){
    vec2 c = uMaskRect.xy; vec2 hs = uMaskRect.zw * 0.5;
    float cr = cos(-uMaskRot), sr = sin(-uMaskRot);
    vec2 d = p - c; d = vec2(cr*d.x - sr*d.y, sr*d.x + cr*d.y);
    if(uMaskType==1){ vec2 q = abs(d) - hs; sd = length(max(q,0.0)) + min(max(q.x,q.y),0.0); }
    else { vec2 q = d / max(hs, vec2(1.0)); sd = (length(q) - 1.0) * min(hs.x, hs.y); }
  } else {
    bool inside = false; float md = 1e9;
    for(int i=0;i<40;i++){
      if(i>=uMaskN) break;
      vec2 a = uMaskPts[i]; vec2 b = uMaskPts[(i+1==uMaskN)?0:i+1];
      if(((a.y>p.y)!=(b.y>p.y)) && (p.x < (b.x-a.x)*(p.y-a.y)/(b.y-a.y+1e-6)+a.x)) inside = !inside;
      vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa,ba)/max(dot(ba,ba),1e-6), 0.0, 1.0);
      md = min(md, length(pa - ba*h));
    }
    sd = inside ? -md : md;
  }
  sd -= uMaskExp;
  float a = (1.0 - smoothstep(-uMaskFeather*0.5, uMaskFeather*0.5 + 0.5, sd)) * uMaskOp;
  return uMaskInv==1 ? 1.0 - a : a;
}

vec4 samp(vec2 uv){ if(uFlipSrc==1) uv.y = 1.0 - uv.y; return texture(uSrc, uv); }

vec3 look(int id, vec3 c){
  float l = luma(c);
  if(id==1) return vec3(l);
  if(id==2) return vec3(l*1.07+0.04, l*0.86+0.03, l*0.62+0.02);
  if(id==3){ vec3 v = mix(c, vec3(l), 0.35); v = v*vec3(1.06,0.98,0.82)+vec3(0.05,0.04,0.06); return (v-0.5)*0.86+0.5; }
  if(id==4){ vec3 sh = vec3(-0.05,0.02,0.09); vec3 hi = vec3(0.10,0.03,-0.08); float w = smoothstep(0.15,0.85,l); vec3 v = c + mix(sh, hi, w); return (v-0.5)*1.12+0.5; }
  if(id==5) return c*vec3(1.10,1.0,0.85)+vec3(0.02,0.01,0.0);
  if(id==6) return c*vec3(0.88,0.98,1.12);
  if(id==7){ vec3 v = mix(c, vec3(l), 0.3); return v*0.82+0.12; }
  if(id==8){ float v = clamp((l-0.5)*1.6+0.48, 0.0, 1.0); return vec3(v); }
  if(id==9){ vec3 v = mix(vec3(l), c, 1.5); return (v-0.5)*1.1+0.5; }
  if(id==10) return mix(c, c*vec3(1.08,1.04,0.9)+vec3(0.04,0.03,0.0), 1.0)*1.03;
  if(id==11){ vec3 v = c*vec3(1.08,0.92,1.05); return mix(v, v*vec3(1.1,0.8,0.9), smoothstep(0.4,1.0,l)); }
  if(id==12){ vec3 v = mix(c, vec3(1.0,0.92,0.96), 0.18); return mix(v, vec3(l), 0.15)+0.04; }
  if(id==13) return vec3(l*0.55, l*1.08+0.02, l*0.6);
  if(id==14){ vec3 v = c; v.r = pow(v.r, 0.92); v.b = pow(v.b, 1.1)*0.95+0.03; v = (v-0.5)*1.08+0.52; return mix(v, vec3(luma(v)), 0.12); }
  if(id==15){ vec3 v = mix(c, vec3(l), 0.55); return (v-0.5)*1.35+0.5; }
  return c;
}

vec3 grade(vec3 c){
  c *= pow(2.0, uExposure);
  c.r *= 1.0 + 0.28*uTemp; c.b *= 1.0 - 0.28*uTemp; c.g *= 1.0 - 0.2*uTint; c.rb *= 1.0 + 0.06*uTint;
  float L = luma(c);
  float wS = 1.0 - smoothstep(0.0, 0.55, L);
  float wH = smoothstep(0.45, 1.0, L);
  float wM = 1.0 - abs(L - 0.5)*2.0;
  c += vec3(uShad*0.35*wS + uHigh*0.35*wH);
  c += vec3(uWhites*0.25*smoothstep(0.6, 1.0, L));
  c += vec3(uBlacks*0.2*(1.0 - smoothstep(0.0, 0.35, L)));
  c = (c - 0.5) * (1.0 + uContrast) + 0.5;
  // rodas de cor
  c += uWS*wS + uWM*max(wM,0.0) + uWH*wH;
  c += vec3(uWL.x*wS + uWL.y*max(wM,0.0) + uWL.z*wH);
  c = max(c, 0.0);
  // HSL por faixa de cor
  vec3 hsv = rgb2hsv(clamp(c, 0.0, 1.0));
  float hdeg = hsv.x*360.0;
  vec3 acc = vec3(0.0);
  float centers[8] = float[8](0.0, 30.0, 60.0, 120.0, 180.0, 230.0, 275.0, 320.0);
  for(int i=0;i<8;i++){
    float d = abs(hdeg - centers[i]); d = min(d, 360.0 - d);
    float w = clamp(1.0 - d/40.0, 0.0, 1.0) * smoothstep(0.05, 0.2, hsv.y);
    acc += uHsl[i] * w;
  }
  if(dot(abs(acc), vec3(1.0)) > 0.0001){
    hsv.x = fract(hsv.x + acc.x/360.0 + 1.0);
    hsv.y = clamp(hsv.y * (1.0 + acc.y), 0.0, 1.0);
    hsv.z = clamp(hsv.z * (1.0 + acc.z*0.8), 0.0, 1.5);
    c = hsv2rgb(hsv);
  }
  // saturação e vibração
  float l2 = luma(c);
  c = mix(vec3(l2), c, uSat);
  float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
  float s = mx - mn;
  c = mix(vec3(l2), c, 1.0 + uVib*(1.0 - s));
  // look
  if(uLook > 0) c = mix(c, look(uLook, clamp(c,0.0,1.0)), uLookAmt);
  c = mix(c, c*0.82 + 0.1, uFade);
  c = clamp(c, 0.0, 1.0);
  if(uLutOn==1){ c = vec3(texture(uLut, vec2(c.r*255.0/256.0+0.5/256.0, 0.5)).r, texture(uLut, vec2(c.g*255.0/256.0+0.5/256.0, 0.5)).g, texture(uLut, vec2(c.b*255.0/256.0+0.5/256.0, 0.5)).b); }
  return c;
}

float wfall(float d, float r){ float x = clamp(d/r, 0.0, 1.0); float t = 1.0 - x*x; return t*t; }

vec2 faceWarp(vec2 uv){
  vec2 P = uv * uSrcSize;
  vec2 Q = P;
  for(int i=0;i<12;i++){
    if(i>=uWarpN) break;
    vec2 C = uWarpA[i].xy; float R = uWarpA[i].z; int t = int(uWarpA[i].w);
    float k = uWarpB[i].x; vec2 dir = uWarpB[i].yz;
    vec2 d = P - C; float dist = length(d);
    if(dist >= R) continue;
    float w = wfall(dist, R);
    if(t==0){ Q -= d * k * w; }                       // aumentar/diminuir (bolha)
    else if(t==1){ Q += dir * k * R * w; }            // deslocar
    else if(t==2){ Q.x -= d.x * k * w; }              // largura
  }
  return Q / uSrcSize;
}

void main(){
  vec2 p = vec2(gl_FragCoord.x, uOut.y - gl_FragCoord.y) / uQ;     // px do projeto, y para baixo
  vec3 m = uMap * vec3(p, 1.0);
  if(m.z <= 0.0){ frag = vec4(0.0); return; }
  vec2 uv = m.xy / m.z;
  if(uv.x < uCrop.x || uv.x > 1.0 - uCrop.y || uv.y < uCrop.z || uv.y > 1.0 - uCrop.w){ frag = vec4(0.0); return; }
  vec2 uv0 = uv;
  if(uMirror==1 && uv.x > 0.5) uv.x = 1.0 - uv.x;
  if(uMirror==2 && uv.y > 0.5) uv.y = 1.0 - uv.y;
  if(uFace==1 && uWarpN > 0) uv = faceWarp(uv);
  if(uPixelate > 0.5){ vec2 bs = vec2(uPixelate * uSrcSize.x / 400.0); uv = (floor(uv*uSrcSize/bs)+0.5)*bs/uSrcSize; }
  vec4 c = samp(uv);
  vec2 tx = 1.0 / uSrcSize;
  if(abs(uSharpen) > 0.001){
    vec3 nb = (samp(uv+vec2(tx.x,0.0)).rgb + samp(uv-vec2(tx.x,0.0)).rgb + samp(uv+vec2(0.0,tx.y)).rgb + samp(uv-vec2(0.0,tx.y)).rgb)*0.25;
    c.rgb = clamp(c.rgb + (c.rgb - nb)*uSharpen*2.5, 0.0, 1.0);
  }
  // ----- retoque do rosto -----
  if(uFace==1){
    vec4 fm = texture(uFaceMask, uv);
    float skin = fm.r;
    if(skin > 0.01 && uSmooth > 0.001){
      float r = max(1.5, uFaceScale * 0.018 * (0.4 + uSmooth));
      vec3 sum = c.rgb; float wsum = 1.0;
      vec3 wide = vec3(0.0);
      for(int i=0;i<24;i++){
        float a = float(i) * 2.39996;
        float rr = r * sqrt((float(i)+0.5)/24.0);
        vec2 o = vec2(cos(a), sin(a)) * rr * tx;
        vec3 s = samp(uv + o).rgb;
        vec3 dd = s - c.rgb;
        float w = exp(-dot(dd,dd) / 0.012);
        sum += s*w; wsum += w;
        if(i % 3 == 0) wide += samp(uv + o*3.0).rgb;
      }
      vec3 smooth_ = sum / wsum;
      wide /= 8.0;
      vec3 detail = c.rgb - smooth_;
      vec3 res = smooth_ + detail * uTexture * 0.9;
      // uniformizar tom: aproxima a cor média em volta, mantendo a luz
      vec3 toned = res - vec3(luma(res)) + vec3(luma(res)) * 1.0;
      toned = mix(res, wide * (luma(res) / max(luma(wide), 0.02)), uTone * 0.5);
      c.rgb = mix(c.rgb, toned, clamp(uSmooth, 0.0, 1.0) * skin);
    }
    if(fm.g > 0.01 && uDark > 0.001){
      vec3 lifted = c.rgb * (1.0 + 0.35*uDark) + vec3(0.02, 0.015, 0.0)*uDark;
      lifted = mix(lifted, vec3(luma(lifted)), 0.15*uDark);
      c.rgb = mix(c.rgb, lifted, fm.g);
    }
    if(abs(uBright) > 0.001) c.rgb = c.rgb * (1.0 + 0.18*uBright*skin);
  }
  // ----- recorte de pessoa -----
  if(uSeg==1){
    float a = segA(uv0);
    // desintegrar em partículas
    if(uDisOn==1 && uDis.x > 0.001){
      vec2 P = uv0 * uSrcSize; float cs = max(2.0, uDis.w); vec2 dir = vec2(cos(uDis.y), sin(uDis.y));
      float hit = 0.0; vec4 hc = vec4(0.0);
      for(int k=0;k<14;k++){
        float dist = float(k) * cs * 0.8;
        vec2 Q = P - dir * dist;
        vec2 cell = floor(Q / cs);
        vec2 cc = (cell + 0.5) * cs;
        float r = hash(cell * 0.173 + 3.1);
        float along = dot(cc / uSrcSize - 0.5, -dir) + 0.5;
        float th = mix(along, r, 0.45);
        float lp = clamp((uDis.x * 1.5 - th) * 2.5, 0.0, 1.0);
        float fly = lp * uDis.z * (0.6 + r);
        if(lp <= 0.0){ if(k==0){ hit = 1.0; hc = vec4(c.rgb, a); } break; }
        if(abs(fly - dist) < cs * 0.55 && segA(cc / uSrcSize) > 0.5){
          hc = vec4(samp(Q / uSrcSize).rgb, 1.0 - lp); hit = 1.0; break;
        }
      }
      if(hit > 0.0){ c.rgb = hc.rgb; a = hc.a; } else { a = 0.0; }
    }
    if(uFillOn==1){
      vec3 f = texture(uFill, uv0).rgb;
      vec3 bw = vec3(luma(c.rgb));
      vec3 scr = 1.0 - (1.0 - bw) * (1.0 - f);
      c.rgb = mix(c.rgb, mix(scr, f * (0.35 + bw), 0.35), uFillMix * a);
      c.rgb = mix(c.rgb, vec3(1.0), (1.0 - a) * uFillMix);
      a = mix(a, 1.0, uFillMix);
    }
    if(uSegInvert==1) a = 1.0 - a;
    // contorno neon e aura de energia
    if(uOutline.w > 0.001 || uAura.w > 0.001){
      float ring = 0.0, ring2 = 0.0;
      for(int i=0;i<12;i++){
        float an = float(i) * 0.5236;
        vec2 d = vec2(cos(an), sin(an)) * tx;
        ring = max(ring, segA(uv0 + d * uOutlineW));
        ring2 = max(ring2, segA(uv0 + d * uOutlineW * (2.5 + uOutlineGlow * 3.0)));
      }
      float inside = segA(uv0);
      float edge = clamp(ring - inside, 0.0, 1.0);
      float glow = clamp(ring2 - inside, 0.0, 1.0) * 0.6;
      vec4 oc = vec4(uOutline.rgb, max(edge, glow * uOutlineGlow) * uOutline.w);
      if(uAura.w > 0.001){
        float n = hash(floor(uv0 * uSrcSize / 6.0) + floor(uTime * 12.0));
        float flick = 0.5 + 0.5 * sin(uTime * 9.0 + (uv0.x + uv0.y) * 40.0);
        float au = clamp(ring2 - inside, 0.0, 1.0) * step(0.55, n) * flick * uAura.w;
        oc.rgb = mix(oc.rgb, uAura.rgb, au); oc.a = max(oc.a, au);
      }
      if(uSegBgBlur > 0.5){ c.rgb = mix(oc.rgb, c.rgb, a); a = 1.0; }
      else { c.rgb = mix(oc.rgb, c.rgb, a); c.a = max(c.a * a, oc.a); a = 1.0; }
    }
    if(uSegBgBlur > 0.5){
      vec3 bl = vec3(0.0);
      for(int i=0;i<16;i++){ float an = float(i)*2.39996; float rr = uSegBgBlur*sqrt((float(i)+0.5)/16.0); bl += samp(uv + vec2(cos(an),sin(an))*rr*tx).rgb; }
      c.rgb = mix(bl/16.0, c.rgb, a);
    } else {
      c.a *= a;
    }
  }
  // ----- chroma key -----
  if(uChroma==1){
    vec2 cc = vec2(dot(c.rgb, vec3(-0.1687,-0.3313,0.5)), dot(c.rgb, vec3(0.5,-0.4187,-0.0813)));
    vec2 kk = vec2(dot(uKey, vec3(-0.1687,-0.3313,0.5)), dot(uKey, vec3(0.5,-0.4187,-0.0813)));
    float d = distance(cc, kk);
    float a = smoothstep(uTol, uTol + uSoft + 0.0001, d);
    float sp = uSpill * (1.0 - smoothstep(uTol, uTol + uSoft*3.0 + 0.05, d));
    c.rgb = mix(c.rgb, vec3(luma(c.rgb)), sp);
    c.a *= a;
  }
  if(uColorOn==1) c.rgb = grade(c.rgb);
  if(uLut3On==1){ vec3 lc = clamp(c.rgb, 0.0, 1.0) * ((uLut3Size - 1.0) / uLut3Size) + 0.5 / uLut3Size; c.rgb = mix(c.rgb, texture(uLut3, lc).rgb, uLut3Amt); }
  if(uSketch > 0){
    vec2 o = tx * 1.5;
    float tl = luma(samp(uv + vec2(-o.x, -o.y)).rgb), tc = luma(samp(uv + vec2(0.0, -o.y)).rgb), tr = luma(samp(uv + vec2(o.x, -o.y)).rgb);
    float ml = luma(samp(uv + vec2(-o.x, 0.0)).rgb), mr = luma(samp(uv + vec2(o.x, 0.0)).rgb);
    float bl = luma(samp(uv + vec2(-o.x, o.y)).rgb), bc = luma(samp(uv + vec2(0.0, o.y)).rgb), br = luma(samp(uv + vec2(o.x, o.y)).rgb);
    float gx = -tl - 2.0*ml - bl + tr + 2.0*mr + br, gy = -tl - 2.0*tc - tr + bl + 2.0*bc + br;
    float edge = clamp(length(vec2(gx, gy)) * 2.2 * uSketchAmt, 0.0, 1.0);
    float L = luma(c.rgb);
    float hatch = step(0.5, fract((p.x + p.y) / 7.0)) * (1.0 - smoothstep(0.15, 0.55, L)) * 0.5;
    float ink = clamp(edge + hatch, 0.0, 1.0);
    vec3 res;
    if(uSketch==1) res = mix(uPaper, uInk, ink);                                   // lápis
    else if(uSketch==2) res = mix(mix(uPaper, c.rgb*1.1+0.1, 0.7), uInk, ink*0.85);  // lápis de cor
    else if(uSketch==3){ vec3 q = floor(c.rgb*5.0+0.5)/5.0; res = mix(mix(uPaper, q, 0.85), q*0.45, edge*0.8); } // aquarela
    else res = mix(vec3(0.02), uInk, edge) + uInk * edge * 0.6;                     // neon
    c.rgb = res;
  }
  if(uInvert==1) c.rgb = 1.0 - c.rgb;
  if(uHalftone > 0.5){
    float hs = uHalftone;
    vec2 cell = (floor(p / hs) + 0.5) * hs;
    vec3 mc = uMap * vec3(cell, 1.0); vec2 uvc = mc.xy / mc.z;
    vec4 sc = samp(uvc);
    float lum = luma(sc.rgb);
    float r = sqrt(clamp(1.0 - lum, 0.0, 1.0)) * hs * 0.62;
    float d = length(p - cell);
    float dotA = 1.0 - smoothstep(r - 0.8, r + 0.8, d);
    c.rgb = mix(uHtBg.rgb, uHtColor, dotA);
    c.a = mix(uHtBg.a, 1.0, dotA) * sc.a;
  }
  if(uPosterize > 1.5) c.rgb = floor(c.rgb * uPosterize) / (uPosterize - 1.0);
  // vinheta
  if(abs(uVig.x) > 0.001){
    vec2 q = uv0 - 0.5;
    q.x *= mix(1.0, uFit.x/uFit.y, uVig.z);
    float d = length(q) * 1.414;
    float v = smoothstep(uVig.y, uVig.y + uVig.w + 0.001, d);
    if(uVig.x > 0.0) c.rgb *= 1.0 - uVig.x * v; else c.rgb = mix(c.rgb, vec3(1.0), -uVig.x * v);
  }
  // borda e cantos
  vec2 lp = (uv0 - vec2(uCrop.x, uCrop.z)) / vec2(1.0 - uCrop.x - uCrop.y, 1.0 - uCrop.z - uCrop.w);
  vec2 sz = uFit * vec2(1.0 - uCrop.x - uCrop.y, 1.0 - uCrop.z - uCrop.w);
  vec2 pp = lp * sz;
  if(uRadius > 0.5){
    vec2 q = abs(pp - sz*0.5) - (sz*0.5 - vec2(uRadius));
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
    c.a *= 1.0 - smoothstep(-1.0, 0.5, sd);
    if(uBorder.w > 0.5) { float bw = smoothstep(-uBorder.w-1.0, -uBorder.w, sd); c.rgb = mix(c.rgb, uBorder.rgb, bw); }
  } else if(uBorder.w > 0.5){
    float e = min(min(pp.x, sz.x - pp.x), min(pp.y, sz.y - pp.y));
    if(e < uBorder.w){ c.rgb = uBorder.rgb; c.a = 1.0; }
  }
  if(uGrain > 0.001){ float n = hash(p + fract(uTime*7.13)*100.0) - 0.5; c.rgb += n * uGrain * 0.35; }
  c = clamp(c, 0.0, 1.0);
  c.a *= maskAlpha(p);
  if(uPaintOn==1) c.a *= texture(uPaint, p / uProj).r;
  frag = vec4(c.rgb * c.a, c.a);
}`;

// ---------- desfoque gaussiano separável ----------
const BLUR_FS = COMMON + `
uniform sampler2D uTex; uniform vec2 uDir; uniform float uRad;
void main(){
  vec2 uv = gl_FragCoord.xy / uOut;
  vec2 st = uDir / uOut;
  float sigma = max(uRad / 2.5, 0.5);
  vec4 sum = vec4(0.0); float wsum = 0.0;
  float stepPx = max(1.0, uRad / 16.0);
  for(int i=-16;i<=16;i++){
    float x = float(i) * stepPx;
    float w = exp(-0.5 * x * x / (sigma*sigma));
    sum += texture(uTex, uv + st * x) * w; wsum += w;
  }
  frag = sum / wsum;
}`;

// ---------- composição sobre o acumulado ----------
const COMP_FS = COMMON + `
uniform sampler2D uDst; uniform sampler2D uLayer; uniform sampler2D uShadow; uniform sampler2D uGlow;
uniform float uOpacity; uniform int uBlend; uniform int uShadowOn; uniform vec2 uShadowOff; uniform float uShadowOp;
uniform int uGlowOn; uniform float uGlowAmt;
uniform int uMask; uniform float uMaskP;   // 1-4 limpar, 5 íris
uniform vec4 uDip;   // rgb + quantidade (mergulhar no preto/branco)
uniform int uMatteOn; uniform sampler2D uMatte; uniform int uMatteInv; uniform int uMatteLuma;
vec3 blendf(vec3 b, vec3 s){
  if(uBlend==1) return b*s;
  if(uBlend==2) return 1.0-(1.0-b)*(1.0-s);
  if(uBlend==3) return mix(2.0*b*s, 1.0-2.0*(1.0-b)*(1.0-s), step(0.5, b));
  if(uBlend==4) return min(b+s, 1.0);
  if(uBlend==5) return min(b,s);
  if(uBlend==6) return max(b,s);
  if(uBlend==7) return abs(b-s);
  return s;
}
void main(){
  vec2 uv = gl_FragCoord.xy / uOut;
  vec4 d = texture(uDst, uv);
  vec4 s = texture(uLayer, uv);
  if(uGlowOn==1){ vec4 g = texture(uGlow, uv); s.rgb += g.rgb * uGlowAmt; s.a = max(s.a, min(1.0, g.a*uGlowAmt)); }
  if(uDip.w > 0.0) s.rgb = mix(s.rgb, uDip.rgb * s.a, uDip.w);
  float m = 1.0;
  vec2 p = vec2(gl_FragCoord.x, uOut.y - gl_FragCoord.y) / uOut;
  if(uMask==1) m = step(1.0 - uMaskP, p.x);
  if(uMask==2) m = step(p.x, uMaskP);
  if(uMask==3) m = step(1.0 - uMaskP, p.y);
  if(uMask==4) m = step(p.y, uMaskP);
  if(uMask==5){ vec2 q = (p - 0.5) * vec2(uOut.x/uOut.y, 1.0); m = step(length(q), uMaskP * 1.2); }
  float k = uOpacity * m;
  if(uMatteOn==1){
    vec4 mt = texture(uMatte, uv);
    float ma = uMatteLuma==1 ? (mt.a > 0.0001 ? luma(mt.rgb/mt.a)*mt.a : 0.0) : mt.a;
    if(uMatteInv==1) ma = 1.0 - ma;
    k *= ma;
  }
  s *= k;
  if(uShadowOn==1){
    float sa = texture(uShadow, uv - uShadowOff / uOut).a * uShadowOp * k;
    d = vec4(d.rgb * (1.0 - sa), d.a + sa*(1.0-d.a));
  }
  vec3 bs = s.a > 0.0001 ? s.rgb / s.a : vec3(0.0);
  vec3 bd = d.a > 0.0001 ? d.rgb / d.a : vec3(0.0);
  vec3 mixed = blendf(bd, bs);
  vec3 col = (uBlend==0) ? s.rgb : mixed * s.a * d.a + s.rgb * (1.0 - d.a);
  frag = vec4(col + d.rgb * (1.0 - s.a), s.a + d.a * (1.0 - s.a));
}`;

const COPY_FS = COMMON + `
uniform sampler2D uTex; uniform vec4 uBg; uniform int uChecker;
void main(){
  vec2 uv = gl_FragCoord.xy / uOut;
  vec4 c = texture(uTex, uv);
  vec3 bg = uBg.rgb;
  if(uChecker==1){ vec2 q = floor(gl_FragCoord.xy / 12.0); bg = mod(q.x+q.y, 2.0) < 1.0 ? vec3(0.22) : vec3(0.3); }
  frag = vec4(c.rgb + bg * (1.0 - c.a) * uBg.a, c.a + (1.0 - c.a) * uBg.a);
}`;

class Engine {
  constructor(canvas, opt = {}) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, alpha: !!opt.alpha, preserveDrawingBuffer: true, antialias: false });
    if (!gl) throw new Error('WebGL2 não disponível');
    this.gl = gl;
    this.progs = {
      layer: this.prog(LAYER_FS), blur: this.prog(BLUR_FS), comp: this.prog(COMP_FS), copy: this.prog(COPY_FS)
    };
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.texCache = new Map();
    this.fbos = [];
    this.w = 0; this.h = 0;
    this.lutTex = this.makeTex(256, 1);
    this.emptyTex = this.makeTex(1, 1);
    gl.bindTexture(gl.TEXTURE_2D, this.emptyTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
    this.segTex = this.makeTex(1, 1);
    this.faceTex = this.makeTex(1, 1);
  }

  prog(fs) {
    const gl = this.gl;
    const mk = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, mk(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    p.u = {};
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      const name = info.name.replace(/\[0\]$/, '');
      p.u[name] = gl.getUniformLocation(p, info.name);
    }
    return p;
  }

  makeTex(w, h) {
    const gl = this.gl;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  }

  resize(w, h) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h));
    if (w === this.w && h === this.h) return;
    const gl = this.gl;
    this.w = w; this.h = h;
    this.canvas.width = w; this.canvas.height = h;
    for (const f of this.fbos) { gl.deleteFramebuffer(f.fb); gl.deleteTexture(f.tex); }
    this.fbos = [];
    for (let i = 0; i < 8; i++) {
      const tex = this.makeTex(w, h);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      this.fbos.push({ fb, tex });
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // Envia uma fonte (vídeo, imagem, canvas) para textura
  upload(key, src, dynamic) {
    const gl = this.gl;
    let e = this.texCache.get(key);
    const w = src.videoWidth || src.naturalWidth || src.width;
    const h = src.videoHeight || src.naturalHeight || src.height;
    if (!w || !h) return null;
    if (!e) { e = { tex: this.makeTex(1, 1), w: 0, h: 0, ver: null }; this.texCache.set(key, e); }
    const ver = dynamic ? Math.random() : (src.__key || src.src || 'x');
    if (e.ver !== ver || e.w !== w || e.h !== h) {
      gl.bindTexture(gl.TEXTURE_2D, e.tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      try {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      } catch (err) { return null; }
      e.w = w; e.h = h; e.ver = ver;
    }
    e.used = performance.now();
    return e;
  }

  dropTex(key) {
    const e = this.texCache.get(key);
    if (e) { this.gl.deleteTexture(e.tex); this.texCache.delete(key); }
  }

  gcTextures() {
    const now = performance.now();
    for (const [k, e] of this.texCache) if (now - (e.used || 0) > 20000) this.dropTex(k);
  }

  uploadMask(tex, data, w, h, channels) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (data instanceof HTMLCanvasElement || (typeof OffscreenCanvas !== 'undefined' && data instanceof OffscreenCanvas)) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data);
    } else if (channels === 1) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    }
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }

  draw(prog, fbo, setup) {
    const gl = this.gl;
    gl.useProgram(prog);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo ? fbo.fb : null);
    gl.viewport(0, 0, this.w, this.h);
    gl.uniform2f(prog.u.uOut, this.w, this.h);
    if (prog.u.uQ) gl.uniform1f(prog.u.uQ, this.q);
    let unit = 0;
    const bindTex = (name, tex, is3d) => {
      if (!prog.u[name]) return;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(is3d ? gl.TEXTURE_3D : gl.TEXTURE_2D, tex);
      gl.uniform1i(prog.u[name], unit);
      unit++;
    };
    setup(prog.u, bindTex);
    gl.bindVertexArray(this.vao);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // texturas 3D das LUTs
  lut3Empty() {
    if (this._lut0) return this._lut0;
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_3D, t);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this._lut0 = t; return t;
  }
  lut3(path) {
    this._luts = this._luts || new Map();
    if (this._luts.has(path)) return this._luts.get(path);
    let e = null;
    try {
      const cube = G.parseCube(require('fs').readFileSync(path, 'utf8'));
      if (cube) {
        const gl = this.gl, t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_3D, t);
        gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.CLAMP_TO_EDGE);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB16F, cube.size, cube.size, cube.size, 0, gl.RGB, gl.FLOAT, cube.data);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        e = { tex: t, size: cube.size };
      }
    } catch (err) { console.warn(err); }
    this._luts.set(path, e);
    return e;
  }

  // Início de um quadro
  begin(q, transparent) {
    this.q = q;
    this.acc = 0; this.accAlt = 1;
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbos[0].fb);
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(0, 0, 0, transparent ? 0 : 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.BLEND);
  }

  blurInto(srcIdx, dstIdx, tmpIdx, radiusPx) {
    const r = radiusPx * this.q;
    this.draw(this.progs.blur, this.fbos[tmpIdx], (u, bt) => { bt('uTex', this.fbos[srcIdx].tex); this.gl.uniform2f(u.uDir, 1, 0); this.gl.uniform1f(u.uRad, r); });
    this.draw(this.progs.blur, this.fbos[dstIdx], (u, bt) => { bt('uTex', this.fbos[tmpIdx].tex); this.gl.uniform2f(u.uDir, 0, 1); this.gl.uniform1f(u.uRad, r); });
    if (r > 30) { // segunda passada para desfoques grandes
      this.draw(this.progs.blur, this.fbos[tmpIdx], (u, bt) => { bt('uTex', this.fbos[dstIdx].tex); this.gl.uniform2f(u.uDir, 1, 0); this.gl.uniform1f(u.uRad, r * 0.7); });
      this.draw(this.progs.blur, this.fbos[dstIdx], (u, bt) => { bt('uTex', this.fbos[tmpIdx].tex); this.gl.uniform2f(u.uDir, 0, 1); this.gl.uniform1f(u.uRad, r * 0.7); });
    }
  }

  // Desenha uma camada. L = parâmetros já calculados pelo renderizador
  layer(L) {
    const gl = this.gl;
    const LAYER = 2, B1 = 3, B2 = 4, B3 = 5, B4 = 6, MATTE = 7;
    if (L.matte) this.passLayer(L.matte, MATTE);
    this.passLayer(L, LAYER);
    this.finishLayer(L, L.matte ? MATTE : -1);
  }

  passLayer(L, target) {
    const gl = this.gl;
    let srcTex = L.tex, flip = 0, sw = L.srcW, sh = L.srcH;
    if (L.adjust) {
      srcTex = this.fbos[this.acc].tex; flip = 1; sw = this.w / this.q; sh = this.h / this.q;
    }
    const col = L.color;
    this.draw(this.progs.layer, this.fbos[target], (u, bt) => {
      bt('uSrc', srcTex);
      gl.uniform2f(u.uSrcSize, sw, sh);
      gl.uniform1i(u.uFlipSrc, flip);
      gl.uniformMatrix3fv(u.uMap, false, L.map);
      gl.uniform4f(u.uCrop, L.crop.l / 100, L.crop.r / 100, L.crop.t / 100, L.crop.b / 100);
      gl.uniform2f(u.uFit, L.fitW, L.fitH);
      const fx = L.fx;
      gl.uniform1i(u.uMirror, fx.mirror === 'h' ? 1 : fx.mirror === 'v' ? 2 : 0);
      gl.uniform1f(u.uPixelate, fx.pixelate || 0);
      gl.uniform1f(u.uSharpen, (col.sharpen || 0) / 100);
      gl.uniform1f(u.uGrain, (fx.grain || 0) / 100);
      gl.uniform1f(u.uTime, L.time || 0);
      gl.uniform1f(u.uPosterize, fx.posterize || 0);
      gl.uniform1i(u.uInvert, fx.invert ? 1 : 0);
      const sk = fx.sketch || {};
      gl.uniform1i(u.uSketch, { sketch: 1, sketchColor: 2, watercolor: 3, neonSketch: 4 }[sk.mode] || 0);
      if (sk.mode) { const ik = U.hexToRgb(sk.ink || '#222222'), pp = U.hexToRgb(sk.paper || '#f4f1ea'); gl.uniform3f(u.uInk, ik[0], ik[1], ik[2]); gl.uniform3f(u.uPaper, pp[0], pp[1], pp[2]); gl.uniform1f(u.uSketchAmt, (sk.amount ?? 60) / 60); }
      gl.uniform1f(u.uHalftone, (fx.halftone && fx.halftone.size) || 0);
      if (fx.halftone && fx.halftone.size) {
        const hc = U.hexToRgb(fx.halftone.color || '#000000'), hb = U.hexToRgb(fx.halftone.bg || '#ffffff');
        gl.uniform3f(u.uHtColor, hc[0], hc[1], hc[2]);
        gl.uniform4f(u.uHtBg, hb[0], hb[1], hb[2], fx.halftone.transparent ? 0 : 1);
      }
      const bc = U.hexToRgb(fx.border.color);
      gl.uniform4f(u.uBorder, bc[0], bc[1], bc[2], fx.border.width || 0);
      gl.uniform1f(u.uRadius, fx.border.radius || 0);
      const ch = fx.chroma;
      gl.uniform1i(u.uChroma, ch.on ? 1 : 0);
      const kc = U.hexToRgb(ch.color);
      gl.uniform3f(u.uKey, kc[0], kc[1], kc[2]);
      gl.uniform1f(u.uTol, ch.tol / 250);
      gl.uniform1f(u.uSoft, ch.soft / 250);
      gl.uniform1f(u.uSpill, ch.spill / 100);
      // recorte de pessoa
      const seg = L.seg;
      gl.uniform1i(u.uSeg, seg ? 1 : 0);
      if (seg) {
        this.uploadMask(this.segTex, seg.data, seg.w, seg.h, 1);
        gl.uniform1f(u.uSegThr, seg.thr);
        gl.uniform1f(u.uSegFeather, seg.feather);
        gl.uniform1i(u.uSegInvert, seg.invert ? 1 : 0);
        gl.uniform1f(u.uSegBgBlur, seg.bgBlur || 0);
        const oc = U.hexToRgb(seg.outlineColor || '#00e5ff');
        gl.uniform4f(u.uOutline, oc[0], oc[1], oc[2], seg.outline ? (seg.outlineOpacity ?? 1) : 0);
        gl.uniform1f(u.uOutlineW, seg.outlineWidth || 6);
        gl.uniform1f(u.uOutlineGlow, (seg.outlineGlow || 0) / 100);
        const ac = U.hexToRgb(seg.auraColor || '#7cf9ff');
        gl.uniform4f(u.uAura, ac[0], ac[1], ac[2], seg.aura ? (seg.auraAmount || 60) / 100 : 0);
        gl.uniform1i(u.uFillOn, seg.fillTex ? 1 : 0);
        gl.uniform1f(u.uFillMix, (seg.fillMix ?? 85) / 100);
                gl.uniform1i(u.uDisOn, seg.dis > 0 ? 1 : 0);
        gl.uniform4f(u.uDis, seg.dis || 0, (seg.disAngle || 0) * Math.PI / 180, seg.disDist || 300, seg.disSize || 8);
      } else { gl.uniform4f(u.uOutline, 0, 0, 0, 0); gl.uniform4f(u.uAura, 0, 0, 0, 0); gl.uniform1i(u.uDisOn, 0); }
      bt('uSegTex', this.segTex);
      bt('uFill', (seg && seg.fillTex) ? seg.fillTex : this.emptyTex);
      if (!seg) gl.uniform1i(u.uFillOn, 0);
      // rosto
      const face = L.faceData;
      gl.uniform1i(u.uFace, face ? 1 : 0);
      if (face) {
        this.uploadMask(this.faceTex, face.mask);
        const f = L.face;
        gl.uniform1f(u.uSmooth, f.smooth / 100);
        gl.uniform1f(u.uTexture, f.texture / 100);
        gl.uniform1f(u.uTone, f.tone / 100);
        gl.uniform1f(u.uDark, f.darkCircles / 100);
        gl.uniform1f(u.uBright, f.brighten / 100);
        gl.uniform1f(u.uFaceScale, face.scale);
        const n = Math.min(12, face.warps.length);
        const A = new Float32Array(48), Bv = new Float32Array(48);
        for (let i = 0; i < n; i++) { A.set(face.warps[i].a, i * 4); Bv.set(face.warps[i].b, i * 4); }
        gl.uniform4fv(u.uWarpA, A);
        gl.uniform4fv(u.uWarpB, Bv);
        gl.uniform1i(u.uWarpN, n);
      } else gl.uniform1i(u.uWarpN, 0);
      bt('uFaceMask', this.faceTex);
      // LUT 3D (.cube)
      const lut = L.lut && L.lut.path ? this.lut3(L.lut.path) : null;
      gl.uniform1i(u.uLut3On, lut ? 1 : 0);
      bt('uLut3', lut ? lut.tex : this.lut3Empty(), true);
      if (lut) { gl.uniform1f(u.uLut3Amt, (L.lut.amount ?? 100) / 100); gl.uniform1f(u.uLut3Size, lut.size); }
      // cor
      gl.uniform1i(u.uColorOn, L.colorOn ? 1 : 0);
      if (L.colorOn) {
        gl.uniform1f(u.uTemp, col.temp / 100); gl.uniform1f(u.uTint, col.tint / 100);
        gl.uniform1f(u.uExposure, col.exposure); gl.uniform1f(u.uContrast, col.contrast / 100);
        gl.uniform1f(u.uHigh, col.highlights / 100); gl.uniform1f(u.uShad, col.shadows / 100);
        gl.uniform1f(u.uWhites, col.whites / 100); gl.uniform1f(u.uBlacks, col.blacks / 100);
        gl.uniform1f(u.uSat, col.saturation / 100); gl.uniform1f(u.uVib, col.vibrance / 100);
        gl.uniform1f(u.uFade, col.fade / 100); gl.uniform1f(u.uLookAmt, col.lookAmount / 100);
        gl.uniform1i(u.uLook, G.LOOK_INDEX[col.look] || 0);
        const w = col.wheels;
        const wc = (o) => { const a = Math.atan2(o.y, o.x), r = Math.min(1, Math.hypot(o.x, o.y)) * 0.25; return [Math.cos(a) * r, Math.cos(a - 2.094) * r, Math.cos(a + 2.094) * r]; };
        gl.uniform3fv(u.uWS, wc(w.shadows)); gl.uniform3fv(u.uWM, wc(w.mids)); gl.uniform3fv(u.uWH, wc(w.highs));
        gl.uniform3f(u.uWL, w.shadows.l / 300, w.mids.l / 300, w.highs.l / 300);
        const names = ['red', 'orange', 'yellow', 'green', 'aqua', 'blue', 'purple', 'magenta'];
        const hv = new Float32Array(24);
        names.forEach((n, i) => { const h = col.hsl[n]; hv[i * 3] = h.h; hv[i * 3 + 1] = h.s / 100; hv[i * 3 + 2] = h.l / 100; });
        gl.uniform3fv(u.uHsl, hv);
        const v = col.vignette;
        gl.uniform4f(u.uVig, v.amount / 100, v.mid / 100, v.round / 100, v.feather / 100);
        const cv = col.curves;
        const lutOn = !(G.isIdentityCurve(cv.master) && G.isIdentityCurve(cv.r) && G.isIdentityCurve(cv.g) && G.isIdentityCurve(cv.b));
        gl.uniform1i(u.uLutOn, lutOn ? 1 : 0);
        if (lutOn) {
          const key = JSON.stringify(cv);
          if (this._lutKey !== key) {
            const m = G.curveLut(cv.master), r = G.curveLut(cv.r), g = G.curveLut(cv.g), b = G.curveLut(cv.b);
            const data = new Uint8Array(256 * 4);
            const at = (lut, x) => lut[Math.round(U.clamp(x, 0, 1) * 255)];
            for (let i = 0; i < 256; i++) {
              data[i * 4] = Math.round(at(r, m[i]) * 255);
              data[i * 4 + 1] = Math.round(at(g, m[i]) * 255);
              data[i * 4 + 2] = Math.round(at(b, m[i]) * 255);
              data[i * 4 + 3] = 255;
            }
            gl.bindTexture(gl.TEXTURE_2D, this.lutTex);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
            this._lutKey = key;
          }
        }
      } else {
        gl.uniform1i(u.uLutOn, 0);
        gl.uniform4f(u.uVig, 0, 0, 0, 0);
      }
      bt('uLut', this.lutTex);
      gl.uniform2f(u.uProj, S.p.settings.width, S.p.settings.height);
      if (L.paint) { if (!this.paintTex) this.paintTex = this.makeTex(1, 1); if (this._paintVer !== L.paint.__ver || this._paintCv !== L.paint) { this.uploadMask(this.paintTex, L.paint); this._paintVer = L.paint.__ver; this._paintCv = L.paint; } }
      gl.uniform1i(u.uPaintOn, L.paint ? 1 : 0);
      bt('uPaint', L.paint ? this.paintTex : this.emptyTex);
      // máscara
      const mk = L.maskShape;
      const mt = { rect: 1, ellipse: 2, pen: 3 }[mk && mk.type] || 0;
      gl.uniform1i(u.uMaskType, (mt === 3 && (!mk.points || mk.points.length < 3)) ? 0 : mt);
      if (mt) {
        gl.uniform4f(u.uMaskRect, mk.x + S.p.settings.width / 2, mk.y + S.p.settings.height / 2, mk.w, mk.h);
        gl.uniform1f(u.uMaskFeather, mk.feather || 0);
        gl.uniform1i(u.uMaskInv, mk.invert ? 1 : 0);
        if (u.uMaskExp) gl.uniform1f(u.uMaskExp, mk.expand || 0);
        if (u.uMaskOp) gl.uniform1f(u.uMaskOp, mk.opacity == null ? 1 : mk.opacity / 100);
        gl.uniform1f(u.uMaskRot, (mk.rot || 0) * Math.PI / 180);
        const pts = new Float32Array(80);
        const n = Math.min(40, (mk.points || []).length);
        for (let i = 0; i < n; i++) { pts[i * 2] = mk.points[i][0] + S.p.settings.width / 2; pts[i * 2 + 1] = mk.points[i][1] + S.p.settings.height / 2; }
        gl.uniform2fv(u.uMaskPts, pts);
        gl.uniform1i(u.uMaskN, n);
      }
    });
  }

  finishLayer(L, matteIdx) {
    const gl = this.gl;
    const LAYER = 2, B1 = 3, B2 = 4, B3 = 5, B4 = 6;
    let layerIdx = LAYER;
    const blurR = (fx_blur(L));
    if (blurR > 0.3) { this.blurInto(LAYER, B1, B2, blurR); layerIdx = B1; }
    let glowOn = false, shadowOn = false;
    if ((L.fx.glow || 0) > 0) { this.blurInto(layerIdx, B3, B2, 18 + L.fx.glow * 0.3); glowOn = true; }
    if (L.fx.shadow && L.fx.shadow.on) { this.blurInto(layerIdx, B4, B2, Math.max(1, L.fx.shadow.blur)); shadowOn = true; }

    const dst = this.acc, out = this.accAlt;
    this.draw(this.progs.comp, this.fbos[out], (u, bt) => {
      bt('uDst', this.fbos[dst].tex);
      bt('uLayer', this.fbos[layerIdx].tex);
      bt('uShadow', shadowOn ? this.fbos[B4].tex : this.emptyTex);
      bt('uGlow', glowOn ? this.fbos[B3].tex : this.emptyTex);
      gl.uniform1f(u.uOpacity, L.opacity);
      gl.uniform1i(u.uBlend, G.BLEND_INDEX[L.blend] || 0);
      gl.uniform1i(u.uShadowOn, shadowOn ? 1 : 0);
      if (shadowOn) {
        const d = L.fx.shadow.dist * this.q;
        gl.uniform2f(u.uShadowOff, d * 0.7, -d * 0.7);
        gl.uniform1f(u.uShadowOp, L.fx.shadow.opacity / 100);
      }
      gl.uniform1i(u.uGlowOn, glowOn ? 1 : 0);
      gl.uniform1f(u.uGlowAmt, (L.fx.glow || 0) / 60);
      gl.uniform1i(u.uMask, L.mask || 0);
      gl.uniform1f(u.uMaskP, L.maskP || 0);
      gl.uniform4f(u.uDip, L.dip ? L.dip[0] : 0, L.dip ? L.dip[1] : 0, L.dip ? L.dip[2] : 0, L.dip ? L.dip[3] : 0);
      gl.uniform1i(u.uMatteOn, matteIdx >= 0 ? 1 : 0);
      bt('uMatte', matteIdx >= 0 ? this.fbos[matteIdx].tex : this.emptyTex);
      gl.uniform1i(u.uMatteInv, L.matteInvert ? 1 : 0);
      gl.uniform1i(u.uMatteLuma, L.matteLuma ? 1 : 0);
    });
    this.acc = out; this.accAlt = dst;
  }

  // Mostra o resultado no canvas
  present(checker, clearBg) {
    const gl = this.gl;
    this.draw(this.progs.copy, null, (u, bt) => {
      bt('uTex', this.fbos[this.acc].tex);
      gl.uniform4f(u.uBg, 0, 0, 0, clearBg ? 0 : 1);
      gl.uniform1i(u.uChecker, checker ? 1 : 0);
    });
  }

  // Lê os pixels do quadro (de baixo para cima)
  read(buf) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbos[this.acc].fb);
    gl.readPixels(0, 0, this.w, this.h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    return buf;
  }
}

function fx_blur(L) { return (L.fx.blur || 0) + (L.extraBlur || 0); }

window.Engine = Engine;
