using System.ComponentModel;
using System.Diagnostics;
using System.Globalization;
using System.Text;
using System.Text.Json;

namespace MovieAPI.Services;

public sealed class VideoEncoder(IWebHostEnvironment environment, IConfiguration configuration, ILogger<VideoEncoder> logger)
{
    private static readonly string[] InputOptions = [
        "-v", "error", "-protocol_whitelist", "file", "-format_whitelist", "mov,matroska,webm", "-threads", "2"
    ];

    private string Tool(string name)
    {
        if (configuration[$"Videos:{name}"] is { Length: > 0 } configured)
            return Path.GetFullPath(configured, environment.ContentRootPath);
        var file = OperatingSystem.IsWindows() ? name + ".exe" : name;
        var local = Path.Combine(environment.ContentRootPath, "App_Data", "Tools", file);
        if (File.Exists(local)) return local;
        return (Environment.GetEnvironmentVariable("PATH") ?? "").Split(Path.PathSeparator)
            .Where(Path.IsPathFullyQualified).Select(folder => Path.Combine(folder, file)).FirstOrDefault(File.Exists) ?? file;
    }

    public bool Available => File.Exists(Tool("ffmpeg")) && File.Exists(Tool("ffprobe"));

    private async Task Run(string name, string directory, string[] arguments, Action<string> read, CancellationToken token)
    {
        var start = new ProcessStartInfo(Tool(name))
        {
            WorkingDirectory = directory, CreateNoWindow = true, UseShellExecute = false,
            RedirectStandardOutput = true, RedirectStandardError = true
        };
        foreach (var arg in arguments) start.ArgumentList.Add(arg);
        using var process = new Process { StartInfo = start };
        token.ThrowIfCancellationRequested();
        try { process.Start(); }
        catch (Win32Exception ex)
        {
            logger.LogError(ex, "Video aracı başlatılamadı: {Name}", name);
            throw new InvalidDataException("Sunucuda FFmpeg ve FFprobe kurulumunu kontrol edin.");
        }

        using var stop = token.Register(() =>
        {
            try { process.Kill(); }
            catch (InvalidOperationException) { }
            catch (Win32Exception ex) { logger.LogWarning(ex, "{Tool} durdurulamadı.", name); }
        });
        var errors = new StringBuilder();
        async Task DrainErrors()
        {
            while (await process.StandardError.ReadLineAsync() is { } line)
                if (errors.Length < 1500) errors.AppendLine(line);
        }
        var drain = DrainErrors();
        while (await process.StandardOutput.ReadLineAsync() is { } line) read(line);
        await process.WaitForExitAsync();
        await drain;
        token.ThrowIfCancellationRequested();
        if (process.ExitCode == 0) return;
        logger.LogWarning("{Tool} video hatası: {Errors}", name, errors.ToString());
        throw new InvalidDataException("Video okunamadı. Geçerli bir MP4, MOV, MKV veya WebM dosyası seçin.");
    }

    private async Task<(int Width, int Height, double Duration, bool Rotated, bool StandardFrameRate)> Probe(string directory, CancellationToken token)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(token);
        timeout.CancelAfter(TimeSpan.FromMinutes(1));
        var output = new StringBuilder();
        await Run("ffprobe", directory, [.. InputOptions, "-select_streams", "V:0",
            "-show_entries", "stream=width,height,sample_aspect_ratio,avg_frame_rate:stream_side_data=rotation:format=duration",
            "-of", "json", "-i", "source"], line => output.AppendLine(line), timeout.Token);

        using var json = JsonDocument.Parse(output.ToString());
        var streams = json.RootElement.GetProperty("streams");
        if (streams.GetArrayLength() == 0 ||
            !json.RootElement.GetProperty("format").TryGetProperty("duration", out var length) ||
            !double.TryParse(length.GetString(), CultureInfo.InvariantCulture, out var duration) ||
            !double.IsFinite(duration) || duration <= 0 || duration > 12 * 3600)
            throw new InvalidDataException("Video süresi okunamadı veya 12 saatlik sınırı aşıyor.");

        var stream = streams[0];
        var width = stream.GetProperty("width").GetInt32();
        var height = stream.GetProperty("height").GetInt32();
        if (width < 2 || height < 2 || width > 8192 || height > 8192)
            throw new InvalidDataException("Kaynak videonun boyutları desteklenmiyor.");
        if (stream.TryGetProperty("sample_aspect_ratio", out var ratio) &&
            ratio.GetString()?.Split(':') is [var a, var b] && int.TryParse(a, out var x) &&
            int.TryParse(b, out var y) && x > 0 && y > 0)
            width = (int)Math.Round(width * (double)x / y);
        var angle = stream.TryGetProperty("side_data_list", out var data)
            ? data.EnumerateArray().Select(item => item.TryGetProperty("rotation", out var r) ? r.GetInt32() : 0).FirstOrDefault(r => r != 0)
            : 0;
        if (angle % 180 != 0) (width, height) = (height, width);
        // Hız bilinmiyorsa veya 30 fps üzerindeyse mevcut kalite profilini kullan.
        var standardFrameRate = stream.TryGetProperty("avg_frame_rate", out var rate) &&
            rate.GetString()?.Split('/') is [var numerator, var denominator] &&
            int.TryParse(numerator, out var frames) && int.TryParse(denominator, out var seconds) &&
            frames > 0 && seconds > 0 && frames <= 30L * seconds;
        return (width, height, duration, angle != 0, standardFrameRate);
    }

    private record Variant(int Width, int Height, int TargetKbps, int MaxKbps)
    {
        public string Prefix => $"{Height}p";

        public static Variant Create(int width, int height, bool standardFrameRate)
        {
            // Yoğun sahneler için üst sınırı koruyup ortalama bit hızını azalt.
            var (target, peak) = height switch
            {
                > 720 => (3500, 5200),
                > 480 => (2050, 2900),
                _ => (1050, 1400)
            };
            return new Variant(width, height, standardFrameRate ? target : peak * 85 / 100, peak);
        }
    }

    public async Task<int> Encode(string directory, Action<int[], int> progress, CancellationToken token)
    {
        var (width, height, duration, rotated, standardFrameRate) = await Probe(directory, token);
        var top = Math.Min(height, Math.Min(1080, (int)(1920d * height / width))) / 2 * 2;
        if (top < 2) throw new InvalidDataException("Video en boy oranı desteklenmiyor.");
        var heights = new[] { top, 720, 480 }.Where(h => h <= top).Distinct().ToArray();
        var variants = heights.Select(h => Variant.Create(
            Math.Max(2, (int)Math.Round(width * (double)h / height / 2) * 2), h,
            standardFrameRate)).ToArray();

        var output = Path.Combine(directory, "output");
        void Report(string line)
        {
            if (line.StartsWith("out_time_us=") && long.TryParse(line.AsSpan(12), out var us))
                progress(heights, (int)Math.Clamp(us / (duration * 10_000), 0, 99));
        }

        async Task ConvertAll(bool hardware)
        {
            token.ThrowIfCancellationRequested();
            // Yeniden başlatmada veya yazılıma geçişte yarım parçaları kullanma.
            if (Directory.Exists(output)) Directory.Delete(output, true);
            Directory.CreateDirectory(output);
            progress(heights, 0);
            await Run("ffmpeg", directory, Arguments(variants, hardware, standardFrameRate), Report, token);
            foreach (var variant in variants)
                if (!File.Exists(Path.Combine(output, variant.Prefix + "_000000.ts")) ||
                    !File.Exists(Path.Combine(output, variant.Prefix + ".m3u8")))
                    throw new InvalidDataException("Video kareleri oluşturulamadı.");
        }

        // Quick Sync desteklenmiyorsa veya donanım bu dosyayı açamazsa aynı kaliteleri libx264 ile üret.
        var useGpu = !rotated && !string.Equals(configuration["Videos:UseQuickSync"], "false", StringComparison.OrdinalIgnoreCase);
        try { await ConvertAll(useGpu); }
        catch (InvalidDataException) when (useGpu && !token.IsCancellationRequested)
        {
            logger.LogInformation("Quick Sync kullanılamadı, video işlemci ile hazırlanıyor.");
            await ConvertAll(false);
        }

        var master = new StringBuilder("#EXTM3U\n#EXT-X-VERSION:6\n#EXT-X-INDEPENDENT-SEGMENTS\n");
        foreach (var variant in variants)
        {
            master.AppendLine($"#EXT-X-STREAM-INF:BANDWIDTH={(variant.MaxKbps + 160) * 1100},RESOLUTION={variant.Width}x{variant.Height}");
            master.AppendLine($"{variant.Prefix}.m3u8");
        }
        await File.WriteAllTextAsync(Path.Combine(output, "master.m3u8"), master.ToString(), token);
        return Math.Max(1, (int)Math.Round(duration));
    }

    private static string[] Arguments(Variant[] variants, bool hardware, bool standardFrameRate)
    {
        // Kaynak bir kez açılır. Aynı kareler birden çok HLS çıkışına dağıtılır.
        List<string> args = [.. InputOptions, "-nostdin", "-y", "-xerror", "-filter_threads", "1"];
        if (hardware)
            args.AddRange(["-init_hw_device", "qsv=hw", "-filter_hw_device", "hw",
                "-hwaccel", "qsv", "-hwaccel_device", "hw", "-hwaccel_output_format", "qsv"]);
        args.AddRange(["-i", "source", "-progress", "pipe:1", "-nostats"]);
        var threads = Math.Clamp(Environment.ProcessorCount / variants.Length / 2, 1, 4);
        foreach (var v in variants)
        {
            args.AddRange(["-map", "0:V:0", "-map", "0:a:0?", "-map_metadata", "-1"]);
            if (hardware)
                args.AddRange(["-vf", $"scale_qsv=w={v.Width}:h={v.Height}:format=nv12,setsar=1",
                    "-c:v", "h264_qsv", "-preset", standardFrameRate ? "medium" : "faster",
                    "-b:v", $"{v.TargetKbps}k", "-forced_idr", "1"]);
            else
                args.AddRange(["-vf", $"scale={v.Width}:{v.Height},setsar=1", "-c:v", "libx264",
                    "-threads:v", threads.ToString(), "-preset", "veryfast", "-crf", standardFrameRate ? "21.5" : "21",
                    "-pix_fmt", "yuv420p", "-sc_threshold", "0"]);
            args.AddRange(["-maxrate", $"{v.MaxKbps}k", "-bufsize", $"{v.MaxKbps * 2}k",
                "-force_key_frames", "expr:gte(t,n_forced*4)", "-c:a", "aac", "-ac", "2", "-b:a", "128k",
                "-f", "hls", "-hls_time", "4", "-hls_playlist_type", "vod", "-hls_flags", "independent_segments",
                "-hls_segment_filename", $"output/{v.Prefix}_%06d.ts", $"output/{v.Prefix}.m3u8"]);
        }
        return [.. args];
    }
}
