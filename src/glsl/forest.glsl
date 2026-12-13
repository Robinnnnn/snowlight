#version 300 es
precision highp float;
in vec2 uv;
out vec4 color;
uniform sampler2D panorama;
uniform vec2 resolution;
uniform float focus, time, strength;
uniform vec3 tint, light;
uniform vec2 aim;
const float PI=3.14159265;

vec2 pano(vec2 pos){
    vec3 ray=normalize(vec3(pos,-1.));
    return vec2(.393 + atan(ray.x,-ray.z)*.5/PI, .48 - asin(ray.y)/PI);
}
float hash(vec2 p){
    return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));
}
vec3 landscape(vec2 p,float blur){
    vec2 coord=pano(p);
    vec3 c=textureLod(panorama,coord,blur).rgb;
    // A little extra filtering across mip texels when the lens comes close.
    if(blur>1.0){
        vec2 s=exp2(blur)*vec2(.35/4096.,.35/2048.);
        vec2 h=vec2(s.x,-s.y);
        c=.2*(c+textureLod(panorama,coord+s,blur).rgb+textureLod(panorama,coord-s,blur).rgb
               +textureLod(panorama,coord+h,blur).rgb+textureLod(panorama,coord-h,blur).rgb);
    }
    return c;
}
void main(){
    vec2 p=(uv-.5)*resolution/resolution.y;
    float zoom=1.+focus*.62;
    vec2 ray=p/zoom+aim;
    float blur=.48+focus*6.4;
    vec3 albedo=landscape(ray,blur);
    float luma=dot(albedo,vec3(.25,.6,.15));
    vec2 sun=vec2(.58*light.x,.42*light.y+.038);
    vec2 delta=ray-sun;
    float d=length(delta);
    float back=(1.-smoothstep(-.53,.43,light.z));
    float haze=exp(-d*4.);
    vec3 key=tint*strength*back;
    vec3 c=pow(albedo,vec3(3.))*vec3(.26,.45,.71)+vec3(.003,.008,.015);
    c+=vec3(.018,.033,.052)*exp(-abs(ray.y+.062)*10.);
    float gap=smoothstep(.49,.83,luma);
    // Occlude the disc and shafts using the canopy between each pixel and
    // the light source. The last term represents the lens veil.
    float shafts=0.;
    if(focus<.74 && back>.01) {
        float phase=.5;
        for(int i=0;i<14;i++){
            float t=(float(i)+phase)/14.;
            vec3 b=textureLod(panorama,pano(sun+delta*t),1.+blur*.56).rgb;
            shafts+=smoothstep(.5,.79,b.g)*(.5+.5*t);
        }
        shafts/=14.;
    }
    float radius=.013+focus*.055;
    float fall=exp(-d*d/(radius*radius));
    c+=key*(haze*(.13+gap*.77+shafts*.86)+fall*(1.6+gap*9.)+exp(-d*22.)*.84);
    c+=vec3(.18,.25,.36)*shafts*haze;
    vec3 near=mix(vec3(.0008,.002,.008),vec3(.005,.023,.059),clamp(uv.y+.27*uv.x,0.,1.));
    near*=.18+.8*luma;
    near+=key*(.028*exp(-d*8.)+.028*exp(-d*d*82.));
    c=mix(c,near,smoothstep(.02,.87,focus));
    color=vec4(c,1.);
}
