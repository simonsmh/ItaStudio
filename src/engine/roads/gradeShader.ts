// Five uniforms with the identical packed coefficients as cpu/grading.h.
// Frame origin uses integer output pixels, never the jittered lens origin.
export const gradeShader = /* glsl */ `
uniform vec4 gradeBlock[5];
uniform vec4 gradeFrame;
const vec3 filmLuma = vec3(.2126,.7152,.0722);

vec3 negativeResponse(vec3 color) {
  vec4 stock=gradeBlock[0];
  float exposure=1.;
  #ifdef TONE_MAPPING
    exposure=max(toneMappingExposure,.0001);
  #endif
  color=clamp(color,0.,65504./exposure)*stock.rgb;
  float peak=max(color.r,max(color.g,color.b))*exposure;
  // Continuous first derivative at the knee. Scaling by peak keeps hue
  // stable even for a single bright channel, e.g. an LED tail light.
  if(peak>.42 && stock.a>0.) {
    float x=peak-.42;
    color*=(.42+x/(1.+stock.a*x))/peak;
  }
  return color;
}

vec3 printEmulsion(vec3 c) {
  vec4 curve=gradeBlock[1], shade=gradeBlock[2], light=gradeBlock[3];
  float y=clamp(dot(c,filmLuma)+(c.r-c.g)*light.a,0.,1.);
  float q=1.-y, bell=4.*y*q;
  float v=y+curve.x*q*q*q+bell*(curve.z+curve.y*(2.*y-1.));
  vec3 split=mix(shade.rgb,light.rgb,smoothstep(.2,.8,y));
  vec3 delta=(c-y)*curve.w+split*bell;
  // Compress only the excursions toward the display boundary. One scale
  // for all three channels avoids clipping the reds and blues on the vinyl.
  float hi=max(delta.r,max(delta.g,delta.b))/max(1.-v,.00001);
  float lo=-min(delta.r,min(delta.g,delta.b))/max(v,.00001);
  float edge=max(hi,lo);
  if(edge>.9) delta*=(1.-.01/(edge-.8))/edge;
  return mix(c,v+delta,shade.a);
}

float filmGrain(ivec2 xy) {
  uint n=uint(xy.x)*0x1f123bb5u+uint(xy.y)*0x54dd5251u+0x9747b28cu;
  n^=n>>15u;
  n*=0x85ebca6bu;
  n^=n>>13u;
  return (float(n&65535u)+float(n>>16u)-65535.)*(1./65535.);
}

vec3 positiveResponse(vec3 color) {
  vec3 c=clamp(color,0.,1.);
  if(gradeBlock[2].a>0.) c=printEmulsion(c);
  vec2 pixel=gradeFrame.xy+vec2(gl_FragCoord.x,-gl_FragCoord.y);
  if(gradeBlock[4].x>0.) {
    vec2 rel=pixel*gradeFrame.zw-.5;
    c*=1.-gradeBlock[4].x*smoothstep(.035,.5,dot(rel,rel));
  }
  if(gradeBlock[4].y>0.) {
    float y=dot(c,filmLuma);
    c+=gradeBlock[4].y*filmGrain(ivec2(floor(pixel)))*(4.*y*(1.-y));
  }
  return clamp(c,0.,1.);
}`
