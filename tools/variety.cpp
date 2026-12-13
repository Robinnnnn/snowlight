// Simulate the selected atmospheric histories and save a 30-degree sector
// of each map. The GPU unfolds and varies it for individual snow crystals.
#include "growth.hpp"
#include <webp/encode.h>
#include <string>
#include <filesystem>

namespace {
using namespace vapor;
struct Weather {
    const char* name;
    double mm; // illustrative diameter, not a measured size
    double humidity, high, low;
    int core;
    vector<int> shifts; // tip radius percentages, alternately wet then dry
};
const Weather cases[] = {
    {"Broad dendrite", 4.6, 0.447,0.007,0.00017,155,{10,43,52,62,69,92}},
    {"Stellar dendrite", 3.7, 0.2689,0.006727,5.2e-06,80,{4,94}},
    {"Narrow dendrite", 4.8, 0.3614,0.001635,0.0001167,272,{9,48,70,83,84}},
    {"Stellar plate", 2.4, 0.2172,0.155283,0.0002688,248,{25,73}},
    {"Fernlike dendrite", 5.2, 0.3832,0.001297,0.0001396,184,{21,41,55,58,77,78,80,82,86,91,94}},
    {"Fernlike dendrite", 3.8, 0.4785,0.001561,0.0002597,107,{3,67,79}},
    {"Stellar dendrite", 4.7, 0.2928,0.001291,2.83e-05,203,{14,29,35,43,59,86,93}},
    {"Sectored plate", 1.9, 0.2777,0.148422,0.0002758,309,{12,61,70,82}},
    {"Stellar dendrite", 4.4, 0.3187,0.003147,6.4e-05,283,{5,22,28,48,52,95,97}},
    {"Broad dendrite", 3.5, 0.3363,0.013782,0.0002252,63,{4,59,69,94}},
    {"Stellar plate", 2.9, 0.3965,0.043703,5.82e-05,96,{8,97}},
    {"Fernlike dendrite", 5.5, 0.5272,0.002026,3.35e-05,88,{5,20,35,54,61,84,90}},
    {"Stellar dendrite", 3.3, 0.2723,0.00169,0.0005293,155,{3,68,84}},
    {"Sectored plate", 2.2, 0.3285,0.151662,4.82e-05,317,{9,58,74,90}},
    {"Stellar dendrite", 3.9, 0.4,0.003155,0.0001733,100,{7,48,77}},
    {"Narrow dendrite", 3.4, 0.3451,0.003,0.0001564,107,{5}},
    {"Broad dendrite", 4.1, 0.2872,0.002353,7.8e-05,131,{5,21,33,49,62,80,95}},
    {"Narrow dendrite", 4.3, 0.2835,0.003,2.68e-05,105,{1}},
    {"Stellar dendrite", 4.5, 0.3448,0.002991,6.8e-06,130,{2,20,36,49,60,86,92}},
    {"Hexagonal plate", 1.6, 0.522,0.153425,0.0002798,303,{18,55,72,79}},
    {"Narrow dendrite", 3.7, 0.3467,0.002144,0.0001042,121,{1,65,86}},
    {"Stellar dendrite", 4.2, 0.3114,0.002672,7.79e-05,197,{23,29,58,74,81,90,91}},
    {"Stellar dendrite", 3.6, 0.5289,0.033712,0.0008625,313,{15}},
    {"Stellar plate", 2.6, 0.474,0.033039,1.44e-05,45,{2,77}},
    {"Fernlike dendrite", 5.1, 0.4019,0.001562,6e-06,133,{6,24,36,51,63,79,90}},
    {"Fernlike dendrite", 4.9, 0.5064,0.021139,0.0004142,255,{29}},
    {"Stellar plate", 2.7, 0.2924,0.014868,1.2e-05,98,{7,90}},
    {"Stellar dendrite", 4.3, 0.3981,0.001221,4.01e-05,127,{5,33,82}},
    {"Stellar plate", 2.1, 0.2937,0.099724,0.0003226,142,{42,78}},
    {"Narrow dendrite", 3.6, 0.3379,0.003,0.0001239,106,{4}},
    {"Fernlike dendrite", 5.8, 0.5366,0.002008,0.0001715,86,{5,19,38,53,60,77,91}},
    {"Stellar dendrite", 4.0, 0.3535,0.011306,0.0001253,80,{7,57,68,98}},
    {"Branched plate", 2.8, 0.4396,0.039937,0.0001434,244,{10,49,50,59,81}},
    {"Fernlike dendrite", 4.7, 0.5358,0.003,0.0001567,95,{4}},
    {"Broad dendrite", 3.9, 0.3527,0.002759,6.42e-05,229,{24,27,40,70,85,92}},
    {"Stellar dendrite", 4.3, 0.5339,0.018512,0.0010092,276,{14}},
    {"Stellar plate", 2.5, 0.4793,0.031081,0.000106,82,{8,77}},
    {"Broad dendrite", 4.5, 0.3163,0.006436,0.0001653,159,{24,58,63,86}},
    {"Stellar dendrite", 3.5, 0.3204,0.036211,0.0012212,243,{23}},
    {"Fernlike dendrite", 5.4, 0.5833,0.002782,8.34e-05,87,{9,36,78}},
    {"Narrow dendrite", 4.1, 0.4017,0.003,4.17e-05,107,{7}},
    {"Broad dendrite", 4.2, 0.4651,0.034243,1.66e-05,66,{6,59,62,90}},
    {"Stellar dendrite", 4.6, 0.3942,0.003327,5.7e-05,184,{6,12,17,21,34,48,51,67,70}},
    {"Branched plate", 3.1, 0.5186,0.042735,0.0001292,137,{8,34,66,98}},
    {"Broad dendrite", 4.4, 0.2709,0.003199,1.15e-05,130,{3,27,36,55,62,76,91}},
    {"Stellar dendrite", 3.8, 0.3913,0.002267,7.7e-05,54,{2,57,87}},
    {"Stellar dendrite", 3.2, 0.3014,0.052808,0.0010285,167,{24}},
    {"Branched plate", 2.9, 0.2803,0.015677,0.0008934,314,{26,33,45,68,74,96}},
};
int id;

// Fold axial coordinates onto the 30-degree symmetry sector.
int fold(int q,int r) {
    if(r<0) { q+=r; r=-r; }
    if(q<0) { r+=q; q=-q; }
    if(r<0) { q+=r; r=-r; }
    if(q<r) swap(q,r);
    return index(q,r);
}

void simulate(Grid& grid,const Weather& w) {
    struct Site { int i,nb[6]; };
    vector<Site> sites;
    for(int r=0; r*2<radius+halo; ++r) for(int q=r; q+r<radius+halo; ++q) {
        sites.push_back({index(q,r),{fold(q+1,r),fold(q,r+1),fold(q-1,r+1),
                         fold(q-1,r),fold(q,r-1),fold(q+1,r-1)}});
    }
    vector<float> mass(vapor::count,w.humidity), mobile(vapor::count,w.humidity);
    auto& birth=grid.time;
    birth[center]=1;
    mass[center]=1;
    int tip=0;
    while(tip<radius) {
        ++grid.step;
        int stage=upper_bound(w.shifts.begin(),w.shifts.end(),100*tip/radius)-w.shifts.begin();
        float feed=stage%2 ? w.low : w.high;
        for(auto& site:sites) {
            int fixed=birth[site.i];
            for(int j:site.nb) fixed|=birth[j];
            mobile[site.i]=fixed ? 0.f : mass[site.i];
        }
        for(auto& site:sites) {
            int i=site.i;
            if(birth[i]) continue;
            float adjacent=0;
            for(int j:site.nb) adjacent+=mobile[j];
            mass[i]+=(adjacent-6*mobile[i])/12+(mobile[i]==0 ? feed : 0.f);
            if(mass[i]>=1) birth[i]=grid.step;
        }
        while(tip<radius && grid.born(tip+1,0)) ++tip;
    }
    for(int r=-radius; r<=radius; ++r) for(int q=-radius; q<=radius; ++q)
        if(abs(q+r)<=radius) birth[index(q,r)]=birth[fold(q,r)];
}
string path(int number) {return "public/variety/"+to_string(number);}
}

namespace {
constexpr int tile=128, columns=8, rows=6;
static_assert(size(cases)==columns*rows);
vector<uint8_t> thumbs(tile*columns*tile*rows);

// Fold the four quadrants exactly as in the shader. Sum coverage over all
// 32 x 32 full-size texels in each thumbnail pixel, retaining fine branches.
void thumbnail(const vector<uint8_t>& wedge) {
    constexpr int scale=N/tile, w=N/2;
    auto covered=[&](float x,float y) {
        if(y>2*H*x/3) {
            float u=.5f*x+H*y;
            y=abs(H*x-.5f*y);
            x=u;
        }
        if(x>=w-1 || y>=w/2-1) return false;
        x=max(0.f,x-.5f);
        y=max(0.f,y-.5f);
        auto b=&wedge[4*(int(x)+w*int(y))+2];
        float s=x-int(x),t=y-int(y);
        float distance=(1-t)*((1-s)*b[0]+s*b[4])+t*((1-s)*b[4*w]+s*b[4*w+4]);
        return distance<128;
    };
    for(int j=0;j<tile/2;++j) for(int i=0;i<tile/2;++i) {
        int inside=0;
        for(int y=0;y<scale;++y) for(int x=0;x<scale;++x)
            inside+=covered(i*scale+x+.5f,j*scale+y+.5f);
        for(int y:{tile/2+j,tile/2-j-1}) for(int x:{tile/2+i,tile/2-i-1}) {
            int row=id/columns*tile+y, col=id%columns*tile+x;
            thumbs[row*columns*tile+col]=uint8_t(roundf(255.f*inside/(scale*scale)));
        }
    }
}

void saveIndex() {
    png_image png{};
    png.version=PNG_IMAGE_VERSION;
    png.width=tile*columns;
    png.height=tile*rows;
    png.format=PNG_FORMAT_GRAY;
    if(!png_image_write_to_file(&png,"public/variety/thumbs.png",0,thumbs.data(),0,nullptr)) {
        fprintf(stderr,"%s\n",png.message);
        exit(1);
    }
    FILE* f=fopen("src/catalog.json","w");
    if(!f) exit(1);
    fputs("[\n",f);
    for(size_t i=0;i<size(cases);++i)
        fprintf(f,"  {\"name\":\"%s\",\"mm\":%.1f}%s\n",cases[i].name,cases[i].mm,
                i+1==size(cases)?"":",");
    fputs("]\n",f);
    if(fclose(f)) exit(1);
}
} // namespace

int crop(png_image* image,const char*,const void* buffer) {
    const int n=image->width, width=n/2, height=n/4;
    bool gray=image->format==PNG_FORMAT_GRAY;
    int channels=gray?1:4;
    auto data=static_cast<const uint8_t*>(buffer)+channels*(n*n/2+n/2);
    // Above 30 degrees the shader never samples the crop. Keep 16 solid
    // texels of overlap for filtering, then clear the unused corner to air.
    vector<uint8_t> wedge(width*height*channels,255);
    for(int y=0;y<height;++y) {
        int x=clamp(int((y-n/256)*2*H),0,width);
        auto line=wedge.data()+y*width*channels;
        if(!gray) for(int i=0;i<x;++i) line[i*4]=line[i*4+1]=0;
        copy_n(data+(n*y+x)*channels,(width-x)*channels,line+x*channels);
    }
    image->width=width;
    image->height=height;
    if(gray)
        return png_image_write_to_file(image,(path(id)+".png").c_str(),0,wedge.data(),0,nullptr);

    thumbnail(wedge);
    WebPConfig config;
    WebPPicture picture;
    if(!WebPConfigInit(&config) || !WebPConfigLosslessPreset(&config,5)
       || !WebPPictureInit(&picture)) return 0;
    config.exact=1;
    picture.use_argb=1;
    picture.width=width;
    picture.height=height;
    WebPMemoryWriter memory;
    WebPMemoryWriterInit(&memory);
    picture.writer=WebPMemoryWrite;
    picture.custom_ptr=&memory;
    bool success=WebPPictureImportRGBA(&picture,wedge.data(),4*width)
                 && WebPEncode(&config,&picture);
    if(success) {
        FILE* file=fopen((path(id)+".webp").c_str(),"wb");
        success=file && fwrite(memory.mem,1,memory.size,file)==memory.size;
        if(file && fclose(file)) success=false;
    }
    WebPPictureFree(&picture);
    WebPMemoryWriterClear(&memory);
    return success;
}

int main(int argc,char** argv) {
    filesystem::create_directories("public/variety");
    for(id=0;id<int(size(cases));++id) {
        if(argc>1 && id!=atoi(argv[1])) continue;
        auto& w=cases[id];
        rng.seed(10429+id);
        fill(mapIce.begin(),mapIce.end(),Cell{});
        vapor::Grid grid;
        simulate(grid,w);
        vapor::contour(grid);
        vapor::writeTimes(grid,path(id).c_str(),crop);
        vapor::relief();
        vapor::veins(grid);
        // Fit the hexagonal nucleus entirely inside the simulated ice.
        int core=w.core;
        for(int r=0; r*spacing<core; ++r) for(int q=r; (q+r)*spacing<core+2*spacing; ++q)
            if(!grid.born(q,r)) core=min(core,int((q+r-2)*spacing));
        if(core>=24) plate({},0,core,22,true);
        printf("core: %d/%d\n",core,w.core);
        encode(path(id).c_str(),crop);
        fflush(stdout);
    }
    if(argc==1) saveIndex();
}
