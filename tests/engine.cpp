#include "crossings.hpp"
#include "geo.hpp"
int main(int argc,char**argv){try{
 root="package";config();cache="tests/cache";loadGP();
 string day=argc>1?argv[1]:"2026-11-19";double t=midnight(day);
 map<string,Track> tracks;
 for(auto &k:names)tracks.emplace(k,Track(nearest(k,t,3),t));
 auto start=GetTickCount64();
 for(auto&p:pairsList){auto res=p.polar()?polar(p,tracks.at(p.a),tracks.at(p.b)):geoEvents(p,tracks.at(p.a));
 saveFile(Path("build")/day/(p.key()+".json"),res.dump());
 cout<<p.key()<<" "<<res.size()<<endl;}
 cout<<GetTickCount64()-start<<" ms"<<endl;
 }catch(exception &e){cerr<<e.what();return 1;}}