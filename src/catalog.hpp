#pragma once
J defaults, profiles;
unsigned revision = 0;
struct Catalog {
    map<string, Sat> entries;
    Strs polar, geo;
    vector<Pair> pairs;
    J rows = J::array();
    void install() {
        entries.swap(sats);
        polar.swap(names);
        geo.swap(geoNames);
        pairs.swap(pairsList);
        rows.swap(profiles);
    }
};
void requireField(bool ok, const char *zh, const char *eng) {
    if (!ok) throw runtime_error(tr(zh, eng));
}
string profileText(const J &item, string field) {
    string s = trim(get(item, field));
    bool valid = !s.empty() && s.size() <= 72 && s.find_first_of("=+-@.") != 0;
    for (unsigned char c : s)
        if (c < 128 && !isalnum(c) && string(" -_+()./").find(c) == string::npos)
            valid = false;
    requireField(valid, "请填写卫星和仪器名称，避免特殊符号。", "Enter a satellite and instrument name without special symbols.");
    return s;
}
double numberField(const J &j, string field, double lo, double hi, bool integer=false) {
    double x = j.contains(field) && j.at(field).is_number() ? j.at(field).get<double>() : NAN;
    if (!isfinite(x) || x < lo || x > hi || (integer && trunc(x)!=x))
        throw runtime_error(tr("数值不在允许范围内 · ", "Value outside allowed range · ") + field);
    return x;
}
// Stable storage identity separates instruments and scan revisions without renaming past archives.
string profileKey(const J &row) {
    string label;
    for (unsigned char c : get(row,"instrument"))
        if (c < 128 && isalnum(c) && label.size()<8) label+=char(toupper(c));
    uint64_t hash=14695981039346656037ULL;
    for (unsigned char c : row.dump()) hash=(hash^c)*1099511628211ULL;
    ostringstream key;
    key << "N" << row.at("norad") << label << uppercase << hex << setw(16) << setfill('0') << hash;
    return key.str();
}
Catalog buildCatalog(const J &input) {
    requireField(input.is_array() && input.size()<=64, "最多保留 64 项配置。", "Use at most 64 profiles.");
    Catalog c;
    J list=input;
    // Backfill missing templates as inactive. Never replace a user's scan model.
    for(const auto &d:defaults)if(get(d,"type")=="disk"){
        bool known=false;
        for(const auto &v:input)if(v.is_object()&&v.contains("norad")&&v["norad"]==d["norad"]&&
            (low(get(v,"instrument"))==low(get(d,"instrument"))||get(v,"name")!=get(d,"name"))){known=true;break;}
        if(!known&&list.size()<64)list.push_back(d);
    }
    set<string> ids;
    set<pair<int,string>> seen;
    map<int,pair<string,string>> platforms;
    map<string,int> labels;
    for (const auto &v : list) {
        requireField(v.is_object() && (!v.contains("enabled") || v["enabled"].is_boolean()),
                     "配置格式有误。", "Invalid profile format.");
        int n=int(numberField(v,"norad",1,999999999,true));
        string display=profileText(v,"name");
        string type=get(v,"type");
        bool polar=type=="polar", geo=type=="geo";
        string instrument=polar ? "" : profileText(v,"instrument");
        bool fy=type=="giirs" && n==48808 && instrument=="GIIRS" && display=="FY-4B";
        bool irs=type=="irs" && n==64723 && instrument=="IRS" && display=="MTG-S1";
        const J *disk=nullptr;
        bool fixedGeo=false;
        for(const auto &d:defaults)if(d.at("norad")==n && get(d,"type")!="polar"){
            fixedGeo=true;
            if(type=="disk" && get(d,"type")==type && get(d,"name")==display && get(d,"instrument")==instrument)disk=&d;
        }
        requireField((polar||geo||fy||irs||disk) && !(polar && fixedGeo),
                     "请选择正确的轨道和扫描模型。","Check the orbit and scan model.");
        auto identity=make_pair(low(display), polar ? string("polar") : string("geo"));
        requireField(platforms.emplace(n,identity).first->second==identity && labels.emplace(low(display),n).first->second==n,
            "同一颗卫星请使用相同名称、轨道和编号。","Use the same name, orbit and NORAD ID for each satellite.");
        if(polar)requireField(seen.emplace(n,"").second,
            "此极轨卫星已在清单中，请直接修改幅宽。","Polar satellite already listed. Edit its swath instead.");
        else requireField(seen.emplace(n,low(instrument)).second,
                     "该星已有这台仪器，请编辑或启用已有条目。","Instrument already listed. Edit or enable the existing entry.");
        J row={{"norad",n},{"name",display},{"type",type}};
        if(!polar)row["instrument"]=instrument;
        Sat s{"",display,instrument,n,0};
        if(polar) {
            if(!v.value("enabled",true) && v.contains("pending_widths") && v["pending_widths"].is_array()){
                row["enabled"]=false;
                row["pending_widths"]=J::array();
                for(const auto &value:v["pending_widths"])
                    row["pending_widths"].push_back(numberField(J{{"width_km",value}},"width_km",0.001,6299.999));
                requireField(row["pending_widths"].size()>=2,"请选择幅宽。","Choose a swath.");
                c.rows.push_back(row);
                continue;
            }
            s.width=numberField(v,"width_km",0.001,6299.999);
            row["width_km"]=s.width;
        } else if(disk) {
            s.slot=disk->at("slot").get<double>();
            s.period=disk->at("period").get<int>();
            s.diskSince=get(*disk,"since");
            s.channel=low(get(*disk,"id"));
            row["slot"]=s.slot;row["period"]=s.period;row["since"]=s.diskSince;
            if (disk->contains("service")) {
                row["service"] = disk->at("service");
                for (const auto &period : disk->at("service")) {
                    auto end = str(period.at(1));
                    s.service.emplace_back(stamp(str(period.at(0))), end.empty() ? 0. : stamp(end));
                }
            }
        } else if(geo) {
            auto number=[&](string k,double a,double b,bool integral=false){
                double val=numberField(v,k,a,b,integral);
                row[k]=val; return val;
            };
            s.slot=number("slot",-180,180);
            s.west=number("west",-180,180); s.east=number("east",-180,180);
            s.south=number("south",-90,90); s.north=number("north",-90,90);
            s.period=int(number("period",60,86400,true));
            s.offset=int(number("offset",0,86399,true));
            s.sweep=int(number("sweep",1,s.period,true));
            s.reverse=v.value("reverse",false);
            row["reverse"]=s.reverse;
            requireField(s.west<s.east && s.south<s.north && 86400%s.period==0,
                "检查区域边界。扫描周期需能整除一天。","Check region bounds. The cycle must divide one day.");
            const double y=clamp(0.,s.south,s.north);
            double dx=min({abs(s.slot-clamp(s.slot,s.west,s.east)),abs(s.slot+360-s.east),abs(s.slot-360-s.west)});
            requireField(cos(y*deg)*cos(dx*deg)>.46,"区域超出星位可见范围。","Area outside the visible region for this slot.");
        } else {
            s.slot=fy?105.:0.; s.channel=type;
        }
        // Trust only factory IDs. Imported keys can never select arbitrary archive paths.
        for(const auto &d:defaults)
            if(d.at("norad")==n && (polar || get(d,"instrument")==instrument) && d.at("type")==type &&
               d.at("name")==display && (!polar || d.at("width_km")==s.width)) {
                s.id=get(d,"id"); break;
            }
        if (s.id.empty()) { s.id=profileKey(row); s.custom=true; }
        requireField(s.id.size()<=36 && s.id.find_first_not_of("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789")==string::npos &&
                     s.id!="ALL" && ids.insert(s.id).second,"卫星标识冲突。","Conflicting profile ID.");
        if(geo)s.channel="g"+low(s.id);
        row["enabled"]=v.value("enabled",true);
        c.rows.push_back(row);
        if(!row.at("enabled").get<bool>())continue;
        (polar?c.polar:c.geo).push_back(s.id);
        c.entries.emplace(s.id,s);
    }
    for(auto &a:c.polar) {
        auto &s=c.entries.at(a);
        for(auto &b:c.polar)
            if(a<b && s.norad!=c.entries.at(b).norad)c.pairs.push_back({a,b,"polar"});
        for(auto &b:c.geo)c.pairs.push_back({a,b,c.entries.at(b).channel});
    }
    requireField(!c.pairs.empty() || any_of(c.rows.begin(),c.rows.end(),[](const J &r){return r.contains("pending_widths");}),"请至少启用一颗极轨卫星和另一颗卫星。","Enable a polar satellite and a second satellite.");
    return c;
}
Path profilePath(){return root/"profiles.json";}
void config() {
    defaults=J::parse(readFile(root/"satellites.json"));
    for(auto &d:defaults){
        d["type"]="polar";
        d.erase("instrument");
        if(!d.contains("name"))d["name"]=d.at("id");
    }
    defaults.push_back({{"name","FY-4B"},{"instrument","GIIRS"},{"id","FY4B"},{"type","giirs"},{"norad",48808}});
    defaults.push_back({{"name","MTG-S1"},{"instrument","IRS"},{"id","MTGS1"},{"type","irs"},{"norad",64723}});
    auto disk=[](string id,string name,string sensor,int n,double slot,int minutes,string since){
        defaults.push_back({{"id",id},{"name",name},{"instrument",sensor},{"norad",n},{"slot",slot},
                            {"type","disk"},{"period",minutes*60},{"since",since},{"enabled",false}});
    };
    disk("FY4BAGRI","FY-4B","AGRI",48808,105,15,"2024-03-05");
    // JMA full-disk service. See docs/Methods.md for handovers and the 2025 outage.
    disk("HIM8AHI","Himawari-8","AHI",40267,140.7,10,"2015-07-07");
    defaults.back()["service"] = J::array({
        J::array({"2015-07-07T02:00:00Z","2022-12-13T05:00:00Z"}),
        J::array({"2025-10-12T13:00:00Z","2025-11-26T05:00:00Z"})});
    disk("HIM9AHI","Himawari-9","AHI",41836,140.7,10,"2022-12-13");
    defaults.back()["service"] = J::array({
        J::array({"2022-12-13T05:00:00Z","2025-10-11T15:30:00Z"}),
        J::array({"2025-11-26T05:00:00Z",""})});
    disk("GK2AAMI","GEO-KOMPSAT-2A","AMI",43823,128.2,10,"2019-07-25");
    disk("MET12FCI","Meteosat-12","FCI",54743,0,10,"2025-06-16");
    disk("MET9SEVIRI","Meteosat-9","SEVIRI",28912,45.5,15,"2022-06-01");
    disk("MET10SEVIRI","Meteosat-10","SEVIRI",38552,0,15,"2025-06-16");
    disk("GOES19ABI","GOES-19","ABI",60133,-75.2,10,"2025-04-07");
    disk("GOES18ABI","GOES-18","ABI",51850,-137,10,"2023-01-04");
    J saved=fs::exists(profilePath())?J::parse(readFile(profilePath())):defaults;
    // Older profiles stored a polar row per instrument. Conflicting widths need an explicit choice.
    J merged=J::array();
    map<int,size_t> first;
    for(auto row:saved){
        if(get(row,"type")=="polar" && row.contains("instrument")){
            row.erase("instrument");
            auto pos=first.emplace(row.at("norad").get<int>(),merged.size());
            if(!pos.second){
                auto &prev=merged.at(pos.first->second);
                if(!prev.contains("pending_widths") && prev.at("width_km")==row.at("width_km")){
                    prev["enabled"]=prev.value("enabled",true)||row.value("enabled",true);
                } else {
                    if(!prev.contains("pending_widths")){
                        prev["pending_widths"]=J::array({prev.at("width_km")});
                        prev.erase("width_km");
                    }
                    prev["pending_widths"].push_back(row.at("width_km"));
                    prev["enabled"]=false;
                }
                continue;
            }
        }
        merged.push_back(row);
    }
    buildCatalog(merged).install();
    dut = J::parse(readFile(root / "assets/dut1.json")).get<vector<double>>();
}
