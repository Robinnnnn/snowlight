#version 300 es
precision highp float;
uniform sampler2D shapes;
in vec3 glow;
in mat2 projection;
flat in vec2 model;
in vec2 size;
out vec4 color;
void main(){
    vec2 screen=(gl_PointCoord-.5)*vec2(1.,-1.);
    vec2 p=projection*screen;
    vec2 uv=vec2((p.x+.5+model.x)/8.,p.y+.5);
    float mip=clamp(log2(128./max(1.,size.x)),0.,4.);
    float mask=textureLod(shapes,uv,mip).r;
    if(max(abs(p.x),abs(p.y))>.5) mask=0.;
    float blur=smoothstep(.09,.6,size.y/max(.1,size.x));
    float disk=1.-smoothstep(.04,.5,length(screen));
    float alpha=mix(sqrt(mask)*.93+.12*disk,disk,blur);
    color=vec4(glow*alpha,0.);
}
