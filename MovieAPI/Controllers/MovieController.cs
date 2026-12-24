using Core.DTOs;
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
    public class MovieController(IMovieService movieService, PosterStorage posters, ILogger<MovieController> logger) : BaseController
    {

        IMovieService _movieService = movieService;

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
        [HttpGet("{key:guid}")]
        [AllowAnonymous]
        [ResponseCache(Duration = 86400)]
        public IActionResult Poster(Guid key)
        {
            var path = posters.FilePath(key);
            if (!System.IO.File.Exists(path)) return NotFound();
            return PhysicalFile(path, "image/jpeg");
        }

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
            string? uploaded = null;
            try
            {
                var previous = movieSave.MovieID > 0
                    ? (await _movieService.MovieSELECT(movieSave.MovieID)).PhotoPath : null;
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
                var path = uploaded ?? movieSave.PhotoPath.Trim();
                var result = await _movieService.MovieSAVE(movieSave.MovieID, movieSave.MovieName.Trim(),
                    movieSave.Description?.Trim() ?? "", path, movieSave.MovieIMDBPoint,
                    ActiveUserID, movieSave.CategoryIDs);
                if (previous != path) await RemoveUnusedPoster(previous);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                if (PosterStorage.IsStored(uploaded, out var key)) posters.Delete(key);
                return HandleException(ex);
            }
        }

        private async Task RemoveUnusedPoster(string? previous)
        {
            if (!PosterStorage.IsStored(previous, out var key)) return;
            try
            {
                if (!await _movieService.IsPosterInUse(previous!))
                    posters.Delete(key);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Eski kapak fotoğrafının kullanım durumu kontrol edilemedi.");
            }
        }


        [HttpDelete]
        [Authorize]
        public async Task<IActionResult> MovieDelete(int movieID)
        {
            try
            {
                if (!ActiveRoleID) return Forbid();
                var previous = (await _movieService.MovieSELECT(movieID)).PhotoPath;
                var result = await _movieService.MovieDELETE(movieID, ActiveUserID);
                await RemoveUnusedPoster(previous);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
    }
}
