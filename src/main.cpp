#include "ui.hpp"
int WINAPI wWinMain(HINSTANCE h, HINSTANCE, PWSTR cmd, int) {
    ui::instance = h;
    WSADATA wd{};
    wchar_t path[32768];
    GetModuleFileNameW(nullptr, path, 32768);
    root = Path(path).parent_path();
    if (WSAStartup(MAKEWORD(2, 2), &wd))
        return 2;
    auto handle = CreateMutexW(nullptr, FALSE, L"Local\\JunweiWang.SCP.Research.1.Desktop");
    if (GetLastError() == ERROR_ALREADY_EXISTS) {
        HWND old = FindWindowW(L"SCP.Research.Main", nullptr);
        if (old) {
            ShowWindow(old, SW_RESTORE);
            SetForegroundWindow(old);
        }
        return 0;
    }
    try {
        offline = wstring(cmd) == L"--offline";
        config();
        prefs();
        loadGP();
        indexLibrary();
        ui::show();
        WSACleanup();
        CloseHandle(handle);
    } catch (exception &e) {
        MessageBoxW(nullptr, wide(e.what()).c_str(), L"SCP", MB_ICONERROR);
        return 1;
    }
    return 0;
}