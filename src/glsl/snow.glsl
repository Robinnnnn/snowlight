#version 300 es
precision highp float;
in vec3 glow;
in vec4 shape;
in float brightness;
out vec4 color;
void main(){
    vec2 coord=gl_PointCoord*2.-1.;
    float r=length(coord);
    float soft=1.-smoothstep(.14,.96,r);
    float lens=(1.-smoothstep(.65,1.,r))*(.62+.38*smoothstep(.3,.78,r));
    float alpha=mix(soft,lens,smoothstep(.35,.9,shape.y));
    if(shape.z>4. && shape.y<.45){
        float c=cos(shape.x),s=sin(shape.x);
        vec2 p=mat2(c,-s,s,c)*coord;
        p.x/=shape.w;
        float arms=pow(abs(cos(3.*atan(p.y,p.x))),5.);
        float star=(.16+arms)*(1.-smoothstep(.18,1.,length(p)));
        alpha=mix(alpha,star,smoothstep(4.,10.,shape.z)*(1.-smoothstep(.2,.45,shape.y)));
    }
    color=vec4(glow*alpha*brightness,0.);
}
