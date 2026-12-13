// Run on the background only. The foreground car, glass and weather ribbons
// are exposed exactly once after the moving street, using its original depth.
export const shutterShader = /* glsl */ `
  uniform sampler2D image;
  uniform highp sampler2D visibility;
  uniform vec4 shutter[2];
  uniform vec4 optics; // inverse projection scale.xy, asymmetric centre shift.xy
  uniform vec2 invRange;

  float inverseZ(ivec2 p){
    return invRange.x+(1.-texelFetch(visibility,p,0).r)*invRange.y;
  }

  float matchDepth(vec2 uv,vec2 size,float z){
    float other=inverseZ(ivec2(uv*size));
    return 1.-smoothstep(.083,.27,abs(other-z)/max(.012,max(z,other)));
  }

  // Stop each half of the streak independently at an intervening occluder.
  // A long shutter must also check between taps or it can jump over a pole.
  vec4 sampleStreet(vec2 uv,vec2 stepUV,vec2 size,float pitch,float z,inout float openPath){
    if(openPath<.01 || any(lessThan(uv,vec2(0.))) || any(greaterThanEqual(uv,vec2(1.))))return vec4(0.);
    float visiblePath=matchDepth(uv,size,z);
    if(pitch>1.8)visiblePath=min(visiblePath,matchDepth(uv-.5*stepUV,size,z));
    if(pitch>3.8) {
      visiblePath=min(visiblePath,matchDepth(uv-.25*stepUV,size,z));
      visiblePath=min(visiblePath,matchDepth(uv-.75*stepUV,size,z));
    }
    openPath*=visiblePath;
    if(openPath<.01)return vec4(0.);
    vec3 c=textureLod(image,uv,0.).rgb;
    if(pitch>1.8)c=.5*(c+textureLod(image,uv-.5*stepUV,0.).rgb);
    if(pitch>3.8)c=.5*c+.25*(textureLod(image,uv-.25*stepUV,0.).rgb+textureLod(image,uv-.75*stepUV,0.).rgb);
    return vec4(c,1.)*openPath;
  }

  void main(){
    gl_FragColor=vec4(0.);
    ivec2 size=textureSize(visibility,0);
    ivec2 p=ivec2(gl_FragCoord.xy)*2;
    // A half-rate cell touching a foreground edge is deliberately left sharp.
    float a=inverseZ(p), b=inverseZ(min(size-1,p+ivec2(1,0)));
    float c=inverseZ(min(size-1,p+ivec2(0,1))), d=inverseZ(min(size-1,p+ivec2(1)));
    float z=.25*(a+b+c+d);
    if(max(max(a,b),max(c,d))-min(min(a,b),min(c,d))>max(.0014,.18*z))return;
    vec2 resolution=vec2(size);
    vec2 uv=min(gl_FragCoord.xy*2.,resolution-.5)/resolution;
    vec2 ray=(uv*2.-1.+optics.zw)*optics.xy;
    vec3 displacement=shutter[0].xyz*z+cross(shutter[1].xyz,vec3(ray,-1.));
    vec2 drift=.25*(displacement.xy+ray*displacement.z)/optics.xy;
    float r=length(drift*resolution);
    if(r<=.63)return;
    // The bilinear upsampler reaches one pixel outside this 2x2 cell. Keep
    // that footprint clear of depth breaks as well, including aligned poles.
    ivec2 lo=max(ivec2(0),p-1),hi=min(size-1,p+2);
    float border=max(max(abs(inverseZ(lo)-z),abs(inverseZ(hi)-z)),
                     max(abs(inverseZ(ivec2(hi.x,lo.y))-z),abs(inverseZ(ivec2(lo.x,hi.y))-z)));
    if(border>max(.0014,.2*z))return;
    float limit=shutter[0].w;
    float excess=max(0.,r-.6*limit);
    float radius=min(r,.6*limit)+(.4*limit)*excess/(.4*limit+excess);
    float pairs=min(shutter[1].w,ceil(radius*.58));
    float pitch=radius/(pairs+.31);
    vec2 stepUV=drift*(pitch/r);
    vec4 sum=vec4(textureLod(image,uv,0.).rgb,1.);
    float ahead=1.,behind=1.;
    for(int i=1;i<=8;i++){
      if(float(i)>pairs)break;
      vec2 offset=stepUV*float(i);
      float bias=.14*float(i)/pairs;
      sum+=sampleStreet(uv+offset,stepUV,resolution,pitch,z,ahead)*(1.+bias);
      sum+=sampleStreet(uv-offset,-stepUV,resolution,pitch,z,behind)*(1.-bias);
    }
    float opacity=smoothstep(.63,1.85,r)*min(1.,(sum.w-1.)*.62);
    gl_FragColor=vec4(sum.rgb*(opacity/sum.w),opacity);
  }
`

// Reconstruct pre-multiplied radiance, including at an odd final row/column.
export const compositeShutter = /* glsl */ `
  uniform sampler2D field;
  void main(){
    vec2 uv=.5*gl_FragCoord.xy/vec2(textureSize(field,0));
    gl_FragColor=textureLod(field,uv,0.);
  }
`
