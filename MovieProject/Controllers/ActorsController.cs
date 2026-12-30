using Microsoft.AspNetCore.Mvc;
using MovieProject.Services;

namespace MovieProject.Controllers;

[Route("ajax/actors")]
public sealed class ActorsController(IMovieApiClient api) : AjaxController(api)
{
    [HttpGet]
    public Task<IActionResult> List() => Send("Actor/ActorList");

    [HttpGet("{id:int:min(1)}")]
    public Task<IActionResult> Get(int id) => Send($"Actor/ActorSelect?actorID={id}");

    [HttpGet("cast/{movieId:int:min(1)?}")]
    public Task<IActionResult> Cast(int? movieId) =>
        Send("MovieActors/MovieActorsList" + (movieId.HasValue ? $"?movieID={movieId}" : ""));

    [HttpPost]
    public Task<IActionResult> Save() =>
        Send(Request.HasFormContentType ? "Actor/ActorSaveWithPhoto" : "Actor/ActorSave");

    [HttpDelete("{id:int:min(1)}")]
    public Task<IActionResult> Delete(int id) => Send($"Actor/ActorDelete?actorID={id}");
}
