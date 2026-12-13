// Software back end for three.js. Rasterizes the SAME vertex and triangle data,
// for machines running a software WebGL driver or with GPU acceleration disabled.
// Compile with tools/wasm.sh. Scene bindings live in renderer.ts.
typedef unsigned int u32;
typedef unsigned char byte;
typedef float vec3 __attribute__((ext_vector_type(3)));
typedef float vec2 __attribute__((ext_vector_type(2)));
typedef struct {float x,y,z,nx,ny,nz,u,v,ao,region,sx,sy,iz;u32 material;} Vertex;
typedef struct {Vertex *a,*b,*c;} Triangle;
typedef struct {float iz,wb,wc;Triangle *tri;} Hit;
typedef struct {u32 *data;int width,height;} Map;
typedef struct {float r,g,b,metal,rough,alpha,category,sides,er,eg,eb,pad;} Material;
typedef struct {vec3 p,n;float ao,region;vec2 uv;Material *m;} Surface;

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
static inline float atan_f(float y,float x){
 float ax=absf(x),ay=absf(y);
 float r=min(ax,ay)/(max(ax,ay)+1.e-16f),r2=r*r;
 float a=(((-.0464964749f*r2+.15931422f)*r2-.327622764f)*r2)*r+r;
 if(ay>ax)a=.5f*PI-a;
 if(x<0)a=PI-a;
 return y<0?-a:a;
}
static inline vec2 sphereUV(vec3 d,float yaw){
 return V2(fract(atan_f(d.z,d.x)/TAU+.5f+yaw),sat(.5f-atan_f(d.y,length2(d.x,d.z))/PI));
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

static int W,H,firstRow,lastRow,reflect,draft;
static Hit *opaque,*trans;
static Map maps[520];
static Material *mats;
static float *f;
static vec3 eye,light,color;
static vec3 *radiance[5];
static int probeSize;
static float invLength,exposure,wetness,skyYaw;
EXPORT("texture") void texture(int n,u32 *data,int width,int height){maps[n]=(Map){data,width,height};}
EXPORT("probe") void probe(int level,vec3 *points,int width){radiance[level]=points;if(!level)probeSize=width;}
EXPORT("state") void state(float *params,Material *materials){f=params;mats=materials;}
EXPORT("frame") void frame(int width,int height,int y,int count,Hit *layers,int mirror,int fast){
 W=width;H=height;firstRow=y;lastRow=y+count;
 reflect=mirror;draft=fast;
 opaque=layers;trans=opaque+(W*count);
 eye=V3(f[0],mirror?-f[1]:f[1],f[2]);
 light=V3(f[3],f[4],f[5]);color=V3(f[6],f[7],f[8]);
 invLength=1.f/f[9];exposure=f[10];wetness=f[11];skyYaw=f[12];
}
EXPORT("clear") void clear(){
 int n=W*(lastRow-firstRow)*2;
 for(int i=0;i<n;i++)opaque[i].iz=0;
}
EXPORT("project") void project(Vertex *vertices,int count,const float *m){
 for(Vertex *v=vertices,*end=vertices+count;v<end;v++){
  float x=v->x,y=reflect?-v->y:v->y,z=v->z;
  float iz=1.f/(x*m[3]+y*m[7]+z*m[11]+m[15]);
  v->sx=((x*m[0]+y*m[4]+z*m[8]+m[12])*iz+1.f)*(.5f*W)-.5f;
  v->sy=(1.f-(x*m[1]+y*m[5]+z*m[9]+m[13])*iz)*(.5f*H)-.5f;
  v->iz=iz;
 }
}
EXPORT("draw") void draw(Triangle *triangles,int count){
 for(Triangle *t=triangles,*end=triangles+count;t<end;t++){
  Vertex *a=t->a,*b=t->b,*c=t->c;
  float ax=a->sx,ay=a->sy,bx=b->sx,by=b->sy,cx=c->sx,cy=c->sy;
  float abx=bx-ax,aby=by-ay,acx=cx-ax,acy=cy-ay;
  float area=abx*acy-aby*acx;
  Material *mat=mats+a->material;
  if((!mat->sides&&(reflect?area<=0:area>=0))||absf(area)<.0005f)continue;
  int y0=max((int)__builtin_ceilf(min(ay,min(by,cy))),firstRow);
  int y1=min((int)floorf(max(ay,max(by,cy))),lastRow-1);
  if(y0>y1)continue;
  int x0=max((int)__builtin_ceilf(min(ax,min(bx,cx))),0);
  int x1=min((int)floorf(max(ax,max(bx,cx))),W-1);
  if(x0>x1||a->iz<=0.f||b->iz<=0.f||c->iz<=0.f)continue;
  float ar=1.f/area;
  float incb=acy*ar,incc=-aby*ar;
  float wb=incb*(x0-ax)-acx*ar*(y0-ay);
  float wc=incc*(x0-ax)+abx*ar*(y0-ay);
  Hit *buffer=mat->alpha<.998f?trans:opaque;
  float za=a->iz,zb=b->iz,zc=c->iz;
  for(int y=y0;y<=y1;y++){
    float ib=wb,ic=wc;
    Hit *p=buffer+(y-firstRow)*W+x0;
    for(int x=x0;x<=x1;x++,p++,ib+=incb,ic+=incc){
      if(ib<-.00002f||ic<-.00002f||ib+ic>1.00002f)continue;
      float iz=(1.f-ib-ic)*za+ib*zb+ic*zc;
      if(iz>p->iz){
        p->iz=iz;p->tri=t;p->wb=ib*zb;p->wc=ic*zc;
      }
    }
    wb-=acx*ar;wc+=abx*ar;
  }
 }
}
static inline Surface decode(Hit h){
 Vertex *a=h.tri->a,*b=h.tri->b,*c=h.tri->c;
 float factor=1.f/h.iz,wb=h.wb*factor,wc=h.wc*factor,wa=1.f-wb-wc;
 #define interpolate(k) (wa*a->k+wb*b->k+wc*c->k)
 Surface s;
 s.p=V3(interpolate(x),interpolate(y),interpolate(z));
 s.n=norm(V3(interpolate(nx),interpolate(ny),interpolate(nz)));
 s.uv=V2(interpolate(u),interpolate(v));
 s.ao=interpolate(ao);s.region=a->region;s.m=mats+a->material;
 return s;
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
EXPORT("pick") int pick(int x,int y,float *point){
 if(x<0||x>=W||y<firstRow||y>=lastRow)return -1;
 int i=(y-firstRow)*W+x;
 if(opaque[i].iz<=0||trans[i].iz>opaque[i].iz)return -1;
 Surface s=decode(opaque[i]);
 if(s.m->category!=1)return -1;
 vec2 pt={0};
 int index=faceUV(s,&pt);
 if(pt.x<0||pt.x>1||pt.y<0||pt.y>1)return -1;
 point[0]=pt.x;point[1]=pt.y;return index;
}
static inline vec3 paint(Surface s,vec3 base){
 if(f[32]>0&&maps[6].data){
   float a;
   vec3 original=texel(maps[6],fract(s.uv.x),fract(s.uv.y),&a);
   base=mixv(base,linear(original),a*f[32]);
 }
 vec2 uv={0};
 int face=faceUV(s,&uv);
 if(face<0||uv.y<0||uv.y>1||uv.x<0||uv.x>1)return base;
 Map t=maps[face];
 if(!t.data||t.width<=8)return base;
 float alpha;
 vec3 ink=texel(t,uv.x,uv.y,&alpha);
 if(face<=1){
   vec3 q=s.p*invLength;
   if(q.x+.5f<.1f)alpha*=smooth(.128f,.14f,absf(q.z));
   if(q.y>.194f&&s.region<2.5f)alpha*=1.f-smooth(.194f,.213f,q.y);
 }
 return mixv(base,linear(ink),alpha);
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
static inline vec3 triple(int index){return V3(f[index],f[index+1],f[index+2]);}
static inline vec3 lens(Map full,vec2 uv,float amount){
 vec3 c=tex2(full,uv);
 if(amount>0.f){
   vec3 blurred=tex2(maps[510],uv);
   if(amount<.45f)c=mixv(c,blurred,amount/.45f);
   else c=mixv(blurred,tex2(maps[511],uv),(amount-.45f)/.55f);
 }
 return linear(c);
}
static inline vec3 background(float x,float y){
 const Map photo=maps[7];
 vec3 ray=triple(48)+triple(51)*x+triple(54)*y;
 float t=eye.y/max(-ray.y,.0001f);
 vec3 ground=eye+ray*t;
 float d=length2(ground.x,ground.z),asphalt=smooth(0.f,.025f,-ray.y);
 float gx=ground.x,gz=ground.z;
 vec3 c;
 if(f[13]){
   float gate=1.f-f[63],aspect=(float)W*gate/H;
   float zoom=1.f+sat((f[16]-1.f)*.21f)*.42f;
   float u=(x/gate-.5f)*min(1.f,aspect/1.31f)*(1.f-.075f*absf(f[15]))/zoom+.5f+.035f*f[15];
   float v=(y-.5f)*min(1.f,1.58f/aspect)/zoom+.5f;
   v+=.76f*sat((f[14]-.05f)*.96f);
   float periphery=.945f*smooth(1.f,1.077f,u)*(1.f-smooth(.42f,.69f,v-.24f));
   u=1.f-absf(u-2.f*floorf(u*.5f)-1.f);v=1.f-absf(1.f-v);
   c=lens(photo,V2(u,v),max(periphery,f[58]*(1.f-smooth(.22f,.48f,v-.24f))*(1.f-smooth(.40f,1.f,f[14]))));
   c*=1.f+.12f*wetness+.28f*wetness*smooth(.07f,.31f,v-.48f);
   float dry=smooth(.03f,.32f,v-.45f)*(1.f-wetness);
   float grain=hash((int)(gx*170.f),(int)(gz*170.f));
   c=mixv(c,c*.15f+V3(.025f,.022f,.037f)*(.6f+grain),dry*.94f);
   if(f[18]>1.5f)c*=V3(.97f,.99f,1.f);
   else if(f[18]>.5f)c=mixv(c,GRAY(c.x*.25f+c.y*.6f+c.z*.15f),.22f);
   if(f[14]>.51f)c=mixv(c,V3(.042f,.036f,.061f)*(.76f+.39f*grain)*(.83f+.37f*noise(gx*3.f,gz*3.f)),smooth(.51f,1.12f,f[14])*.92f);
 }else{
   vec3 unit=norm(ray);
   vec3 origin=eye-V3(0.f,f[17],0.f);
   float along=dot(origin,unit);
   float wall=sqrtf(max(0.f,along*along+f[35]*f[35]-dot(origin,origin)))-along;
   float hit=eye.y/max(-unit.y,.0001f);
   vec3 direction=origin+unit*min(hit,wall);
   asphalt*=1.f-smooth(.73f,1.f,hit/max(.001f,wall));
   c=lens(photo,sphereUV(direction,skyYaw),f[58]*smooth(3.8f,13.f,d));
   if(f[18]>.5f)c=mixv(c,GRAY(c.x*.2126f+c.y*.7152f+c.z*.0722f),.2f);
   if(f[18]>1.5f)c=c*V3(.49f,.56f,.69f)+V3(.014f,.019f,.028f);
   if(asphalt>0.f&&wetness>.01f){
     vec3 reflected=V3(unit.x,-unit.y+noise(gx*41.f,gz*41.f)*.041f,unit.z);
     vec3 spec=linear(tex2(photo,sphereUV(reflected,skyYaw)));
     c=mixv(c,c*.35f+spec*.46f,wetness*asphalt);
   }
 }
 c*=f[19];
 if(asphalt>0.f&&f[24]>0.f&&maps[512].data){
    float u=gx*f[59]+f[61],v=gz*f[60]+f[62];
    if(u>=0.f&&v>=0.f&&u<=1.f&&v<=1.f){
       float cover=texel(maps[512],u,v,(float*)0).x;
       c*=1.f-cover*f[24]*V3(1.f,.972f,.89f);
    }
 }
 if(asphalt>0.f&&d<8.f){
   float length=f[9],width=f[21];
   float body=boxdistance(gx,gz,length*.47f,width*.42f,.39f);
   float soft=boxdistance(gx-f[22],gz-f[23],length*.493f,width*.505f,.58f);
   float shadow=(.15f+.85f*smooth(-.18f,.56f,soft))*(.065f+.935f*smooth(-.12f,.35f,body));
   float tread=boxdistance(min(absf(gx-f[25]),absf(gx-f[26])),absf(absf(gz)-f[27]),.155f,.125f,.04f);
   shadow*=(.02f+.98f*smooth(-.04f,.095f,tread))*(.27f+.73f*smooth(-.11f,.315f,tread));
   c*=shadow;
   if(f[20]){
     float head=length2((gx+length*.619f)*1.25f,(absf(gz)-width*.34f)*3.9f);
     float tail=length2((gx-length*.51f)*2.f,(absf(gz)-width*.34f)*3.f);
     c+=V3(.37f,.61f,1.f)*.26f/power4(1.f+head)+V3(.65f,.024f,.05f)*.2f/power4(1.f+tail);
   }
   if(wetness>.005f&&maps[8].data){
     float rip=noise(gx*22.f,gz*58.f),grain=hash((int)floorf(gx*150.f),(int)floorf(gz*150.f));
     float falloff=sat(max(body,0.f)+.1f),alpha;
     vec3 mirror=texel(maps[8],x+(rip-.5f)*.009f*falloff,y+(grain-.5f)*.023f*falloff,&alpha);
     float strength=wetness*(.6f+.25f*rip+.15f*grain)*(.53f+.4f*power4(1.f-absf(norm(ray).y)));
     c=c*(1.f-alpha*strength)+linear(mirror)*(strength*.45f*smooth(-.55f,.19f,body)*(.53f+.47f*shadow));
   }
 }
 c*=1.f-.31f*smooth(.24f,.78f,length2(x-.5f,y-.5f));
 return convert(c);
}
static inline vec3 envLevel(vec2 uv,int level){
 int w=probeSize>>level,h=w>>1;
 vec3 *p=radiance[level];
 float u=fract(uv.x)*w,v=sat(1.f-uv.y)*(h-1.001f);
 int x=(int)u,y=(int)v,n=(x+1)%w;
 u-=x;v-=y;
 p+=y*w;
 return mixv(mixv(p[x],p[n],u),mixv(p[w+x],p[w+n],u),v);
}
static inline vec3 env(vec3 dir,float level){
 vec2 uv=sphereUV(dir,f[13]?.024f:skyYaw);
 float l=sat(level*.24999f)*4.f;
 int base=(int)l;
 return mixv(envLevel(uv,base),envLevel(uv,base+1),l-base)*f[29];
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
static inline vec3 shade(Surface s,int x,int y){
 Material m=*s.m;
 int type=(int)m.category;
 int body=type==1,glass=type==2;
 if(type==5)return f[20]?V3(.98f,1.f,1.f):V3(.36f,.4f,.46f);
 vec3 base=V3(m.r,m.g,m.b);
 if(body)base=paint(s,base);
 else if(m.pad>0)base*=linear(texel(maps[(int)m.pad],fract(s.uv.x),fract(s.uv.y),(float*)0));
 vec3 n=s.n;
 if(glass&&f[13]){
   n=norm(absf(n.z)>.62f?V3(.125f*s.p.x,.39f+(s.p.y-1.f)*.84f+.05f*s.p.x,n.z>0?1.f:-1.f):V3(.39f*s.p.x-.054f,1.f,s.p.z*.52f));
 }
 vec3 V=norm(eye-s.p);
 float facing=sat(dot(V,n));
 vec3 R=2.f*facing*n-V;
 float fresnel=power4(1.f-facing);
 float metal=m.metal,rough=m.rough;
 float clear=body?f[31]*(f[30]==2?.03f:f[30]==1?.27f:1.f):glass?1.f:0.f;
 const float key=sat(dot(n,light));
 vec3 fill=triple(36)*sat(-.5071f*n.x+.169f*n.y+.8452f*n.z);
 vec3 rim=triple(39)*sat(.6247f*n.x+.4685f*n.y-.6247f*n.z);
 vec3 hemi=mixv(triple(45),triple(42),.5f+.5f*n.y);
 vec3 diffuse=(hemi+fill+rim+color*(key*f[57]))*.31831f;
 vec3 broad=env(n,4.f);
 float sky=sat(n.y*.5f+.5f);
 diffuse+=broad/(1.f+broad)*.47f+(.045f+.14f*sky)*f[29];
 vec3 reflection=env(R,rough*6.7f);
 vec3 reflectance=mixv(GRAY(.04f),base,metal);
 reflectance=mixv(reflectance,GRAY(1.f),fresnel*.82f);
 float visibility=(.36f+.64f*s.ao)*sat(.84f+s.p.y*.42f);
 float kr=(1.f-.78f*rough);
 if(glass&&n.y>.7f&&f[13])reflection*=.76f;
 vec3 lit=base*diffuse*(1.f-.85f*metal)*s.ao+reflection*reflectance*(kr*kr*visibility*(glass?.57f:1.f));
 if(body||glass){
    if(body){
      vec3 smoothRef=env(R,.34f);
      lit=lit*(1.f-.045f*clear)+smoothRef*(.022f+.32f*fresnel)*clear*visibility;
    }
    if(f[13]){
      float angle=atan_f(R.z,R.x);
      vec2 uv=glass?V2(fract(angle*.80f+.025f),1.f-min(.965f,max(.025f,.58f+R.y*.5f))):V2(absf(fract(angle*.56f+.257f)*2.f-1.f),1.f-sat(R.y*.51f+.48f));
      vec3 street=linear(tex2(maps[W>2900?7:9],uv));
      if(glass)street=V3(smooth(.125f,.93f,street.x),smooth(.125f,.93f,street.y),smooth(.125f,.93f,street.z));
      float factor=(.009f+.053f*fresnel+(glass?.040f:0.f))*clear*(glass&&n.y>.7f?.56f:1.f)*(1.f-smooth(.68f,.965f,absf(R.y)));
      lit+=f[28]*street*(street*5.f+.62f)*factor;
      if(glass){
        // Broad skyline reflected in the windshield and the edge of the panoramic roof.
        float strip=sat(1.f-absf(R.y-.40f)*2.5f);
        lit+=env(R,3.92f)*(.009f+.042f*strip)*smooth(.30f,.81f,n.y);
      }
    }
    if(!draft&&!reflect&&f[18]>1.5f&&wetness>.001f){
      vec3 p=s.p;
      float ax=absf(n.x),ay=absf(n.y),az=absf(n.z);
      vec2 pos=ay>ax&&ay>az?V2(p.x,p.z):az>ax?V2(p.x,p.y):V2(p.z,p.y);
      vec2 drop=bead(pos.x*41,pos.y*41)+bead(pos.x*81+8.1f,pos.y*81+8.1f)*.55f;
      lit*=1.f-wetness*drop.y*.275f;
      lit+=wetness*drop.x*(.5f+fresnel*.95f)*V3(.71f,.83f,1.f);
    }
 }
 if(!body&&!glass&&metal>.65f&&rough<.4f){
    // A larger specular lobe prevents sub-pixel reflected signage from sparkling
    // on the rim and chrome at distant camera positions.
    vec3 envSoft=env(R,min(4.f,rough*6.7f+2.18f));
    lit+=reflectance*(envSoft*.24f+(envSoft-reflection)*.30f)*visibility;
    lit+=base*(.12f+.28f*sat(n.y))*f[29]*visibility;
 }
 float spec=sat(dot(R,light)),p=power4(spec);
 p*=p;p*=p;p*=p;
 if(rough<.33f){p*=p;p*=p;}
 if(rough<.23f){p*=p;p*=p;}
 lit+=color*(p*f[57]*kr*kr)*(reflectance*1.4f+(.03f+.18f*clear));
 lit+=V3(m.er,m.eg,m.eb);
 vec3 out=tonemap(lit*exposure);
 return out;
}
EXPORT("render") void render(u32 *image){
 int base=0;
 for(int y=firstRow;y<lastRow;y++)for(int x=0;x<W;x++,base++){
   Hit a=opaque[base],b=trans[base];
   vec3 result;
   if(a.iz>0.f)result=shade(decode(a),x,y);
   else if(!reflect)result=background(((float)x+.5f)/W,((float)y+.5f)/H);
   else if(b.iz>0)result=GRAY(.03f);
   else{image[base]=0;continue;}
   if(b.iz>a.iz){
      Surface s=decode(b);
      vec3 top=shade(s,x,y);
      result=mixv(result,top,s.m->alpha);
   }
   image[base]=encode(result);
 }
}

// Locally adaptive edge resolve. Work on the opaque and glazing silhouettes
// only. Keep the full detail of the street photograph intact.
static inline int luma8(u32 c){
 return ((int)(c&255)*3+(int)((c>>8)&255)*6+(int)((c>>16)&255))/10;
}
static inline int diff(int a,int b){int d=a-b;return d>0?d:-d;}
static inline u32 halfRGB(u32 a,u32 b){return ((a&0xfefefefe)>>1)+((b&0xfefefefe)>>1)+(a&b&0x01010101);}
EXPORT("antialias") void antialias(u32 *pixels,u32 *scratch){
 int height=lastRow-firstRow;
 if(W<4||height<4)return;
 u32 *top=scratch,*cur=scratch+W,*bottom=scratch+2*W;
 for(int x=0;x<W;x++){top[x]=pixels[x];cur[x]=pixels[W+x];}
 for(int y=1;y<height-1;y++){
    int base=y*W;
    for(int x=0;x<W;x++)bottom[x]=pixels[base+W+x];
    for(int x=1;x<W-1;x++){
        int idx=base+x;
        if(opaque[idx].iz==0.f&&trans[idx].iz==0.f&&opaque[idx+1].iz==0.f&&opaque[idx-1].iz==0.f&&opaque[idx+W].iz==0.f&&opaque[idx-W].iz==0.f)continue;
        u32 pixel=cur[x];
        int n=luma8(top[x]),s=luma8(bottom[x]),w=luma8(cur[x-1]),e=luma8(cur[x+1]),m=luma8(pixel);
        int high=max(m,max(max(n,s),max(e,w))),low=min(m,min(min(n,s),min(e,w)));
        if(high-low<20)continue;
        int h=diff(w,e),v=diff(n,s);
        u32 vertical=halfRGB(top[x],bottom[x]),horizontal=halfRGB(cur[x-1],cur[x+1]);
        u32 around=halfRGB(vertical,horizontal);
        if(diff(m,luma8(around))>(high-low)*.58f&&high-low>42){
            pixels[idx]=halfRGB(pixel,around);
        }else{
            u32 a=h>v*2+12?vertical:v>h*2+12?horizontal:around;
            pixels[idx]=halfRGB(pixel,halfRGB(pixel,a));
        }
    }
    u32 *prev=top;top=cur;cur=bottom;bottom=prev;
 }
}
