#pragma once
#include "windows.hpp"
struct Cell {
    int sector = 0, id = 0;
    double zen = 0, offset = 0;
};
Cell cell(V p, const Sat &g) {
    bool fy = g.channel == "giirs";
    double L = lon(p), P = lat(p), lam = (L - g.slot) * deg, s = p.z, c = cos(P * deg),
           n = 6378.137 / sqrt(1 - .00669437999014 * s * s);
    double dx = 42164 - n * c * cos(lam), y = n * c * sin(lam), z = n * .99330562000986 * s;
    double zen =
        acos(clamp((dx * c * cos(lam) - y * c * sin(lam) - z * s) / sqrt(dx * dx + y * y + z * z), -1., 1.)) /
        deg;
    if (zen > 70)
        return {};
    if (!g.diskSince.empty())return {1,1,zen,g.period/2.};
    if (g.period) {
        if (P < g.south || P > g.north || L < g.west || L > g.east)
            return {};
        double fraction=(g.north-P)/(g.north-g.south);
        return {1,1,zen,(g.reverse?1-fraction:fraction)*g.sweep};
    }
    double east = atan2(y, dx) / deg, north = atan2(z, hypot(dx, y)) / deg;
    if (fy) {
        int col = floor((east + .7) / (2 * atan(96. / 35786) / deg) + 13.5),
            row = 11 - floor((north - .5) / (2 * atan(192. / 35786) / deg));
        if (row < 0 || row >= 12 || col < 0 || col >= 27 || P < 3 || P > 55 || L < 60 || L > 137)
            return {};
        return {row + 1, (row + 1) * 100 + col + 1, zen, row * 450 + (col + .5) * 300 / 27};
    }
    static const double rows[] = {-8.5, -7.6, -6.6, -5.65, -4.7, -3.75, -2.8, -1.85, -.9, .07,
                                  1.03, 1.98, 2.94, 3.9,   4.86, 5.82,  6.78, 7.74,  8.45};
    static const int first[] = {1,   18,  20,  48,  50,  82,  85,  121, 123, 160,
                                162, 198, 200, 235, 237, 268, 270, 294, 296};
    static const int last[] = {7,   9,   32,  34,  65,  67,  102, 104, 140, 142,
                               179, 181, 217, 219, 252, 254, 282, 284, 302};
    int r = 0;
    while (r < 18 && 2 * north > rows[r] + rows[r + 1])
        r++;
    int count = abs(last[r] - first[r]) + 1, col = floor(east / .98 + count * .5);
    if (col < 0 || col >= count)
        return {};
    int dw = first[r] + (first[r] < last[r] ? col : -col) + (r == 5 && col < 6);
    int i = (dw > 76) + (dw > 151) + (dw > 224);
    const int block[][4] = {{1, 76, 60, 855}, {78, 151, 71, 843}, {152, 224, 71, 833}, {225, 302, 39, 865}};
    auto b = block[i];
    return {i + 1, 1000 * (i + 1) + dw, zen, b[2] + 4.85 + (dw - b[0]) * (b[3] - b[2] - 9.7) / (b[1] - b[0])};
}
// Trace the actual 70 degree screening boundary with longitude centred on the satellite.
J diskRegion(const Sat &g) {
    J ring=J::array();
    for(int i=0;i<=180;i++){
        double bearing=(i%180)*2*deg,lo=0,hi=PI/2;
        double x=0,y=0;
        for(int j=0;j<24;j++){
            double a=(lo+hi)/2;
            x=g.slot*deg+atan2(sin(a)*sin(bearing),cos(a));
            y=asin(sin(a)*cos(bearing));
            if(cell({cos(y)*cos(x),cos(y)*sin(x),sin(y)},g).sector)lo=a;
            else hi=a;
        }
        ring.push_back({x/deg,y/deg});
    }
    return {{"area",J::array({ring})}};
}
J geoEvents(const Pair &p, const Track &a) {
    bool fy = p.kind == "giirs";
    const auto &g = sats.at(p.b);
    J events = J::array();
    const int seq[] = {3, 4, 3, 4, 3, 4, 2, 4, 2, 4, 2, 4, 3, 4, 3, 4, 3, 4, 1, 4, 1, 4, 1, 4};
    struct Sample {
        int t;
        Cell c;
        double scan;
    };
    map<int, vector<Sample>> groups;
    for (int t = 0; t < 86400; t += 10) {
        auto c = cell(a.at(t).q, g);
        if (!c.sector)
            continue;
        if (g.period) {
            // A full disk has no pixel timing here. Associate a sample with its UTC cycle.
            if(!g.diskSince.empty()){
                int cycle=t/g.period*g.period;
                if (!g.covers(a.start+cycle, a.start+cycle+g.period)) continue;
                groups[cycle].push_back({t,c,cycle+c.offset});
                continue;
            }
            // A repeating regional sweep. Use the nearest scan, including adjacent UTC days.
            int cycle=g.offset+g.period*int(nearbyint((t-g.offset-c.offset)/g.period));
            double scan=cycle+c.offset;
            if (abs(scan-t)<=900) groups[cycle].push_back({t,c,scan});
        } else if (fy) {
            int cycle = 3600 + 7200 * (int)nearbyint((t - c.offset - 3600) / 7200);
            double scan = nearbyint(cycle + c.offset);
            if (abs(scan - t) <= 900)
                groups[cycle].push_back({t, c, scan});
        } else
            for (int q = t / 900 - 1; q <= t / 900 + 1; q++) {
                double scan = q * 900 + c.offset;
                if (seq[(q + 24) % 24] == c.sector && abs(scan - t) <= 900)
                    groups[q].push_back({t, c, scan});
            }
    }
    for (auto &[cycle, v] : groups)
        for (size_t i = 0; i < v.size();) {
            set<int> scans;
            J path = J::array();
            size_t end = i;
            auto best = v[i];
            do {
                auto x = v[end];
                scans.insert((int)nearbyint(x.scan));
                auto q = a.at(x.t).q;
                if (abs(x.scan - x.t) < abs(best.scan - best.t))
                    best = x;
                path.push_back({rd(lon(q)), rd(lat(q))});
                end++;
            } while (end < v.size() && v[end].t == v[end - 1].t + 10);
            double t = best.t, b = a.start;
            auto q = a.at(t).q;
            J row = {{"platform", p.a},
                     {"geo_platform", g.display},
                     {"geo_instrument", g.instrument},
                     {"channel", p.kind},
                     {"epoch", iso(a.orb.epoch)},
                     {"polar_utc", iso(b + t)},
                     {"geo_utc", iso(b + nearbyint(best.scan))},
                     {"delta_s", int(nearbyint(best.scan - t))},
                     {"start_utc", iso(b + v[i].t)},
                     {"end_utc", iso(b + v[end - 1].t)},
                     {"geo_window_start_utc", iso(b + *scans.begin())},
                     {"geo_window_end_utc", iso(b + *scans.rbegin())},
                     {"geo_scan_count", scans.size()},
                     {"lat", rd(lat(q))},
                     {"lon", rd(lon(q))},
                     {"zenith", rd(best.c.zen, 100)},
                     {"direction", a.head(t).n.z > 0 ? "升轨" : "降轨"},
                     {"region", g.period ? "Regional sweep" : fy ? "中国区" : "LAC " + to_string(best.c.sector)},
                     {"track", path},
                     {"sector", best.c.sector},
                     {"cell", best.c.id},
                     {"sample_seconds", 10},
                     {"max_time_seconds", 900},
                     {"max_zenith_deg", 70},
                     {"retained", false},
                     {"model", g.period ? "Regional sweep (linear estimate) · "+g.id : fy ? "FY-4B / GIIRS · REGC · nominal v1"
                                  : "MTG-S1 / IRS · 0° · EUM2033485 v1 · nominal raster v1"}};
            if(!g.diskSince.empty()){
                row["full_disk"]=true;
                row["nominal_lon"]=g.slot;
                row["region"]="Full disk";
                row["cycle_utc"]=row["geo_window_start_utc"]=iso(b+cycle);
                row["geo_window_end_utc"]=iso(b+cycle+g.period);
                row["model"]=g.display+" / "+g.instrument+" · full disk "+to_string(g.period/60)+" min · UTC cycle midpoint estimate";
            } else if (g.period) {
                row["estimated_sweep"]=true;
                row["cycle_utc"]=iso(b + cycle);
            } else if (fy) {
                row["scan_row"] = best.c.sector;
                row["scan_col"] = best.c.id % 100;
                row["cycle_utc"] = iso(b + cycle);
            } else {
                row["lac"] = best.c.sector;
                row["irs_utc"] = row["geo_utc"];
            }
            events.push_back(row);
            i = end;
        }
    sort(events.begin(), events.end(), [](auto &x, auto &y) { return x["polar_utc"] < y["polar_utc"]; });
    return events;
}
