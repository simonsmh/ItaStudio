// Undercoat shared by the main ray and floor mirror. Match the two
// interference colours, metres, twill and noise field in paintShader.ts.
static inline float pigmentHash(u32 x,u32 y,u32 z){
 u32 h=x*0x1f123bb5u+y*0x54dd5251u+z*0x73aa312du;
 h^=h>>15;h*=0x85ebca6bu;h^=h>>13;
 return (h&0xffffffu)*(1.f/16777216.f);
}
static vec4 pigmentField(vec3 p){
 int i=(int)floorf(p.x),j=(int)floorf(p.y),k=(int)floorf(p.z);
 vec3 t=p-V3(i,j,k),w=t*t*(3.f-2.f*t);
 vec4 a=V4(pigmentHash(i,j,k),pigmentHash(i,j+1,k),pigmentHash(i,j,k+1),pigmentHash(i,j+1,k+1));
 ++i;
 vec4 b=V4(pigmentHash(i,j,k),pigmentHash(i,j+1,k),pigmentHash(i,j,k+1),pigmentHash(i,j+1,k+1));
 vec4 x=a+(b-a)*w.x;
 vec2 y=x.xz+(x.yw-x.xz)*w.y;
 vec2 dx=(b-a).xz+((b-a).yw-(b-a).xz)*w.y;
 vec3 slope=V3(dx.x+(dx.y-dx.x)*w.z,(x.y-x.x)*(1.f-w.z)+(x.w-x.z)*w.z,y.y-y.x);
 slope*=6.f*t*(1.f-t);
 return V4(slope.x,slope.y,slope.z,y.x+(y.y-y.x)*w.z);
}
static float pigmentTwill(vec2 uv,vec2 r,float footprint){
 vec2 cord=uv*164.f,thread=V2(fract(cord.x),fract(cord.y));
 float steps=1.f-smooth(.12f,.68f,footprint);
 float phase=cord.x+cord.y+steps*(1.f-thread.x-thread.y);
 float crest=4.f*absf(fract(phase*.25f+.125f)-.5f)-1.f;
 float warp=min(1.f,max(-1.f,crest/(.065f+.74f*footprint)));
 float across=thread.x+(thread.y-thread.x)*(.5f+.5f*warp);
 float ridge=(.33f-power2(2.f*across-1.f))*.67f;
 if(f[1049]>.5f&&footprint<.15f){
  float fibre=2.f*absf(fract(across*6.f)-.5f)-.5f;
  ridge+=fibre*.23f*(1.f-smooth(.028f,.15f,footprint));
 }
 return warp*(.38f+.26f*(r.x*r.x-r.y*r.y))+ridge*steps;
}

// The mirror shares no probe with the primary rays while it is being
// rendered. Use only direct ambient lighting for that pass.
static inline vec3 paintBounce(vec3 p,vec3 r){
 if(mode)return GRAY(.17f+r.y*.14f);
 float span=studio?9.2f:nature?15.f:8.4f;
 vec3 aim=norm(r*span+p-V3(0.f,f[28]*.77f,0.f));
 vec3 light=lookup(aim,.34f);
 return light/(1.f+light);
}

// Evaluate before paint() to keep the cached affine response to changing
// vinyl exact, including on a native-UV wrap. The clear layer changes only
// the light direction; faceUV() always receives the geometric normal.
static vec3 finishPigment(vec3 base,vec3 p,vec3 n,vec3 view,vec3 *slope){
 int kind=(int)f[1046];
 float metal=f[1047],gloss=f[1048];
 float nv=sat(dot(n,view));
 vec3 r=n*(2.f*nv)-view;
 float incidence=sqrtf(max(0.f,1.f-nv*nv));
 // RMS footprint of one screen pixel, including the foreshortened axis.
 // tanY/H is invariant under split still-image projections.
 float pixel=(2.f*tanY/H)*dot(p-eye,forward)*sqrtf(.5f+.5f/max(.001f,nv*nv));
 if(kind==5){
  float coarse=1.f-smooth(.25f,1.12f,pixel*78.f);
  if(coarse<=0.f)return base;
  p=panelLocal(p,1.f);
  vec3 wave=pigmentField(p*78.f).xyz*(.72f*coarse);
  float fine=1.f-smooth(.24f,.98f,pixel*232.f);
  if(f[1049]>.5f&&fine>0.f)wave+=pigmentField(p*232.f).xyz*fine;
  wave=panelWorldDirection(wave);
  *slope=(wave-n*dot(n,wave))*(.008f+.016f*gloss);
  return base*(1.f+.032f*dot(wave,r));
 }
 vec3 light=paintBounce(p,r);
 if(kind==4){
  float footprint=pixel*164.f;
  float fade=1.f-smooth(.41f,1.19f,footprint);
  float pattern=0.f;
  if(fade>0.f){
   n=panelLocal(n,0.f);p=panelLocal(p,1.f);r=panelLocal(r,0.f);
   vec3 w=n*n;
   w*=w;w*=w;w/=w.x+w.y+w.z;
   if(w.x>.01f)pattern+=w.x*pigmentTwill(p.zy,r.zy,footprint);
   if(w.y>.01f)pattern+=w.y*pigmentTwill(p.xz,r.xz,footprint);
   if(w.z>.01f)pattern+=w.z*pigmentTwill(p.xy,r.xy,footprint);
  }
  float peak=max(max(base.x,base.y),base.z);
  vec3 graphite=V3(.022f,.026f,.033f)+base*(.085f/(.28f+peak));
  return (graphite*(.85f+.28f*nv)+light*(.052f+.046f*metal))*(1.f+pattern*fade);
 }
 if(kind==3){
  float shift=smooth(.038f,.63f,incidence),edgeTint=smooth(.49f,.99f,incidence);
  vec3 flakes=mixv(xyz(f+1050),xyz(f+1053),edgeTint);
  base=mixv(base,flakes,shift*(.83f+.16f*metal));
  return base*(.83f+(.39f+.27f*gloss)*light);
 }
 if(kind==2){
  vec3 tint=mixv(V3(1.f,.62f,.77f),V3(.34f,.72f,1.f),smooth(.24f,.95f,incidence));
  float peak=max(max(base.x,base.y),base.z);
  float shell=.29f+.17f*incidence;
  base=mixv(base,tint*(.27f+.72f*peak),shell);
  return base+tint*light*(.16f+.17f*metal+.13f*gloss);
 }
 float load=.62f+.61f*metal;
 base*=1.f+load*(nv*nv*.32f-.38f+.43f*light);
 base+=(.016f+light*(.13f+.085f*gloss))*load;
 float visible=1.f-smooth(.23f,1.06f,pixel*248.f);
 if(visible>0.f){
  p=panelLocal(p,1.f);r=panelLocal(r,0.f);
  vec4 grain=pigmentField(p*248.f);
  float fine=1.f-smooth(.16f,1.25f,pixel*1104.f);
  if(f[1049]>.5f&&fine>0.f){
   vec4 micro=pigmentField((2.f*p+2.f*p.yzx-p.zxy)*368.f);
   micro.xyz=(2.f*micro.xyz+2.f*micro.zxy-micro.yzx)/3.f;
   grain+=(micro-grain)*(fine*.84f);
  }
  float glint=smooth(.67f,.95f,grain.w+.16f*dot(grain,r));
  base*=1.f+visible*(.27f*grain.w-.135f);
  base+=(.044f+light*.35f)*(glint*visible*load);
 }
 return base;
}
