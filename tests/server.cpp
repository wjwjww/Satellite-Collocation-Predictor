#include "server.hpp"
int main(){WSADATA w;WSAStartup(MAKEWORD(2,2),&w);
 root="package";preferred=28677;config();paths("tests/cache","tests/result");offline=true;loadGP();indexLibrary();
 if(!fs::exists(recordPath(pairsList[0],"2026-12-06")))runJob({{"start","2026-12-06"},{"end","2026-12-06"}});
 portal.start();getchar();exiting=stopping=true;portal.stop();if(worker.joinable())worker.join();WSACleanup();
}