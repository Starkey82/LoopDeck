using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
[assembly: AssemblyTitle("Loopdeck")]
[assembly: AssemblyProduct("Loopdeck")]
[assembly: AssemblyDescription("Offline loop studio")]
[assembly: AssemblyVersion("1.0.0.0")]

internal static class Program
{
    internal static readonly string Home = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
#if TEST
        "Loopdeck.Tests", Guid.NewGuid().ToString("N"));
#else
        "Loopdeck", "Studio");
#endif

    internal static byte[] Asset(string name)
    {
        using (var stream = typeof(Program).Assembly.GetManifestResourceStream(name))
        using (var bytes = new MemoryStream())
        {
            if (stream == null) throw new FileNotFoundException(name);
            stream.CopyTo(bytes);
            return bytes.ToArray();
        }
    }

    [STAThread]
    private static void Main()
    {
        AppDomain.CurrentDomain.AssemblyResolve += (sender, args) => {
            string name = new AssemblyName(args.Name).Name;
            if (name == "Microsoft.Web.WebView2.Core" || name == "Microsoft.Web.WebView2.WinForms")
                return Assembly.Load(Asset(name + ".dll"));
            return null;
        };
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try { Start(); }
        catch (Exception error) { Failure(error); }
    }

    internal static void Failure(Exception error)
    {
#if TEST
        File.WriteAllText("failure.txt", error.ToString());
#else
        MessageBox.Show("Loopdeck could not start. Check that Microsoft Edge WebView2 Runtime is installed.\r\n\r\n" +
            error.Message, "Loopdeck", MessageBoxButtons.OK, MessageBoxIcon.Error);
#endif
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    private static void Start()
    {
        // Store the signed native loader in a versioned, per-user location.
        byte[] payload = Asset("WebView2Loader.dll");
        using (var hash = SHA256.Create())
        {
            string digest = BitConverter.ToString(hash.ComputeHash(payload)).Replace("-", "");
            string folder = Path.Combine(Home, "Runtime", digest.Substring(0,16));
            Directory.CreateDirectory(folder);
            string path = Path.Combine(folder, "WebView2Loader.dll");
            if (!File.Exists(path))
            {
                string tmp = path + "." + Guid.NewGuid().ToString("N");
                File.WriteAllBytes(tmp, payload);
                try { File.Move(tmp, path); }
                catch (IOException) { File.Delete(tmp); if (!File.Exists(path)) throw; }
            }
            using (var input = File.OpenRead(path))
            {
                if (BitConverter.ToString(hash.ComputeHash(input)).Replace("-", "") != digest)
                    throw new InvalidDataException("The local WebView2 loader failed verification.");
                CoreWebView2Environment.SetLoaderDllFolderPath(folder);
                Application.Run(new Studio());
            }
        }
    }
}

internal sealed class Studio : Form
{
    const string Origin = "https://loopdeck.invalid/";
    readonly WebView2 view = new WebView2();
    bool closing, flushed;
    public Studio()
    {
        Text = "Loopdeck";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(239,239,233);
        AutoScaleMode = AutoScaleMode.Dpi;
        var screen = Screen.PrimaryScreen.WorkingArea;
        using (var graphics = CreateGraphics())
        {
            float scale = graphics.DpiX / 96f;
            Size = new Size(Math.Min((int)(1340*scale), screen.Width - 24), Math.Min((int)(1020*scale),screen.Height - 32));
            MinimumSize = new Size((int)(390*scale),(int)(430*scale));
        }
        view.Dock = DockStyle.Fill;
        view.DefaultBackgroundColor = BackColor;
        Controls.Add(view);
        Shown += LoadStudio;
        FormClosing += CloseStudio;
    }

    async void LoadStudio(object sender, EventArgs args)
    {
        try
        {
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Home, "Profile"));
            await view.EnsureCoreWebView2Async(env);
            var core = view.CoreWebView2;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreDefaultContextMenusEnabled = false;
            core.Settings.IsWebMessageEnabled = true;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsSwipeNavigationEnabled = false;
            core.NavigationStarting += (s,e) => { e.Cancel = e.Uri != Origin + "index.html"; };
            core.NewWindowRequested += (s,e) => { e.Handled = true; };
            core.PermissionRequested += (s,e) => { e.State = CoreWebView2PermissionState.Deny; };
            core.AddWebResourceRequestedFilter("https://*/*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += (s,e) => {
                string url = e.Request.Uri;
                string file = url.StartsWith(Origin, StringComparison.Ordinal) ? url.Substring(Origin.Length) : "";
                string mime = null;
                switch (file)
                {
                    case "index.html": mime = "text/html"; break;
                    case "mobile.css": mime = "text/css"; break;
                    case "app.js": case "library.js": case "device.js": mime = "text/javascript"; break;
                    case "LICENSE.txt": mime = "text/plain"; break;
                }
                e.Response = mime == null ?
                    env.CreateWebResourceResponse(null, 404, "Not Found", "") :
                    env.CreateWebResourceResponse(new MemoryStream(Program.Asset(file)), 200, "OK",
                        "Content-Type: " + mime + "; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff");
            };
            core.DownloadStarting += (s,e) => { e.Cancel = true; };
            core.WebMessageReceived += Receive;
            FormClosed += (s,e) => CancelTransfer();
#if TEST
            TestRunner.Attach(this, core);
#endif
            core.Navigate(Origin + "index.html");
        }
        catch (Exception error) { Program.Failure(error); Close(); }
    }

    private FileStream transfer;
    private string destination, temp;
    private long remaining;

    private void CancelTransfer()
    {
        if (transfer == null) return;
        try { transfer.Dispose(); } catch (IOException) {}
        transfer = null;
        try { if (temp != null) File.Delete(temp); } catch (IOException) {}
        temp = null;
    }

    private void Receive(object sender, CoreWebView2WebMessageReceivedEventArgs args)
    {
        if (args.Source != Origin + "index.html") return;
        var core = (CoreWebView2)sender;
        string message = args.TryGetWebMessageAsString();
        // Show the system dialog outside the WebView event handler.
        BeginInvoke(new Action(() => {
            string status;
            try { status = Transfer(message); }
            catch (Exception) { CancelTransfer(); status = "error"; }
            if (!IsDisposed) core.PostWebMessageAsString(status);
        }));
    }

    private string Transfer(string message)
    {
        if (message.StartsWith("start "))
        {
            CancelTransfer();
            string[] parts = message.Split(new[] { ' ' }, 3);
            if (parts.Length != 3 || !long.TryParse(parts[1],out remaining) || remaining < 1 ||
                remaining > int.MaxValue) return "error";
            string name = Path.GetFileName(parts[2]);
            bool wav = name.EndsWith(".wav",StringComparison.OrdinalIgnoreCase);
            if ((!wav && !name.EndsWith(".json",StringComparison.OrdinalIgnoreCase)) ||
                name.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0) return "error";
#if TEST
            destination = Path.GetFullPath(wav ? (File.Exists("render.wav") ? "song.wav" : "render.wav") : "backup.json");
#else
            using (var dialog = new SaveFileDialog())
            {
                string extension = wav ? ".wav" : ".json";
                dialog.Title = wav ? "Export audio" : "Export Loopdeck project";
                dialog.FileName = name;
                dialog.DefaultExt = extension.Substring(1);
                dialog.Filter = wav ? "Wave audio|*.wav" : "Loopdeck project|*.json";
                dialog.RestoreDirectory = true;
                if (dialog.ShowDialog(this) != DialogResult.OK) return "cancel";
                if (!dialog.FileName.EndsWith(extension,StringComparison.OrdinalIgnoreCase)) return "extension";
                destination = dialog.FileName;
            }
#endif
            temp = Path.Combine(Path.GetDirectoryName(destination),".loopdeck-" + Guid.NewGuid().ToString("N") + ".part");
            transfer = new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None);
            return "ready";
        }
        if (transfer == null) return "error";
        if (message.StartsWith("data ") && message.Length < 262150)
        {
            byte[] data = Convert.FromBase64String(message.Substring(5));
            if (data.Length > remaining) throw new InvalidDataException();
            transfer.Write(data,0,data.Length);
            remaining -= data.Length;
            return "ready";
        }
        if (message == "end" && remaining == 0)
        {
            transfer.Dispose();
            if (File.Exists(destination)) File.Replace(temp,destination,null);
            else File.Move(temp,destination);
            transfer = null;
            temp = null;
            return "saved";
        }
        CancelTransfer();
        return "error";
    }

    async void CloseStudio(object sender, FormClosingEventArgs e)
    {
        if (flushed || view.CoreWebView2 == null || e.CloseReason == CloseReason.WindowsShutDown) return;
        e.Cancel = true;
        if (closing) return;
        closing = true;
        try
        {
            await view.CoreWebView2.ExecuteScriptAsync("window.prepareExit && prepareExit()");
            for (int n = 0; n < 40; n++)
            {
                if (await view.CoreWebView2.ExecuteScriptAsync("!!window.savingSong") != "true") break;
                await Task.Delay(50);
            }
        }
        catch (Exception) { /* The renderer may already have exited. */ }
        flushed = true;
        BeginInvoke(new Action(Close));
    }
}
