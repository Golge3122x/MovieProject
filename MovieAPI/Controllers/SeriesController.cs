using Core.DTOs;
using Core.IService;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using MovieAPI.Services;
using SixLabors.ImageSharp;
using System.Text.Json;

namespace MovieAPI.Controllers;

[ApiController, Authorize]
[Route("[controller]/[action]")]
public sealed class SeriesController(ISeriesService series, IMovieService movies, PosterStorage posters,
    VideoQueue videos, ILogger<SeriesController> logger) : BaseController
{
    public sealed class EditForm
    {
        public required string Data { get; set; }
        public IFormFile? Photo { get; set; }
    }

    [HttpGet, AllowAnonymous]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Seasons(int movieID)
        => Ok200(await series.List(movieID, null));

    [HttpGet]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Manage(int movieID)
    {
        if (!ActiveRoleID) return Forbid();
        return Ok200(await series.List(movieID, ActiveUserID));
    }

    [HttpPost, RequestSizeLimit(PosterStorage.MaxBytes + 512 * 1024)]
    public Task<IActionResult> SaveSeason([FromForm] EditForm form)
        => Save<SeasonDTO>(form, (season, photo) =>
        {
            season.PhotoPath = photo;
            return series.SaveSeason(season, ActiveUserID);
        });

    [HttpPost, RequestSizeLimit(PosterStorage.MaxBytes + 512 * 1024)]
    public Task<IActionResult> SaveEpisode([FromForm] EditForm form)
        => Save<EpisodeDTO>(form, (episode, photo) =>
        {
            episode.PhotoPath = photo;
            return series.SaveEpisode(episode, ActiveUserID);
        });

    private async Task<IActionResult> Save<T>(EditForm form, Func<T, string?, Task<SeriesSaveResult?>> save)
        where T : class
    {
        if (!ActiveRoleID) return Forbid();
        string? path = null;
        var committed = false;
        try
        {
            var model = JsonSerializer.Deserialize<T>(form.Data, JsonSerializerOptions.Web);
            if (model == null || !TryValidateModel(model))
                return BadRequest(new { errorMessage = "Ad, numara ve tarih alanlarını kontrol edin." });
            if (form.Photo != null) path = await posters.SaveAsync(form.Photo);
            var result = await save(model, path);
            if (result == null) return NotFound(new { errorMessage = "Kayıt bulunamadı. Listeyi yenileyin." });
            committed = true;
            if (model is SeasonDTO { SeasonID: > 0 } season)
                await videos.OrganizeEpisodes(movieID: season.MovieID);
            if (model is EpisodeDTO { EpisodeID: > 0 } episode)
                await videos.OrganizeEpisodes(episodeID: episode.EpisodeID);
            if (path != null) await posters.RemoveUnusedAsync(result.PreviousPhoto, movies);
            return Ok200(new { result.Result });
        }
        catch (JsonException) { return BadRequest(new { errorMessage = "Form bilgileri okunamadı." }); }
        catch (InvalidDataException ex) { return BadRequest(new { errorMessage = ex.Message }); }
        catch (Exception ex) when (ex is UnknownImageFormatException or InvalidImageContentException or NotSupportedException)
        { return BadRequest(new { errorMessage = "Geçerli bir JPG, PNG veya WebP seçin." }); }
        catch (SqlException ex) { return DatabaseError(ex); }
        finally
        {
            if (!committed && PosterStorage.IsStored(path, out var key)) posters.Delete(key);
        }
    }

    [HttpPut]
    public async Task<IActionResult> Publish(int episodeID, [FromBody] bool published)
    {
        if (!ActiveRoleID) return Forbid();
        try
        {
            await series.Publish(episodeID, published, ActiveUserID);
            return Ok200(published);
        }
        catch (SqlException ex) { return DatabaseError(ex); }
    }

    [HttpDelete]
    public Task<IActionResult> DeleteEpisode(int episodeID)
        => Delete(() => series.DeleteEpisode(episodeID, ActiveUserID));

    [HttpDelete]
    public Task<IActionResult> DeleteSeason(int seasonID)
        => Delete(() => series.DeleteSeason(seasonID, ActiveUserID));

    private async Task<IActionResult> Delete(Func<Task<EpisodeDTO[]>> remove)
    {
        if (!ActiveRoleID) return Forbid();
        try
        {
            var removed = await remove();
            if (removed.Length == 0) return NotFound(new { errorMessage = "Kayıt artık mevcut değil." });
            foreach (var row in removed)
            {
                if (row.EpisodeID > 0) videos.RemoveDeleted(new(row.EpisodeID, true), row.VideoPath);
                await posters.RemoveUnusedAsync(row.PhotoPath, movies);
            }
            return Ok200(true);
        }
        catch (SqlException ex) { return DatabaseError(ex); }
    }

    private IActionResult DatabaseError(SqlException ex)
    {
        if (ex.Number == 60102) return Forbid();
        if (ex.Number is 2601 or 2627) return Conflict(new { errorMessage = "Bu numara zaten kullanılıyor." });
        if (ex.Number is 60103 or 60104) return BadRequest(new { errorMessage = ex.Message });
        if (ex.Number == 547) return Conflict(new { errorMessage = "Bağlı kayıt veya alanlar geçersiz. Listeyi yenileyin." });
        logger.LogError(ex, "Dizi işlemi tamamlanamadı.");
        return StatusCode(500, new { errorMessage = "Dizi işlemi tamamlanamadı." });
    }
}
