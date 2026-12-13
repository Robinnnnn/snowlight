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
    float cut,thickness;
    vec2 p=variant(uv*2.-1.,seed,cut,thickness);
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
    if(!timeMap){
        data.rg*=thickness;
        if(cut>-.16){
            float d=cut*2048.;
            data.b=max(data.b,(128.+sign(d)*sqrt(abs(d))*7.)/255.);
            data.rg=min(data.rg,vec2(.08,.12)+max(-d,0.)*vec2(.016,.025));
        }
    }
    color=data;
}
