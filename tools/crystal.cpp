#include "growth.hpp"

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
    for (int history : {2,6}) {
        rng.seed(94);
        fill(mapIce.begin(),mapIce.end(),Cell{});
        grow(history);
        encode(history==2 ? ".tmp/lace.png" : ".tmp/dendrite.png");
    }
    return 0;
}
