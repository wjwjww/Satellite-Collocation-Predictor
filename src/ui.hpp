#pragma once
#include "server.hpp"
#include <dwmapi.h>
namespace ui {
HINSTANCE instance;
HFONT normal, small, bold, titleFont;
HBRUSH bg, deep;
COLORREF ink = RGB(232, 240, 249), muted = RGB(172, 197, 219), base = RGB(21, 29, 38), logBG = RGB(13, 20, 28);
float scale = 1;
HWND opts = nullptr, logBox, fromDay, toDay, modeBox, satBox;
HICON satelliteIcon = nullptr;
Strs choices;
int px(int v) {
    return int(v * scale + .5);
}
string title() {
    return tr("卫星轨道交叉预报", "Satellite Collocation Predictor");
}
void msg(HWND parent, string text) {
    MessageBoxW(parent, wide(text).c_str(), L"SCP", MB_ICONINFORMATION);
}
void set(HWND h, string s) {
    SetWindowTextW(h, wide(s).c_str());
}
wstring text(HWND h) {
    int n = GetWindowTextLengthW(h);
    wstring v(n + 1, L'\0');
    v.resize(GetWindowTextW(h, v.data(), n + 1));
    return v;
}
HWND child(HWND parent, const wchar_t *type, int id, int x, int y, int w, int h, DWORD flags,
           string caption = "", HFONT font = nullptr) {
    HWND c = CreateWindowExW(0, type, wide(caption).c_str(), WS_CHILD | WS_VISIBLE | flags, px(x), px(y), px(w),
                             px(h), parent, (HMENU)(intptr_t)id, instance, nullptr);
    SendMessage(c, WM_SETFONT, (WPARAM)(font ? font : normal), TRUE);
    return c;
}
HWND button(HWND p, int id, int x, int y, int w, int h, string s) {
    return child(p, L"BUTTON", id, x, y, w, h, BS_OWNERDRAW | WS_TABSTOP, s);
}
void label(HWND p, int id, int x, int y, int width, string s) {
    child(p, L"STATIC", id, x, y, width, 24, SS_LEFT | SS_CENTERIMAGE, s, small);
}
HWND edit(HWND p, int id, int x, int y, int w, string s, bool number = false) {
    HWND h = child(p, L"EDIT", id, x, y, w, 28,
                   WS_TABSTOP | WS_BORDER | ES_AUTOHSCROLL | (number ? ES_NUMBER : 0), s);
    SendMessage(h, EM_SETMARGINS, EC_LEFTMARGIN | EC_RIGHTMARGIN, MAKELPARAM(px(6), px(6)));
    return h;
}
void combo(HWND h, Strs items, int pos) {
    SendMessage(h, CB_RESETCONTENT, 0, 0);
    for (auto &s : items)
        SendMessageW(h, CB_ADDSTRING, 0, (LPARAM)wide(s).c_str());
    SendMessage(h, CB_SETCURSEL, pos, 0);
}
int index(HWND h) {
    return int(SendMessage(h, CB_GETCURSEL, 0, 0));
}
string selected() {
    int i = index(satBox);
    return i >= 0 && i < (int)choices.size() ? choices[i] : "ALL";
}
void fillSat() {
    shared_lock<shared_mutex> lock(catalogMutex);
    string prev = selected();
    choices = {"ALL"};
    Strs labels = {tr("所有卫星", "All satellites")};
    int idx = 0;
    auto add = [&](string n, string label) {
        if (n == prev)
            idx = choices.size();
        choices.push_back(n);
        labels.push_back(label);
    };
    for (auto &k : names)
        add(k, sats.at(k).display);
    if (index(modeBox) != 1) {
        for(auto &k:geoNames) {
            auto &s=sats.at(k);
            add(k,s.display+" / "+s.instrument);
        }
    }
    combo(satBox, labels, idx);
}
string dateOf(HWND h) {
    SYSTEMTIME v{};
    DateTime_GetSystemtime(h, &v);
    char day[24];
    snprintf(day, sizeof day, "%04d-%02d-%02d", v.wYear, v.wMonth, v.wDay);
    return day;
}
void logLine(string line) {
    SYSTEMTIME t;
    GetLocalTime(&t);
    char tmp[32];
    snprintf(tmp, sizeof tmp, "  %02d:%02d:%02d    ", t.wHour, t.wMinute, t.wSecond);
    if (GetWindowTextLength(logBox) > 100000) {
        SendMessage(logBox, EM_SETSEL, 0, SendMessage(logBox, EM_LINEINDEX, 250, 0));
        SendMessage(logBox, EM_REPLACESEL, 0, (LPARAM)L"");
    }
    SendMessage(logBox, EM_SETSEL, -1, -1);
    SendMessage(logBox, EM_REPLACESEL, 0, (LPARAM)wide(string(tmp) + line + "\r\n").c_str());
    SendMessage(logBox, EM_SCROLLCARET, 0, 0);
}
void enable() {
    for (int id : {11, 12, 13, 14, 21, 26, 27})
        EnableWindow(GetDlgItem(panel, id), !busy && !exiting);
    EnableWindow(GetDlgItem(panel, 22), busy && !stopping && !exiting);
}
void language() {
    set(panel, title() + (en ? " (SCP)" : ""));
    int n = max(0, index(modeBox));
    combo(modeBox,
          {tr("全部交叉", "All crossings"), tr("极轨交叉", "Polar crossings"), tr("静轨交叉", "GEO crossings")},
          n);
    fillSat();
    Strs labels = {tr("开始日期（UTC）", "Start date (UTC)"), tr("结束日期（含当天）", "End date (inclusive)"),
                   tr("计算内容", "Forecast type"), tr("卫星选择", "Satellite")};
    for (int i = 0; i < 4; i++)
        set(GetDlgItem(panel, 31 + i), labels[i]);
    Strs actions = {tr("开始预报", "Start forecast"),
                    tr("停止计算", "Stop"),
                    tr("查看预报", "View forecasts"),
                    tr("退出程序", "Exit"),
                    tr("© 王俊伟", "© Junwei Wang"),
                    tr("设置", "Settings"),
                    tr("EN", "中文")};
    for (int i = 0; i < 7; i++)
        set(GetDlgItem(panel, 21 + i), actions[i]);
    InvalidateRect(panel, nullptr, TRUE);
    enable();
}
void createMain(HWND h) {
    panel = h;
    button(h, 25, 453, 24, 130, 32, "");
    button(h, 27, 588, 24, 50, 32, "");
    button(h, 26, 648, 24, 88, 32, "");
    SYSTEMTIME utc;
    GetSystemTime(&utc);
    SYSTEMTIME limits[2]{};
    limits[0].wYear = 1970;
    limits[0].wMonth = 1;
    limits[0].wDay = 1;
    FILETIME ft;
    SystemTimeToFileTime(&utc, &ft);
    ULARGE_INTEGER t;
    t.LowPart = ft.dwLowDateTime;
    t.HighPart = ft.dwHighDateTime;
    t.QuadPart += 6LL * 864000000000LL;
    ft.dwLowDateTime = t.LowPart;
    ft.dwHighDateTime = t.HighPart;
    FileTimeToSystemTime(&ft, &limits[1]);
    for (int i = 0; i < 4; i++) {
        int x = 24 + i * 182;
        label(h, 31 + i, x, 96, 166, "");
        if (i < 2) {
            HWND dt = child(h, DATETIMEPICK_CLASSW, 11 + i, x, 127, 166, 29, DTS_SHORTDATEFORMAT | WS_TABSTOP);
            DateTime_SetFormat(dt, L"yyyy-MM-dd");
            DateTime_SetRange(dt, GDTR_MIN | GDTR_MAX, limits);
            DateTime_SetSystemtime(dt, GDT_VALID, &utc);
            if (i)
                toDay = dt;
            else
                fromDay = dt;
        } else {
            HWND c =
                child(h, L"COMBOBOX", 11 + i, x, 127, 166, 420, CBS_DROPDOWNLIST | WS_VSCROLL | WS_TABSTOP);
            SendMessage(c, CB_SETITEMHEIGHT, -1, px(23));
            if (i == 2)
                modeBox = c;
            else
                satBox = c;
        }
        button(h, 21 + i, x, 176, 166, 40, "");
    }
    logBox = child(h, L"EDIT", 40, 24, 236, 712, 240,
                   ES_MULTILINE | ES_AUTOVSCROLL | ES_READONLY | WS_VSCROLL | WS_TABSTOP, "", small);
    SendMessage(logBox, EM_SETLIMITTEXT, 140000, 0);
    SendMessage(logBox, EM_SETMARGINS, EC_LEFTMARGIN | EC_RIGHTMARGIN, MAKELPARAM(px(5), px(5)));
    language();
}
void openWeb(bool info) {
    shared_lock<shared_mutex> lock(catalogMutex);
    string a = dateOf(fromDay), b = dateOf(toDay), sat = selected();
    if (!info)
        dates(a, b);
    string url = address() + "?lang=" + (en ? "en" : "zh");
    if (info)
        url += "#help";
    else {
        url += "&start=" + a + "&end=" + b;
        if (sats.count(sat) && !sats.at(sat).channel.empty())
            url += "#"+sats.at(sat).channel;
        else {
            if (sat != "ALL")
                url += "&satellite=" + sat;
            if (index(modeBox) == 2)
                url += "#geo";
        }
    }
    if ((intptr_t)ShellExecuteW(panel, L"open", wide(url).c_str(), nullptr, nullptr, SW_SHOWNORMAL) <= 32)
        msg(panel, url);
}
void browse(HWND h) {
    IFileDialog *dialog = nullptr;
    if (SUCCEEDED(
            CoCreateInstance(CLSID_FileOpenDialog, nullptr, CLSCTX_INPROC_SERVER, IID_PPV_ARGS(&dialog)))) {
        dialog->SetOptions(FOS_PICKFOLDERS | FOS_FORCEFILESYSTEM | FOS_PATHMUSTEXIST);
        if (SUCCEEDED(dialog->Show(opts))) {
            IShellItem *item = nullptr;
            if (SUCCEEDED(dialog->GetResult(&item))) {
                PWSTR p = nullptr;
                if (SUCCEEDED(item->GetDisplayName(SIGDN_FILESYSPATH, &p))) {
                    SetWindowTextW(h, p);
                    CoTaskMemFree(p);
                }
                item->Release();
            }
        }
        dialog->Release();
    }
}
void createOpts(HWND h) {
    opts = h;
    label(h, 70, 24, 16, 550, tr("轨道根数下载目录", "Orbital elements folder"));
    edit(h, 51, 24, 48, 516, cache.u8string());
    button(h, 61, 552, 46, 84, 32, tr("浏览…", "Browse"));
    label(h, 71, 24, 92, 550, tr("预报结果目录（CSV）", "Forecast results folder (CSV)"));
    edit(h, 52, 24, 124, 516, output.u8string());
    button(h, 62, 552, 122, 84, 32, tr("浏览…", "Browse"));
    label(h, 72, 24, 159, 612,
          tr("按卫星组合分文件夹，每天一个 CSV 文件。切换目录不会移动旧结果。",
             "Daily CSVs are grouped by pair. Changing folders leaves existing results in place."));
    label(h, 73, 24, 206, 168, tr("单次下载超时（秒）", "Download timeout"));
    edit(h, 53, 202, 205, 90, to_string(timeoutSec), true);
    label(h, 74, 308, 206, 300, tr("5 – 120 秒", "5 – 120 seconds"));
    label(h, 75, 24, 251, 168, tr("网页端口", "Web port"));
    edit(h, 54, 202, 250, 90, to_string(preferred), true);
    label(h, 76, 308, 251, 326, tr("默认 8767，端口被占用时自动切换", "Default 8767. Switches if busy."));
    button(h, 63, 24, 321, 116, 35, tr("恢复默认", "Defaults"));
    button(h, 64, 152, 321, 266, 35, tr("卫星与仪器管理","Satellites and instruments"));
    button(h, IDCANCEL, 432, 321, 96, 35, tr("取消", "Cancel"));
    button(h, IDOK, 540, 321, 96, 35, tr("保存", "Save"));
}
Path validateDir(Path path) {
    if (!path.is_absolute() || path.root_path() == path)
        throw runtime_error(tr("请选择完整目录", "Choose an absolute folder"));
    auto p = fs::weakly_canonical(path);
    auto under = [&](Path base) {
        auto r = p.lexically_relative(base);
        return !r.empty() && *r.begin() != "..";
    };
    for (auto dir = p; !dir.empty() && dir != dir.root_path(); dir = dir.parent_path()) {
        auto name = low(dir.filename().u8string());
        if (name == "satellite-orbit-windows" || name == "satellite-orbit-v2" ||
            fs::exists(dir / "files/runner.py"))
            throw runtime_error(
                tr("请选择原版和开发版以外的目录", "Use a folder outside earlier installations"));
    }
    if (under(root / "assets") || under(root / "map-assets"))
        throw runtime_error(tr("请选择独立的数据目录", "Use a separate data folder"));
    fs::create_directories(p);
    auto probe = p / (L".scp-write-" + to_wstring(GetCurrentProcessId()) + L".tmp");
    HANDLE file = CreateFileW(probe.c_str(), GENERIC_WRITE, 0, nullptr, CREATE_NEW,
                              FILE_ATTRIBUTE_TEMPORARY | FILE_FLAG_DELETE_ON_CLOSE, nullptr);
    if (file == INVALID_HANDLE_VALUE)
        throw runtime_error(tr("没有目录写入权限", "Folder is not writable"));
    CloseHandle(file);
    return p;
}
void applyOpts() {
    auto field = [](int i) { return text(GetDlgItem(opts, i)); };
    int seconds = 0, p = 0;
    try {
        seconds = stoi(field(53));
        p = stoi(field(54));
    } catch (...) {
    }
    if (seconds < 5 || seconds > 120 || !validPort(p))
        throw runtime_error(tr("超时范围为 5–120 秒，网页端口为 1024–65535，请避开浏览器禁用端口。",
                               "Use 5–120 seconds and a browser-compatible port from 1024 to 65535."));
    if (p != port && p != preferred) {
        SOCKET probe = bindLocal(p);
        if (probe == INVALID_SOCKET)
            throw runtime_error(tr("端口被占用或不可用", "Port busy or unavailable"));
        closesocket(probe);
    }
    auto c = validateDir(field(51)), o = validateDir(field(52));
    auto nested = [](Path a, Path b) {
        auto r = a.lexically_relative(b);
        return !r.empty() && *r.begin() != "..";
    };
    if (nested(c, o) || nested(o, c))
        throw runtime_error(
            tr("根数和预报结果需分别保存到独立目录。", "Choose separate, non-overlapping folders."));
    auto oldC = cache, oldO = output;
    int oldP = preferred, oldT = timeoutSec;
    portal.stop();
    try {
        paths(c, o);
        timeoutSec = seconds;
        preferred = p;
        loadGP();
        indexLibrary();
        savePrefs();
        portal.start();
    } catch (...) {
        paths(oldC, oldO);
        timeoutSec = oldT;
        preferred = oldP;
        loadGP();
        indexLibrary();
        savePrefs();
        portal.start();
        throw;
    }
    logLine(tr("设置已保存", "Settings saved") + " · " + to_string(seconds) + " s");
    logLine("CSV · " + output.u8string());
}

void createWindow(bool settings) {
    int w = settings ? 660 : 760, h = settings ? 380 : 500;
    RECT r{0, 0, px(w), px(h)};
    DWORD style = WS_CAPTION | WS_SYSMENU | (settings ? 0 : WS_MINIMIZEBOX);
    AdjustWindowRectEx(&r, style, FALSE, 0);
    RECT work;
    SystemParametersInfo(SPI_GETWORKAREA, 0, &work, 0);
    if (settings)
        GetWindowRect(panel, &work);
    int W = r.right - r.left, H = r.bottom - r.top;
    HWND wnd =
        CreateWindowExW(0, L"SCP.Research.Main", wide(settings ? tr("预报设置", "Forecast settings") : title()).c_str(),
                        style, (work.left + work.right - W) / 2, (work.top + work.bottom - H) / 2, W, H,
                        settings ? panel : nullptr, nullptr, instance, (void *)(intptr_t)settings);
    if (!wnd)
        throw runtime_error("Window creation failed");
    BOOL dark = TRUE;
    DwmSetWindowAttribute(wnd, 20, &dark, sizeof dark);
    ShowWindow(wnd, SW_SHOW);
    UpdateWindow(wnd);
}
void paint(HWND h) {
    PAINTSTRUCT ps;
    HDC dc = BeginPaint(h, &ps);
    FillRect(dc, &ps.rcPaint, bg);
    if (h == panel) {
        if (satelliteIcon)
            DrawIconEx(dc, px(24), px(15), satelliteIcon, px(52), px(52), 0, nullptr, DI_NORMAL);
        RECT rect = {px(88), px(8), px(450), px(74)};
        SetTextColor(dc, ink);
        SetBkMode(dc, TRANSPARENT);
        SelectObject(dc, en ? bold : titleFont);
        DrawTextW(dc, wide(title()).c_str(), -1, &rect, DT_SINGLELINE | DT_VCENTER | DT_END_ELLIPSIS);
        RECT edge = {px(23), px(235), px(737), px(477)};
        HBRUSH brush = CreateSolidBrush(RGB(62, 80, 100));
        FrameRect(dc, &edge, brush);
        DeleteObject(brush);
    }
    HPEN line = CreatePen(PS_SOLID, 1, RGB(59, 78, 97));
    auto was = SelectObject(dc, line);
    MoveToEx(dc, px(24), px(h == panel ? 82 : 300), nullptr);
    LineTo(dc, px(h == panel ? 736 : 636), px(h == panel ? 82 : 300));
    SelectObject(dc, was);
    DeleteObject(line);
    EndPaint(h, &ps);
}
void drawBtn(DRAWITEMSTRUCT *d) {
    bool disabled = d->itemState & ODS_DISABLED, down = d->itemState & ODS_SELECTED,
         focus = d->itemState & ODS_FOCUS;
    bool main = d->CtlID == 21 || d->CtlID == IDOK, credit = d->CtlID == 25;
    auto dc = d->hDC;
    RECT rect = d->rcItem;
    COLORREF color = credit     ? base
                     : disabled ? RGB(27, 39, 51)
                     : down     ? RGB(46, 91, 129)
                     : main     ? RGB(33, 102, 168)
                                : RGB(37, 51, 66);
    HBRUSH fill = CreateSolidBrush(color), border = CreateSolidBrush(focus               ? RGB(137, 199, 241)
                                                                     : main && !disabled ? color
                                                                                         : RGB(69, 91, 110));
    FillRect(dc, &rect, fill);
    if (!credit || focus)
        FrameRect(dc, &rect, border);
    DeleteObject(fill);
    DeleteObject(border);
    SetTextColor(dc, disabled ? RGB(125, 147, 171) : credit ? muted : ink);
    SetBkMode(dc, TRANSPARENT);
    SelectObject(dc, credit ? small : normal);
    DrawTextW(dc, text(d->hwndItem).c_str(), -1, &rect, DT_CENTER | DT_SINGLELINE | DT_VCENTER);
}
void command(HWND h, int id, int code) {
    if (h == opts) {
        if (id == IDCANCEL)
            SendMessage(h, WM_CLOSE, 0, 0);
        if (id == 61 || id == 62)
            browse(GetDlgItem(h, id - 10));
        if(id==64) {
            string url=address()+"assets/manager.html?lang="+(en?"en":"zh");
            if((intptr_t)ShellExecuteW(h,L"open",wide(url).c_str(),nullptr,nullptr,SW_SHOWNORMAL)<=32)msg(h,url);
            else if (text(GetDlgItem(h,51))==cache.wstring() && text(GetDlgItem(h,52))==output.wstring() &&
                     text(GetDlgItem(h,53))==to_wstring(timeoutSec) && text(GetDlgItem(h,54))==to_wstring(preferred))
                SendMessage(h,WM_CLOSE,0,0);
        }
        if (id == 63) {
            set(GetDlgItem(h, 51), defaultCache().u8string());
            set(GetDlgItem(h, 52), defaultOut().u8string());
            set(GetDlgItem(h, 53), "12");
            set(GetDlgItem(h, 54), "8767");
        }
        if (id == IDOK) {
            applyOpts();
            SendMessage(h, WM_CLOSE, 0, 0);
        }
        return;
    }
    if (id == 13 && code == CBN_SELCHANGE)
        fillSat();
    if (id == 21) {
        auto sat = selected();
        string mode = Strs{"all", "polar", "geo"}.at(index(modeBox));
        string a = dateOf(fromDay), b = dateOf(toDay);
        if (a > b || midnight(b) - midnight(a) >= 366 * DAY)
            throw runtime_error(tr("请选择连续 1–366 个 UTC 日期", "Select 1–366 consecutive UTC days"));
        launch({{"start", a}, {"end", b}, {"mode", mode}, {"satellite", sat}}, false);
        enable();
    }
    if (id == 22) {
        stopping = true;
        enable();
        logLine(tr("正在停止计算…", "Stopping…"));
    }
    if (id == 23 || id == 25)
        openWeb(id == 25);
    if (id == 24)
        SendMessage(h, WM_CLOSE, 0, 0);
    if (id == 26) {
        {
            Lock l(workerMutex);
            if (busy || configuring)
                return;
            configuring = true;
        }
        EnableWindow(panel, FALSE);
        createWindow(true);
    }
    if (id == 27) {
        en = !en;
        language();
        savePrefs();
    }
}
LRESULT CALLBACK proc(HWND h, UINT msgId, WPARAM w, LPARAM l) {
    try {
        switch (msgId) {
        case WM_CREATE:
            if (((CREATESTRUCT *)l)->lpCreateParams)
                createOpts(h);
            else
                createMain(h);
            return 0;
        case WM_PAINT:
            paint(h);
            return 0;
        case WM_ERASEBKGND:
            return 1;
        case WM_CTLCOLORSTATIC: {
            HDC dc = (HDC)w;
            bool isLog = (HWND)l == logBox;
            SetBkColor(dc, isLog ? logBG : base);
            SetTextColor(dc, isLog ? ink : muted);
            return (LRESULT)(isLog ? deep : bg);
        }
        case WM_DRAWITEM:
            drawBtn((DRAWITEMSTRUCT *)l);
            return TRUE;
        case WM_COMMAND:
            command(h, LOWORD(w), HIWORD(w));
            return 0;
        case WM_APP + 1: {
            unique_ptr<string> s((string *)l);
            logLine(*s);
            return 0;
        }
        case WM_APP + 4:
            fillSat();
            return 0;
        case WM_APP + 2:
            enable();
            return 0;
        case WM_CLOSE:
            if (h == opts) {
                EnableWindow(panel, TRUE);
                DestroyWindow(opts);
                opts = nullptr;
                configuring = false;
                SetForegroundWindow(panel);
                return 0;
            }
            if (opts) {
                SetForegroundWindow(opts);
                return 0;
            }
            if (!exiting) {
                exiting = true;
                stopping = true;
                enable();
                EnableWindow(panel, FALSE);
                SetWindowTextW(panel, wide(tr("正在退出…", "Closing…")).c_str());
                thread([]() {
                    portal.stop();
                    if (worker.joinable())
                        worker.join();
                    PostMessage(panel, WM_APP + 3, 0, 0);
                }).detach();
            }
            return 0;
        case WM_APP + 3:
            DestroyWindow(panel);
            PostQuitMessage(0);
            return 0;
        }
    } catch (exception &e) {
        msg(h, e.what());
        return 0;
    }
    return DefWindowProc(h, msgId, w, l);
}
int show() {
    CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);
    SetProcessDPIAware();
    INITCOMMONCONTROLSEX ic = {sizeof(ic), ICC_DATE_CLASSES | ICC_STANDARD_CLASSES};
    InitCommonControlsEx(&ic);
    HDC dc = GetDC(nullptr);
    scale = float(GetDeviceCaps(dc, LOGPIXELSX)) / 96;
    ReleaseDC(nullptr, dc);
    RECT work;
    SystemParametersInfo(SPI_GETWORKAREA, 0, &work, 0);
    scale = min(scale, min((work.bottom - work.top - 58) / 500.f, (work.right - work.left - 22) / 760.f));
    auto font = [](int size, int weight) {
        return CreateFontW(-px(size), 0, 0, 0, weight, 0, 0, 0, DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY, 0,
                           L"Microsoft YaHei UI");
    };
    normal = font(15, 400);
    small = font(14, 400);
    bold = font(19, 700);
    titleFont = font(36, 700);
    satelliteIcon = static_cast<HICON>(LoadImageW(instance, MAKEINTRESOURCEW(1), IMAGE_ICON,
                                                   px(52), px(52), LR_DEFAULTCOLOR));
    bg = CreateSolidBrush(base);
    deep = CreateSolidBrush(logBG);
    WNDCLASSW wc{};
    wc.lpfnWndProc = proc;
    wc.hInstance = instance;
    wc.lpszClassName = L"SCP.Research.Main";
    wc.hIcon = LoadIconW(instance, MAKEINTRESOURCEW(1));
    wc.hCursor = LoadCursor(nullptr, IDC_ARROW);
    wc.hbrBackground = bg;
    RegisterClassW(&wc);
    createWindow(false);
    portal.start();
    if (!startupWarning.empty())
        say(startupWarning);
    MSG m;
    while (GetMessageW(&m, nullptr, 0, 0) > 0) {
        if (m.message == WM_KEYDOWN && m.wParam == VK_ESCAPE && opts) {
            SendMessage(opts, WM_CLOSE, 0, 0);
            continue;
        }
        if (!IsDialogMessage(opts ? opts : panel, &m)) {
            TranslateMessage(&m);
            DispatchMessageW(&m);
        }
    }
    if (satelliteIcon)
        DestroyIcon(satelliteIcon);
    CoUninitialize();
    return 0;
}
} // namespace ui
