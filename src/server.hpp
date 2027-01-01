#pragma once
#include "api.hpp"
#include "manage.hpp"
string decode(const string &s) {
    string out;
    for (size_t i = 0; i < s.size(); i++) {
        if (s[i] == '%' && i + 2 < s.size()) {
            out += char(stoi(s.substr(i + 1, 2), nullptr, 16));
            i += 2;
        } else
            out += s[i] == '+' ? ' ' : s[i];
    }
    return out;
}
struct Reply {
    string body, mime = "application/json; charset=utf-8";
    int status = 200;
};
Reply route(string path, J q) {
    J j;
    if (path.rfind("/map-assets/tiles/", 0) == 0) {
        int z, x, y, n = 0;
        if (sscanf(path.c_str(), "/map-assets/tiles/%d/%d/%d.jpg%n", &z, &x, &y, &n) != 3 || n != path.size() ||
            z < 0 || z > 5 || x < 0 || x >= (2 << z) || y < 0 || y >= (1 << z))
            return {"", "text/plain", 404};
        int idx = 2 * ((1 << (2 * z)) - 1) / 3 + x * (1 << z) + y;
        ifstream f(root / "map-assets/earth.pack", ios::binary);
        uint32_t off[2]{};
        f.seekg(4 * idx);
        f.read((char *)off, 8);
        if (!f || off[1] <= off[0] || off[1] - off[0] > 1024 * 1024)
            return {"", "text/plain", 404};
        string bytes(off[1] - off[0], 0);
        f.seekg(off[0]);
        if (!f.read(bytes.data(), bytes.size()))
            return {"", "text/plain", 404};
        return {std::move(bytes), "image/jpeg"};
    }
    if (path == "/assets/platforms.js") {
        J display = J::object();
        for (auto &k : names)
            display[k] = sats.at(k).display;
        J geo = J::object();
        for(const auto &k:geoNames) {
            auto &s=sats.at(k);
            geo[s.channel]=s.display+" / "+s.instrument;
        }
        return {"window.SCPPlatforms=" + display.dump() + ";window.SCPGeo="+geo.dump()+";window.SCPRevision="+to_string(revision)+";", "text/javascript; charset=utf-8"};
    }
    if (path == "/api/profiles") j=catalogView();
    else if (path == "/health")
        j = {{"status", "SERVING"}};
    else if (path == "/api/records")
        j = records(q);
    else if (path == "/api/records/status" || path == "/api/range")
        j = rangeStatus();
    else if (path == "/api/orbit-home")
        j = queryPolar(q);
    else if (path == "/api/satellite-overview")
        j = satelliteView();
    else if (path == "/api/geo-map")
        j = geoMap(q);
    else if (path == "/api/geo") {
        string bytes;
        queryGeo(q, &bytes);
        return {std::move(bytes)};
    } else if (path == "/api/orbit-home/csv") {
        string bytes;
        queryPolar(q, true, &bytes);
        return {std::move(bytes), "text/csv; charset=utf-8"};
    } else if (path == "/api/orbit-review/csv")
        return {makeCSV(review("csv", q), true, get(q, "lang") == "en"), "text/csv; charset=utf-8"};
    else if (path.rfind("/api/orbit-review/", 0) == 0)
        j = review(path.substr(18), q);
    else {
        if (path == "/")
            path = "/assets/orbit-home.html";
        if (path == "/orbit-review" || path == "/orbit-review/")
            path = "/assets/orbit-review.html";
        if ((path.rfind("/assets/", 0) != 0 && path.rfind("/map-assets/", 0) != 0) ||
            path.find("..") != string::npos ||
            path.find_first_not_of("0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ/_-.") !=
                string::npos)
            return {"", "text/plain", 404};
        static const map<string, string> types = {{".js", "text/javascript; charset=utf-8"},
                                                  {".css", "text/css; charset=utf-8"},
                                                  {".html", "text/html; charset=utf-8"},
                                                  {".png", "image/png"},
                                                  {".jpg", "image/jpeg"},
                                                  {".svg", "image/svg+xml"},
                                                  {".ttf", "font/ttf"},
                                                  {".json", "application/json; charset=utf-8"}};
        Path file = root / path.substr(1);
        string ext = file.extension().string();
        if (!types.count(ext) || !fs::is_regular_file(file))
            return {"", "text/plain", 404};
        return {readFile(file), types.at(ext)};
    }
    return {j.dump()};
}
Reply request(SOCKET fd) {
    DWORD ms = 5000;
    setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, (char *)&ms, 4);
    setsockopt(fd, SOL_SOCKET, SO_SNDTIMEO, (char *)&ms, 4);
    string raw;
    auto more = [&]() {
        char buf[4096];
        int n = recv(fd, buf, sizeof buf, 0);
        if (n <= 0 || raw.size() > 98304)
            throw runtime_error("Request too large");
        raw.append(buf, n);
    };
    while (raw.find("\r\n\r\n") == string::npos)
        more();
    auto boundary = raw.find("\r\n\r\n");
    auto h = lines(raw.substr(0, boundary));
    if (h.empty())
        throw runtime_error("Bad request");
    auto first = lines(h.front(), ' ');
    if (first.size() != 3)
        throw runtime_error("Bad request");
    map<string, string> header;
    for (size_t i = 1; i < h.size(); i++) {
        auto k = h[i].find(':');
        if (k != string::npos)
            header[low(h[i].substr(0, k))] = trim(h[i].substr(k + 1));
    }
    string host = "127.0.0.1:" + to_string(port);
    if (header["host"] != host && header["host"] != "localhost:" + to_string(port))
        return {"", "text/plain", 403};
    if (header.count("origin") && header["origin"] != "http://" + header["host"])
        return {"", "text/plain", 403};
    if (header["sec-fetch-site"] == "cross-site" && header["sec-fetch-mode"] != "navigate")
        return {"", "text/plain", 403};
    auto idx = first[1].find('?');
    string path = first[1].substr(0, idx);
    if (first[0] == "POST") {
        if ((path != "/api/records/backfill" && path!="/api/profiles" && path!="/api/profiles/search") || header["x-orbit-session"] != token ||
            header["origin"] != "http://" + header["host"] ||
            header["content-type"].rfind("application/json", 0) != 0)
            return {R"({"result":"forbidden"})", "application/json", 403};
        int len = stoi(header.at("content-length"));
        if (len <= 0 || len > (path=="/api/profiles"?65536:4096))
            throw runtime_error("Invalid payload");
        while (raw.size() < boundary + 4 + len)
            more();
        J a = J::parse(raw.substr(boundary + 4, len));
        if(path=="/api/profiles") {
            unique_lock<shared_mutex> lock(catalogMutex);
            return {applyProfiles(a).dump()};
        }
        if(path=="/api/profiles/search")
            return {findSatellite(get(a,"q")).dump()};
        shared_lock<shared_mutex> lock(catalogMutex);
        string pair = str(a.at("pair")), sat = str(a.at("satellite")), mode = str(a.at("mode"));
        if ((sat != "ALL" && !sats.count(sat)) || mode.empty() ||
            none_of(pairsList.begin(), pairsList.end(), [&](auto &p) { return chosen(p, a); }))
            throw runtime_error("Invalid selection");
        return {J{{"result", launch(a, true)}}.dump()};
    }
    if (first[0] != "GET")
        return {"", "text/plain", 405};
    J q = J::object();
    if (idx != string::npos)
        for (auto &t : lines(first[1].substr(idx + 1), '&')) {
            auto e = t.find('=');
            if (e != string::npos)
                q[decode(t.substr(0, e))] = decode(t.substr(e + 1));
        }
    shared_lock<shared_mutex> lock(catalogMutex);
    return route(path, q);
}
void sendall(SOCKET fd, string_view s) {
    while (!s.empty()) {
        int n = send(fd, s.data(), int(min<size_t>(s.size(), 65536)), 0);
        if (n <= 0)
            break;
        s.remove_prefix(n);
    }
}
SOCKET bindLocal(int n) {
    SOCKET fd = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
    if (fd == INVALID_SOCKET)
        return fd;
    BOOL yes = TRUE;
    setsockopt(fd, SOL_SOCKET, SO_EXCLUSIVEADDRUSE, (char *)&yes, sizeof yes);
    sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_port = htons(n);
    addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    if (::bind(fd, (sockaddr *)&addr, sizeof addr) || listen(fd, 48)) {
        closesocket(fd);
        return INVALID_SOCKET;
    }
    return fd;
}
string address() {
    return "http://127.0.0.1:" + to_string(port) + "/";
}
class Portal {
    SOCKET fd = INVALID_SOCKET;
    vector<thread> pool;
    atomic<bool> closed = true;

  public:
    void stop() {
        closed = true;
        if (fd != INVALID_SOCKET)
            closesocket(fd);
        for (auto &t : pool)
            t.join();
        pool.clear();
        fd = INVALID_SOCKET;
        if (geoWorker.joinable())
            geoWorker.join();
        geoChecked = 0;
    }
    void start() {
        unsigned char buf[24];
        if (BCryptGenRandom(nullptr, buf, sizeof(buf), BCRYPT_USE_SYSTEM_PREFERRED_RNG))
            throw runtime_error("Session init");
        token.clear();
        for (auto b : buf)
            token += to_string(int(b) + 100);
        for (int p : {preferred, 18767, 0}) {
            fd = bindLocal(p);
            if (fd != INVALID_SOCKET)
                break;
        }
        if (fd == INVALID_SOCKET)
            throw runtime_error("No local port available");
        sockaddr_in bound{};
        int len = sizeof bound;
        getsockname(fd, (sockaddr *)&bound, &len);
        port = ntohs(bound.sin_port);
        closed = false;
        for (int i = 0; i < 6; i++)
            pool.emplace_back([this]() {
                while (!closed) {
                    SOCKET client = accept(fd, nullptr, nullptr);
                    if (client == INVALID_SOCKET)
                        break;
                    try {
                        Reply rep;
                        try {
                            rep = request(client);
                        } catch (exception &e) {
                            rep = {J{{"error", e.what()}}.dump(-1, ' ', false, J::error_handler_t::replace),
                                   "application/json", 400};
                        }
                        string headers = "HTTP/1.1 " + to_string(rep.status) +
                                         (rep.status == 200 ? " OK" : " Error") +
                                         "\r\nConnection: close\r\nContent-Type: " + rep.mime +
                                         "\r\nContent-Length: " + to_string(rep.body.size()) +
                                         "\r\nX-Content-Type-Options: nosniff\r\nCache-Control: "
                                         "no-store\r\nContent-Security-Policy: default-src 'self'; style-src "
                                         "'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors "
                                         "'none'; base-uri 'none'\r\n";
                        if (rep.mime == "image/jpeg")
                            headers.replace(headers.find("no-store"), 8, "private, max-age=86400");
                        if (rep.mime.rfind("text/csv", 0) == 0)
                            headers += "Content-Disposition: attachment; filename=\"SCP.csv\"\r\n";
                        sendall(client, headers + "\r\n");
                        sendall(client, rep.body);
                    } catch (...) {
                    }
                    shutdown(client, SD_SEND);
                    closesocket(client);
                }
            });
        if (port != preferred)
            say(to_string(preferred) + tr(" 端口不可用，已自动切换", " unavailable, switched ports"));
        say(tr("预报服务已就绪", "Service ready") + " · " + address());
    }
} portal;
