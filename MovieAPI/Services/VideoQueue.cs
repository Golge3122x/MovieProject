using System.Text.Json;
using System.Threading.Channels;
using Core.IService;

namespace MovieAPI.Services;

public record VideoState(string Stage, int Percent = 0, int[]? Heights = null, string? Message = null, Guid? JobID = null);

public readonly record struct VideoTarget(int ID, bool IsEpisode = false)
{
    public string Route => IsEpisode ? "Episode" : "Stream";
    public string Url(Guid version) => $"/Video/{Route}/{ID}/{version:N}/master.m3u8";
}

// Tek API örneği, tek kodlayıcı. Tamamlanan yüklemeler yeniden başlatmada diskten kuyruğa döner.
public sealed class VideoQueue : BackgroundService
{
    // MovieID alanı eski job.json dosyalarıyla uyumlu kalır.
    private record Job(int MovieID, int UserID, string PreviousPath, Guid Version, int EpisodeID = 0)
    {
        public VideoTarget Target => EpisodeID > 0 ? new(EpisodeID, true) : new(MovieID);
        public string Url => Target.Url(Version);
    }

    private readonly string root;
    private readonly EpisodeFolders episodes;
    private readonly IServiceScopeFactory scopes;
    private readonly VideoEncoder encoder;
    private readonly ILogger<VideoQueue> logger;

    public VideoQueue(IWebHostEnvironment environment, IConfiguration configuration,
        IServiceScopeFactory scopes, VideoEncoder encoder, ILogger<VideoQueue> logger)
    {
        this.scopes = scopes;
        this.encoder = encoder;
        this.logger = logger;
        root = Path.GetFullPath(configuration["Videos:Directory"] ?? "App_Data/Videos", environment.ContentRootPath);
        episodes = new EpisodeFolders(Path.Combine(root, "episodes"), logger);
    }

    private sealed class Entry(Job job, string stage)
    {
        public Job Job { get; } = job;
        public CancellationTokenSource Stop { get; } = new();
        public VideoState State { get; set; } = new(stage, JobID: job.Version);
        public bool Removed { get; set; }
    }

    private const int Capacity = 4;
    private readonly object gate = new();
    private readonly Channel<Entry> pending = Channel.CreateUnbounded<Entry>(new() { SingleReader = true });
    private readonly Channel<string> retired = Channel.CreateUnbounded<string>(new() { SingleReader = true });
    private readonly Dictionary<VideoTarget, Entry> active = [];
    private readonly Dictionary<VideoTarget, VideoState> finished = [];
    private string Work(Guid version) => Path.Combine(root, "work", version.ToString("N"));
    public string Media(VideoTarget id, Guid version) => id.IsEpisode
        ? episodes.Media(id.ID, version)
        : Path.Combine(root, "media", id.ID.ToString(), version.ToString("N"));

    public async Task OrganizeEpisodes(int? movieID = null, int? episodeID = null)
    {
        try
        {
            using var scope = scopes.CreateScope();
            var series = scope.ServiceProvider.GetRequiredService<ISeriesService>();
            foreach (var row in await series.VideoLocations(movieID, episodeID))
                episodes.Organize(row);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Bölüm klasörleri düzenlenemedi. Bir sonraki başlangıçta tekrar denenecek.");
        }
    }

    public VideoState? Status(VideoTarget id)
    {
        lock (gate) return active.GetValueOrDefault(id)?.State ?? finished.GetValueOrDefault(id);
    }

    public Dictionary<int, VideoState> Active(bool episodes)
    {
        lock (gate) return active.Where(p => p.Key.IsEpisode == episodes).ToDictionary(p => p.Key.ID, p => p.Value.State);
    }

    public VideoState? Cancel(VideoTarget id, Guid version)
    {
        Entry entry;
        bool queued;
        lock (gate)
        {
            // Eski bir sekmedeki düğme aynı filmin yeni yüklemesini durduramaz.
            if (!active.TryGetValue(id, out var current) || current.Job.Version != version) return null;
            entry = current;
            if (entry.State.Stage == "publishing") return null;
            if (entry.State.Stage == "cancelling") return entry.State;
            queued = entry.State.Stage == "queued";
            // API bu sırada yeniden başlarsa iptal edilen iş geri yüklenmesin.
            if (entry.State.Stage != "uploading") File.Delete(Path.Combine(Work(version), "job.json"));
            entry.State = new("cancelling", JobID: version);
            entry.Stop.Cancel();
        }
        // Sırada bekleyenin dizinini ve kapasitesini uzun süren işin bitmesini beklemeden bırak.
        return queued ? Finish(entry, null)! : new VideoState("cancelling", JobID: version);
    }

    private VideoState? Finish(Entry entry, VideoState? result)
    {
        var job = entry.Job;
        Cleanup(Work(job.Version));
        lock (gate)
        {
            if (entry.Stop.IsCancellationRequested)
                result = new("cancelled", JobID: job.Version, Message: string.IsNullOrWhiteSpace(job.PreviousPath)
                    ? "Video hazırlığı iptal edildi." : "Hazırlık iptal edildi. Önceki video korundu.");
            active.Remove(job.Target);
            if (result != null && !entry.Removed) finished[job.Target] = result;
            entry.Stop.Dispose();
            return result;
        }
    }

    public async Task<VideoState?> Upload(VideoTarget id, int user, string previous, Stream body, long length, CancellationToken token)
    {
        Entry entry;
        lock (gate)
        {
            if (active.Count >= Capacity || active.ContainsKey(id)) return null;
            entry = new Entry(new Job(id.IsEpisode ? 0 : id.ID, user, previous, Guid.NewGuid(), id.IsEpisode ? id.ID : 0), "uploading");
            active.Add(id, entry);
            finished.Remove(id);
        }
        var directory = Work(entry.Job.Version);
        using var upload = CancellationTokenSource.CreateLinkedTokenSource(token, entry.Stop.Token);
        try
        {
            Directory.CreateDirectory(directory);
            await using (var source = new FileStream(Path.Combine(directory, "source"), FileMode.CreateNew,
                FileAccess.Write, FileShare.None, 128 * 1024, FileOptions.Asynchronous | FileOptions.SequentialScan))
            {
                await body.CopyToAsync(source, 128 * 1024, upload.Token);
                if (source.Length != length) throw new InvalidDataException("Video yüklemesi yarıda kesildi.");
            }
            var path = Path.Combine(directory, "job.json");
            await File.WriteAllTextAsync(path + ".tmp", JsonSerializer.Serialize(entry.Job), upload.Token);
            lock (gate)
            {
                upload.Token.ThrowIfCancellationRequested();
                File.Move(path + ".tmp", path);
                entry.State = new("queued", JobID: entry.Job.Version);
                pending.Writer.TryWrite(entry);
                return entry.State;
            }
        }
        catch (OperationCanceledException) when (entry.Stop.IsCancellationRequested)
        {
            return Finish(entry, null);
        }
        catch
        {
            Finish(entry, null);
            throw;
        }
    }

    public override async Task StartAsync(CancellationToken cancellationToken)
    {
        if (Directory.Exists(Path.Combine(root, "episodes")))
        {
            episodes.Index();
            await OrganizeEpisodes();
        }
        var folder = Directory.CreateDirectory(Path.Combine(root, "work"));
        foreach (var item in folder.GetDirectories().OrderBy(d => d.CreationTimeUtc))
        {
            if (!Guid.TryParseExact(item.Name, "N", out var version)) continue;
            var file = Path.Combine(item.FullName, "job.json");
            if (!File.Exists(file)) { Cleanup(item.FullName); continue; }
            try
            {
                var job = JsonSerializer.Deserialize<Job>(File.ReadAllText(file));
                if (job == null || job.Version != version || active.Count >= Capacity || active.ContainsKey(job.Target)) continue;
                var moved = Directory.Exists(Media(job.Target, version));
                var entry = new Entry(job, moved ? "publishing" : "queued");
                active.Add(job.Target, entry);
                pending.Writer.TryWrite(entry);
            }
            catch (Exception ex) { logger.LogError(ex, "Video işi okunamadı: {Version}", version); }
        }
        await base.StartAsync(cancellationToken);
    }

    protected override Task ExecuteAsync(CancellationToken stoppingToken)
        => Task.WhenAll(EncodePending(stoppingToken), DeleteRetired(stoppingToken));

    private async Task EncodePending(CancellationToken stoppingToken)
    {
        await foreach (var entry in pending.Reader.ReadAllAsync(stoppingToken))
        {
            var job = entry.Job;
            var id = job.Target;
            var directory = Work(job.Version);
            bool encode;
            lock (gate)
            {
                if (entry.State.Stage == "cancelling") continue;
                encode = entry.State.Stage == "queued";
                if (encode) entry.State = new("processing", JobID: job.Version);
            }

            VideoState? result = null;
            try
            {
                using var scope = scopes.CreateScope();
                var series = id.IsEpisode ? scope.ServiceProvider.GetRequiredService<ISeriesService>() : null;
                if (encode)
                {
                    using var linked = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken, entry.Stop.Token);
                    var duration = await encoder.Encode(directory, (heights, percent) =>
                    {
                        lock (gate)
                            if (entry.State.Stage == "processing")
                                entry.State = new("processing", percent, heights, JobID: job.Version);
                    }, linked.Token);
                    if (id.IsEpisode)
                        await File.WriteAllTextAsync(Path.Combine(directory, "duration"), duration.ToString(), linked.Token);

                    // İptal ile dosyaların kaydedilmesi arasında yalnızca bir işlem geçiş yapabilir.
                    lock (gate)
                    {
                        linked.Token.ThrowIfCancellationRequested();
                        entry.State = new("publishing", 99, JobID: job.Version);
                    }
                    var output = Path.Combine(directory, "output");
                    if (series != null)
                    {
                        var row = (await series.VideoLocations(null, id.ID)).SingleOrDefault()
                            ?? throw new InvalidDataException("Bölüm artık mevcut değil.");
                        episodes.Store(row, job.Version, output);
                    }
                    else
                    {
                        var media = Media(id, job.Version);
                        Directory.CreateDirectory(Path.GetDirectoryName(media)!);
                        Directory.Move(output, media);
                    }
                }
                bool saved;
                string? obsolete;
                if (series != null)
                {
                    saved = await series.FinishVideo(id.ID, job.PreviousPath, job.Url,
                        int.Parse(await File.ReadAllTextAsync(Path.Combine(directory, "duration"))), job.UserID);
                    obsolete = job.PreviousPath;
                }
                else
                {
                    var previous = await scope.ServiceProvider.GetRequiredService<IMovieService>()
                        .PrepareVideo(id.ID, job.PreviousPath, job.Url, job.UserID);
                    saved = previous != null;
                    obsolete = previous?.PendingVideoPath;
                }
                if (!saved)
                {
                    Cleanup(Media(id, job.Version));
                    if (id.IsEpisode) episodes.RemoveEmpty(id.ID);
                    throw new InvalidDataException("Film veya yayın yetkisi değişti. Film bilgilerini kontrol edin.");
                }
                RetireMedia(id, obsolete);
            }
            catch (OperationCanceledException) when (entry.Stop.IsCancellationRequested) { }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { return; }
            catch (Exception ex)
            {
                logger.LogError(ex, "Video {MovieID} hazırlanamadı.", id);
                result = new("error", Message: ex is InvalidDataException ? ex.Message :
                    "Video hazırlanamadı. Sunucu kayıtlarını ve disk alanını kontrol edin.");
            }
            Finish(entry, result);
        }
    }

    private void RetireMedia(VideoTarget id, string? path)
    {
        if (path?.Split('/') is not ["", "Video", var route, var owner, var version, "master.m3u8"] ||
            route != id.Route || owner != id.ID.ToString() || !Guid.TryParseExact(version, "N", out var key)) return;

        var directory = Media(id, key);
        if (!Directory.Exists(directory)) return;
        // Yayın adresini hemen kapat. Binlerce video parçasını HTTP isteği içinde tek tek silme.
        // İş dosyası olmayan geçici dizinler yeniden başlatmada da temizlenir.
        var trash = Work(Guid.NewGuid());
        try
        {
            Directory.Move(directory, trash);
            if (id.IsEpisode) episodes.RemoveEmpty(id.ID);
            retired.Writer.TryWrite(trash);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            logger.LogWarning(ex, "Video taşınamadı, bulunduğu dizinde temizlenecek: {Directory}", directory);
            retired.Writer.TryWrite(directory);
        }
    }

    private async Task DeleteRetired(CancellationToken stoppingToken)
    {
        await foreach (var directory in retired.Reader.ReadAllAsync(stoppingToken))
        {
            for (var attempt = 0; attempt < 4; attempt++)
            {
                try
                {
                    if (Directory.Exists(directory)) Directory.Delete(directory, true);
                    break;
                }
                catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
                {
                    // Devam eden bir akış dosyayı kısa süreliğine kilitlemiş olabilir.
                    if (attempt == 3) logger.LogWarning(ex, "Video dizini temizlenemedi: {Directory}", directory);
                    else await Task.Delay(TimeSpan.FromSeconds(1 << attempt), stoppingToken);
                }
            }
        }
    }

    public void RemoveDeleted(VideoTarget target, string? path)
    {
        Guid? version = null;
        lock (gate)
        {
            finished.Remove(target);
            if (active.TryGetValue(target, out var entry) && entry.Job.PreviousPath == (path ?? ""))
            {
                entry.Removed = true;
                version = entry.Job.Version;
            }
        }
        try
        {
            if (version is Guid job) Cancel(target, job);
        }
        catch (IOException ex) { logger.LogWarning(ex, "Silinen içeriğin video işi durdurulamadı."); }
        catch (UnauthorizedAccessException ex) { logger.LogWarning(ex, "Silinen içeriğin video işi durdurulamadı."); }
        RetireMedia(target, path);
    }

    private void Cleanup(string directory)
    {
        try { if (Directory.Exists(directory)) Directory.Delete(directory, true); }
        catch (Exception ex) { logger.LogWarning(ex, "Video dizini temizlenemedi: {Directory}", directory); }
    }
}
