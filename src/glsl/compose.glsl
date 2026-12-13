#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 color;
uniform vec2 resolution;
uniform sampler2D ice, scene;
uniform float side, focus, opacity;
uniform vec2 center;
float noise(vec2 p){
    return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
}
vec3 finish(vec3 x){
    x=max(x,vec3(0.));
    return pow(1.-exp(-x*1.34),vec3(.48));
}
void main(){
    vec2 p=(uv-.5)*resolution;
    vec2 q=(p-center)/side+.5;
    vec4 crystal=texture(ice,q);
    if(max(abs(q.x-.5),abs(q.y-.5))>.5) crystal=vec4(0.);
    vec3 sky=texture(scene,uv).rgb;
    vec3 c=sky*(1.-crystal.a*opacity)+crystal.rgb*opacity;
    float falloff=length((uv-.5)*vec2(1.,.88));
    c*=1.-.68*smoothstep(.23,.77,falloff);
    color=vec4(finish(c)+(noise(gl_FragCoord.xy)-.5)*.012,1.);
}
