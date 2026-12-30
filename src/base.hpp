#pragma once
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#define UNICODE
#define _UNICODE
#include <winsock2.h>
#include <windows.h>
#include <ws2tcpip.h>
#include <commctrl.h>
#include <shlobj.h>
#include <shellapi.h>
#include <winhttp.h>
#include <bcrypt.h>
#include <filesystem>
#include <fstream>
#include <thread>
#include <mutex>
#include <atomic>
#include <chrono>
#include <set>
#include <array>
#include <queue>
#include <sstream>
#include <iomanip>
#include <cmath>
#include "../vendor/json.hpp"
#include "../vendor/SGP4.h"
using namespace std;
namespace fs = std::filesystem;
using J = nlohmann::json;
using Path = fs::path;
using Strs = vector<string>;
using Lock = lock_guard<mutex>;
constexpr double PI = 3.141592653589793, deg = PI / 180, R = 6371, DAY = 86400;
string str(const J &j) {
    return j.get<string>();
}
string get(const J &j, string k, string fallback = "") {
    return j.contains(k) && j[k].is_string() ? str(j[k]) : fallback;
}
wstring wide(string s) {
    return fs::u8path(s).wstring();
}
string narrow(wstring s) {
    return Path(s).u8string();
}
string low(string s) {
    for (char &c : s)
        if (c >= 'A' && c <= 'Z')
            c += 32;
    return s;
}
string fmt(double n, int d = 6) {
    ostringstream a;
    a << fixed << setprecision(d) << n;
    return a.str();
}
string trim(string s) {
    auto a = s.find_first_not_of(" \t\r\n");
    return a == string::npos ? "" : s.substr(a, s.find_last_not_of(" \r\n\t") - a + 1);
}
Strs lines(const string &s, char sep = '\n') {
    istringstream in(s);
    Strs v;
    string x;
    while (getline(in, x, sep))
        v.push_back(trim(x));
    return v;
}
string readFile(Path p) {
    ifstream f(p, ios::binary);
    if (!f)
        throw runtime_error("Cannot open " + p.u8string());
    f.seekg(0, ios::end);
    auto n = f.tellg();
    if (n < 0 || n > 128 * 1024 * 1024)
        throw runtime_error("File size");
    string s(size_t(n), '\0');
    f.seekg(0);
    if (!f.read(s.data(), n))
        throw runtime_error("Read failed");
    return s;
}
void saveFile(Path p, const string &v) {
    fs::create_directories(p.parent_path());
    Path tmp = p;
    tmp += L".tmp." + to_wstring(GetCurrentProcessId()) + L"." + to_wstring(GetCurrentThreadId());
    ofstream f(tmp, ios::binary | ios::trunc);
    f.write(v.data(), v.size());
    f.close();
    if (!f || !MoveFileExW(tmp.c_str(), p.c_str(), MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH)) {
        DeleteFileW(tmp.c_str());
        throw runtime_error("Cannot save " + p.u8string());
    }
}
double nowUTC() {
    return time(nullptr);
}
string iso(double t, bool day = false) {
    long long u = llround(t * 1e6);
    time_t s = u / 1000000;
    int us = int(u % 1000000);
    if (us < 0) {
        us += 1000000;
        --s;
    }
    tm x{};
    gmtime_s(&x, &s);
    char buf[64];
    strftime(buf, 64, day ? "%Y-%m-%d" : "%Y-%m-%dT%H:%M:%S", &x);
    if (day)
        return buf;
    return string(buf) + (us ? "." + to_string(1000000 + us).substr(1) : "") + "Z";
}
double midnight(string s) {
    if (s.size() != 10 || s[4] != '-' || s[7] != '-')
        throw runtime_error("Invalid date");
    tm t{};
    t.tm_year = stoi(s.substr(0, 4)) - 1900;
    t.tm_mon = stoi(s.substr(5, 2)) - 1;
    t.tm_mday = stoi(s.substr(8));
    double r = _mkgmtime64(&t);
    if (iso(r, true) != s)
        throw runtime_error("Invalid UTC date");
    return r;
}
double stamp(string s) {
    return midnight(s.substr(0, 10)) +
           (s.size() > 18 ? stoi(s.substr(11, 2)) * 3600 + stoi(s.substr(14, 2)) * 60 + stod(s.substr(17)) : 0);
}
string today() {
    return iso(nowUTC(), true);
}
Strs dates(string a, string b) {
    double t = midnight(a), e = midnight(b);
    if (e < t || e - t >= 366 * DAY || b > iso(nowUTC() + 6 * DAY, true))
        throw runtime_error("Invalid range (1–366 UTC days, up to 6 days ahead)");
    Strs out;
    for (; t <= e; t += DAY)
        out.push_back(iso(t, true));
    return out;
}
Path root, cache, output, archiveDir;
int port = 0, preferred = 8767, timeoutSec = 12;
atomic<bool> configuring = false;
atomic<bool> stopping = false, busy = false, exiting = false, en = true;
bool offline = false;
string tr(string cn, string eng) {
    return en ? eng : cn;
}
mutex jobMutex;
J job = {{"status", "IDLE"}};
HWND panel = nullptr;
void say(string s) {
    if (panel) {
        auto p = new string(std::move(s));
        if (!PostMessage(panel, WM_APP + 1, 0, (LPARAM)p))
            delete p;
    } else {
        printf("%s\n", s.c_str());
        fflush(stdout);
    }
}
void checkpoint() {
    if (stopping || exiting)
        throw runtime_error("CANCELLED");
}
struct Sat {
    string id, display, instrument;
    int norad;
    double width;
};
struct Pair {
    string a, b, kind;
    string key() const { return a + "_" + b; }
    string name() const { return low(a + "-" + b); }
    string dataset() const { return "pair-" + name(); }
    bool polar() const { return kind == "polar"; }
    bool has(string n) const { return n.empty() || n == "ALL" || n == a || n == b; }
    int excluded(string d) const {
        if (has("SNPP") && d >= "2026-12-12")
            return -5;
        if ((kind == "irs" && d < "2026-07-15") || (kind == "giirs" && d < "2024-03-05"))
            return -3;
        return 0;
    }
};
map<string, Sat> sats;
Strs names;
vector<Pair> pairsList;
vector<double> dut;
void config() {
    auto list = J::parse(readFile(root / "satellites.json"));
    set<int> ids;
    for (auto &v : list) {
        if (!v.value("enabled", true))
            continue;
        string k = str(v.at("id"));
        int n = v.at("norad");
        double w = v.at("width_km");
        if (k.empty() || k.size() > 20 ||
            k.find_first_not_of("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789") != string::npos || sats.count(k) ||
            k == "ALL" || k == "FY4B" || k == "MTGS1" || n <= 0 || !ids.insert(n).second ||
            !(w > 0 && w < 6300))
            throw runtime_error("Invalid satellite profile: " + k);
        names.push_back(k);
        sats[k] = {k, v.value("name", k), str(v.at("instrument")), n, w};
    }
    if (names.empty())
        throw runtime_error("No enabled satellite");
    for (auto &a : names) {
        for (auto &b : names)
            if (a < b)
                pairsList.push_back({a, b, "polar"});
        pairsList.push_back({a, "FY4B", "giirs"});
        pairsList.push_back({a, "MTGS1", "irs"});
    }
    sats["FY4B"] = {"FY4B", "FY-4B", "GIIRS", 48808, 0};
    sats["MTGS1"] = {"MTGS1", "MTG-S1", "IRS", 64723, 0};
    dut = J::parse(readFile(root / "assets/dut1.json")).get<vector<double>>();
}
Path defaultCache() {
    return root / L"OrbitElements";
}
Path defaultOut() {
    return root / L"ForecastResults";
}
void paths(Path c, Path o) {
    cache = c.empty() ? defaultCache() : fs::absolute(c).lexically_normal();
    output = o.empty() ? defaultOut() : fs::absolute(o).lexically_normal();
    archiveDir = output / ".scp";
    for (auto path : {cache, output}) {
        if (!path.is_absolute() || path == path.root_path())
            throw runtime_error("Use a separate data folder");
        auto real = fs::weakly_canonical(path);
        for (auto dir = real; !dir.empty() && dir != dir.root_path(); dir = dir.parent_path()) {
            string n = low(dir.filename().u8string());
            if (n == "satellite-orbit-windows" || n == "satellite-orbit-v2" ||
                fs::exists(dir / "files/runner.py"))
                throw runtime_error("Use a folder outside earlier installations");
        }
    }
    if (_wcsicmp(cache.c_str(), output.c_str()) == 0)
        throw runtime_error("Choose distinct folders");
    fs::create_directories(cache);
    fs::create_directories(archiveDir);
    SetFileAttributesW(archiveDir.c_str(), FILE_ATTRIBUTE_HIDDEN);
}
bool validPort(int p) {
    static const set<int> blocked = {1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000,
                                     6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080};
    return p >= 1024 && p <= 65535 && !blocked.count(p);
}
string startupWarning;
// Only migrate defaults in an installed copy. Never merge folders or replace a destination.
Path dataFolder(const Path &configured, const Path &target, const wchar_t *oldName, bool migrate) {
    if (!configured.empty())
        return configured;
    const Path old = root / oldName;
    if (fs::exists(target) || !fs::is_directory(old) || !fs::exists(root / ".scp-research-install"))
        return target;
    // A custom path may point inside either former default folder.
    if (migrate && !(GetFileAttributesW(old.c_str()) & FILE_ATTRIBUTE_REPARSE_POINT) &&
        MoveFileW(old.c_str(), target.c_str()))
        return target;
    return old;
}
void prefs() {
    try {
        J a = J::object();
        if (fs::exists(root / "settings.json"))
            a = J::parse(readFile(root / "settings.json"));
        en = a.value("english", true);
        timeoutSec = clamp(a.value("timeout", 12), 5, 120);
        preferred = a.value("port", 8767);
        if (!validPort(preferred))
            preferred = 8767;
        auto c = fs::u8path(get(a, "elements")), o = fs::u8path(get(a, "results"));
        const bool migrate = c.empty() && o.empty();
        paths(dataFolder(c, defaultCache(), L"轨道根数", migrate),
              dataFolder(o, defaultOut(), L"预报结果", migrate));
    } catch (exception &) {
        preferred = 8767;
        timeoutSec = 12;
        paths({}, {});
        startupWarning =
            tr("设置或目录不可用，本次使用安装目录。请检查设置。",
               "Settings or folders unavailable. Using installation folder for this session. Check Settings.");
    }
}
void savePrefs() {
    J v = {{"english", bool(en)},
           {"timeout", timeoutSec},
           {"port", preferred},
           {"elements", cache == defaultCache() ? "" : cache.u8string()},
           {"results", output == defaultOut() ? "" : output.u8string()}};
    saveFile(root / "settings.json", v.dump(2));
}
