using Core.IService;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using MovieAPI.Models;
using MovieAPI.Services;
using SixLabors.ImageSharp;
using System.Text.Json;

namespace MovieAPI.Controllers
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class MovieController(IMovieService movieService, PosterStorage posters, VideoQueue videos, ILogger<MovieController> logger) : BaseController
    {

        private readonly IMovieService _movieService = movieService;

        #region ..: SHOWCASE :..
        [HttpGet]
        [AllowAnonymous]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        public async Task<IActionResult> Showcase()
        {
            try
            {
                return Ok200(await _movieService.ShowcaseList());
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Vitrin sırası okunamadı.");
                return StatusCode(500, new { errorMessage = "Vitrin yüklenemedi." });
            }
        }

        [HttpPut]
        [Authorize]
        public async Task<IActionResult> SaveShowcase([FromBody] ShowcaseModel model)
        {
            if (!ActiveRoleID) return Forbid();
            if (model.MovieIds.Any(id => id <= 0) || model.MovieIds.Distinct().Count() != model.MovieIds.Length)
                return BadRequest(new { errorMessage = "Her filmi yalnızca bir kez ekleyin." });
            try
            {
                if (!await _movieService.SaveShowcase(model.MovieIds, model.PreviousIds, ActiveUserID))
                    return Conflict(new { errorMessage = "Vitrin başka bir oturumda değişti. Listeyi yenileyin." });
                return Ok200(model.MovieIds);
            }
            catch (UnauthorizedAccessException) { return Forbid(); }
            catch (SqlException ex) when (ex.Number == 547)
            {
                return Conflict(new { errorMessage = "Seçilen filmlerden biri artık mevcut değil. Listeyi yenileyin." });
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Vitrin sırası kaydedilemedi.");
                return StatusCode(500, new { errorMessage = "Vitrin kaydedilemedi. Lütfen tekrar deneyin." });
            }
        }

        #endregion

        #region ..: MOVIE LIST :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> MovieList()
        {
            try
            {
                var result = await _movieService.MovieLIST();
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        [HttpGet]
        [AllowAnonymous]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        public async Task<IActionResult> Activity()
        {
            try
            {
                return Ok200(await _movieService.ActivityList());
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }

        #region ..: MOVIE SELECT :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> MovieSelect(int movieID)
        {
            try
            {
                var result = await _movieService.MovieSELECT(movieID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: MOVIE POSTER :..
        [HttpGet("{key:guid}")]
        [AllowAnonymous]
        [ResponseCache(Duration = 86400)]
        public IActionResult Poster(Guid key)
        {
            var path = posters.FilePath(key);
            if (!System.IO.File.Exists(path)) return NotFound();
            return PhysicalFile(path, "image/jpeg");
        }
        #endregion

        #region ..: MOVIE SAVE :..
        [HttpPost]
        [Authorize]
        public Task<IActionResult> MovieSave([FromBody] MovieSaveModel movieSave) => Save(movieSave, null);

        [HttpPost]
        [Authorize]
        [RequestSizeLimit(PosterStorage.MaxBytes + 512 * 1024)]
        public async Task<IActionResult> MovieSaveWithPoster([FromForm] MovieUploadModel upload)
        {
            if (!ActiveRoleID) return Forbid();
            try
            {
                var movie = JsonSerializer.Deserialize<MovieSaveModel>(upload.Movie, JsonSerializerOptions.Web);
                if (movie == null || !TryValidateModel(movie)) return ValidationProblem();
                return await Save(movie, upload.Poster);
            }
            catch (JsonException)
            {
                return BadRequest(new { errorMessage = "Film bilgileri okunamadı." });
            }
        }

        private async Task<IActionResult> Save(MovieSaveModel movieSave, IFormFile? poster)
        {
            if (!ActiveRoleID) return Forbid();
            if (movieSave.TypeChange != null && (movieSave.MovieID <= 0 || !movieSave.IsSeries.HasValue))
                return BadRequest(new { errorMessage = "Dönüştürülecek kaydı ve yeni türünü seçin." });
            if (movieSave.Cast is { } cast && (cast.Any(role => role == null) ||
                cast.DistinctBy(role => role.ActorID).Count() != cast.Length))
                return BadRequest(new { errorMessage = "Bir oyuncu aynı filme yalnızca bir kez eklenebilir." });
            if (movieSave.DirectorIDs is { } ids && (ids.Any(id => id <= 0) || ids.Distinct().Count() != ids.Length))
                return BadRequest(new { errorMessage = "Geçerli ve birbirinden farklı yönetmenler seçin." });
            string? uploaded = null;
            var committed = false;
            try
            {
                var previous = movieSave.MovieID > 0
                    ? await _movieService.MovieSELECT(movieSave.MovieID)
                    : null;
                if (poster != null)
                {
                    try
                    {
                        uploaded = await posters.SaveAsync(poster);
                    }
                    catch (InvalidDataException ex)
                    {
                        return BadRequest(new { errorMessage = ex.Message });
                    }
                    catch (Exception ex) when (ex is UnknownImageFormatException or InvalidImageContentException or NotSupportedException)
                    {
                        return BadRequest(new { errorMessage = "Kapak fotoğrafı okunamadı. JPG, PNG veya WebP dosyası seçin." });
                    }
                }

                var photoPath = uploaded ?? movieSave.PhotoPath.Trim();
                // Boş yol gönderildiğinde kayıt işlemi mevcut videoyu korur.
                var videoPath = movieSave.VideoPath?.Trim() ?? string.Empty;

                var result = await _movieService.MovieSAVE(
                    movieID: movieSave.MovieID,
                    movieName: movieSave.MovieName.Trim(),
                    description: movieSave.Description?.Trim() ?? string.Empty,
                    photoPath: photoPath,
                    videoPath: videoPath,
                    movieIMDBPoint: movieSave.MovieIMDBPoint,
                    activeUserID: ActiveUserID,
                    categoryIDs: movieSave.CategoryIDs,
                    cast: movieSave.Cast,
                    directorIDs: movieSave.DirectorIDs,
                    isSeries: movieSave.IsSeries,
                    typeChange: movieSave.TypeChange);

                committed = true;
                if (previous?.IsSeries == true && movieSave.IsSeries != false && previous.MovieName != movieSave.MovieName.Trim())
                    await videos.OrganizeEpisodes(movieID: result.Result);
                // Dosya silme ve kuyruk iptali SQL işlemi geri alınamayacak noktaya geldikten sonra yapılır.
                foreach (var removed in result.Removed)
                {
                    if (removed.EpisodeID > 0)
                        videos.RemoveDeleted(new(removed.EpisodeID, true), removed.VideoPath);
                    else if (removed.SeasonID == 0)
                    {
                        videos.RemoveDeleted(new(result.Result), removed.VideoPath);
                        if (removed.PendingVideoPath != null)
                            videos.RemoveDeleted(new(result.Result), removed.PendingVideoPath);
                    }
                }
                foreach (var photo in result.Removed.Select(r => r.PhotoPath).Distinct())
                    await posters.RemoveUnusedAsync(photo, _movieService);
                if (previous != null && previous.PhotoPath != photoPath)
                    await posters.RemoveUnusedAsync(previous.PhotoPath, _movieService);
                return Ok200(new { result.Result });
            }
            catch (System.Data.DBConcurrencyException ex) { return Conflict(new { errorMessage = ex.Message }); }
            catch (SqlException ex) when (ex.Number == 60101) { return Conflict(new { errorMessage = ex.Message }); }
            catch (SqlException ex) when (ex.Number == 60100) { return BadRequest(new { errorMessage = ex.Message }); }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
            finally
            {
                if (!committed && PosterStorage.IsStored(uploaded, out var key)) posters.Delete(key);
            }
        }

        #endregion

        #region ..: MOVIE DELETE :..
        [HttpDelete]
        [Authorize]
        public async Task<IActionResult> MovieDelete(int movieID, [FromServices] ISeriesService series)
        {
            try
            {
                if (!ActiveRoleID) return Forbid();
                var previous = await _movieService.MovieSELECT(movieID);
                var seasons = previous.IsSeries ? await series.List(movieID, ActiveUserID) : [];
                var result = await _movieService.MovieDELETE(movieID, ActiveUserID);
                var media = result.Removed.Single();
                videos.RemoveDeleted(new(movieID), media.VideoPath);
                if (media.PendingVideoPath != null) videos.RemoveDeleted(new(movieID), media.PendingVideoPath);
                foreach (var season in seasons)
                {
                    await posters.RemoveUnusedAsync(season.PhotoPath, _movieService);
                    foreach (var episode in season.Episodes)
                    {
                        videos.RemoveDeleted(new(episode.EpisodeID, true), episode.VideoPath);
                        await posters.RemoveUnusedAsync(episode.PhotoPath, _movieService);
                    }
                }
                await posters.RemoveUnusedAsync(previous.PhotoPath, _movieService);
                return Ok200(new { result.Result });
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion
    }
}
