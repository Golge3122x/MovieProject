using Core.IService;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MovieAPI.Models;

namespace MovieAPI.Controllers
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class MovieCategoryController(IMovieCategoryService movieCategoryService) : BaseController
    {
        IMovieCategoryService _movieCategoryService = movieCategoryService;

        #region ..: MOVIE CATEGORY LIST :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> MovieCategoryList()
        {
            try
            {
                var result = await _movieCategoryService.MovieCategoryLIST();
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: MOVIE CATEGORY SELECT :..
        [HttpGet]
        [AllowAnonymous]
        public async Task<IActionResult> MovieCategorySelect(int movieID, int categoryID)
        {
            try
            {
                var result = await _movieCategoryService.MovieCategorySELECT(movieID, categoryID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: MOVIE CATEGORY SAVE :..
        [HttpPost]
        [Authorize]
        public async Task<IActionResult> MovieCategorySave([FromBody] MovieCategorySaveModel movieCategorySave)
        {
            try
            {
                var result = await _movieCategoryService.MovieCategorySAVE(movieCategorySave.MovieID, movieCategorySave.CategoryID,
                                                                            ActiveUserID, movieCategorySave.IsNew, movieCategorySave.OldMovieID,
                                                                            movieCategorySave.OldCategoryID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
        #endregion

        #region ..: MOVIE CATEGORY DELETE :..
        [HttpDelete]
        [Authorize]
        public async Task<IActionResult> MovieCategoryDelete(int movieID, int categoryID)
        {
            try
            {
                var result = await _movieCategoryService.MovieCategoryDELETE(movieID, categoryID, ActiveUserID);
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
