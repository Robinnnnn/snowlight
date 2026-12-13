// Capture the actual silhouettes of the five complete atlases at a resolution
// suitable for mipmapped falling particles. The first texel is the lower left.
#include <png.h>
#include <cstdio>
#include <vector>
int main(){
    constexpr int size=4096, step=32, tile=size/step, width=tile*8;
    std::vector<unsigned char> data(size*size*4), sheet(width*tile);
    int k=0;
    for(auto name : {"dendrite","lace","stellar","fern","sector"}){
        char path[96];
        std::snprintf(path,sizeof path,".tmp/%s.png",name);
        png_image in{};
        in.version=PNG_IMAGE_VERSION;
        if(!png_image_begin_read_from_file(&in,path) || in.width!=size || in.height!=size) return 1;
        in.format=PNG_FORMAT_RGBA;
        if(!png_image_finish_read(&in,nullptr,data.data(),0,nullptr)) return 1;
        for(int y=0; y<tile; ++y) for(int x=0; x<tile; ++x){
            int n=0;
            for(int j=0;j<step;++j) for(int i=0;i<step;++i)
                n+=data[4*((step*y+j)*size+step*x+i)+2]<128;
            sheet[y*width+k*tile+x]=n*255/(step*step);
        }
        ++k;
    }
    png_image out{};
    out.version=PNG_IMAGE_VERSION;
    out.width=width;out.height=tile;
    out.format=PNG_FORMAT_GRAY;
    return !png_image_write_to_file(&out,"public/ice/shapes.png",0,sheet.data(),0,nullptr);
}
