#pragma once
#include "library.hpp"
string token;
J rangeStatus() {
    Lock lock(jobMutex);
    J v = job;
    v["active"] = bool(busy);
    return v;
}
J polarOrbit(int norad) {
    bool retired = norad == 37849 && today() >= "2026-12-12";
    J card = {{"norad_id", norad}, {"retired", retired}, {"retired_on", "2026-12-12"}};
    J el;
    {
        Lock l(gpMutex);
        auto &g = gp[elementKey(norad)];
        auto it = retired ? g.lower_bound(midnight("2026-11-02")) : g.end();
        if (it != g.begin())
            el = prev(it)->second;
        else if (!g.empty())
            el = g.rbegin()->second;
    }
    if (!el.empty())
        try {
            Orbit orb(el);
            double lo = 1e8, hi = 0, start = orb.epoch;
            J passes = J::array();
            double tw = 0, daylight = 0;
            int nday = 0;
            double old = orb.at(start).q.z;
            for (int i = 0; i <= 86400; i += 60) {
                auto x = orb.at(start + i);
                lo = min(lo, x.h);
                hi = max(hi, x.h);
                if (x.q.z * old < 0) {
                    double t = start + i - 60 * x.q.z / (x.q.z - old);
                    double hr = fmod(t / 3600 + lon(orb.at(t).q) / 15 + 24, 24);
                    tw += min(abs(hr - 6), abs(hr - 18));
                    if (hr > 6 && hr < 18) {
                        daylight += hr;
                        nday++;
                    }
                    passes.push_back(
                        {{"direction", old < 0 ? "ASCENDING" : "DESCENDING"}, {"local_solar_hour", hr}});
                }
                old = x.q.z;
            }
            card.update({{"period_minutes", 1440 / el["rev"].get<double>()},
                         {"inclination_degrees", el["inc"]},
                         {"height_km", {{"minimum", lo}, {"maximum", hi}}},
                         {"epoch_utc", iso(start)},
                         {"computed_start_utc", iso(start)},
                         {"overview_cached", nowUTC() - start > 3 * DAY},
                         {"equator_passes", passes},
                         {"orbit_type", passes.empty()                 ? "极轨卫星"
                                        : tw < passes.size()           ? "晨昏轨道"
                                        : nday && daylight / nday < 12 ? "上午星"
                                                                       : "下午星"}});
        } catch (exception &) {
        }
    return card;
}
J overviewPolar() {
    J out = J::array();
    for (auto &k : names) {
        const auto &s = sats.at(k);
        auto card = polarOrbit(s.norad);
        card["platform"] = k;
        card["width_km"] = s.width;
        out.push_back(std::move(card));
    }
    return out;
}
thread geoWorker;
mutex geoMutex;
atomic<bool> fetching = false;
double geoChecked = 0;
J satelliteView() {
    Lock l(geoMutex);
    double t = nowUTC();
    if (!offline && !fetching && t - geoChecked > 21600 && !exiting) {
        if (geoWorker.joinable())
            geoWorker.join();
        fetching = true;
        geoChecked = t;
        geoWorker = thread([t]() {
            Strs list = geoNames;
            for (auto &n : names) {
                bool retired = isNpp(n) && today() >= "2026-12-12";
                if (nearest(n, retired ? midnight("2026-10-31") : t, retired ? 2 : 3).is_null())
                    list.push_back(n);
            }
            for (auto &k : list)
                try {
                    if (exiting || configuring || busy)
                        break;
                    double at = isNpp(k) && today() >= "2026-12-12" ? midnight("2026-10-31") : t;
                    obtain(k, at, at, true);
                } catch (exception &e) {
                    say(e.what());
                }
            fetching = false;
        });
    }
    J geo = J::array();
    for (string k : geoNames) {
        auto &s = sats.at(k);
        double nominal = s.slot;
        J row = {{"channel", s.channel},
                 {"platform", s.display},
                 {"instrument", s.instrument},
                 {"norad_id", s.norad},
                 {"nominal_lon", nominal},
                 {"disk_period", s.diskSince.empty()?0:s.period},
                 {"provider", "cache"},
                 {"loading", bool(fetching)}};
        auto el = nearest(k, t, 1e6);
        if (!el.empty())
            try {
                Orbit orb(el);
                bool old = abs(orb.epoch - t) > 3 * DAY;
                double at = old ? orb.epoch : t;
                auto a = orb.at(at);
                double diff = remainder(lon(a.q) - nominal, 360.);
                row.update({{"lon", lon(a.q)},
                            {"lat", lat(a.q)},
                            {"delta_lon", diff},
                            {"delta_lat", lat(a.q)},
                            {"height_km", a.h},
                            {"inclination_deg", el["inc"]},
                            {"offset_km", R * acos(clamp(cos(lat(a.q) * deg) * cos(diff * deg), -1., 1.))},
                            {"historical", old},
                            {"epoch_utc", iso(orb.epoch)},
                            {"asof_utc", iso(at)}});
            } catch (exception &) {
            }
        geo.push_back(row);
    }
    return {{"geo", geo}, {"polar", overviewPolar()}};
}
J records(J q) {
    auto lib = snapshot();
    string lo = today(), hi;
    for (auto &[k, days] : lib)
        if (!days.empty()) {
            lo = min(lo, days.begin()->first);
            hi = max(hi, days.rbegin()->first);
        }
    if (hi.empty())
        hi = today();
    lo = max(lo, iso(midnight(hi) - 365 * DAY, true));
    auto range = dates(get(q, "start", lo), get(q, "end", hi));
    J rows = J::array();
    for (auto &p : pairsList) {
        vector<int> counts;
        for (auto &d : range)
            counts.push_back(statusOf(lib, p, d).count);
        rows.push_back({{"source", p.a}, {"target", p.b}, {"kind", p.kind}, {"id", p.key()}, {"days", counts}});
    }
    return {{"dates", range},       {"rows", rows},         {"satellites", names},
            {"active", bool(busy)}, {"session", token}};
}
// UTC day boundaries also bound the working set, even for a year-long selection.
J queryPolar(const J &q, bool csv = false, string *exportBuf = nullptr) {
    auto lib = snapshot();
    bool emptyLib = lib.empty();
    J options = J::array(), timeline = J::array(), visible = J::array(), tail = J::array();
    auto range = dates(get(q, "start_date", today()), get(q, "end_date", today()));
    string sat = get(q, "satellite"), pair = get(q, "pair"), mode = get(q, "mode");
    double from = stod(get(q, "from_s", "-1e12")), until = stod(get(q, "until_s", "1e12")),
           lag = stod(get(q, "max_lag", "900"));
    bool inactive = true, pending = false, english = get(q, "lang") == "en";
    set<string> ready;
    int size = clamp(stoi(get(q, "size", "60")), 1, 200), page = max(0, stoi(get(q, "page", "0"))), i = 0;
    vector<Pair> selected;
    for (auto &p : pairsList)
        if (p.polar()) {
            options.push_back({{"source_platform", p.a}, {"target_platform", p.b}, {"id", p.name()}});
            if (!p.has(sat) || (!pair.empty() && p.name() != pair))
                continue;
            selected.push_back(p);
            for (auto &[d, st] : lib[p.key()])
                if (st.count >= 0)
                    ready.insert(d);
        }
    if (exportBuf)
        *exportBuf = makeCSV(J::array(), true, english);
    for (auto &d : range) {
        if (exiting)
            throw runtime_error("Closing");
        J events = J::array();
        for (auto &p : selected) {
            if (p.excluded(d))
                continue;
            inactive = false;
            auto st = statusOf(lib, p, d);
            if (st.count < 0) {
                pending = true;
                continue;
            }
            if (!st.count)
                continue;
            J data = readRecord(p, d);
            for (auto &e : data.at("events")) {
                if (!mode.empty() && e["mode"] != mode)
                    continue;
                double t = stamp(str(e["source_time"]));
                if (t < from || t >= until || abs(e["time_difference_seconds"].get<double>()) > lag)
                    continue;
                e["_t"] = t;
                events.push_back(std::move(e));
            }
        }
        sort(events.begin(), events.end(), [](auto &a, auto &b) {
            if (a["_t"] == b["_t"])
                return a["dataset"] < b["dataset"];
            return a["_t"] < b["_t"];
        });
        if (exportBuf) {
            if (!events.empty()) {
                auto part = makeCSV(events, true, english);
                exportBuf->append(part, part.find('\n') + 1);
            }
            continue;
        }
        for (auto &e : events) {
            if (!csv) {
                timeline.push_back({llround(e["_t"].get<double>() * 1000), 1, int(e["mode"] == "SNOX")});
                if (i % size == 0)
                    tail.clear();
            }
            e.erase("_t");
            if (csv || i / size == page)
                visible.push_back(std::move(e));
            else if (i / size < page)
                tail.push_back(std::move(e));
            i++;
        }
    }
    if (csv)
        return visible;
    if (visible.empty() && page > 0) {
        visible = std::move(tail);
        page = max(0, (i - 1) / size);
    }
    J result = {{"event_total", i},
                {"page", page},
                {"indexed", true},
                {"date_pending", pending && !emptyLib},
                {"inactive", inactive},
                {"ready_dates", ready},
                {"pairs", options},
                {"satellites", overviewPolar()},
                {"status", busy       ? "RUNNING"
                           : emptyLib ? "WAITING_FIRST_FORECAST"
                           : pending  ? "PARTIAL_HISTORY"
                                      : "COMPLETE"}};
    result["timeline"] = std::move(timeline);
    result["events"] = std::move(visible);
    return result;
}
J queryGeo(const J &q, string *buffer = nullptr) {
    auto lib = snapshot();
    string k = get(q, "platform"), kind = get(q, "channel", "all");
    auto range = dates(get(q, "start", today()), get(q, "end", get(q, "start", today())));
    set<string> days, ready, issues;
    J all = J::array();
    bool inactive = true, outsideService = false;
    vector<Pair> selected;
    for (auto &p : pairsList)
        if (!p.polar() && (kind == "all" || p.kind == kind) && (k.empty() || p.a == k)) {
            for (auto &[d, s] : lib[p.key()])
                if (s.count >= 0 && !p.excluded(d))
                    days.insert(d);
            selected.push_back(p);
        }
    if (buffer)
        *buffer = R"({"events":[)";
    bool first = true;
    for (auto &d : range) {
        if (exiting)
            throw runtime_error("Closing");
        J events = J::array();
        for (auto &p : selected) {
            int n = statusOf(lib, p, d).count;
            if (n == -5)
                continue;
            if (n == -3) {
                outsideService = true;
                const auto &g=sats.at(p.b);
                if (!g.service.empty()) {
                    if (kind != "all") {
                        string msg = g.display + " / " + g.instrument + " · UTC";
                        for (const auto &w : g.service)
                            msg += "  " + iso(w.first).substr(0,16) + " → " + (w.second ? iso(w.second).substr(0,16) : "");
                        issues.insert(msg);
                    }
                    continue;
                }
                issues.insert(g.display+" / "+g.instrument+" · "+(!g.diskSince.empty()?g.diskSince:p.kind=="irs"?"2026-07-15":"2024-03-05")+" UTC →");
                continue;
            }
            inactive = false;
            if (n < 0) {
                issues.insert(d + " " + sats.at(p.b).display + " / " + sats.at(p.b).instrument + " × " + sats.at(p.a).display + " 未计算");
                continue;
            }
            ready.insert(d);
            if (!n)
                continue;
            auto data = readRecord(p, d);
            for (auto &e : data.at("events")) {
                if (buffer) {
                    e["samples"] = e["track"].size();
                    e.erase("track");
                }
                events.push_back(std::move(e));
            }
        }
        sort(events.begin(), events.end(), [](auto &a, auto &b) { return a["polar_utc"] < b["polar_utc"]; });
        for (auto &e : events)
            if (buffer) {
                if (!first)
                    *buffer += ',';
                first = false;
                *buffer += e.dump();
            } else
                all.push_back(std::move(e));
    }
    J meta = {{"issues", issues},
              {"ready", ready.size()},
              {"ready_dates", ready},
              {"days", days},
              {"outside_service", inactive && outsideService},
              {"inactive", inactive}};
    if (buffer) {
        *buffer += "]," + meta.dump().substr(1);
    } else
        meta["events"] = std::move(all);
    return meta;
}
J geoMap(const J &q) {
    string channel = get(q, "channel"), k = get(q, "platform"), d = get(q, "polar_utc").substr(0, 10);
    for (auto &p : pairsList)
        if (!p.polar() && p.kind == channel && p.a == k) {
            auto r = readRecord(p, d);
            for (auto &e : r.at("events"))
                if (e["polar_utc"] == get(q, "polar_utc") && e["geo_utc"] == get(q, "geo_utc")) {
                    static const J irs = J::parse(readFile(root / "assets/irs.json")),
                                   fy = J::parse(readFile(root / "assets/giirs.json"));
                    J regional;
                    const auto &geo=sats.at(p.b);
                    if(!geo.diskSince.empty()) regional=diskRegion(geo);
                    else if(geo.period)
                        regional={{"area",J::array({J::array({{geo.west,geo.south},{geo.east,geo.south},
                          {geo.east,geo.north},{geo.west,geo.north},{geo.west,geo.south}})})}};
                    const auto &grid = geo.period ? regional : channel == "irs" ? irs : fy;
                    Orbit orb(r.at("elements").at(k));
                    J context = J::array();
                    for (int dir : {-1, 1}) {
                        double t = stamp(str(e[dir < 0 ? "start_utc" : "end_utc"]));
                        J part = J::array();
                        for (int i = 0; i <= 48; i++) {
                            V v = orb.at(t + dir * 10 * i).q;
                            if (i && abs(lon(v) - part.back()[0].get<double>()) > 180)
                                break;
                            part.push_back({lon(v), lat(v)});
                        }
                        if (dir < 0)
                            reverse(part.begin(), part.end());
                        context.push_back(part);
                    }
                    return {{"track", e.at("track")},
                            {"area", grid.at("area")},
                            {"sector", grid.value(value(e["sector"]), J::array())},
                            {"dwell", grid.value(value(e["cell"]), J::array())},
                            {"context", context}};
                }
        }
    throw runtime_error("Unknown event");
}
J detail(const J &e, const J &elements) {
    J tracks = J::array(), model = J::object();
    auto &w = e.at("coarse_window");
    for (string role : {"source", "target"}) {
        string n = str(w[role]["platform"]);
        Orbit o(elements.at(n));
        double t = stamp(str(e[role + "_time"]));
        double l = min(stamp(str(w[role]["start_utc"])), t - 600),
               h = max(stamp(str(w[role]["end_utc"])), t + 600);
        J coords = J::array();
        for (double x = floor(l / 5) * 5 - 5; x <= h + 10; x += 5) {
            auto q = o.at(x).q;
            coords.push_back({rd(lon(q), 1e6), rd(lat(q), 1e6), x});
        }
        tracks.push_back(
            {{"role", role}, {"platform", n}, {"event_time", e[role + "_time"]}, {"coordinates", coords}});
        model[n] = {{"epoch_utc", iso(o.epoch)}};
    }
    return {{"event", e},
            {"tracks", tracks},
            {"coarse_window", w},
            {"model", model},
            {"event_table_available", true},
            {"repropagated_intersection_residual_km", e["distance_km"]}};
}
J review(string sub, J q) {
    J all = J::array();
    auto lib = snapshot();
    for (auto &p : pairsList)
        if (p.polar()) {
            auto &days = lib[p.key()];
            if (days.empty())
                continue;
            if (sub == "catalogue") {
                Strs ds, sno, x;
                for (auto &[d, s] : days) {
                    ds.push_back(d);
                    if (s.count > s.x)
                        sno.push_back(d);
                    if (s.x)
                        x.push_back(d);
                }
                all.push_back({{"id", p.dataset()},
                               {"source_platform", p.a},
                               {"target_platform", p.b},
                               {"dates", ds},
                               {"mode_dates", {{"SNO", sno}, {"SNOX", x}}}});
            } else if (p.dataset() == get(q, "dataset")) {
                if (sub == "csv") {
                    for (auto &[d, s] : days)
                        if (s.count > 0) {
                            auto r = readRecord(p, d);
                            for (auto &e : r.at("events"))
                                all.push_back(std::move(e));
                        }
                    return all;
                }
                string d = sub == "event" ? get(q, "id").substr(0, 10) : get(q, "date");
                auto s = statusOf(lib, p, d);
                auto r = s.count > 0 ? readRecord(p, d) : J{{"events", J::array()}};
                if (sub == "events")
                    return {{"events", r["events"]}, {"date_pending", s.count < 0}};
                map<string, int> seen;
                for (auto &e : r.at("events")) {
                    if (sub == "event" && e["id"] == get(q, "id"))
                        return detail(e, r["elements"]);
                    if (sub == "tracks") {
                        string key = get(e, "segment_id", get(e, "id"));
                        if (!seen.count(key)) {
                            seen[key] = all.size();
                            all.push_back({{"detail", detail(e, r["elements"])}, {"event_ids", J::array()}});
                        }
                        all[seen.at(key)]["event_ids"].push_back(e["id"]);
                    }
                }
                if (sub == "tracks")
                    return {{"groups", all}};
            }
        }
    if (sub == "catalogue")
        return {{"datasets", all}, {"daily_tracks", true}};
    throw runtime_error("Unknown crossing");
}
