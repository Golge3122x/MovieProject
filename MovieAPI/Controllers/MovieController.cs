using Core.DTOs;
using Core.IService;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MovieAPI.Models;
using Service;

namespace MovieAPI.Controllers
{
    [ApiController]
    [Route("[controller]/[action]")]
    public class MovieController(IMovieService movieService) : BaseController
    {

        IMovieService _movieService = movieService;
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
        [HttpPost]
        [Authorize]
        public async Task<IActionResult> MovieSave([FromBody] MovieSaveModel movieSave)
        {
            try
            {
                var result = await _movieService.MovieSAVE(movieSave.MovieID, movieSave.MovieName, movieSave.Description, movieSave.PhotoPath, movieSave.MovieIMDBPoint, ActiveUserID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }


        [HttpDelete]
        [Authorize]
        public async Task<IActionResult> MovieDelete(int movieID)
        {
            try
            {
                var result = await _movieService.MovieDELETE(movieID, ActiveUserID);
                return Ok200(result);
            }
            catch (Exception ex)
            {
                return HandleException(ex);
            }
        }
    }
}