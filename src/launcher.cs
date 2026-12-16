// HumanBody3D.exe — запуск сайта как отдельного окна-приложения.
// Внутри exe лежит готовый index.html. При запуске он копируется в
// %LOCALAPPDATA%\HumanBody3D\ и открывается в Microsoft Edge в режиме приложения
// (окно без адресной строки). Если Edge нет — в браузере по умолчанию.
// Сборка: python build_exe.py
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("Human Body 3D")]
[assembly: AssemblyProduct("Human Body 3D — интерактивная анатомия")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Program
{
    [STAThread]
    static void Main()
    {
        try
        {
            string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "HumanBody3D");
            Directory.CreateDirectory(dir);
            string page = Path.Combine(dir, "index.html");
            using (Stream res = Assembly.GetExecutingAssembly().GetManifestResourceStream("index.html"))
            using (FileStream f = File.Create(page))
                res.CopyTo(f);

            string url = new Uri(page).AbsoluteUri;
            string[] edges = {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Microsoft\Edge\Application\msedge.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Microsoft\Edge\Application\msedge.exe"),
            };
            foreach (string edge in edges)
            {
                if (File.Exists(edge))
                {
                    Process.Start(edge, "--app=\"" + url + "\" --start-maximized");
                    return;
                }
            }
            Process.Start(page); // браузер по умолчанию
        }
        catch (Exception e)
        {
            MessageBox.Show("Не удалось запустить Human Body 3D:\n" + e.Message, "Human Body 3D", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
