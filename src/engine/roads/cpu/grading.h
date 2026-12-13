// Identical coefficient block and transfer functions to gradeShader.ts.
// f[1070..1089] is read-only for the duration of a frame, across all lanes.
#define GRADE (f+1070)
static inline vec3 gradeMap(vec3 c){
 const float *p=GRADE;
 if(p[0]>0.f){
  c=V3(min(65504.f,max(0.f,c.x)),min(65504.f,max(0.f,c.y)),min(65504.f,max(0.f,c.z)))*xyz(p);
  // The software rasterizer has already applied exposure to scene radiance.
  float peak=max(c.x,max(c.y,c.z));
  if(peak>.42f&&p[3]>0.f){
   float x=peak-.42f;
   c*=(.42f+x/(1.f+p[3]*x))/peak;
  }
 }
 return tonemap(c);
}

// Process four consecutive pixels per v128. Use the same helpers for the odd
// strip tail, single-pixel print edits and the tint of a parked rain splash.
typedef u32 Quad __attribute__((ext_vector_type(4),aligned(4),may_alias));
typedef struct{vec4 r,g,b;} FilmRGB;
// All conversion inputs fit in 16 bits. Signed conversions and pairwise
// min/max avoid the slower 32-bit unsigned and NaN-preserving emulations.
typedef int GradeInt __attribute__((ext_vector_type(4)));
#define FLOATS(x) __builtin_convertvector((GradeInt)(x),vec4)
#define UINTS(x) ((Quad)__builtin_convertvector((x),GradeInt))
#define FMAX(a,b) __builtin_wasm_pmax_f32x4((vec4)(a),(vec4)(b))
#define FMIN(a,b) __builtin_wasm_pmin_f32x4((vec4)(a),(vec4)(b))
static inline vec4 filmSat(vec4 x){return FMIN(1.f,FMAX(0.f,x));}
static inline vec4 filmSmooth(vec4 x){
 vec4 t=filmSat(x);
 return t*t*(3.f-2.f*t);
}
static inline vec4 filmLuma(FilmRGB c){return c.r*.2126f+c.g*.7152f+c.b*.0722f;}
static inline FilmRGB stockResponse(FilmRGB c){
 const float *p=GRADE;
 vec4 y=filmSat(filmLuma(c)+(c.r-c.g)*p[15]);
 vec4 q=1.f-y,bell=4.f*y*q;
 vec4 v=y+p[4]*q*q*q+bell*(p[6]+p[5]*(2.f*y-1.f));
 FilmRGB out={v,v,v};
 if(p[7]>0.f){
  vec4 shade=filmSmooth((y-.2f)*(1.f/.6f));
  vec4 r=(c.r-y)*p[7]+(p[8]+(p[12]-p[8])*shade)*bell;
  vec4 g=(c.g-y)*p[7]+(p[9]+(p[13]-p[9])*shade)*bell;
  vec4 b=(c.b-y)*p[7]+(p[10]+(p[14]-p[10])*shade)*bell;
  vec4 hi=FMAX(r,FMAX(g,b))/FMAX(1.f-v,.00001f);
  vec4 lo=-FMIN(r,FMIN(g,b))/FMAX(v,.00001f);
  vec4 edge=FMAX(.9f,FMAX(hi,lo));
  vec4 scale=(1.f-.01f/(edge-.8f))/edge;
  out=(FilmRGB){v+r*scale,v+g*scale,v+b*scale};
 }
 if(p[11]>=1.f)return out;
 return (FilmRGB){c.r+(out.r-c.r)*p[11],c.g+(out.g-c.g)*p[11],c.b+(out.b-c.b)*p[11]};
}
static inline vec3 printEmulsion(vec3 c){
 FilmRGB tint=stockResponse((FilmRGB){(vec4)c.x,(vec4)c.y,(vec4)c.z});
 return V3(tint.r.x,tint.g.x,tint.b.x);
}
static inline vec4 filmGrain(int x,int y){
 Quad n=((Quad){0u,1u,2u,3u}+(u32)x)*0x1f123bb5u+(u32)y*0x54dd5251u+0x9747b28cu;
 n^=n>>15;n*=0x85ebca6bu;n^=n>>13;
 return (FLOATS(n&65535u)+FLOATS(n>>16)-65535.f)*(1.f/65535.f);
}
static inline Quad develop(Quad pixel,int x,int y){
 const float *p=GRADE;
 FilmRGB c={
  FLOATS(pixel&255u)*(1.f/255.f),
  FLOATS((pixel>>8)&255u)*(1.f/255.f),
  FLOATS((pixel>>16)&255u)*(1.f/255.f)
 };
 if(p[11]>0.f)c=stockResponse(c);
 if(p[16]>0.f){
  vec4 u=((float)x+V4(.5f,1.5f,2.5f,3.5f))*(1.f/filmW)-.5f;
  float v=(y+.5f)*(1.f/filmH)-.5f;
  vec4 gain=1.f-p[16]*filmSmooth((u*u+v*v-.035f)*(1.f/.465f));
  c.r*=gain;c.g*=gain;c.b*=gain;
 }
 if(p[17]>0.f){
  vec4 gray=filmLuma(c);
  vec4 noise=p[17]*filmGrain(x,y)*(4.f*gray*(1.f-gray));
  c.r+=noise;c.g+=noise;c.b+=noise;
 }
 return 0xff000000u|UINTS(filmSat(c.r)*255.f+.5f)|
       (UINTS(filmSat(c.g)*255.f+.5f)<<8)|(UINTS(filmSat(c.b)*255.f+.5f)<<16);
}
static inline u32 positiveResponse(u32 pixel,int x,int y){return develop((Quad)pixel,x,y).x;}
static void developStripe(u32 *pixels){
 // Use the unjittered pixel origin including bleed, never the worker-local row.
 int x0=(int)floorf(filmX+.5f),y0=(int)floorf(filmY+.5f);
 for(int y=firstRow;y<lastRow;y++){
  u32 *row=pixels+(y-firstRow)*W;
  int x=0;
  for(;x+3<W;x+=4){
   Quad *quad=(Quad*)(row+x);
   *quad=develop(*quad,x0+x,y0+y);
  }
  for(;x<W;x++)row[x]=positiveResponse(row[x],x0+x,y0+y);
 }
}
#undef FLOATS
#undef UINTS
#undef FMAX
#undef FMIN
