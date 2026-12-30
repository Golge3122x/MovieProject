using Core.IService;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MovieAPI.Models;

namespace MovieAPI.Controllers
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class MovieReactionsController(IMovieReactionsService movieReactionsService) : BaseController
    {
        IMovieReactionsService _movieReactionsService = movieReactionsService;

        #region ..: MOVIE REACTION SELECT :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> MovieReactionSelect(int movieID)
        {
            try
            {
                var result = await _movieReactionsService.MovieReactionSELECT(ActiveUserID, movieID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: MOVIE REACTION SAVE :..
        [HttpPost]
        [Authorize]
        public async Task<IActionResult> MovieReactionSave([FromBody] MovieReactionSaveModel model)
        {
            try
            {
                var result = await _movieReactionsService.MovieReactionSAVE(ActiveUserID, model.MovieID, model.IsLike);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: MOVIE REACTION DELETE :..
        [HttpDelete]
        [Authorize]
        public async Task<IActionResult> MovieReactionDelete(int movieID)
        {
            try
            {
                var result = await _movieReactionsService.MovieReactionDELETE(ActiveUserID, movieID);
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
