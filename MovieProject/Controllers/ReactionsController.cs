using Microsoft.AspNetCore.Mvc;
using MovieProject.Services;

namespace MovieProject.Controllers;

[Route("ajax/reactions")]
public sealed class ReactionsController(IMovieApiClient api) : AjaxController(api)
{
    [HttpGet("{movieId:int:min(1)}")]
    public Task<IActionResult> Get(int movieId) => Send($"MovieReactions/MovieReactionSelect?movieID={movieId}");

    [HttpPost]
    public Task<IActionResult> Save() => Send("MovieReactions/MovieReactionSave");

    [HttpDelete("{movieId:int:min(1)}")]
    public Task<IActionResult> Delete(int movieId) => Send($"MovieReactions/MovieReactionDelete?movieID={movieId}");
}
