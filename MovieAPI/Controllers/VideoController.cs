using Core.IService;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using MovieAPI.Services;
using System.Text.RegularExpressions;

namespace MovieAPI.Controllers;

[ApiController]
[Authorize]
[Route("[controller]/[action]")]
public sealed class VideoController(IMovieService movies, ISeriesService series, VideoQueue videos, ILogger<VideoController> logger) : BaseController
{
    private const long MaxBytes = 20L * 1024 * 1024 * 1024;

    private static VideoTarget? Target(int movieID, int episodeID) => (movieID, episodeID) switch
    {
        (> 0, 0) => new(movieID),
        (0, > 0) => new(episodeID, true),
        _ => null
    };

    private async Task<string?> CurrentPath(VideoTarget target)
    {
        if (target.IsEpisode)
            return await series.Episode(target.ID) is { } episode ? episode.VideoPath ?? "" : null;
        return (await movies.MovieVideo(target.ID))?.CurrentPath;
    }

    [HttpPut]
    [Consumes("application/octet-stream")]
    [RequestSizeLimit(MaxBytes)]
    public async Task<IActionResult> Upload([FromQuery] int movieID, [FromQuery] int episodeID, [FromServices] VideoEncoder encoder, CancellationToken token)
    {
        if (!ActiveRoleID) return Forbid();
        if (Target(movieID, episodeID) is not { } target) return BadRequest();
        if (Request.ContentLength is not (> 0 and <= MaxBytes))
            return BadRequest(new { errorMessage = "En fazla 20 GB boyutunda, boş olmayan bir dosya seçin." });
        if (!encoder.Available)
            return StatusCode(503, new { errorMessage = "Sunucuda FFmpeg ve FFprobe kurulumunu kontrol edin." });
        try
        {
            var path = await CurrentPath(target);
            if (path == null) return BadRequest(new { errorMessage = "Geçerli bir film veya bölüm seçin." });
            var state = await videos.Upload(target, ActiveUserID, path, Request.Body,
                Request.ContentLength.Value, token);
            if (state == null)
                return Conflict(new { errorMessage = "Bu video zaten hazırlanıyor veya kuyruk dolu. Biraz sonra tekrar deneyin." });
            if (state.Stage == "cancelled")
            {
                // Başka bir sekme aktarımı iptal etti. Kalan dosya verisini okumayı durdur.
                HttpContext.Abort();
                return new EmptyResult();
            }
            return Ok200(state);
        }
        catch (InvalidDataException ex) { return BadRequest(new { errorMessage = ex.Message }); }
        catch (OperationCanceledException) when (token.IsCancellationRequested) { return new EmptyResult(); }
        catch (Exception ex)
        {
            logger.LogError(ex, "Film {MovieID} için yükleme başarısız.", movieID);
            return StatusCode(500, new { errorMessage = "Yükleme tamamlanamadı. Filmi ve sunucudaki boş alanı kontrol edin." });
        }
    }

    [HttpGet]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Active(bool episodes = false, bool includeReady = false)
    {
        if (!ActiveRoleID) return Forbid();
        var active = videos.Active(episodes);
        var result = new Dictionary<int, object>();
        if (!episodes)
        {
            if (!includeReady) return Ok200(active);
            foreach (var (id, state) in active) result[id] = state;
            foreach (var film in await movies.PendingVideos(ActiveUserID))
                result.TryAdd(film.MovieID, new
                {
                    stage = "ready", percent = 100, film.MovieID, name = film.MovieName,
                    videoPath = film.PendingVideoPath, publishedVideoPath = film.VideoPath, isPublished = false
                });
            return Ok200(result);
        }
        if (active.Count == 0 && !includeReady) return Ok200(result);
        var transfers = await series.VideoTransfers(active.Keys.ToArray(), includeReady, ActiveUserID);
        foreach (var episode in transfers)
        {
            var state = active.GetValueOrDefault(episode.EpisodeID) ?? new VideoState("ready", 100);
            result[episode.EpisodeID] = new
            {
                state.Stage, state.Percent, state.Heights, state.JobID,
                episode.MovieID, episode.IsPublished, episode.VideoPath,
                name = $"{episode.MovieName} · S{episode.SeasonNumber} B{episode.EpisodeNumber} · {episode.EpisodeName}"
            };
        }
        return Ok200(result);
    }

    [HttpPost]
    public IActionResult Cancel([FromQuery] int movieID, [FromQuery] int episodeID, [FromQuery] Guid jobID)
    {
        if (!ActiveRoleID) return Forbid();
        if (Target(movieID, episodeID) is not { } target || jobID == Guid.Empty) return BadRequest();
        try
        {
            var state = videos.Cancel(target, jobID);
            if (state == null)
                return Conflict(new { errorMessage = "Bu işlem sona erdi veya video kaydediliyor." });
            return Ok200(state);
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            logger.LogError(ex, "Film {MovieID} için hazırlık iptal edilemedi.", movieID);
            return StatusCode(500, new { errorMessage = "Hazırlık durdurulamadı. Tekrar deneyin." });
        }
    }

    [HttpPut]
    public async Task<IActionResult> Publish([FromQuery] int movieID, [FromBody] string expectedPath)
    {
        if (!ActiveRoleID) return Forbid();
        if (movieID <= 0 || string.IsNullOrWhiteSpace(expectedPath) || expectedPath.Length > 1000) return BadRequest();
        var target = new VideoTarget(movieID);
        if (videos.Status(target) is { Stage: not ("cancelled" or "error") })
            return Conflict(new { errorMessage = "Video hazırlığı devam ediyor." });
        var previous = await movies.PublishVideo(movieID, expectedPath, ActiveUserID);
        if (previous == null)
            return Conflict(new { errorMessage = "Video değişti veya zaten yayımlandı. Kaydı yeniden açın." });
        // Önceki sürümle birlikte varsa eski iptal veya hata durumunu da kaldır.
        videos.RemoveDeleted(target, previous.VideoPath);
        return Ok200(true);
    }

    [HttpDelete]
    public async Task<IActionResult> Delete([FromQuery] int movieID, [FromQuery] int episodeID, [FromBody] string expectedPath,
        [FromQuery] bool pending = false)
    {
        if (!ActiveRoleID) return Forbid();
        if (Target(movieID, episodeID) is not { } target || string.IsNullOrWhiteSpace(expectedPath) || expectedPath.Length > 1000)
            return BadRequest(new { errorMessage = "Silinecek film veya bölüm videosunu seçin." });
        if (videos.Status(target) is { Stage: not ("cancelled" or "error") })
            return Conflict(new { errorMessage = "Yeni bir video hazırlanıyor. Önce hazırlığı iptal edin veya tamamlanmasını bekleyin." });
        try
        {
            var removed = await movies.DeleteVideo(target.IsEpisode ? null : target.ID,
                target.IsEpisode ? target.ID : null, expectedPath, ActiveUserID, pending);
            if (removed == null)
                return Conflict(new { errorMessage = "Video değiştirildi veya silindi. Kaydı yeniden açın." });
            videos.RemoveDeleted(target, removed);
            return Ok200(true);
        }
        catch (SqlException ex) when (ex.Number == 60102) { return Forbid(); }
        catch (Exception ex)
        {
            logger.LogError(ex, "Video silinemedi: {Target}", target);
            return StatusCode(500, new { errorMessage = "Video silinemedi. Tekrar deneyin." });
        }
    }

    [HttpGet]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Status([FromQuery] int movieID, [FromQuery] int episodeID)
    {
        if (!ActiveRoleID) return Forbid();
        if (Target(movieID, episodeID) is not { } target) return BadRequest();
        var state = videos.Status(target);
        if (target.IsEpisode && state is { Stage: not ("cancelled" or "error") }) return Ok200(state);
        var episode = target.IsEpisode ? await series.Episode(target.ID) : null;
        var film = target.IsEpisode ? null : await movies.MovieVideo(target.ID);
        if (episode == null && film == null) return NotFound(new { errorMessage = "İçerik artık mevcut değil." });
        var path = film?.CurrentPath ?? episode?.VideoPath;
        state ??= string.IsNullOrWhiteSpace(path) ? new VideoState("empty") : new VideoState("ready", 100);
        return Ok200(new { state.Stage, state.Percent, state.JobID, state.Heights, state.Message,
            videoPath = path, publishedVideoPath = film?.VideoPath,
            isPublished = episode?.IsPublished ?? (film?.PendingVideoPath == null && !string.IsNullOrWhiteSpace(path)) });
    }

    [HttpGet("{movieID:int:min(1)}/{version:guid}/{file}")]
    [AllowAnonymous]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Stream(int movieID, Guid version, string file)
    {
        var target = new VideoTarget(movieID);
        if ((await movies.MovieVideo(movieID))?.VideoPath != target.Url(version)) return NotFound();
        return Segment(target, version, file);
    }

    [HttpGet("{episodeID:int:min(1)}/{version:guid}/{file}")]
    [AllowAnonymous]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Episode(int episodeID, Guid version, string file)
    {
        var target = new VideoTarget(episodeID, true);
        var episode = await series.Episode(episodeID);
        if (episode?.IsPublished != true || episode.VideoPath != target.Url(version)) return NotFound();
        return Segment(target, version, file);
    }

    private IActionResult Segment(VideoTarget target, Guid version, string file)
    {
        if (!Regex.IsMatch(file, @"\A(?:master\.m3u8|[0-9]{1,4}p(?:\.m3u8|_[0-9]{6}\.ts))\z"))
            return NotFound();
        var path = Path.Combine(videos.Media(target, version), file);
        if (!System.IO.File.Exists(path)) return NotFound();
        return PhysicalFile(path, file.EndsWith(".ts") ? "video/mp2t" : "application/vnd.apple.mpegurl",
            enableRangeProcessing: true);
    }
}
