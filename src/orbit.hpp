#pragma once
#include "base.hpp"
struct V {
    double x, y, z;
    V operator+(V b) const { return {x + b.x, y + b.y, z + b.z}; }
    V operator-(V b) const { return {x - b.x, y - b.y, z - b.z}; }
    V operator*(double b) const { return {x * b, y * b, z * b}; }
    double dot(V b) const { return x * b.x + y * b.y + z * b.z; }
    V cross(V b) const { return {y * b.z - z * b.y, z * b.x - x * b.z, x * b.y - y * b.x}; }
    double len() const { return sqrt(dot(*this)); }
    V norm() const { return *this * (1 / len()); }
};
double angle(V a, V b) {
    return acos(clamp(abs(a.dot(b)), 0., 1.)) / deg;
}
double lat(V p) {
    return asin(clamp(p.z, -1., 1.)) / deg;
}
double lon(V p) {
    return atan2(p.y, p.x) / deg;
}
J point(V q) {
    return {{"latitude", lat(q)}, {"longitude", lon(q)}};
}
double dist(V a, V b) {
    return 2 * R * asin(min(1., (a - b).len() / 2));
}
double rd(double v, double k = 10000) {
    return round(v * k) / k;
}
struct State {
    V q;
    double h;
};
struct Heading {
    V q, n, k;
    double h;
};
struct Orbit {
    elsetrec model{};
    double epoch;
    J elem;
    Orbit(J item) : epoch(item.at("epoch")), elem(item) {
        string id = to_string(item.at("id").get<int>());
        double rev = item.at("rev"), e = item.at("ecc"), inc = item.at("inc");
        if (id.size() > 5)
            id = "00000"; // SGP4 uses this only as an internal tag (char[6]); retain the real catalogue ID in
                          // elem.
        if (rev <= 0 || rev > 19 || e < 0 || e >= 1 || inc < 0 || inc > 180 || !isfinite(epoch))
            throw runtime_error("Invalid elements");
        SGP4Funcs::sgp4init(wgs72, 'i', id.c_str(), epoch / DAY + 7306, item.at("bstar"), 0., 0., e,
                            item.at("arg").get<double>() * deg, inc * deg, item.at("ma").get<double>() * deg,
                            rev * 2 * PI / 1440, item.at("raan").get<double>() * deg, model);
        if (model.error)
            throw runtime_error("SGP4 initialization failed");
    }
    State at(double t) const {
        double r[3], v[3];
        auto s = model;
        if (!SGP4Funcs::sgp4(s, (t - epoch) / 60, r, v) || s.error)
            throw runtime_error("SGP4 propagation failed");
        double idx = t / DAY - 15000;
        int i = (int)floor(idx);
        double du = (i >= 0 && i + 1 < int(dut.size())) ? dut[i] + (dut[i + 1] - dut[i]) * (idx - i) : 0;
        double d = (t + du) / DAY - 10957.5, T = d / 36525;
        double gmst =
            (280.460618375 + 360.9856473662862 * d + .000387933 * T * T - T * T * T / 38710000.) * deg;
        double rho = hypot(r[0], r[1]), z = r[2], N = 0;
        for (int k = 0; k < 3; k++) {
            const double u = z / hypot(rho, z);
            N = 6378.137 / sqrt(1 - .00669437999014 * u * u);
            z = r[2] + N * .00669437999014 * u;
        }
        double h = hypot(rho, z);
        V q = {(r[0] * cos(gmst) + r[1] * sin(gmst)) / h, (r[1] * cos(gmst) - r[0] * sin(gmst)) / h, z / h};
        if (!isfinite(h) || h - N < 0)
            throw runtime_error("Invalid orbital altitude");
        return {q, h - N};
    }
    Heading heading(double t) const {
        auto a = at(t);
        V d = at(t + .5).q - at(t - .5).q;
        V n = (d - a.q * a.q.dot(d)).norm();
        return {a.q, n, a.q.cross(n).norm(), a.h};
    }
};
int tleSum(string line) {
    if (line.size() < 69)
        return -1;
    int r = 0;
    for (int k = 0; k < 68; k++)
        r += isdigit((unsigned char)line[k]) ? line[k] - 48 : line[k] == '-';
    return r % 10 - (line[68] - '0');
}
J tle(const Sat &s, string a, string b) {
    if (a.size() < 69 || b.size() < 69 || a[0] != '1' || b[0] != '2' || stoi(a.substr(2, 5)) != s.norad ||
        a.substr(2, 5) != b.substr(2, 5) || tleSum(a) || tleSum(b))
        throw runtime_error("Invalid TLE");
    int y = stoi(a.substr(18, 2));
    double day = stod(a.substr(20, 12));
    double ep = midnight(to_string(y + (y < 57 ? 2000 : 1900)) + "-01-01") + (day - 1) * DAY;
    double bst = stod(a.substr(54, 5)) * 1e-5 * pow(10., stoi(a.substr(59, 2))) * (a[53] == '-' ? -1 : 1);
    return {{"id", s.norad},
            {"epoch", ep},
            {"bstar", bst},
            {"inc", stod(b.substr(8, 8))},
            {"raan", stod(b.substr(17, 8))},
            {"ecc", stod(b.substr(26, 7)) * 1e-7},
            {"arg", stod(b.substr(34, 8))},
            {"ma", stod(b.substr(43, 8))},
            {"rev", stod(b.substr(52, 11))},
            {"tle", J::array({a, b})}};
}
using Elements = map<double, J>;
void parseGP(const Sat &s, const string &raw, Elements &out) {
    auto add = [&](J v) {
        Orbit o(v);
        if (s.norad == 37849 && o.epoch >= midnight("2026-12-12"))
            return;
        out[o.epoch] = v;
    };
    if (raw.empty())
        return;
    if (raw[0] == '{' || raw[0] == '[') {
        J j = J::parse(raw);
        if (j.contains("data"))
            j = j.at("data").get<J>();
        if (j.is_object())
            j = J::array({j});
        for (auto &v : j)
            try {
                if (v.contains("tle_line1"))
                    add(tle(s, str(v["tle_line1"]), str(v["tle_line2"])));
                else if (v.contains("epoch") && v.value("id", 0) == s.norad)
                    add(v);
                else if (v.contains("EPOCH")) {
                    auto num = [&](string k) {
                        return v[k].is_string() ? stod(str(v[k])) : v[k].get<double>();
                    };
                    if (num("NORAD_CAT_ID") == s.norad)
                        add({{"id", s.norad},
                             {"epoch", stamp(str(v["EPOCH"]))},
                             {"bstar", num("BSTAR")},
                             {"inc", num("INCLINATION")},
                             {"raan", num("RA_OF_ASC_NODE")},
                             {"ecc", num("ECCENTRICITY")},
                             {"arg", num("ARG_OF_PERICENTER")},
                             {"ma", num("MEAN_ANOMALY")},
                             {"rev", num("MEAN_MOTION")}});
                }
            } catch (exception &) {
            }
    } else {
        auto ls = lines(raw);
        for (size_t i = 1; i < ls.size(); ++i)
            if (ls[i].size() && ls[i][0] == '2')
                try {
                    add(tle(s, ls[i - 1], ls[i]));
                } catch (exception &) {
                }
    }
}
struct Internet {
    HINTERNET h;
    Internet(HINTERNET x) : h(x) {
        if (!h)
            throw runtime_error("WinHTTP " + to_string(GetLastError()));
    }
    ~Internet() { WinHttpCloseHandle(h); }
};
// WinHTTP keeps the request context alive through the final HANDLE_CLOSING callback.
struct Transfer {
    HANDLE ready = CreateEventW(nullptr, FALSE, FALSE, nullptr);
    atomic<DWORD> error = 0, received = 0;
    char buffer[16384];
    ~Transfer() {
        if (ready)
            CloseHandle(ready);
    }
    static void CALLBACK notify(HINTERNET, DWORD_PTR context, DWORD code, void *info, DWORD length) {
        auto *t = (Transfer *)context;
        if (!t)
            return;
        if (code == WINHTTP_CALLBACK_STATUS_HANDLE_CLOSING) {
            delete t;
            return;
        }
        if (code == WINHTTP_CALLBACK_STATUS_REQUEST_ERROR)
            t->error = ((WINHTTP_ASYNC_RESULT *)info)->dwError;
        else if (code == WINHTTP_CALLBACK_STATUS_READ_COMPLETE)
            t->received = length;
        else if (code != WINHTTP_CALLBACK_STATUS_SENDREQUEST_COMPLETE &&
                 code != WINHTTP_CALLBACK_STATUS_HEADERS_AVAILABLE)
            return;
        SetEvent(t->ready);
    }
};
string https(wstring host, wstring path, bool overview, bool lookup=false) {
    auto check = [](BOOL b) {
        if (!b) {
            DWORD e = GetLastError();
            throw runtime_error((e == 12002   ? tr("连接或读取超时", "Timeout")
                                 : e == 12007 ? tr("域名解析失败", "DNS lookup failed")
                                 : e == 12029 ? tr("连接失败", "Cannot connect")
                                 : e == 12175 ? tr("证书验证失败", "TLS validation failed")
                                              : "WinHTTP") +
                                " (" + to_string(e) + ")");
        }
    };
    Internet session = WinHttpOpen(L"SCP/1.1 (satellite collocation)", WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
                                   nullptr, nullptr, WINHTTP_FLAG_ASYNC);
    int ms = timeoutSec * 1000;
    check(WinHttpSetTimeouts(session.h, ms, ms, ms, ms));
    Internet con = WinHttpConnect(session.h, host.c_str(), 443, 0);
    Internet req =
        WinHttpOpenRequest(con.h, L"GET", path.c_str(), nullptr, nullptr, nullptr, WINHTTP_FLAG_SECURE);
    DWORD policy = WINHTTP_OPTION_REDIRECT_POLICY_NEVER;
    check(WinHttpSetOption(req.h, WINHTTP_OPTION_REDIRECT_POLICY, &policy, sizeof(policy)));
    auto deadline = GetTickCount64() + ms;
    auto *t = new Transfer;
    if (!t->ready) {
        delete t;
        throw runtime_error("Event creation failed");
    }
    DWORD_PTR ctx = (DWORD_PTR)t;
    if (WinHttpSetStatusCallback(req.h, Transfer::notify,
                                 WINHTTP_CALLBACK_FLAG_ALL_COMPLETIONS | WINHTTP_CALLBACK_FLAG_HANDLES,
                                 0) == WINHTTP_INVALID_STATUS_CALLBACK ||
        !WinHttpSetOption(req.h, WINHTTP_OPTION_CONTEXT_VALUE, &ctx, sizeof ctx)) {
        delete t;
        throw runtime_error("Network setup failed");
    }
    auto wait = [&](BOOL sent) {
        check(sent);
        while (true) {
            if (exiting || (!lookup && (overview ? configuring.load() : stopping.load())))
                throw runtime_error(tr("已取消", "Cancelled"));
            if (GetTickCount64() >= deadline) {
                SetLastError(ERROR_WINHTTP_TIMEOUT);
                check(FALSE);
            }
            auto state = WaitForSingleObject(t->ready, 100);
            if (state == WAIT_OBJECT_0)
                break;
            if (state == WAIT_FAILED)
                check(FALSE);
        }
        if (t->error) {
            SetLastError(t->error);
            check(FALSE);
        }
    };
    wait(WinHttpSendRequest(req.h, nullptr, 0, nullptr, 0, 0, ctx));
    wait(WinHttpReceiveResponse(req.h, nullptr));
    DWORD code = 0, z = sizeof code;
    check(WinHttpQueryHeaders(req.h, WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER, nullptr, &code, &z,
                              nullptr));
    if (code != 200)
        throw runtime_error("HTTP " + to_string(code));
    string body;
    while (true) {
        wait(WinHttpReadData(req.h, t->buffer, sizeof t->buffer, nullptr));
        if (!t->received)
            break;
        body.append(t->buffer, t->received);
        if (body.size() > 8 * 1024 * 1024)
            throw runtime_error("Oversized GP response");
    }
    return body;
}
mutex gpMutex;
map<string, mutex> fetchLocks;
map<string, Elements> gp;
map<string, double> attempted;
string elementKey(int norad) {
    for (const auto &d : defaults)
        if (d["norad"] == norad) return get(d, "id");
    return "N" + to_string(norad);
}
string elementKey(const string &n) { return elementKey(sats.at(n).norad); }
void loadGP() {
    Lock l(gpMutex);
    gp.clear();
    attempted.clear();
    auto sources = sats;
    // Disabled polar profiles can show cached orbits without becoming forecast or download targets.
    for (const auto &r : profiles) {
        if (get(r, "type") != "polar" || r.at("enabled").get<bool>()) continue;
        int id = r.at("norad").get<int>();
        auto key = elementKey(id);
        sources.try_emplace(key, Sat{key, get(r,"name"), "", id, 0});
    }
    map<string, string> keys;
    for (const auto &[k, s] : sources) {
        auto key = elementKey(s.norad);
        keys.emplace(k, key);
        gp[key];
        fetchLocks.try_emplace(key);
    }
    for (auto &f : fs::directory_iterator(cache)) {
        if (!f.is_regular_file())
            continue;
        auto p = f.path();
        string filename = p.filename().u8string();
        auto stem = p.stem().u8string();
        for (const auto &[k, key] : keys)
            if (filename.rfind(key + "-", 0) == 0 || stem == key || stem == k) {
                try {
                    parseGP(sources.at(k), readFile(p), gp[key]);
                } catch (exception &) {
                }
                break;
            }
    }
}
J nearest(string n, double t, double age) {
    Lock l(gpMutex);
    auto &g = gp[elementKey(n)];
    if (g.empty())
        return nullptr;
    auto i = g.lower_bound(t);
    if (i != g.begin() && (i == g.end() || t - prev(i)->first <= i->first - t))
        --i;
    return abs(i->first - t) <= age * DAY ? i->second : J(nullptr);
}
J obtain(string n, double day, double end, bool overview = false) {
    const string physical=elementKey(n);
    Lock one(fetchLocks.at(physical));
    auto &s = sats.at(n);
    double t = min(day, nowUTC());
    bool old = nowUTC() - t > DAY * 2;
    J good = nearest(n, t, 3);
    string id = to_string(s.norad);
    string key = physical + (old ? iso(t, true) : "current");
    {
        Lock lock(gpMutex);
        if (offline || (!old && !good.is_null() && abs(t - good["epoch"].get<double>()) < 7200) ||
            (good.is_object() && old && abs(t - good["epoch"].get<double>()) <= DAY) ||
            attempted[key] > nowUTC() - (good.is_null() ? 60 : 21600))
            return good;
        attempted[key] = nowUTC();
    }
    for (int tryNo = old ? 1 : 0; tryNo < 2; tryNo++) {
        if (exiting || (overview ? configuring.load() : stopping.load()))
            break;
        string provider = tryNo ? "SatChecker" : "CelesTrak", prefix = s.display + " · " + provider + " · ";
        try {
            say(prefix + tr("正在下载根数", "Downloading elements"));
            double a = t / DAY + 2440587.5 - 3, b = min({end + DAY, t + 28 * DAY, nowUTC()}) / DAY + 2440587.5;
            string body =
                tryNo ? https(L"satchecker.cps.iau.org",
                              wide("/tools/get-tle-data/?id=" + id +
                                   "&id_type=catalog&start_date_jd=" + fmt(a) + "&end_date_jd=" + fmt(b)),
                              overview)
                      : https(L"celestrak.org", wide("/NORAD/elements/gp.php?CATNR=" + id + "&FORMAT=JSON"),
                              overview);
            Elements found;
            parseGP(s, body, found);
            if (found.empty())
                throw runtime_error(tr("未返回有效根数", "No valid elements returned"));
            J rows = J::array();
            for (auto &[ep, v] : found)
                rows.push_back(v);
            saveFile(cache / (physical + "-" + iso(t, true) + "-" + provider + ".json"), rows.dump());
            {
                Lock lock(gpMutex);
                gp[physical].insert(found.begin(), found.end());
            }
            good = nearest(n, t, 3);
            say(prefix + tr("下载成功", "Downloaded") + " · " + to_string(found.size()));
            if (!good.is_null())
                break;
        } catch (exception &e) {
            say(prefix + tr("下载失败", "Download failed") + " · " + e.what());
        }
    }
    return good;
}
