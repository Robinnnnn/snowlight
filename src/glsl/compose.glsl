#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 color;
uniform vec2 resolution;
uniform sampler2D ice;
uniform float side;
uniform vec2 center;

float noise(vec2 p){
    return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
}
vec3 finish(vec3 x){
    return pow(1.-exp(-x*1.32),vec3(.48));
}
void main(){
    vec2 p=(uv-.5)*resolution;
    vec2 q=(p-center)/side+.5;
    vec4 crystal=texture(ice,q);
    if(max(abs(q.x-.5),abs(q.y-.5))>.5) crystal=vec4(0.);
    float falloff=length(p/resolution.y);
    vec3 sky=vec3(.002,.006,.014)+vec3(.009,.031,.066)*smoothstep(.05,1.25,uv.y+.48*uv.x);
    vec3 c=sky*(1.-crystal.a)+crystal.rgb;
    c*=1.-.53*smoothstep(.19,1.,falloff);
    color=vec4(finish(c)+(noise(gl_FragCoord.xy)-.5)/255.,1.);
}
