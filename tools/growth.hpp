#pragma once

// The footprint and freezing times follow Clifford A. Reiter's hexagonal
// diffusion model (2005), https://doi.org/10.1016/j.chaos.2004.06.071.
// Initial humidity varies slightly across the crystal. Periods of stronger
// deposition out of the plane alternate with periods of dendritic growth.
// The relief and pockets are reconstructed, inspired by Nelson and Swanson,
// appendix B11, https://doi.org/10.5194/acp-19-15285-2019.
namespace vapor {
constexpr int radius = 240, halo = 30;
constexpr int stride = 2*(radius+halo)+1, count = stride*stride;
constexpr float spacing = 1920.f/radius;
constexpr int center = count/2;

// q and r are axial coordinates, with basis vectors 60 degrees apart.
int index(int q,int r) { return q + stride*r + center; }

float deposition(int history,float t) {
    if (history==2) {
        if (t<.13f || (t>.29f && t<.35f) || (t>.57f && t<.635f) || t>.95f)
            return .007f;
    } else {
        if (t<.2f || (t>.63f && t<.7f) || (t>.755f && t<.81f) || t>.925f)
            return .011f;
    }
    return .00017f;
}

struct Grid {
    vector<int> time = vector<int>(count,0);
    int step=1;
    int born(int q,int r) const { return time[index(q,r)]; }

    void freeze(int history) {
        constexpr float humidity=.416f;
        vector<float> mass(count,humidity), mobile(count,humidity);
        for (int r=-radius; r<=radius; ++r) for (int q=-radius; q<=radius; ++q) {
            float d=max({abs(q),abs(r),abs(q+r)})/float(radius);
            float change=.7f*sinf(.035f*q+.009f*r) + .3f*cosf(.057f*r-.031f*q)
                        + .3f*sinf(.17f*q+.101f*r);
            mass[index(q,r)]+=.003f*ramp(.24f,.85f,d)*change;
        }
        time[center]=1;
        mass[center]=1;

        // Keep a halo of free vapor outside the active front. The +q tip
        // acts as the clock for both cloud histories.
        constexpr int limit=radius+halo-1;
        int tip=0;
        while (tip<radius) {
            ++step;
            float feed=deposition(history,float(tip)/radius);
            for (int r=-limit; r<=limit; ++r) {
                int lo=index(-limit-min(0,r),r), hi=index(limit-max(0,r),r);
                for (int i=lo; i<=hi; ++i) {
                    // Ice and its immediate neighbors retain their mass.
                    int fixed=time[i]|time[i+1]|time[i-1]|time[i+stride]|time[i-stride]
                             |time[i+stride-1]|time[i-stride+1];
                    mobile[i]=fixed ? 0.f : mass[i];
                }
            }
            for (int r=-limit; r<=limit; ++r) {
                int lo=index(-limit-min(0,r),r), hi=index(limit-max(0,r),r);
                for (int i=lo; i<=hi; ++i) {
                    // Half the mobile vapor stays put. The rest is shared
                    // equally among six neighbors. Freeze at unit mass.
                    float adjacent=mobile[i+1]+mobile[i+stride]+mobile[i+stride-1]
                                  +mobile[i-1]+mobile[i-stride]+mobile[i-stride+1];
                    mass[i]+=(adjacent-6*mobile[i])/12+(mobile[i]==0 ? feed : 0.f);
                    if (!time[i] && mass[i]>=1) time[i]=step;
                }
            }
            while (tip<radius && born(tip+1,0)) ++tip;
        }
    }
};

// Each site contributes a compact radial kernel to a continuous field.
// Use front and back as scratch storage until the field is normalized.
void contour(const Grid& grid) {
    constexpr float width=2.35f, support=width*spacing;
    for (int r=-radius; r<=radius; ++r) for (int q=-radius; q<=radius; ++q) {
        if (abs(q+r)>radius) continue;
        int born=grid.born(q,r);
        if (!born) continue;
        Point p={(q+.5f*r)*spacing,r*H*spacing};
        float time=(born-1.f)/(grid.step-1);
        visit(p,0,-support,support,support,[&](Cell &c,float x,float y){
            float w=sat(1-(x*x+y*y)/(support*support));
            w=w*w*w; w*=w;
            c.front+=w; c.back+=w*time;
        });
    }
    // Normalize by the hexagonal cell area divided by the kernel integral.
    constexpr float norm=7*H/(P*width*width);
    for (Cell& c:mapIce) {
        if (!c.front) continue;
        float age=1-c.back/c.front;
        float d=norm*c.front;
        // Below the density threshold is air. The interior sweep fills in
        // distances far from the contour, where the density saturates.
        c.edge=d>.73f ? 300.f : (d-.39f)*(spacing*1.49f);
        c.front=age;
    }
    // Extend the distance inward to give the edges a consistent bevel.
    for (int step:{1,-1}) for (int i=N+1; i<N*N-N-1; ++i) {
        Cell* c=&mapIce[step==1?i:N*N-1-i];
        if (c->edge<=0) continue;
        c->edge=min({c->edge,c[-step].edge+1,c[-step*N].edge+1,
                  c[-step*(N+1)].edge+1.4142f,c[-step*(N-1)].edge+1.4142f});
    }
}

// Reconstruct first arrival separately from relief. A narrower kernel keeps
// the first hairline branches from being averaged away by younger ice.
float arrival(const Grid& grid,float x,float y) {
    float r=y/(spacing*H), q=x/spacing-.5f*r;
    int i=int(floorf(q)), j=int(floorf(r));
    float total=0, t=0;
    for (int b=j-1; b<=j+2; ++b) for (int a=i-1; a<=i+2; ++a) {
        int frozen=grid.born(a,b);
        if (!frozen) continue;
        float u=q-a, v=r-b;
        float w=sat(1-(u*u+v*v+u*v)/2.25f);
        w=w*w*w;
        w*=w;
        total+=w;
        t+=(frozen-1)*w;
    }
    return total>0 ? t/(total*(grid.step-1)) : 1.f;
}

void writeTimes(const Grid& grid,int history) {
    constexpr int w=N/2;
    // 0 indicates unseen ice. 1 marks connected ice and 2..5 mark the
    // four layers of padding. 255 is untouched background.
    vector<uint8_t> values(w*w,255), seen(w*w,255);
    for (int j=0; j<w; ++j) for (int i=0; i<w; ++i) {
        // Evaluate at the center of each 2x2 texel block in the full atlas.
        const Cell* c=&mapIce[2*(j*N+i)];
        if (c[0].edge+c[1].edge+c[N].edge+c[N+1].edge<=0) continue;
        float t=arrival(grid,2*i+1-N/2,2*j+1-N/2);
        values[j*w+i]=uint8_t(roundf(255*sat(t)));
        seen[j*w+i]=0;
    }
    // At half resolution a crest can disappear between samples. Defer any
    // isolated islands to the earliest frame connected to the original seed.
    array<vector<int>,256> queue;
    constexpr int root=(w*w+w)/2;
    queue[0].push_back(root);
    seen[root]=1;
    for (int t=0; t<256; ++t) {
        auto& batch=queue[t];
        for (size_t k=0; k<batch.size(); ++k) {
            int i=batch[k];
            for (int j : {i+1,i-1,i+w,i-w}) {
                if (seen[j]) continue;
                seen[j]=1;
                values[j]=max(values[j],uint8_t(t));
                queue[values[j]].push_back(j);
            }
        }
    }
    // Extrapolate through the glass boundary for linear texture filtering.
    for (int pass=1; pass<=4; ++pass) {
        for (int i=w+1; i<w*w-w-1; ++i) {
            if (seen[i]!=255) continue;
            int t=0, neighbors=0;
            for (int j : {i+1,i-1,i+w,i-w}) {
                if (!seen[j] || seen[j]>pass) continue;
                t+=values[j];
                ++neighbors;
            }
            if (neighbors) {
                seen[i]=uint8_t(pass+1);
                values[i]=uint8_t((t+neighbors/2)/neighbors);
            }
        }
    }
    // Preserve narrow early growth under bilinear sampling. The one-pixel
    // expansion is smaller than a third of a lattice cell.
    auto raw=values;
    for (int i=w+1; i<w*w-w-1; ++i)
        values[i]=min({raw[i],raw[i+1],raw[i-1],raw[i+w],raw[i-w]});

    png_image png{};
    png.version=PNG_IMAGE_VERSION;
    png.width=png.height=w;
    png.format=PNG_FORMAT_GRAY;
    const char* path=history==2 ? ".tmp/age2.png" : ".tmp/age6.png";
    if (!png_image_write_to_file(&png,path,0,values.data(),0,nullptr)) {
        fprintf(stderr,"%s\n",png.message);
        exit(1);
    }
    printf("%s: %d diffusion steps\n",path,grid.step-1);
}

// The thickest parts are the oldest, with stepped terraces left where
// neighboring regions joined. The two faces have different profiles.
void relief() {
    for (int j=0; j<N; ++j) for (int i=0; i<N; ++i) {
        Cell& c=mapIce[j*N+i];
        if (c.edge < -2) { c.front=c.back=0; continue; }
        float age=c.front, x=i+.5f-N*.5f, y=j+.5f-N*.5f;
        float s=hex({x,y});
        float d=c.edge;
        float rim=.66f*rib(d-11,5)+.28f*rib(d-22,4);
        float terrace=.9f*rib(age-.73f,.02f)+1.9f*rib(age-.51f,.033f)
               +1.4f*rib(age-.11f,.013f)+.65f*rib(age-.029f,.019f);
        float f=9+8*age+1.85f*rim+terrace+.5f*sinf(19*age+s*.041f);
        float b=5+4*age+1.3f*rib(d-8,4)+.5f*sinf(46*age+s*.013f);
        c.front=c.back=0;
        c.deposit(d,f,b);
    }
}

void spine(Point base,float angle,float length,float width,float height,bool primary=false) {
    Point u=axis(angle),v={-u.y,u.x};
    float phase=rnd(0,6.28f);
    float start=primary?143.f:22.f;
    visit(base,angle,start,length,width*2.1f,[&](Cell& c,float x,float y){
        if (c.edge<1 || x<=start || x>=length) return;
        float t=x/length,w=width*(1-.55f*t), d=fabsf(y)/w;
        float k=height*ramp(start,start+2*width,x)*ramp(1,.82f,t)*(1-.41f*t);
        float s=.89f+.12f*sinf(x*.014f+phase)+.07f*sinf(x*.088f+phase);
        float profile=.72f*rib(d,.85f)+.22f*rib(d,.38f)-.13f*rib(d-.92f,.19f)
                     +.18f*rib(d-1.2f,.18f)+.08f*rib(d-1.65f,.135f);
        float step=rib(fabsf(y)-.6f*w,w*.18f)*sinf(x*.07f+d);
        c.front=min(2.8f+c.edge*1.14f,c.front+k*profile*s+.32f*step);
        c.back+=.16f*k*rib(d-.52f,.33f);
    });
    for (int side:{-1,1}) for (float x=start+2*width; x<length*.9f;) {
        float w=width*(1-.54f*x/length);
        float size=rnd(.2f,1.5f)*w;
        pocket(base+u*x+v*(side*w*rnd(.7f,1.55f)),angle,size,rnd(.072f,.22f)*w);
        x+=2*size+rnd(.3f,1.32f)*w;
    }
}

// Long runs of sites that froze before either neighbor reveal the axes
// of side branches. Keep the strongest track within a five-site radius.
void veins(const Grid& grid) {
    const int dir[]={1,stride,stride-1,-1,-stride,1-stride};
    for (int arm=0; arm<6; ++arm) {
        float a=arm*P/3;
        int axisStep=dir[arm];
        for (int side:{-1,1}) {
            array<int,radius> score{},extent{};
            int branch=dir[(arm+side+6)%6];
            for (int q=20; q<radius; ++q) {
                for (int r=1; r<min(q+1,radius-q); ++r) {
                    int i=center+q*axisStep+r*branch, t=grid.time[i];
                    if (!t) break;
                    int left=grid.time[i-axisStep], right=grid.time[i+axisStep];
                    if ((!left || left>t) && (!right || right>t)) {
                        ++score[q];
                        extent[q]=r;
                    }
                }
            }
            for (int q=22; q<radius-5; ++q) {
                int local=*max_element(score.begin()+q-5,score.begin()+q+6);
                if (score[q]<6 || score[q]<local) continue;
                float size=min(1.f,extent[q]/40.f);
                spine(axis(a)*(q*spacing),a+side*P/3,extent[q]*spacing,7+10*size,3.7f+5*size);
            }
        }
        spine({},a,radius*spacing,35,19,true);
    }
}
} // namespace vapor

void grow(int history=6) {
    vapor::Grid crystal;
    crystal.freeze(history);
    vapor::contour(crystal);
    vapor::writeTimes(crystal,history);
    vapor::relief();
    vapor::veins(crystal);
    plate({},0,190,22,true);
}
