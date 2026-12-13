#version 300 es
precision highp float;
uniform vec2 resolution, aim;
uniform float focus, time, strength;
uniform vec3 tint, light;
out vec3 glow;
out vec4 shape;
out float brightness;

uint hash(uint x){
    x ^= x>>16;
    x *= 0x7feb352du;
    x ^= x>>15;
    x *= 0x846ca68bu;
    return x^(x>>16);
}
float random(inout uint id){
    id+=0x9e3779b9u;
    return float(hash(id))*(1./4294967296.);
}
void main(){
    uint id=uint(gl_VertexID)*7u+892u;
    float z=.34+19.*pow(random(id),.56);
    float phase=6.283*random(id);
    float size=.0026+.009*pow(random(id),2.);
    float wind=.045+.12*sin(time*.4)+.11*cos(time*.27+phase);
    float speed=.26+size*57.+.24*random(id);
    float t=time*(.57+random(id)*.54)+phase;
    float x=(random(id)-.5)*3.4*z+.1*time+.15*sin(t)+.22*sin(time*.56)+wind;
    float y=(random(id)-.5)*1.4*z-speed*time+.06*cos(t*1.4);
    x=mod(x+1.7*z,3.4*z)-1.7*z;
    y=mod(y+.7*z,1.4*z)-.7*z;
    vec2 ray=vec2(x,y)/z;
    vec2 p=(ray-aim)*(1.+focus*.62);
    vec2 sun=vec2(.58*light.x,.42*light.y+.038);
    float radius=length(ray-sun);
    float lit=exp(-radius*3.2)*(1.-smoothstep(-.6,.42,light.z))*strength;
    float spin=t*2.;
    float flicker=pow(max(0.,cos(spin*2.5)),12.);
    float twinkle=(.31+.46*abs(sin(spin))+.97*flicker);
    float diameter=resolution.y*size*(1.+focus)/z;
    float coc=resolution.y*.0024*abs(1./z-.23);
    float spread=focus*focus*(.011+.12*pow(random(id),5.));
    float blur=coc+resolution.y*spread;
    float diameterPx=max(1.4,diameter+blur);
    vec3 ambient=mix(vec3(.91,1.,1.05),vec3(.35,.56,.88),smoothstep(1.,20.,z));
    glow=ambient+lit*tint*(1.5+flicker*2.);
    brightness=twinkle*min(1.,(diameter+.35)/diameterPx)*(1.35-.68*smoothstep(6.,20.,z));
    brightness*=1.-smoothstep(.54,.675,abs(ray.y));
    float bright=random(id);
    brightness*=mix(1.,.009+.065*bright*bright+.88*pow(bright,37.),focus);
    glow=mix(glow,glow*mix(vec3(.39,.74,1.2),tint*1.64,clamp(lit*2.7,0.,1.)),focus);
    shape=vec4(spin,blur/max(diameterPx,1.),diameterPx,.26+.74*abs(sin(t*1.3)));
    gl_PointSize=diameterPx;
    gl_Position=vec4(p*2.*resolution.y/resolution,0.,1.);
}
