// Colour transfer, bilinear sampling and panel projection shared by the
// software design viewport, export renderer and road cameras.
typedef unsigned int u32;
typedef unsigned char byte;
typedef float vec3 __attribute__((ext_vector_type(3)));
typedef float vec2 __attribute__((ext_vector_type(2)));
typedef struct {u32 *data;int width,height;} Map;
#define EXPORT(name) __attribute__((export_name(name)))
#define V3(a,b,c) (vec3){a,b,c}
#define V2(a,b) (vec2){a,b}
#define GRAY(x) V3(x,x,x)
#define PI 3.14159265f
#define TAU 6.283185307f
#define dot(a,b) ((a).x*(b).x+(a).y*(b).y+(a).z*(b).z)
#define sqrtf(f) __builtin_sqrtf(f)
#define floorf(f) __builtin_floorf(f)
#define absf(f) __builtin_fabsf(f)
#define min(a,b) ((a)<(b)?(a):(b))
#define max(a,b) ((a)>(b)?(a):(b))
static inline float sat(float a){return min(max(a,0.f),1.f);}
static inline float fract(float a){return a-floorf(a);}
static inline float smooth(float a,float b,float x){
 float f=sat((x-a)/(b-a));return f*f*(3.f-2.f*f);
}
static inline vec3 norm(vec3 a){return a*(1.f/sqrtf(dot(a,a)+.00000001f));}
static inline float power2(float x){return x*x;}
static inline float power4(float x){return power2(power2(x));}
static inline vec3 mixv(vec3 a,vec3 b,float t){return a+(b-a)*t;}
static inline float length2(float x,float y){return sqrtf(x*x+y*y);}
static inline float hash(int x,int y){
 u32 a=(u32)x*0x1f123bb5u+(u32)y*0x54dd5251u;
 a^=a>>15;a*=0x85ebca6bu;a^=a>>13;
 return (a&0xffffff)*(1.f/16777216.f);
}
static inline vec3 rgb(u32 p){
 vec3 v=V3((float)(p&255),(float)((p>>8)&255),(float)((p>>16)&255));
 return v*(1.f/255.f);
}
static inline vec3 linear(vec3 v){return v*v*(.76f+v*.24f);}
static inline vec3 texel(Map m,float x,float y,float *alpha){
 int w=m.width,h=m.height;
 float u=sat(x)*((float)w-1.001f),v=sat(y)*((float)h-1.001f);
 if(w<=1)u=0;if(h<=1)v=0;
 int ix=(int)u,iy=(int)v;u-=ix;v-=iy;
 u32 *p=m.data+iy*w+ix;
 int stepX=w>1,stepY=h>1?w:0;
 u32 a=p[0],b=p[stepX],c=p[stepY],d=p[stepX+stepY];
 if(alpha)*alpha=(((a>>24)*(1.f-u)+(b>>24)*u)*(1.f-v)+((c>>24)*(1.f-u)+(d>>24)*u)*v)*(1.f/255.f);
 return mixv(mixv(rgb(a),rgb(b),u),mixv(rgb(c),rgb(d),u),v);
}
static inline vec3 tex2(Map m,vec2 uv){return texel(m,uv.x,uv.y,(float*)0);}
static inline u32 encode(vec3 v){
 return 0xff000000 | (u32)(sat(v.x)*255.f+.5f) | ((u32)(sat(v.y)*255.f+.5f)<<8) | ((u32)(sat(v.z)*255.f+.5f)<<16);
}
static inline vec3 convert(vec3 c){
 return V3(sqrtf(max(c.x,0.f)),sqrtf(max(c.y,0.f)),sqrtf(max(c.z,0.f)));
}
static inline vec3 tonemap(vec3 c){
 float x=min(c.x,min(c.y,c.z));
 c-=x<.08f?x-6.25f*x*x:.04f;
 float peak=max(c.x,max(c.y,c.z));
 if(peak>.76f){
  float e=1.f-.24f*.24f/(peak-.52f);
  c=mixv(c*(e/peak),GRAY(e),1.f-1.f/(.15f*(peak-e)+1.f));
 }
 return convert(c);
}
typedef struct {vec3 p,n; vec2 uv; float region;} Surface;
static LOCAL float *f,invLength;
static Map maps[512];
// Column-major rigid world-to-panel transform. A zeroed state is neutral
// for independent CPU passes which do not have a vehicle suspension.
static inline vec3 panelLocal(vec3 p,float w){
 const float *m=f+1090;
 if(m[15]==0.f)return p;
 return V3(m[0],m[1],m[2])*p.x+V3(m[4],m[5],m[6])*p.y+
        V3(m[8],m[9],m[10])*p.z+V3(m[12],m[13],m[14])*w;
}
// Transform a local clearcoat slope back to a world-space direction.
static inline vec3 panelWorldDirection(vec3 p){
 const float *m=f+1090;
 if(m[15]==0.f)return p;
 return V3(m[0],m[4],m[8])*p.x+V3(m[1],m[5],m[9])*p.y+
        V3(m[2],m[6],m[10])*p.z;
}
// Projection must remain identical to projectPoint in surfaces.ts.
static inline int faceUV(Surface s,vec2 *out){
 vec3 q=s.p*invLength,n=s.n;
 float u=q.x+.5f,az=absf(q.z);
 if(s.region>1.5f&&s.region<2.5f)return -1;
 if((s.region>.5f&&s.region<1.5f)||(s.region<.5f&&u<.355f&&q.y>.1f&&n.y>.52f&&az<.199f)){
   *out=V2(.5f+q.z/.408f,1.f-u/.306f);return 2;
 }
 if(u>=.355f&&q.y>.218f&&n.y>.53f&&az<.165f){
   *out=V2(.5f+q.z/.33f,1.f-(u-.355f)/.495f);return 5;
 }
 if(s.region<.5f&&u<.1f&&az<.128f){
   *out=V2(.5f+q.z/.426f,1.f-q.y/.213f);return 3;
 }
 if((u>.917f&&n.x>.64f)||(u>.955f&&az<.135f)){
   *out=V2(.5f-q.z/.426f,1.f-q.y/.213f);return 4;
 }
 if(q.y<.25f&&q.y>0&&az>.11f){
   float edge=u-smooth(.126f,.2f,.316f-az)*.039f*(1.f-smooth(.03f,.15f,u));
   *out=V2(q.z>0?edge:1.f-edge,1.f-4.f*q.y);return q.z>0?0:1;
 }
 return -1;
}
typedef struct {
 int face,valid;
 vec2 uv;
 float mask;
 vec3 under,change;
} InkProjection;
static LOCAL InkProjection projectedInk;
static inline vec3 paint(Surface s,vec3 base,int capture){
 s.p=panelLocal(s.p,1.f);s.n=panelLocal(s.n,0.f);
 float strength=s.p.z>=0.f?f[32]:f[1037];
 if(strength>0&&(s.uv.x!=0.f||s.uv.y!=0.f)){
   int other=f[1035]!=0.f && ((f[1035]>0.f)!=(s.p.z>=0.f));
   Map skin=maps[other?511:6];
   if(skin.data&&(!other||absf(f[1035])>1.5f)){
     float a;
     vec3 original=texel(skin,fract(s.uv.x),fract(s.uv.y),&a);
     base=mixv(base,linear(original),a*strength);
   }
 }
 vec2 uv={0};
 int face=faceUV(s,&uv);
 if(face<0||uv.y<0||uv.y>1||uv.x<0||uv.x>1)return base;
 Map t=maps[face];
 float mask=1.f;
 if(face<=1){
   vec3 q=s.p*invLength;
   if(q.x+.5f<.1f)mask*=smooth(.128f,.14f,absf(q.z));
   if(q.y>.194f&&s.region<2.5f)mask*=1.f-smooth(.194f,.213f,q.y);
 }
 vec3 change=GRAY(0.f);
 if(t.data&&t.width>8){
  float alpha;
  vec3 ink=linear(texel(t,uv.x,uv.y,&alpha));
  change=(ink-base)*(alpha*mask);
 }
 if(capture)projectedInk=(InkProjection){face,1,uv,mask,base,change};
 return base+change;
}
static inline float boxdistance(float x,float y,float w,float h,float r){
 float a=absf(x)-w+r,b=absf(y)-h+r;
 return min(max(a,b),0.f)+length2(max(a,0.f),max(b,0.f))-r;
}
static inline float noise(float x,float y){
 int i=(int)floorf(x),j=(int)floorf(y);
 float u=fract(x),v=fract(y);
 u=u*u*(3.f-2.f*u);v=v*v*(3.f-2.f*v);
 return (hash(i,j)*(1.f-u)+hash(i+1,j)*u)*(1.f-v)+(hash(i,j+1)*(1.f-u)+hash(i+1,j+1)*u)*v;
}
static inline vec2 bead(float x,float y){
 int u=(int)floorf(x),v=(int)floorf(y);
 float value=hash(u,v);
 if(value<.735f)return V2(0.f,0.f);
 float dx=fract(x)-(.15f+hash(u+82,v)*.7f),dy=fract(y)-(.15f+hash(u,v+14)*.7f);
 float width=.056f+.111f*hash(u-76,v+3),height=width*(.97f+.26f*value);
 float r=power2(dx/width)+power2(dy/height);
 if(r>1.f)return V2(0.f,0.f);
 float bright=sat((dy/height-dx/width)*.78f+.22f);
 return V2((bright*bright*.78f+smooth(.65f,.99f,r)*.48f),.91f)*(1.f-smooth(.52f,1.f,r));
}
