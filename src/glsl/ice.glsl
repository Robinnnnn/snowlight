#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 uv;
out vec4 color;
uniform sampler2D solid, history, panorama, age;
uniform float growth, haze;
uniform mat3 basis,lastBasis; // crystal -> view
uniform vec3 light;
uniform vec2 offset, jitter;
uniform float field, weight, power;
uniform bool spectral,remap;
uniform int diagnostic;
uniform vec3 tint;
const float PI = 3.14159265;
const float size = 4096.;

vec4 readIce(vec2 p){
    vec4 data=textureLod(solid,p/size+.5,0.);
    float d=(data.b*255.-128.)/7.;
    vec4 shape=vec4(data.r*51., data.g*25.5, d*abs(d), (1.-data.a)*7.96875);
    if(growth<1.){
        // Reveal the ice in the order cells froze in the simulation. Only
        // the moving bevel and thickness of the young ice are stylized.
        float frozen=textureLod(age,p/size+.5,0.).r;
        float front=(growth*1.035-frozen)*410.;
        float thickness=max(0.,front)+smoothstep(.96,1.,growth)*42.;
        shape.z=max(shape.z,min(-front,3.));
        vec2 cut=min(shape.xy,vec2(2.,1.5)+thickness*vec2(1.,.84));
        float young=1.-smoothstep(.09,.25,growth);
        shape.xy=mix(cut,shape.xy*(.52+.48*smoothstep(.0,.18,growth)),young);
        shape.w*=smoothstep(2.,16.,thickness);
    }
    return shape;
}

// Positive distances mean air, including the small lenses within the ice.
// The texture stores an approximate distance in the basal plane. Integrate
// in local coordinates, so a grazing ray can skip empty space between arms.
float outside(vec3 p, vec4 data){
    float face=max(p.z-data.x, -p.z-data.y);
    return max(face,data.z);
}
float surface(vec3 p){
    vec4 data=readIce(p.xy);
    return max(outside(p,data), data.w>0.1 ? data.w-abs(p.z) : -100.);
}

bool enterIce(inout vec3 p, vec3 dir){
    vec3 inv=1./(dir+vec3(1e-8));
    vec3 halfBox=vec3(2010.,2010.,54.);
    vec3 mid=-inv*p, extent=halfBox*abs(inv);
    vec3 lo=mid-extent, hi=mid+extent;
    float start=max(max(lo.x,lo.y),lo.z);
    float end=min(min(hi.x,hi.y),hi.z);
    if(start>=end) return false;
    p+=dir*start;
    float xy=max(.001,length(dir.xy));
    float speed=abs(dir.z)+1.3*xy;
    float prev=0.;
    for(int i=0;i<88;i++){
        vec4 data=readIce(p.xy);
        float d=outside(p,data);
        if(d<.025){
            if(d>=-.05) return true;
            for(int j=0;j<6;j++){
                prev*=.5;
                p+=dir*(outside(p,readIce(p.xy))<0. ? -prev:prev);
            }
            return true;
        }
        // The face heights only extend two texels past the silhouette.
        float stepLen=data.z>1. ? data.z*.86/xy : d/speed;
        prev=max(.32,stepLen);
        start+=prev;
        if(start>end) break;
        p+=dir*prev;
    }
    return false;
}

vec3 normalAt(vec3 p,float r){
    vec3 dx=vec3(r,0,0), dy=dx.yxz, dz=dx.yzx;
    vec3 n=vec3(surface(p+dx)-surface(p-dx),
                surface(p+dy)-surface(p-dy),
                surface(p+dz)-surface(p-dz));
    return normalize(n+vec3(0.,0.,1e-6));
}

bool nextFace(inout vec3 p, vec3 dir, float side){
    // side = -1 for ice and +1 inside a trapped bubble.
    vec3 origin=p;
    float t=.62;
    float denom=abs(dir.z)+1.25*length(dir.xy);
    float lo=0.;
    for(int i=0;i<31;i++){
        p=origin+dir*t;
        vec4 data=readIce(p.xy);
        float d=outside(p,data);
        if(data.w>.08) d=max(d,data.w-abs(p.z));
        d*=side;
        if(d<0.){
            float hi=t;
            for(int j=0;j<4;j++){
                float h=(lo+hi)*.5;
                if(surface(origin+dir*h)*side>0.) lo=h;
                else hi=h;
            }
            p=origin+dir*((lo+hi)*.5);
            return true;
        }
        lo=t;
        t+=max(.56,d/denom);
    }
    return false;
}

// Unpolarized dielectric reflection. The transmitted cosine is zero on
// total internal reflection at the ice/air boundary.
float fresnel(float c, float n, float ct){
    vec2 a=vec2(n*c,c), b=vec2(ct,n*ct);
    vec2 r=(a-b)/max(a+b,vec2(.0001));
    return .5*dot(r,r);
}
float lobe(float c,float falloff){ return exp2((min(c,1.)-1.)*falloff); }
vec3 world(vec3 d,vec3 location){
    // A dark forest in transmission, high-contrast sky between trees,
    // a warm moving key, and a cool band of snow below the crystal.
    vec2 st=vec2(.38+atan(d.x,-d.z)/(2.*PI), .5-asin(clamp(d.y,-1.,1.))/PI);
    vec3 env=textureLod(panorama,st,4.).rgb;
    float sky=smoothstep(-.08,.68,d.y);
    float snow=smoothstep(.1,.75,-d.y);
    vec3 c=pow(env,vec3(3.5))*vec3(.42,.78,1.14)*(.08+sky*7.7+snow*1.75);
    c+=vec3(.4,.72,1.)*lobe(dot(d,normalize(vec3(.68,.68,.21))),19.)*4.;
    c+=vec3(.54,.76,1.)*lobe(dot(d,normalize(vec3(-.26,-.9,.14))),54.)*3.9;
    // Finite aperture of the warm light. Different parts of the
    // specimen see the light from slightly different directions.
    vec3 beam=light-location*.19;
    float nl=dot(d,normalize(beam));
    float exposure=1.-.996*smoothstep(.64,.97,-light.z);
    float key=lobe(nl,22.)*.92+lobe(nl,100.)*22.+lobe(nl,630.)*240.;
    // Soft grazing band of the illuminator. A flat facet sees past
    // the band, while a prismatic ridge redirects its light to the lens.
    vec3 axis=normalize(vec3(light.xy,.0001));
    vec3 rim=normalize(axis*.40+vec3(0.,0.,-.92)-location*.115);
    float slit=lobe(dot(d,rim),175.)*smoothstep(.2,.9,length(light.xy));
    float beamShape=smoothstep(-.53,.89,dot(location,axis));
    float aperture=(.17+beamShape*2.1);
    c+=power*tint*(key*exposure*aperture/dot(beam,beam)+slit*3.1*aperture);
    c*=.89+.14*cos(3.1*location.y+2.53*location.x);
    vec3 arc = normalize(vec3(.63,.54,.56)-location*.35);
    float sheet=abs(dot(d,normalize(vec3(.91,-.22,-.35))));
    c+=vec3(.48,.85,1.) * (lobe(dot(d,arc),12.)*11.+lobe(dot(d,arc),67.)*110.);
    c+=vec3(.50,.84,1.)*exp2(-sheet*sheet*90.)*smoothstep(.11,.73,d.z)*19.;
    c+=vec3(.50,.87,1.)*lobe(dot(d,normalize(vec3(-.86,-.29,-.26))),22.)*4.5;
    return c;
}

// Henyey-Greenstein phase for forward-biased scatter at small defects.
// The amount of frost and phase asymmetry are artistic parameters. The
// extinction here represents unresolved impurities, not pure ice absorption.
float phase(float cosine){
    const float g=.53;
    float d=1.+g*g-2.*g*clamp(cosine,-1.,1.);
    return (1.-g*g)/(4.*PI*d*sqrt(d));
}

// Estimate optical thickness on the way to the key. Sample in local
// space at progressively larger intervals to include neighboring ridges.
float visibility(vec3 point,vec3 axis,float sigma){
    float span=0., distance=0.;
    float stepSize=3.;
    for(int i=0; i<6; ++i){
        float d=surface(point+axis*(distance+.5*stepSize));
        span+=stepSize*(1.-smoothstep(-2.,2.,d));
        distance+=stepSize;
        stepSize*=1.7;
    }
    return exp(-sigma*span);
}

vec3 trace(vec3 p, vec3 rd, float index){
    vec3 location=basis*p/2048.;
    vec3 n=normalAt(p,1.45);
    if(dot(n,rd)>0.) n=-n;
    vec3 inner=refract(rd,n,1./index);
    float F=fresnel(-dot(rd,n),1./index,-dot(inner,n));
    vec3 radiance=world(basis*reflect(rd,n),location)*F;
    if(diagnostic==1) return radiance;
    if(diagnostic==2 || diagnostic==4) radiance=vec3(0.);
    if(diagnostic==3) return .8*(.5+.5*(basis*n));
    float throughput=1.-F;
    float rough=1.-abs(n.z);
    vec3 incoming=normalize(transpose(basis)*(light-location*.19));
    float sigma=haze*(.00085+.0031*rough);
    float sun=power*visibility(p,incoming,sigma)*1.6;
    vec3 diffuse=vec3(.16,.3,.51);
    vec3 scattering=haze*(.003+.052*rough)*(diffuse+tint*sun*max(0.,dot(n,incoming)));

    float side=-1.;

    for(int i=0; i<5; i++){
        vec3 last=p;
        if(!nextFace(p,inner,side)) break;
        if(side<0.) {
            float transmit=exp(-sigma*length(last-p));
            vec3 source=diffuse+tint*sun*phase(dot(inner,incoming))*3.2;
            scattering+=throughput*(1.-transmit)*source;
            throughput*=transmit;
        }
        float lens=readIce(p.xy).w;
        bool bubble=lens>.08 && abs(lens-abs(p.z))<.8;
        vec3 normal=normalAt(p,bubble?.88:1.36);
        if(dot(inner,normal)>0.) normal=-normal;
        float eta=side<0. ? index : 1./index;
        vec3 outDir=refract(inner,normal,eta);
        if(dot(outDir,outDir)>.1){
            if(bubble){
                inner=outDir;
                side=-side;
                continue;
            }
            float f=fresnel(-dot(inner,normal),eta,-dot(outDir,normal));
            radiance+=world(basis*outDir,location)*throughput*(1.-f);
            throughput*=f;
            if(throughput<.045) break;
        }
        inner=reflect(inner,normal);
    }
    // A weak sky contribution stands in for paths beyond the bounce cap.
    radiance+=throughput*vec3(.073,.16,.28);
    if(diagnostic==4) return scattering*6.;
    if(diagnostic==2) return radiance;
    return radiance+scattering;
}
void main(){
    vec2 pos=(uv-.5+jitter)*field+offset;
    mat3 inv=transpose(basis);
    vec3 p=inv*vec3(pos,0.);
    vec3 rd=inv*vec3(0.,0.,-1.);
    vec4 sampleColor=vec4(0.);
    vec3 plane=p-rd*(p.z/(abs(rd.z)<.01?.01:rd.z));
    bool hit=enterIce(p,rd);
    if(hit){
        vec3 lightPath=trace(p,rd,1.311);
        if(spectral){
            lightPath.r=trace(p,rd,1.308).r;
            lightPath.b=trace(p,rd,1.3157).b;
        }
        sampleColor=vec4(min(lightPath,vec3(12.)),1.);
    }
    vec2 prior=uv;
    float blend=weight;
    if(remap){
        vec3 surfacePoint=hit ? p : plane;
        vec2 flow=((lastBasis-basis)*surfacePoint).xy/field;
        prior+=flow;
        blend=mix(1.,weight,smoothstep(.065,.27,abs(rd.z)));
        if(max(abs(prior.x-.5),abs(prior.y-.5))>=.5) blend=1.;
    }
    color=mix(textureLod(history,prior,0.),sampleColor,blend);
}
