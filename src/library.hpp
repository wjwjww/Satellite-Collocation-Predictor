#pragma once
#include "crossings.hpp"
#include "geo.hpp"
#include <condition_variable>
#include <memory>
string csvQuote(string s) {
    if (s.find_first_of("\"\r\n,") == string::npos)
        return s;
    string o = "\"";
    for (char c : s) {
        o += c;
        if (c == '"')
            o += '"';
    }
    return o + "\"";
}
string value(const J &j) {
    return j.is_null() ? "" : j.is_string() ? str(j) : j.dump();
}
string csvHeader(bool polar, bool english) {
    string csv = "\xef\xbb\xbf";
    csv += polar ? (english ? "Satellite 1,Satellite 2,Type,Pass 1 UTC,Pass 2 UTC,Window 1 start UTC,Window 1 "
                              "end UTC,Window 2 start UTC,Window 2 end UTC,Window method,Offset (s),Direction "
                              "1,Direction 2,Latitude,Longitude,Angle (deg),Event ID"
                            : "卫星1,卫星2,交叉类型,卫星1过境UTC,卫星2过境UTC,卫星1窗口开始UTC,"
                              "卫星1窗口结束UTC,卫星2窗口开始UTC,卫星2窗口结束UTC,窗口说明,时差秒,卫星1轨向,"
                              "卫星2轨向,纬度,经度,交角度,事件编号")
                 : english
                 ? "Polar satellite,GEO satellite,GEO instrument,Polar pass UTC,Estimated GEO UTC,"
                   "Polar window start UTC,Polar window end UTC,Estimated GEO window start UTC,Estimated GEO window end UTC,"
                   "Estimated GEO scan count,GEO minus polar (s),Region,Scan row,Scan column,Scan cycle UTC,"
                   "GEO zenith (deg),Latitude,Longitude,Direction,Epoch UTC,Previous result,Model,Sample interval (s),"
                   "Max offset (s),Max zenith (deg)"
                 : "极轨卫星,静轨卫星,静轨仪器,极轨时刻UTC,静轨估计时刻UTC,极轨窗口开始UTC,"
                   "极轨窗口结束UTC,静轨估计窗口开始UTC,静轨估计窗口结束UTC,静轨估计扫描时刻数,静轨减极轨秒,"
                   "区域,估计扫描行,估计扫描列,扫描轮次开始UTC,静轨天顶角度,纬度,经度,轨向,根数历元UTC,"
                   "沿用旧结果,标称模型,采样秒,时差上限秒,天顶角上限度";
    return csv + "\r\n";
}
string csvSat(const J &e, string field) {
    auto k=str(e.at(field));
    return sats.count(k) && sats.at(k).custom ? sats.at(k).display : k;
}
string makeCSV(const J &events, bool polar, bool english) {
    string csv = csvHeader(polar, english);
    map<string, const J *> best;
    auto seg = [](const J &e) { return get(e, "dataset") + get(e, "segment_id"); };
    for (auto &e : events)
        if (e.contains("segment_id")) {
            auto &q = best[seg(e)];
            if (!q || e["distance_km"] < (*q)["distance_km"] ||
                (e["distance_km"] == (*q)["distance_km"] &&
                 abs(e["time_difference_seconds"].get<double>()) <
                     abs((*q)["time_difference_seconds"].get<double>())))
                q = &e;
        }
    for (auto &e : events) {
        Strs fields;
        if (polar) {
            bool x = e["mode"] == "SNOX";
            if (x && best[seg(e)] != &e)
                continue;
            auto &w = e["coarse_window"], &pos = e["intersection_position"];
            string method = x ? (english ? "Continuous near-overlap" : "连续近重叠轨段")
                            : w["hemisphere_cutoff_applied"] == true
                                ? (english ? "FOV screening (split at the equator)"
                                           : "视场几何初筛（连续候选，按赤道分段）")
                                : (english ? "FOV screening" : "视场几何初筛");
            auto dir = [&](string k) {
                return e[k] == "ASCENDING" ? (english ? "Ascending" : "升轨")
                                           : (english ? "Descending" : "降轨");
            };
            fields = {csvSat(e,"source_platform"),
                      csvSat(e,"target_platform"),
                      x ? "SNO-X" : "SNO",
                      str(e["source_time"]),
                      str(e["target_time"]),
                      str(w["source"]["start_utc"]),
                      str(w["source"]["end_utc"]),
                      str(w["target"]["start_utc"]),
                      str(w["target"]["end_utc"]),
                      method,
                      value(e["time_difference_seconds"]),
                      dir("source_direction"),
                      dir("target_direction"),
                      value(pos["latitude"]),
                      value(pos["longitude"]),
                      value(e["track_angle_degrees"]),
                      str(e["id"])};
        } else {
            for (string k : {"platform",
                             "geo_platform",
                             "geo_instrument",
                             "polar_utc",
                             "geo_utc",
                             "start_utc",
                             "end_utc",
                             "geo_window_start_utc",
                             "geo_window_end_utc",
                             "geo_scan_count",
                             "delta_s",
                             "region",
                             "scan_row",
                             "scan_col",
                             "cycle_utc",
                             "zenith",
                             "lat",
                             "lon",
                             "direction",
                             "epoch",
                             "retained",
                             "model",
                             "sample_seconds",
                             "max_time_seconds",
                             "max_zenith_deg"}) {
                string field = k == "retained" ? "0" : e.contains(k) ? value(e[k]) : "";
                if (k=="platform")field=csvSat(e,k);
                if (english && k == "direction") {
                    if (field == "升轨")
                        field = "Ascending";
                    else if (field == "降轨")
                        field = "Descending";
                }
                if (english && k == "region" && field == "中国区")
                    field = "China";
                fields.push_back(field);
            }
        }
        for (size_t i = 0; i < fields.size(); i++) {
            if (i)
                csv += ",";
            csv += csvQuote(fields[i]);
        }
        csv += "\r\n";
    }
    return csv;
}
struct Stat {
    int count = -1, x = 0;
};
using Index = map<string, map<string, Stat>>;
mutex indexMutex, workerMutex;
Index library;
thread worker;

Path recordPath(const Pair &p, string d) {
    return archiveDir / p.key() / (d + ".scp");
}
Path csvPath(const Pair &p, string d) {
    return output / p.key() / (d + ".csv");
}
Index snapshot() {
    Lock l(indexMutex);
    return library;
}
Stat statusOf(const Index &i, const Pair &p, string d) {
    int disabled = p.excluded(d);
    if (disabled)
        return {disabled};
    auto it = i.find(p.key());
    if (it == i.end() || !it->second.count(d))
        return {};
    return it->second.at(d);
}
J readRecord(const Pair &p, string d);
void indexLibrary() {
    Index temp;
    for (auto &p : pairsList) {
        Path base = archiveDir / p.key();
        if (!fs::exists(base))
            continue;
        for (auto &f : fs::directory_iterator(base)) {
            if (f.path().extension() != ".scp")
                continue;
            string d = f.path().stem().u8string();
            try {
                double day = midnight(d);
                if (p.excluded(d)) continue;
                ifstream stream(f.path(), ios::binary);
                int header[4] = {};
                stream.read((char *)header, sizeof header);
                if (!stream || header[0] != 0x31504353 || header[3] + 16 != f.file_size())
                    continue;
                // Earlier AHI archives could span both sides of a handover.
                if (header[1] > 0 && !p.polar()) {
                    for (const auto &[start, end] : sats.at(p.b).service) {
                        if ((start > day && start < day + DAY) || (end > day && end < day + DAY)) {
                            header[1] = int(readRecord(p, d).at("events").size());
                            break;
                        }
                    }
                }
                temp[p.key()][d] = {header[1], header[2]};
            } catch (exception &) {
            }
        }
    }
    Lock l(indexMutex);
    library.swap(temp);
}
J readRecord(const Pair &p, string d) {
    midnight(d);
    auto raw = readFile(recordPath(p, d));
    if (raw.size() < 17)
        throw runtime_error("Invalid record");
    auto record=J::from_cbor(raw.begin() + 16, raw.end());
    if (!p.polar() && !sats.at(p.b).service.empty()) {
        const auto &geo = sats.at(p.b);
        auto &events = record.at("events");
        events.erase(remove_if(events.begin(), events.end(), [&](const J &e) {
            auto start = stamp(get(e, "geo_window_start_utc"));
            return !geo.covers(start, start + geo.period);
        }), events.end());
    }
    for(auto &event:record.at("events")) {
        event.erase("geometry_only");
        if(!p.polar())event.erase("instrument");
    }
    return record;
}
void writeRecord(const Pair &p, string d, J data, int count, int snox) {
    auto raw = J::to_cbor(data);
    int header[] = {0x31504353, count, snox, int(raw.size())};
    string file((char *)header, 16);
    file.append((char *)raw.data(), raw.size());
    saveFile(recordPath(p, d), file);
    Lock l(indexMutex);
    library[p.key()][d] = {count, snox};
}
bool chosen(const Pair &p, const J &args) {
    auto mode = get(args, "mode", "all"), sat = get(args, "satellite"), pair = get(args, "pair");
    return p.has(sat) && (pair.empty() || p.key() == pair || p.name() == pair) &&
           (mode == "all" || mode == p.kind || (mode == "geo" && !p.polar()));
}
// Re-export only a missing file or an untouched export in the other language.
void syncDailyCSV(const Pair &p, const string &d, bool english, bool gapsOnly) {
    auto path = csvPath(p, d);
    bool exists = fs::exists(path);
    if (exists) {
        if (gapsOnly)
            return;
        ifstream file(path, ios::binary);
        if (!file)
            throw runtime_error("Cannot open " + path.u8string());
        const auto other = csvHeader(p.polar(), !english);
        string prefix(other.size(), '\0');
        if (!file.read(prefix.data(), prefix.size()) || prefix != other)
            return;
    }
    auto record = readRecord(p, d);
    const auto &events = record.at("events");
    auto csv = makeCSV(events, p.polar(), english);
    if (exists && readFile(path) != makeCSV(events, p.polar(), !english)) {
        say(d + " · " + p.key() + tr(" · 保留已修改的 CSV", " · Kept edited CSV"));
        return;
    }
    saveFile(path, csv);
    if (!exists)
        say(d + " · " + p.key() + tr(" · 已恢复 CSV", " · Restored CSV"));
}
void runJob(J args, bool english = en.load(), bool gapsOnly = false) {
    int incomplete = 0, done = 0, skipped = 0, retired = 0;
    string result = "COMPLETE";
    try {
        auto range = dates(str(args.at("start")), str(args.at("end")));
        auto prior = snapshot();
        {
            Lock lock(jobMutex);
            job = {{"status", "RUNNING"}, {"started", iso(nowUTC())}, {"days", range.size()}, {"completed", 0}};
        }
        say(tr("预报范围", "Forecast dates") + " · " + range.front() + " — " + range.back() + " UTC");
        say("CSV · " + output.u8string());
        for (string d : range) {
            checkpoint();
            double day = midnight(d);
            vector<Pair> tasks;
            set<string> needed;
            {
                Lock l(jobMutex);
                job["current"] = d;
            }
            for (auto &p : pairsList)
                if (chosen(p, args)) {
                    int count = statusOf(prior, p, d).count;
                    if (count == -5 || count == -3) {
                        retired++;
                        continue;
                    }
                    if (count >= 0) {
                        if (count > 0)
                            try {
                                syncDailyCSV(p, d, english, gapsOnly);
                            } catch (exception &e) {
                                say(e.what());
                                incomplete++;
                            }
                        skipped++;
                        continue;
                    }
                    tasks.push_back(p);
                    needed.insert(p.a);
                    if (p.polar())
                        needed.insert(p.b);
                }
            if (!tasks.empty())
                say(d + " · " + to_string(tasks.size()) + tr(" 组待计算", " pairs pending"));
            map<string, shared_ptr<Track>> tracks;
            vector<string> ids(needed.begin(), needed.end());
            atomic<unsigned> which = 0;
            mutex trackLock;
            auto prepare = [&]() {
                while (!stopping && !exiting) {
                    unsigned index = which.fetch_add(1);
                    if (index >= ids.size())
                        break;
                    auto &k = ids[index];
                    try {
                        J e = obtain(k, day, midnight(range.back()));
                        if (e.is_null())
                            throw runtime_error(tr("缺少同期根数", "Missing contemporaneous elements"));
                        say(k + tr(" · 根数历元 ", " · Epoch ") + iso(e["epoch"]));
                        auto track = make_shared<Track>(e, day);
                        Lock l(trackLock);
                        tracks.emplace(k, std::move(track));
                    } catch (exception &e) {
                        if (!stopping && !exiting)
                            say(k + " · " + e.what());
                    }
                }
            };
            vector<thread> loaders;
            for (size_t j = 1; j < min<size_t>(3, ids.size()); ++j)
                try {
                    loaders.emplace_back(prepare);
                } catch (...) {
                    break;
                }
            prepare();
            for (auto &t : loaders)
                t.join();
            checkpoint();
            atomic<unsigned> next = 0;
            atomic<int> ok = 0, fail = 0;
            auto task = [&]() {
                for (;;) {
                    auto i = next.fetch_add(1);
                    if (i >= tasks.size() || stopping || exiting)
                        return;
                    const Pair &p = tasks[i];
                    string label = d + " · " + sats.at(p.a).display + " × " + sats.at(p.b).display + (p.polar() ? "" : " / "+sats.at(p.b).instrument);
                    try {
                        if (!tracks.count(p.a) || (p.polar() && !tracks.count(p.b)))
                            throw runtime_error(tr("根数不可用", "Missing elements"));
                        auto &a = *tracks.at(p.a);
                        J elements = {{p.a, a.orb.elem}}, events;
                        if (p.polar()) {
                            auto &b = *tracks.at(p.b);
                            elements[p.b] = b.orb.elem;
                            events = polar(p, a, b);
                        } else
                            events = geoEvents(p, a);
                        checkpoint();
                        int nx = 0;
                        for (auto &e : events)
                            if (e.contains("segment_id"))
                                nx++;
                        writeRecord(p, d, {{"elements", elements}, {"events", events}}, events.size(), nx);
                        if (events.size())
                            saveFile(csvPath(p, d), makeCSV(events, p.polar(), english));
                        say(label + " · " + to_string(events.size()) + tr(" 项", " events"));
                        ok++;
                    } catch (exception &e) {
                        if (stopping || exiting)
                            return;
                        try {
                            if (!fs::exists(recordPath(p, d)))
                                writeRecord(p, d, J{{"error", e.what()}}, -2, 0);
                        } catch (...) {
                        }
                        say(label + tr(" · 失败 · ", " · Failed · ") + e.what());
                        fail++;
                    }
                }
            };
            vector<thread> pool;
            for (unsigned i = 1; i < min({4u, thread::hardware_concurrency(), unsigned(tasks.size())}); i++)
                try {
                    pool.emplace_back(task);
                } catch (...) {
                    break;
                }
            task();
            for (auto &t : pool)
                t.join();
            checkpoint();
            done += ok;
            incomplete += fail;
            Lock l(jobMutex);
            job["completed"] = job["completed"].get<int>() + 1;
        }
        if (incomplete)
            result = "PARTIAL";
        say(tr("完成 ", "Completed ") + to_string(done) + tr(" 组 · 已跳过 ", " pairs · Skipped ") +
            to_string(skipped) + tr(" · 不适用 ", " · Ineligible ") + to_string(retired) +
            tr(" · 失败 ", " · Failed ") + to_string(incomplete));
    } catch (exception &e) {
        result = stopping ? "CANCELLED" : "UPDATE_FAILED";
        say(stopping ? tr("已停止计算，保留已完成结果", "Stopped. Saved results retained") : e.what());
    }
    {
        Lock l(jobMutex);
        job["status"] = result;
        job["finished"] = iso(nowUTC());
    }
    busy = false;
    if (panel)
        PostMessage(panel, WM_APP + 2, 0, 0);
}
string launch(J args, bool gapsOnly) {
    Lock l(workerMutex);
    if (busy || configuring || exiting)
        return "busy";
    auto period = dates(str(args.at("start")), str(args.at("end")));
    if (gapsOnly) {
        auto lib = snapshot();
        bool gaps = false;
        for (auto &p : pairsList)
            if (chosen(p, args))
                for (auto &d : period) {
                    int state = statusOf(lib, p, d).count;
                    if (state == -1 || state == -2)
                        gaps = true;
                }
        if (!gaps)
            return "complete";
    }
    if (worker.joinable())
        worker.join();
    stopping = false;
    busy = true;
    if (panel)
        PostMessage(panel, WM_APP + 2, 0, 0);
    try {
        const auto lang = get(args, "lang");
        const bool english = lang == "en" || (lang != "zh" && en.load());
        worker = thread(runJob, std::move(args), english, gapsOnly);
    } catch (...) {
        busy = false;
        throw;
    }
    return "started";
}
