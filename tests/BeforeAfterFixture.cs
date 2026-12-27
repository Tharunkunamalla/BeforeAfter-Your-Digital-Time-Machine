using System;
using System.IO;
using System.Windows.Forms;

class BeforeAfterFixture {
    [STAThread]
    static void Main() {
        var form = new Form { Text = "BeforeAfter integration test", Width = 460, Height = 310 };
        var timer = new Timer { Interval = 250 };
        var deadline = DateTime.Now.AddMinutes(2);
        var stop = Path.Combine(Application.StartupPath, "close-fixture");
        timer.Tick += delegate {
            if (DateTime.Now > deadline || File.Exists(stop)) form.Close();
        };
        timer.Start();
        Application.Run(form);
    }
}
