// CPU test-drive rasterizer. Project actual District and Vehicle mesh triangles,
// including the animated wheels. No background still, cubemap files or GL context.
#ifdef ROAD_THREADS
#define LOCAL _Thread_local
#else
#define LOCAL
#endif
#include "print.h"
typedef float vec4 __attribute__((ext_vector_type(4)));
#define V4(a,b,c,d) (vec4){a,b,c,d}
#define xyz(a) V3((a)[0],(a)[1],(a)[2])
#define dot4(a,b) (dot((a),(b))+(a).w*(b).w)
#define CLUSTER_SIZE 64
#define NEAR .047f

enum {
 CAR=1, BODY=2, GLASS=4, LAMP=8, UNLIT=16, TRANSLUCENT=32, DOUBLE=64, BACK=128,
 TILE=256, HALO=512, SEA=1024, RIDGE=2048, CUTOUT=4096, ARCH=8192, SKYLINE=16384, WHEEL=32768,
 RIVER=65536, PROBE_ONLY=131072, CEILING=262144
};
typedef struct {
 float x,y,z,nx,ny,nz,u,v,r,g,b,level;
} Vertex;
typedef struct {u32 a,b,c;} Triangle;
typedef struct {
 float x,y,z,rx,ry,rz;
 Triangle *first; int count;
} Cluster;
typedef struct {
 float world[16],normal[9];
 float r,g,b,metal,rough,er,eg,eb,opacity,coat,cut;
 u32 flags,map;
 Vertex *vertices;
 Cluster *full; int fullCount;
 Cluster *preview; int previewCount;
 int visible;
} Part;
typedef struct {float iz,wb,wc; Triangle *tri; Part *part;} Hit;
typedef struct {float x,y,iz; u32 id;} Projected;
typedef struct {float x,y,z,b,c;} Clip;
_Static_assert(sizeof(Part)==44*4 && sizeof(Vertex)==48 && sizeof(Cluster)==32 && sizeof(Hit)==20,"TS layouts");

static LOCAL int W,H,firstRow,lastRow,mode,high,detail;
// Film coordinates include the subpixel offset of a high-resolution exposure.
// Rasters, including the reflected camera, still use local memory strides.
static LOCAL float filmW,filmH,filmX,filmY;
#include "grading.h"
#include "retouch.h"
static LOCAL Part *parts;
static LOCAL int partCount;
static LOCAL Hit *opaque,*trans;
static LOCAL unsigned short *rainMask;
// Per-lane visibility of the rigid car body in the car-relative camera.
// Dynamic wheels and lamps, the district and all lighting remain live.
static LOCAL Hit *rigid;
static LOCAL int reuseRigid;
static LOCAL Projected *scratch;
static LOCAL u32 stamp;
static LOCAL vec3 right,up,forward,eye,stepX,stepY,origin;
static LOCAL vec3 sun,sunColor,fill,ground,horizon,blue,fog,key;
static LOCAL float centreX,centreY,tanX,tanY,wet,exposure,cover,fogDensity,clockTime;
static LOCAL int night,rain,nature,studio,numLights;
static LOCAL vec4 xRow,yRow,zRow,planes[6];
static LOCAL int frontSign;
static LOCAL vec3 *probes,*mirror;
static LOCAL int probeSize,mirrorW,mirrorH;
static LOCAL int countTriangles,countChunks;
static LOCAL float *shadowMap,shadowScale;
static LOCAL vec3 shadowX,shadowZ;
static LOCAL int shadowSize;

EXPORT("texture") void texture(int id,u32 *data,int width,int height){
 if(id>=0&&id<512)maps[id]=(Map){data,width,height};
}
static inline void extend(Vertex *v,vec3 *lo,vec3 *hi){
 vec3 p=V3(v->x,v->y,v->z);
 *lo=V3(min(lo->x,p.x),min(lo->y,p.y),min(lo->z,p.z));
 *hi=V3(max(hi->x,p.x),max(hi->y,p.y),max(hi->z,p.z));
}
static int bounds(Vertex *v,Triangle *t,int n,Cluster *dst){
 int idx=0;
 for(int i=0;i<n;i+=CLUSTER_SIZE){
  vec3 lo=GRAY(1.e30f),hi=GRAY(-1.e30f);
  int count=min(CLUSTER_SIZE,n-i);
  for(int k=i;k<i+count;k++){
   extend(v+t[k].a,&lo,&hi);extend(v+t[k].b,&lo,&hi);extend(v+t[k].c,&lo,&hi);
  }
  vec3 centre=(lo+hi)*.5f,half=(hi-lo)*.5f;
  dst[idx++]=(Cluster){centre.x,centre.y,centre.z,half.x,half.y,half.z,t+i,count};
 }
 return idx;
}
EXPORT("mesh") void mesh(Part *p,Vertex *v,Triangle *t,int n,Triangle *lod,int m,Cluster *clusters){
 p->vertices=v;p->full=clusters;
 p->fullCount=bounds(v,t,n,clusters);
 if(m>0){
  p->preview=clusters+p->fullCount;
  p->previewCount=bounds(v,lod,m,p->preview);
 }else{p->preview=clusters;p->previewCount=p->fullCount;}
}
EXPORT("state") void state(float *params,Part *meshes,int count,Projected *tmp,vec3 *cube,int side,vec3 *road,int rw,int rh,int sharp,float *shadows,int size){
 f=params;parts=meshes;partCount=count;scratch=tmp;
 detail=(int)f[67]&3;
 probes=cube;probeSize=side;mirror=road;mirrorW=rw;mirrorH=rh;high=sharp;
 invLength=1.f/f[26];
 wet=f[15];exposure=f[14];rain=f[16];night=f[17];nature=f[18];studio=f[19];clockTime=f[20];
 sun=xyz(f+33);sunColor=xyz(f+36);fill=xyz(f+39);ground=xyz(f+42);horizon=xyz(f+45);
 blue=xyz(f+48);fog=xyz(f+51);key=xyz(f+54);cover=f[57];fogDensity=f[58];numLights=(int)f[68];
 shadowMap=shadows;shadowSize=size;shadowScale=size*(1.f/38.f);
 float h=max(.14f,sun.y);
 shadowX=V3(1.f,-sun.x/h,0.f);shadowZ=V3(0.f,-sun.z/h,1.f);
 countTriangles=countChunks=0;
}
EXPORT("triangles") int triangles(){return countTriangles;}
EXPORT("chunks") int chunks(){return countChunks;}

// mode 0 = eye, 1 = reflected eye under y=0, 2..6 = local radiance, 7 = sunlight.
EXPORT("camera") void camera(int width,int height,int y,int lines,Hit *layers,int pass){
 W=width;H=height;firstRow=y;lastRow=y+lines;mode=pass;
 rigid=0;reuseRigid=0;
 printPixels=0;rainMask=0;recording=0;
 opaque=layers;trans=layers+W*lines;
 int n=W*lines*(pass==0?2:1);
 __builtin_memset(layers,0,n*sizeof(Hit));
 if(mode==7){eye=GRAY(0.f);return;}
 int cropped=!mode&&f[1038]>0.f;
 filmW=cropped?f[1038]:(float)W;
 filmH=cropped?f[1039]:(float)H;
 filmX=cropped?f[1040]:0.f;
 filmY=cropped?f[1041]:0.f;
 int fullMirror=mode==1&&f[1038]>0.f;
 if(mode<2){
  eye=xyz(f);right=xyz(f+3);up=xyz(f+6);forward=xyz(f+9);tanX=f[12];tanY=f[13];
  if(fullMirror){tanX=f[1042];tanY=f[1043];}
  if(mode){eye.y=-eye.y;right.y=-right.y;up.y=-up.y;forward.y=-forward.y;}
 }else{
  eye=V3(0.f,f[28]*.77f,0.f);tanX=tanY=1.f;
  // right = forward x up. Use a matching face orientation in lookup().
  up=V3(0.f,1.f,0.f);
  switch(mode){
   case 2:forward=V3(1.f,0.f,0.f);break;
   case 3:forward=V3(-1.f,0.f,0.f);break;
   case 4:forward=V3(0.f,0.f,1.f);break;
   case 5:forward=V3(0.f,0.f,-1.f);break;
   case 6:forward=V3(0.f,1.f,0.f);up=V3(-1.f,0.f,0.f);break;
   default:forward=V3(0.f,-1.f,0.f);up=V3(1.f,0.f,0.f);break;
  }
  right=V3(forward.y*up.z-forward.z*up.y,forward.z*up.x-forward.x*up.z,forward.x*up.y-forward.y*up.x);
 }
 stepX=right*(2.f*tanX/W);stepY=up*(-2.f*tanY/H);
 // Three.PerspectiveCamera's asymmetric frustum (filmOffset or view offset).
 // The virtual eye beneath the road uses the very same off-axis lens.
 centreX=(W-1-(mode<2?f[fullMirror?1044:69]*W:0.f))*.5f;
 centreY=(H-1+(mode<2?f[fullMirror?1045:70]*H:0.f))*.5f;
 origin=forward-stepX*centreX-stepY*centreY;
}
EXPORT("retain") void retain(Hit *buffer,int reuse){
 if(!high&&mode<2){rigid=buffer;reuseRigid=reuse;}
}
static inline vec4 transform(float *m,vec3 d){
 vec3 p=xyz(m+12)-eye;
 return V4(dot(xyz(m),d),dot(xyz(m+4),d),dot(xyz(m+8),d),dot(p,d));
}
static inline void setup(Part *part){
 float *m=part->world;
 if(mode==7){
  // Orthographically project along the current sun direction to the road;
  // maximum interpolated world height is the nearest light blocker.
  float mid=(shadowSize-1)*.5f;
  xRow=transform(m,shadowX)*shadowScale;xRow.w+=mid;
  yRow=transform(m,shadowZ)*shadowScale;yRow.w+=mid;
  zRow=transform(m,V3(0.f,1.f,0.f));zRow.w+=1.f;
  planes[0]=zRow;planes[0].w-=1.04f;
  planes[1]=xRow;planes[2]=-xRow;planes[2].w+=W;
  planes[3]=yRow;planes[4]=-yRow;planes[4].w+=H;
  planes[5]=-zRow;planes[5].w+=148.f;
  frontSign=0;stamp++;return;
 }
 vec4 x=transform(m,right)*(W*.5f/tanX);
 vec4 y=transform(m,up)*(-H*.5f/tanY);
 zRow=transform(m,forward);
 xRow=x+zRow*centreX;yRow=y+zRow*centreY;
 planes[0]=zRow;planes[0].w-=NEAR;
 planes[1]=xRow+zRow*.5f;planes[2]=zRow*(W-.5f)-xRow;
 planes[3]=yRow-zRow*(firstRow-.5f);planes[4]=zRow*(lastRow-.5f)-yRow;
 // A 72-pixel, 90-degree local probe cannot resolve sub-metre pieces
 // beyond the neighbouring city blocks. The skyline has its own geometry
 // and stays visible to every camera. Still and eye frusta remain intact.
 float far=!high&&mode>=2&&(part->flags&ARCH)?probeSize*.74f:880.f;
 planes[5]=-zRow;planes[5].w+=far;
 frontSign=(part->flags&DOUBLE)?0:((part->flags&BACK)?1:-1)*(mode==1?-1:1);
 stamp++;
}
static inline int outside(Cluster *c){
 vec4 point=V4(c->x,c->y,c->z,1.f);
 for(int i=0;i<6;i++){
  vec4 p=planes[i];
  if(dot4(point,p)+c->rx*absf(p.x)+c->ry*absf(p.y)+c->rz*absf(p.z)<0.f)return 1;
 }
 return 0;
}
static inline vec4 pos(Vertex *v){return V4(v->x,v->y,v->z,1.f);}
static inline void project(Projected *out,Vertex *v){
 if(out->id==stamp)return;
 vec4 p=pos(v);
 float z=dot4(p,zRow);
 if(mode==7){
  out->id=stamp;out->x=dot4(p,xRow);out->y=dot4(p,yRow);out->iz=max(.0001f,z);return;
 }
 float iz=z>=NEAR?1.f/z:0.f;
 out->id=stamp;out->x=dot4(p,xRow)*iz;out->y=dot4(p,yRow)*iz;out->iz=iz;
}
static inline int alpha(Part *p,Triangle *t,float b,float c){
 Map m=maps[p->map];
 Vertex *v=p->vertices;
 Vertex a=v[t->a],i=v[t->b],j=v[t->c];
 float u=a.u+(i.u-a.u)*b+(j.u-a.u)*c;
 float y=a.v+(i.v-a.v)*b+(j.v-a.v)*c;
 if(p->flags&TILE){u=fract(u);y=fract(y);}
 int idx=(int)(sat(y)*(m.height-1)+.5f)*m.width+(int)(sat(u)*(m.width-1)+.5f);
 return (m.data[idx]>>24)>=p->cut*255.f;
}
static __attribute__((always_inline)) inline void triangle(Part *p,Triangle *t,Hit *buffer,
 Projected a,Projected b,Projected c,Clip *weights){
 float dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y;
 float area=dx*ey-dy*ex;
 if((frontSign!=0 && area*frontSign<=0.f)||absf(area)<.00001f)return;
 float minX=min(a.x,min(b.x,c.x)), minY=min(a.y,min(b.y,c.y));
 float maxX=max(a.x,max(b.x,c.x)), maxY=max(a.y,max(b.y,c.y));
 if(maxX<0.f||minX>W-1||maxY<firstRow||minY>lastRow-1)return;
 int left=max(0,(int)__builtin_ceilf(minX)),rightMost=min(W-1,(int)floorf(maxX));
 int top=max(firstRow,(int)__builtin_ceilf(minY)),bottom=min(lastRow-1,(int)floorf(maxY));
 if(left>rightMost||top>bottom)return;
 float rev=1.f/area;
 float bx=ey*rev,by=-ex*rev,cx=-dy*rev,cy=dx*rev;
 float leftB=(left-a.x)*bx+(top-a.y)*by;
 float leftC=(left-a.x)*cx+(top-a.y)*cy;
 // Tight horizontal spans avoid sweeping mostly empty, screen-sized
 // bounding boxes when a building facade or bridge crosses the near plane.
 int large=rightMost-left>22&&bottom-top>4;
 float x0=a.x,x1=b.x,x2=c.x,y0=a.y,y1=b.y,y2=c.y;
 float k0=0.f,k1=0.f,k2=0.f;
 if(large){
  #define sortY(xa,ya,xb,yb) if(ya>yb){float tmp=ya;ya=yb;yb=tmp;tmp=xa;xa=xb;xb=tmp;}
  sortY(x0,y0,x1,y1)
  sortY(x1,y1,x2,y2)
  sortY(x0,y0,x1,y1)
  #undef sortY
  k0=(x1-x0)/max(1.e-8f,y1-y0);
  k1=(x2-x1)/max(1.e-8f,y2-y1);
  k2=(x2-x0)/(y2-y0);
 }
 for(int y=top;y<=bottom;y++,leftB+=by,leftC+=cy){
  int start=left,end=rightMost;
  if(large){
   float xA=(y-y0)*k2+x0;
   float xB=(y<y1)?(y-y0)*k0+x0:(y-y1)*k1+x1;
   start=max(left,(int)min(xA,xB)-1);
   end=min(rightMost,(int)max(xA,xB)+1);
   if(start>end)continue;
  }
  float wb=leftB+(start-left)*bx,wc=leftC+(start-left)*cx;
  Hit *dst=buffer+(y-firstRow)*W+start;
  for(int x=start;x<=end;x++,wb+=bx,wc+=cx,dst++){
   float wa=1.f-wb-wc;
   if(min(wa,min(wb,wc))<-.000025f)continue;
   float ab=wb*b.iz,ac=wc*c.iz,aa=wa*a.iz;
   float iz=aa+ab+ac;
   if(iz<=dst->iz)continue;
   if(weights){
    float normB=aa*weights[0].b+ab*weights[1].b+ac*weights[2].b;
    ac=aa*weights[0].c+ab*weights[1].c+ac*weights[2].c;ab=normB;
   }
   // Shadow heights are orthographic, so foliage UVs are affine there.
   if((p->flags&CUTOUT)&&!alpha(p,t,mode==7?wb:ab/iz,mode==7?wc:ac/iz))continue;
   dst->iz=iz;dst->wb=ab;dst->wc=ac;dst->tri=t;dst->part=p;
  }
 }
}
static inline Clip clipVertex(Vertex *v,float b,float c){
 vec4 p=pos(v);
 return (Clip){dot4(p,xRow),dot4(p,yRow),dot4(p,zRow),b,c};
}
static inline Projected clippedPoint(Clip v){
 float iz=1.f/v.z;return (Projected){v.x*iz,v.y*iz,iz,0};
}
// Sutherland-Hodgman at the near plane. Perspective-correct barycentrics
// still reference the source vertices; no temporary clipped mesh is needed.
static __attribute__((noinline)) void clipped(Part *p,Triangle *t,Hit *buffer){
 Vertex *v=p->vertices;
 Clip input[3]={clipVertex(v+t->a,0,0),clipVertex(v+t->b,1,0),clipVertex(v+t->c,0,1)};
 Clip list[4];int n=0;
 for(int i=0,j=2;i<3;j=i++){
  Clip a=input[j],b=input[i];
  if((a.z>=NEAR)!=(b.z>=NEAR)){
   float k=(NEAR-a.z)/(b.z-a.z);
   list[n++]=(Clip){a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k,NEAR,a.b+(b.b-a.b)*k,a.c+(b.c-a.c)*k};
  }
  if(b.z>=NEAR)list[n++]=b;
 }
 for(int i=2;i<n;i++){
  Clip w[3]={list[0],list[i-1],list[i]};
  triangle(p,t,buffer,clippedPoint(w[0]),clippedPoint(w[1]),clippedPoint(w[2]),w);
 }
}
static void projectScene(int bodyOnly){
 for(int i=0;i<partCount;i++){
  Part *p=parts+i;
  if(rigid){
   if(bodyOnly&&!(p->flags&CAR))break; // SceneBuffer packs the car first.
   int fixed=(p->flags&(CAR|WHEEL|LAMP))==CAR;
   if(bodyOnly!=fixed)continue;
  }
  if(!p->visible||p->flags&HALO)continue;
  if(!mode&&f[1107]&&(p->flags&CEILING))continue;
  // Studio softboxes light the body without appearing in the wide lens,
  // polished floor or shadow pass. Only modes 2 through 6 fill the probe.
  if((p->flags&PROBE_ONLY)&&(mode<2||mode==7))continue;
  if(mode==7){
   if((p->flags&(CAR|TRANSLUCENT|RIDGE|SKYLINE|SEA|UNLIT))&&!(p->flags&(BODY|GLASS)))continue;
  }else if(mode>=2 && (p->flags&(CAR|TRANSLUCENT)))continue;
  // Cabins and drivetrain internals cannot be resolved through a wet
  // rough reflection. Keep the body, windows, moving wheels and lamp geometry.
  if(mode==1&&!high&&(p->flags&CAR)&&!(p->flags&(BODY|GLASS|LAMP|WHEEL)))continue;
  if(mode==1 && (p->flags&TRANSLUCENT) && !(p->flags&GLASS))continue;
  Hit *dst=(p->flags&TRANSLUCENT)&&mode==0?trans:opaque;
  setup(p);
  // At explicit high quality resolve real spoke geometry. Ultra also
  // restores the exterior surface and glazing indices during motion.
  int exact=(high&&mode<2)||(!mode&&detail&&
    ((p->flags&WHEEL)||(detail>1&&(p->flags&(BODY|GLASS)))));
  Cluster *clusters=exact?p->full:p->preview;
  int n=exact?p->fullCount:p->previewCount;
  Vertex *vertices=p->vertices;
  for(int j=0;j<n;j++){
   Cluster *chunk=clusters+j;
   if(outside(chunk))continue;
   countTriangles+=chunk->count;countChunks++;
   Triangle *end=chunk->first+chunk->count;
   for(Triangle *t=chunk->first;t<end;t++){
    Projected *a=scratch+t->a,*b=scratch+t->b,*c=scratch+t->c;
    project(a,vertices+t->a);project(b,vertices+t->b);project(c,vertices+t->c);
    if(a->iz*b->iz*c->iz!=0.f)triangle(p,t,dst,*a,*b,*c,0);
    else if(a->iz+b->iz+c->iz!=0.f)clipped(p,t,dst);
   }
  }
 }
}
EXPORT("draw") void draw(){
 if(rigid){
  int bytes=W*(lastRow-firstRow)*(mode==0?2:1)*sizeof(Hit);
  if(reuseRigid)__builtin_memcpy(opaque,rigid,bytes);
  else{
   projectScene(1);
   __builtin_memcpy(rigid,opaque,bytes);
  }
 }
 projectScene(0);
}
#include "lighting.h"
#include "rain.h"
#include "film.h"
