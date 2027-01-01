#pragma once
J catalogView(){
    J orbits = J::object();
    for (const auto &r : profiles) {
        if (get(r, "type") != "polar") continue;
        int norad = r.at("norad").get<int>();
        orbits[to_string(norad)] = polarOrbit(norad);
    }
    return {{"rows",profiles},{"defaults",defaults},{"session",token},{"revision",revision},
            {"orbits", std::move(orbits)},{"pairs",pairsList.size()},{"offline",offline}};
}
J findSatellite(string q){
    static mutex lookupLock;
    static map<string,pair<double,J>> results;
    Lock hold(lookupLock);
    q=trim(q);
    if(q.rfind("风云",0)==0)q="FY"+q.substr(string("风云").size());
    if(low(q).rfind("fy",0)==0||low(q).rfind("fengyun",0)==0){
        string suffix=q.substr(low(q).rfind("fy",0)==0?2:7);
        suffix.erase(remove_if(suffix.begin(),suffix.end(),[](char c){return c==' '||c=='-'||c=='_';}),suffix.end());
        q=suffix.empty()?"FENGYUN":"FENGYUN "+suffix;
    }
    bool numeric=q.find_first_not_of("0123456789")==string::npos;
    requireField(q.size()>=2 && q.size()<=(numeric?9:48),"输入卫星英文名或编号。","Enter a satellite name or catalog number.");
    string query;
    for (unsigned char c:q){
        requireField(c<128 && (isalnum(c)||string(" -_.()").find(c)!=string::npos),
          "请使用英文卫星名或数字编号。","Search by English name or catalog number.");
        if(c==' ')query+="%20";else query+=char(toupper(c));
    }
    auto it=results.find(query);
    if(it!=results.end() && it->second.first+7200>nowUTC())return it->second.second;
    requireField(!offline,"离线模式，请用本地模板或手动填写。","Offline mode. Use a preset or enter a catalog number.");
    J matches=J::array();
    try {
        string url=string("/tools/search-satellites/?")+(numeric?"norad_id=":"name=")+query+"&object_type=PAYLOAD";
        auto response=J::parse(https(L"satchecker.cps.iau.org",wide(url),false,true));
        const auto &items=response.at("data");
        requireField(items.is_array(),"目录响应异常。","Invalid catalog response.");
        for(const auto &item:items) {
            string name=get(item,"satellite_name");
            int id=item.value("satellite_id",0);
            if(name.empty() || id<=0 || (numeric && id!=stoi(q)))continue;
            matches.push_back({{"name",name},{"norad",id},{"type","unknown"},{"source","SatChecker"}});
        }
        stable_partition(matches.begin(),matches.end(),[&](const J &m){return low(get(m,"name"))==low(q);});
        if(matches.size()>40)matches.erase(matches.begin()+40,matches.end());
    } catch(const exception &) {
        if(exiting)throw;
        matches=J::array();
        string path=string("/NORAD/elements/gp.php?")+(numeric?"CATNR=":"NAME=")+query+"&FORMAT=JSON";
        auto data=trim(https(L"celestrak.org",wide(path),false,true));
        if(data.find("No GP data")==string::npos && data.find("No data")==string::npos) {
            J list=J::parse(data);
            requireField(list.is_array(),"目录响应异常。","Invalid catalog response.");
            for(const auto &item:list) {
                auto name=get(item,"OBJECT_NAME");
                if(name.empty() || !item.contains("NORAD_CAT_ID"))continue;
                try {
                    int id=stoi(item.at("NORAD_CAT_ID").is_string()?get(item,"NORAD_CAT_ID"):item.at("NORAD_CAT_ID").dump());
                    double rev=stod(item.at("MEAN_MOTION").is_string()?get(item,"MEAN_MOTION"):item.at("MEAN_MOTION").dump());
                    if(id>0 && (!numeric||id==stoi(q)) && (rev>10 || abs(rev-1.0027)<.04))
                        matches.push_back({{"name",name},{"source","CelesTrak"},{"norad",id},{"type",rev>10?"polar":"geo"}});
                } catch(exception &){}
                if(matches.size()==40)break;
            }
        }
    }
    if(results.size()>=128)results.erase(results.begin());
    results[query]={nowUTC(),matches};
    return matches;
}
// Exclusive catalog lock held. No worker can start until the swap and reindex finish.
J applyProfiles(const J &arg) {
    Lock jobLock(workerMutex);
    requireField(!busy && !fetching && !exiting,
        "正在计算或更新根数，完成后请重试。","A forecast or element update is running. Retry when it finishes.");
    requireField(arg.at("revision")==revision,"配置已更改，请刷新管理页后重试。","Profiles have changed. Reload this page.");
    auto next=buildCatalog(arg.at("rows"));
    if(next.rows==profiles)return catalogView();
    next.install();
    try {
        loadGP();
        indexLibrary();
        saveFile(profilePath(),profiles.dump(2));
    } catch(...) {
        next.install();
        loadGP();
        indexLibrary();
        throw;
    }
    revision++;
    geoChecked=0;
    if(panel)PostMessage(panel,WM_APP+4,0,0);
    say(tr("卫星与仪器已更新 · 组合数 ","Satellite profiles updated · pairs ")+to_string(pairsList.size()));
    return catalogView();
}
