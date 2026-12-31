using Core.IService;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MovieAPI.Models;
using MovieAPI.Services;
using SixLabors.ImageSharp;

namespace MovieAPI.Controllers
{
    [ApiController]
    [Route("[Controller]/[Action]")]
    public class DirectorController(IDirectorService directorService, IMovieService movies, PosterStorage photos) : BaseController
    {
        IDirectorService _directorService = directorService;

        #region ..: DIRECTOR LIST :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> DirectorList()
        {
            try
            {
                var result = await _directorService.DirectorLIST();
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: DIRECTOR SELECT :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> DirectorSelect(int directorID)
        {
            try
            {
                var result = await _directorService.DirectorSELECT(directorID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: DIRECTOR SAVE :..
        [HttpPost]
        [Authorize]
        public Task<IActionResult> DirectorSave([FromBody] DirectorSaveModel model) => Save(model, null);

        [HttpPost]
        [Authorize]
        [RequestSizeLimit(PosterStorage.MaxBytes + 512 * 1024)]
        public Task<IActionResult> DirectorSaveWithPhoto([FromForm] DirectorUploadModel model) => Save(model, model.Photo);

        private async Task<IActionResult> Save(DirectorSaveModel model, IFormFile? photo)
        {
            if (!ActiveRoleID) return Forbid();
            if (model.BirthDate > DateOnly.FromDateTime(DateTime.Today))
                return BadRequest(new { errorMessage = "Doğum tarihi gelecekte olamaz." });
            string? uploaded = null;
            try
            {
                var previous = model.DirectorID > 0 ? (await _directorService.DirectorSELECT(model.DirectorID)).PhotoPath : null;
                if (photo != null)
                {
                    try
                    {
                        uploaded = await photos.SaveAsync(photo, portrait: true);
                    }
                    catch (Exception ex) when (ex is InvalidDataException or UnknownImageFormatException or InvalidImageContentException or NotSupportedException)
                    {
                        return BadRequest(new { errorMessage = "Fotoğraf okunamadı. En fazla 5 MB boyutunda JPG, PNG veya WebP dosyası seçin." });
                    }
                }
                var path = uploaded ?? model.PhotoPath;
                var result = await _directorService.DirectorSAVE(ActiveUserID, model.DirectorID, model.FirstName, model.LastName, model.Biography,
                                                                model.BirthDate, path);
                if (previous != path) await photos.RemoveUnusedAsync(previous, movies);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                await photos.RemoveUnusedAsync(uploaded, movies);
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: DIRECTOR DELETE :..
        [HttpDelete]
        [Authorize]
        public async Task<IActionResult> DirectorDelete(int directorID)
        {
            if (!ActiveRoleID) return Forbid();
            try
            {
                var previous = (await _directorService.DirectorSELECT(directorID)).PhotoPath;
                var result = await _directorService.DirectorDELETE(ActiveUserID, directorID);
                await photos.RemoveUnusedAsync(previous, movies);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
    } 
    #endregion
}
