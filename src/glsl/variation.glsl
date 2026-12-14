// A seed travels with the falling flake. Use the same inverse mapping for
// its small silhouette, solid ice and freezing times. No frame noise.
float randArm(uint x){
    x^=x>>16;
    x*=0x7feb352du;
    x^=x>>15;
    x*=0x846ca68bu;
    return float(x^(x>>16))*(1./4294967296.);
}
vec2 variant(vec2 p,float seed,out float thickness){
    thickness=1.;
    if(seed==0. || dot(p,p)<.0025) return p;
    const float sector=1.0471975512;
    float k=floor(atan(p.y,p.x)/sector+.5);
    vec2 axis=vec2(cos(k*sector),sin(k*sector));
    mat2 arm=mat2(axis,vec2(-axis.y,axis.x));
    vec2 q=p*arm;
    uint id=uint(seed)*53u+uint(mod(k+6.,6.))*7u;
    // Some crystals are almost perfect. A few have grown in a more
    // uneven environment. Taper the perturbation across sector boundaries.
    float weather=randArm(uint(seed));
    float taper=1.-smoothstep(.28,.57,abs(q.y)/q.x);
    float strength=(.11+.89*weather)*smoothstep(.08,.48,q.x)*taper;
    float lengthScale=.136*randArm(id)-.033;
    float side=mix(randArm(id+1u),randArm(id+2u),smoothstep(-.035,.035,q.y));
    thickness+=strength*(.28*randArm(id+3u)-.14);
    vec2 shift=vec2(q.x*lengthScale,q.y*(.29*side-.14));
    // A slight drift builds up towards the tip while the centre stays fixed.
    shift.y+=q.x*q.x*(.032*randArm(id+4u)-.016);
    // Occasionally one arm grew more slowly. Compress its middle, then
    // translate the terminal facets together so their rings stay intact.
    float lag=1.-smoothstep(0.,.106,randArm(id+5u)/max(weather,.001));
    float shortening=lag*(.028+.026*randArm(id+6u));
    shift*=strength;
    shift.x+=shortening*taper*smoothstep(.30,.68,q.x);
    return arm*(q+shift);
}
