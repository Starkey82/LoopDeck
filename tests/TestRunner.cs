using System;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

// Compiled only with -TestApp. Uses a separate per-run WebView profile and
// exercises the same host and export code as the release build.
internal static class TestRunner
{
    static void Log(string value) { File.AppendAllText("test.txt",value + Environment.NewLine); }
    static async Task Check(CoreWebView2 core, string expr, string label)
    {
        string result=await core.ExecuteScriptAsync(expr);
        Log(label+" = "+result);
        if(result!="true") throw new Exception("Failed: "+label);
    }
    static async Task Until(CoreWebView2 core, string expr)
    {
        for (var i=0; i<100; i++) {
            if(await core.ExecuteScriptAsync(expr)=="true") return;
            await Task.Delay(100);
        }
        throw new Exception("Timeout: "+expr);
    }
    static async Task Capture(CoreWebView2 core, string path)
    {
        await Task.Delay(450);
        using(var output=File.Create(path+".png"))
            await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,output);
    }
    static async Task ShowEditor(Form form, CoreWebView2 core)
    {
        float scale;
        using(var graphics=form.CreateGraphics()) scale=graphics.DpiX/96f;
        form.ClientSize=new System.Drawing.Size((int)(1250*scale),(int)(900*scale));
        await core.ExecuteScriptAsync("$('stop').click(); $('saveAs').click(); $('songTitle').value='Night Drive'; $('submitTitle').click()");
        await Until(core,"!window.savingSong && titleOf()==='Night Drive'");
        await core.ExecuteScriptAsync("$('fold').click(); $('choose').value=5; $('choose').dispatchEvent(new Event('change')); $('erase').click(); $('yes').click()");
        await core.ExecuteScriptAsync("[[0,60],[0,63],[0,67],[2,70],[3,67],[5,63],[6,65],[8,58],[8,62],[8,65],[10,67],[11,65],[12,63],[14,62],[15,60]].forEach(([j,n])=>document.querySelector('[data-n=\"'+n+'\"][data-j=\"'+j+'\"]').click()); $('save').click(); $('sequencer').scrollIntoView()");
        await Until(core,"!window.savingSong && pat()[5][0].length===3");
        await core.ExecuteScriptAsync("$('roll').scrollTop=29*$('roll').firstElementChild.offsetHeight");
        await Capture(core,"editor");
        await core.ExecuteScriptAsync("$('edit').click()");
        await Until(core,"modal.open && !!$('sound')");
        form.ClientSize=new System.Drawing.Size((int)(765*scale),(int)(565*scale));
        await Capture(core,"instrument");
        await core.ExecuteScriptAsync("$('cancel').click(); $('copy').click(); $('mode').value='song'; $('mode').dispatchEvent(new Event('change')); $('saveAs').click(); $('songTitle').value='Night Drive - Extended'; $('submitTitle').click()");
        await Until(core,"!window.savingSong && titleOf()==='Night Drive - Extended'");
        form.ClientSize=new System.Drawing.Size((int)(930*scale),(int)(680*scale));
        await core.ExecuteScriptAsync("$('mySongs').click()");
        await Until(core,"$('msg').hidden");
        await Capture(core,"library");
        await core.ExecuteScriptAsync("$('closeSongs').click(); $('fold').click(); window.scrollTo(0,0)");
    }
    static async Task TestPresets(Form form, CoreWebView2 core)
    {
        await Check(core,"factory.size===9 && $('song').querySelectorAll('optgroup[label=\"The Beatles\"] option').length===5","Beatles group and existing presets");
        float dpi;
        using (var graphics=form.CreateGraphics()) dpi=graphics.DpiX/96f;
        form.ClientSize=new System.Drawing.Size((int)(935*dpi),(int)(985*dpi));
        string[] ids={"beatles-sun","beatles-let-it-be","beatles-together","beatles-jude","beatles-twist"};
        for (int i=0; i<ids.Length; i++) {
            string id=ids[i];
            if (i%2==0)
                await core.ExecuteScriptAsync("$('song').value='"+id+"'; $('song').dispatchEvent(new Event('change'))");
            else
                await core.ExecuteScriptAsync("$('mySongs').click(); all('.beatlesList button')["+i+"].click()");
            await Until(core,"!loading && activeSong==='"+id+"' && !modal.open");
            await Check(core,"chain && p===0 && bpm()===beatlesPresets.get(activeSong).tempo && patterns.length===beatlesPresets.get(activeSong).bars && patterns.every(bar=>bar.length===tracks.length && bar.every(row=>row.length===16 && row.every(ns=>ns.every(n=>Number.isInteger(n)&&n>=12&&n<=96))))",id+" score");
            Log(await core.ExecuteScriptAsync("[titleOf(),bpm(),patterns.length]"));
            if(i==0){
                await core.ExecuteScriptAsync("$('mySongs').click()");
                await Check(core,"all('.beatlesList button').length===5 && all('.beatlesList [aria-current]').length===1","My Songs");
                await Capture(core,"beatles");
                await core.ExecuteScriptAsync("$('closeSongs').click()");
            }
            await core.ExecuteScriptAsync("$('play').click()");
            await Until(core,"playing && current>=0");
            await core.ExecuteScriptAsync("$('stop').click(); $('wav').click()");
            await WaitForFile("render.wav");
            await Until(core,"!exporting && !$('wav').disabled");
            File.Move("render.wav",id+".wav");
        }
        await core.ExecuteScriptAsync("all('.pad')[0].click(); autosave()");
        await Until(core,"books.has(activeSong) && !window.savingSong");
        await Check(core,"titleOf().startsWith('Twist and Shout remix')","remix autosaved separately");
        await core.ExecuteScriptAsync("loadSong('beatles-twist')");
        await Until(core,"!loading && activeSong==='beatles-twist'");
        await Check(core,"pat()[0][0].length===1 && factory.size===9","factory unchanged");
    }
    public static void Attach(Form form,CoreWebView2 core)
    {
        core.IsMuted = true;
        Log("start " + Program.Home);
        int load=0;
        core.NavigationCompleted+=async (sender,e)=>{
            try {
                Log("navigation "+e.IsSuccess);
                await Until(core,"typeof ready !== 'undefined' && ready && !loading && db!==null");
                if (++load==2) {
                    await Check(core,"titleOf()==='Smoke Test' && bpm()===137 && pat()[0][1].length===1","restored project");
                    Log("PASS");
                    form.Close(); return;
                }
                await Check(core,"tracks.length===6 && all('.pad').length===96 && all('[data-n]').length===1360 && road.width>10","studio");
                await Task.Delay(480);
                using(var output=File.Create("desktop.png")) await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,output);
                await core.ExecuteScriptAsync("$('play').click()");
                await Task.Delay(750);
                await Check(core,"playing && ac.state==='running' && current>=0 && lastStep>0","playback");
                await Check(core,"!document.querySelector('.web-mast')","no web downloads in installed app");
                await ShowEditor(form,core);
                await TestPresets(form,core);
                await core.ExecuteScriptAsync("$('stop').click(); $('newSong').click(); $('songTitle').value='Smoke Test'; $('submitTitle').click()");
                await Until(core,"!loading && !window.savingSong && titleOf()==='Smoke Test'");
                await core.ExecuteScriptAsync("$('tempo').value=137; all('.pad')[1].click(); $('save').click()");
                await Until(core,"!window.savingSong && $('saveState').textContent.startsWith('Saved')");
                await Check(core,"pat()[0][1].length===1 && !playing","edited note");
                await core.ExecuteScriptAsync("$('mySongs').click(); $('backup').click()");
                await WaitForFile("backup.json");
                await core.ExecuteScriptAsync("$('wav').click()");
                await WaitForFile("render.wav");
                await Check(core,"document.documentElement.scrollWidth<=innerWidth","desktop width");
                await core.ExecuteScriptAsync("$('copy').click(); $('mode').value='song'; $('mode').dispatchEvent(new Event('change')); autosave()");
                await Until(core,"!window.savingSong && patterns.length===2 && chain");
                await core.ExecuteScriptAsync("$('wav').click()");
                await WaitForFile("song.wav");
                float scale;
                using (var graphics=form.CreateGraphics()) scale=graphics.DpiX/96f;
                form.MinimumSize=System.Drawing.Size.Empty;
                foreach(var width in new int[]{350,380,415,700,800,920,1100,1200,1350}){
                    form.ClientSize=new System.Drawing.Size((int)(width*scale),(int)(850*scale));
                    await Task.Delay(150);
                    Log(await core.ExecuteScriptAsync("[innerWidth,document.documentElement.scrollWidth,all('.panel,header,.rack,.controls').filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.id||b.className)]"));
                    await Check(core,"document.documentElement.scrollWidth<=innerWidth","width"+width);
                }
                core.Reload();
            } catch(Exception ex) {
                Log(ex.ToString());
                form.Close();
            }
        };
    }
    static async Task WaitForFile(string path)
    {
        for(var i=0;i<100;i++){
            if(File.Exists(path) && new FileInfo(path).Length>44) { Log("received "+path); return; }
            await Task.Delay(120);
        }
        throw new Exception("Missing export "+path);
    }
}
