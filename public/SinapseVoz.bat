@echo off
set "TARGET=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\SinapseVoz.bat"
if /I not "%~f0"=="%TARGET%" copy /Y "%~f0" "%TARGET%" >nul
powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "iex ((Get-Content -LiteralPath '%~f0' -Raw).Substring((Get-Content -LiteralPath '%~f0' -Raw).IndexOf([char]35+[char]62)))"
exit /b
#>
$ErrorActionPreference = "Stop"
try {
  Add-Type -AssemblyName System.Windows.Forms
  Add-Type -AssemblyName System.Drawing
  $code = @"
using System;
using System.Diagnostics;
using System.Drawing;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace SinapseVoz {
  public class Program {
    const int WH_KEYBOARD_LL = 13;
    const int WM_KEYDOWN = 0x0100;
    const int WM_SYSKEYDOWN = 0x0104;
    static IntPtr hook;
    static HookProc hookProc;
    static EnumProc enumProc;
    static Mutex mutex;
    static IntPtr found;
    static string buf = "";
    static string eaten = "";
    static string pending = "";
    static DateTime last = DateTime.UtcNow;
    static readonly object gate = new object();

    delegate IntPtr HookProc(int nCode, IntPtr wParam, IntPtr lParam);
    delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")] static extern IntPtr SetWindowsHookEx(int idHook, HookProc lpfn, IntPtr hMod, uint dwThreadId);
    [DllImport("user32.dll")] static extern bool UnhookWindowsHookEx(IntPtr hhk);
    [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr hhk, int nCode, IntPtr wParam, IntPtr lParam);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc lpEnumFunc, IntPtr lParam);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vKey);
    [DllImport("user32.dll")] static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);

    public static void Run() {
      bool createdNew;
      mutex = new Mutex(true, "Local\\SinapseVozHook", out createdNew);
      if (!createdNew) return;
      Thread server = new Thread(Serve);
      server.IsBackground = true;
      server.Start();
      hookProc = Hook;
      enumProc = FindWindow;
      hook = SetWindowsHookEx(WH_KEYBOARD_LL, hookProc, IntPtr.Zero, 0);
      NotifyIcon icon = new NotifyIcon();
      icon.Icon = SystemIcons.Application;
      icon.Visible = true;
      icon.Text = "Sinapse: escreve 0sina";
      ContextMenuStrip menu = new ContextMenuStrip();
      menu.Items.Add("Sair", null, new EventHandler(OnQuit));
      icon.ContextMenuStrip = menu;
      icon.ShowBalloonTip(6000, "Sinapse", "Escreve 0sina em qualquer programa para falar. Outra vez para enviar.", ToolTipIcon.Info);
      System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer();
      timer.Interval = 400;
      timer.Tick += new EventHandler(OnTick);
      timer.Start();
      Application.Run();
      if (hook != IntPtr.Zero) UnhookWindowsHookEx(hook);
      icon.Visible = false;
    }

    static void OnQuit(object sender, EventArgs e) { Environment.Exit(0); }

    static void OnTick(object sender, EventArgs e) {
      if (buf.Length == 0) return;
      if ((DateTime.UtcNow - last).TotalMilliseconds > 4000) ReleaseEaten();
    }

    static bool Mods() {
      if ((GetAsyncKeyState(0x11) & 0x8000) != 0) return true;
      if ((GetAsyncKeyState(0x12) & 0x8000) != 0) return true;
      if ((GetAsyncKeyState(0x5B) & 0x8000) != 0) return true;
      if ((GetAsyncKeyState(0x5C) & 0x8000) != 0) return true;
      return false;
    }

    static bool ForeIsSinapse() {
      StringBuilder title = new StringBuilder(512);
      GetWindowText(GetForegroundWindow(), title, title.Capacity);
      return title.ToString().IndexOf("Sinapse", StringComparison.OrdinalIgnoreCase) >= 0;
    }

    static char Map(int vk) {
      if (vk == 0x30 || vk == 0x60) return '0';
      if (vk == 0x53) return 's';
      if (vk == 0x49) return 'i';
      if (vk == 0x4E) return 'n';
      if (vk == 0x41) return 'a';
      return '\0';
    }

    static void Replay(string keys) {
      int i;
      for (i = 0; i < keys.Length; i++) {
        char c = keys[i];
        byte vk = c == '0' ? (byte)0x30 : (byte)char.ToUpperInvariant(c);
        keybd_event(vk, 0, 0, UIntPtr.Zero);
        keybd_event(vk, 0, 2, UIntPtr.Zero);
      }
    }

    static void ReleaseEaten() {
      string extra = eaten;
      eaten = "";
      buf = "";
      if (extra.Length > 0) Replay(extra);
    }

    static int OnVk(int vk) {
      char ch = Map(vk);
      if ((DateTime.UtcNow - last).TotalMilliseconds > 4000) ReleaseEaten();
      last = DateTime.UtcNow;
      if (ch == '\0') {
        ReleaseEaten();
        return 0;
      }
      string next = buf + ch;
      if ("0sina".StartsWith(next)) {
        if (next == "0") {
          buf = "0";
          eaten = "";
          return 0;
        }
        buf = next;
        eaten = eaten + ch;
        if (next == "0sina") {
          buf = "";
          eaten = "";
          return 2;
        }
        return 1;
      }
      ReleaseEaten();
      if (ch == '0') {
        buf = "0";
        return 0;
      }
      return 0;
    }

    static void Backspace() {
      keybd_event(0x08, 0, 0, UIntPtr.Zero);
      keybd_event(0x08, 0, 2, UIntPtr.Zero);
    }

    static bool FindWindow(IntPtr hWnd, IntPtr lParam) {
      if (!IsWindowVisible(hWnd)) return true;
      StringBuilder title = new StringBuilder(512);
      if (GetWindowText(hWnd, title, title.Capacity) <= 0) return true;
      if (title.ToString().IndexOf("Sinapse", StringComparison.OrdinalIgnoreCase) < 0) return true;
      found = hWnd;
      return false;
    }

    static void ForceForeground(IntPtr hWnd) {
      uint pid;
      IntPtr fore = GetForegroundWindow();
      uint foreThread = GetWindowThreadProcessId(fore, out pid);
      uint ours = GetCurrentThreadId();
      AttachThreadInput(foreThread, ours, true);
      ShowWindow(hWnd, 9);
      SetForegroundWindow(hWnd);
      AttachThreadInput(foreThread, ours, false);
    }

    static string ChromePath() {
      string[] roots = new string[] {
        Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
        Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)
      };
      foreach (string root in roots) {
        if (String.IsNullOrEmpty(root)) continue;
        string path = System.IO.Path.Combine(root, "Google\\Chrome\\Application\\chrome.exe");
        if (System.IO.File.Exists(path)) return path;
      }
      return null;
    }

    static void ArmToggle() {
      found = IntPtr.Zero;
      EnumWindows(enumProc, IntPtr.Zero);
      if (found == IntPtr.Zero) {
        string url = "https://vtw42b22dk-creator.github.io/SINAPSE-APP/?voz=1#/";
        try {
          string chrome = ChromePath();
          ProcessStartInfo info = chrome != null ? new ProcessStartInfo(chrome, url) : new ProcessStartInfo(url);
          info.UseShellExecute = true;
          Process.Start(info);
        } catch { }
        return;
      }
      lock (gate) { pending = "toggle"; }
      ForceForeground(found);
    }

    static IntPtr Hook(int nCode, IntPtr wParam, IntPtr lParam) {
      if (nCode >= 0 && (wParam == (IntPtr)WM_KEYDOWN || wParam == (IntPtr)WM_SYSKEYDOWN)) {
        int flags = Marshal.ReadInt32(lParam, 8);
        if ((flags & 0x10) == 0 && !Mods()) {
          if (ForeIsSinapse()) {
            buf = "";
            eaten = "";
          } else {
            int vk = Marshal.ReadInt32(lParam);
            int action = OnVk(vk);
            if (action == 1) return (IntPtr)1;
            if (action == 2) {
              Backspace();
              ArmToggle();
              return (IntPtr)1;
            }
          }
        }
      }
      return CallNextHookEx(hook, nCode, wParam, lParam);
    }

    static bool OriginOk(string origin) {
      if (origin == "https://vtw42b22dk-creator.github.io") return true;
      if (origin.StartsWith("http://localhost")) return true;
      if (origin.StartsWith("https://localhost")) return true;
      if (origin.StartsWith("http://127.0.0.1")) return true;
      if (origin.StartsWith("https://127.0.0.1")) return true;
      return false;
    }

    static void Handle(TcpClient client) {
      client.ReceiveTimeout = 1500;
      NetworkStream stream = client.GetStream();
      byte[] data = new byte[4096];
      int n = 0;
      try { n = stream.Read(data, 0, data.Length); } catch { return; }
      if (n <= 0) return;
      string text = Encoding.ASCII.GetString(data, 0, n);
      string[] lines = text.Split('\n');
      string first = lines.Length > 0 ? lines[0] : "";
      string origin = "";
      int i;
      for (i = 0; i < lines.Length; i++) {
        string line = lines[i].Trim();
        if (line.StartsWith("Origin:", StringComparison.OrdinalIgnoreCase)) origin = line.Substring(7).Trim();
      }
      bool options = first.StartsWith("OPTIONS");
      bool allow = OriginOk(origin);
      string go = "";
      if (allow && !options && first.IndexOf("take=1") >= 0) {
        lock (gate) { go = pending; pending = ""; }
      }
      string body = options ? "" : "{\"go\":\"" + go + "\"}";
      byte[] payload = Encoding.UTF8.GetBytes(body);
      StringBuilder head = new StringBuilder();
      int code = allow ? (options ? 204 : 200) : 403;
      string reason = code == 200 ? "OK" : (code == 204 ? "No Content" : "Forbidden");
      head.Append("HTTP/1.1 ").Append(code).Append(" ").Append(reason).Append("\r\n");
      if (allow) {
        head.Append("Access-Control-Allow-Origin: ").Append(origin).Append("\r\n");
        head.Append("Access-Control-Allow-Private-Network: true\r\n");
        head.Append("Access-Control-Allow-Methods: GET, OPTIONS\r\n");
        head.Append("Access-Control-Allow-Headers: *\r\n");
        head.Append("Vary: Origin\r\n");
      }
      head.Append("Content-Type: application/json\r\n");
      head.Append("Content-Length: ").Append(payload.Length).Append("\r\n");
      head.Append("Connection: close\r\n\r\n");
      byte[] header = Encoding.UTF8.GetBytes(head.ToString());
      stream.Write(header, 0, header.Length);
      if (payload.Length > 0) stream.Write(payload, 0, payload.Length);
    }

    static void Serve() {
      TcpListener tcp = new TcpListener(IPAddress.Loopback, 47321);
      try { tcp.Start(); } catch { return; }
      while (true) {
        TcpClient client = null;
        try {
          client = tcp.AcceptTcpClient();
          Handle(client);
        } catch { }
        finally { if (client != null) client.Close(); }
      }
    }
  }
}
"@
  $refs = @(
    ([System.Windows.Forms.Form].Assembly.Location),
    ([System.Drawing.Icon].Assembly.Location)
  )
  Add-Type -TypeDefinition $code -ReferencedAssemblies $refs
  [SinapseVoz.Program]::Run()
} catch {
  $dir = Join-Path $env:LOCALAPPDATA "SinapseVoz"
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  Set-Content -LiteralPath (Join-Path $dir "erro.txt") -Value ($_ | Out-String)
}
