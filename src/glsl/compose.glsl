#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 color;
uniform vec2 resolution;
uniform sampler2D ice, scene;
uniform float side, focus, opacity;
uniform vec2 center;
uniform vec3 plane;
uniform bool isolate;
float noise(vec2 p){
    return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
}
vec3 finish(vec3 x){
    x=max(x,vec3(0.));
    return pow(1.-exp(-x*1.48),vec3(.48));
}
vec4 aperture(vec2 p, float lod) {
    vec2 dx=vec2(.28,0.)*exp2(lod)/vec2(textureSize(ice,0));
    vec2 dy=dx.yx;
    return (textureLod(ice,p+dx,lod)+textureLod(ice,p-dx,lod)
          + textureLod(ice,p+dy,lod)+textureLod(ice,p-dy,lod))*.25;
}
void main(){
    vec2 p=(uv-.5)*resolution;
    vec2 q=(p-center)/side+.5;
    float texels=float(textureSize(ice,0).x);
    float footprint=texels/side;
    vec3 c=texture(scene,uv).rgb;
    if(isolate) c=mix(c,vec3(.001,.002,.004),focus);
    if(opacity>0. && max(abs(q.x-.5),abs(q.y-.5))<.5){
        // Tilted focal plane. As the camera approaches, the depth of field
        // gets shallow and the ice either side of the focus begins to soften.
        float depth=abs(dot(plane.xy,q-.5))/max(.32,abs(plane.z));
        float coc=depth*focus*texels*.006;
        float lod=log2(max(1.,sqrt(footprint*footprint+coc*coc)));
        vec4 crystal=textureLod(ice,q,lod);
        c=c*(1.-crystal.a*opacity)+crystal.rgb*opacity;
        // Small, energy-limited halation around the hottest reflections.
        float base=max(0.,log2(footprint));
        vec3 local=aperture(q,base+2.).rgb;
        vec3 halo=aperture(q,base+4.4).rgb;
        vec3 bloom=max(local-.19,0.)*.12+max(halo-.11,0.)*.081;
        if(!isolate) c+=bloom*opacity;
    }
    float falloff=length((uv-.5)*vec2(1.,.88));
    c*=1.-.68*smoothstep(.23,.77,falloff);
    color=vec4(finish(c)+(noise(gl_FragCoord.xy)-.5)*.012,1.);
}
