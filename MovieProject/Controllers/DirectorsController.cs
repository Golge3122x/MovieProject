using Microsoft.AspNetCore.Mvc;
using MovieProject.Services;

namespace MovieProject.Controllers
{
    [Route("ajax/directors")]
    public sealed class DirectorsController(IMovieApiClient api) : AjaxController(api)
    {
        [HttpGet]
        public Task<IActionResult> List() => Send("Director/DirectorList");

        [HttpGet("{id:int:min(1)}")]
        public Task<IActionResult> Get(int id) =>
            Send($"Director/DirectorSelect?directorID={id}");

        [HttpGet("movies/{movieID:int:min(1)?}")]
        public Task<IActionResult> Movies(int? movieID) =>
            Send("MovieDirector/MovieDirectorList" + (movieID.HasValue ? $"?movieID={movieID}" : ""));

        [HttpPost]
        public Task<IActionResult> Save() =>
            Send(Request.HasFormContentType ? "Director/DirectorSaveWithPhoto" : "Director/DirectorSave");

        [HttpDelete("{id:int:min(1)}")]
        public Task<IActionResult> Delete(int id) =>
            Send($"Director/DirectorDelete?directorID={id}");
    }
}
