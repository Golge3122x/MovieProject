using Core.IService;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MovieAPI.Models;

namespace MovieAPI.Controllers
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class MovieActorsController(IMovieActorsService movieActorsService) : BaseController
    {
        IMovieActorsService _movieActorsService = movieActorsService;

        #region ..: MOVIE ACTORS LIST :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> MovieActorsList(int? movieID = null)
        {
            try
            {
                var result = await _movieActorsService.MovieActorsLIST(movieID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: MOVIE ACTORS SELECT :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> MovieActorsSelect(int actorID, int movieID)
        {
            try
            {
                var result = await _movieActorsService.MovieActorsSELECT(actorID, movieID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: MOVIE ACTORS SAVE :..
        [HttpPost]
        [Authorize]
        public async Task<IActionResult> MovieActorsSave([FromBody] MovieActorsSaveModel model)
        {
            if (!ActiveRoleID) return Forbid();
            if (model.CharacterName.Length > 100) return BadRequest();
            try
            {
                var result = await _movieActorsService.MovieActorsSAVE(ActiveUserID, model.ActorID, model.MovieID, model.CharacterName,
                                                                       model.IsNew, model.OldMovieID, model.OldActorID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: MOVIE ACTORS DELETE :..
        [HttpDelete]
        [Authorize]
        public async Task<IActionResult> MovieActorsDelete(int movieID, int actorID)
        {
            if (!ActiveRoleID) return Forbid();
            try
            {
                var result = await _movieActorsService.MovieActorsDELETE(ActiveUserID, movieID, actorID);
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
