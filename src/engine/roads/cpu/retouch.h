// A parked camera has invariant visibility and illumination. For each
// paintable pixel, cache the exact affine response to its linear decal colour
// before tone mapping, including the grazing metal tint and glass occlusion.
// The UV and opacity came from the same faceUV and mask as the full render.
typedef struct {
 float u,v;
 u32 indexFace;
 float background[3],gain[3],loss[3];
 u32 original,post;
} PrintPixel;
_Static_assert(sizeof(PrintPixel)==56,"Print cache stride");
static LOCAL PrintPixel *printPixels;
static LOCAL int printCapacity,printCount,recordFirst,recordEnd,recording;
static LOCAL vec3 materialGain,paintGain;
static inline void save3(float *out,vec3 c){out[0]=c.x;out[1]=c.y;out[2]=c.z;}
static inline void cacheInk(int index,vec3 radiance,float visibility,u32 original){
 if(!recording||!projectedInk.valid)return;
 if(printCount>=printCapacity){printCount=printCapacity+1;return;}
 PrintPixel *dst=printPixels+printCount++;
 dst->u=projectedInk.uv.x;dst->v=projectedInk.uv.y;
 dst->indexFace=index|((u32)projectedInk.face<<28);
 dst->original=dst->post=original;
 vec3 response=materialGain*paintGain*visibility;
 save3(dst->background,radiance-response*projectedInk.change);
 save3(dst->gain,response*projectedInk.mask);
 save3(dst->loss,response*projectedInk.mask*projectedInk.under);
}
// Preserve the original anti-aliasing, lamp bloom and edge coverage outside
// the edited artwork. A removed sticker reveals the unpainted linear layer.
EXPORT("settle") void settle(u32 *target){
 if(!printPixels||printCount>printCapacity)return;
 for(int i=0;i<printCount;i++){
  PrintPixel *p=printPixels+i;
  p->post=target[p->indexFace&0x0fffffffu];
 }
}
// The three UV bounds are the dirty union, the initial decal and the current
// decal. Moving away from a clean area restores the exact settled pixels,
// including AA and post processing instead of leaving a low resolution trail.
typedef struct { float x0,y0,x1,y1; } InkBounds;
static inline int within(PrintPixel *p,const InkBounds *r){
 return p->u>=r->x0 && p->u<=r->x1 && p->v>=r->y0 && p->v<=r->y1;
}
static inline int renderInk(u32 *target,int faces,u32 *present,int *dirty,int width,const InkBounds *region){
 if(!printPixels||!printCount||printCount>printCapacity)return 0;
 int left=width,top=0x7fffffff,right=0,bottom=0;
 for(int i=0;i<printCount;i++){
  PrintPixel *p=printPixels+i;
  int face=p->indexFace>>28;
  if(!(faces&(1<<face)))continue;
  if(region&&!within(p,region))continue;
  int index=p->indexFace&0x0fffffffu;
  u32 next=p->post;
  if(!region||within(p,region+1)||within(p,region+2)){
   Map t=maps[face];
   vec3 c=xyz(p->background);
   if(t.data&&t.width>8){
    float alpha;
    vec3 ink=linear(texel(t,p->u,p->v,&alpha));
    c+=(xyz(p->gain)*ink-xyz(p->loss))*alpha;
   }
   u32 edited=encode(gradeMap(c));
   if(edited!=p->original)next=GRADE[18]>0.f?positiveResponse(edited,index%W,index/W):edited;
  }
  u32 old=target[index];
  if(next==old)continue;
  target[index]=next;
  // Rain is held during a drag. Carry its local coverage over the new ink
  // without doing a full-resolution copy or advancing the weather clock.
  if(present)present[index]=present[index]==old?next:encode(rgb(present[index])-rgb(old)+rgb(next));
  if(dirty&&width>0){
   int y=index/width,x=index-y*width;
   left=min(left,x);top=min(top,y);right=max(right,x+1);bottom=max(bottom,y+1);
  }
 }
 if(dirty){
  dirty[0]=left;dirty[1]=top;
  dirty[2]=max(0,right-left);dirty[3]=max(0,bottom-top);
 }
 return 1;
}
EXPORT("reprint") int reprint(u32 *target,int faces,u32 *present,int *dirty,int width){
 return renderInk(target,faces,present,dirty,width,0);
}
EXPORT("reprintRegion") int reprintRegion(u32 *target,int faces,u32 *present,int *dirty,int width,const InkBounds *region){
 return renderInk(target,faces,present,dirty,width,region);
}
