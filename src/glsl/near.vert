#version 300 es
precision highp float;
layout(location=0) in vec4 particle;
uniform vec2 resolution,aim;
uniform float time,focus,strength;
uniform vec3 tint,light;
out vec3 glow;
out vec4 shape;
out float brightness;
void main(){
    float t=time*1.17+particle.w;
    vec2 p=(particle.xy-aim)*(1.+focus*.62);
    vec2 sun=vec2(.58*light.x,.42*light.y+.038);
    float lit=exp(-length(particle.xy-sun)*2.5)*strength*(1.-smoothstep(-.6,.42,light.z));
    float radius=resolution.y*particle.z;
    float blur=resolution.y*(.001+focus*focus*.14);
    gl_PointSize=max(1.,radius+blur);
    float flash=pow(max(0.,cos(t*2.1)),9.);
    brightness=(.81+flash*1.85)*radius/(radius+blur);
    brightness*=1.-smoothstep(.06,.42,focus);
    glow=vec3(.85,.94,1.)+lit*tint*2.;
    shape=vec4(t,blur/(radius+blur),radius+blur,.32+.68*abs(cos(t)));
    gl_Position=vec4(p*2.*resolution.y/resolution,0.,1.);
}
