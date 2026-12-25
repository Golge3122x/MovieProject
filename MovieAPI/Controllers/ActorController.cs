using Core.IService;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MovieAPI.Models;
using MovieAPI.Services;
using SixLabors.ImageSharp;

namespace MovieAPI.Controllers
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class ActorController(IActorService actorService, IMovieService movies, PosterStorage photos) : BaseController
    {
        IActorService _actorService = actorService;

        #region ..: ACTOR LIST :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> ActorList()
        {
            try
            {
                var result = await _actorService.ActorLIST();
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: ACTOR SELECT :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> ActorSelect(int actorID)
        {
            try
            {
                var result = await _actorService.ActorSELECT(actorID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: ACTOR SAVE :..
        [HttpPost]
        [Authorize]
        public Task<IActionResult> ActorSave([FromBody] ActorSaveModel actorSave) => Save(actorSave, null);

        [HttpPost]
        [Authorize]
        [RequestSizeLimit(PosterStorage.MaxBytes + 512 * 1024)]
        public Task<IActionResult> ActorSaveWithPhoto([FromForm] ActorUploadModel model) => Save(model, model.Photo);

        private async Task<IActionResult> Save(ActorSaveModel actor, IFormFile? photo)
        {
            if (!ActiveRoleID) return Forbid();
            if (actor.BirthDate > DateOnly.FromDateTime(DateTime.Today))
                return BadRequest(new { errorMessage = "Doğum tarihi gelecekte olamaz." });
            string? uploaded = null;
            try
            {
                var previous = actor.ActorId > 0 ? (await _actorService.ActorSELECT(actor.ActorId)).PhotoPath : null;
                if (photo != null) uploaded = await photos.SaveAsync(photo, portrait: true);
                var path = uploaded ?? actor.PhotoPath?.Trim() ?? "";
                var result = await _actorService.ActorSAVE(ActiveUserID, actor.ActorId, actor.FirstName.Trim(),
                    actor.LastName.Trim(), actor.Biography?.Trim() ?? "", actor.BirthDate, path);
                if (previous != path) await photos.RemoveUnusedAsync(previous, movies);
                return Ok200(result);
            }
            catch (Exception ex) when (uploaded == null && ex is InvalidDataException or UnknownImageFormatException or InvalidImageContentException or NotSupportedException)
            {
                return BadRequest(new { errorMessage = "Fotoğraf okunamadı. En fazla 5 MB boyutunda JPG, PNG veya WebP dosyası seçin." });
            }
            catch (Exception ex)
            {
                if (PosterStorage.IsStored(uploaded, out var key)) photos.Delete(key);
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: ACTOR DELETE :..
        [HttpDelete]
        [Authorize]
        public async Task<IActionResult> ActorDelete(int actorID)
        {
            try
            {
                if (!ActiveRoleID) return Forbid();
                var previous = (await _actorService.ActorSELECT(actorID)).PhotoPath;
                var result = await _actorService.ActorDELETE(ActiveUserID, actorID);
                await photos.RemoveUnusedAsync(previous, movies);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        } 
        #endregion
    }
}
