#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 uv;
uniform sampler2D atlas;
uniform bool wedge, timeMap;
uniform float seed;
out vec4 color;
/*variation*/
void main(){
    float thickness;
    vec2 p=variant(uv*2.-1.,seed,thickness);
    vec2 st=p*.5+.5;
    if(wedge){
        // The simulation has twelve mirror sectors. Only send one to the
        // browser. Expand it once per catch, before optical ray tracing.
        p=abs(p);
        if(p.y>p.x*.5773502692) p=abs(mat2(.5,-.8660254,.8660254,.5)*p);
        st=p*vec2(1.,2.);
    }
    vec4 data=textureLod(atlas,st,0.);
    if(any(greaterThan(abs(st-.5),vec2(.5)))) data=timeMap?vec4(1.):vec4(0.,0.,1.,1.);
    if(!timeMap) data.rg*=thickness;
    color=data;
}
