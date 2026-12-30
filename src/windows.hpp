#pragma once
#include "orbit.hpp"
// Reuse a ten-second ephemeris across pairs. Evaluate final intersections
// with SGP4, reserving cubic interpolation for screening and window searches.
struct Track {
    Orbit orb;
    double start;
    vector<State> samples;
    Track(const J &e, double day) : orb(e), start(day) {
        samples.reserve(9800);
        for (int s = -5400; s <= 91800; s += 10) {
            if (s % 1200 == 0)
                checkpoint();
            samples.push_back(orb.at(start + s));
        }
    }
    State at(double t) const {
        double x = t * .1 + 540;
        int i = int(x);
        double f = x - i;
        if (i < 1 || i + 2 >= int(samples.size()))
            return orb.at(start + t);
        if (f == 0)
            return samples[i];
        double w[] = {-f * (f - 1) * (f - 2) / 6, (f + 1) * (f - 1) * (f - 2) / 2, -(f + 1) * f * (f - 2) / 2,
                      (f + 1) * f * (f - 1) / 6};
        State a{};
        for (int k = 0; k < 4; k++) {
            auto &b = samples[i + k - 1];
            a.q = a.q + b.q * w[k];
            a.h += b.h * w[k];
        }
        a.q = a.q.norm();
        return a;
    }
    Heading head(double t) const {
        auto q = at(t);
        V v = at(t + .5).q - at(t - .5).q;
        auto n = (v - q.q * q.q.dot(v)).norm();
        return {q.q, n, q.q.cross(n), q.h};
    }
};
// Conservative necessary bounds for same-side viewing and 1% cosine ratio.
struct Bounds {
    struct Bin {
        double a, b, c, d;
    };
    struct Limit {
        double chord2 = -1, x = 0, y = 0;
    };
    vector<Bin> bins;
    array<Limit, 721> memo{};
    const double step = (PI / 2 + 12 / R) / 720;
    Bounds(double amin, double amax, double bmin, double bmax, double wa, double wb) {
        auto mu = [](double beta, double h) {
            double r = h + R;
            return (r * cos(beta) - R) / sqrt(h * h + 2 * r * R * (1 - cos(beta)));
        };
        auto beta = [](double m, double h) {
            double z = acos(clamp(m, 0., 1.));
            return z - asin(R / (R + h) * sin(z));
        };
        for (int k = 0; k < 256; k++) {
            double a = k * wa / 512 / R, b = (k + 1) * wa / 512 / R, c = beta(mu(a, amax) / .99, bmin),
                   d = min(wb / 2 / R, beta(mu(b, amin) / 1.01, bmax));
            if (c <= d)
                bins.push_back({a, b, c, d});
        }
    }
    Limit at(int index) {
        auto &m = memo[clamp(index, 0, 720)];
        if (m.chord2 >= 0)
            return m;
        double cs = cos(index * step), p = 1, x = 0, y = 0;
        for (auto b : bins) {
            double a0 = sin(b.a), a1 = sin(b.b), c0 = sin(b.c), c1 = sin(b.d);
            double ca0 = cos(b.a), ca1 = cos(b.b), cc0 = cos(b.c), cc1 = cos(b.d);
            p = min({p, ca0 * cc0 + a0 * c0 * cs, ca1 * cc0 + a1 * c0 * cs, ca0 * cc1 + a0 * c1 * cs,
                     ca1 * cc1 + a1 * c1 * cs});
            for (double u : {a0 * cc1, a1 * cc0})
                for (double v : {ca1 * c0, ca0 * c1}) {
                    x = max(x, abs(u * cs - v));
                    y = max(y, abs(u - v * cs));
                }
        }
        double chord = 2 * sin((acos(clamp(p, -1., 1.)) + 15 / R) / 2);
        return m = {chord * chord, sin(asin(x) + 19.5 / R), sin(asin(y) + 19.5 / R)};
    }
    bool allows(const Heading &a, const Heading &b) {
        double g = acos(min(1., abs(a.n.dot(b.n))));
        auto hi = at(int(ceil((g + 30 / R) / step)));
        V d = a.q - b.q;
        if (d.dot(d) > hi.chord2)
            return false;
        auto lo = at(max(0, int(floor((g - 30 / R) / step))));
        return abs(a.q.dot(b.k)) <= max(hi.x, lo.x) && abs(a.k.dot(b.q)) <= max(hi.y, lo.y);
    }
};
J window(const Pair &p, double start, double u, double v, double x, double y, bool split = false) {
    return {{"source", {{"platform", p.a}, {"start_utc", iso(start + u)}, {"end_utc", iso(start + v)}}},
            {"target", {{"platform", p.b}, {"start_utc", iso(start + x)}, {"end_utc", iso(start + y)}}},
            {"hemisphere_cutoff_applied", split}};
}
J screening(const Pair &p, const Track &a, const Track &b, double t, double u, double theta) {
    // Flood only the eight-connected component containing the actual intersection.
    int half = theta < 10 ? 240 : 60;
    bool split = false;
    while (half <= 3840) {
        checkpoint();
        int n = half * 2 + 1;
        vector<Heading> left(n), right(n);
        double al = 1e6, ah = 0, bl = 1e6, bh = 0;
        for (int i = 0; i < n; i++) {
            auto A = left[i] = a.head(t + i - half), B = right[i] = b.head(u + i - half);
            al = min(al, A.h);
            ah = max(ah, A.h);
            bl = min(bl, B.h);
            bh = max(bh, B.h);
        }
        Bounds limits(al - 4.5, ah + 4.5, bl - 4.5, bh + 4.5, sats.at(p.a).width, sats.at(p.b).width);
        vector<bool> seen(n * n);
        queue<int> todo;
        todo.push(half * n + half);
        seen[todo.front()] = 1;
        int l = half, r = half, c = half, d = half;
        bool more = false;
        while (!todo.empty()) {
            int z = todo.front();
            todo.pop();
            int i = z / n, j = z % n;
            if (abs(t - u + i - j) > 901.000001)
                continue;
            if (split && (left[i].q.z * left[half].q.z <= 0 || right[j].q.z * right[half].q.z <= 0))
                continue;
            if (!limits.allows(left[i], right[j]))
                continue;
            if (i == 0 || j == 0 || i == n - 1 || j == n - 1) {
                more = true;
                break;
            }
            l = min(l, i);
            r = max(r, i);
            c = min(c, j);
            d = max(d, j);
            for (int h : {-n, 0, n})
                for (int k = z + h - 1; k <= z + h + 1; k++)
                    if (!seen[k]) {
                        seen[k] = 1;
                        todo.push(k);
                    }
        }
        if (!more)
            return window(p, a.start, t + l - half - .5, t + r - half + .5, u + c - half - .5,
                          u + d - half + .5, split);
        if (half >= 1920 && !split && abs(left[half].q.z) > .5 && abs(right[half].q.z) > .5)
            split = true;
        else
            half *= 2;
    }
    throw runtime_error("Screening window did not close");
}
