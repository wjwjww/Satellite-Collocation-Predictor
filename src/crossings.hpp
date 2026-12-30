#pragma once
#include "windows.hpp"
struct Match {
    double t = 0, u = 0, separation = 1e9, theta = 0;
    bool same = false;
    bool valid() const { return separation <= 50 && abs(t - u) <= 900.0 && theta < 1; }
};
J eventRow(const Pair &p, const Track &a, const Track &b, Match m, J win, string mode) {
    auto x = a.orb.heading(a.start + m.t), y = b.orb.heading(b.start + m.u);
    string aTime = iso(a.start + m.t), bTime = iso(b.start + m.u);
    J j = {{"dataset", p.dataset()},
           {"source_platform", p.a},
           {"target_platform", p.b},
           {"source_time", aTime},
           {"target_time", bTime},
           {"source_direction", x.n.z > 0 ? "ASCENDING" : "DESCENDING"},
           {"target_direction", y.n.z > 0 ? "ASCENDING" : "DESCENDING"},
           {"intersection_position", point(x.q)},
           {"source_position", point(x.q)},
           {"target_position", point(y.q)},
           {"distance_km", m.separation},
           {"track_angle_degrees", m.theta},
           {"time_difference_seconds", m.u - m.t},
           {"mode", mode},
           {"coarse_window", win},
           {"geometry_only", p.has("SNPP") && (p.a == "SNPP" ? aTime : bTime) >= "2025-12-23T07:00:24Z"}};
    return j;
}
Match refine(const Track &a, const Track &b, double t, double u) {
    double t0 = t, u0 = u;
    for (int k = 0; k < 18; k++) {
        bool exact = k >= 4;
        auto unit = [&](const Track &x, double s) { return exact ? x.orb.at(x.start + s).q : x.at(s).q; };
        V x = unit(a, t), y = unit(b, u), v = (unit(a, t + .1) - unit(a, t - .1)) * 5,
          w = (unit(b, u + .1) - unit(b, u - .1)) * 5;
        V d = y - x;
        double A = v.dot(v), B = v.dot(w), C = w.dot(w), det = A * C - B * B;
        if (det < 1e-16 * A * C)
            return {};
        if (exact && d.len() * R < 1.e-5)
            return {t, u, dist(x, y), angle(v.norm(), w.norm()), B > 0};
        double dt = (C * d.dot(v) - B * d.dot(w)) / det, du = (B * d.dot(v) - A * d.dot(w)) / det;
        t += dt;
        u += du;
        if (abs(t - t0) > 1300 || abs(u - u0) > 1300 || abs(t - u) > 945)
            return {};
    }
    return {};
}
// The time returned here is the time written to CSV, including microsecond rounding.
// Interpolation only seeds the search. Every accepted pair uses two SGP4 headings.
Match correspond(const Track &a, const Track &b, double t, double seed, double lower = -1e12,
                 double upper = 1e12) {
    double left = max({t - 900., seed - 45., lower}), right = min({t + 900., seed + 45., upper});
    if (left > right)
        return {};
    double u = clamp(seed, left, right);
    V position = a.at(t).q; // t is an exact 10 s ephemeris sample
    for (int i = 0; i < 6; i++) {
        V q = b.at(u).q, d = b.at(u + .5).q - b.at(u - .5).q;
        double z = clamp(u + (position - q).dot(d) / d.dot(d), left, right);
        if (abs(z - u) < 1e-6)
            break;
        u = z;
    }
    if (dist(position, b.at(u).q) > 50.1)
        return {};
    const Heading src = a.orb.heading(a.start + t);
    auto eval = [&](double v) {
        v = round(v * 1e6) / 1e6;
        auto target = b.orb.heading(b.start + v);
        double dot = src.n.dot(target.n);
        return Match{t, v, dist(src.q, target.q), atan2(src.n.cross(target.n).len(), abs(dot)) / deg, dot > 0};
    };
    // Prefer an interior point when one exists. These are preferences only:
    // a feasible narrow interval must not be rejected because of the margin.
    auto interior = [](const Match &m) { return m.valid() && m.theta <= 0.9999 && m.separation <= 49.999; };
    Match closest = eval(u);
    if (interior(closest))
        return closest;
    // Locally, distance and angular separation have different minima. Minimize
    // their largest normalized value to locate a jointly feasible time. Search
    // both sides of closest approach, even when that approach is itself invalid.
    auto loss = [](const Match &m) { return max(m.separation / 50., m.theta); };
    Match best = closest;
    auto test = [&](double v) {
        auto m = eval(v);
        if (loss(m) < loss(best) || (m.valid() && !best.valid()))
            best = m;
        return loss(m);
    };
    for (auto bounds : {pair<double, double>{left, u}, {u, right}}) {
        double lo = bounds.first, hi = bounds.second;
        test(lo);
        test(hi);
        constexpr double r = 0.6180339887498949;
        double x = hi - r * (hi - lo), y = lo + r * (hi - lo), fx = test(x), fy = test(y);
        for (int i = 0; i < 38 && hi - lo > 1e-6; ++i) {
            if (fx <= fy) {
                hi = y;
                y = x;
                fy = fx;
                x = hi - r * (hi - lo);
                fx = test(x);
            } else {
                lo = x;
                x = y;
                fx = fy;
                y = lo + r * (hi - lo);
                fy = test(y);
            }
        }
    }
    if (!best.valid())
        return {};
    if (!interior(best))
        return best;
    // Move back toward closest approach while keeping the verified margin.
    double outside = closest.u;
    for (int i = 0; i < 26 && abs(best.u - outside) > 2e-6; ++i) {
        auto m = eval((best.u + outside) * .5);
        if (interior(m))
            best = m;
        else
            outside = m.u;
    }
    return best;
}

// If nearest feasible matches cross in time, retry inside the ordered interval
// before rejecting the block. Keep the shared endpoint common to both blocks.
void checkOrder(const Track &a, const Track &b, vector<Match> &matches) {
    for (size_t i = 1; i < matches.size(); ++i) {
        auto &prev = matches[i - 1], &m = matches[i];
        if (!m.valid() || !prev.valid() || prev.same != m.same)
            continue;
        int sign = m.same ? 1 : -1;
        if (sign * (m.u - prev.u) > 0)
            continue;
        auto ordered = [&](Match q, double limit, int dir) {
            auto cand = correspond(a, b, q.t, q.u, dir > 0 ? limit + 0.000002 : -1e12,
                                   dir > 0 ? 1e12 : limit - 0.000002);
            return cand.valid() && cand.same == q.same && dir * (cand.u - limit) > 0 ? cand : Match{};
        };
        auto next = ordered(m, prev.u, sign);
        if (next.valid()) {
            m = next;
            continue;
        }
        auto prior = ordered(prev, m.u, -sign);
        if (prior.valid() && (i < 2 || !matches[i - 2].valid() || matches[i - 2].same != m.same ||
                              sign * (prior.u - matches[i - 2].u) > 0))
            prev = prior;
    }
}
J polar(const Pair &p, const Track &a, const Track &b) {
    vector<Match> matches(8641), roots;
    vector<array<double, 3>> seeds;
    auto solve = [&]() {
        if (seeds.empty())
            return;
        auto best = min_element(seeds.begin(), seeds.end());
        for (auto seed : {*best, seeds.front(), seeds[seeds.size() / 2], seeds.back()}) {
            Match m = refine(a, b, seed[1], seed[2]);
            if (m.separation > 1e-5 || abs(m.t - m.u) > 900.00001 || m.t < 0 || m.t >= DAY)
                continue;
            if (p.b == "SNPP" && a.start + m.u >= midnight("2026-12-12"))
                continue;
            if (roots.empty() || abs(m.t - roots.back().t) >= 60 || abs(m.u - roots.back().u) >= 60)
                roots.push_back(m);
            break;
        }
        seeds.clear();
    };
    for (int t = 0; t <= 86400; t += 10) {
        if (t % 900 == 0)
            checkpoint();
        V q = a.at(t).q;
        double min2 = 1e10, u = 0;
        for (int j = ((t - 900) / 30 - 1) * 30; j <= t + 930; j += 30) {
            V d = b.at(j).q - q;
            double v = d.dot(d);
            if (v < min2) {
                min2 = v;
                u = j;
            }
        }
        if (t % 30 == 0) {
            if (min2 * R * R < 280 * 280) {
                if (!seeds.empty() && t - seeds.front()[1] >= 1200)
                    solve();
                seeds.push_back({min2, double(t), u});
            } else
                solve();
        }
        if (min2 * R * R < 170 * 170)
            matches[t / 10] = correspond(a, b, t, u);
    }
    solve();
    checkOrder(a, b, matches);
    vector<int> sign(288);
    for (int k = 0; k < 288; k++) {
        int i = k * 30, dir = matches[i].same ? 1 : -1;
        bool yes = true;
        for (int j = i; j <= i + 30; j++) {
            auto m = matches[j];
            if (!m.valid() || m.same != matches[i].same || (j > i && (m.u - matches[j - 1].u) * dir <= 0) ||
                (p.b == "SNPP" && a.start + m.u >= midnight("2026-12-12"))) {
                yes = false;
                break;
            }
        }
        if (yes)
            sign[k] = dir;
    }
    vector<array<double, 4>> spans;
    J result = J::array();
    for (int k = 0; k < 288;) {
        int end = k + 1;
        while (end < 288 && sign[end] == sign[k])
            ++end;
        if (sign[k] && end - k >= 2) {
            double lo = matches[k * 30].u, hi = matches[end * 30].u;
            if (lo > hi)
                swap(lo, hi);
            spans.push_back({300. * k, 300. * end, lo, hi});
            auto win = window(p, a.start, k * 300, end * 300, lo, hi);
            for (int j = k; j < end; j++) {
                auto start = matches.begin() + j * 30;
                Match m = *min_element(start, start + 30,
                                       [](Match x, Match y) { return x.separation < y.separation; });
                J e = eventRow(p, a, b, m, win, "SNOX");
                e["segment_id"] = iso(a.start + k * 300);
                J targetUs = J::array();
                for (int k = 0; k <= 30; ++k)
                    targetUs.push_back(llround(start[k].u * 1e6));
                e["verified_block"] = {
                    {"source_s", j * 300}, {"step_s", 10}, {"target_us", std::move(targetUs)}};
                result.push_back(std::move(e));
            }
        }
        k = end;
    }
    for (auto m : roots) {
        bool absorbed = false;
        for (auto r : spans)
            if (m.t >= r[0] && m.t < r[1] && m.u >= r[2] && m.u <= r[3])
                absorbed = true;
        if (!absorbed)
            result.push_back(eventRow(p, a, b, m, screening(p, a, b, m.t, m.u, m.theta), "SNO"));
    }
    sort(result.begin(), result.end(), [](auto &x, auto &y) { return x["source_time"] < y["source_time"]; });
    int i = 0;
    for (auto &e : result)
        e["id"] = iso(a.start, true) + "--" + low(str(e["mode"])) + "-" + to_string(++i);
    return result;
}
