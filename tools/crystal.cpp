// Generate an ice solid, not a picture of one. Units here and in ice.glsl
// are atlas texels. The front and back faces are independent height fields.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <png.h>
#include <random>
#include <vector>

using namespace std;
constexpr int N = 4096;
constexpr float P = 3.14159265359f, H = .8660254f;
struct Point {
    float x, y;
    Point operator+(Point b) const { return {x + b.x, y + b.y}; }
    Point operator*(float s) const { return {x * s, y * s}; }
};
Point axis(float a) { return {cosf(a), sinf(a)}; }
float dot(Point a, Point b) { return a.x*b.x + a.y*b.y; }
float sat(float v) { return clamp(v, 0.f, 1.f); }
float ramp(float a, float b, float x) {
    float v = sat((x-a)/(b-a));
    return v*v*(3-2*v);
}
float rib(float d, float width) { return sat(1 - fabsf(d)/width); }
float hex(Point p) { return max(fabsf(p.x)*H + fabsf(p.y)*.5f, fabsf(p.y)); }
mt19937 rng;
float rnd(float a, float b) { return a + (b-a)*(rng() / 4294967296.f); }

struct Cell {
    float front = 0, back = 0, edge = -400, voidHeight = 0;
    void deposit(float distance, float f, float b) {
        edge = max(edge, distance);
        if (distance < -2) return;
        // Chamfered prism faces. Thin outer ledges catch light independently.
        float lip = max(0.f, distance);
        front = max(front, min(f, 2.8f + lip*1.14f) + .9f*rib(lip-5, 2));
        back  = max(back, min(b, 2.5f + lip*.63f));
    }
};
vector<Cell> mapIce(N*N);

// Restrict each operation to its oriented branch's bounding box.
template<class F>
void visit(Point base, float angle, float start, float end, float halfWidth, F fn) {
    Point u = axis(angle), v = {-u.y, u.x};
    Point cen = base + u*((start+end)*.5f);
    float w = fabsf(u.x)*(end-start)*.5f + fabsf(v.x)*halfWidth + 1;
    float h = fabsf(u.y)*(end-start)*.5f + fabsf(v.y)*halfWidth + 1;
    for (int j=max(0,int(N*.5f+cen.y-h)); j<min(N,int(N*.5f+cen.y+h)); ++j) {
        for (int i=max(0,int(N*.5f+cen.x-w)); i<min(N,int(N*.5f+cen.x+w)); ++i) {
            Point rel = {i+.5f-N*.5f-base.x, j+.5f-N*.5f-base.y};
            fn(mapIce[j*N+i], dot(rel,u), dot(rel,v));
        }
    }
}

// Hexagonal terraces record successive changes in growth rate.
void plate(Point base, float angle, float radius, float depth, bool nucleus = false) {
    float r = radius * H;
    visit(base, angle, -radius-5, radius+5, r+5, [&](Cell &c, float x, float y) {
        float h = hex({x,y}), t = h/r;
        float spoke = min(fabsf(y), fabsf(fabsf(x)*H-fabsf(y)*.5f));
        float boss = rib(spoke, r*.06f) * ramp(.46f,.7f,t);
        float f = 1 + .25f*boss + .12f*rib(t-.78f,.055f) + .24f*ramp(1,.85f,t);
        float b = 1 + .15f*rib(t-.55f,.08f);
        if (nucleus) {
            f += .65f*ramp(.39f,.3f,t) + .31f*rib(t-.51f,.065f)
                + .24f*rib(t-.68f,.028f) + .27f*rib(t-.19f,.06f);
            b += .7f*rib(t-.45f,.11f) + .6f*rib(t-.9f,.09f);
        }
        c.deposit(r-h, depth*f, depth*.53f*b);
    });
}

// Narrow lenses of trapped air tend to follow the grooves beside the ridge.
void pocket(Point center, float angle, float size, float width) {
    visit(center, angle, -size-2, size+2, width+2, [&](Cell &c, float x, float y) {
        float h = 1 - (x*x)/(size*size) - (y*y)/(width*width);
        if (h>0) c.voidHeight = max(c.voidHeight, sqrtf(h)*min(width*.64f,4.8f));
    });
}

void branch(Point base, float a, float len, float width, float taper, int order) {
    float phase = rnd(0,6.28f), slope = rnd(-.08f,.08f);
    float depth = min(18.f, 6+width*.19f) * rnd(.91f,1.03f);
    float ridge = order==0 ? 23 : (order==1 ? 11 : 5);
    float cap = order==0 ? 1.18f : H;
    visit(base, a, -width-6, len+6, width*max(1.f,taper)+7, [&](Cell &c, float x, float y) {
        float t = sat(x/len), q = fabsf(y);
        float w = width * (1 + (taper-1)*t) + .55f*sinf(x*.042f+phase);
        float margin = min(w-q, min(x+width*.7f, (len-x)*cap-q*.5f));
        if (margin < -3) return;
        float s = q/w;
        float top = depth * (1-.22f*t + slope*y/w);
        // Central keel, two channels, outer rails and a smaller chevron.
        float keel = min(w*.36f,22.f), ch = q-keel*1.14f;
        float chevron = x + q*.57735f;
        float etch = sinf(chevron*.055f + phase);
        float strength = ramp(.99f,.73f,t);
        float profile = rib(q,keel) - .23f*rib(ch,keel*.37f)
                      + .25f*rib(ch-keel*.4f,keel*.18f);
        top += ridge*strength*profile + .12f*depth*rib(s-.78f,.085f)
             + .85f*etch*ramp(.35f,.85f,s) + .3f*sinf(chevron*.22f+phase);
        float back = depth*(.56f-.15f*t) + 2.35f*rib(s-.5f,.21f)
                   + 1.12f*rib(len*.77f-chevron,7) + .34f*etch;
        c.deposit(margin,top,back);
    });
    if (len < 95 || width < 16) return;
    Point u=axis(a), v={-u.y,u.x};
    for (int side : {-1,1}) {
        for (float x=rnd(22,58); x<len*.86f; ) {
            float size = rnd(4,order==0 ? 34 : 18);
            float w = width*(1+(taper-1)*x/len);
            float offset = min(22.f,w*.35f)*rnd(.83f,1.28f)*side;
            pocket(base+u*x+v*offset, a, size, rnd(1.15f,4.9f));
            x += size*2+rnd(6,72);
        }
    }
}

// The six arms share the major growth episodes. Small departures in length,
// offshoots and inner structures break perfect radial symmetry.
struct Shoot { float position, length, width; };
constexpr Shoot pattern[] = {
    {205,104,39},{301,172,46},{398,107,29},{472,238,52},{585,165,34},
    {656,425,42},{746,97,24},{796,155,31},{874,743,55},{995,153,32},
    {1070,310,50},{1190,134,27},{1271,461,61},{1408,175,35},
    {1496,264,48},{1602,88,23},{1680,135,32},{1782,71,19}
};

void stellar(float a) {
    Point u=axis(a);
    branch(u*113, a, rnd(1800,1840), 73, .4f, 0);
    for (int sign : {-1,1}) {
        float b = a+sign*P/3;
        for (auto [x,len,w] : pattern) {
            float l = len*rnd(.91f,1.06f);
            Point start = u*(x+rnd(-8,8));
            branch(start, b, l, w*rnd(.9f,1.07f), l<175 ? .95f : .68f, 1);
            if (l>370) {
                for (int s : {-1,1}) {
                    int k = 0;
                    for (float t=110; t<l-55; t+=rnd(59,85), ++k) {
                        float size = (k%3==1 ? .28f : .125f)*l*rnd(.77f,1.13f);
                        size = min(size, min(t*.76f,(l-t)*.9f));
                        branch(start+axis(b)*t,b+s*P/3,size+14, rnd(17,29),.8f,2);
                    }
                }
            }
        }
        for (float x=230; x<1820; x+=rnd(28,53)) {
            branch(u*x,b,rnd(47,91)*(1-.37f*x/1900),rnd(8,20),.88f,2);
        }
    }
}

void fern(float a) {
    Point u=axis(a);
    branch(u*85,a,rnd(1830,1870),56,.25f,0);
    for (int sign : {-1,1}) {
        float b = a+sign*P/3;
        int k=0;
        for (float x=145; x<1850; x+=51, ++k) {
            float factor = .15f+.70f*powf(.5f+.5f*cosf((k-12)*.86f),2);
            float l = 52+min(.92f*x, (1900-x)*.81f)*factor*rnd(.81f,1.1f);
            Point base=u*(x+rnd(-5,5));
            branch(base,b,l,rnd(17,25),.61f,1);
            for (int s : {-1,1}) {
                for (float y=48; y<l-28; y+=rnd(24,36)) {
                    float len=16+min(y,l-y)*rnd(.1f,.44f);
                    branch(base+axis(b)*y,b+s*P/3,len,rnd(7,13),.77f,2);
                }
            }
        }
    }
}

void sector(float a) {
    Point u=axis(a);
    branch(u*170,a,1470,132,.54f,0);
    for (int side : {-1,1}) {
        float b=a+side*P/3;
        for (float t : {350,480,650,965,1125,1330}) {
            float len = (t==965 ? 570 : (t==650 ? 420 : 265))*rnd(.96f,1.04f);
            branch(u*t,b,len,87,.64f,1);
            if (len>320) plate(u*t+axis(b)*(len-28),a, len*.28f,17);
        }
    }
    plate(u*1610,a,rnd(313,338),19,true);
    plate(u*515,a,333,13);
}

void encode(const char* path) {
    // A short chamfer sweep extends the signed silhouette beyond each brush.
    // Long empty spans can then be skipped when viewed nearly edge-on.
    for (int step : {1,-1}) {
        for (int j=1; j<N-1; ++j) {
            for (int i=1; i<N-1; ++i) {
                int index=j*N+i;
                Cell* p=&mapIce[step==1 ? index : N*N-1-index];
                if (p->edge>0) continue;
                p->edge=max({p->edge,p[-step].edge-1,p[-step*N].edge-1,
                      p[-step*(N+1)].edge-1.4142f,p[-step*(N-1)].edge-1.4142f});
            }
        }
    }
    vector<uint8_t> out(N*N*4);
    auto byte=[](float f){ return uint8_t(clamp(roundf(f),0.f,255.f)); };
    int occupied=0;
    for (int i=0; i<N*N; ++i) {
        Cell c=mapIce[i];
        if (c.edge>0) ++occupied;
        out[i*4]   =byte(c.front*5);
        out[i*4+1] =byte(c.back*10);
        out[i*4+2] =byte(128-copysignf(sqrtf(fabsf(c.edge))*7,c.edge));
        out[i*4+3] =255-byte(min({c.front*.41f,c.back*.53f,c.voidHeight})*32);
    }
    png_image png{};
    png.version=PNG_IMAGE_VERSION;
    png.width=png.height=N;
    png.format=PNG_FORMAT_RGBA;
    if (!png_image_write_to_file(&png,path,0,out.data(),0,nullptr)) {
        fprintf(stderr,"%s\n",png.message);
        exit(1);
    }
    printf("%s: %d occupied texels\n",path,occupied);
}

int main() {
    struct Type { const char* name; int seed; float core; void (*arm)(float); };
    for (auto t : {Type{".tmp/stellar.png",141,209,stellar},
                   Type{".tmp/fern.png",686,134,fern},
                   Type{".tmp/sector.png",507,372,sector}}) {
        rng.seed(t.seed);
        fill(mapIce.begin(),mapIce.end(),Cell{});
        for (int i=0; i<6; ++i) t.arm(i*P/3);
        plate({},0,t.core,21,true);
        encode(t.name);
    }
}
