// Camera-relative rain with depth from the actual rasterized view. The
// editor retains a compact copy for animation after the geometry has settled.
typedef unsigned short RainMask;
#define GROUND 32768u
static inline float frontDepth(int x,int y){
 if(rainMask)return (rainMask[y*W+x]&32767)*(1.f/16384.f);
 int i=(y-firstRow)*W+x;
 return max(opaque[i].iz,trans[i].iz);
}
static inline int roadPixel(int x,int y){
 if(rainMask)return rainMask[y*W+x]&GROUND;
 int i=(y-firstRow)*W+x;
 return !opaque[i].part&&opaque[i].iz>0.f&&trans[i].iz<=opaque[i].iz;
}
// Pigment and reflected light tint the streak. Fade its opacity when the
// background is already bright; rain cannot clip a lamp or a pale print.
static inline void streak(u32 *pixels,int x,int y,float z,float coverage,vec3 tint){
 if(x<0||x>=W||frontDepth(x,y)>z)return;
 u32 *p=pixels+(y-firstRow)*W+x;
 vec3 c=rgb(*p);
 *p=encode(c+(1.f-c)*(tint+c*.31f)*coverage);
}
static void showers(u32 *pixels){
 float velocity=f[21];
 float drift=right.x*velocity*.5f+right.z*1.65f;
 float wind=drift*.091f;
 float scale=max(1.f,filmH*(1.f/670.f));
 int count=(int)(filmW*filmH/(492.f*scale));
 vec3 tint=night?V3(.43f,.57f,.76f):V3(.62f,.72f,.78f);
 // Animated parked rain already has a developed plate. Tint the sparse
 // additions only, so the grade never accumulates on the underlying car.
 if(rainMask&&GRADE[11]>0.f)tint=printEmulsion(tint);
 for(int i=0;i<count;i++){
  float near=hash(i,23),speed=.64f+near*near*1.42f;
  float fall=clockTime*speed*.79f;
  float y=fract(hash(i,22)+fall)*filmH-filmY;
  float x=fract(hash(i,51)-fall*wind*filmH/filmW)*filmW;
  float depth=.036f+near*near*near*.48f;
  float slope=-wind+forward.x*velocity*.022f*(x/filmW-.5f);
  x-=filmX;
  float length=max(5.5f,filmH*(.008f+.013f*speed));
  if(x+max(0.f,length*slope)<-1.f||x+min(0.f,length*slope)>=W+1.f)continue;
  int y0=max(firstRow,(int)y),end=min(lastRow,(int)(y+length)+1);
  if(y0>=end)continue;
  float strength=(.068f+.078f*near)*(.72f+.33f*hash(i,6));
  for(int row=y0;row<end;row++){
   float d=(row+.5f-y),t=sat(d/length);
   float sx=x+d*slope;
   int left=(int)floorf(sx);
   float u=sx-left,opacity=strength*(4.f*t*(1.f-t))*(.64f+.56f*t);
   streak(pixels,left,row,depth,opacity*(1.f-u),tint);
   streak(pixels,left+1,row,depth,opacity*u,tint);
  }
 }
}
// A thin capillary crest bends the existing reflection, with a darker
// trailing trough. Reject pixels occluded by the vehicle, pavement furniture,
// glazing and hills, including when the same frame is split across workers.
static inline void crest(u32 *pixels,int x,int row,float rayX,float rayY,float weight){
 if(row<firstRow||row>=lastRow||weight<.001f||!roadPixel(x,row))return;
 u32 *dst=pixels+(row-firstRow)*W+x;
 vec3 c=rgb(*dst);
 vec3 reflected=filtered(mirror,mirrorW,mirrorH,
    (x+.5f+filmX)/filmW+rayX*.0036f,(row+.5f+filmY)/filmH+rayY*.012f);
 reflected=convert(reflected/(1.f+reflected));
 vec3 tint=night?V3(.026f,.041f,.085f):V3(.061f,.073f,.081f);
 if(rainMask&&GRADE[11]>0.f){
  vec3 light=printEmulsion(reflected*.71f+tint);
  *dst=encode(mixv(c,light+c*.25f,weight));
 }else *dst=encode(mixv(c,reflected*.71f+c*.25f+tint,weight));
}
static void splashes(u32 *pixels){
 if(!mirrorW||wet<.075f)return;
 // A 0.75 m grid wraps exactly around the 384 m circuit. Seed impacts in
 // world coordinates, not image coordinates, so the car travels past them.
 float ux=eye.x*f[22]+eye.z*f[23]-f[25];
 float uz=eye.z*f[22]-eye.x*f[23]+f[24];
 int a=(int)floorf(ux*(4.f/3.f)),b=(int)floorf(uz*(4.f/3.f));
 float fx=.5f*W/tanX,fy=.5f*H/tanY;
 for(int j=b-23;j<=b+23;j++)for(int i=a-23;i<=a+23;i++){
  int k=i&511;
  float age=fract(clockTime*1.27f+hash(k,j));
  if(age>=.62f)continue;
  float wx=(i+.135f+.73f*hash(k+853,j))*.75f+f[25];
  float wz=(j+.135f+.73f*hash(k,j-21))*.75f-f[24];
  vec3 delta=V3(wx*f[22]-wz*f[23],0.f,wx*f[23]+wz*f[22])-eye;
  float z=dot(delta,forward);
  if(z<.65f||z>16.5f)continue;
  float inv=1.f/z;
  float y=centreY-dot(delta,up)*fy*inv;
  float radius=(.019f+age*(.224f+.103f*hash(k+437,j)))*fx*inv;
  if(radius<1.4f||y+radius<firstRow||y-radius>lastRow)continue;
  float x=centreX+dot(delta,right)*fx*inv;
  if(x+radius<0.f||x-radius>W-1)continue;
  float height=max(.75f,radius*sat(eye.y*inv));
  float weight=wet*.61f*(1.f-smooth(.09f,.62f,age))*smooth(0.f,.066f,age)
       *(1.f-smooth(10.f,16.5f,z));
  int left=max(0,(int)__builtin_ceilf(x-radius)),end=min(W-1,(int)floorf(x+radius));
  for(int col=left;col<=end;col++){
   float dx=(col-x)/radius;
   float dy=sqrtf(max(0.f,1.f-dx*dx));
   for(int side=-1;side<=1;side+=2){
    float sy=y+side*dy*height-(col-x)*right.y;
    int row=(int)floorf(sy);
    float v=sy-row;
    crest(pixels,col,row,dx,dy*side,weight*(1.f-v));
    crest(pixels,col,row+1,dx,dy*side,weight*v);
   }
  }
 }
}
static void weather(u32 *pixels){
 splashes(pixels);
 showers(pixels);
}
EXPORT("animateRain") void animateRain(u32 *source,u32 *target,RainMask *mask,float time){
 firstRow=0;lastRow=H;clockTime=time;rainMask=mask;
 __builtin_memcpy(target,source,W*H*sizeof(u32));
 if(rain&&!studio)weather(target);
 rainMask=0;
}
