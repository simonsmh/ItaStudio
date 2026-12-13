static inline int onRoad(vec3 point){
 if(studio)return absf(point.x)<=21.f&&absf(point.z)<=21.f;
 float x=point.x*f[22]+point.z*f[23]-f[25];
 float z=point.z*f[22]-point.x*f[23]+f[24];
 if(nature){
  float t=fract(-x*(1.f/384.f))*384.f;
  int i=(int)t;
  z-=f[136+i]+(f[137+i]-f[136+i])*(t-i);
 }
 return absf(z)<(nature?6.67f:6.79f);
}
// Capture only the centre of each export strip, excluding overlapping rows.
EXPORT("capture") void capture(PrintPixel *samples,int capacity,RainMask *mask,int y,int end){
 printPixels=samples;printCapacity=capacity;rainMask=mask;
 recordFirst=y;recordEnd=end;
 if(y==0)printCount=0;
}
// Render the view, or linear radiance targets reused by the view. A y=0
// intersection is exact for this flat, horizontally curving road; the coast,
// overpasses, mountains, buildings and street furniture are depth tested too.
EXPORT("resolve") void resolve(u32 *pixels){
 if(mode==7){
  for(int i=0;i<W*H;i++)shadowMap[i]=opaque[i].iz-1.f;
  return;
 }
 // While moving, reconstruct a horizontal midpoint only when both
 // neighbours belong to the very same triangle. This reduces road and sky
 // shading cost without discarding silhouettes, glass, rims or printed ink.
 int adaptive=!mode&&!high&&!f[67]; // bit 2 requests unfiltered full-rate shading
 facade[0].tri=facade[1].tri=0;
 vec3 *probe=mode>=2?probes+(mode-2)*probeSize*probeSize:mirror;
 for(int y=firstRow;y<lastRow;y++){
  vec3 start=origin+stepY*(float)y;
  float sy=(y+.5f+filmY)/filmH;
  int collect=printPixels&&y>=recordFirst&&y<recordEnd;
  for(int x=0;x<W;x++){
   int i=(y-firstRow)*W+x;
   Hit nearest=opaque[i];
   if(adaptive&&(x&1)&&x+1<W&&
      (!nearest.part||!(nearest.part->flags&CAR))&&
      nearest.tri==opaque[i-1].tri&&nearest.tri==opaque[i+1].tri&&
      (!trans[i].part||(trans[i].part->flags&ARCH))&&
      trans[i].tri==trans[i-1].tri&&trans[i].tri==trans[i+1].tri){
    pixels[i]=0;continue;
   }
   vec3 ray=start+stepX*(float)x,view=-norm(ray);
   float iz=nearest.iz;
   float plane=-ray.y/eye.y;
   vec3 lit;
   int pavement=0;
   if(mode!=1&&plane>max(iz,1.f/230.f)){
    float distance=1.f/plane;
    vec3 point=eye+ray*distance;
    if(onRoad(point)){
     iz=plane;pavement=1;
     lit=mode>=2?ground*.053f:asphalt(point,(x+.5f+filmX)/filmW,sy,view,distance);
    }
   }
   if(!pavement){
    if(collect&&nearest.part&&(nearest.part->flags&BODY)){
     recording=1;projectedInk.valid=0;
    }
    if(iz>0.f)lit=shade(nearest,ray,view);
    else lit=sky(-view,mode==0||high);
   }
   if(mode){
    probe[y*W+x]=lit;
    continue;
   }
   if(pavement){
    opaque[i].iz=iz;opaque[i].part=0;
   }
   Hit overlay=trans[i];
   float visibility=1.f;
   float sx=(x+.5f+filmX)/filmW;
   float vignette=1.f-.42f*(power2(sx-.5f)+power2(sy-.5f));
   if(overlay.iz>iz){
    float blend=overlay.part->opacity;
    vec3 tinted=(overlay.part->flags&RIVER)?river(eye+ray*(1.f/overlay.iz),&blend):shade(overlay,ray,view);
    if(overlay.part->flags&GLASS)blend=max(.77f,blend);
    if(f[30]&&nearest.part&&(nearest.part->flags&LAMP))blend*=.22f;
    visibility=1.f-blend;
    int window=f[71]>.01f&&(overlay.part->flags&GLASS)&&blend<.995f&&
               !(opaque[i].part&&(opaque[i].part->flags&CAR));
    // Keep the view through the car window separate from its sharply focused
    // reflection. A resolved barycentric coordinate can hold a 24-bit RGB
    // value exactly, so this costs no extra image-sized allocation.
    if(window)trans[i].wb=(float)(encode(gradeMap(lit*(visibility*vignette*exposure)))&0xffffffu);
    lit=mixv(lit,tinted,blend);
    // An almost transparent billboard or sheet of storefront glass does
    // not change the focus distance of the skyline seen through it.
    if((high||f[71]>.01f)&&!window&&((overlay.part->flags&(GLASS|RIVER))||blend>=.995f||
       ((overlay.part->flags&CAR)&&blend>=.45f)))opaque[i]=overlay;
   }
   if(rainMask){
    int groundVisible=pavement&&overlay.iz<=iz;
    rainMask[y*W+x]=(RainMask)min(32767.f,max(overlay.iz,iz)*16384.f)|(groundVisible?GROUND:0);
   }
   vec3 radiance=lit*(vignette*exposure);
   pixels[i]=encode(gradeMap(radiance));
   if(recording){
    cacheInk(y*W+x,radiance,visibility*vignette*exposure,pixels[i]);
    recording=0;
   }
  }
  if(adaptive){
   u32 *row=pixels+(y-firstRow)*W;
   for(int x=1;x<W-1;x+=2)if(!row[x]){
    u32 a=row[x-1],b=row[x+1];
    row[x]=(a&b)+(((a^b)&0xfefefefeu)>>1);
    if((rain&&!studio)||f[1113]>0.f){
     int i=(y-firstRow)*W+x;
     opaque[i].part=opaque[i-1].part;
     opaque[i].iz=(opaque[i-1].iz+opaque[i+1].iz)*.5f;
     if(rainMask)rainMask[y*W+x]=rainMask[y*W+x-1];
    }
   }
  }
 }
}
static inline u32 addRGB(u32 a,vec3 b){
 u32 r=min(255u,(a&255)+(u32)(sat(b.x)*255.f));
 u32 g=min(255u,((a>>8)&255)+(u32)(sat(b.y)*255.f));
 u32 blue=min(255u,((a>>16)&255)+(u32)(sat(b.z)*255.f));
 return 0xff000000u|r|(g<<8)|(blue<<16);
}
// Project the same per-lamp billboard centres as the city shader. Check
// occlusion against the actual eye depth, including vehicle glazing.
static void halos(u32 *pixels){
 for(int i=0;i<partCount;i++){
  Part *p=parts+i;
  if(!p->visible||!(p->flags&HALO)||(f[1107]&&(p->flags&CEILING)))continue;
  setup(p);
  for(int j=0;j<p->fullCount;j++){
   Cluster *chunk=p->full+j;
   for(int k=0;k<chunk->count;k+=2){
    Vertex *v=p->vertices+chunk->first[k].a;
    vec4 q=pos(v);float depth=dot4(q,zRow);
    if(depth<.12f||depth>104.f)continue;
    float iz=1.f/depth;
    float xc=dot4(q,xRow)*iz,yc=dot4(q,yRow)*iz;
    float radius=min(filmH*.47f,v->level*(H*.5f/tanY)*iz);
    if(radius<1.f||xc+radius<0||xc-radius>=W||yc+radius<firstRow||yc-radius>=lastRow)continue;
    float check=1.f/(depth-.12f);
    vec3 tint=V3(v->r,v->g,v->b)*(.47f*exposure*(1.f-haze(depth)));
    float scale=1.f/(radius*radius);
    int x0=max(0,(int)(xc-radius)),x1=min(W-1,(int)(xc+radius));
    int y0=max(firstRow,(int)(yc-radius)),y1=min(lastRow-1,(int)(yc+radius));
    for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
     int idx=(y-firstRow)*W+x;
     if(opaque[idx].iz>check||trans[idx].iz>check)continue;
     float d=(power2(x-xc)+power2(y-yc))*scale;
     if(d>=1.f)continue;
     pixels[idx]=addRGB(pixels[idx],tint*(power2(1.f-d)/(1.f+25.f*d)));
    }
   }
  }
 }
}
// Same reciprocal-depth focus as the WebGL lens. Keep glass transmission
// separate and reject other layers before filtering. A small prefilter for
// large circles lets us integrate a disc with bounded work per pixel.
static inline u32 backdrop(u32 *pixels,int i){
 return opaque[i].wb<0.f?(u32)trans[i].wb:pixels[i];
}
static inline int sameLayer(float a,float b){
 return a*b>0.f;
}
static void defocus(u32 *pixels,u32 *tmp){
 const float aperture=f[71],focus=f[1034];
 const int rows=lastRow-firstRow;
 for(int i=0;i<W*rows;i++){
  Hit *h=opaque+i,*pane=trans+i;
  float r=aperture*sat(1.f-focus*h->iz);
  if((h->part&&(h->part->flags&CAR))||r<=.35f){h->wb=0.f;continue;}
  if(pane->iz>h->iz){
   if(pane->part->flags&GLASS)r=-r;
   else {
    float coverage=smooth(.20f,.99f,pane->part->opacity);
    float front=aperture*sat(1.f-focus*pane->iz);
    r+=(front-r)*coverage;
   }
  }
  h->wb=r;
 }
 for(int y=0;y<rows;y++)for(int x=0;x<W;x++){
  int i=y*W+x;
  float r=opaque[i].wb;
  if(r==0.f)continue;
  tmp[i]=backdrop(pixels,i);
  if(absf(r)<=4.f)continue;
  int span=absf(r)>10.f?2:1;
  vec3 sum=GRAY(0.f);
  float count=0.f;
  for(int dy=max(-span,-y);dy<=min(span,rows-1-y);dy++)
   for(int dx=max(-span,-x);dx<=min(span,W-1-x);dx++){
    int j=i+dy*W+dx;
    if(!sameLayer(r,opaque[j].wb))continue;
    vec3 c=rgb(backdrop(pixels,j));
    sum+=c*c;count+=1.f;
   }
  tmp[i]=encode(convert(sum*(1.f/count)));
 }
 for(int y=0;y<rows;y++)for(int x=0;x<W;x++){
  int i=y*W+x;
  float r=opaque[i].wb,rad=absf(r);
  if(rad<=.35f)continue;
  int pitch=1+(int)(rad*.2499f);
  int steps=(int)((rad+.55f*pitch)/pitch);
  float inv=1.f/(rad+.6f*pitch);
  vec3 sum=GRAY(0.f);
  float total=0.f;
  for(int ky=-steps;ky<=steps;ky++){
   int dy=ky*pitch;
   if(y+dy<0||y+dy>=rows)continue;
   for(int kx=-steps;kx<=steps;kx++){
    int dx=kx*pitch;
    float rr=(float)(dx*dx+dy*dy)*inv*inv;
    if(rr>=1.f||x+dx<0||x+dx>=W)continue;
    int j=i+dy*W+dx;
    float sample=opaque[j].wb;
    if(!sameLayer(r,sample))continue;
    float weight=sat((1.f-rr)*2.45f)*sat(1.6f-absf(r-sample)/(rad+.5f));
    vec3 c=rgb(tmp[j]);
    sum+=c*c*weight;total+=weight;
   }
  }
  vec3 sharp=rgb(pixels[i]),base=rgb(backdrop(pixels,i));
  vec3 delta=sum*(1.f/total)-base*base;
  pixels[i]=encode(convert(sharp*sharp+delta*smooth(.35f,1.75f,rad)));
 }
}
// The Model 3 lamp kit positions its sprites on the actual trim curves.
// Project those centres through the same asymmetric lens, then depth-test
// against both glazing and bodywork. Other vehicles use mesh emission.
static void headlamps(u32 *pixels){
 for(int k=0;k<(int)f[521];k++){
  float *lamp=f+522+8*k;
  vec3 point=xyz(lamp),offset=point-eye;
  float z=dot(offset,forward);
  if(z<.12f||offset.x<.023f||point.z*offset.z>2.4f)continue;
  float scale=.5f*H/(tanY*z);
  float x0=centreX+dot(offset,right)*(.5f*W/(tanX*z));
  float y0=centreY-dot(offset,up)*scale;
  float radius=max(2.f,lamp[3]*scale*.51f);
  float side=sat((offset.x-.02f)/(z*.24f));
  vec3 tint=xyz(lamp+4)*(lamp[7]*side*(night?1.26f:.85f));
  float cutoff=1.f/(z-.092f);
  int x1=max(0,(int)(x0-radius)),x2=min(W-1,(int)(x0+radius));
  int y1=max(firstRow,(int)(y0-radius)),y2=min(lastRow-1,(int)(y0+radius));
  float inv=1.f/(radius*radius);
  for(int y=y1;y<=y2;y++)for(int x=x1;x<=x2;x++){
   int i=(y-firstRow)*W+x;
   if(opaque[i].iz>cutoff||trans[i].iz>cutoff)continue;
   float r=(power2(x-x0)+power2(y-y0))*inv;
   if(r>=1.f)continue;
   float gain=power2(1.f-r)/(1.f+14.f*r);
   pixels[i]=addRGB(pixels[i],tint*gain);
  }
 }
}
#include "shutter.h"
EXPORT("film") void film(u32 *pixels,u32 *tmp){
 if(night)halos(pixels);
 if(f[71]>.01f)defocus(pixels,tmp);
 if(f[1113]>0.f)exposeStreet(pixels,tmp);
 if(f[30])headlamps(pixels);
 if(rain&&!studio&&!rainMask)weather(pixels);
 // Finish this stripe after the light sprites, glass, weather and focus.
 // Remove subpixel jitter only for grain and falloff, not for the lens.
 if(GRADE[18]>0.f)developStripe(pixels);
}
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
