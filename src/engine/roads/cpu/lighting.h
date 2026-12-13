// All lighting and reflections are accumulated in linear RGB. Clip-space
// depths come from the actual indexed meshes. There is no panorama sampler.
// A low-latency path for moving frames. UI and export stills keep bilinear
// surface sampling and all local lights. Vinyl remains bilinear at every LOD.
static inline vec3 nearest(Map m,vec2 uv){
 int x=(int)(sat(uv.x)*(m.width-1)+.5f);
 int y=(int)(sat(uv.y)*(m.height-1)+.5f);
 return rgb(m.data[y*m.width+x]);
}
static inline vec3 sky(vec3 d,int clouds){
 if(f[1106]==1.f||f[1106]==2.f)return fog;
 float elevation=smooth(-.02f,.81f,d.y);
 float angle=sat(dot(sun,d));
 float sharp=power4(power4(angle)),disk=power4(power2(sharp));
 vec3 result=mixv(horizon,blue,sqrtf(elevation));
 result+=key*(.16f*power4(angle)+.46f*sharp+1.4f*disk+power4(power4(disk))*3.f
              +smooth(.99984f,.99994f,angle)*19.f)*(1.f-.9f*cover);
 if(clouds&&d.y>.008f){
  float scale=5.2f/(d.y+.07f);
  // Undo the vehicle yaw before projecting the world-space cloud layer.
  // Sunlight above already uses the transformed light direction.
  float x=(d.x*f[22]+d.z*f[23])*scale+clockTime*.032f;
  float z=(d.z*f[22]-d.x*f[23])*scale-clockTime*.009f;
  float layer=noise(x,z)*.57f+noise(x*2.08f,z*2.08f)*.29f+noise(x*4.71f,z*4.71f)*.14f;
  float density=smooth(.61f-.46f*cover,.85f-.41f*cover,layer)*smooth(.012f,.21f,d.y);
  vec3 shade=night?V3(.011f,.018f,.051f):f[59]?V3(.49f,.28f,.32f):V3(.46f,.54f,.66f);
  vec3 light=night?V3(.075f,.091f,.18f):f[59]?V3(1.65f,.82f,.54f):V3(1.53f,1.57f,1.64f);
  result=mixv(result,mixv(shade,light,sat((1.f-layer)*2.f-.46f))*(1.f-cover*.42f),density);
 }
 return mixv(horizon*.21f,result,smooth(-.18f,.09f,d.y));
}
static inline float haze(float distance){
 float t=power2(distance*fogDensity);
 return 1.f-1.f/(1.f+t+.43f*t*t);
}
static inline vec3 filtered(vec3 *pixels,int w,int h,float u,float v){
 float x=sat(u)*(w-1.001f),y=sat(v)*(h-1.001f);
 int ix=(int)x,iy=(int)y;
 vec3 *p=pixels+iy*w+ix;
 return mixv(mixv(p[0],p[1],x-ix),mixv(p[w],p[w+1],x-ix),y-iy);
}
static inline vec3 lookup(vec3 d,float roughness){
 if(!probeSize)return sky(d,0);
 float x=absf(d.x),y=absf(d.y),z=absf(d.z),u,v;
 int face;
 if(y>x&&y>z){
  if(d.y<0.f)return ground*(.027f+.05f*wet);
  face=4;u=d.z/y;v=-d.x/y;
 }else if(x>=z){
  face=d.x>0.f?0:1;u=d.z/d.x;v=d.y/x;
 }else{
  face=d.z>0.f?2:3;u=-d.x/d.z;v=d.y/z;
 }
 vec3 *map=probes+face*probeSize*probeSize;
 u=u*.5f+.5f;v=.5f-v*.5f;
 vec3 reflection=filtered(map,probeSize,probeSize,u,v);
 if(high&&roughness>.045f){
  float radius=roughness*.089f;
  vec3 blurred=filtered(map,probeSize,probeSize,u+radius,v)
    +filtered(map,probeSize,probeSize,u-radius,v)
    +filtered(map,probeSize,probeSize,u,v+radius)
    +filtered(map,probeSize,probeSize,u,v-radius);
  reflection=mixv(reflection,blurred*.25f,sat(roughness*2.85f));
 }
 return mixv(reflection,mixv(ground*.035f,fill*.37f,sat(d.y*.62f+.48f)),sat(roughness*.99f));
}
static inline float directSun(vec3 p){
 if(mode||!shadowSize)return 1.f;
 float mid=(shadowSize-1)*.5f;
 float x=dot(shadowX,p)*shadowScale+mid;
 float y=dot(shadowZ,p)*shadowScale+mid;
 float border=min(min(x,y),min(shadowSize-1-x,shadowSize-1-y));
 if(border<.01f)return 1.f;
 int ix=(int)x,iy=(int)y;
 float u=x-ix,v=y-iy,bias=p.y+.095f;
 float *row=shadowMap+iy*shadowSize+ix;
 float a=sat((row[0]-bias)*8.f),b=sat((row[1]-bias)*8.f);
 row+=shadowSize;
 float c=sat((row[0]-bias)*8.f),d=sat((row[1]-bias)*8.f);
 float occluded=(a+(b-a)*u)*(1.f-v)+(c+(d-c)*u)*v;
 return 1.f-occluded*sat(border/(shadowSize*.12f))*.9f;
}
static inline vec3 hemi(vec3 n){
 return mixv(ground,fill,n.y*.5f+.5f);
}
// Read transformed normal, print UV and signed region/material-specific light
// attribute, using perspective-correct weights from the visibility buffer.
static inline Surface surface(Hit hit,vec3 p,vec3 ray,vec3 *color){
 float iz=1.f/hit.iz,wb=hit.wb*iz,wc=hit.wc*iz,wa=1.f-wb-wc;
 Part *m=hit.part;Triangle *t=hit.tri;
 Vertex *a=m->vertices+t->a,*b=m->vertices+t->b,*c=m->vertices+t->c;
 #define interpolate(k) (wa*a->k+wb*b->k+wc*c->k)
 vec3 n=xyz(m->normal)*interpolate(nx)+xyz(m->normal+3)*interpolate(ny)+xyz(m->normal+6)*interpolate(nz);
 n=norm(n);if(dot(n,ray)>0.f)n=-n;
 vec2 uv=V2(interpolate(u),interpolate(v));
 if(m->flags&BODY){
  if(f[1036]!=0.f && ((panelLocal(p,1.f).z>=0.f)==(f[1036]>0.f)))uv=V2(interpolate(g),interpolate(b));
  float ao=interpolate(r); *color=V3(ao,ao,ao);
 }else *color=V3(interpolate(r),interpolate(g),interpolate(b));
 float level=(m->flags&CAR)?a->level:interpolate(level);
 #undef interpolate
 return (Surface){p,n,uv,level};
}
#include "pigment.h"
static inline vec3 material(Part *m,Surface s,vec3 color,vec3 view,vec3 *slope){
 vec3 base=V3(m->r,m->g,m->b);
 if(m->flags&BODY){
  if(f[1046]>.5f)base=finishPigment(base,s.p,s.n,view,slope);
  base=paint(s,base,recording);
 }
 if(m->map){
  vec2 uv=s.uv;
  if(m->flags&TILE){uv.x=fract(uv.x);uv.y=fract(uv.y);}
  color*=linear((high||detail)&&mode==0?tex2(maps[m->map],uv):nearest(maps[m->map],uv));
 }
 if(recording&&(m->flags&BODY))materialGain=color;
 return base*color;
}
// The city district mirrors its actual opposite-bank meshes below the
// river. A translucent wind layer modulates their brightness at the surface.
static inline vec3 river(vec3 p,float *opacity){
 float swell=noise(.38f*p.x+clockTime*.73f,p.z*2.3f+clockTime*.32f);
 float ripple=noise(.93f*p.x-clockTime*1.25f,5.6f*p.z+2.5f*swell);
 float crest=sat(.72f*swell+.48f*ripple);
 *opacity=sat(.26f+.71f*crest);
 vec3 tint=night?V3(.008f,.014f,.032f):V3(.111f,.209f,.251f);
 return tint+V3(.31f,.46f,.66f)*(power4(crest*crest)*(night?.22f:1.f));
}
static inline vec3 litSea(vec3 p,vec3 view,Hit hit,float distance){
 float pulse=noise((p.x-f[25])*.25f+clockTime*.8f,p.z*1.32f);
 float ripple=noise(p.x*.58f-clockTime*.45f,p.z*3.15f+clockTime*.35f)-.5f;
 vec3 n=norm(V3((pulse-.5f)*.155f,1.f,ripple*.18f));
 vec3 r=n*(2.f*dot(view,n))-view;
 vec3 shallow=night?V3(.007f,.018f,.033f):V3(.013f,.185f,.195f);
 vec3 water=mixv(shallow*(.78f+pulse*.5f),sky(r,0),.21f+.38f*power4(1.f-sat(view.y)));
 vec3 color=water+sunColor*power4(power4(power4(sat(dot(sun,r)))))*(.38f+.85f*pulse);
 // The existing region channel carries near-shore exposure. Other sea
 // vertices default to zero. Skip probes and reuse the two wave samples.
 if(mode==0 && distance<68.f){
  Triangle *t=hit.tri;Vertex *v=hit.part->vertices;
  float a=v[t->a].level,b=v[t->b].level,c=v[t->c].level;
  if(a+b+c>0.f){
   float exposure=a+((b-a)*hit.wb+(c-a)*hit.wc)*distance;
   float crest=smooth(.47f,1.21f,pulse+.59f*ripple+.55f*exposure);
   vec3 foam=night?V3(.047f,.089f,.144f):V3(.79f,1.01f,1.08f);
   color=mixv(color,foam,exposure*crest*(1.f-smooth(48.f,68.f,distance)));
  }
 }
 return color;
}
static inline vec3 litRidge(Surface s,float distance){
 float slope=s.n.y;
 float grain=noise(s.p.x*.12f+s.p.y*.23f,s.p.z*.18f)*.65f
     +noise(s.p.x*.8f,s.p.z*.81f+s.p.y*.67f)*.35f-.5f;
 vec3 forest=f[66]?V3(.084f,.116f,.069f):V3(.106f,.157f,.087f);
 vec3 rock=mixv(V3(.144f,.132f,.122f),V3(.354f,.325f,.301f),.42f+s.region*.21f+grain*.48f);
 vec3 base=mixv(rock,forest,smooth(.46f,.84f,slope-.006f*s.p.y+grain*.32f));
 if(f[66]==2.f)base=mixv(base,V3(.97f,.98f,1.07f),smooth(102.f,130.f,s.p.y+16.f*grain+11.f*s.region)*smooth(.16f,.79f,slope+grain*.42f));
 else if(f[66])base=mixv(base,V3(.91f,.95f,1.08f),smooth(36.f,65.f,s.p.y+18.f*grain+6.f*s.region)*smooth(.325f,.87f,slope+grain*.47f));
 vec3 lit=base*(.81f+grain*.64f)*(1.f+s.region*.54f)*(hemi(s.n)+sunColor*sat(dot(s.n,sun)+grain*.5f))*.387f;
 float factor=distance*.0015f;
 return mixv(lit,fog*(f[59]?V3(.93f,.91f,.94f):V3(.72f,.82f,.92f)),.09f+.53f*factor*factor/(1.f+factor*factor));
}
static inline vec3 street(vec3 point,vec3 normal,vec3 reflect,float rough,int spec){
 vec3 direct=GRAY(0.f);
 for(int i=0;i<(high?numLights:min(numLights,3));i++){
  float *l=f+72+8*i;
  vec3 delta=xyz(l)-point;
  float d2=dot(delta,delta),ratio=d2*l[3];
  if(ratio>=1.f)continue;
  vec3 direction=delta*(1.f/sqrtf(d2+.0001f));
  float lambert=sat(dot(direction,normal));
  if(lambert<=0.f)continue;
  float k=lambert;
  if(spec){
   float scale=(1.f-sat(dot(direction,reflect)))/(rough*rough*.12f+.012f);
   k+=(1.35f-.95f*rough)/power2(1.f+scale);
  }
  direct+=xyz(l+4)*(k*power2(1.f-ratio*ratio)/(d2+.38f));
 }
 return direct;
}
static inline vec3 shadeVehicle(Part *m,Surface s,vec3 base,vec3 view,vec3 slope){
 int body=m->flags&BODY,glass=m->flags&GLASS;
 vec3 n=s.n;
 // The road mirror and the radiance faces are generated concurrently.
 // Secondary bounces from this wet, blurred image are deliberately omitted.
 if(mode==1){
   return base*((hemi(n)+sunColor*sat(dot(n,sun)))*.31831f+.065f)+V3(m->er,m->eg,m->eb);
 }
 vec3 clearNormal=body&&f[1046]==5.f?norm(n+slope):n;
 float facing=sat(dot(view,clearNormal)),edge=power4(1.f-facing),rough=m->rough;
 vec3 refl=clearNormal*(2.f*facing)-view;
 float upness=sat(n.y*.5f+.5f),shine=glass?1.f:m->coat;
 vec3 ambient=hemi(n);
 float light=directSun(s.p);
 vec3 lit=ambient*(.84f+.16f*light)+sunColor*(light*sat(dot(sun,n)));
 if(studio)lit+=xyz(f+1067)*sat(dot(n,xyz(f+1064)));
 else lit+=V3(.55f,.61f,.78f)*sat(dot(n,V3(.52f,.49f,-.712f)))*f[31];
 vec3 tint=mixv(GRAY(.043f),base,m->metal);
 tint=mixv(tint,GRAY(1.f),edge*.84f);
 float ao=sat(.61f+s.p.y*1.13f);
 vec3 highlight=GRAY(0.f),reflected=GRAY(0.f);
 vec3 metalGain=GRAY(0.f);
 vec3 local=street(s.p,n,refl,rough,body||glass||m->metal>.38f);
 lit+=local;
 if(body||glass||m->metal>.32f||rough<.42f){
  float blur=glass?.075f:body?rough*(1.f-shine*.62f):rough;
  vec3 aim=refl;
  if(body||glass){
   // Near glass facades are metres away, not at infinity. Offset the
   // reflection ray by its origin on the car relative to the moving probe.
   float span=studio?9.2f:nature?15.f:8.4f;
   aim=norm(refl*span+s.p-V3(0.f,f[28]*.77f,0.f));
  }
  vec3 bounce=lookup(aim,blur);
  vec3 reflectance=tint+(.026f+.085f*edge)*shine;
  float visibility=(1.f-rough*.67f);
  reflected=reflectance*bounce*visibility*(glass?1.49f:body?1.28f:1.08f);
  float lobe=(1.f-sat(dot(sun,refl)))/(.0038f+blur*blur*.081f);
  highlight=sunColor*light*reflectance*(2.6f/(1.f+lobe*lobe));
  if(body&&recording)metalGain=bounce*(visibility*1.28f);
  highlight+=local*(.029f+edge*.06f+shine*.024f)*visibility;
  if(body||glass){
   if(high){
    vec3 edgeLight=lookup(n,.59f);
    lit+=edgeLight/(1.f+edgeLight)*.72f;
   }else lit+=ambient*.12f;
   reflected+=bounce*(shine*(.032f+.067f*edge));
   if(rain&&!studio&&wet>.001f&&mode==0){

    // Subpixel beads lose contrast with distance. They bend and attenuate
    // the local coloured reflection rather than adding white emission.
    float diameter=.0037f*H/(tanY*max(.33f,dot(s.p-eye,forward)));
    float coverage=wet*smooth(.36f,1.52f,diameter)*smooth(.03f,.53f,facing);
    if(coverage>.001f){
     vec3 beadPos=panelLocal(s.p,1.f),beadNormal=panelLocal(n,0.f);
     vec2 uv=absf(beadNormal.y)>.65f?beadPos.xz:absf(beadNormal.z)>.58f?beadPos.xy:beadPos.zy;
     vec2 droplet=bead(uv.x*38.f,uv.y*38.f);
     if(high&&diameter>.94f)droplet+=bead(uv.x*71.f+8.1f,uv.y*71.f)*(.44f*smooth(.94f,2.33f,diameter));
     vec3 glow=bounce/(1.f+bounce)+local/(1.f+local)*.38f;
     lit*=1.f-coverage*droplet.y*.186f;
     reflected*=1.f-coverage*droplet.y*.117f;
     if(body&&recording)metalGain*=1.f-coverage*droplet.y*.117f;
     highlight+=coverage*droplet.x*(.036f+.055f*edge)*(glow+ambient*.14f);
    }
   }
  }
  if(body&&recording){
   metalGain+=sunColor*light*(2.6f/(1.f+lobe*lobe));
   metalGain*=m->metal*(1.f-edge*.84f);
  }
 }
 vec3 diffuseGain=(lit*.31831f+(.083f+.128f*upness)*f[31])*(1.f-m->metal*.72f);
 if(body&&recording)paintGain=(diffuseGain+metalGain)*ao;
 vec3 diffuse=base*diffuseGain;
 return (diffuse+reflected+highlight)*ao+V3(m->er,m->eg,m->eb);
}
// The city builder emits flat quads with one per-face colour, normal and
// emission. Reuse those terms along each span, keeping UV perspective,
// glass reflection and fog per pixel. Never apply this to curved paint.
typedef struct {
 Triangle *tri;
 vec3 base,n;
 vec2 uv,du,dv;
} FlatSpan;
static LOCAL FlatSpan facade[2];
static inline vec3 architectural(Hit hit,vec3 ray,vec3 view,float distance){
 Part *m=hit.part;
 int glass=!!(m->flags&TRANSLUCENT);
 FlatSpan *span=facade+glass;
 Triangle *t=hit.tri;
 if(span->tri!=t){
  span->tri=t;
  Vertex *a=m->vertices+t->a,*b=m->vertices+t->b,*c=m->vertices+t->c;
  vec3 n=norm(xyz(m->normal)*a->nx+xyz(m->normal+3)*a->ny+xyz(m->normal+6)*a->nz);
  if(dot(n,ray)>0.f)n=-n;
  span->n=n;
  vec3 diffuse=(hemi(n)+sunColor*sat(dot(n,sun)))*.31831f+.027f+a->level;
  span->base=V3(a->r*m->r,a->g*m->g,a->b*m->b)*diffuse;
  span->uv=V2(a->u,a->v);span->du=V2(b->u,b->v)-span->uv;span->dv=V2(c->u,c->v)-span->uv;
 }
 vec3 lit=span->base;
 if(m->map){
  vec2 uv=span->uv+(span->du*hit.wb+span->dv*hit.wc)*distance;
  lit*=linear(detail&&mode==0?tex2(maps[m->map],uv):nearest(maps[m->map],uv));
 }
 if(glass)lit+=sky(span->n*(2.f*dot(view,span->n))-view,0)*.29f;
 return mixv(lit,fog,haze(distance));
}
static inline vec3 shade(Hit hit,vec3 ray,vec3 view){
 Part *m=hit.part;
 float distance=1.f/hit.iz;
 if(!high&&(m->flags&ARCH)&&(!shadowSize||mode))return architectural(hit,ray,view,distance);
 vec3 p=eye+ray*distance;
 if(m->flags&SEA)return litSea(p,view,hit,distance);
 vec3 color;
 Surface s=surface(hit,p,ray,&color);
 if(m->flags&RIDGE)return litRidge(s,distance);
 vec3 slope=GRAY(0.f);
 vec3 base=material(m,s,color,view,&slope);
 vec3 lit;
 if(m->flags&UNLIT)lit=base*((m->flags&LAMP)&&f[30]?4.2f:1.f);
 else if(m->flags&CAR)return shadeVehicle(m,s,base,view,slope);
 else{
  float keyLight=sat(dot(s.n,sun))*directSun(p);
  vec3 local=GRAY(0.f);
  if(high&&mode==0&&numLights&&distance<22.f)local=street(p,s.n,GRAY(0.f),1.f,0);
  lit=base*((hemi(s.n)+sunColor*keyLight+local)*.31831f+.027f+s.region);
  lit+=V3(m->er,m->eg,m->eb);
  if(m->flags&TRANSLUCENT){
   vec3 reflected=s.n*(2.f*dot(view,s.n))-view;
   lit+=sky(reflected,0)*.29f;
  }
 }
 return mixv(lit,fog,haze(distance*(m->flags&SKYLINE?.36f:1.f)));
}
static inline float band(float x,float center,float half,float aa){
 return sat((half-absf(x-center))/(2.f*aa)+.5f);
}
static inline float wheel(float x,float z,float *data){
 return 1.f-smooth(.055f,.98f,length2((x-data[0])*.86f,z-data[1])/data[2]);
}
static inline float contactShadow(vec3 p){
 float z=absf(p.z);
 if(z>=f[27]*.52f+1.4f||absf(p.x)>=f[26]*.48f+1.4f)return 1.f;
 float depth=boxdistance(p.x,p.z,f[26]*.44f,f[27]*.47f,.37f);
 float shadow=1.f-.73f*(1.f-smooth(-.24f,.58f,depth))-.12f*(1.f-smooth(.09f,1.17f,depth));
 float contact=max(wheel(p.x,z,f+60),wheel(p.x,z,f+63));
 return shadow*(1.f-.91f*contact);
}
// The cyclorama meets a satin, 42 m-wide floor at y=0. These are inverse
// neutral-tonemapped values, with footing radiance shared with studio.ts.
static inline vec3 studioFloor(vec3 p,float sx,float sy,vec3 view){
 float r=length2(p.x,p.z);
 vec3 footing=xyz(f+1058);
 if(r>=11.f)return footing;
 vec3 base=xyz(f+1061);
 float pool=1.f-smooth(.65f,5.9f,r);
 vec3 lit=base*(1.f+pool*.118f);
 float reflect=f[1056];
 if(reflect>0.f&&mirrorW>1&&mirrorH>1){
  float spread=(.002f+.009f*smooth(1.2f,5.9f,r))*f[1057]/.38f;
  vec3 bounce=filtered(mirror,mirrorW,mirrorH,sx,sy)*.42f
      +.19f*(filtered(mirror,mirrorW,mirrorH,sx,sy+spread)
            +filtered(mirror,mirrorW,mirrorH,sx,sy-spread))
      +.10f*(filtered(mirror,mirrorW,mirrorH,sx+spread*.62f,sy)
            +filtered(mirror,mirrorW,mirrorH,sx-spread*.62f,sy));
  float weight=reflect*(.105f+.065f*reflect+(.34f+.18f*reflect)*power4(1.f-sat(view.y)))*(1.f-smooth(3.2f,8.1f,r));
  lit=mixv(lit,bounce/(1.f+.6f*bounce),weight);
 }
 if(f[30]){
  float d=-p.x-f[26]*.43f;
  float light=sat(1.f-power2((absf(p.z)-f[27]*.35f)/max(.15f,.15f+d*.33f)));
  lit+=V3(.025f,.036f,.049f)*(smooth(.03f,.89f,d)*light/(1.f+d*d*.11f));
 }
 return mixv(lit*contactShadow(p),footing,smooth(6.3f,11.f,r));
}
static inline vec3 asphalt(vec3 p,float sx,float sy,vec3 view,float distance){
 if(studio)return studioFloor(p,sx,sy,view);
 float laneX=p.x*f[22]+p.z*f[23]-f[25];
 float laneZ=p.z*f[22]-p.x*f[23]+f[24];
 if(nature){
  float i=fract(-laneX*(1.f/384.f))*384.f;
  int index=(int)i;laneZ-=f[136+index]+(f[137+index]-f[136+index])*(i-index);
 }
 float edge=absf(laneZ),absZ=absf(p.z);
 float aa=min(.25f,.001f+distance*tanX/W*1.3f);
 // Ground sample in lane space, with the identical periodic markings and
 // curved centreline as the GPU pavement.
 float u=fract(laneX*.5f),v=fract(laneZ*.5f);
 float grain=(high||detail)?texel(maps[7],u,v,0).x:nearest(maps[9].data?maps[9]:maps[7],V2(u,v)).x;
 float normalX=grain-.31f,normalY=normalX;
 if(maps[8].data){
  vec3 perturbed=(high||detail)?texel(maps[8],u,v,0):nearest(maps[10].data?maps[10]:maps[8],V2(u,v));
  normalX=perturbed.x-.50f;normalY=perturbed.y-.50f;
 }
 vec3 base;
 int floorKind=(int)f[1106],sealed=floorKind==1||floorKind==2,stone=floorKind==2;
 if(sealed) {
  float w=stone?2.4f:8.f, h=stone?1.2f:6.f;
  float seam=min((.5f-absf(fract(laneX/w+.5f)-.5f))*w,(.5f-absf(fract(laneZ/h+.5f)-.5f))*h);
  float joint=(1.f-smooth(.003f-aa,.003f+aa,seam))*min(1.f,.011f/aa);
  float var=(high||detail)?noise(laneX*.25f,laneZ*.45f)-.5f:0.f;
  base=(stone?V3(.492f,.470f,.436f):V3(.158f,.179f,.215f))*(.94f+.18f*grain+.12f*var)*(1.f-.34f*joint);
  normalX*=stone?.017f:.079f;normalY*=stone?.017f:.079f;
 }else{
  float white=band(edge,6.084f,.064f,aa);
  white=max(white,band(edge,3.167f,.0645f,aa)*band(fract(laneX*.125f)*8.f,2.9f,1.9f,aa));
  if(!nature){
   float crossing=band(fract((laneX+36.f)/96.f)*96.f,1.8f,1.8f,aa);
   white=max(white,crossing*band(fract((laneZ+.21f)/.75f)*.75f,.265f,.205f,aa));
  }
  float amber=band(absf(edge-.115f),0.f,.058f,aa);
  float macro=high?.79f+.22f*noise(laneX*.17f,laneZ*.42f)+.21f*noise(laneX*.061f,laneZ*.13f):1.f;
  grain=.024f+grain*grain*.65f;
  base=V3(.97f,1.f,1.07f)*(grain*macro);
  if(floorKind==3)white=amber=0.f;
  base=mixv(base,V3(.77f,.805f,.83f),white*.85f);
  base=mixv(base,V3(.98f,.53f,.055f),amber*.95f);
  if(edge>6.63f)base=mixv(base,nature?V3(.065f,.073f,.062f):V3(.086f,.093f,.109f),smooth(6.63f,7.1f,edge));
  base*=1.f-wet*.29f;
 }
 vec3 n=norm(V3(normalX*.51f,1.f,normalY*.51f));
 vec3 refl=n*(2.f*dot(n,view))-view;
 float sunPower=directSun(p);
 vec3 sunlit=sunColor*(sat(dot(sun,n))*sunPower);
 vec3 local=GRAY(0.f);
 if(numLights&&distance<29.f)local=street(p,n,refl,.44f,1);
 vec3 lit=base*((fill*(.79f+.21f*sunPower)+sunlit+local)*.31831f+.026f);
 float shadow=contactShadow(p);
 if(!night&&!shadowSize){
  float sx=sun.x*.64f/max(sun.y,.19f),sz=sun.z*.64f/max(sun.y,.19f);
  float shifted=boxdistance(p.x+sx,p.z+sz,f[26]*.42f,f[27]*.48f,.46f);
  shadow*=.59f+.41f*smooth(-.21f,.47f,shifted);
 }
 float front=-p.x-f[26]*.435f;
 if(f[30]&&front>0.f){
  float width=.155f+front*.335f;
  float falloff=max(0.f,1.f-power2((absZ-f[27]*.35f)/width));
  float beam=falloff*smooth(.035f,.67f,front)/(1.f+front*front*.046f);
  lit+=(base*2.7f+GRAY(.052f))*V3(.68f,.84f,1.15f)*beam*(night?1.f:.43f);
 }
 float rear=p.x-f[26]*.41f;
 if(rear>0.f&&(f[29]||f[30])){
  float strength=(f[29]?.34f:.11f)*smooth(0.f,.51f,rear)/(1.f+power2(rear));
  lit+=V3(1.f,.028f,.01f)*(strength/(1.f+13.f*power2(absZ-f[27]*.37f)));
 }
 if(mirrorW>0){
  float breakup=high?sat(.55f+.56f*noise(laneX*.58f,laneZ*1.2f)-normalX*.82f):sat(.84f-normalX*.82f);
  float blur=.08f*(1.f-.75f*wet)+.012f;
  float u=sx+normalX*blur,v=sy+normalY*blur*2.4f;
  vec3 reflection=filtered(mirror,mirrorW,mirrorH,u,v);
  if(high)reflection=reflection*.55f+.225f*(filtered(mirror,mirrorW,mirrorH,u,v+.005f)+filtered(mirror,mirrorW,mirrorH,u,v-.005f));
  float fresnel=power4(1.f-sat(view.y));
  float weight=wet*(.093f+fresnel*.53f)*breakup;
  if(sealed)weight=(stone?.147f:.074f)+(stone?.45f:.295f)*fresnel;
  lit=mixv(lit,reflection,weight);
 }
 lit+=(local*.016f+sunColor*sunPower*power4(power4(power4(sat(dot(sun,refl)))))*.24f)*wet;
 return mixv(lit*shadow,fog,haze(distance*.85f));
}
