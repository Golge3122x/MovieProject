using Microsoft.AspNetCore.Mvc;
using MovieProject.Services;

namespace MovieProject.Controllers;

[Route("ajax/movies")]
public sealed class MoviesController(IMovieApiClient api) : AjaxController(api)
{
    [HttpGet("~/panels/movie")]
    public IActionResult Detail() => PartialView("_MovieDetail");

    [HttpGet]
    public Task<IActionResult> List() => Send("Movie/MovieList");

    [HttpGet("activity")]
    public Task<IActionResult> Activity() => Send("Movie/Activity");

    [HttpGet("{id:int:min(1)}")]
    public Task<IActionResult> Get(int id) => Send($"Movie/MovieSelect?movieID={id}");

    [HttpPost]
    public Task<IActionResult> Save() =>
        Send(Request.HasFormContentType ? "Movie/MovieSaveWithPoster" : "Movie/MovieSave");

    [HttpDelete("{id:int:min(1)}")]
    public Task<IActionResult> Delete(int id) => Send($"Movie/MovieDelete?movieID={id}");
}
