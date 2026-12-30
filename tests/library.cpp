#include "api.hpp"

void requireTest(bool condition, const string &message) {
    if (!condition)
        throw runtime_error(message);
}

int main() {
    root = fs::absolute("package");
    config();
    offline = true;
    auto testRoot = fs::absolute("tests/result") / ("csv-" + to_string(GetCurrentProcessId()) + "-" + to_string(GetTickCount64()));
    requireTest(fs::create_directories(testRoot), "Use a fresh test folder");
    paths("tests/cache", testRoot);
    loadGP();
    indexLibrary();
    const string day = "2026-11-19";
    J args = {{"start", day}, {"end", day}};
    auto run = [&](bool gapsOnly) {
        requireTest(launch(args, gapsOnly) == "started", "Did not start");
        worker.join();
        requireTest(job["status"] == "COMPLETE", "Provide all nine November TLE files in tests/cache");
    };
    // A browser may use a different language from its desktop host.
    en = false;
    args["lang"] = "en";
    run(true);
    requireTest(launch(args, true) == "complete", "Repeated backfill should skip completed work");
    auto lib = snapshot();
    map<Path, fs::file_time_type> archives;
    map<Path, string> english;
    int polarCount = 0, geoCount = 0;
    for (const auto &p : pairsList) {
        auto record = recordPath(p, day), csv = csvPath(p, day);
        archives[record] = fs::last_write_time(record);
        if (!statusOf(lib, p, day).count) {
            requireTest(!fs::exists(csv), "Empty CSV");
            continue;
        }
        english[csv] = readFile(csv);
        requireTest(english[csv].find(csvHeader(p.polar(), true)) == 0, "Expected English CSV");
        (p.polar() ? polarCount : geoCount)++;
    }
    requireTest(polarCount && geoCount, "Missing polar or GEO fixtures");
    args.erase("lang");
    run(false);
    for (const auto &p : pairsList) {
        auto csv = csvPath(p, day);
        if (english.count(csv))
            requireTest(readFile(csv).find(csvHeader(p.polar(), false)) == 0, "Expected Chinese CSV");
    }
    const auto edited = english.begin()->first;
    const auto missing = english.rbegin()->first;
    const string custom = readFile(edited) + "manual edit\r\n";
    saveFile(edited, custom);
    fs::rename(missing, testRoot / "saved-copy.csv");
    en = true;
    run(false);
    map<Path, fs::file_time_type> times;
    for (const auto &[path, expected] : english) {
        requireTest(readFile(path) == (path == edited ? custom : expected), "CSV restore or edit protection");
        times[path] = fs::last_write_time(path);
    }
    run(false);
    for (const auto &[path, t] : times)
        requireTest(fs::last_write_time(path) == t, "Unexpected CSV rewrite");
    for (const auto &[path, t] : archives)
        requireTest(fs::last_write_time(path) == t, "Unexpected forecast recomputation");
    cout << polarCount << " polar, " << geoCount << " GEO, language and archive checks passed\n";
}
