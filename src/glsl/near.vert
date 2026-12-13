#version 300 es
precision highp float;
layout(location=0) in vec4 particle;
layout(location=1) in vec2 identity;
uniform vec2 resolution,aim;
uniform float time,focus,strength;
uniform vec3 tint,light;
out vec3 glow;
out mat2 projection;
flat out vec2 model;
out vec2 size;
void main(){
    float a=particle.w;
    float t=time*1.17+a;
    vec2 p=(particle.xy-aim)*(1.+focus*.62);
    vec2 sun=vec2(.58*light.x,.42*light.y+.038);
    float lit=exp(-length(particle.xy-sun)*2.5)*strength*(1.-smoothstep(-.6,.42,light.z));
    float diameter=resolution.y*particle.z;
    float blur=resolution.y*(.00045+focus*focus*.14);
    gl_PointSize=max(1.,diameter+blur);
    float flash=pow(max(0.,cos(t*2.1)),9.);
    float brightness=(.55+flash*1.8)*diameter/(diameter+blur);
    brightness*=1.-smoothstep(.06,.42,focus);
    glow=(vec3(.85,.94,1.)+lit*tint*2.)*brightness;
    model=identity;
    size=vec2(diameter,blur);
    float x=.75*sin(a+time*1.4)+.14*cos(mod(identity.y,256.));
    float y=.72*cos(a+time*1.73)+.23*sin(mod(identity.y,256.));
    float z=a+.65*sin(time*.76+a);
    projection=inverse(mat2(cos(y),0.,sin(x)*sin(y),cos(x))*mat2(cos(z),sin(z),-sin(z),cos(z)));
    gl_Position=vec4(p*2.*resolution.y/resolution,0.,1.);
}
