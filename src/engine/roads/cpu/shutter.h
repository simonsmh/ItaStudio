// Matched camera-space exposure. The moving image shares defocus' stripe
// scratch. The car, glass and lamp mask cannot contribute to any tap.
typedef signed char ShutterMask __attribute__((ext_vector_type(16)));
typedef unsigned char ShutterBytes __attribute__((ext_vector_type(16)));
#define TO_F32(x) __builtin_convertvector((GradeInt)(x),vec4)
#define TO_U32(x) ((Quad)__builtin_convertvector((x),GradeInt))
#define SQRT4(x) __builtin_wasm_sqrt_f32x4(x)
static inline vec4 shutterZ(int i){
 return V4(opaque[i].iz,opaque[i+1].iz,opaque[i+2].iz,opaque[i+3].iz);
}
static inline FilmRGB shutterLight(Quad pixel){
 vec4 r=TO_F32(pixel&255u),g=TO_F32((pixel>>8)&255u),b=TO_F32((pixel>>16)&255u);
 return (FilmRGB){r*r,g*g,b*b};
}
static void exposeStreet(u32 *pixels,u32 *tmp){
 const float *m=f+1110;
 const int rows=lastRow-firstRow;
 if(W<4)return;
 const float sx=2.f*tanX/W,sy=2.f*tanY/H;
 const float kx=.5f/sx,ky=-.5f/sy;
 const float limit=m[3];
 const int maxPairs=(int)m[7];
 for(int i=0;i<W*rows;i++){
  const Hit *h=opaque+i,*pane=trans+i;
  int car=(h->part&&(h->part->flags&CAR)) ||
          (pane->iz>h->iz&&pane->part&&(pane->part->flags&CAR));
  tmp[i]=car?0:pixels[i]; // encoded black has alpha 255
 }
 // Adjacent rays share a direction but each lane checks its own depth.
 // Align the four-pixel group to full-image coordinates, including film bleed.
 int first=(-(int)floorf(filmX+.5f))&3;
 for(int y=0;y<rows;y++){
  const float v=(centreY-(float)(y+firstRow))*sy;
  for(int origin=first?first-4:0;origin<W;origin+=4){
   // The last partial vector overlaps an earlier one. Always sample the
   // immutable copy, so odd widths do not accumulate a second exposure.
   int x=origin<0?0:origin>W-4?W-4:origin;
   int i=y*W+x;
   Quad source=*(Quad*)(tmp+i);
   if(!__builtin_wasm_any_true_v128((ShutterMask)source))continue;
   vec4 depths=shutterZ(i);
   Quad active=(Quad)(source!=0u);
   vec4 street=(vec4)((Quad)depths&active);
   float z=.25f*(street.x+street.y+street.z+street.w);
   if(__builtin_wasm_any_true_v128((ShutterMask)~active)){
    int n=-(int)(active.x+active.y+active.z+active.w);
    z*=4.f/n;
   }
   float u=((float)x+1.5f-centreX)*sx;
   // Angular velocity crossed with camera ray (u,v,-1), plus translation
   // divided by depth. The software framebuffer grows downward.
   float vx=m[0]*z-m[5]-m[6]*v;
   float vy=m[1]*z+m[4]+m[6]*u;
   float vz=m[2]*z+m[4]*v-m[5]*u;
   float dx=kx*(vx+u*vz),dy=ky*(vy+v*vz);
   float span=dx*dx+dy*dy;
   if(span<.397f)continue;
   float r=sqrtf(span);
   float excess=max(0.f,r-.6f*limit);
   float radius=min(r,.6f*limit)+(.4f*limit)*excess/(.4f*limit+excess);
   int pairs=min(maxPairs,1+(int)(radius*.58f));
   float advance=radius/(r*(pairs+.31f));
   dx*=advance;dy*=advance;
   FilmRGB base=shutterLight(source),sum=base;
   vec4 total=(vec4)1.f;
   vec4 gain=5.35f/__builtin_wasm_pmax_f32x4((vec4).012f,depths);
   for(int dir=-1;dir<=1;dir+=2){
    vec4 path=(vec4)1.f;
    for(int k=1;k<=pairs;k++){
     int ex=x+dir*(int)floorf(k*dx+.5f);
     int ey=y+dir*(int)floorf(k*dy+.5f);
     if(ex<0||ex>W-4||ey<0||ey>=rows)break;
     int j=ey*W+ex;
     Quad c=*(Quad*)(tmp+j);
     Quad open=(Quad)(c!=0u);
     vec4 delta=__builtin_wasm_abs_f32x4(depths-shutterZ(j));
     // A long exposure may jump over a thin post between samples. Test the
     // halfway point too and average both taps to reduce combing on lights.
     if(radius>1.8f*(pairs+.31f)){
      int mx=x+dir*(int)floorf((k-.5f)*dx+.5f);
      int my=y+dir*(int)floorf((k-.5f)*dy+.5f);
      int mid=my*W+mx;
      Quad halfway=*(Quad*)(tmp+mid);
      open&=(Quad)(halfway!=0u);
      delta=__builtin_wasm_pmax_f32x4(delta,__builtin_wasm_abs_f32x4(depths-shutterZ(mid)));
      c=(Quad)__builtin_wasm_avgr_u_i8x16((ShutterBytes)c,(ShutterBytes)halfway);
     }
     path=(vec4)((Quad)path&open)*filmSat(1.44f-delta*gain);
     vec4 weight=path*(1.f+.14f*(float)(dir*k)/pairs);
     FilmRGB tap=shutterLight(c);
     sum.r+=tap.r*weight;sum.g+=tap.g*weight;sum.b+=tap.b*weight;
     total+=weight;
    }
   }
   vec4 mix=smooth(.63f,1.85f,r)*filmSat((total-1.f)*.62f);
   vec4 w=mix/total;
   Quad result=0xff000000u|TO_U32(SQRT4(base.r*(1.f-mix)+sum.r*w)+.5f)|
     (TO_U32(SQRT4(base.g*(1.f-mix)+sum.g*w)+.5f)<<8)|
     (TO_U32(SQRT4(base.b*(1.f-mix)+sum.b*w)+.5f)<<16);
   Quad *dest=(Quad*)(pixels+i);
   *dest=(*dest&~active)|(result&active);
  }
 }
}
#undef TO_F32
#undef TO_U32
#undef SQRT4
