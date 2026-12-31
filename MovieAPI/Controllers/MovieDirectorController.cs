using Core.IService;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MovieAPI.Models;

namespace MovieAPI.Controllers
{
    [ApiController]
    [Route("[Controller]/[Action]")]
    public class MovieDirectorController(IMovieDirectorService movieDirectorService) : BaseController
    {
        IMovieDirectorService _movieDirectorService = movieDirectorService;

        #region ..: MOVIE DIRETOR LIST :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> MovieDirectorList(int? movieID = null)
        {
            try
            {
                var result = await _movieDirectorService.MovieDirectorLIST(movieID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: MOVIE DIRECTOR SELECT :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> MovieDirectorSelect(int directorID, int movieID)
        {
            try
            {
                var result = await _movieDirectorService.MovieDirectorSELECT(directorID, movieID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: MOVIE DIRECTOR SAVE :..
        [HttpPost]
        [Authorize]
        public async Task<IActionResult> MovieDirectorSave([FromBody] MovieDirectorSaveModel model)
        {
            try
            {
                var result = await _movieDirectorService.MovieDirectorSAVE(ActiveUserID, model.DirectorID, model.MovieID, model.IsNew, model.OldMovieID, model.OldDirectorID);
                return Ok200(result);
            }
            catch (Exception ex)
            {

                return HandleException(ex);
            }
        }
        #endregion

        #region ..: MOVIE DIRECTOR DELETE :..
        [HttpDelete]
        [Authorize]
        public async Task<IActionResult> MovieDirectorDelete(int movieID, int directorID)
        {
            try
            {
                var result = await _movieDirectorService.MovieDirectorDELETE(ActiveUserID, movieID, directorID);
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
