#version 300 es
precision highp float;
precision highp int;
uniform sampler2D shapes,forms;
/*variation*/
in vec3 glow;
in mat2 projection;
flat in vec2 model;
in vec2 size;
out vec4 color;
void main(){
    vec2 screen=(gl_PointCoord-.5)*vec2(1.,-1.);
    float cut,thickness;
    vec2 p=.5*variant(2.*projection*screen,model.y,cut,thickness);
    vec2 uv=vec2((p.x+.5+model.x)/8.,p.y+.5);
    float mip=clamp(log2(128./max(1.,size.x)),0.,4.);
    float mask=textureLod(shapes,uv,mip).r;
    if(model.x>=5.){
        float n=model.x-5.;
        vec2 st=(p+.5+vec2(mod(n,8.),floor(n/8.)))/vec2(8.,6.);
        mask=textureLod(forms,st,mip).r;
    }
    if(max(abs(p.x),abs(p.y))>.5 || cut>0.) mask=0.;
    float blur=smoothstep(.09,.6,size.y/max(.1,size.x));
    float disk=1.-smoothstep(.04,.5,length(screen));
    float alpha=mix(sqrt(mask)*.93+.12*disk,disk,blur);
    color=vec4(glow*alpha,0.);
}
